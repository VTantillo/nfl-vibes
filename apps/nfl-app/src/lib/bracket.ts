import type { Client, Transaction } from '@libsql/client'

import {
  computeBracketInvalidationCascade,
  deriveBracketSlotOutcome,
  deriveProjectedBracket,
  evaluateBracketEditability,
  getPostseasonSlotDefinitions,
  isWildCardGameId,
  resolveBracketLock,
  summarizeBracketRecord,
  type BracketCurrentPick,
  type BracketGameResult,
  type BracketPickOutcomeKind,
  type BracketRecordTotals,
  type BracketRound,
  type BracketSideSource,
  type BracketSlot,
  type BracketSlotGrade,
  type BracketSlotKey,
  type BracketTeamCatalogEntry,
  type BracketTeamSlot,
  type PostseasonGameRowInput,
} from './bracket-engine'
import { loadLeagueSession } from './league-session'
import {
  isAdministratorReplacementReason,
  loadLeaguePostseasonPickHistory,
  type PickRevisionEntry,
} from './pick-history'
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
import getLeaguePickContext from './queries/get-league-pick-context.sql'
import getLeaguePlayers from './queries/get-league-players.sql'
import getLeaguePostseasonCurrentPicks from './queries/get-league-postseason-current-picks.sql'
import getLeaguePostseasonInvalidations from './queries/get-league-postseason-invalidations.sql'
import getPlayerPostseasonCurrentPicks from './queries/get-player-postseason-current-picks.sql'
import getPlayerSeasonCurrentPicks from './queries/get-player-season-current-picks.sql'
import getPostseasonGames from './queries/get-postseason-games.sql'
import getSeasonGamesWithResults from './queries/get-season-games-with-results.sql'
import getTeamsWithDivisions from './queries/get-teams-with-divisions.sql'
import invalidatePickRevision from './queries/invalidate-pick-revision.sql'

export type {
  BracketCurrentPick,
  BracketGameResult,
  BracketPickOutcomeKind,
  BracketRecordTotals,
  BracketRound,
  BracketSideSource,
  BracketSlot,
  BracketSlotGrade,
  BracketSlotKey,
  BracketTeamSlot,
  PickRevisionEntry,
}

function resolveOpponentPlayer(
  players: ReadonlyArray<BracketPlayer>,
  targetPlayerId: string,
  requestedOpponentId: string | undefined,
): BracketPlayer | null {
  if (requestedOpponentId && requestedOpponentId !== targetPlayerId) {
    const matched = players.find((p) => p.id === requestedOpponentId)
    if (matched) return matched
  }
  return players.find((p) => p.id !== targetPlayerId) ?? null
}

function makeInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

function toConferenceId(raw: string): ConferenceId {
  return raw.toUpperCase() === 'NFC' ? 'NFC' : 'AFC'
}

export type BracketPlayer = {
  id: string
  userId: string
  displayName: string
  initials: string
  isOwner: boolean
  isCurrentUser: boolean
  repickCount: number
  postseasonRecord: BracketRecordTotals
}

export type LeagueRepickAlarm = {
  playerId: string
  displayName: string
  repickCount: number
}

export type BracketSlotRepickNotice = {
  invalidatedAt: number
  previousTeamId: string
}

export type BracketSlotDuelRelation = 'agree' | 'disagree' | 'incomplete'

export type BracketSlotOpponentView = {
  playerId: string
  displayName: string
  currentPick: BracketCurrentPick | null
  outcomeKind: BracketPickOutcomeKind
  grade: BracketSlotGrade
  needsRepick: BracketSlotRepickNotice | null
  relation: BracketSlotDuelRelation
  pickHistory: Array<PickRevisionEntry>
}

export type BracketSlotTeamCount = {
  teamId: string
  count: number
  playerIds: Array<string>
  isPlurality: boolean
  includesViewer: boolean
}

export type BracketMeVsFieldStatus = 'with_field' | 'against_field' | 'tied_lead' | 'unpicked'

export type BracketSlotLeaguePlayerPick = {
  playerId: string
  displayName: string
  initials: string
  isCurrentUser: boolean
  currentPick: BracketCurrentPick | null
  outcomeKind: BracketPickOutcomeKind
  grade: BracketSlotGrade
  needsRepick: BracketSlotRepickNotice | null
  pickHistory: Array<PickRevisionEntry>
}

