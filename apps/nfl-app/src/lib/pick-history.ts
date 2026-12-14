import type { Client } from '@libsql/client'

import { getPostseasonSlotDefinitions, type BracketRound } from './bracket-engine'
import { loadLeagueSession } from './league-session'
import getLeaguePickContext from './queries/get-league-pick-context.sql'
import getLeaguePickHistory from './queries/get-league-pick-history.sql'
import getLeaguePlayers from './queries/get-league-players.sql'
import getLeaguePostseasonPickHistory from './queries/get-league-postseason-pick-history.sql'

export type PickHistoryReasonLabel =
  | 'Current'
  | 'Pick changed'
  | 'Matchup changed'
  | 'Administrator replaced'
  | 'Invalidated'

export type RevisionGroupLabel =
  | 'Initial Picks'
  | 'Pick changed'
  | 'Administrator replaced'
  | 'Matchup changed'

export type PickOperationKind = 'initial' | 'player_change' | 'admin_replace' | 'matchup_cascade'

export type RawPickRevision = {
  pickId: string
  playerId: string
  gameId: string
  teamId: string
  createdAt: number
  invalidatedAt: number | null
  invalidatedReason: string | null
}

export type PickRevisionEntry = {
  pickId: string
  teamId: string
  createdAt: number
  invalidatedAt: number | null
  invalidatedReason: string | null
  isCurrent: boolean
  label: PickHistoryReasonLabel
  friendlyReason: string | null
  isAdministratorAction: boolean
  replacedFromTeamId: string | null
  replacedByTeamId: string | null
}

export type PickHistoryGameMeta = {
  gameId: string
  week: number | null
  awayTeamId: string | null
  homeTeamId: string | null
}

export type PickHistorySectionPhase = 'regular' | 'postseason'

export type PickHistorySectionMeta = {
  key: string
  phase: PickHistorySectionPhase
  label: string
  shortLabel: string
  order: number
}

export type PickHistoryGroupItem = {
  gameId: string
  slotLabel: string
  sectionKey: string
  sectionShortLabel: string
  oldPick: {
    pickId: string
    teamId: string
    createdAt: number
    invalidatedAt: number | null
  } | null
  newPick: {
    pickId: string
    teamId: string
    createdAt: number
  } | null
  friendlyReason: string | null
  isAdministratorAction: boolean
  currentlyAbsent: boolean
  gameChainLength: number
}

export type DerivedRevisionGroup = {
  id: string
  timestamp: number
  label: RevisionGroupLabel
  primarySection: string
  sectionsTouched: Array<string>
  isCascade: boolean
  isBulkInitial: boolean
  items: Array<PickHistoryGroupItem>
}

export type PickHistorySectionBucket = PickHistorySectionMeta & {
  groups: Array<DerivedRevisionGroup>
}

export type PlayerPickHistoryTimeline = {
  sections: Array<PickHistorySectionBucket>
  jumpSections: Array<PickHistorySectionMeta>
  gameChains: Record<string, Array<PickRevisionEntry>>
  totalGroups: number
}

const POSTSEASON_ROUND_META: Record<BracketRound, PickHistorySectionMeta> = {
  WC: { key: 'WC', phase: 'postseason', label: 'Wild Card', shortLabel: 'WC', order: 101 },
  DIV: { key: 'DIV', phase: 'postseason', label: 'Divisional', shortLabel: 'DIV', order: 102 },
  CONF: { key: 'CONF', phase: 'postseason', label: 'Conference', shortLabel: 'CONF', order: 103 },
  SB: { key: 'SB', phase: 'postseason', label: 'Super Bowl', shortLabel: 'SB', order: 104 },
}

const GROUP_LABEL_ORDER: Record<RevisionGroupLabel, number> = {
  'Matchup changed': 0,
  'Administrator replaced': 1,
  'Pick changed': 2,
  'Initial Picks': 3,
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatPickHistoryTimestamp(epochSec: number): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/New_York',
  }).formatToParts(new Date(epochSec * 1000))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const month = MONTHS[Number(get('month')) - 1] ?? ''
  return `${month} ${get('day')}, ${get('hour')}:${get('minute')} ${get('dayPeriod')}`
}

export function isAdministratorReplacementReason(invalidatedReason: string | null): boolean {
  return (
    invalidatedReason === 'administrator_changed_pick' || invalidatedReason === 'admin_changed_pick'
  )
}

