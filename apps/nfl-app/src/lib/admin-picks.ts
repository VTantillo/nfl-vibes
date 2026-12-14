import type { Client, Transaction } from '@libsql/client'

import {
  cascadePostseasonPicksAfterBracketSave,
  cascadePostseasonPicksAfterRegularSeasonSave,
} from './bracket'
import {
  deriveProjectedBracket,
  evaluateBracketEditability,
  getPostseasonSlotDefinitions,
  isWildCardGameId,
  resolveBracketLock,
  type BracketCurrentPick,
  type BracketRound,
  type BracketTeamCatalogEntry,
  type PostseasonGameRowInput,
} from './bracket-engine'
import {
  applyGameResultsInTx,
  GameResultConflictError,
  GameResultValidationError,
  type GameResultWriteInput,
} from './game-results'
import { sha256Hex } from './invite-token'
import type { PickOutcomeKind, RecordTotals } from './leaderboard'
import { createOperationTimestampAllocator, isAdministratorReplacementReason } from './pick-history'
import {
  errorMatches,
  MAX_BUSY_RETRIES,
  PickWriteConflictError,
  writePickRevisionInTx,
} from './pick-write-utils'
import {
  computeProjectedStandings,
  type ConferenceId,
  type ProjectionGameInput,
  type ProjectionTeamInput,
} from './projection-engine'
import getAdminUserByAuthHash from './queries/get-admin-user-by-auth-hash.sql'
import getAllLeagues from './queries/get-all-leagues.sql'
import getLeagueCurrentPicks from './queries/get-league-current-picks.sql'
import getLeaguePlayers from './queries/get-league-players.sql'
import getLeaguePostseasonCurrentPicks from './queries/get-league-postseason-current-picks.sql'
import getPlayerPostseasonCurrentPicks from './queries/get-player-postseason-current-picks.sql'
import getPlayerSeasonCurrentPicks from './queries/get-player-season-current-picks.sql'
import getPostseasonGames from './queries/get-postseason-games.sql'
import getSeasonGamesWithResults from './queries/get-season-games-with-results.sql'
import getTeamsWithDivisions from './queries/get-teams-with-divisions.sql'
import getWeeklyPickGames from './queries/get-weekly-pick-games.sql'
import { deriveCurrentWeek, evaluateWeekEditability, resolveWeekLock } from './week-lock'

export type AdminSessionResult =
  | { status: 'unauthorized' }
  | {
      status: 'admin'
      currentUser: {
        id: string
        displayName: string
      }
    }

export type AdminWeekState = 'graded' | 'locked' | 'open' | 'postponed_straggler'

export type AdminDeskView = { kind: 'week'; week: number } | { kind: 'postseason' }

export type AdminLeagueOption = {
  id: string
  name: string
  currentWeek: number | null
}

export type AdminWeekSummary = {
  week: number
  state: AdminWeekState
  totalGames: number
  resultedGames: number
  lockAt: number | null
  isCurrent: boolean
}

export type AdminDeskGame = {
  gameId: string
  week: number | null
  round: BracketRound | null
  slotLabel: string
  kickoffAt: number | null
  awayTeamId: string | null
  homeTeamId: string | null
  result: {
    status: 'final' | 'tie'
    winningTeamId: string | null
    homeScore: number
    awayScore: number
  } | null
  isStraggler: boolean
}

export type AdminPickReplacementHint = {
  previousTeamId: string
  by: 'administrator' | 'player'
}

export type AdminDeskCell = {
  gameId: string
  currentPick: {
    pickId: string
    teamId: string
    createdAt: number
  } | null
  outcomeKind: PickOutcomeKind
  replacedHint: AdminPickReplacementHint | null
  isAdminReplaced: boolean
  eligibleTeamIds: Array<string>
  projectedAwayTeamId: string | null
  projectedHomeTeamId: string | null
}

export type AdminDeskPlayerRow = {
  rank: number
  playerId: string
  userId: string
  displayName: string
  initials: string
  isOwner: boolean
  record: RecordTotals
  cells: Record<string, AdminDeskCell>
}

export type AdminTeamOption = {
  id: string
  shortName: string
  fullName: string
  conference: ConferenceId
}

export type AdminDeskResult =
  | { status: 'unauthorized' }
  | {
      status: 'ready'
      currentUser: {
        id: string
        displayName: string
      }
      season: number | null
      leagues: Array<AdminLeagueOption>
      selectedLeagueId: string | null
      selectedLeagueName: string | null
      currentWeek: number | null
      view: AdminDeskView
      weeks: Array<AdminWeekSummary>
      bracketLockAt: number | null
      isBracketLocked: boolean
      games: Array<AdminDeskGame>
      players: Array<AdminDeskPlayerRow>
      allTeams: Array<AdminTeamOption>
    }

export type LoadAdminDeskInput = {
  authCookie: string | undefined
  leagueId?: string
  view?: AdminDeskView
  now?: Date
}