export type BracketSlotLeagueBreakdown = {
  teamCounts: Array<BracketSlotTeamCount>
  pluralityTeamIds: Array<string>
  hasPluralityTie: boolean
  pickedPlayerCount: number
  unpickedCount: number
  unpickedPlayerIds: Array<string>
  meVsField: {
    status: BracketMeVsFieldStatus
    sameAsViewerCount: number
    differentFromViewerCount: number
  }
  playerPicks: Array<BracketSlotLeaguePlayerPick>
}

export type BracketSlotView = BracketSlot & {
  needsRepick: BracketSlotRepickNotice | null
  pickHistory: Array<PickRevisionEntry>
  duelOpponent: BracketSlotOpponentView | null
  leagueBreakdown: BracketSlotLeagueBreakdown
}

export type ProjectedBracketResult =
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
      players: Array<BracketPlayer>
      viewerPlayer: BracketPlayer
      targetPlayer: BracketPlayer
      opponentPlayer: BracketPlayer | null
      duelDisagreementCount: number
      duelAgreementCount: number
      bracketLockAt: number | null
      isBracketLocked: boolean
      isBracketEditable: boolean
      canEdit: boolean
      pickedCount: number
      repickCount: number
      leagueRepickAlarms: Array<LeagueRepickAlarm>
      postseasonRecord: BracketRecordTotals
      playoffTeamsById: Record<string, BracketTeamSlot>
      slots: Array<BracketSlotView>
    }

export type LoadProjectedBracketInput = {
  leagueId?: string
  authCookie: string | undefined
  playerId?: string
  opponentId?: string
  now?: Date
}

type SeasonGameRow = Awaited<ReturnType<typeof getSeasonGamesWithResults.run>>[number]
type TeamRow = Awaited<ReturnType<typeof getTeamsWithDivisions.run>>[number]
type PostseasonGameRow = Awaited<ReturnType<typeof getPostseasonGames.run>>[number]