export function formatPickHistoryLabel(
  invalidatedAt: number | null,
  invalidatedReason: string | null,
): PickHistoryReasonLabel {
  if (invalidatedAt === null) return 'Current'
  switch (invalidatedReason) {
    case 'player_changed_pick':
      return 'Pick changed'
    case 'projected_matchup_changed':
      return 'Matchup changed'
    case 'admin_changed_pick':
    case 'administrator_changed_pick':
      return 'Administrator replaced'
    default:
      return 'Invalidated'
  }
}

export function formatPickHistoryReason(invalidatedReason: string | null): string | null {
  if (invalidatedReason === null) return null
  switch (invalidatedReason) {
    case 'player_changed_pick':
      return 'Player changed pick'
    case 'projected_matchup_changed':
      return 'Playoff Projection changed this matchup'
    case 'admin_changed_pick':
    case 'administrator_changed_pick':
      return 'Administrator replaced pick'
    default:
      return 'Pick invalidated'
  }
}

export function createOperationTimestampAllocator(
  baseTimestamp: number,
): (playerId: string, kind: PickOperationKind, distinct?: boolean) => number {
  const allocatedByPlayer = new Map<string, Map<PickOperationKind, number>>()
  const nextByPlayer = new Map<string, number>()

  return (playerId: string, kind: PickOperationKind, distinct = false): number => {
    let byKind = allocatedByPlayer.get(playerId)
    if (!byKind) {
      byKind = new Map()
      allocatedByPlayer.set(playerId, byKind)
    }
    if (!distinct) {
      const existing = byKind.get(kind)
      if (existing !== undefined) return existing
    }

    const nextTs = nextByPlayer.get(playerId) ?? baseTimestamp
    if (!distinct) {
      byKind.set(kind, nextTs)
    }
    nextByPlayer.set(playerId, nextTs + 1)
    return nextTs
  }
}

export function deriveGamePickHistory(
  revisions: ReadonlyArray<RawPickRevision>,
): Array<PickRevisionEntry> {
  if (revisions.length === 0) return []

  const sorted = [...revisions].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt
    return a.pickId.localeCompare(b.pickId)
  })

  const entries: Array<PickRevisionEntry> = sorted.map((rev) => ({
    pickId: rev.pickId,
    teamId: rev.teamId,
    createdAt: rev.createdAt,
    invalidatedAt: rev.invalidatedAt,
    invalidatedReason: rev.invalidatedReason,
    isCurrent: rev.invalidatedAt === null,
    label: formatPickHistoryLabel(rev.invalidatedAt, rev.invalidatedReason),
    friendlyReason: formatPickHistoryReason(rev.invalidatedReason),
    isAdministratorAction: isAdministratorReplacementReason(rev.invalidatedReason),
    replacedFromTeamId: null,
    replacedByTeamId: null,
  }))

  for (let i = 0; i < entries.length - 1; i++) {
    const prev = entries[i]!
    const next = entries[i + 1]!
    if (prev.invalidatedAt !== null && prev.invalidatedAt === next.createdAt) {
      prev.replacedByTeamId = next.teamId
      next.replacedFromTeamId = prev.teamId
    }
  }

  return entries
}

function parsePostseasonRound(gameId: string): BracketRound | null {
  if (gameId.endsWith(':POST:SB')) return 'SB'
  if (gameId.includes(':POST:AFC:WC:') || gameId.includes(':POST:NFC:WC:')) return 'WC'
  if (gameId.includes(':POST:AFC:DIV:') || gameId.includes(':POST:NFC:DIV:')) return 'DIV'
  if (gameId.endsWith(':POST:AFC:CONF') || gameId.endsWith(':POST:NFC:CONF')) return 'CONF'
  return null
}

function resolvePostseasonSlotLabel(gameId: string): string {
  const seasonMatch = /^(\d{4}):POST:/.exec(gameId)
  const season = seasonMatch ? Number(seasonMatch[1]) : 2026
  const slot = getPostseasonSlotDefinitions(season).find((s) => s.gameId === gameId)
  if (slot) return slot.label
  return gameId
}

