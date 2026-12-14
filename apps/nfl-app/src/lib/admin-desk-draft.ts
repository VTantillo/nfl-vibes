import type { AdminStagedPickWrite } from './admin-picks'
import {
  resultsEqual,
  validateGameResultInput,
  type GameResultSnapshot,
  type GameResultWriteInput,
} from './game-results'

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
  kind: 'pick'
  id: string
  sentence: string
}

export type AdminStagedResultInput = {
  gameId: string
  matchupLabel: string
  awayTeamId: string | null
  homeTeamId: string | null
  isPostseason: boolean
  awayScore: number | null | undefined
  homeScore: number | null | undefined
  status?: 'final' | 'tie' | null
  winningTeamId?: string | null
  expectedPriorResult: GameResultSnapshot | null
}

export type AdminStagedResultItem = {
  kind: 'result'
  id: string
  gameId: string
  matchupLabel: string
  awayTeamId: string
  homeTeamId: string
  isPostseason: boolean
  result: GameResultSnapshot
  expectedPriorResult: GameResultSnapshot | null
  sentence: string
}

export type AdminStagedItem = AdminStagedPickItem | AdminStagedResultItem

export function stagedPickKey(leagueId: string, playerId: string, gameId: string): string {
  return `pick::${leagueId}::${playerId}::${gameId}`
}

export function stagedResultKey(gameId: string): string {
  return `result::${gameId}`
}

export function formatStagedPickSentence(input: AdminStagedPickInput): string {
  if (input.previousTeamId !== null) {
    return `${input.leagueName} · Replace ${input.playerName}'s Pick, ${input.matchupLabel}: ${input.previousTeamId} → ${input.teamId} · writes Pick History (administrator_changed_pick)`
  }
  return `${input.leagueName} · Enter ${input.teamId} on ${input.playerName}'s behalf, ${input.matchupLabel} · first entry, no marker`
}

export function formatResultOutcomeLabel(result: GameResultSnapshot): string {
  if (result.status === 'tie' || result.winningTeamId === null) {
    return `TIE ${result.awayScore}-${result.homeScore}`
  }
  return `${result.winningTeamId} ${result.awayScore}-${result.homeScore}`
}

export function formatStagedResultSentence(input: {
  matchupLabel: string
  result: GameResultSnapshot
  expectedPriorResult: GameResultSnapshot | null
}): string {
  const nextLabel = formatResultOutcomeLabel(input.result)
  if (input.expectedPriorResult === null) {
    return `Enter final for ${input.matchupLabel}: ${nextLabel} · global NFL result, Grades re-derive in every League`
  }
  const prevLabel = formatResultOutcomeLabel(input.expectedPriorResult)
  return `Correct result for ${input.matchupLabel}: ${prevLabel} → ${nextLabel} · silent, in place, every League re-grades`
}

export function stageAdminPick(
  items: ReadonlyArray<AdminStagedPickItem>,
  input: AdminStagedPickInput,
): Array<AdminStagedPickItem>
export function stageAdminPick(
  items: ReadonlyArray<AdminStagedItem>,
  input: AdminStagedPickInput,
): Array<AdminStagedItem>
export function stageAdminPick(
  items: ReadonlyArray<AdminStagedItem>,
  input: AdminStagedPickInput,
): Array<AdminStagedItem> {
  const id = stagedPickKey(input.leagueId, input.playerId, input.gameId)

  // Selecting the already-persisted team cancels any staged change for that cell.
  if (input.previousTeamId !== null && input.teamId === input.previousTeamId) {
    return items.filter((item) => item.id !== id)
  }

  const nextItem: AdminStagedPickItem = {
    ...input,
    kind: 'pick',
    id,
    sentence: formatStagedPickSentence(input),
  }

  const existingIndex = items.findIndex((item) => item.id === id)
  if (existingIndex === -1) {
    return [...items, nextItem]
  }

  return items.map((item, idx) => (idx === existingIndex ? nextItem : item))
}

export function stageAdminResult(
  items: ReadonlyArray<AdminStagedItem>,
  input: AdminStagedResultInput,
): { ok: true; items: Array<AdminStagedItem> } | { ok: false; message: string } {
  const validated = validateGameResultInput(
    {
      gameId: input.gameId,
      homeTeamId: input.homeTeamId,
      awayTeamId: input.awayTeamId,
      isPostseason: input.isPostseason,
    },
    {
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      status: input.status,
      winningTeamId: input.winningTeamId,
    },
  )

  if (!validated.ok) {
    return { ok: false, message: validated.message }
  }

  const id = stagedResultKey(input.gameId)

  // Staging the exact same Result as expectedPriorResult cancels any staged edit for this Game.
  if (resultsEqual(input.expectedPriorResult, validated.result)) {
    return {
      ok: true,
      items: items.filter((item) => item.id !== id),
    }
  }

  const nextItem: AdminStagedResultItem = {
    kind: 'result',
    id,
    gameId: input.gameId,
    matchupLabel: input.matchupLabel,
    awayTeamId: input.awayTeamId!,
    homeTeamId: input.homeTeamId!,
    isPostseason: input.isPostseason,
    result: validated.result,
    expectedPriorResult: input.expectedPriorResult,
    sentence: formatStagedResultSentence({
      matchupLabel: input.matchupLabel,
      result: validated.result,
      expectedPriorResult: input.expectedPriorResult,
    }),
  }

  const existingIndex = items.findIndex((item) => item.id === id)
  if (existingIndex === -1) {
    return { ok: true, items: [...items, nextItem] }
  }

  return {
    ok: true,
    items: items.map((item, idx) => (idx === existingIndex ? nextItem : item)),
  }
}

export function removeStagedItem(
  items: ReadonlyArray<AdminStagedItem>,
  itemId: string,
): Array<AdminStagedItem> {
  return items.filter((item) => item.id !== itemId)
}

export function removeStagedPick(
  items: ReadonlyArray<AdminStagedPickItem>,
  itemId: string,
): Array<AdminStagedPickItem> {
  return items.filter((item) => item.id !== itemId)
}

export function discardStagedPicks(): Array<never> {
  return []
}

export function buildAdminCommitPayload(
  items: ReadonlyArray<AdminStagedItem>,
): Array<AdminStagedPickWrite> {
  return items
    .filter((item): item is AdminStagedPickItem => item.kind === 'pick')
    .map((item) => ({
      leagueId: item.leagueId,
      playerId: item.playerId,
      gameId: item.gameId,
      teamId: item.teamId,
      expectedCurrentPickId: item.expectedCurrentPickId,
    }))
}

export function buildAdminChangesPayload(items: ReadonlyArray<AdminStagedItem>): {
  pickWrites: Array<AdminStagedPickWrite>
  resultWrites: Array<GameResultWriteInput>
} {
  const pickWrites: Array<AdminStagedPickWrite> = []
  const resultWrites: Array<GameResultWriteInput> = []

  for (const item of items) {
    if (item.kind === 'pick') {
      pickWrites.push({
        leagueId: item.leagueId,
        playerId: item.playerId,
        gameId: item.gameId,
        teamId: item.teamId,
        expectedCurrentPickId: item.expectedCurrentPickId,
      })
    } else {
      resultWrites.push({
        gameId: item.gameId,
        homeScore: item.result.homeScore,
        awayScore: item.result.awayScore,
        status: item.result.status,
        winningTeamId: item.result.winningTeamId,
        expectedPriorResult: item.expectedPriorResult,
      })
    }
  }

  return { pickWrites, resultWrites }
}