function buildRegularSeasonInputs(gameRows: ReadonlyArray<SeasonGameRow>): {
  season: number | null
  games: Array<ProjectionGameInput>
} {
  let season: number | null = null
  const games: Array<ProjectionGameInput> = []

  for (const row of gameRows) {
    if (season === null) season = row.season
    if (
      row.week === null ||
      row.week < 1 ||
      row.week > 18 ||
      row.away_team_id === null ||
      row.home_team_id === null
    ) {
      continue
    }
    games.push({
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

  return { season, games }
}

function buildTeamInputs(teamRows: ReadonlyArray<TeamRow>): Array<ProjectionTeamInput> {
  return teamRows.map((row) => ({
    teamId: row.team_id,
    shortName: row.short_name,
    fullName: row.full_name,
    divisionId: row.division_id,
    divisionName: row.division_name,
    conference: toConferenceId(row.conference),
  }))
}

function buildPostseasonInputs(
  postseasonRows: ReadonlyArray<PostseasonGameRow>,
): Array<PostseasonGameRowInput> {
  return postseasonRows.map((row) => ({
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
}

function buildTeamCatalog(
  teams: ReadonlyArray<ProjectionTeamInput>,
): Array<BracketTeamCatalogEntry> {
  return teams.map((t) => ({
    teamId: t.teamId,
    shortName: t.shortName,
    fullName: t.fullName,
    conference: t.conference,
  }))
}

type PostseasonPickRow = Awaited<ReturnType<typeof getPlayerPostseasonCurrentPicks.run>>[number]

function mapPostseasonPickRows(
  rows: ReadonlyArray<PostseasonPickRow>,
): Map<string, BracketCurrentPick> {
  const map = new Map<string, BracketCurrentPick>()
  for (const row of rows) {
    map.set(row.game_id, {
      pickId: row.pick_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
    })
  }
  return map
}

async function persistCascadeInvalidations(
  tx: Transaction,
  playerId: string,
  cascade: ReadonlyArray<{ pickId: string; gameId: string }>,
  savedAt: number,
  explicitCascadeAt?: number,
): Promise<{ invalidatedGameIds: Array<string>; cascadeInvalidatedAt: number | null }> {
  if (cascade.length === 0) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const cascadeInvalidatedAt = explicitCascadeAt ?? savedAt + 1
  for (const item of cascade) {
    await invalidatePickRevision.run(tx, {
      invalidated_at: cascadeInvalidatedAt,
      invalidated_reason: 'projected_matchup_changed',
      pick_id: item.pickId,
      player_id: playerId,
      game_id: item.gameId,
    })
  }

  return {
    invalidatedGameIds: cascade.map((item) => item.gameId),
    cascadeInvalidatedAt,
  }
}

function extractWildCardKickoffs(
  postseasonRows: ReadonlyArray<PostseasonGameRow>,
): Array<number | null> {
  const kickoffs: Array<number | null> = []
  for (const row of postseasonRows) {
    if (isWildCardGameId(row.game_id)) {
      kickoffs.push(row.kickoff_at)
    }
  }
  return kickoffs
}

export async function loadProjectedBracket(
  db: Client,
  input: LoadProjectedBracketInput,
): Promise<ProjectedBracketResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const now = input.now ?? new Date()

  const [contextRow, playerRows, teamRows, gameRows, postseasonRows] = await Promise.all([
    getLeaguePickContext.run(db, {
      league_id: session.leagueId,
      user_id: session.currentUser.id,
    }),
    getLeaguePlayers.run(db, { league_id: session.leagueId }),
    getTeamsWithDivisions.run(db),
    getSeasonGamesWithResults.run(db),
    getPostseasonGames.run(db),
  ])

  if (!contextRow) {
    return { status: 'unauthorized' }
  }

  const basePlayers = playerRows.map((row) => ({
    id: row.player_id,
    userId: row.user_id,
    displayName: row.display_name,
    initials: makeInitials(row.display_name),
    isOwner: Boolean(row.is_owner),
    isCurrentUser: row.user_id === session.currentUser.id,
  }))

  const currentUserPlayerBase = basePlayers.find((p) => p.isCurrentUser) ?? basePlayers[0]
  if (!currentUserPlayerBase) {
    return { status: 'unauthorized' }
  }

  const targetPlayerBase =
    (input.playerId ? basePlayers.find((p) => p.id === input.playerId) : undefined) ??
    currentUserPlayerBase

  const { season: regularSeason, games: regularSeasonGames } = buildRegularSeasonInputs(gameRows)
  const season = postseasonRows[0]?.season ?? regularSeason ?? contextRow.current_season ?? null

  const bracketLockAt = resolveBracketLock({
    wildCardKickoffs: extractWildCardKickoffs(postseasonRows),
    persistedBracketLockAt: contextRow.bracket_locks_at,
    now,
  })
  const editability = evaluateBracketEditability({ lockAt: bracketLockAt, now })
  const canEdit = targetPlayerBase.isCurrentUser && editability.isEditable

  if (season === null) {
    const emptyPlayers: Array<BracketPlayer> = basePlayers.map((p) => ({
      ...p,
      repickCount: 0,
      postseasonRecord: summarizeBracketRecord([]),
    }))
    const emptyViewer =
      emptyPlayers.find((p) => p.id === currentUserPlayerBase.id) ?? emptyPlayers[0]!
    const emptyTarget = emptyPlayers.find((p) => p.id === targetPlayerBase.id) ?? emptyPlayers[0]!
    const emptyOpponent = resolveOpponentPlayer(emptyPlayers, emptyTarget.id, input.opponentId)
    return {
      status: 'ready',
      leagueId: session.leagueId,
      leagueName: session.leagueName,
      season: null,
      currentUser: session.currentUser,
      players: emptyPlayers,
      viewerPlayer: emptyViewer,
      targetPlayer: emptyTarget,
      opponentPlayer: emptyOpponent,
      duelDisagreementCount: 0,
      duelAgreementCount: 0,
      bracketLockAt,
      isBracketLocked: editability.isLocked,
      isBracketEditable: editability.isEditable,
      canEdit,
      pickedCount: 0,
      repickCount: 0,
      leagueRepickAlarms: [],
      postseasonRecord: summarizeBracketRecord([]),
      playoffTeamsById: {},
      slots: [],
    }
  }

  const [regularPickRows, leaguePostseasonPickRows, leagueInvalidationRows, pickHistoryByPlayer] =
    await Promise.all([
      getPlayerSeasonCurrentPicks.run(db, {
        player_id: targetPlayerBase.id,
        season,
      }),
      getLeaguePostseasonCurrentPicks.run(db, {
        league_id: session.leagueId,
        season,
      }),
      getLeaguePostseasonInvalidations.run(db, {
        league_id: session.leagueId,
        season,
      }),
      loadLeaguePostseasonPickHistory(db, session.leagueId, season),
    ])

  const regularPicks = new Map<string, string>()
  for (const row of regularPickRows) {
    regularPicks.set(row.game_id, row.team_id)
  }

  const postseasonPicksByPlayer = new Map<string, Map<string, BracketCurrentPick>>()
  for (const row of leaguePostseasonPickRows) {
    let playerMap = postseasonPicksByPlayer.get(row.player_id)
    if (!playerMap) {
      playerMap = new Map()
      postseasonPicksByPlayer.set(row.player_id, playerMap)
    }
    playerMap.set(row.game_id, {
      pickId: row.pick_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
      isAdminReplaced: isAdministratorReplacementReason(row.prior_invalidated_reason),
    })
  }

  const invalidationsByPlayer = new Map<string, Map<string, BracketSlotRepickNotice>>()
  for (const row of leagueInvalidationRows) {
    if (row.invalidated_at === null) continue
    let playerMap = invalidationsByPlayer.get(row.player_id)
    if (!playerMap) {
      playerMap = new Map()
      invalidationsByPlayer.set(row.player_id, playerMap)
    }
    if (!playerMap.has(row.game_id)) {
      playerMap.set(row.game_id, {
        invalidatedAt: Number(row.invalidated_at),
        previousTeamId: row.team_id,
      })
    }
  }

  const postseasonInputs = buildPostseasonInputs(postseasonRows)
  const resultByGameId = new Map<string, BracketGameResult | null>()
  for (const g of postseasonInputs) {
    resultByGameId.set(g.gameId, g.result ?? null)
  }
  const slotDefs = getPostseasonSlotDefinitions(season)

  const players: Array<BracketPlayer> = basePlayers.map((p) => {
    const pPicks = postseasonPicksByPlayer.get(p.id) ?? new Map<string, BracketCurrentPick>()
    const pInvalidations =
      invalidationsByPlayer.get(p.id) ?? new Map<string, BracketSlotRepickNotice>()

    let pRepickCount = 0
    const outcomes = slotDefs.map((def) => {
      const currentPick = pPicks.get(def.gameId) ?? null
      if (!editability.isLocked && currentPick === null && pInvalidations.has(def.gameId)) {
        pRepickCount++
      }
      return deriveBracketSlotOutcome({
        currentPick,
        result: resultByGameId.get(def.gameId) ?? null,
        isBracketLocked: editability.isLocked,
      })
    })

    return {
      ...p,
      repickCount: pRepickCount,
      postseasonRecord: summarizeBracketRecord(outcomes),
    }
  })

  const viewerPlayer = players.find((p) => p.id === currentUserPlayerBase.id) ?? players[0]!
  const targetPlayer = players.find((p) => p.id === targetPlayerBase.id) ?? players[0]!
  const opponentPlayer = resolveOpponentPlayer(players, targetPlayer.id, input.opponentId)
  const leagueRepickAlarms: Array<LeagueRepickAlarm> = editability.isLocked
    ? []
    : players
        .filter((p) => p.repickCount > 0)
        .map((p) => ({
          playerId: p.id,
          displayName: p.displayName,
          repickCount: p.repickCount,
        }))

  const postseasonPicks =
    postseasonPicksByPlayer.get(targetPlayer.id) ?? new Map<string, BracketCurrentPick>()
  const latestInvalidationByGameId =
    invalidationsByPlayer.get(targetPlayer.id) ?? new Map<string, BracketSlotRepickNotice>()

  const teams = buildTeamInputs(teamRows)
  const teamCatalog = buildTeamCatalog(teams)
  const projected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: regularPicks,
  })
  const actualProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: new Map(),
  })

  const derived = deriveProjectedBracket({
    season,
    conferences: projected.conferences,
    actualConferences: actualProjected.conferences,
    allTeams: teamCatalog,
    postseasonGames: postseasonInputs,
    currentBracketPicks: postseasonPicks,
    isBracketLocked: editability.isLocked,
  })

  const playoffTeamsById: Record<string, BracketTeamSlot> = {}
  for (const conf of projected.conferences) {
    for (const seed of conf.playoffSeeds) {
      playoffTeamsById[seed.teamId] = {
        teamId: seed.teamId,
        shortName: seed.shortName,
        fullName: seed.fullName,
        conference: seed.conference,
        seed: seed.seed,
        isDivisionWinner: seed.isDivisionWinner,
      }
    }
  }
  const teamMetaById = new Map(teams.map((t) => [t.teamId, t]))
  const ensureTeamInCatalog = (teamId: string) => {
    if (playoffTeamsById[teamId]) return
    const teamMeta = teamMetaById.get(teamId)
    if (!teamMeta) return
    playoffTeamsById[teamMeta.teamId] = {
      teamId: teamMeta.teamId,
      shortName: teamMeta.shortName,
      fullName: teamMeta.fullName,
      conference: teamMeta.conference,
      seed: 0,
      isDivisionWinner: false,
    }
  }

  for (const slot of derived.slots) {
    if (slot.awayTeam && !playoffTeamsById[slot.awayTeam.teamId]) {
      playoffTeamsById[slot.awayTeam.teamId] = slot.awayTeam
    }
    if (slot.homeTeam && !playoffTeamsById[slot.homeTeam.teamId]) {
      playoffTeamsById[slot.homeTeam.teamId] = slot.homeTeam
    }
    if (slot.currentPick) {
      ensureTeamInCatalog(slot.currentPick.teamId)
    }
  }
  for (const row of leaguePostseasonPickRows) {
    ensureTeamInCatalog(row.team_id)
  }
  for (const byGame of pickHistoryByPlayer.values()) {
    for (const entries of byGame.values()) {
      for (const entry of entries) {
        ensureTeamInCatalog(entry.teamId)
      }
    }
  }

  let pickedCount = 0
  let duelDisagreementCount = 0
  let duelAgreementCount = 0

  const slots: Array<BracketSlotView> = derived.slots.map((slot) => {
    const needsRepick =
      slot.currentPick !== null
        ? null
        : editability.isLocked
          ? null
          : (latestInvalidationByGameId.get(slot.gameId) ?? null)

    if (slot.currentPick !== null) {
      pickedCount++
    }

    const pickHistory = pickHistoryByPlayer.get(targetPlayer.id)?.get(slot.gameId) ?? []

    const teamPlayerIds = new Map<string, Array<string>>()
    const unpickedPlayerIds: Array<string> = []
    const playerPicks: Array<BracketSlotLeaguePlayerPick> = []
    let pickedPlayerCount = 0

    for (const p of players) {
      const pPick = postseasonPicksByPlayer.get(p.id)?.get(slot.gameId) ?? null
      const pOutcome = deriveBracketSlotOutcome({
        currentPick: pPick,
        result: slot.result,
        isBracketLocked: editability.isLocked,
      })
      const pNeedsRepick =
        pPick !== null || editability.isLocked
          ? null
          : (invalidationsByPlayer.get(p.id)?.get(slot.gameId) ?? null)
      const pHistory = pickHistoryByPlayer.get(p.id)?.get(slot.gameId) ?? []

      playerPicks.push({
        playerId: p.id,
        displayName: p.displayName,
        initials: p.initials,
        isCurrentUser: p.isCurrentUser,
        currentPick: pPick,
        outcomeKind: pOutcome.outcomeKind,
        grade: pOutcome.grade,
        needsRepick: pNeedsRepick,
        pickHistory: pHistory,
      })

      if (pPick) {
        pickedPlayerCount++
        let bucket = teamPlayerIds.get(pPick.teamId)
        if (!bucket) {
          bucket = []
          teamPlayerIds.set(pPick.teamId, bucket)
        }
        bucket.push(p.id)
      } else {
        unpickedPlayerIds.push(p.id)
      }
    }

    let duelOpponent: BracketSlotOpponentView | null = null
    if (opponentPlayer) {
      const oppEntry = playerPicks.find((entry) => entry.playerId === opponentPlayer.id)
      if (oppEntry) {
        let relation: BracketSlotDuelRelation = 'incomplete'
        if (slot.currentPick !== null && oppEntry.currentPick !== null) {
          if (slot.currentPick.teamId === oppEntry.currentPick.teamId) {
            relation = 'agree'
            duelAgreementCount++
          } else {
            relation = 'disagree'
            duelDisagreementCount++
          }
        }
        duelOpponent = {
          playerId: oppEntry.playerId,
          displayName: oppEntry.displayName,
          currentPick: oppEntry.currentPick,
          outcomeKind: oppEntry.outcomeKind,
          grade: oppEntry.grade,
          needsRepick: oppEntry.needsRepick,
          relation,
          pickHistory: oppEntry.pickHistory,
        }
      }
    }

    const sortedTeamEntries = [...teamPlayerIds.entries()].sort((a, b) => {
      if (b[1].length !== a[1].length) return b[1].length - a[1].length
      return a[0].localeCompare(b[0])
    })
    const maxCount = sortedTeamEntries[0]?.[1].length ?? 0
    const pluralityTeamIds =
      maxCount > 0
        ? sortedTeamEntries.filter(([, ids]) => ids.length === maxCount).map(([teamId]) => teamId)
        : []
    const hasPluralityTie = pluralityTeamIds.length > 1
    const viewerTeamId = slot.currentPick?.teamId ?? null

    const teamCounts: Array<BracketSlotTeamCount> = sortedTeamEntries.map(([teamId, ids]) => ({
      teamId,
      count: ids.length,
      playerIds: ids,
      isPlurality: maxCount > 0 && ids.length === maxCount,
      includesViewer: viewerTeamId === teamId,
    }))

    let meVsField: BracketSlotLeagueBreakdown['meVsField']
    if (viewerTeamId === null) {
      meVsField = {
        status: 'unpicked',
        sameAsViewerCount: 0,
        differentFromViewerCount: pickedPlayerCount,
      }
    } else {
      const myCount = teamPlayerIds.get(viewerTeamId)?.length ?? 0
      const sameAsViewerCount = Math.max(0, myCount - 1)
      const differentFromViewerCount = Math.max(0, pickedPlayerCount - myCount)
      const status: BracketMeVsFieldStatus = pluralityTeamIds.includes(viewerTeamId)
        ? hasPluralityTie
          ? 'tied_lead'
          : 'with_field'
        : 'against_field'
      meVsField = {
        status,
        sameAsViewerCount,
        differentFromViewerCount,
      }
    }

    return {
      ...slot,
      needsRepick,
      pickHistory,
      duelOpponent,
      leagueBreakdown: {
        teamCounts,
        pluralityTeamIds,
        hasPluralityTie,
        pickedPlayerCount,
        unpickedCount: unpickedPlayerIds.length,
        unpickedPlayerIds,
        meVsField,
        playerPicks,
      },
    }
  })

  return {
    status: 'ready',
    leagueId: session.leagueId,
    leagueName: session.leagueName,
    season,
    currentUser: session.currentUser,
    players,
    viewerPlayer,
    targetPlayer,
    opponentPlayer,
    duelDisagreementCount,
    duelAgreementCount,
    bracketLockAt,
    isBracketLocked: editability.isLocked,
    isBracketEditable: editability.isEditable,
    canEdit,
    pickedCount,
    repickCount: targetPlayer.repickCount,
    leagueRepickAlarms,
    postseasonRecord: targetPlayer.postseasonRecord,
    playoffTeamsById,
    slots,
  }
}

export type SaveBracketPickInput = {
  leagueId?: string
  authCookie: string | undefined
  gameId: string
  teamId: string
  expectedCurrentPickId: string | null
  now?: Date
}

export type SaveBracketPickResult =
  | { status: 'unauthorized' }
  | { status: 'locked'; message: string }
  | { status: 'invalid'; message: string }
  | { status: 'conflict'; message: string }
  | {
      status: 'saved'
      pickId: string
      savedAt: number
      replaced: boolean
      invalidatedGameIds: Array<string>
      cascadeInvalidatedAt: number | null
    }

class BracketPickValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BracketPickValidationError'
  }
}