function resolveGameSectionAndLabel(game: PickHistoryGameMeta): {
  section: PickHistorySectionMeta
  slotLabel: string
} | null {
  if (game.week !== null) {
    const key = `W${game.week}`
    return {
      section: {
        key,
        phase: 'regular',
        label: `Week ${game.week}`,
        shortLabel: `Wk ${game.week}`,
        order: game.week,
      },
      slotLabel:
        game.awayTeamId && game.homeTeamId
          ? `${game.awayTeamId} @ ${game.homeTeamId}`
          : game.gameId,
    }
  }

  const round = parsePostseasonRound(game.gameId)
  if (!round) return null
  return {
    section: POSTSEASON_ROUND_META[round],
    slotLabel: resolvePostseasonSlotLabel(game.gameId),
  }
}

export function derivePlayerPickHistory(
  revisions: ReadonlyArray<RawPickRevision>,
  gamesById: Record<string, PickHistoryGameMeta>,
): PlayerPickHistoryTimeline {
  if (revisions.length === 0) {
    return { sections: [], jumpSections: [], gameChains: {}, totalGroups: 0 }
  }

  const revisionsByGame = new Map<string, Array<RawPickRevision>>()
  for (const rev of revisions) {
    let list = revisionsByGame.get(rev.gameId)
    if (!list) {
      list = []
      revisionsByGame.set(rev.gameId, list)
    }
    list.push(rev)
  }

  const gameChains: Record<string, Array<PickRevisionEntry>> = {}
  const hasCurrentPickByGame = new Map<string, boolean>()
  for (const [gameId, list] of revisionsByGame) {
    const chain = deriveGamePickHistory(list)
    gameChains[gameId] = chain
    hasCurrentPickByGame.set(
      gameId,
      chain.some((entry) => entry.isCurrent),
    )
  }

  const sectionMetaByKey = new Map<string, PickHistorySectionMeta>()
  const resolvedGames = new Map<string, { section: PickHistorySectionMeta; slotLabel: string }>()
  for (const [gameId, meta] of Object.entries(gamesById)) {
    const resolved = resolveGameSectionAndLabel(meta)
    if (!resolved) continue
    resolvedGames.set(gameId, resolved)
    sectionMetaByKey.set(resolved.section.key, resolved.section)
  }

  const timestamps = new Set<number>()
  for (const rev of revisions) {
    timestamps.add(rev.createdAt)
    if (rev.invalidatedAt !== null) timestamps.add(rev.invalidatedAt)
  }

  const groups: Array<DerivedRevisionGroup> = []
  const sortedTimestamps = [...timestamps].sort((a, b) => b - a)

  for (const ts of sortedTimestamps) {
    const createdByGame = new Map<string, RawPickRevision>()
    const invalidatedByGame = new Map<string, RawPickRevision>()

    for (const rev of revisions) {
      if (rev.createdAt === ts) createdByGame.set(rev.gameId, rev)
      if (rev.invalidatedAt === ts) invalidatedByGame.set(rev.gameId, rev)
    }

    const gameIds = new Set([...createdByGame.keys(), ...invalidatedByGame.keys()])
    const cascadeItems: Array<PickHistoryGroupItem> = []
    const adminReplaceItems: Array<PickHistoryGroupItem> = []
    const playerReplaceItems: Array<PickHistoryGroupItem> = []
    const creationOnlyItems: Array<PickHistoryGroupItem> = []

    for (const gameId of gameIds) {
      const resolved = resolvedGames.get(gameId)
      if (!resolved) continue
      const oldRev = invalidatedByGame.get(gameId) ?? null
      const newRev = createdByGame.get(gameId) ?? null
      const chain = gameChains[gameId] ?? []
      const item: PickHistoryGroupItem = {
        gameId,
        slotLabel: resolved.slotLabel,
        sectionKey: resolved.section.key,
        sectionShortLabel: resolved.section.shortLabel,
        oldPick: oldRev
          ? {
              pickId: oldRev.pickId,
              teamId: oldRev.teamId,
              createdAt: oldRev.createdAt,
              invalidatedAt: oldRev.invalidatedAt,
            }
          : null,
        newPick: newRev
          ? {
              pickId: newRev.pickId,
              teamId: newRev.teamId,
              createdAt: newRev.createdAt,
            }
          : null,
        friendlyReason: formatPickHistoryReason(oldRev?.invalidatedReason ?? null),
        isAdministratorAction: isAdministratorReplacementReason(oldRev?.invalidatedReason ?? null),
        currentlyAbsent: !(hasCurrentPickByGame.get(gameId) ?? false),
        gameChainLength: chain.length,
      }

      if (oldRev?.invalidatedReason === 'projected_matchup_changed' && newRev === null) {
        cascadeItems.push(item)
      } else if (isAdministratorReplacementReason(oldRev?.invalidatedReason ?? null)) {
        adminReplaceItems.push(item)
      } else if (oldRev?.invalidatedReason === 'player_changed_pick') {
        playerReplaceItems.push(item)
      } else if (oldRev === null && newRev !== null) {
        creationOnlyItems.push(item)
      } else if (oldRev !== null) {
        playerReplaceItems.push(item)
      }
    }

    if (cascadeItems.length > 0) {
      const sortedCascade = [...cascadeItems].sort((a, b) => {
        const orderA = sectionMetaByKey.get(a.sectionKey)?.order ?? 0
        const orderB = sectionMetaByKey.get(b.sectionKey)?.order ?? 0
        if (orderA !== orderB) return orderA - orderB
        return a.gameId.localeCompare(b.gameId)
      })
      const sectionsTouched = [...new Set(sortedCascade.map((i) => i.sectionKey))]
      groups.push({
        id: `${ts}:cascade:${sectionsTouched[0]}`,
        timestamp: ts,
        label: 'Matchup changed',
        primarySection: sectionsTouched[0]!,
        sectionsTouched,
        isCascade: sortedCascade.length > 1 || sectionsTouched.length > 1,
        isBulkInitial: false,
        items: sortedCascade,
      })
    }

    const pushBucketedBySection = (
      items: Array<PickHistoryGroupItem>,
      label: RevisionGroupLabel,
    ) => {
      const bySection = new Map<string, Array<PickHistoryGroupItem>>()
      for (const item of items) {
        let list = bySection.get(item.sectionKey)
        if (!list) {
          list = []
          bySection.set(item.sectionKey, list)
        }
        list.push(item)
      }

      for (const [sectionKey, secItems] of bySection) {
        const sortedItems = [...secItems].sort((a, b) => a.gameId.localeCompare(b.gameId))
        groups.push({
          id: `${ts}:${label}:${sectionKey}`,
          timestamp: ts,
          label,
          primarySection: sectionKey,
          sectionsTouched: [sectionKey],
          isCascade: false,
          isBulkInitial: label === 'Initial Picks' && sortedItems.length > 2,
          items: sortedItems,
        })
      }
    }

    if (adminReplaceItems.length > 0) {
      pushBucketedBySection(adminReplaceItems, 'Administrator replaced')
    }

    if (playerReplaceItems.length > 0) {
      pushBucketedBySection([...playerReplaceItems, ...creationOnlyItems], 'Pick changed')
    } else if (creationOnlyItems.length > 0) {
      pushBucketedBySection(creationOnlyItems, 'Initial Picks')
    }
  }

  const groupsBySection = new Map<string, Array<DerivedRevisionGroup>>()
  for (const group of groups) {
    let list = groupsBySection.get(group.primarySection)
    if (!list) {
      list = []
      groupsBySection.set(group.primarySection, list)
    }
    list.push(group)
  }

  for (const list of groupsBySection.values()) {
    list.sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp
      return GROUP_LABEL_ORDER[a.label] - GROUP_LABEL_ORDER[b.label]
    })
  }

  const presentSections = [...groupsBySection.keys()]
    .map((key) => sectionMetaByKey.get(key))
    .filter((s): s is PickHistorySectionMeta => s !== undefined)

  const jumpSections = [...presentSections].sort((a, b) => a.order - b.order)

  const postseasonSections = presentSections
    .filter((s) => s.phase === 'postseason')
    .sort((a, b) => a.order - b.order)
  const regularSections = presentSections
    .filter((s) => s.phase === 'regular')
    .sort((a, b) => b.order - a.order)

  const sections: Array<PickHistorySectionBucket> = [...postseasonSections, ...regularSections].map(
    (section) => ({
      ...section,
      groups: groupsBySection.get(section.key) ?? [],
    }),
  )

  return {
    sections,
    jumpSections,
    gameChains,
    totalGroups: groups.length,
  }
}

