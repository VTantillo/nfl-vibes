import type { Client, Transaction } from '@libsql/client'

import { cascadePostseasonPicksAfterRegularSeasonSave } from './bracket'
import { loadLeagueSession } from './league-session'
import { isAdministratorReplacementReason } from './pick-history'
import {
  errorMatches,
  MAX_BUSY_RETRIES,
  PickWriteConflictError,
  writePickRevisionInTx,
} from './pick-write-utils'
import getLeagueCurrentPicks from './queries/get-league-current-picks.sql'
import getLeaguePickContext from './queries/get-league-pick-context.sql'
import getLeaguePlayers from './queries/get-league-players.sql'
import getPlayerSeasonCurrentPicks from './queries/get-player-season-current-picks.sql'
import getPlayerWeekCurrentPicks from './queries/get-player-week-current-picks.sql'
import getWeeklyPickGames from './queries/get-weekly-pick-games.sql'
import {
  deriveCurrentWeek,
  evaluateWeekEditability,
  resolveWeekLock,
  type WeekEditabilityReason,
} from './week-lock'

export type WeeklyPickTeam = {
  id: string
  shortName: string
  fullName: string
  record: string
}

export type WeeklyPickCurrentPick = {
  pickId: string
  teamId: string
  createdAt: number
  isAdminReplaced: boolean
}

export type WeeklyPickGame = {
  gameId: string
  week: number
  kickoffAt: number | null
  awayTeam: WeeklyPickTeam
  homeTeam: WeeklyPickTeam
  result: {
    status: 'final' | 'tie'
    winningTeamId: string | null
    homeScore: number
    awayScore: number
  } | null
  currentPick: WeeklyPickCurrentPick | null
}

export type WeeklyPickWeekSummary = {
  week: number
  totalGames: number
  resultedGames: number
  lockAt: number | null
  isEditable: boolean
  isLocked: boolean
  editabilityReason: WeekEditabilityReason
  pickedCount: number
  blankCount: number
}

export type LeaguePlayerWeekPicks = {
  playerId: string
  userId: string
  displayName: string
  isOwner: boolean
  isCurrentUser: boolean
  picksByGameId: Record<string, string>
  adminReplacedGameIds: Array<string>
}

export type WeeklyPicksResult =
  | { status: 'unauthorized' }
  | {
      status: 'ready'
      leagueId: string
      leagueName: string
      playerId: string
      season: number | null
      currentUser: {
        id: string
        displayName: string
        isOwner: boolean
      }
      currentWeek: number | null
      selectedWeek: number | null
      lockAt: number | null
      isEditable: boolean
      isLocked: boolean
      editabilityReason: WeekEditabilityReason | null
      pickedCount: number
      blankCount: number
      lastSavedAt: number | null
      weeks: Array<WeeklyPickWeekSummary>
      games: Array<WeeklyPickGame>
      leaguePicks: Array<LeaguePlayerWeekPicks>
    }

export type LoadWeeklyPicksInput = {
  leagueId?: string
  authCookie: string | undefined
  week?: number
  now?: Date
}

type TeamRecordCounts = {
  wins: number
  losses: number
  ties: number
}

function formatTeamRecord(counts: TeamRecordCounts | undefined): string {
  if (!counts) return '0-0'
  return counts.ties > 0
    ? `${counts.wins}-${counts.losses}-${counts.ties}`
    : `${counts.wins}-${counts.losses}`
}

function computeActualTeamRecords(
  rows: ReadonlyArray<{
    home_team_id: string | null
    away_team_id: string | null
    result_status: string | null
    winning_team_id: string | null
  }>,
): Map<string, TeamRecordCounts> {
  const records = new Map<string, TeamRecordCounts>()
  const ensure = (teamId: string): TeamRecordCounts => {
    let entry = records.get(teamId)
    if (!entry) {
      entry = { wins: 0, losses: 0, ties: 0 }
      records.set(teamId, entry)
    }
    return entry
  }

  for (const row of rows) {
    if (!row.home_team_id || !row.away_team_id || row.result_status === null) continue
    const home = ensure(row.home_team_id)
    const away = ensure(row.away_team_id)

    if (row.result_status === 'tie' || row.winning_team_id === null) {
      home.ties++
      away.ties++
    } else if (row.winning_team_id === row.home_team_id) {
      home.wins++
      away.losses++
    } else if (row.winning_team_id === row.away_team_id) {
      away.wins++
      home.losses++
    }
  }

  return records
}

