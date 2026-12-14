import { describe, expect, test } from 'bun:test'

import {
  buildAdminCommitPayload,
  discardStagedPicks,
  removeStagedPick,
  stageAdminPick,
  stagedPickKey,
} from '../src/lib/admin-desk-draft'

describe('admin desk staged tray state', () => {
  test('formats plain sentences for first entry vs replacement, coalesces same cell, and supports per-item removal and Discard', () => {
    let tray = stageAdminPick([], {
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      playerId: 'lg-1:u-vic',
      playerName: 'Vic',
      gameId: '2026:PHI:WSH',
      matchupLabel: 'PHI @ WSH',
      teamId: 'PHI',
      previousTeamId: 'WSH',
      expectedCurrentPickId: 'pk-1',
    })

    expect(tray).toHaveLength(1)
    expect(tray[0]!.sentence).toContain("Replace Vic's Pick, PHI @ WSH: WSH → PHI")
    expect(tray[0]!.sentence).toContain('administrator_changed_pick')

    tray = stageAdminPick(tray, {
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      playerId: 'lg-1:u-vic',
      playerName: 'Vic',
      gameId: '2026:KC:BAL',
      matchupLabel: 'KC @ BAL',
      teamId: 'KC',
      previousTeamId: null,
      expectedCurrentPickId: null,
    })

    expect(tray).toHaveLength(2)
    expect(tray[1]!.sentence).toContain("Enter KC on Vic's behalf, KC @ BAL")
    expect(tray[1]!.sentence).toContain('first entry, no marker')

    // Re-staging the same cell with a different team coalesces in place.
    tray = stageAdminPick(tray, {
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      playerId: 'lg-1:u-vic',
      playerName: 'Vic',
      gameId: '2026:KC:BAL',
      matchupLabel: 'KC @ BAL',
      teamId: 'BAL',
      previousTeamId: null,
      expectedCurrentPickId: null,
    })
    expect(tray).toHaveLength(2)
    expect(tray[1]!.teamId).toBe('BAL')

    // Selecting the persisted team back cancels the staged replacement.
    tray = stageAdminPick(tray, {
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      playerId: 'lg-1:u-vic',
      playerName: 'Vic',
      gameId: '2026:PHI:WSH',
      matchupLabel: 'PHI @ WSH',
      teamId: 'WSH',
      previousTeamId: 'WSH',
      expectedCurrentPickId: 'pk-1',
    })
    expect(tray).toHaveLength(1)
    expect(tray[0]!.gameId).toBe('2026:KC:BAL')

    // Commit payload maps cleanly.
    expect(buildAdminCommitPayload(tray)).toEqual([
      {
        leagueId: 'lg-1',
        playerId: 'lg-1:u-vic',
        gameId: '2026:KC:BAL',
        teamId: 'BAL',
        expectedCurrentPickId: null,
      },
    ])

    // Per-item removal and Discard.
    const removed = removeStagedPick(tray, stagedPickKey('lg-1', 'lg-1:u-vic', '2026:KC:BAL'))
    expect(removed).toHaveLength(0)
    expect(discardStagedPicks()).toEqual([])
  })
})