export async function loadLeaguePostseasonPickHistory(
  db: Client,
  leagueId: string,
  season: number,
): Promise<Map<string, Map<string, Array<PickRevisionEntry>>>> {
  const rows = await getLeaguePostseasonPickHistory.run(db, {
    league_id: leagueId,
    season,
  })

  const groupedRaw = new Map<string, Map<string, Array<RawPickRevision>>>()
  for (const row of rows) {
    let byGame = groupedRaw.get(row.player_id)
    if (!byGame) {
      byGame = new Map()
      groupedRaw.set(row.player_id, byGame)
    }
    let list = byGame.get(row.game_id)
    if (!list) {
      list = []
      byGame.set(row.game_id, list)
    }
    list.push({
      pickId: row.pick_id,
      playerId: row.player_id,
      gameId: row.game_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
      invalidatedAt: row.invalidated_at === null ? null : Number(row.invalidated_at),
      invalidatedReason: row.invalidated_reason,
    })
  }

  const result = new Map<string, Map<string, Array<PickRevisionEntry>>>()
  for (const [playerId, byGame] of groupedRaw) {
    const derivedByGame = new Map<string, Array<PickRevisionEntry>>()
    for (const [gameId, rawList] of byGame) {
      derivedByGame.set(gameId, deriveGamePickHistory(rawList))
    }
    result.set(playerId, derivedByGame)
  }

  return result
}