type WeeklyGameRow = Awaited<ReturnType<typeof getWeeklyPickGames.run>>[number]

type SeasonWeekMeta = {
  week: number
  totalGames: number
  resultedGames: number
  rows: Array<WeeklyGameRow>
  lockAt: number | null
  editability: ReturnType<typeof evaluateWeekEditability>
}

function buildSeasonWeekMeta(
  gameRows: ReadonlyArray<WeeklyGameRow>,
  leagueCurrentWeek: number | null,
  leagueLocksAt: number | null,
  now: Date,
): {
  currentWeek: number | null
  gamesByWeek: Map<number, Array<WeeklyGameRow>>
  weekMeta: Array<SeasonWeekMeta>
} {
  const gamesByWeek = new Map<number, Array<WeeklyGameRow>>()
  for (const row of gameRows) {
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

  const currentWeek = deriveCurrentWeek(leagueCurrentWeek, rawWeeks)

  const weekMeta: Array<SeasonWeekMeta> = rawWeeks.map((entry) => {
    const persistedLockAt = entry.week === currentWeek ? leagueLocksAt : null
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

    return {
      ...entry,
      lockAt,
      editability,
    }
  })

  return { currentWeek, gamesByWeek, weekMeta }
}

export async function loadWeeklyPicks(
  db: Client,
  input: LoadWeeklyPicksInput,
): Promise<WeeklyPicksResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const now = input.now ?? new Date()

  const [contextRow, playerRows, gameRows] = await Promise.all([
    getLeaguePickContext.run(db, {
      league_id: session.leagueId,
      user_id: session.currentUser.id,
    }),
    getLeaguePlayers.run(db, { league_id: session.leagueId }),
    getWeeklyPickGames.run(db),
  ])

  if (!contextRow) {
    return { status: 'unauthorized' }
  }

  const season = gameRows[0]?.season ?? contextRow.current_season ?? null
  const pickRows =
    season === null
      ? []
      : await getLeagueCurrentPicks.run(db, {
          league_id: session.leagueId,
          season,
        })

  const teamRecords = computeActualTeamRecords(gameRows)
  const { currentWeek, gamesByWeek, weekMeta } = buildSeasonWeekMeta(
    gameRows,
    contextRow.current_week,
    contextRow.locks_at,
    now,
  )

  const currentPlayerPicksByGame = new Map<string, WeeklyPickCurrentPick>()
  const leaguePicksByPlayer = new Map<string, Record<string, string>>()
  const adminReplacedByPlayer = new Map<string, Set<string>>()

  for (const row of pickRows) {
    const isAdminReplaced = isAdministratorReplacementReason(row.prior_invalidated_reason)

    let playerMap = leaguePicksByPlayer.get(row.player_id)
    if (!playerMap) {
      playerMap = {}
      leaguePicksByPlayer.set(row.player_id, playerMap)
    }
    playerMap[row.game_id] = row.team_id

    if (isAdminReplaced) {
      let replacedSet = adminReplacedByPlayer.get(row.player_id)
      if (!replacedSet) {
        replacedSet = new Set()
        adminReplacedByPlayer.set(row.player_id, replacedSet)
      }
      replacedSet.add(row.game_id)
    }

    if (row.player_id === contextRow.player_id) {
      currentPlayerPicksByGame.set(row.game_id, {
        pickId: row.pick_id,
        teamId: row.team_id,
        createdAt: Number(row.created_at),
        isAdminReplaced,
      })
    }
  }

  const weeks: Array<WeeklyPickWeekSummary> = weekMeta.map(
    ({ week, totalGames, resultedGames, rows, lockAt, editability }) => {
      let pickedCount = 0
      for (const r of rows) {
        if (currentPlayerPicksByGame.has(r.game_id)) pickedCount++
      }

      return {
        week,
        totalGames,
        resultedGames,
        lockAt,
        isEditable: editability.isEditable,
        isLocked: editability.isLocked,
        editabilityReason: editability.reason,
        pickedCount,
        blankCount: totalGames - pickedCount,
      }
    },
  )

  const weekSummaryByNumber = new Map(weeks.map((w) => [w.week, w]))

  const selectedWeek =
    input.week !== undefined && weekSummaryByNumber.has(input.week)
      ? input.week
      : currentWeek !== null && weekSummaryByNumber.has(currentWeek)
        ? currentWeek
        : (weeks[0]?.week ?? null)

  const selectedSummary =
    selectedWeek !== null ? (weekSummaryByNumber.get(selectedWeek) ?? null) : null
  const selectedRows = selectedWeek !== null ? (gamesByWeek.get(selectedWeek) ?? []) : []

  let lastSavedAt: number | null = null
  const games: Array<WeeklyPickGame> = selectedRows.map((row) => {
    const currentPick = currentPlayerPicksByGame.get(row.game_id) ?? null
    if (currentPick && (lastSavedAt === null || currentPick.createdAt > lastSavedAt)) {
      lastSavedAt = currentPick.createdAt
    }

    return {
      gameId: row.game_id,
      week: row.week!,
      kickoffAt: row.kickoff_at,
      awayTeam: {
        id: row.away_team_id!,
        shortName: row.away_short_name,
        fullName: row.away_full_name,
        record: formatTeamRecord(teamRecords.get(row.away_team_id!)),
      },
      homeTeam: {
        id: row.home_team_id!,
        shortName: row.home_short_name,
        fullName: row.home_full_name,
        record: formatTeamRecord(teamRecords.get(row.home_team_id!)),
      },
      result:
        row.result_status === null
          ? null
          : {
              status: row.result_status === 'tie' ? 'tie' : 'final',
              winningTeamId: row.winning_team_id,
              homeScore: row.home_score ?? 0,
              awayScore: row.away_score ?? 0,
            },
      currentPick,
    }
  })

  const selectedGameIds = new Set(games.map((g) => g.gameId))
  const leaguePicks: Array<LeaguePlayerWeekPicks> = playerRows.map((row) => {
    const allPlayerPicks = leaguePicksByPlayer.get(row.player_id) ?? {}
    const playerAdminReplaced = adminReplacedByPlayer.get(row.player_id)
    const weekPicks: Record<string, string> = {}
    const adminReplacedGameIds: Array<string> = []
    for (const gameId of selectedGameIds) {
      const picked = allPlayerPicks[gameId]
      if (picked) {
        weekPicks[gameId] = picked
        if (playerAdminReplaced?.has(gameId)) {
          adminReplacedGameIds.push(gameId)
        }
      }
    }

    return {
      playerId: row.player_id,
      userId: row.user_id,
      displayName: row.display_name,
      isOwner: Boolean(row.is_owner),
      isCurrentUser: row.user_id === session.currentUser.id,
      picksByGameId: weekPicks,
      adminReplacedGameIds,
    }
  })

  return {
    status: 'ready',
    leagueId: session.leagueId,
    leagueName: session.leagueName,
    playerId: contextRow.player_id,
    season,
    currentUser: session.currentUser,
    currentWeek,
    selectedWeek,
    lockAt: selectedSummary?.lockAt ?? null,
    isEditable: selectedSummary?.isEditable ?? false,
    isLocked: selectedSummary?.isLocked ?? true,
    editabilityReason: selectedSummary?.editabilityReason ?? null,
    pickedCount: selectedSummary?.pickedCount ?? 0,
    blankCount: selectedSummary?.blankCount ?? 0,
    lastSavedAt,
    weeks,
    games,
    leaguePicks,
  }
}