export type AdminStagedPickWrite = {
  leagueId: string
  playerId: string
  gameId: string
  teamId: string | null
  expectedCurrentPickId: string | null
}

export type CommitAdminStagedPicksInput = {
  authCookie: string | undefined
  writes: ReadonlyArray<AdminStagedPickWrite>
  now?: Date
}

export type CommitAdminStagedChangesInput = {
  authCookie: string | undefined
  pickWrites?: ReadonlyArray<AdminStagedPickWrite>
  resultWrites?: ReadonlyArray<GameResultWriteInput>
  now?: Date
}

export type CommitAdminStagedPicksResult =
  | { status: 'unauthorized' }
  | { status: 'invalid'; message: string }
  | { status: 'conflict'; message: string }
  | {
      status: 'committed'
      committedAt: number
      insertedCount: number
      replacedCount: number
      cascadedCount: number
      resultInsertedCount: number
      resultUpdatedCount: number
      advancedGameIds: Array<string>
    }

const POSTSEASON_ROUND_ORDER: Record<BracketRound, number> = {
  WC: 0,
  DIV: 1,
  CONF: 2,
  SB: 3,
}

const FIVE_DAYS_SEC = 5 * 24 * 60 * 60

function makeInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

function toConferenceId(raw: string): ConferenceId {
  return raw.toUpperCase() === 'NFC' ? 'NFC' : 'AFC'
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

function buildReplacementMeta(
  priorTeamId: string | null,
  priorInvalidatedReason: string | null,
): { replacedHint: AdminPickReplacementHint | null; isAdminReplaced: boolean } {
  if (!priorTeamId || !priorInvalidatedReason) {
    return { replacedHint: null, isAdminReplaced: false }
  }
  const isAdmin = isAdministratorReplacementReason(priorInvalidatedReason)
  if (isAdmin) {
    return {
      replacedHint: { previousTeamId: priorTeamId, by: 'administrator' },
      isAdminReplaced: true,
    }
  }
  if (priorInvalidatedReason === 'player_changed_pick') {
    return {
      replacedHint: { previousTeamId: priorTeamId, by: 'player' },
      isAdminReplaced: false,
    }
  }
  return { replacedHint: null, isAdminReplaced: false }
}

function deriveRegularOutcomeKind(
  pickedTeamId: string | null,
  result: AdminDeskGame['result'],
  countsBlanksAsAbsent: boolean,
): PickOutcomeKind {
  if (result !== null) {
    if (!pickedTeamId) return countsBlanksAsAbsent ? 'absent' : 'unpicked'
    if (result.status === 'tie' || result.winningTeamId === null) return 'loss'
    return pickedTeamId === result.winningTeamId ? 'win' : 'loss'
  }
  if (pickedTeamId) return 'pending'
  return countsBlanksAsAbsent ? 'absent' : 'unpicked'
}

function applyCompetitionRanks(rows: Array<AdminDeskPlayerRow>): Array<AdminDeskPlayerRow> {
  const sorted = rows.toSorted(
    (a, b) =>
      b.record.points - a.record.points ||
      a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }) ||
      a.playerId.localeCompare(b.playerId),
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

export async function loadAdminSession(
  db: Client,
  authCookie: string | undefined,
): Promise<AdminSessionResult> {
  if (!authCookie) return { status: 'unauthorized' }

  const authHash = await sha256Hex(authCookie)
  const row = await getAdminUserByAuthHash.run(db, { auth_token_hash: authHash })
  if (!row || !row.is_admin) {
    return { status: 'unauthorized' }
  }

  return {
    status: 'admin',
    currentUser: {
      id: row.id,
      displayName: row.display_name,
    },
  }
}

export async function loadAdminDesk(
  db: Client,
  input: LoadAdminDeskInput,
): Promise<AdminDeskResult> {
  const session = await loadAdminSession(db, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const now = input.now ?? new Date()

  const [leagueRows, regularRows, postseasonRows, teamRows] = await Promise.all([
    getAllLeagues.run(db),
    getWeeklyPickGames.run(db),
    getPostseasonGames.run(db),
    getTeamsWithDivisions.run(db),
  ])

  const leagues: Array<AdminLeagueOption> = leagueRows.map((l) => ({
    id: l.league_id,
    name: l.league_name,
    currentWeek: l.current_week,
  }))

  const selectedLeagueRow =
    (input.leagueId ? leagueRows.find((l) => l.league_id === input.leagueId) : undefined) ??
    leagueRows[0] ??
    null

  const season =
    regularRows[0]?.season ?? postseasonRows[0]?.season ?? selectedLeagueRow?.current_season ?? null

  const allTeams: Array<AdminTeamOption> = teamRows
    .map((t) => ({
      id: t.team_id,
      shortName: t.short_name,
      fullName: t.full_name,
      conference: toConferenceId(t.conference),
    }))
    .toSorted((a, b) => a.id.localeCompare(b.id))

  // Group regular-season games by Week.
  const gamesByWeek = new Map<number, typeof regularRows>()
  for (const row of regularRows) {
    if (row.week === null) continue
    const list = gamesByWeek.get(row.week)
    if (list) list.push(row)
    else gamesByWeek.set(row.week, [row])
  }

  const sortedWeeks = [...gamesByWeek.keys()].toSorted((a, b) => a - b)
  const rawWeeks = sortedWeeks.map((week) => {
    const rows = gamesByWeek.get(week) ?? []
    return {
      week,
      totalGames: rows.length,
      resultedGames: rows.filter((r) => r.result_status !== null).length,
      rows,
    }
  })

  const currentWeek = deriveCurrentWeek(selectedLeagueRow?.current_week ?? null, rawWeeks)

  const weeks: Array<AdminWeekSummary> = rawWeeks.map((entry) => {
    const persistedLockAt =
      entry.week === currentWeek ? (selectedLeagueRow?.locks_at ?? null) : null
    const lockAt = resolveWeekLock({
      kickoffs: entry.rows.map((r) => r.kickoff_at),
      persistedLockAt,
      now,
    })
    const editability =
      currentWeek === null
        ? { isEditable: false, isLocked: true, reason: 'all_resulted' as const }
        : evaluateWeekEditability({
            week: entry.week,
            currentWeek,
            lockAt,
            totalGames: entry.totalGames,
            resultedGames: entry.resultedGames,
            now,
          })

    const earliestKickoff = entry.rows.reduce<number | null>((min, r) => {
      if (r.kickoff_at === null) return min
      return min === null || r.kickoff_at < min ? r.kickoff_at : min
    }, null)
    const hasPostponedUnresulted =
      earliestKickoff !== null &&
      entry.rows.some(
        (r) =>
          r.result_status === null &&
          r.kickoff_at !== null &&
          r.kickoff_at - earliestKickoff >= FIVE_DAYS_SEC,
      )

    let state: AdminWeekState
    if (entry.totalGames > 0 && entry.resultedGames === entry.totalGames) {
      state = 'graded'
    } else if (
      currentWeek !== null &&
      entry.resultedGames < entry.totalGames &&
      (entry.week < currentWeek ||
        (entry.week === currentWeek && entry.resultedGames > 0 && hasPostponedUnresulted))
    ) {
      state = 'postponed_straggler'
    } else if (editability.isLocked) {
      state = 'locked'
    } else {
      state = 'open'
    }

    return {
      week: entry.week,
      state,
      totalGames: entry.totalGames,
      resultedGames: entry.resultedGames,
      lockAt,
      isCurrent: currentWeek !== null && entry.week === currentWeek,
    }
  })

  const wildCardKickoffs = postseasonRows
    .filter((r) => isWildCardGameId(r.game_id))
    .map((r) => r.kickoff_at)
  const bracketLockAt = resolveBracketLock({
    wildCardKickoffs,
    persistedBracketLockAt: selectedLeagueRow?.bracket_locks_at ?? null,
    now,
  })
  const bracketEditability = evaluateBracketEditability({ lockAt: bracketLockAt, now })

  const weekSet = new Set(weeks.map((w) => w.week))
  const defaultWeek =
    currentWeek !== null && weekSet.has(currentWeek)
      ? currentWeek
      : (weeks[weeks.length - 1]?.week ?? 1)
  const resolvedView: AdminDeskView =
    input.view?.kind === 'postseason'
      ? { kind: 'postseason' }
      : input.view?.kind === 'week' && weekSet.has(input.view.week)
        ? { kind: 'week', week: input.view.week }
        : { kind: 'week', week: defaultWeek }

  if (!selectedLeagueRow || season === null) {
    return {
      status: 'ready',
      currentUser: session.currentUser,
      season,
      leagues,
      selectedLeagueId: selectedLeagueRow?.league_id ?? null,
      selectedLeagueName: selectedLeagueRow?.league_name ?? null,
      currentWeek,
      view: resolvedView,
      weeks,
      bracketLockAt,
      isBracketLocked: bracketEditability.isLocked,
      games: [],
      players: [],
      allTeams,
    }
  }

  const [playerRows, regularPickRows, postseasonPickRows] = await Promise.all([
    getLeaguePlayers.run(db, { league_id: selectedLeagueRow.league_id }),
    getLeagueCurrentPicks.run(db, { league_id: selectedLeagueRow.league_id, season }),
    getLeaguePostseasonCurrentPicks.run(db, { league_id: selectedLeagueRow.league_id, season }),
  ])

  const regularPicksByPlayer = new Map<
    string,
    Map<
      string,
      {
        pickId: string
        teamId: string
        createdAt: number
        replacedHint: AdminPickReplacementHint | null
        isAdminReplaced: boolean
      }
    >
  >()

  for (const row of regularPickRows) {
    let byGame = regularPicksByPlayer.get(row.player_id)
    if (!byGame) {
      byGame = new Map()
      regularPicksByPlayer.set(row.player_id, byGame)
    }
    const meta = buildReplacementMeta(row.prior_team_id, row.prior_invalidated_reason)
    byGame.set(row.game_id, {
      pickId: row.pick_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
      ...meta,
    })
  }

  const postseasonPicksByPlayer = new Map<
    string,
    Map<
      string,
      {
        pickId: string
        teamId: string
        createdAt: number
        replacedHint: AdminPickReplacementHint | null
        isAdminReplaced: boolean
      }
    >
  >()

  for (const row of postseasonPickRows) {
    let byGame = postseasonPicksByPlayer.get(row.player_id)
    if (!byGame) {
      byGame = new Map()
      postseasonPicksByPlayer.set(row.player_id, byGame)
    }
    const meta = buildReplacementMeta(row.prior_team_id, row.prior_invalidated_reason)
    byGame.set(row.game_id, {
      pickId: row.pick_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
      ...meta,
    })
  }

  if (resolvedView.kind === 'week') {
    const selectedSummary = weeks.find((w) => w.week === resolvedView.week) ?? null
    const selectedRows = gamesByWeek.get(resolvedView.week) ?? []
    const isStragglerWeek = selectedSummary?.state === 'postponed_straggler'
    const countsBlanksAsAbsent = selectedSummary !== null && selectedSummary.state !== 'open'

    const games: Array<AdminDeskGame> = selectedRows.map((row) => ({
      gameId: row.game_id,
      week: row.week,
      round: null,
      slotLabel: `${row.away_team_id ?? 'TBD'} @ ${row.home_team_id ?? 'TBD'}`,
      kickoffAt: row.kickoff_at,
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
      isStraggler: isStragglerWeek && row.result_status === null,
    }))

    const unsortedPlayers: Array<AdminDeskPlayerRow> = playerRows.map((player) => {
      const playerPicks = regularPicksByPlayer.get(player.player_id)
      const cells: Record<string, AdminDeskCell> = {}
      let wins = 0
      let losses = 0
      let absent = 0
      let pending = 0

      for (const game of games) {
        const pick = playerPicks?.get(game.gameId) ?? null
        const outcomeKind = deriveRegularOutcomeKind(
          pick?.teamId ?? null,
          game.result,
          countsBlanksAsAbsent,
        )
        if (outcomeKind === 'win') wins++
        else if (outcomeKind === 'loss') losses++
        else if (outcomeKind === 'absent') absent++
        else if (outcomeKind === 'pending') pending++

        const eligibleTeamIds = [game.awayTeamId, game.homeTeamId].filter(
          (id): id is string => id !== null,
        )

        cells[game.gameId] = {
          gameId: game.gameId,
          currentPick: pick
            ? { pickId: pick.pickId, teamId: pick.teamId, createdAt: pick.createdAt }
            : null,
          outcomeKind,
          replacedHint: pick?.replacedHint ?? null,
          isAdminReplaced: pick?.isAdminReplaced ?? false,
          eligibleTeamIds,
          projectedAwayTeamId: null,
          projectedHomeTeamId: null,
        }
      }

      return {
        rank: 0,
        playerId: player.player_id,
        userId: player.user_id,
        displayName: player.display_name,
        initials: makeInitials(player.display_name),
        isOwner: Boolean(player.is_owner),
        record: makeRecordTotals({ wins, losses, absent, pending }),
        cells,
      }
    })

    return {
      status: 'ready',
      currentUser: session.currentUser,
      season,
      leagues,
      selectedLeagueId: selectedLeagueRow.league_id,
      selectedLeagueName: selectedLeagueRow.league_name,
      currentWeek,
      view: resolvedView,
      weeks,
      bracketLockAt,
      isBracketLocked: bracketEditability.isLocked,
      games,
      players: applyCompetitionRanks(unsortedPlayers),
      allTeams,
    }
  }

  // Postseason view: 13 fixed structural slots grouped by round.
  const projectionTeams: Array<ProjectionTeamInput> = teamRows.map((row) => ({
    teamId: row.team_id,
    shortName: row.short_name,
    fullName: row.full_name,
    divisionId: row.division_id,
    divisionName: row.division_name,
    conference: toConferenceId(row.conference),
  }))
  const teamCatalog: Array<BracketTeamCatalogEntry> = projectionTeams.map((t) => ({
    teamId: t.teamId,
    shortName: t.shortName,
    fullName: t.fullName,
    conference: t.conference,
  }))
  const regularProjectionGames: Array<ProjectionGameInput> = []
  for (const row of regularRows) {
    if (
      row.week === null ||
      row.week < 1 ||
      row.week > 18 ||
      row.away_team_id === null ||
      row.home_team_id === null
    ) {
      continue
    }
    regularProjectionGames.push({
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
    })
  }

  const postseasonInputs: Array<PostseasonGameRowInput> = postseasonRows.map((row) => ({
    gameId: row.game_id,
    kickoffAt: row.kickoff_at,
    actualAwayTeamId: row.away_team_id,
    actualHomeTeamId: row.home_team_id,
    result:
      row.result_status === null
        ? null
        : {
            status: row.result_status === 'tie' ? 'tie' : 'final',
            winningTeamId: row.winning_team_id,
            homeScore: row.home_score ?? 0,
            awayScore: row.away_score ?? 0,
          },
  }))
  const postseasonByGameId = new Map(postseasonInputs.map((g) => [g.gameId, g]))

  const actualProjected = computeProjectedStandings({
    teams: projectionTeams,
    games: regularProjectionGames,
    currentPicks: new Map(),
  })

  const slotDefs = getPostseasonSlotDefinitions(season)
  const games: Array<AdminDeskGame> = slotDefs.map((def) => {
    const row = postseasonByGameId.get(def.gameId)
    return {
      gameId: def.gameId,
      week: null,
      round: def.round,
      slotLabel: def.label,
      kickoffAt: row?.kickoffAt ?? null,
      awayTeamId: row?.actualAwayTeamId ?? null,
      homeTeamId: row?.actualHomeTeamId ?? null,
      result: row?.result ?? null,
      isStraggler: false,
    }
  })

  const unsortedPlayers: Array<AdminDeskPlayerRow> = playerRows.map((player) => {
    const regularPickMap = new Map<string, string>()
    const playerRegular = regularPicksByPlayer.get(player.player_id)
    if (playerRegular) {
      for (const [gameId, entry] of playerRegular) {
        regularPickMap.set(gameId, entry.teamId)
      }
    }

    const playerPostseason = postseasonPicksByPlayer.get(player.player_id)
    const bracketPickMap = new Map<string, BracketCurrentPick>()
    if (playerPostseason) {
      for (const [gameId, entry] of playerPostseason) {
        bracketPickMap.set(gameId, {
          pickId: entry.pickId,
          teamId: entry.teamId,
          createdAt: entry.createdAt,
        })
      }
    }

    const projected = computeProjectedStandings({
      teams: projectionTeams,
      games: regularProjectionGames,
      currentPicks: regularPickMap,
    })
    const derived = deriveProjectedBracket({
      season,
      conferences: projected.conferences,
      actualConferences: actualProjected.conferences,
      allTeams: teamCatalog,
      postseasonGames: postseasonInputs,
      currentBracketPicks: bracketPickMap,
      isBracketLocked: bracketEditability.isLocked,
    })

    const cells: Record<string, AdminDeskCell> = {}
    let wins = 0
    let losses = 0
    let absent = 0
    let pending = 0

    for (const slot of derived.slots) {
      const pickMeta = playerPostseason?.get(slot.gameId) ?? null
      const outcomeKind: PickOutcomeKind =
        slot.outcomeKind === 'win'
          ? 'win'
          : slot.outcomeKind === 'loss'
            ? 'loss'
            : slot.outcomeKind === 'absent'
              ? 'absent'
              : slot.outcomeKind === 'pending'
                ? 'pending'
                : 'unpicked'

      if (outcomeKind === 'win') wins++
      else if (outcomeKind === 'loss') losses++
      else if (outcomeKind === 'absent') absent++
      else if (outcomeKind === 'pending') pending++

      cells[slot.gameId] = {
        gameId: slot.gameId,
        currentPick: pickMeta
          ? { pickId: pickMeta.pickId, teamId: pickMeta.teamId, createdAt: pickMeta.createdAt }
          : null,
        outcomeKind,
        replacedHint: pickMeta?.replacedHint ?? null,
        isAdminReplaced: pickMeta?.isAdminReplaced ?? false,
        eligibleTeamIds: slot.eligibleTeamIds,
        projectedAwayTeamId: slot.awayTeam?.teamId ?? null,
        projectedHomeTeamId: slot.homeTeam?.teamId ?? null,
      }
    }

    return {
      rank: 0,
      playerId: player.player_id,
      userId: player.user_id,
      displayName: player.display_name,
      initials: makeInitials(player.display_name),
      isOwner: Boolean(player.is_owner),
      record: makeRecordTotals({ wins, losses, absent, pending }),
      cells,
    }
  })

  return {
    status: 'ready',
    currentUser: session.currentUser,
    season,
    leagues,
    selectedLeagueId: selectedLeagueRow.league_id,
    selectedLeagueName: selectedLeagueRow.league_name,
    currentWeek,
    view: resolvedView,
    weeks,
    bracketLockAt,
    isBracketLocked: bracketEditability.isLocked,
    games,
    players: applyCompetitionRanks(unsortedPlayers),
    allTeams,
  }
}

class AdminPickValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AdminPickValidationError'
  }
}

