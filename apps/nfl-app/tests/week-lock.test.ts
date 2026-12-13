import { describe, expect, test } from 'bun:test'

import { evaluateWeekEditability, resolveWeekLock } from '../src/lib/week-lock'

const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000)

describe('Week Lock resolution', () => {
  test('uses Thursday 1:00 PM EDT (17:00Z) when earliest kickoff is later during DST', () => {
    // Week 2, 2026: Thursday Sep 17, 2026 is EDT (UTC-4). TNF kicks off at 8:15 PM EDT (Sep 18 00:15Z).
    const lock = resolveWeekLock({
      kickoffs: [
        epoch('2026-09-18T00:15:00Z'),
        epoch('2026-09-20T17:00:00Z'),
        epoch('2026-09-22T00:15:00Z'),
      ],
      now: new Date('2026-09-15T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-09-17T17:00:00Z'))
  })

  test('uses Thursday 1:00 PM EST (18:00Z) after November DST fall-back', () => {
    // Week 10, 2026: DST ends Nov 1, 2026. Thursday Nov 12, 2026 is EST (UTC-5).
    const lock = resolveWeekLock({
      kickoffs: [epoch('2026-11-13T01:15:00Z'), epoch('2026-11-15T18:00:00Z')],
      now: new Date('2026-11-10T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-11-12T18:00:00Z'))
  })

  test('uses earliest kickoff when it precedes Thursday 1:00 PM America/New_York (Thanksgiving)', () => {
    // Thanksgiving 2026: Thursday Nov 26, 2026. Early game at 12:30 PM EST (17:30Z) < 1:00 PM EST (18:00Z).
    const lock = resolveWeekLock({
      kickoffs: [
        epoch('2026-11-26T17:30:00Z'),
        epoch('2026-11-26T21:30:00Z'),
        epoch('2026-11-29T18:00:00Z'),
      ],
      now: new Date('2026-11-24T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-11-26T17:30:00Z'))
  })

  test('uses preceding Thursday 1:00 PM America/New_York when a Week has no Thursday Game', () => {
    // Week 18, 2026: Saturday/Sunday games only (Jan 2–3, 2027). Preceding Thursday is Dec 31, 2026 1:00 PM EST (18:00Z).
    const lock = resolveWeekLock({
      kickoffs: [epoch('2027-01-02T21:30:00Z'), epoch('2027-01-03T18:00:00Z')],
      now: new Date('2026-12-29T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-12-31T18:00:00Z'))
  })

  test('uses Wednesday kickoff when a Week opens on Wednesday before Thursday 1:00 PM ET', () => {
    // Wednesday Dec 23, 2026 1:00 PM EST (18:00Z) precedes Thursday Dec 24, 2026 1:00 PM EST.
    const lock = resolveWeekLock({
      kickoffs: [epoch('2026-12-23T18:00:00Z'), epoch('2026-12-27T18:00:00Z')],
      now: new Date('2026-12-20T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-12-23T18:00:00Z'))
  })

  test('updates an unpassed Lock when schedule kickoffs change before Lock', () => {
    const lock = resolveWeekLock({
      kickoffs: [epoch('2026-11-26T17:30:00Z'), epoch('2026-11-29T18:00:00Z')],
      persistedLockAt: epoch('2026-11-26T18:00:00Z'),
      now: new Date('2026-11-24T12:00:00Z'),
    })

    expect(lock).toBe(epoch('2026-11-26T17:30:00Z'))
  })

  test('never moves or reopens a passed Lock after schedule changes', () => {
    // Persisted Lock already passed at 18:00Z; even if TNF was postponed to Sunday, Lock stays at 18:00Z.
    const lock = resolveWeekLock({
      kickoffs: [epoch('2026-12-13T18:00:00Z'), epoch('2026-12-14T01:20:00Z')],
      persistedLockAt: epoch('2026-12-10T18:00:00Z'),
      now: new Date('2026-12-10T18:05:00Z'),
    })

    expect(lock).toBe(epoch('2026-12-10T18:00:00Z'))
  })

  test('returns null when no kickoffs or persisted Lock are available', () => {
    const lock = resolveWeekLock({
      kickoffs: [null, undefined],
      now: new Date('2026-12-10T12:00:00Z'),
    })

    expect(lock).toBeNull()
  })
})

describe('Week editability rules', () => {
  test('allows ordinary editing for an eligible current/future Week with an unpassed Lock and unresulted Game', () => {
    const result = evaluateWeekEditability({
      week: 14,
      currentWeek: 14,
      lockAt: epoch('2026-12-10T18:00:00Z'),
      totalGames: 15,
      resultedGames: 0,
      now: new Date('2026-12-10T17:59:59Z'),
    })

    expect(result).toEqual({
      isEditable: true,
      isLocked: false,
      reason: 'open',
    })
  })

  test('closes a Week at the exact Lock instant (now >= lockAt)', () => {
    const result = evaluateWeekEditability({
      week: 14,
      currentWeek: 14,
      lockAt: epoch('2026-12-10T18:00:00Z'),
      totalGames: 15,
      resultedGames: 0,
      now: new Date('2026-12-10T18:00:00Z'),
    })

    expect(result).toEqual({
      isEditable: false,
      isLocked: true,
      reason: 'lock_passed',
    })
  })

  test('closes past Weeks even if they have unresulted Games or unpassed Lock', () => {
    const result = evaluateWeekEditability({
      week: 13,
      currentWeek: 14,
      lockAt: epoch('2026-12-10T18:00:00Z'),
      totalGames: 14,
      resultedGames: 13,
      now: new Date('2026-12-09T12:00:00Z'),
    })

    expect(result).toEqual({
      isEditable: false,
      isLocked: true,
      reason: 'past_week',
    })
  })

  test('closes an all-result Week even if now is before lockAt', () => {
    const result = evaluateWeekEditability({
      week: 14,
      currentWeek: 14,
      lockAt: epoch('2026-12-10T18:00:00Z'),
      totalGames: 15,
      resultedGames: 15,
      now: new Date('2026-12-09T12:00:00Z'),
    })

    expect(result).toEqual({
      isEditable: false,
      isLocked: true,
      reason: 'all_resulted',
    })
  })

  test('a stalled current Week never keeps a future Week open past its own Lock', () => {
    // current_week is stalled at 14 (1 straggler unresulted), but it is now past Week 15's Lock.
    const week15 = evaluateWeekEditability({
      week: 15,
      currentWeek: 14,
      lockAt: epoch('2026-12-17T18:00:00Z'),
      totalGames: 16,
      resultedGames: 0,
      now: new Date('2026-12-18T00:00:00Z'),
    })

    expect(week15).toEqual({
      isEditable: false,
      isLocked: true,
      reason: 'lock_passed',
    })

    // Meanwhile Week 16 (whose Lock is still in the future) remains open.
    const week16 = evaluateWeekEditability({
      week: 16,
      currentWeek: 14,
      lockAt: epoch('2026-12-24T18:00:00Z'),
      totalGames: 16,
      resultedGames: 0,
      now: new Date('2026-12-18T00:00:00Z'),
    })

    expect(week16).toEqual({
      isEditable: true,
      isLocked: false,
      reason: 'open',
    })
  })
})
