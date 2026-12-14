import type { Client } from '@libsql/client'

import { loadLeagueSession } from './league-session'
import { isAdministratorReplacementReason } from './pick-history'
import getLeagueCurrentPicks from './queries/get-league-current-picks.sql'
import getLeaguePlayers from './queries/get-league-players.sql'
import getSeasonGamesWithResults from './queries/get-season-games-with-results.sql'

export type WeekState = 'graded' | 'partial' | 'locked' | 'open'

export type LeaderboardWeekSummary = {
  week: number
  state: WeekState
  isClosed: boolean
  totalGames: number
  resultedGames: number
  hasPicks: boolean
}

export type LeaderboardGame = {
  gameId: string
  week: number
  awayTeamId: string
  homeTeamId: string
  result: {
    status: 'final' | 'tie'
    winningTeamId: string | null
    homeScore: number
    awayScore: number
  } | null
}

export type PickOutcomeKind = 'win' | 'loss' | 'absent' | 'pending' | 'unpicked'

export type PlayerGameOutcome = {
  gameId: string
  pickedTeamId: string | null
  kind: PickOutcomeKind
  isAdminReplaced: boolean
}

export type RecordTotals = {
  wins: number
  losses: number
  absent: number
  pending: number
  points: number
  attempted: number
  accuracy: number | null
}

export type PlayerWeekBreakdown = {
  week: number
  state: WeekState
  record: RecordTotals
}

export type LeaderboardStanding = {
  rank: number
  player: {
    id: string
    userId: string
    displayName: string
    initials: string
    isOwner: boolean
    isCurrentUser: boolean
  }
  record: RecordTotals
  outcomes: Array<PlayerGameOutcome>
  weeklyBreakdown: Array<PlayerWeekBreakdown>
}

export type LeagueLeaderboardResult =
  | { status: 'unauthorized' }
  | {
      status: 'ready'
      leagueId: string
      leagueName: string
      season: number | null
      currentUser: {
        id: string
        displayName: string
        isOwner: boolean
      }
      defaultWeek: number | null
      selectedWeek: number | null
      selectedWeekState: WeekState | null
      weeks: Array<LeaderboardWeekSummary>
      games: Array<LeaderboardGame>
      weeklyStandings: Array<LeaderboardStanding>
      seasonStandings: Array<LeaderboardStanding>
    }

export type LoadLeagueLeaderboardInput = {
  leagueId?: string
  authCookie: string | undefined
  week?: number
  lockedWeeks?: ReadonlyArray<number>
}

function makeInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

function deriveOutcomeKind(
  pickedTeamId: string | undefined,
  game: LeaderboardGame,
  countsBlanksAsAbsent: boolean,
): PickOutcomeKind {
  if (game.result !== null) {
    if (!pickedTeamId) return countsBlanksAsAbsent ? 'absent' : 'unpicked'
    if (game.result.status === 'tie' || game.result.winningTeamId === null) return 'loss'
    return pickedTeamId === game.result.winningTeamId ? 'win' : 'loss'
  }
  if (pickedTeamId) return 'pending'
  return countsBlanksAsAbsent ? 'absent' : 'unpicked'
}

function buildWeekOutcomes(
  games: ReadonlyArray<LeaderboardGame>,
  playerPicks: ReadonlyMap<string, { teamId: string; isAdminReplaced: boolean }> | undefined,
  countsBlanksAsAbsent: boolean,
): Array<PlayerGameOutcome> {
  return games.map((game) => {
    const pick = playerPicks?.get(game.gameId)
    return {
      gameId: game.gameId,
      pickedTeamId: pick?.teamId ?? null,
      kind: deriveOutcomeKind(pick?.teamId, game, countsBlanksAsAbsent),
      isAdminReplaced: pick?.isAdminReplaced ?? false,
    }
  })
}

function makeRecordTotals(counts: {
  wins: number
  losses: number
  absent: number
  pending: number
}): RecordTotals {
  const attempted = counts.wins + counts.losses
  return {
    ...counts,
    points: counts.wins,
    attempted,
    accuracy: attempted === 0 ? null : counts.wins / attempted,
  }
}

