import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import {
  deriveGamePickHistory,
  loadLeaguePostseasonPickHistory,
  type RawPickRevision,
} from '../src/lib/pick-history'
import { LIFECYCLE_PLAYERS, seedBracketLifecycleScene } from './helpers/bracket-lifecycle-fixtures'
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
