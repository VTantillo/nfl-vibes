import type { Client, Transaction } from '@libsql/client'

import {
  computeBracketInvalidationCascade,
  deriveActualPostseasonParticipants,
  evaluateBracketEditability,
  getPostseasonSlotDefinitions,
  isWildCardGameId,
  resolveBracketLock,
  type BracketCurrentPick,
  type BracketRound,
  type BracketTeamCatalogEntry,
  type PostseasonGameRowInput,
} from './bracket-engine'
import { createOperationTimestampAllocator, type PickOperationKind } from './pick-history'
import { errorMatches, MAX_BUSY_RETRIES } from './pick-write-utils'
import {
  computeProjectedStandings,
  type ConferenceId,
  type ProjectionGameInput,
  type ProjectionTeamInput,
} from './projection-engine'
import getAllLeagues from './queries/get-all-leagues.sql'
import getAllSeasonCurrentPicks from './queries/get-all-season-current-picks.sql'
import getPostseasonGames from './queries/get-postseason-games.sql'
import getSeasonGamesWithResults from './queries/get-season-games-with-results.sql'
import getTeamsWithDivisions from './queries/get-teams-with-divisions.sql'
import insertGameResult from './queries/insert-game-result.sql'
import invalidatePickRevision from './queries/invalidate-pick-revision.sql'
import updateGameResult from './queries/update-game-result.sql'
import updatePostseasonGameTeams from './queries/update-postseason-game-teams.sql'

export type GameResultSnapshot = {
  status: 'final' | 'tie'
  winningTeamId: string | null
  homeScore: number
  awayScore: number
}

export type GameResultWriteInput = {
  gameId: string
  homeScore: number
  awayScore: number
  status?: 'final' | 'tie'
  winningTeamId?: string | null
  expectedPriorResult: GameResultSnapshot | null
}

export type ValidateGameResultTarget = {
  gameId: string
  homeTeamId: string | null
  awayTeamId: string | null
  isPostseason: boolean
}

export type ValidatedGameResultOutcome =
  | {
      ok: true
      result: GameResultSnapshot
    }
  | {
      ok: false
      message: string
    }

export class GameResultValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GameResultValidationError'
  }
}

export class GameResultConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GameResultConflictError'
  }
}

export function validateGameResultInput(
  target: ValidateGameResultTarget,
  input: {
    homeScore: number | null | undefined
    awayScore: number | null | undefined
    status?: 'final' | 'tie' | null
    winningTeamId?: string | null
  },
): ValidatedGameResultOutcome {
  if (!target.homeTeamId || !target.awayTeamId) {
    return {
      ok: false,
      message: `Game ${target.gameId} does not have both actual participants set yet.`,
    }
  }

  const { homeScore, awayScore } = input
  if (
    homeScore === null ||
    homeScore === undefined ||
    awayScore === null ||
    awayScore === undefined ||
    !Number.isFinite(homeScore) ||
    !Number.isFinite(awayScore) ||
    !Number.isInteger(homeScore) ||
    !Number.isInteger(awayScore)
  ) {
    return {
      ok: false,
      message: `Both final home and away scores are required as whole numbers for ${target.gameId}.`,
    }
  }

  if (homeScore < 0 || awayScore < 0) {
    return {
      ok: false,
      message: `Final scores cannot be negative for ${target.gameId}.`,
    }
  }

  if (homeScore === awayScore) {
    if (target.isPostseason) {
      return {
        ok: false,
        message: `Postseason Game ${target.gameId} requires a winner and cannot end in a tie.`,
      }
    }
    if (input.status !== undefined && input.status !== null && input.status !== 'tie') {
      return {
        ok: false,
        message: `Equal scores (${awayScore}-${homeScore}) for ${target.gameId} must have tie status.`,
      }
    }
    if (input.winningTeamId !== undefined && input.winningTeamId !== null) {
      return {
        ok: false,
        message: `Equal scores (${awayScore}-${homeScore}) for ${target.gameId} cannot have a winning Team.`,
      }
    }
    return {
      ok: true,
      result: {
        status: 'tie',
        winningTeamId: null,
        homeScore,
        awayScore,
      },
    }
  }

  const derivedWinner = homeScore > awayScore ? target.homeTeamId : target.awayTeamId
  if (input.status !== undefined && input.status !== null && input.status !== 'final') {
    return {
      ok: false,
      message: `Unequal scores (${awayScore}-${homeScore}) for ${target.gameId} cannot have tie status.`,
    }
  }
  if (input.winningTeamId !== undefined) {
    if (input.winningTeamId !== derivedWinner) {
      return {
        ok: false,
        message: `Winner ${input.winningTeamId ?? 'none'} conflicts with final score (${target.awayTeamId} ${awayScore} @ ${target.homeTeamId} ${homeScore}).`,
      }
    }
  }

  return {
    ok: true,
    result: {
      status: 'final',
      winningTeamId: derivedWinner,
      homeScore,
      awayScore,
    },
  }
}