function summarizeOutcomes(outcomes: ReadonlyArray<PlayerGameOutcome>): RecordTotals {
  let wins = 0
  let losses = 0
  let absent = 0
  let pending = 0

  for (const outcome of outcomes) {
    switch (outcome.kind) {
      case 'win':
        wins++
        break
      case 'loss':
        losses++
        break
      case 'absent':
        absent++
        break
      case 'pending':
        pending++
        break
      case 'unpicked':
        break
    }
  }

  return makeRecordTotals({ wins, losses, absent, pending })
}

function applyCompetitionRanks(rows: Array<LeaderboardStanding>): Array<LeaderboardStanding> {
  const sorted = rows.toSorted(
    (a, b) =>
      b.record.points - a.record.points ||
      a.player.displayName.localeCompare(b.player.displayName, undefined, {
        sensitivity: 'base',
      }) ||
      a.player.id.localeCompare(b.player.id),
  )

  let lastPoints: number | null = null
  let lastRank = 0

  return sorted.map((entry, index) => {
    const rank = entry.record.points === lastPoints ? lastRank : index + 1
    lastRank = rank
    lastPoints = entry.record.points
    return { ...entry, rank }
  })
}

export async function loadLeagueLeaderboard(
  db: Client,
  input: LoadLeagueLeaderboardInput,
): Promise<LeagueLeaderboardResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const [playerRows, gameRows] = await Promise.all([
    getLeaguePlayers.run(db, { league_id: session.leagueId }),
    getSeasonGamesWithResults.run(db),
  ])

  const season = gameRows[0]?.season ?? null
  const pickRows =
    season === null
      ? []
      : await getLeagueCurrentPicks.run(db, {
          league_id: session.leagueId,
          season,
        })

  const lockedWeekSet = new Set<number>(input.lockedWeeks ?? [])

  const gamesByWeek = new Map<number, Array<LeaderboardGame>>()
  const weekByGameId = new Map<string, number>()

  for (const row of gameRows) {
    if (row.week === null || row.away_team_id === null || row.home_team_id === null) continue
    const game: LeaderboardGame = {
      gameId: row.game_id,
      week: row.week,
      awayTeamId: row.away_team_id,
      homeTeamId: row.home_team_id,
      result:
        row.result_status === null
          ? null
          : {
              status: row.result_status === 'tie' ? 'tie' : 'final',
              winningTeamId: row.winning_team_id,
              homeScore: row.home_score ?? 0,
              awayScore: row.away_score ?? 0,
            },
    }
    const list = gamesByWeek.get(row.week)
    if (list) list.push(game)
    else gamesByWeek.set(row.week, [game])
    weekByGameId.set(row.game_id, row.week)
  }

  const picksByPlayerAndGame = new Map<
    string,
    Map<string, { teamId: string; isAdminReplaced: boolean }>
  >()
  const weeksWithPicks = new Set<number>()

  for (const row of pickRows) {
    const week = weekByGameId.get(row.game_id)
    if (week !== undefined) weeksWithPicks.add(week)

    let playerMap = picksByPlayerAndGame.get(row.player_id)
    if (!playerMap) {
      playerMap = new Map()
      picksByPlayerAndGame.set(row.player_id, playerMap)
    }
    playerMap.set(row.game_id, {
      teamId: row.team_id,
      isAdminReplaced: isAdministratorReplacementReason(row.prior_invalidated_reason),
    })
  }

  const sortedWeeks = [...gamesByWeek.keys()].toSorted((a, b) => a - b)

  const weeks: Array<LeaderboardWeekSummary> = sortedWeeks.map((week) => {
    const games = gamesByWeek.get(week) ?? []
    const totalGames = games.length
    const resultedGames = games.filter((g) => g.result !== null).length
    const isExplicitlyLocked = lockedWeekSet.has(week)
    const isClosed = resultedGames > 0 || isExplicitlyLocked
    let state: WeekState
    if (totalGames > 0 && resultedGames === totalGames) {
      state = 'graded'
    } else if (resultedGames > 0) {
      state = 'partial'
    } else if (isExplicitlyLocked) {
      state = 'locked'
    } else {
      state = 'open'
    }
    return {
      week,
      state,
      isClosed,
      totalGames,
      resultedGames,
      hasPicks: weeksWithPicks.has(week),
    }
  })

  const weekSummaryByNumber = new Map(weeks.map((w) => [w.week, w]))

  const latestGradedPickedWeek =
    [...weeks].reverse().find((w) => w.resultedGames > 0 && w.hasPicks)?.week ?? null
  const earliestPickedWeek = weeks.find((w) => w.hasPicks)?.week ?? null
  const latestGradedWeek = [...weeks].reverse().find((w) => w.resultedGames > 0)?.week ?? null
  const defaultWeek =
    latestGradedPickedWeek ?? earliestPickedWeek ?? latestGradedWeek ?? weeks[0]?.week ?? null

  const selectedWeek =
    input.week !== undefined && weekSummaryByNumber.has(input.week) ? input.week : defaultWeek

  const selectedWeekSummary =
    selectedWeek !== null ? (weekSummaryByNumber.get(selectedWeek) ?? null) : null
  const selectedGames = selectedWeek !== null ? (gamesByWeek.get(selectedWeek) ?? []) : []

  const firstActiveWeek = earliestPickedWeek

  const weeklyUnsorted: Array<LeaderboardStanding> = []
  const seasonUnsorted: Array<LeaderboardStanding> = []

  for (const row of playerRows) {
    const playerPicks = picksByPlayerAndGame.get(row.player_id)
    const playerInfo = {
      id: row.player_id,
      userId: row.user_id,
      displayName: row.display_name,
      initials: makeInitials(row.display_name),
      isOwner: Boolean(row.is_owner),
      isCurrentUser: row.user_id === session.currentUser.id,
    }

    let selectedOutcomes: Array<PlayerGameOutcome> = []
    let weeklyRecord = makeRecordTotals({ wins: 0, losses: 0, absent: 0, pending: 0 })

    let seasonWins = 0
    let seasonLosses = 0
    let seasonAbsent = 0
    let seasonPending = 0
    const weeklyBreakdown: Array<PlayerWeekBreakdown> = []

    for (const summary of weeks) {
      const weekGames = gamesByWeek.get(summary.week) ?? []
      const isActiveWeek = firstActiveWeek !== null && summary.week >= firstActiveWeek
      const countsBlanksAsAbsent = summary.isClosed && isActiveWeek
      const weekOutcomes = buildWeekOutcomes(weekGames, playerPicks, countsBlanksAsAbsent)
      const weekRecord = summarizeOutcomes(weekOutcomes)

      if (summary.week === selectedWeek) {
        selectedOutcomes = weekOutcomes
        weeklyRecord = weekRecord
      }

      if (isActiveWeek && summary.isClosed) {
        seasonWins += weekRecord.wins
        seasonLosses += weekRecord.losses
        seasonAbsent += weekRecord.absent
        seasonPending += weekRecord.pending
        weeklyBreakdown.push({
          week: summary.week,
          state: summary.state,
          record: weekRecord,
        })
      }
    }

    const seasonRecord = makeRecordTotals({
      wins: seasonWins,
      losses: seasonLosses,
      absent: seasonAbsent,
      pending: seasonPending,
    })

    weeklyUnsorted.push({
      rank: 0,
      player: playerInfo,
      record: weeklyRecord,
      outcomes: selectedOutcomes,
      weeklyBreakdown,
    })

    seasonUnsorted.push({
      rank: 0,
      player: playerInfo,
      record: seasonRecord,
      outcomes: selectedOutcomes,
      weeklyBreakdown,
    })
  }

  return {
    status: 'ready',
    leagueId: session.leagueId,
    leagueName: session.leagueName,
    season,
    currentUser: session.currentUser,
    defaultWeek,
    selectedWeek,
    selectedWeekState: selectedWeekSummary?.state ?? null,
    weeks,
    games: selectedGames,
    weeklyStandings: applyCompetitionRanks(weeklyUnsorted),
    seasonStandings: applyCompetitionRanks(seasonUnsorted),
  }
}