export async function saveBracketPick(
  db: Client,
  input: SaveBracketPickInput,
): Promise<SaveBracketPickResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const now = input.now ?? new Date()

  const [contextRow, teamRows, gameRows, postseasonRows] = await Promise.all([
    getLeaguePickContext.run(db, {
      league_id: session.leagueId,
      user_id: session.currentUser.id,
    }),
    getTeamsWithDivisions.run(db),
    getSeasonGamesWithResults.run(db),
    getPostseasonGames.run(db),
  ])

  if (!contextRow) {
    return { status: 'unauthorized' }
  }

  const { season: regularSeason, games: regularSeasonGames } = buildRegularSeasonInputs(gameRows)
  const season = postseasonRows[0]?.season ?? regularSeason ?? contextRow.current_season ?? null
  if (season === null) {
    return { status: 'invalid', message: 'No Season schedule is loaded.' }
  }

  const bracketLockAt = resolveBracketLock({
    wildCardKickoffs: extractWildCardKickoffs(postseasonRows),
    persistedBracketLockAt: contextRow.bracket_locks_at,
    now,
  })
  const editability = evaluateBracketEditability({ lockAt: bracketLockAt, now })
  if (!editability.isEditable) {
    return {
      status: 'locked',
      message: 'The Bracket is locked and can no longer be edited.',
    }
  }

  const postseasonGameIds = new Set(postseasonRows.map((row) => row.game_id))
  if (!postseasonGameIds.has(input.gameId)) {
    return {
      status: 'invalid',
      message: `Postseason Game ${input.gameId} does not exist in this Season.`,
    }
  }

  const teams = buildTeamInputs(teamRows)
  const teamCatalog = buildTeamCatalog(teams)
  const actualProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: new Map(),
  })
  const postseasonInputs = buildPostseasonInputs(postseasonRows)
  const savedAt = Math.floor(now.getTime() / 1000)

  for (let attempt = 0; attempt < MAX_BUSY_RETRIES; attempt++) {
    let tx: Transaction | null = null
    try {
      tx = await db.transaction('write')

      const regularPickRows = await getPlayerSeasonCurrentPicks.run(tx, {
        player_id: contextRow.player_id,
        season,
      })
      const postseasonPickRows = await getPlayerPostseasonCurrentPicks.run(tx, {
        player_id: contextRow.player_id,
        season,
      })

      const regularPicks = new Map<string, string>()
      for (const row of regularPickRows) {
        regularPicks.set(row.game_id, row.team_id)
      }

      const postseasonPicks = mapPostseasonPickRows(postseasonPickRows)

      const projected = computeProjectedStandings({
        teams,
        games: regularSeasonGames,
        currentPicks: regularPicks,
      })

      const currentBracket = deriveProjectedBracket({
        season,
        conferences: projected.conferences,
        actualConferences: actualProjected.conferences,
        allTeams: teamCatalog,
        postseasonGames: postseasonInputs,
        currentBracketPicks: postseasonPicks,
      })

      const targetSlot = currentBracket.slots.find((slot) => slot.gameId === input.gameId)
      if (!targetSlot) {
        throw new BracketPickValidationError(`Postseason slot ${input.gameId} is not valid.`)
      }

      if (!targetSlot.eligibleTeamIds.includes(input.teamId)) {
        throw new BracketPickValidationError(
          `Team ${input.teamId} is not eligible for ${targetSlot.label}.`,
        )
      }

      const existing = postseasonPicks.get(input.gameId) ?? null
      const writeRes = await writePickRevisionInTx(tx, {
        playerId: contextRow.player_id,
        gameId: input.gameId,
        teamId: input.teamId,
        expectedCurrentPickId: input.expectedCurrentPickId,
        existingCurrentPick: existing ? { pickId: existing.pickId, teamId: existing.teamId } : null,
        replacementReason: 'player_changed_pick',
        savedAt,
        ulidTimestampMs: now.getTime(),
        conflictLabel: targetSlot.label,
      })

      if (writeRes.action === 'noop') {
        await tx.commit()
        return {
          status: 'saved',
          pickId: writeRes.pickId,
          savedAt,
          replaced: false,
          invalidatedGameIds: [],
          cascadeInvalidatedAt: null,
        }
      }

      const newPickId = writeRes.pickId

      const cascade = computeBracketInvalidationCascade({
        season,
        beforeConferences: projected.conferences,
        afterConferences: projected.conferences,
        actualConferences: actualProjected.conferences,
        allTeams: teamCatalog,
        postseasonGames: postseasonInputs,
        beforeBracketPicks: postseasonPicks,
        changedBracketPick: {
          gameId: input.gameId,
          pick: {
            pickId: newPickId,
            teamId: input.teamId,
            createdAt: savedAt,
          },
        },
      })

      const { invalidatedGameIds, cascadeInvalidatedAt } = await persistCascadeInvalidations(
        tx,
        contextRow.player_id,
        cascade,
        savedAt,
      )

      await tx.commit()
      return {
        status: 'saved',
        pickId: newPickId,
        savedAt,
        replaced: input.expectedCurrentPickId !== null,
        invalidatedGameIds,
        cascadeInvalidatedAt,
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
      if (error instanceof BracketPickValidationError) {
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

  return { status: 'conflict', message: 'Could not complete save due to concurrent writes.' }
}

/**
 * Runs inside an active write transaction after a Player's regular-season Picks
 * have been updated. If the Bracket Lock has not passed, recomputes the Playoff
 * Projection and invalidates only Current postseason Picks whose own derived
 * Matchup changed, using one shared cascade timestamp.
 */
export async function cascadePostseasonPicksAfterRegularSeasonSave(
  tx: Transaction,
  input: {
    playerId: string
    season: number
    persistedBracketLockAt: number | null
    beforeRegularPicks: ReadonlyMap<string, string>
    afterRegularPicks: ReadonlyMap<string, string>
    savedAt: number
    now: Date
    explicitCascadeAt?: number
    skipGameIds?: ReadonlySet<string>
  },
): Promise<{ invalidatedGameIds: Array<string>; cascadeInvalidatedAt: number | null }> {
  const postseasonRows = await getPostseasonGames.run(tx)
  if (postseasonRows.length === 0) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const bracketLockAt = resolveBracketLock({
    wildCardKickoffs: extractWildCardKickoffs(postseasonRows),
    persistedBracketLockAt: input.persistedBracketLockAt,
    now: input.now,
  })
  const editability = evaluateBracketEditability({ lockAt: bracketLockAt, now: input.now })
  if (!editability.isEditable) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const postseasonPickRows = await getPlayerPostseasonCurrentPicks.run(tx, {
    player_id: input.playerId,
    season: input.season,
  })
  if (postseasonPickRows.length === 0) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const teamRows = await getTeamsWithDivisions.run(tx)
  const gameRows = await getSeasonGamesWithResults.run(tx)

  const teams = buildTeamInputs(teamRows)
  const teamCatalog = buildTeamCatalog(teams)
  const { games: regularSeasonGames } = buildRegularSeasonInputs(gameRows)
  const postseasonInputs = buildPostseasonInputs(postseasonRows)

  const actualProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: new Map(),
  })
  const beforeProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: input.beforeRegularPicks,
  })
  const afterProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: input.afterRegularPicks,
  })

  const postseasonPicks = mapPostseasonPickRows(postseasonPickRows)

  const rawCascade = computeBracketInvalidationCascade({
    season: input.season,
    beforeConferences: beforeProjected.conferences,
    afterConferences: afterProjected.conferences,
    actualConferences: actualProjected.conferences,
    allTeams: teamCatalog,
    postseasonGames: postseasonInputs,
    beforeBracketPicks: postseasonPicks,
  })
  const cascade = input.skipGameIds
    ? rawCascade.filter((item) => !input.skipGameIds!.has(item.gameId))
    : rawCascade

  return persistCascadeInvalidations(
    tx,
    input.playerId,
    cascade,
    input.savedAt,
    input.explicitCascadeAt,
  )
}

