import { describe, expect, test } from 'bun:test'

import {
  acknowledgeBlank,
  buildBulkSavePayload,
  clearDraftPick,
  createPicksDraft,
  selectDraftPick,
  summarizeDraft,
  togglePhoneDraftPick,
  undoAcknowledgeBlank,
} from '../src/lib/picks-draft'
import type { WeeklyPickGame } from '../src/lib/weekly-picks'

function makeGame(
  gameId: string,
  awayId: string,
  homeId: string,
  currentPick: WeeklyPickGame['currentPick'] = null,
): WeeklyPickGame {
  return {
    gameId,
    week: 14,
    kickoffAt: Math.floor(Date.parse('2026-12-13T18:00:00Z') / 1000),
    awayTeam: { id: awayId, shortName: awayId, fullName: awayId, record: '7-5' },
    homeTeam: { id: homeId, shortName: homeId, fullName: homeId, record: '8-4' },
    result: null,
    currentPick,
  }
}

describe('picks draft and deliberate-blank review state', () => {
  const games: Array<WeeklyPickGame> = [
    makeGame('2026:BUF:PHI', 'PHI', 'BUF', {
      pickId: 'pk-1',
      teamId: 'BUF',
      createdAt: 1765300000,
    }),
    makeGame('2026:DAL:KC', 'KC', 'DAL', null),
    makeGame('2026:SEA:SF', 'SF', 'SEA', null),
  ]

  test('clears unsaved draft choices but refuses to clear persisted Current Picks back to Absent', () => {
    let draft = createPicksDraft(games)

    // Pick an unsaved game, then clear it -> clears back to blank.
    draft = selectDraftPick(draft, '2026:DAL:KC', 'KC')
    expect(draft.choices['2026:DAL:KC']).toBe('KC')

    draft = clearDraftPick(draft, '2026:DAL:KC')
    expect(draft.choices['2026:DAL:KC']).toBeUndefined()

    // Persisted pick cannot be cleared back to Absent.
    draft = clearDraftPick(draft, '2026:BUF:PHI')
    expect(draft.choices['2026:BUF:PHI']).toBe('BUF')

    // Even after changing a persisted pick to the other team in draft, clearing still refuses to drop it to Absent.
    draft = selectDraftPick(draft, '2026:BUF:PHI', 'PHI')
    draft = clearDraftPick(draft, '2026:BUF:PHI')
    expect(draft.choices['2026:BUF:PHI']).toBe('PHI')
  })

  test('phone tap-again clears unsaved choices but keeps persisted Picks selected', () => {
    let draft = createPicksDraft(games)

    // Unsaved game: tap KC selects, tap KC again clears.
    draft = togglePhoneDraftPick(draft, '2026:DAL:KC', 'KC')
    expect(draft.choices['2026:DAL:KC']).toBe('KC')
    draft = togglePhoneDraftPick(draft, '2026:DAL:KC', 'KC')
    expect(draft.choices['2026:DAL:KC']).toBeUndefined()

    // Persisted game: tap BUF again does NOT clear back to Absent.
    draft = togglePhoneDraftPick(draft, '2026:BUF:PHI', 'BUF')
    expect(draft.choices['2026:BUF:PHI']).toBe('BUF')

    // Tapping the other team switches the draft replacement.
    draft = togglePhoneDraftPick(draft, '2026:BUF:PHI', 'PHI')
    expect(draft.choices['2026:BUF:PHI']).toBe('PHI')
  })

  test('requires every blank to be picked or deliberately acknowledged before bulk save enables', () => {
    let draft = createPicksDraft(games)

    // Initially: 1 persisted pick, 2 unsettled blanks, no unsaved changes -> cannot save.
    let summary = summarizeDraft(draft, games)
    expect(summary.pickedCount).toBe(1)
    expect(summary.blankGames.map((g) => g.gameId)).toEqual(['2026:DAL:KC', '2026:SEA:SF'])
    expect(summary.unsettledBlankGames.map((g) => g.gameId)).toEqual(['2026:DAL:KC', '2026:SEA:SF'])
    expect(summary.canSave).toBe(false)

    // Pick one blank: 1 blank still unsettled -> still cannot save.
    draft = selectDraftPick(draft, '2026:DAL:KC', 'KC')
    summary = summarizeDraft(draft, games)
    expect(summary.pickedCount).toBe(2)
    expect(summary.unsettledBlankGames.map((g) => g.gameId)).toEqual(['2026:SEA:SF'])
    expect(summary.canSave).toBe(false)

    // Acknowledge the remaining blank -> bulk save enables!
    draft = acknowledgeBlank(draft, '2026:SEA:SF')
    summary = summarizeDraft(draft, games)
    expect(summary.unsettledBlankGames).toHaveLength(0)
    expect(summary.acknowledgedBlankCount).toBe(1)
    expect(summary.canSave).toBe(true)

    // Undo acknowledgment -> bulk save disables again.
    draft = undoAcknowledgeBlank(draft, '2026:SEA:SF')
    summary = summarizeDraft(draft, games)
    expect(summary.canSave).toBe(false)

    // Picking the acknowledged game clears its acknowledgment and keeps canSave true.
    draft = acknowledgeBlank(draft, '2026:SEA:SF')
    draft = selectDraftPick(draft, '2026:SEA:SF', 'SF')
    summary = summarizeDraft(draft, games)
    expect(summary.acknowledgedBlankCount).toBe(0)
    expect(summary.unsettledBlankGames).toHaveLength(0)
    expect(summary.canSave).toBe(true)
  })

  test('builds bulk-save payload with only new/changed Picks and no persisted pass state', () => {
    let draft = createPicksDraft(games)
    draft = selectDraftPick(draft, '2026:BUF:PHI', 'PHI') // replacement of pk-1
    draft = selectDraftPick(draft, '2026:DAL:KC', 'KC') // new pick
    draft = acknowledgeBlank(draft, '2026:SEA:SF') // deliberately blank -> omitted from payload

    const payload = buildBulkSavePayload(draft, games)
    expect(payload).toEqual([
      { gameId: '2026:BUF:PHI', teamId: 'PHI', expectedCurrentPickId: 'pk-1' },
      { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: null },
    ])
  })
})
