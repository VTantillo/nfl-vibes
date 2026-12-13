import type { Client } from '@libsql/client'

import getLeaguePostseasonPickHistory from './queries/get-league-postseason-pick-history.sql'

export type PickHistoryReasonLabel =
  | 'Current'
  | 'Pick changed'
  | 'Matchup changed'
  | 'Administrator replaced'
  | 'Invalidated'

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
  replacedFromTeamId: string | null
  replacedByTeamId: string | null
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