export type SaveWeeklyPickEntry = {
  gameId: string
  teamId: string | null
  expectedCurrentPickId: string | null
}

export type SaveWeeklyPicksInput = {
  leagueId?: string
  authCookie: string | undefined
  week: number
  picks: ReadonlyArray<SaveWeeklyPickEntry>
  now?: Date
}

export type SaveWeeklyPicksResult =
  | { status: 'unauthorized' }
  | { status: 'locked'; message: string }
  | { status: 'invalid'; message: string }
  | { status: 'conflict'; message: string }
  | {
      status: 'saved'
      savedAt: number
      insertedCount: number
      replacedCount: number
    }

export async function saveWeeklyPicks(
  db: Client,
  input: SaveWeeklyPicksInput,
): Promise<SaveWeeklyPicksResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const now = input.now ?? new Date()
  const [contextRow, gameRows] = await Promise.all([
    getLeaguePickContext.run(db, {
      league_id: session.leagueId,
      user_id: session.currentUser.id,
    }),
    getWeeklyPickGames.run(db),
  ])
  if (!contextRow) {
    return { status: 'unauthorized' }
  }

  const season = gameRows[0]?.season ?? contextRow.current_season ?? null
  if (season === null) {
    return { status: 'invalid', message: 'No Season schedule is loaded.' }
  }

  const { currentWeek, weekMeta } = buildSeasonWeekMeta(
    gameRows,
    contextRow.current_week,
    contextRow.locks_at,
    now,
  )
  const targetWeekMeta = weekMeta.find((w) => w.week === input.week)
  if (!targetWeekMeta || currentWeek === null) {
    return { status: 'invalid', message: `Week ${input.week} does not exist in this Season.` }
  }

  if (!targetWeekMeta.editability.isEditable) {
    return {
      status: 'locked',
      message: `Week ${input.week} is locked and can no longer be edited.`,
    }
  }

  const gamesById = new Map(targetWeekMeta.rows.map((r) => [r.game_id, r]))
  const seenGameIds = new Set<string>()
  const validatedPicks: Array<{
    gameId: string
    teamId: string
    expectedCurrentPickId: string | null
  }> = []

  for (const entry of input.picks) {
    if (seenGameIds.has(entry.gameId)) {
      return { status: 'invalid', message: `Duplicate Game ${entry.gameId} in bulk save.` }
    }
    seenGameIds.add(entry.gameId)

    const game = gamesById.get(entry.gameId)
    if (!game) {
      return {
        status: 'invalid',
        message: `Game ${entry.gameId} does not belong to Week ${input.week}.`,
      }
    }

    if (entry.teamId === null) {
      return {
        status: 'invalid',
        message: 'Persisted Picks cannot be deleted back to Absent.',
      }
    }

    if (entry.teamId !== game.away_team_id && entry.teamId !== game.home_team_id) {
      return {
        status: 'invalid',
        message: `Team ${entry.teamId} is not playing in Game ${entry.gameId}.`,
      }
    }

    validatedPicks.push({
      gameId: entry.gameId,
      teamId: entry.teamId,
      expectedCurrentPickId: entry.expectedCurrentPickId,
    })
  }

  const savedAt = Math.floor(now.getTime() / 1000)

  for (let attempt = 0; attempt < MAX_BUSY_RETRIES; attempt++) {
    let tx: Transaction | null = null
    try {
      tx = await db.transaction('write')

      const existingRows = await getPlayerWeekCurrentPicks.run(tx, {
        player_id: contextRow.player_id,
        season,
        week: input.week,
      })
      const existingByGameId = new Map(existingRows.map((r) => [r.game_id, r]))

      const beforeRegularPickRows =
        validatedPicks.length > 0
          ? await getPlayerSeasonCurrentPicks.run(tx, {
              player_id: contextRow.player_id,
              season,
            })
          : []
      const beforeRegularPicks = new Map<string, string>()
      for (const row of beforeRegularPickRows) {
        beforeRegularPicks.set(row.game_id, row.team_id)
      }
      const afterRegularPicks = new Map(beforeRegularPicks)

      let insertedCount = 0
      let replacedCount = 0

      for (const entry of validatedPicks) {
        const existing = existingByGameId.get(entry.gameId)
        const writeRes = await writePickRevisionInTx(tx, {
          playerId: contextRow.player_id,
          gameId: entry.gameId,
          teamId: entry.teamId,
          expectedCurrentPickId: entry.expectedCurrentPickId,
          existingCurrentPick: existing
            ? { pickId: existing.pick_id, teamId: existing.team_id }
            : null,
          replacementReason: 'player_changed_pick',
          savedAt,
          ulidTimestampMs: now.getTime(),
          conflictLabel: entry.gameId,
        })

        if (writeRes.action === 'noop') continue

        afterRegularPicks.set(entry.gameId, entry.teamId)
        if (writeRes.action === 'replaced') replacedCount++
        else insertedCount++
      }

      if (insertedCount > 0 || replacedCount > 0) {
        await cascadePostseasonPicksAfterRegularSeasonSave(tx, {
          playerId: contextRow.player_id,
          season,
          persistedBracketLockAt: contextRow.bracket_locks_at,
          beforeRegularPicks,
          afterRegularPicks,
          savedAt,
          now,
        })
      }

      await tx.commit()
      return {
        status: 'saved',
        savedAt,
        insertedCount,
        replacedCount,
      }
    } catch (error) {
      if (tx) {
        try {
          await tx.rollback()
        } catch {
          // Ignore rollback error if transaction already closed.
        }
      }

      if (error instanceof PickWriteConflictError) {
        return { status: 'conflict', message: error.message }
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

  return { status: 'conflict', message: 'Could not complete save due to concurrent writes.' }
}