export type PickHistoryPlayer = {
  playerId: string
  userId: string
  displayName: string
  isOwner: boolean
  isCurrentUser: boolean
}

export type LoadLeaguePickHistoryInput = {
  authCookie: string | undefined
  leagueId?: string
  playerId?: string
}

export type LeaguePickHistoryResult =
  | { status: 'unauthorized' }
  | {
      status: 'ready'
      leagueId: string
      leagueName: string
      season: number
      viewerPlayerId: string
      selectedPlayerId: string
      players: Array<PickHistoryPlayer>
      timeline: PlayerPickHistoryTimeline
    }

export async function loadLeaguePickHistory(
  db: Client,
  input: LoadLeaguePickHistoryInput,
): Promise<LeaguePickHistoryResult> {
  const session = await loadLeagueSession(db, input.leagueId, input.authCookie)
  if (session.status === 'unauthorized') {
    return { status: 'unauthorized' }
  }

  const contextRow = await getLeaguePickContext.run(db, {
    league_id: session.leagueId,
    user_id: session.currentUser.id,
  })
  if (!contextRow) {
    return { status: 'unauthorized' }
  }

  const season = Number(contextRow.current_season)
  const viewerPlayerId = contextRow.player_id

  const [playerRows, historyRows] = await Promise.all([
    getLeaguePlayers.run(db, { league_id: session.leagueId }),
    getLeaguePickHistory.run(db, { league_id: session.leagueId, season }),
  ])

  const players: Array<PickHistoryPlayer> = playerRows.map((row) => ({
    playerId: row.player_id,
    userId: row.user_id,
    displayName: row.display_name,
    isOwner: Boolean(row.is_owner),
    isCurrentUser: row.player_id === viewerPlayerId,
  }))

  const selectedPlayerId =
    input.playerId && players.some((p) => p.playerId === input.playerId)
      ? input.playerId
      : viewerPlayerId

  const selectedRevisions: Array<RawPickRevision> = []
  const gamesById: Record<string, PickHistoryGameMeta> = {}

  for (const row of historyRows) {
    if (row.player_id !== selectedPlayerId) continue
    selectedRevisions.push({
      pickId: row.pick_id,
      playerId: row.player_id,
      gameId: row.game_id,
      teamId: row.team_id,
      createdAt: Number(row.created_at),
      invalidatedAt: row.invalidated_at === null ? null : Number(row.invalidated_at),
      invalidatedReason: row.invalidated_reason,
    })
    if (!gamesById[row.game_id]) {
      gamesById[row.game_id] = {
        gameId: row.game_id,
        week: row.week === null ? null : Number(row.week),
        awayTeamId: row.away_team_id,
        homeTeamId: row.home_team_id,
      }
    }
  }

  const timeline = derivePlayerPickHistory(selectedRevisions, gamesById)

  return {
    status: 'ready',
    leagueId: session.leagueId,
    leagueName: session.leagueName,
    season,
    viewerPlayerId,
    selectedPlayerId,
    players,
    timeline,
  }
}
