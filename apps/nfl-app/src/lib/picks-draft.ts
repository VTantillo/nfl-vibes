import type { SaveWeeklyPickEntry, WeeklyPickGame } from './weekly-picks'

export type PersistedPickRef = {
  pickId: string
  teamId: string
}

export type PicksDraftState = {
  choices: Record<string, string | undefined>
  persisted: Record<string, PersistedPickRef | undefined>
  acknowledgedBlanks: Record<string, boolean | undefined>
}

export function createPicksDraft(games: ReadonlyArray<WeeklyPickGame>): PicksDraftState {
  const choices: Record<string, string | undefined> = {}
  const persisted: Record<string, PersistedPickRef | undefined> = {}

  for (const game of games) {
    if (game.currentPick) {
      choices[game.gameId] = game.currentPick.teamId
      persisted[game.gameId] = {
        pickId: game.currentPick.pickId,
        teamId: game.currentPick.teamId,
      }
    }
  }

  return {
    choices,
    persisted,
    acknowledgedBlanks: {},
  }
}

export function selectDraftPick(
  draft: PicksDraftState,
  gameId: string,
  teamId: string,
): PicksDraftState {
  const nextAcknowledged = { ...draft.acknowledgedBlanks }
  delete nextAcknowledged[gameId]
  return {
    ...draft,
    choices: {
      ...draft.choices,
      [gameId]: teamId,
    },
    acknowledgedBlanks: nextAcknowledged,
  }
}

export function clearDraftPick(draft: PicksDraftState, gameId: string): PicksDraftState {
  // Persisted Current Picks can only be replaced, never deleted back to Absent.
  if (draft.persisted[gameId]) {
    return draft
  }

  if (draft.choices[gameId] === undefined && !draft.acknowledgedBlanks[gameId]) {
    return draft
  }

  const nextChoices = { ...draft.choices }
  delete nextChoices[gameId]
  const nextAcknowledged = { ...draft.acknowledgedBlanks }
  delete nextAcknowledged[gameId]

  return {
    ...draft,
    choices: nextChoices,
    acknowledgedBlanks: nextAcknowledged,
  }
}

export function togglePhoneDraftPick(
  draft: PicksDraftState,
  gameId: string,
  teamId: string,
): PicksDraftState {
  if (draft.choices[gameId] === teamId) {
    return clearDraftPick(draft, gameId)
  }
  return selectDraftPick(draft, gameId, teamId)
}

export function acknowledgeBlank(draft: PicksDraftState, gameId: string): PicksDraftState {
  if (draft.choices[gameId]) return draft
  return {
    ...draft,
    acknowledgedBlanks: {
      ...draft.acknowledgedBlanks,
      [gameId]: true,
    },
  }
}

export function undoAcknowledgeBlank(draft: PicksDraftState, gameId: string): PicksDraftState {
  if (!draft.acknowledgedBlanks[gameId]) return draft
  const nextAcknowledged = { ...draft.acknowledgedBlanks }
  delete nextAcknowledged[gameId]
  return {
    ...draft,
    acknowledgedBlanks: nextAcknowledged,
  }
}

export type DraftSummary = {
  pickedCount: number
  blankGames: Array<WeeklyPickGame>
  unsettledBlankGames: Array<WeeklyPickGame>
  acknowledgedBlankCount: number
  changedCount: number
  hasUnsavedChanges: boolean
  canSave: boolean
}

export function summarizeDraft(
  draft: PicksDraftState,
  games: ReadonlyArray<WeeklyPickGame>,
): DraftSummary {
  let pickedCount = 0
  let acknowledgedBlankCount = 0
  let changedCount = 0
  const blankGames: Array<WeeklyPickGame> = []
  const unsettledBlankGames: Array<WeeklyPickGame> = []

  for (const game of games) {
    const chosen = draft.choices[game.gameId]
    const saved = draft.persisted[game.gameId]

    if (chosen) {
      pickedCount++
      if (!saved || saved.teamId !== chosen) {
        changedCount++
      }
    } else {
      blankGames.push(game)
      if (draft.acknowledgedBlanks[game.gameId]) {
        acknowledgedBlankCount++
      } else {
        unsettledBlankGames.push(game)
      }
    }
  }

  const hasUnsavedChanges = changedCount > 0
  const canSave = hasUnsavedChanges && unsettledBlankGames.length === 0

  return {
    pickedCount,
    blankGames,
    unsettledBlankGames,
    acknowledgedBlankCount,
    changedCount,
    hasUnsavedChanges,
    canSave,
  }
}

export function buildBulkSavePayload(
  draft: PicksDraftState,
  games: ReadonlyArray<WeeklyPickGame>,
): Array<SaveWeeklyPickEntry> {
  const entries: Array<SaveWeeklyPickEntry> = []

  for (const game of games) {
    const chosen = draft.choices[game.gameId]
    if (!chosen) continue
    const saved = draft.persisted[game.gameId]
    if (saved && saved.teamId === chosen) continue

    entries.push({
      gameId: game.gameId,
      teamId: chosen,
      expectedCurrentPickId: saved?.pickId ?? null,
    })
  }

  return entries
}