export function resultsEqual(a: GameResultSnapshot | null, b: GameResultSnapshot | null): boolean {
  if (a === null && b === null) return true
  if (a === null || b === null) return false
  return (
    a.status === b.status &&
    a.winningTeamId === b.winningTeamId &&
    a.homeScore === b.homeScore &&
    a.awayScore === b.awayScore
  )
}

export type ApplyGameResultsInTxInput = {
  writes: ReadonlyArray<GameResultWriteInput>
  now: Date
  allocTs?: (playerId: string, kind: PickOperationKind, distinct?: boolean) => number
  skipCascadeGameIdsByPlayer?: ReadonlyMap<string, ReadonlySet<string>>
}

export type ApplyGameResultsResult = {
  insertedCount: number
  updatedCount: number
  cascadedCount: number
  advancedGameIds: Array<string>
}

export async function applyGameResultsInTx(
  tx: Transaction,
  input: ApplyGameResultsInTxInput,
): Promise<ApplyGameResultsResult> {
  if (input.writes.length === 0) {
    return { insertedCount: 0, updatedCount: 0, cascadedCount: 0, advancedGameIds: [] }
  }

  const seenGameIds = new Set<string>()
  for (const w of input.writes) {
    if (seenGameIds.has(w.gameId)) {
      throw new GameResultValidationError(`Duplicate Game Result write for ${w.gameId}.`)
    }
    seenGameIds.add(w.gameId)
  }

  const [regularRows, postseasonRows] = await Promise.all([
    getSeasonGamesWithResults.run(tx),
    getPostseasonGames.run(tx),
  ])

  type GameRecord = {
    gameId: string
    season: number
    kickoffAt: number | null
    homeTeamId: string | null
    awayTeamId: string | null
    isPostseason: boolean
    currentResult: GameResultSnapshot | null
  }

  const gameById = new Map<string, GameRecord>()
  for (const row of regularRows) {
    if (row.week === null) continue
    gameById.set(row.game_id, {
      gameId: row.game_id,
      season: row.season,
      kickoffAt: null,
      homeTeamId: row.home_team_id,
      awayTeamId: row.away_team_id,
      isPostseason: false,
      currentResult:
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
  for (const row of postseasonRows) {
    gameById.set(row.game_id, {
      gameId: row.game_id,
      season: row.season,
      kickoffAt: row.kickoff_at,
      homeTeamId: row.home_team_id,
      awayTeamId: row.away_team_id,
      isPostseason: true,
      currentResult:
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

  const season = postseasonRows[0]?.season ?? regularRows[0]?.season ?? null
  const roundOrderByRound: Record<BracketRound, number> = { WC: 0, DIV: 1, CONF: 2, SB: 3 }
  const slotRoundOrderByGameId = new Map<string, number>(
    season !== null
      ? getPostseasonSlotDefinitions(season).map((slot) => [
          slot.gameId,
          roundOrderByRound[slot.round],
        ])
      : [],
  )

  const orderedWrites = [...input.writes].sort(
    (a, b) =>
      (slotRoundOrderByGameId.get(a.gameId) ?? -1) - (slotRoundOrderByGameId.get(b.gameId) ?? -1),
  )

  const snapshotRegularProjectionGames = (): Array<ProjectionGameInput> => {
    const list: Array<ProjectionGameInput> = []
    for (const row of regularRows) {
      if (row.week === null || row.week < 1 || row.week > 18) continue
      const rec = gameById.get(row.game_id)
      if (!rec || !rec.awayTeamId || !rec.homeTeamId) continue
      list.push({
        gameId: rec.gameId,
        week: row.week,
        awayTeamId: rec.awayTeamId,
        homeTeamId: rec.homeTeamId,
        result: rec.currentResult,
      })
    }
    return list
  }

  const snapshotPostseasonInputs = (): Array<PostseasonGameRowInput> =>
    postseasonRows.map((row) => {
      const rec = gameById.get(row.game_id)!
      return {
        gameId: rec.gameId,
        kickoffAt: rec.kickoffAt,
        actualHomeTeamId: rec.homeTeamId,
        actualAwayTeamId: rec.awayTeamId,
        result: rec.currentResult,
      }
    })

  const beforeRegularProjectionGames = snapshotRegularProjectionGames()
  const beforePostseasonInputs = snapshotPostseasonInputs()

  let insertedCount = 0
  let updatedCount = 0
  const advancedGameIdSet = new Set<string>()

  const advancePostseasonParticipants = async () => {
    if (season === null || postseasonRows.length === 0) return
    const currentPostseasonInputs = snapshotPostseasonInputs()
    const derived = deriveActualPostseasonParticipants(season, currentPostseasonInputs)
    for (const slot of derived) {
      const rec = gameById.get(slot.gameId)
      if (!rec) continue
      if (rec.homeTeamId === slot.homeTeamId && rec.awayTeamId === slot.awayTeamId) {
        continue
      }
      await updatePostseasonGameTeams.run(tx, {
        game_id: slot.gameId,
        home_team_id: slot.homeTeamId,
        away_team_id: slot.awayTeamId,
      })
      rec.homeTeamId = slot.homeTeamId
      rec.awayTeamId = slot.awayTeamId
      advancedGameIdSet.add(slot.gameId)
    }
  }

  for (const write of orderedWrites) {
    const game = gameById.get(write.gameId)
    if (!game) {
      throw new GameResultValidationError(`Game ${write.gameId} does not exist.`)
    }

    const validated = validateGameResultInput(game, {
      homeScore: write.homeScore,
      awayScore: write.awayScore,
      status: write.status,
      winningTeamId: write.winningTeamId,
    })
    if (!validated.ok) {
      throw new GameResultValidationError(validated.message)
    }

    if (!resultsEqual(game.currentResult, write.expectedPriorResult)) {
      throw new GameResultConflictError(
        `Game Result for ${write.gameId} changed in another session. Refresh and try again.`,
      )
    }

    if (resultsEqual(game.currentResult, validated.result)) {
      continue
    }

    if (write.expectedPriorResult === null) {
      const insertRes = await insertGameResult.try(tx, {
        game_id: write.gameId,
        winning_team_id: validated.result.winningTeamId,
        home_score: validated.result.homeScore,
        away_score: validated.result.awayScore,
        result_status: validated.result.status,
      })
      if (insertRes.error) {
        if (
          insertRes.error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
          insertRes.error.code === 'SQLITE_CONSTRAINT_UNIQUE'
        ) {
          throw new GameResultConflictError(
            `Game Result for ${write.gameId} was already written in another session. Refresh and try again.`,
          )
        }
        throw insertRes.error
      }
      insertedCount++
    } else {
      const updated = await updateGameResult.run(tx, {
        game_id: write.gameId,
        winning_team_id: validated.result.winningTeamId,
        home_score: validated.result.homeScore,
        away_score: validated.result.awayScore,
        result_status: validated.result.status,
        expected_home_score: write.expectedPriorResult.homeScore,
        expected_away_score: write.expectedPriorResult.awayScore,
        expected_result_status: write.expectedPriorResult.status,
        expected_winning_team_id: write.expectedPriorResult.winningTeamId,
      })
      if (!updated) {
        throw new GameResultConflictError(
          `Game Result for ${write.gameId} changed in another session. Refresh and try again.`,
        )
      }
      updatedCount++
    }

    game.currentResult = validated.result
    if (game.isPostseason) {
      await advancePostseasonParticipants()
    }
  }

  let cascadedCount = 0
  if (insertedCount + updatedCount > 0 && season !== null && postseasonRows.length > 0) {
    const leagueRows = await getAllLeagues.run(tx)
    const wildCardKickoffs = postseasonRows
      .filter((r) => isWildCardGameId(r.game_id))
      .map((r) => r.kickoff_at)

    const unlockedLeagueIds = new Set<string>()
    for (const league of leagueRows) {
      const lockAt = resolveBracketLock({
        wildCardKickoffs,
        persistedBracketLockAt: league.bracket_locks_at,
        now: input.now,
      })
      const editability = evaluateBracketEditability({ lockAt, now: input.now })
      if (editability.isEditable) {
        unlockedLeagueIds.add(league.league_id)
      }
    }

    if (unlockedLeagueIds.size > 0) {
      const [teamRows, allPickRows] = await Promise.all([
        getTeamsWithDivisions.run(tx),
        getAllSeasonCurrentPicks.run(tx, { season }),
      ])

      const picksByPlayer = new Map<
        string,
        { regular: Map<string, string>; postseason: Map<string, BracketCurrentPick> }
      >()
      for (const row of allPickRows) {
        if (!unlockedLeagueIds.has(row.league_id)) continue
        let bucket = picksByPlayer.get(row.player_id)
        if (!bucket) {
          bucket = { regular: new Map(), postseason: new Map() }
          picksByPlayer.set(row.player_id, bucket)
        }
        if (row.week === null) {
          bucket.postseason.set(row.game_id, {
            pickId: row.pick_id,
            teamId: row.team_id,
            createdAt: Number(row.created_at),
          })
        } else {
          bucket.regular.set(row.game_id, row.team_id)
        }
      }

      const playersWithPostseasonPicks = [...picksByPlayer.entries()].filter(
        ([, bucket]) => bucket.postseason.size > 0,
      )

      if (playersWithPostseasonPicks.length > 0) {
        const toConferenceId = (raw: string): ConferenceId =>
          raw.toUpperCase() === 'NFC' ? 'NFC' : 'AFC'
        const teams: Array<ProjectionTeamInput> = teamRows.map((row) => ({
          teamId: row.team_id,
          shortName: row.short_name,
          fullName: row.full_name,
          divisionId: row.division_id,
          divisionName: row.division_name,
          conference: toConferenceId(row.conference),
        }))
        const teamCatalog: Array<BracketTeamCatalogEntry> = teams.map((t) => ({
          teamId: t.teamId,
          shortName: t.shortName,
          fullName: t.fullName,
          conference: t.conference,
        }))

        const afterRegularProjectionGames = snapshotRegularProjectionGames()
        const afterPostseasonInputs = snapshotPostseasonInputs()

        const beforeActualProjected = computeProjectedStandings({
          teams,
          games: beforeRegularProjectionGames,
          currentPicks: new Map(),
        })
        const afterActualProjected = computeProjectedStandings({
          teams,
          games: afterRegularProjectionGames,
          currentPicks: new Map(),
        })

        const baseSavedAt = Math.floor(input.now.getTime() / 1000)
        const allocTs = input.allocTs ?? createOperationTimestampAllocator(baseSavedAt)

        for (const [playerId, bucket] of playersWithPostseasonPicks) {
          const beforeProjected = computeProjectedStandings({
            teams,
            games: beforeRegularProjectionGames,
            currentPicks: bucket.regular,
          })
          const afterProjected = computeProjectedStandings({
            teams,
            games: afterRegularProjectionGames,
            currentPicks: bucket.regular,
          })

          const rawCascade = computeBracketInvalidationCascade({
            season,
            beforeConferences: beforeProjected.conferences,
            afterConferences: afterProjected.conferences,
            beforeActualConferences: beforeActualProjected.conferences,
            afterActualConferences: afterActualProjected.conferences,
            allTeams: teamCatalog,
            postseasonGames: afterPostseasonInputs,
            beforePostseasonGames: beforePostseasonInputs,
            afterPostseasonGames: afterPostseasonInputs,
            beforeBracketPicks: bucket.postseason,
          })

          const skipIds = input.skipCascadeGameIdsByPlayer?.get(playerId)
          const cascade = skipIds
            ? rawCascade.filter((item) => !skipIds.has(item.gameId))
            : rawCascade

          if (cascade.length === 0) continue

          const cascadeAt = allocTs(playerId, 'matchup_cascade', true)
          for (const item of cascade) {
            await invalidatePickRevision.run(tx, {
              invalidated_at: cascadeAt,
              invalidated_reason: 'projected_matchup_changed',
              pick_id: item.pickId,
              player_id: playerId,
              game_id: item.gameId,
            })
          }
          cascadedCount += cascade.length
        }
      }
    }
  }

  return {
    insertedCount,
    updatedCount,
    cascadedCount,
    advancedGameIds: [...advancedGameIdSet],
  }
}

export type WriteGameResultsInput = {
  writes: ReadonlyArray<GameResultWriteInput>
  now?: Date
}

export type WriteGameResultsResult =
  | { status: 'invalid'; message: string }
  | { status: 'conflict'; message: string }
  | {
      status: 'committed'
      committedAt: number
      insertedCount: number
      updatedCount: number
      cascadedCount: number
      advancedGameIds: Array<string>
    }

export async function writeGameResults(
  db: Client,
  input: WriteGameResultsInput,
): Promise<WriteGameResultsResult> {
  const now = input.now ?? new Date()
  const baseSavedAt = Math.floor(now.getTime() / 1000)

  if (input.writes.length === 0) {
    return {
      status: 'committed',
      committedAt: baseSavedAt,
      insertedCount: 0,
      updatedCount: 0,
      cascadedCount: 0,
      advancedGameIds: [],
    }
  }

  for (let attempt = 0; attempt < MAX_BUSY_RETRIES; attempt++) {
    let tx: Transaction | null = null
    try {
      tx = await db.transaction('write')
      const allocTs = createOperationTimestampAllocator(baseSavedAt)
      const res = await applyGameResultsInTx(tx, {
        writes: input.writes,
        now,
        allocTs,
      })
      await tx.commit()
      return {
        status: 'committed',
        committedAt: baseSavedAt,
        ...res,
      }
    } catch (error) {
      if (tx) {
        try {
          await tx.rollback()
        } catch {
          // Ignore rollback error if transaction already closed.
        }
      }
      if (error instanceof GameResultValidationError) {
        return { status: 'invalid', message: error.message }
      }
      if (error instanceof GameResultConflictError) {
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

  return {
    status: 'conflict',
    message: 'Could not complete Game Result write due to concurrent writes.',
  }
}