export async function commitAdminStagedPicks(
  db: Client,
  input: CommitAdminStagedPicksInput,
): Promise<CommitAdminStagedPicksResult> {
  return commitAdminStagedChanges(db, {
    authCookie: input.authCookie,
    pickWrites: input.writes,
    resultWrites: [],
    now: input.now,
  })
}

export async function commitAdminStagedChanges(
  db: Client,
  input: CommitAdminStagedChangesInput,
): Promise<CommitAdminStagedPicksResult> {
  const session = await loadAdminSession(db, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const pickWrites = input.pickWrites ?? []
  const resultWrites = input.resultWrites ?? []

  const now = input.now ?? new Date()
  const baseSavedAt = Math.floor(now.getTime() / 1000)

  if (pickWrites.length === 0 && resultWrites.length === 0) {
    return {
      status: 'committed',
      committedAt: baseSavedAt,
      insertedCount: 0,
      replacedCount: 0,
      cascadedCount: 0,
      resultInsertedCount: 0,
      resultUpdatedCount: 0,
      advancedGameIds: [],
    }
  }

  const seenCellKeys = new Set<string>()
  const leagueIdsNeeded = new Set<string>()
  for (const write of pickWrites) {
    if (!write.teamId || write.teamId.trim().length === 0) {
      return {
        status: 'invalid',
        message: 'Persisted Picks cannot be deleted back to Absent.',
      }
    }
    const key = `${write.playerId}::${write.gameId}`
    if (seenCellKeys.has(key)) {
      return {
        status: 'invalid',
        message: `Duplicate staged Pick for ${write.playerId} on ${write.gameId}.`,
      }
    }
    seenCellKeys.add(key)
    leagueIdsNeeded.add(write.leagueId)
  }

  const [leagueRows, initialRegularRows, initialPostseasonRows, teamRows] = await Promise.all([
    getAllLeagues.run(db),
    getSeasonGamesWithResults.run(db),
    getPostseasonGames.run(db),
    getTeamsWithDivisions.run(db),
  ])

  const leagueById = new Map(leagueRows.map((l) => [l.league_id, l]))
  for (const leagueId of leagueIdsNeeded) {
    if (!leagueById.has(leagueId)) {
      return { status: 'invalid', message: `League ${leagueId} does not exist.` }
    }
  }

  const season =
    initialRegularRows[0]?.season ??
    initialPostseasonRows[0]?.season ??
    leagueRows[0]?.current_season ??
    null
  if (season === null) {
    return { status: 'invalid', message: 'No Season schedule is loaded.' }
  }

  const playersByLeagueId = new Map<string, Set<string>>()
  await Promise.all(
    [...leagueIdsNeeded].map(async (leagueId) => {
      const rows = await getLeaguePlayers.run(db, { league_id: leagueId })
      playersByLeagueId.set(leagueId, new Set(rows.map((r) => r.player_id)))
    }),
  )

  const regularGameById = new Map<
    string,
    { awayTeamId: string | null; homeTeamId: string | null }
  >()
  for (const row of initialRegularRows) {
    if (row.week !== null) {
      regularGameById.set(row.game_id, {
        awayTeamId: row.away_team_id,
        homeTeamId: row.home_team_id,
      })
    }
  }

  const postseasonGameIds = new Set(initialPostseasonRows.map((r) => r.game_id))
  const slotDefsByGameId = new Map(getPostseasonSlotDefinitions(season).map((s) => [s.gameId, s]))

  const projectionTeams: Array<ProjectionTeamInput> = teamRows.map((row) => ({
    teamId: row.team_id,
    shortName: row.short_name,
    fullName: row.full_name,
    divisionId: row.division_id,
    divisionName: row.division_name,
    conference: toConferenceId(row.conference),
  }))
  const teamCatalog: Array<BracketTeamCatalogEntry> = projectionTeams.map((t) => ({
    teamId: t.teamId,
    shortName: t.shortName,
    fullName: t.fullName,
    conference: t.conference,
  }))

  type ValidatedWrite = {
    leagueId: string
    playerId: string
    gameId: string
    teamId: string
    expectedCurrentPickId: string | null
    isPostseason: boolean
    roundOrder: number
  }

  const writesByPlayer = new Map<
    string,
    { leagueId: string; regular: Array<ValidatedWrite>; postseason: Array<ValidatedWrite> }
  >()
  const skipCascadeGameIdsByPlayer = new Map<string, Set<string>>()

  for (const write of pickWrites) {
    const teamId = write.teamId!
    const playerSet = playersByLeagueId.get(write.leagueId)
    if (!playerSet || !playerSet.has(write.playerId)) {
      return {
        status: 'invalid',
        message: `Player ${write.playerId} does not belong to League ${write.leagueId}.`,
      }
    }

    const regularGame = regularGameById.get(write.gameId)
    const isPostseason = postseasonGameIds.has(write.gameId)

    if (!regularGame && !isPostseason) {
      return {
        status: 'invalid',
        message: `Game ${write.gameId} does not exist in Season ${season}.`,
      }
    }

    if (regularGame) {
      if (teamId !== regularGame.awayTeamId && teamId !== regularGame.homeTeamId) {
        return {
          status: 'invalid',
          message: `Team ${teamId} is not playing in Game ${write.gameId}.`,
        }
      }
    }

    let bucket = writesByPlayer.get(write.playerId)
    if (!bucket) {
      bucket = { leagueId: write.leagueId, regular: [], postseason: [] }
      writesByPlayer.set(write.playerId, bucket)
    }

    if (isPostseason) {
      const def = slotDefsByGameId.get(write.gameId)
      bucket.postseason.push({
        leagueId: write.leagueId,
        playerId: write.playerId,
        gameId: write.gameId,
        teamId,
        expectedCurrentPickId: write.expectedCurrentPickId,
        isPostseason: true,
        roundOrder: def ? POSTSEASON_ROUND_ORDER[def.round] : 99,
      })
      let skipSet = skipCascadeGameIdsByPlayer.get(write.playerId)
      if (!skipSet) {
        skipSet = new Set()
        skipCascadeGameIdsByPlayer.set(write.playerId, skipSet)
      }
      skipSet.add(write.gameId)
    } else {
      bucket.regular.push({
        leagueId: write.leagueId,
        playerId: write.playerId,
        gameId: write.gameId,
        teamId,
        expectedCurrentPickId: write.expectedCurrentPickId,
        isPostseason: false,
        roundOrder: -1,
      })
    }
  }

  for (let attempt = 0; attempt < MAX_BUSY_RETRIES; attempt++) {
    let tx: Transaction | null = null
    try {
      tx = await db.transaction('write')

      const allocTs = createOperationTimestampAllocator(baseSavedAt)
      let insertedCount = 0
      let replacedCount = 0
      let cascadedCount = 0
      let resultInsertedCount = 0
      let resultUpdatedCount = 0
      let advancedGameIds: Array<string> = []

      if (resultWrites.length > 0) {
        const resultRes = await applyGameResultsInTx(tx, {
          writes: resultWrites,
          now,
          allocTs,
          skipCascadeGameIdsByPlayer,
        })
        resultInsertedCount = resultRes.insertedCount
        resultUpdatedCount = resultRes.updatedCount
        cascadedCount += resultRes.cascadedCount
        advancedGameIds = resultRes.advancedGameIds
      }

      if (writesByPlayer.size > 0) {
        const [regularRows, postseasonRows] =
          resultWrites.length > 0
            ? await Promise.all([getSeasonGamesWithResults.run(tx), getPostseasonGames.run(tx)])
            : [initialRegularRows, initialPostseasonRows]

        const regularProjectionGames: Array<ProjectionGameInput> = []
        for (const row of regularRows) {
          if (
            row.week !== null &&
            row.week >= 1 &&
            row.week <= 18 &&
            row.away_team_id &&
            row.home_team_id
          ) {
            regularProjectionGames.push({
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
            })
          }
        }

        const postseasonInputs: Array<PostseasonGameRowInput> = postseasonRows.map((row) => ({
          gameId: row.game_id,
          kickoffAt: row.kickoff_at,
          actualAwayTeamId: row.away_team_id,
          actualHomeTeamId: row.home_team_id,
          result:
            row.result_status === null
              ? null
              : {
                  status: row.result_status === 'tie' ? 'tie' : 'final',
                  winningTeamId: row.winning_team_id,
                  homeScore: row.home_score ?? 0,
                  awayScore: row.away_score ?? 0,
                },
        }))

        const actualProjected = computeProjectedStandings({
          teams: projectionTeams,
          games: regularProjectionGames,
          currentPicks: new Map(),
        })

        for (const [playerId, bucket] of writesByPlayer) {
          const league = leagueById.get(bucket.leagueId)!
          const regularPickRows = await getPlayerSeasonCurrentPicks.run(tx, {
            player_id: playerId,
            season,
          })
          const beforeRegularByGameId = new Map(
            regularPickRows.map((r) => [r.game_id, { pickId: r.pick_id, teamId: r.team_id }]),
          )
          const beforeRegularTeamMap = new Map<string, string>()
          for (const row of regularPickRows) {
            beforeRegularTeamMap.set(row.game_id, row.team_id)
          }
          const afterRegularTeamMap = new Map(beforeRegularTeamMap)

          const stagedPostseasonGameIds = new Set(bucket.postseason.map((w) => w.gameId))
          let playerRegularChanged = false

          for (const write of bucket.regular) {
            const existing = beforeRegularByGameId.get(write.gameId) ?? null
            const opTs = allocTs(
              playerId,
              write.expectedCurrentPickId !== null ? 'admin_replace' : 'initial',
            )

            const writeRes = await writePickRevisionInTx(tx, {
              playerId,
              gameId: write.gameId,
              teamId: write.teamId,
              expectedCurrentPickId: write.expectedCurrentPickId,
              existingCurrentPick: existing,
              replacementReason: 'administrator_changed_pick',
              savedAt: opTs,
              ulidTimestampMs: opTs * 1000,
              conflictLabel: write.gameId,
            })

            if (writeRes.action === 'noop') continue

            afterRegularTeamMap.set(write.gameId, write.teamId)
            playerRegularChanged = true
            if (writeRes.action === 'replaced') replacedCount++
            else insertedCount++
          }

          if (playerRegularChanged) {
            const cascadeRes = await cascadePostseasonPicksAfterRegularSeasonSave(tx, {
              playerId,
              season,
              persistedBracketLockAt: league.bracket_locks_at,
              beforeRegularPicks: beforeRegularTeamMap,
              afterRegularPicks: afterRegularTeamMap,
              savedAt: baseSavedAt,
              now,
              explicitCascadeAt: allocTs(playerId, 'matchup_cascade', true),
              skipGameIds: stagedPostseasonGameIds,
            })
            cascadedCount += cascadeRes.invalidatedGameIds.length
          }

          if (bucket.postseason.length > 0) {
            const sortedPostseason = bucket.postseason.toSorted(
              (a, b) => a.roundOrder - b.roundOrder || a.gameId.localeCompare(b.gameId),
            )
            const postseasonPickRows = await getPlayerPostseasonCurrentPicks.run(tx, {
              player_id: playerId,
              season,
            })
            const workingPostseasonPicks = new Map<string, BracketCurrentPick>()
            for (const row of postseasonPickRows) {
              workingPostseasonPicks.set(row.game_id, {
                pickId: row.pick_id,
                teamId: row.team_id,
                createdAt: Number(row.created_at),
              })
            }

            const projected = computeProjectedStandings({
              teams: projectionTeams,
              games: regularProjectionGames,
              currentPicks: afterRegularTeamMap,
            })

            for (let i = 0; i < sortedPostseason.length; i++) {
              const write = sortedPostseason[i]!
              const currentBracket = deriveProjectedBracket({
                season,
                conferences: projected.conferences,
                actualConferences: actualProjected.conferences,
                allTeams: teamCatalog,
                postseasonGames: postseasonInputs,
                currentBracketPicks: workingPostseasonPicks,
              })

              const targetSlot = currentBracket.slots.find((s) => s.gameId === write.gameId)
              if (!targetSlot) {
                throw new AdminPickValidationError(`Postseason slot ${write.gameId} is not valid.`)
              }
              if (!targetSlot.eligibleTeamIds.includes(write.teamId)) {
                throw new AdminPickValidationError(
                  `Team ${write.teamId} is not eligible for ${targetSlot.label}.`,
                )
              }

              const existing = workingPostseasonPicks.get(write.gameId) ?? null
              const opTs = allocTs(
                playerId,
                write.expectedCurrentPickId !== null ? 'admin_replace' : 'initial',
              )

              const writeRes = await writePickRevisionInTx(tx, {
                playerId,
                gameId: write.gameId,
                teamId: write.teamId,
                expectedCurrentPickId: write.expectedCurrentPickId,
                existingCurrentPick: existing
                  ? { pickId: existing.pickId, teamId: existing.teamId }
                  : null,
                replacementReason: 'administrator_changed_pick',
                savedAt: opTs,
                ulidTimestampMs: opTs * 1000,
                conflictLabel: targetSlot.label,
              })

              if (writeRes.action === 'noop') continue

              const beforePicksSnapshot = new Map(workingPostseasonPicks)
              const newPick: BracketCurrentPick = {
                pickId: writeRes.pickId,
                teamId: write.teamId,
                createdAt: opTs,
              }
              workingPostseasonPicks.set(write.gameId, newPick)

              if (writeRes.action === 'replaced') replacedCount++
              else insertedCount++

              const remainingStagedIds = new Set(sortedPostseason.slice(i + 1).map((w) => w.gameId))
              const cascadeRes = await cascadePostseasonPicksAfterBracketSave(tx, {
                playerId,
                season,
                persistedBracketLockAt: league.bracket_locks_at,
                beforeBracketPicks: beforePicksSnapshot,
                changedGameId: write.gameId,
                changedPick: newPick,
                regularPicks: afterRegularTeamMap,
                savedAt: baseSavedAt,
                now,
                explicitCascadeAt: allocTs(playerId, 'matchup_cascade', true),
                skipGameIds: remainingStagedIds,
              })

              for (const invalidatedGameId of cascadeRes.invalidatedGameIds) {
                workingPostseasonPicks.delete(invalidatedGameId)
              }
              cascadedCount += cascadeRes.invalidatedGameIds.length
            }
          }
        }
      }

      await tx.commit()
      return {
        status: 'committed',
        committedAt: baseSavedAt,
        insertedCount,
        replacedCount,
        cascadedCount,
        resultInsertedCount,
        resultUpdatedCount,
        advancedGameIds,
      }
    } catch (error) {
      if (tx) {
        try {
          await tx.rollback()
        } catch {
          // Ignore rollback error if transaction already closed.
        }
      }

      if (error instanceof PickWriteConflictError || error instanceof GameResultConflictError) {
        return { status: 'conflict', message: error.message }
      }
      if (error instanceof AdminPickValidationError || error instanceof GameResultValidationError) {
        return { status: 'invalid', message: error.message }
      }

      if (
        errorMatches(error, /SQLITE_BUSY|database is locked/i) &&
        attempt + 1 < MAX_BUSY_RETRIES
      ) {
        await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)))
        continue
      }

      throw error
    }
  }

  return {
    status: 'conflict',
    message: 'Could not complete Administrator commit due to concurrent writes.',
  }
}