/**
 * Runs inside an active write transaction after a Player's postseason Pick has
 * been updated. If the Bracket Lock has not passed, invalidates only downstream
 * Current postseason Picks whose own derived Matchup changed.
 */
export async function cascadePostseasonPicksAfterBracketSave(
  tx: Transaction,
  input: {
    playerId: string
    season: number
    persistedBracketLockAt: number | null
    beforeBracketPicks: ReadonlyMap<string, BracketCurrentPick>
    changedGameId: string
    changedPick: BracketCurrentPick
    regularPicks: ReadonlyMap<string, string>
    savedAt: number
    now: Date
    explicitCascadeAt?: number
    skipGameIds?: ReadonlySet<string>
  },
): Promise<{ invalidatedGameIds: Array<string>; cascadeInvalidatedAt: number | null }> {
  const postseasonRows = await getPostseasonGames.run(tx)
  if (postseasonRows.length === 0) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const bracketLockAt = resolveBracketLock({
    wildCardKickoffs: extractWildCardKickoffs(postseasonRows),
    persistedBracketLockAt: input.persistedBracketLockAt,
    now: input.now,
  })
  const editability = evaluateBracketEditability({ lockAt: bracketLockAt, now: input.now })
  if (!editability.isEditable) {
    return { invalidatedGameIds: [], cascadeInvalidatedAt: null }
  }

  const teamRows = await getTeamsWithDivisions.run(tx)
  const gameRows = await getSeasonGamesWithResults.run(tx)

  const teams = buildTeamInputs(teamRows)
  const teamCatalog = buildTeamCatalog(teams)
  const { games: regularSeasonGames } = buildRegularSeasonInputs(gameRows)
  const postseasonInputs = buildPostseasonInputs(postseasonRows)

  const actualProjected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: new Map(),
  })
  const projected = computeProjectedStandings({
    teams,
    games: regularSeasonGames,
    currentPicks: input.regularPicks,
  })

  const rawCascade = computeBracketInvalidationCascade({
    season: input.season,
    beforeConferences: projected.conferences,
    afterConferences: projected.conferences,
    actualConferences: actualProjected.conferences,
    allTeams: teamCatalog,
    postseasonGames: postseasonInputs,
    beforeBracketPicks: input.beforeBracketPicks,
    changedBracketPick: {
      gameId: input.changedGameId,
      pick: input.changedPick,
    },
  })
  const cascade = input.skipGameIds
    ? rawCascade.filter((item) => !input.skipGameIds!.has(item.gameId))
    : rawCascade

  return persistCascadeInvalidations(
    tx,
    input.playerId,
    cascade,
    input.savedAt,
    input.explicitCascadeAt,
  )
}
