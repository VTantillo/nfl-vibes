import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import {
  createOperationTimestampAllocator,
  deriveGamePickHistory,
  derivePlayerPickHistory,
  formatPickHistoryReason,
  loadLeaguePickHistory,
  loadLeaguePostseasonPickHistory,
  type PickHistoryGameMeta,
  type RawPickRevision,
} from '../src/lib/pick-history'
import {
  LIFECYCLE_COOKIES,
  LIFECYCLE_PLAYERS,
  seedBracketLifecycleScene,
} from './helpers/bracket-lifecycle-fixtures'
import { pushSchema } from './helpers/db-fixture'

describe('Pick History read model', () => {
  test('returns empty history for an Absent slot with no revisions', () => {
    expect(deriveGamePickHistory([])).toEqual([])
  })

  test('orders revisions chronologically, links replacements by shared timestamp, and assigns domain labels', () => {
    const raw: Array<RawPickRevision> = [
      {
        pickId: 'pk-3',
        playerId: 'p1',
        gameId: '2026:POST:AFC:CONF',
        teamId: 'BAL',
        createdAt: 3000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      {
        pickId: 'pk-1',
        playerId: 'p1',
        gameId: '2026:POST:AFC:CONF',
        teamId: 'KC',
        createdAt: 1000,
        invalidatedAt: 2000,
        invalidatedReason: 'player_changed_pick',
      },
      {
        pickId: 'pk-2',
        playerId: 'p1',
        gameId: '2026:POST:AFC:CONF',
        teamId: 'BUF',
        createdAt: 2000,
        invalidatedAt: 3000,
        invalidatedReason: 'admin_changed_pick',
      },
    ]

    const history = deriveGamePickHistory(raw)

    expect(history).toEqual([
      {
        pickId: 'pk-1',
        teamId: 'KC',
        createdAt: 1000,
        invalidatedAt: 2000,
        invalidatedReason: 'player_changed_pick',
        isCurrent: false,
        label: 'Pick changed',
        friendlyReason: 'Player changed pick',
        isAdministratorAction: false,
        replacedFromTeamId: null,
        replacedByTeamId: 'BUF',
      },
      {
        pickId: 'pk-2',
        teamId: 'BUF',
        createdAt: 2000,
        invalidatedAt: 3000,
        invalidatedReason: 'admin_changed_pick',
        isCurrent: false,
        label: 'Administrator replaced',
        friendlyReason: 'Administrator replaced pick',
        isAdministratorAction: true,
        replacedFromTeamId: 'KC',
        replacedByTeamId: 'BAL',
      },
      {
        pickId: 'pk-3',
        teamId: 'BAL',
        createdAt: 3000,
        invalidatedAt: null,
        invalidatedReason: null,
        isCurrent: true,
        label: 'Current',
        friendlyReason: null,
        isAdministratorAction: false,
        replacedFromTeamId: 'BUF',
        replacedByTeamId: null,
      },
    ])
  })

  test('keeps projected_matchup_changed invalidations unlinked from later re-picks with distinct timestamps', () => {
    const raw: Array<RawPickRevision> = [
      {
        pickId: 'pk-1',
        playerId: 'p1',
        gameId: '2026:POST:AFC:DIV:1',
        teamId: 'KC',
        createdAt: 1000,
        invalidatedAt: 1500,
        invalidatedReason: 'projected_matchup_changed',
      },
      {
        pickId: 'pk-2',
        playerId: 'p1',
        gameId: '2026:POST:AFC:DIV:1',
        teamId: 'BUF',
        createdAt: 1800,
        invalidatedAt: null,
        invalidatedReason: null,
      },
    ]

    const history = deriveGamePickHistory(raw)

    expect(history[0]).toMatchObject({
      pickId: 'pk-1',
      teamId: 'KC',
      isCurrent: false,
      label: 'Matchup changed',
      replacedFromTeamId: null,
      replacedByTeamId: null,
    })
    expect(history[1]).toMatchObject({
      pickId: 'pk-2',
      teamId: 'BUF',
      isCurrent: true,
      label: 'Current',
      replacedFromTeamId: null,
      replacedByTeamId: null,
    })
  })

  test('formats friendly invalidation reasons without exposing storage codes', () => {
    expect(formatPickHistoryReason(null)).toBeNull()
    expect(formatPickHistoryReason('player_changed_pick')).toBe('Player changed pick')
    expect(formatPickHistoryReason('projected_matchup_changed')).toBe(
      'Playoff Projection changed this matchup',
    )
    expect(formatPickHistoryReason('administrator_changed_pick')).toBe(
      'Administrator replaced pick',
    )
    expect(formatPickHistoryReason('admin_changed_pick')).toBe('Administrator replaced pick')
  })

  test('tracks full per-Game revision chains including changing back to an earlier Team', () => {
    const raw: Array<RawPickRevision> = [
      {
        pickId: 'pk-1',
        playerId: 'p1',
        gameId: '2026:BUF:KC',
        teamId: 'KC',
        createdAt: 1000,
        invalidatedAt: 2000,
        invalidatedReason: 'player_changed_pick',
      },
      {
        pickId: 'pk-2',
        playerId: 'p1',
        gameId: '2026:BUF:KC',
        teamId: 'BUF',
        createdAt: 2000,
        invalidatedAt: 3000,
        invalidatedReason: 'player_changed_pick',
      },
      {
        pickId: 'pk-3',
        playerId: 'p1',
        gameId: '2026:BUF:KC',
        teamId: 'KC',
        createdAt: 3000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
    ]

    const chain = deriveGamePickHistory(raw)
    expect(chain.map((r) => r.teamId)).toEqual(['KC', 'BUF', 'KC'])
    expect(chain[0]).toMatchObject({
      replacedFromTeamId: null,
      replacedByTeamId: 'BUF',
      friendlyReason: 'Player changed pick',
      isAdministratorAction: false,
    })
    expect(chain[1]).toMatchObject({
      replacedFromTeamId: 'KC',
      replacedByTeamId: 'KC',
      friendlyReason: 'Player changed pick',
      isAdministratorAction: false,
    })
    expect(chain[2]).toMatchObject({
      replacedFromTeamId: 'BUF',
      replacedByTeamId: null,
      isCurrent: true,
      friendlyReason: null,
    })
  })

  test('allocates distinct monotonic operation timestamps per Player and logical operation kind', () => {
    const allocate = createOperationTimestampAllocator(5000)

    const initialTs = allocate('p1', 'initial')
    const initialTsAgain = allocate('p1', 'initial')
    const adminReplaceTs = allocate('p1', 'admin_replace')
    const cascadeTs = allocate('p1', 'matchup_cascade')
    const otherPlayerInitialTs = allocate('p2', 'initial')

    expect(initialTs).toBe(5000)
    expect(initialTsAgain).toBe(5000)
    expect(adminReplaceTs).toBe(5001)
    expect(cascadeTs).toBe(5002)
    expect(otherPlayerInitialTs).toBe(5000)
  })

  test('derives continuous Week and postseason sections, bulk Initial Picks, mixed Player edits, and cross-round cascades', () => {
    const gamesById: Record<string, PickHistoryGameMeta> = {
      '2026:BUF:BAL': { gameId: '2026:BUF:BAL', week: 8, awayTeamId: 'BAL', homeTeamId: 'BUF' },
      '2026:DET:MIN': { gameId: '2026:DET:MIN', week: 8, awayTeamId: 'MIN', homeTeamId: 'DET' },
      '2026:WSH:PHI': { gameId: '2026:WSH:PHI', week: 8, awayTeamId: 'PHI', homeTeamId: 'WSH' },
      '2026:BUF:KC': { gameId: '2026:BUF:KC', week: 12, awayTeamId: 'KC', homeTeamId: 'BUF' },
      '2026:DAL:PHI': { gameId: '2026:DAL:PHI', week: 12, awayTeamId: 'PHI', homeTeamId: 'DAL' },
      '2026:POST:NFC:WC:3-6': {
        gameId: '2026:POST:NFC:WC:3-6',
        week: null,
        awayTeamId: null,
        homeTeamId: null,
      },
      '2026:POST:NFC:DIV:2': {
        gameId: '2026:POST:NFC:DIV:2',
        week: null,
        awayTeamId: null,
        homeTeamId: null,
      },
      '2026:POST:NFC:CONF': {
        gameId: '2026:POST:NFC:CONF',
        week: null,
        awayTeamId: null,
        homeTeamId: null,
      },
      '2026:POST:SB': {
        gameId: '2026:POST:SB',
        week: null,
        awayTeamId: null,
        homeTeamId: null,
      },
    }

    const revisions: Array<RawPickRevision> = [
      // Week 8: bulk Initial Picks (3 games at ts 1000)
      {
        pickId: 'w8-1',
        playerId: 'p1',
        gameId: '2026:BUF:BAL',
        teamId: 'BUF',
        createdAt: 1000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      {
        pickId: 'w8-2',
        playerId: 'p1',
        gameId: '2026:DET:MIN',
        teamId: 'DET',
        createdAt: 1000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      {
        pickId: 'w8-3',
        playerId: 'p1',
        gameId: '2026:WSH:PHI',
        teamId: 'PHI',
        createdAt: 1000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      // Week 12: initial 1 game at ts 2000, then mixed Player bulk save at ts 2500 (replace BUF:KC + create DAL:PHI)
      {
        pickId: 'w12-1',
        playerId: 'p1',
        gameId: '2026:BUF:KC',
        teamId: 'KC',
        createdAt: 2000,
        invalidatedAt: 2500,
        invalidatedReason: 'player_changed_pick',
      },
      {
        pickId: 'w12-2',
        playerId: 'p1',
        gameId: '2026:BUF:KC',
        teamId: 'BUF',
        createdAt: 2500,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      {
        pickId: 'w12-3',
        playerId: 'p1',
        gameId: '2026:DAL:PHI',
        teamId: 'PHI',
        createdAt: 2500,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      // Postseason: initial picks at ts 3000, cross-round cascade at ts 4000 across WC, DIV, CONF, SB
      // Player re-picks WC at ts 4500, leaves DIV/CONF/SB Absent
      {
        pickId: 'ps-wc-1',
        playerId: 'p1',
        gameId: '2026:POST:NFC:WC:3-6',
        teamId: 'GB',
        createdAt: 3000,
        invalidatedAt: 4000,
        invalidatedReason: 'projected_matchup_changed',
      },
      {
        pickId: 'ps-div-1',
        playerId: 'p1',
        gameId: '2026:POST:NFC:DIV:2',
        teamId: 'GB',
        createdAt: 3000,
        invalidatedAt: 4000,
        invalidatedReason: 'projected_matchup_changed',
      },
      {
        pickId: 'ps-conf-1',
        playerId: 'p1',
        gameId: '2026:POST:NFC:CONF',
        teamId: 'GB',
        createdAt: 3000,
        invalidatedAt: 4000,
        invalidatedReason: 'projected_matchup_changed',
      },
      {
        pickId: 'ps-sb-1',
        playerId: 'p1',
        gameId: '2026:POST:SB',
        teamId: 'GB',
        createdAt: 3000,
        invalidatedAt: 4000,
        invalidatedReason: 'projected_matchup_changed',
      },
      {
        pickId: 'ps-wc-2',
        playerId: 'p1',
        gameId: '2026:POST:NFC:WC:3-6',
        teamId: 'LAR',
        createdAt: 4500,
        invalidatedAt: null,
        invalidatedReason: null,
      },
    ]

    const timeline = derivePlayerPickHistory(revisions, gamesById)

    // Jump sections in chronological order: W8, W12, WC, DIV, CONF, SB
    expect(timeline.jumpSections.map((s) => s.key)).toEqual([
      'W8',
      'W12',
      'WC',
      'DIV',
      'CONF',
      'SB',
    ])
    // Spine sections: Postseason rounds first (WC, DIV, CONF, SB) then Regular descending (W12, W8)
    expect(timeline.sections.map((s) => s.key)).toEqual(['WC', 'DIV', 'CONF', 'SB', 'W12', 'W8'])

    // Week 8 bulk Initial Picks
    const w8Section = timeline.sections.find((s) => s.key === 'W8')!
    expect(w8Section.groups).toHaveLength(1)
    expect(w8Section.groups[0]).toMatchObject({
      label: 'Initial Picks',
      isBulkInitial: true,
      isCascade: false,
    })
    expect(w8Section.groups[0]!.items).toHaveLength(3)

    // Week 12 mixed Player bulk save is ONE 'Pick changed' group
    const w12Section = timeline.sections.find((s) => s.key === 'W12')!
    const w12EditGroup = w12Section.groups.find((g) => g.timestamp === 2500)!
    expect(w12EditGroup.label).toBe('Pick changed')
    expect(w12EditGroup.items).toHaveLength(2)

    // Cross-round cascade collapses into ONE Matchup changed card on WC listing all 4 affected slots
    const wcSection = timeline.sections.find((s) => s.key === 'WC')!
    const cascadeGroup = wcSection.groups.find((g) => g.label === 'Matchup changed')!
    expect(cascadeGroup.isCascade).toBe(true)
    expect(cascadeGroup.sectionsTouched).toEqual(['WC', 'DIV', 'CONF', 'SB'])
    expect(
      cascadeGroup.items.map((i) => ({ gameId: i.gameId, currentlyAbsent: i.currentlyAbsent })),
    ).toEqual([
      { gameId: '2026:POST:NFC:WC:3-6', currentlyAbsent: false },
      { gameId: '2026:POST:NFC:DIV:2', currentlyAbsent: true },
      { gameId: '2026:POST:NFC:CONF', currentlyAbsent: true },
      { gameId: '2026:POST:SB', currentlyAbsent: true },
    ])
  })

  test('does not merge distinct logical operations (first entry, Administrator replacement, and Result cascade) even at the same timestamp', () => {
    const gamesById: Record<string, PickHistoryGameMeta> = {
      '2026:BUF:BAL': { gameId: '2026:BUF:BAL', week: 10, awayTeamId: 'BAL', homeTeamId: 'BUF' },
      '2026:DET:MIN': { gameId: '2026:DET:MIN', week: 10, awayTeamId: 'MIN', homeTeamId: 'DET' },
      '2026:POST:AFC:DIV:1': {
        gameId: '2026:POST:AFC:DIV:1',
        week: null,
        awayTeamId: null,
        homeTeamId: null,
      },
    }

    const revisions: Array<RawPickRevision> = [
      // Prior pick on BUF:BAL replaced by Administrator at ts 5000
      {
        pickId: 'p-old-reg',
        playerId: 'p1',
        gameId: '2026:BUF:BAL',
        teamId: 'BAL',
        createdAt: 1000,
        invalidatedAt: 5000,
        invalidatedReason: 'administrator_changed_pick',
      },
      {
        pickId: 'p-new-reg',
        playerId: 'p1',
        gameId: '2026:BUF:BAL',
        teamId: 'BUF',
        createdAt: 5000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      // First entry on DET:MIN at ts 5000
      {
        pickId: 'p-first-reg',
        playerId: 'p1',
        gameId: '2026:DET:MIN',
        teamId: 'DET',
        createdAt: 5000,
        invalidatedAt: null,
        invalidatedReason: null,
      },
      // Result-driven cascade on AFC DIV:1 at ts 5000
      {
        pickId: 'p-old-post',
        playerId: 'p1',
        gameId: '2026:POST:AFC:DIV:1',
        teamId: 'KC',
        createdAt: 2000,
        invalidatedAt: 5000,
        invalidatedReason: 'projected_matchup_changed',
      },
    ]

    const timeline = derivePlayerPickHistory(revisions, gamesById)

    const w10GroupsAt5000 = timeline.sections
      .find((s) => s.key === 'W10')!
      .groups.filter((g) => g.timestamp === 5000)
    expect(w10GroupsAt5000.map((g) => g.label).sort()).toEqual([
      'Administrator replaced',
      'Initial Picks',
    ])

    const divGroupsAt5000 = timeline.sections
      .find((s) => s.key === 'DIV')!
      .groups.filter((g) => g.timestamp === 5000)
    expect(divGroupsAt5000).toHaveLength(1)
    expect(divGroupsAt5000[0]!.label).toBe('Matchup changed')
  })
})

describe('loadLeaguePostseasonPickHistory (DB seam)', () => {
  let tmpDir: string
  let client: Client

  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-pick-history-'))
    const dbUrl = `file:${join(tmpDir, 'test.db')}`
    await pushSchema(dbUrl)
    client = createClient({ url: dbUrl })
  })

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  test('loads full Current and Invalidated postseason revisions across League Players with domain labels', async () => {
    await seedBracketLifecycleScene(client, 'field-set')

    const byPlayer = await loadLeaguePostseasonPickHistory(client, 'lg-life', 2026)

    // Vic replaced KC with BUF on AFC CONF (player_changed_pick)
    const vicConf = byPlayer.get(LIFECYCLE_PLAYERS.vic)?.get('2026:POST:AFC:CONF') ?? []
    expect(vicConf).toHaveLength(2)
    expect(vicConf[0]).toMatchObject({
      teamId: 'KC',
      isCurrent: false,
      label: 'Pick changed',
      replacedByTeamId: 'BUF',
    })
    expect(vicConf[1]).toMatchObject({
      teamId: 'BUF',
      isCurrent: true,
      label: 'Current',
      replacedFromTeamId: 'KC',
    })

    // Ale has an Administrator replaced revision on NFC WC 3-6 (SEA -> TB)
    const aleWc36 = byPlayer.get(LIFECYCLE_PLAYERS.ale)?.get('2026:POST:NFC:WC:3-6') ?? []
    expect(aleWc36).toHaveLength(2)
    expect(aleWc36[0]).toMatchObject({
      teamId: 'SEA',
      isCurrent: false,
      label: 'Administrator replaced',
      replacedByTeamId: 'TB',
    })
    expect(aleWc36[1]).toMatchObject({
      teamId: 'TB',
      isCurrent: true,
      label: 'Current',
      replacedFromTeamId: 'SEA',
    })

    // Hector has a Matchup changed invalidation followed by a later re-pick on AFC DIV:1
    const hectorDiv1 = byPlayer.get(LIFECYCLE_PLAYERS.hector)?.get('2026:POST:AFC:DIV:1') ?? []
    expect(hectorDiv1).toHaveLength(2)
    expect(hectorDiv1[0]).toMatchObject({
      teamId: 'DEN',
      isCurrent: false,
      label: 'Matchup changed',
      replacedByTeamId: null,
    })
    expect(hectorDiv1[1]).toMatchObject({
      teamId: 'KC',
      isCurrent: true,
      label: 'Current',
      replacedFromTeamId: null,
    })

    // Jesse has invalidated Matchup changed revisions with no Current pick on re-pick slots
    const jesseDiv1 = byPlayer.get(LIFECYCLE_PLAYERS.jesse)?.get('2026:POST:AFC:DIV:1') ?? []
    expect(jesseDiv1.length).toBeGreaterThanOrEqual(1)
    expect(jesseDiv1[jesseDiv1.length - 1]).toMatchObject({
      isCurrent: false,
      label: 'Matchup changed',
    })
  })
})

describe('loadLeaguePickHistory (DB seam)', () => {
  let tmpDir: string
  let client: Client

  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-league-pick-history-'))
    const dbUrl = `file:${join(tmpDir, 'test.db')}`
    await pushSchema(dbUrl)
    client = createClient({ url: dbUrl })
  })

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  test('rejects unbound visitors and non-Players', async () => {
    await seedBracketLifecycleScene(client, 'field-set')

    const missing = await loadLeaguePickHistory(client, { authCookie: undefined })
    expect(missing).toEqual({ status: 'unauthorized' })

    const unknown = await loadLeaguePickHistory(client, { authCookie: 'not-a-session' })
    expect(unknown).toEqual({ status: 'unauthorized' })
  })

  test('opens on viewer timeline by default, allows switching to any League Player, and shares per-Game revision chains with Bracket sheets', async () => {
    await seedBracketLifecycleScene(client, 'field-set')

    // Viewer (Vic) opens Pick History without playerId -> defaults to Vic
    const vicDefault = await loadLeaguePickHistory(client, { authCookie: LIFECYCLE_COOKIES.vic })
    expect(vicDefault.status).toBe('ready')
    if (vicDefault.status !== 'ready') throw new Error('expected ready')

    expect(vicDefault.viewerPlayerId).toBe(LIFECYCLE_PLAYERS.vic)
    expect(vicDefault.selectedPlayerId).toBe(LIFECYCLE_PLAYERS.vic)
    expect(vicDefault.players.length).toBeGreaterThanOrEqual(4)
    expect(vicDefault.timeline.sections.some((s) => s.phase === 'regular')).toBe(true)
    expect(vicDefault.timeline.sections.some((s) => s.phase === 'postseason')).toBe(true)

    // Any League Player (Ale) can inspect Vic's timeline and Ale's own timeline
    const aleViewingVic = await loadLeaguePickHistory(client, {
      authCookie: LIFECYCLE_COOKIES.ale,
      playerId: LIFECYCLE_PLAYERS.vic,
    })
    expect(aleViewingVic.status).toBe('ready')
    if (aleViewingVic.status !== 'ready') throw new Error('expected ready')

    expect(aleViewingVic.viewerPlayerId).toBe(LIFECYCLE_PLAYERS.ale)
    expect(aleViewingVic.selectedPlayerId).toBe(LIFECYCLE_PLAYERS.vic)

    // Per-Game chain matches loadLeaguePostseasonPickHistory
    const bracketChains = await loadLeaguePostseasonPickHistory(client, 'lg-life', 2026)
    expect(aleViewingVic.timeline.gameChains['2026:POST:AFC:CONF']).toEqual(
      bracketChains.get(LIFECYCLE_PLAYERS.vic)?.get('2026:POST:AFC:CONF'),
    )
  })

  test('Result corrections create no History event and timeline exposes no Result fields', async () => {
    await seedBracketLifecycleScene(client, 'field-set')

    const before = await loadLeaguePickHistory(client, { authCookie: LIFECYCLE_COOKIES.vic })
    expect(before.status).toBe('ready')
    if (before.status !== 'ready') throw new Error('expected ready')

    // Correct a Game Result in the database
    await client.execute({
      sql: `UPDATE game_result SET home_score = 42, away_score = 10 WHERE id = (SELECT id FROM game_result LIMIT 1)`,
      args: [],
    })

    const after = await loadLeaguePickHistory(client, { authCookie: LIFECYCLE_COOKIES.vic })
    expect(after).toEqual(before)
  })
})
