import type { AdminStagedPickWrite } from './admin-picks'

export type AdminStagedPickInput = {
  leagueId: string
  leagueName: string
  playerId: string
  playerName: string
  gameId: string
  matchupLabel: string
  teamId: string
  previousTeamId: string | null
  expectedCurrentPickId: string | null
}

export type AdminStagedPickItem = AdminStagedPickInput & {
  id: string
  sentence: string
}

export function stagedPickKey(leagueId: string, playerId: string, gameId: string): string {
  return `${leagueId}::${playerId}::${gameId}`
}

export function formatStagedPickSentence(input: AdminStagedPickInput): string {
  if (input.previousTeamId !== null) {
    return `${input.leagueName} · Replace ${input.playerName}'s Pick, ${input.matchupLabel}: ${input.previousTeamId} → ${input.teamId} · writes Pick History (administrator_changed_pick)`
  }
  return `${input.leagueName} · Enter ${input.teamId} on ${input.playerName}'s behalf, ${input.matchupLabel} · first entry, no marker`
}

export function stageAdminPick(
  items: ReadonlyArray<AdminStagedPickItem>,
  input: AdminStagedPickInput,
): Array<AdminStagedPickItem> {
  const id = stagedPickKey(input.leagueId, input.playerId, input.gameId)

  // Selecting the already-persisted team cancels any staged change for that cell.
  if (input.previousTeamId !== null && input.teamId === input.previousTeamId) {
    return items.filter((item) => item.id !== id)
  }

  const nextItem: AdminStagedPickItem = {
    ...input,
    id,
    sentence: formatStagedPickSentence(input),
  }

  const existingIndex = items.findIndex((item) => item.id === id)
  if (existingIndex === -1) {
    return [...items, nextItem]
  }

  return items.map((item, idx) => (idx === existingIndex ? nextItem : item))
}

export function removeStagedPick(
  items: ReadonlyArray<AdminStagedPickItem>,
  itemId: string,
): Array<AdminStagedPickItem> {
  return items.filter((item) => item.id !== itemId)
}

export function discardStagedPicks(): Array<AdminStagedPickItem> {
  return []
}

export function buildAdminCommitPayload(
  items: ReadonlyArray<AdminStagedPickItem>,
): Array<AdminStagedPickWrite> {
  return items.map((item) => ({
    leagueId: item.leagueId,
    playerId: item.playerId,
    gameId: item.gameId,
    teamId: item.teamId,
    expectedCurrentPickId: item.expectedCurrentPickId,
  }))
}
