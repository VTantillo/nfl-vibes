import { describe, expect, test } from 'bun:test'

import {
  buildAdminChangesPayload,
  buildAdminCommitPayload,
  discardStagedPicks,
  removeStagedPick,
  stageAdminPick,
  stageAdminResult,
  stagedPickKey,
  stagedResultKey,
  type AdminStagedItem,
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

  test('stages Game Results alongside Picks, validates score/winner rules, coalesces, cancels unchanged, and builds mixed payload', () => {
    let tray: Array<AdminStagedItem> = stageAdminPick([], {
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      playerId: 'lg-1:u-vic',
      playerName: 'Vic',
      gameId: '2026:PHI:WSH',
      matchupLabel: 'WSH @ PHI',
      teamId: 'PHI',
      previousTeamId: 'WSH',
      expectedCurrentPickId: 'pk-1',
    })

    // Rejects score-conflicting winner before staging.
    const badWinner = stageAdminResult(tray, {
      gameId: '2026:KC:BAL',
      matchupLabel: 'BAL @ KC',
      awayTeamId: 'BAL',
      homeTeamId: 'KC',
      isPostseason: false,
      awayScore: 20,
      homeScore: 27,
      status: 'final',
      winningTeamId: 'BAL',
      expectedPriorResult: null,
    })
    expect(badWinner.ok).toBe(false)

    // Rejects tie in postseason before staging.
    const badPostTie = stageAdminResult(tray, {
      gameId: '2026:POST:AFC:WC:2-7',
      matchupLabel: 'LAC @ BUF',
      awayTeamId: 'LAC',
      homeTeamId: 'BUF',
      isPostseason: true,
      awayScore: 21,
      homeScore: 21,
      status: 'tie',
      winningTeamId: null,
      expectedPriorResult: null,
    })
    expect(badPostTie.ok).toBe(false)

    // Stages missing-result entry with plain sentence.
    const added = stageAdminResult(tray, {
      gameId: '2026:KC:BAL',
      matchupLabel: 'BAL @ KC',
      awayTeamId: 'BAL',
      homeTeamId: 'KC',
      isPostseason: false,
      awayScore: 20,
      homeScore: 27,
      status: 'final',
      winningTeamId: 'KC',
      expectedPriorResult: null,
    })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    tray = added.items
    expect(tray).toHaveLength(2)
    const resultItem = tray.find((i) => i.id === stagedResultKey('2026:KC:BAL'))
    expect(resultItem?.kind).toBe('result')
    expect(resultItem?.sentence).toContain('Enter final for BAL @ KC: KC 20-27')
    expect(resultItem?.sentence).toContain('every League')

    // Staging an in-place correction formats correction sentence, and reverting to expectedPriorResult cancels it.
    const corrected = stageAdminResult(tray, {
      gameId: '2026:DET:GB',
      matchupLabel: 'GB @ DET',
      awayTeamId: 'GB',
      homeTeamId: 'DET',
      isPostseason: false,
      awayScore: 24,
      homeScore: 24,
      status: 'tie',
      winningTeamId: null,
      expectedPriorResult: {
        status: 'final',
        winningTeamId: 'DET',
        homeScore: 31,
        awayScore: 21,
      },
    })
    expect(corrected.ok).toBe(true)
    if (!corrected.ok) return
    tray = corrected.items
    const corrItem = tray.find((i) => i.id === stagedResultKey('2026:DET:GB'))
    expect(corrItem?.sentence).toContain('Correct result for GB @ DET')
    expect(corrItem?.sentence).toContain('TIE 24-24')

    const reverted = stageAdminResult(tray, {
      gameId: '2026:DET:GB',
      matchupLabel: 'GB @ DET',
      awayTeamId: 'GB',
      homeTeamId: 'DET',
      isPostseason: false,
      awayScore: 21,
      homeScore: 31,
      status: 'final',
      winningTeamId: 'DET',
      expectedPriorResult: {
        status: 'final',
        winningTeamId: 'DET',
        homeScore: 31,
        awayScore: 21,
      },
    })
    expect(reverted.ok).toBe(true)
    if (!reverted.ok) return
    tray = reverted.items
    expect(tray).toHaveLength(2)

    // Mixed commit payload separates pickWrites and resultWrites cleanly.
    const payload = buildAdminChangesPayload(tray)
    expect(payload.pickWrites).toHaveLength(1)
    expect(payload.resultWrites).toEqual([
      {
        gameId: '2026:KC:BAL',
        homeScore: 27,
        awayScore: 20,
        status: 'final',
        winningTeamId: 'KC',
        expectedPriorResult: null,
      },
    ])
  })
})
