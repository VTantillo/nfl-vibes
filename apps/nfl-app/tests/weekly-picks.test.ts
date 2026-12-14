import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'

import { enterViaInvite } from '../src/lib/invite-entry'
import { loadWeeklyPicks, saveWeeklyPicks } from '../src/lib/weekly-picks'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000)

let tmpDir: string
let db: Client
let vicToken: string
let jesseToken: string

async function seedScheduleAndResults(client: Client) {
  await client.execute('DELETE FROM pick')
  await client.execute('DELETE FROM game_result')
  await client.execute('DELETE FROM ref_game')
  await client.execute('DELETE FROM ref_team')

  await client.execute(`
    INSERT INTO ref_team (id, short_name, name) VALUES
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('DAL', 'Cowboys', 'Dallas Cowboys'),
      ('SF', '49ers', 'San Francisco 49ers'),
      ('SEA', 'Seahawks', 'Seattle Seahawks')
  `)

  // Week 13: fully resulted (past week).
  // Week 14: current week, unresulted, TNF Dec 10 8:15 PM EST (Dec 11 01:15Z) -> Lock Dec 10 18:00Z.
  // Week 15: future week, unresulted, TNF Dec 17 8:15 PM EST (Dec 18 01:15Z) -> Lock Dec 17 18:00Z.
  await client.execute({
    sql: `
      INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id) VALUES
        ('2026:KC:BUF', 2026, 13, ?, 'KC', 'BUF'),
        ('2026:PHI:DAL', 2026, 13, ?, 'PHI', 'DAL'),
        ('2026:SF:SEA', 2026, 13, ?, 'SF', 'SEA'),

        ('2026:BUF:PHI', 2026, 14, ?, 'BUF', 'PHI'),
        ('2026:DAL:KC', 2026, 14, ?, 'DAL', 'KC'),
        ('2026:SEA:SF', 2026, 14, ?, 'SEA', 'SF'),

        ('2026:KC:SF', 2026, 15, ?, 'KC', 'SF'),
        ('2026:PHI:BUF', 2026, 15, ?, 'PHI', 'BUF')
    `,
    args: [
      epoch('2026-12-06T18:00:00Z'),
      epoch('2026-12-06T21:25:00Z'),
      epoch('2026-12-07T01:20:00Z'),
      epoch('2026-12-11T01:15:00Z'),
      epoch('2026-12-13T18:00:00Z'),
      epoch('2026-12-14T01:20:00Z'),
      epoch('2026-12-18T01:15:00Z'),
      epoch('2026-12-20T18:00:00Z'),
    ],
  })

  // Week 13 results: BUF won (1-0), PHI tied DAL (0-0-1 each), SF won (1-0), KC 0-1, SEA 0-1.
  await client.execute(`
    INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
      ('2026:KC:BUF', 'BUF', 20, 27, 'final'),
      ('2026:PHI:DAL', NULL, 24, 24, 'tie'),
      ('2026:SF:SEA', 'SF', 31, 17, 'final')
  `)

  await client.execute({
    sql: `UPDATE league SET current_season = 2026, current_week = 14, locks_at = ? WHERE id = 'lg-1'`,
    args: [epoch('2026-12-10T18:00:00Z')],
  })
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-weekly-picks-'))
  const url = `file:${join(tmpDir, 'weekly-picks.db')}`
  await pushSchema(url)
  db = createClient({ url })
}, 120_000)

afterAll(() => {
  db.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

beforeEach(async () => {
  const { vicInvite, jesseInvite } = await seedLaunchFixture(db)
  await seedScheduleAndResults(db)

  const vicEnter = await enterViaInvite(db, {
    rawToken: vicInvite.token,
    displayName: 'Vic',
    authCookie: undefined,
  })
  const jesseEnter = await enterViaInvite(db, {
    rawToken: jesseInvite.token,
    displayName: 'Jesse',
    authCookie: undefined,
  })
  if (vicEnter.status !== 'entered' || !vicEnter.setAuthCookie) {
    throw new Error('expected vic to enter')
  }
  if (jesseEnter.status !== 'entered' || !jesseEnter.setAuthCookie) {
    throw new Error('expected jesse to enter')
  }
  vicToken = vicEnter.setAuthCookie
  jesseToken = jesseEnter.setAuthCookie
})

describe('loadWeeklyPicks read model', () => {
  test('rejects unbound visitors', async () => {
    const result = await loadWeeklyPicks(db, {
      authCookie: undefined,
      now: new Date('2026-12-09T12:00:00Z'),
    })
    expect(result).toEqual({ status: 'unauthorized' })
  })

  test('defaults to current Week, computes Team records, kickoff context, and exposes public unlocked Picks of other League Players', async () => {
    // Seed an unlocked Week 14 Pick for Jesse and one for Vic.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('pk-jesse-1', 'lg-1:u-jesse', '2026:BUF:PHI', 'PHI', 1765300000),
        ('pk-vic-1', 'lg-1:u-vic', '2026:BUF:PHI', 'BUF', 1765300100)`,
      args: [],
    })

    const result = await loadWeeklyPicks(db, {
      authCookie: vicToken,
      now: new Date('2026-12-09T12:00:00Z'),
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected ready')

    expect(result.currentWeek).toBe(14)
    expect(result.selectedWeek).toBe(14)
    expect(result.isEditable).toBe(true)
    expect(result.isLocked).toBe(false)
    expect(result.lockAt).toBe(epoch('2026-12-10T18:00:00Z'))
    expect(result.pickedCount).toBe(1)
    expect(result.blankCount).toBe(2)

    // Dense game rows carry Team names, abbreviations, actual W-L-T records, kickoff, and current pick revision ID.
    const opener = result.games.find((g) => g.gameId === '2026:BUF:PHI')
    expect(opener).toBeDefined()
    expect(opener?.awayTeam).toEqual({
      id: 'PHI',
      shortName: 'Eagles',
      fullName: 'Philadelphia Eagles',
      record: '0-0-1',
    })
    expect(opener?.homeTeam).toEqual({
      id: 'BUF',
      shortName: 'Bills',
      fullName: 'Buffalo Bills',
      record: '1-0',
    })
    expect(opener?.kickoffAt).toBe(epoch('2026-12-11T01:15:00Z'))
    expect(opener?.currentPick).toEqual({
      pickId: 'pk-vic-1',
      teamId: 'BUF',
      createdAt: 1765300100,
      isAdminReplaced: false,
    })

    // Public unlocked Picks of other League Players are visible before Lock.
    const jesseRow = result.leaguePicks.find((p) => p.playerId === 'lg-1:u-jesse')
    expect(jesseRow?.displayName).toBe('Jesse')
    expect(jesseRow?.picksByGameId['2026:BUF:PHI']).toBe('PHI')

    const jesseView = await loadWeeklyPicks(db, {
      authCookie: jesseToken,
      now: new Date('2026-12-09T12:00:00Z'),
    })
    expect(jesseView.status).toBe('ready')
    if (jesseView.status !== 'ready') throw new Error('expected ready')
    const vicRowForJesse = jesseView.leaguePicks.find((p) => p.playerId === 'lg-1:u-vic')
    expect(vicRowForJesse?.picksByGameId['2026:BUF:PHI']).toBe('BUF')

    // Navigation includes current and future Weeks (and past Weeks for read-only inspection).
    expect(result.weeks.map((w) => ({ week: w.week, isEditable: w.isEditable }))).toEqual([
      { week: 13, isEditable: false },
      { week: 14, isEditable: true },
      { week: 15, isEditable: true },
    ])
  })

  test('marks a future Week locked past its own Lock even when current_week is stalled', async () => {
    // current_week stays stalled at 14, now is after Week 15's Lock (Dec 17 18:00Z).
    const result = await loadWeeklyPicks(db, {
      authCookie: vicToken,
      week: 15,
      now: new Date('2026-12-18T00:00:00Z'),
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected ready')

    expect(result.selectedWeek).toBe(15)
    expect(result.isEditable).toBe(false)
    expect(result.isLocked).toBe(true)
    expect(result.lockAt).toBe(epoch('2026-12-17T18:00:00Z'))
  })
})

describe('saveWeeklyPicks atomic bulk save and revisions', () => {
  test('inserts all new Current Picks with one shared logical timestamp', async () => {
    const now = new Date('2026-12-09T15:30:00Z')
    const expectedTs = Math.floor(now.getTime() / 1000)

    const result = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [
        { gameId: '2026:BUF:PHI', teamId: 'BUF', expectedCurrentPickId: null },
        { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: null },
      ],
      now,
    })

    expect(result.status).toBe('saved')
    if (result.status !== 'saved') throw new Error('expected saved')
    expect(result.savedAt).toBe(expectedTs)
    expect(result.insertedCount).toBe(2)
    expect(result.replacedCount).toBe(0)

    const rows = await db.execute({
      sql: `SELECT id, game_id, team_id, created_at, invalidated_at, invalidated_reason
            FROM pick WHERE player_id = 'lg-1:u-vic' ORDER BY game_id`,
      args: [],
    })
    expect(rows.rows).toHaveLength(2)
    expect(rows.rows[0]?.created_at).toBe(expectedTs)
    expect(rows.rows[1]?.created_at).toBe(expectedTs)
    expect(rows.rows[0]?.invalidated_at).toBeNull()
    expect(rows.rows[1]?.invalidated_at).toBeNull()
  })

  test('atomically invalidates expected Current revision with player_changed_pick and inserts replacement with the same timestamp', async () => {
    // Initial bulk save at T1.
    const t1 = new Date('2026-12-09T15:00:00Z')
    const first = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [
        { gameId: '2026:BUF:PHI', teamId: 'BUF', expectedCurrentPickId: null },
        { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: null },
      ],
      now: t1,
    })
    if (first.status !== 'saved') throw new Error('expected first save to succeed')

    const loaded = await loadWeeklyPicks(db, { authCookie: vicToken, week: 14, now: t1 })
    if (loaded.status !== 'ready') throw new Error('expected ready')
    const bufPickId = loaded.games.find((g) => g.gameId === '2026:BUF:PHI')?.currentPick?.pickId
    const dalPickId = loaded.games.find((g) => g.gameId === '2026:DAL:KC')?.currentPick?.pickId
    if (!bufPickId || !dalPickId) throw new Error('expected persisted pick IDs')

    // Second bulk save at T2: replace BUF->PHI, keep KC unchanged, add new pick SEA on 3rd game.
    const t2 = new Date('2026-12-09T16:00:00Z')
    const t2Ts = Math.floor(t2.getTime() / 1000)

    const second = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [
        { gameId: '2026:BUF:PHI', teamId: 'PHI', expectedCurrentPickId: bufPickId },
        { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: dalPickId },
        { gameId: '2026:SEA:SF', teamId: 'SEA', expectedCurrentPickId: null },
      ],
      now: t2,
    })

    expect(second.status).toBe('saved')
    if (second.status !== 'saved') throw new Error('expected second save to succeed')
    expect(second.savedAt).toBe(t2Ts)
    expect(second.replacedCount).toBe(1)
    expect(second.insertedCount).toBe(1)

    const history = await db.execute({
      sql: `SELECT id, game_id, team_id, created_at, invalidated_at, invalidated_reason
            FROM pick WHERE player_id = 'lg-1:u-vic' ORDER BY game_id, created_at, id`,
      args: [],
    })

    // 4 rows total: 2 for BUF:PHI (old invalidated + new current), 1 unchanged for DAL:KC, 1 new for SEA:SF.
    expect(history.rows).toHaveLength(4)

    const oldBuf = history.rows.find((r) => r.id === bufPickId)
    expect(oldBuf?.invalidated_at).toBe(t2Ts)
    expect(oldBuf?.invalidated_reason).toBe('player_changed_pick')

    const newBuf = history.rows.find(
      (r) => r.game_id === '2026:BUF:PHI' && r.invalidated_at === null,
    )
    expect(newBuf?.team_id).toBe('PHI')
    expect(newBuf?.created_at).toBe(t2Ts)

    const newSea = history.rows.find((r) => r.game_id === '2026:SEA:SF')
    expect(newSea?.team_id).toBe('SEA')
    expect(newSea?.created_at).toBe(t2Ts)
  })

  test('aborts the whole transaction without partial writes on stale expected revision', async () => {
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('pk-current', 'lg-1:u-vic', '2026:BUF:PHI', 'BUF', 1765300000)`,
      args: [],
    })

    // First entry is a valid new pick; second entry has a stale expectedCurrentPickId.
    const result = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [
        { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: null },
        { gameId: '2026:BUF:PHI', teamId: 'PHI', expectedCurrentPickId: 'pk-stale-id' },
      ],
      now: new Date('2026-12-09T16:00:00Z'),
    })

    expect(result.status).toBe('conflict')

    // Neither pick should have changed: DAL:KC must NOT be inserted, BUF:PHI stays BUF.
    const rows = await db.execute({
      sql: `SELECT id, game_id, team_id, invalidated_at FROM pick WHERE player_id = 'lg-1:u-vic'`,
      args: [],
    })
    expect(rows.rows).toHaveLength(1)
    expect(rows.rows[0]?.id).toBe('pk-current')
    expect(rows.rows[0]?.team_id).toBe('BUF')
    expect(rows.rows[0]?.invalidated_at).toBeNull()
  })

  test('aborts the whole transaction without partial writes on partial unique index conflict', async () => {
    // Another tab already inserted a Current Pick for BUF:PHI.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('pk-other-tab', 'lg-1:u-vic', '2026:BUF:PHI', 'BUF', 1765300000)`,
      args: [],
    })

    // This stale tab thinks both DAL:KC and BUF:PHI are brand-new (expectedCurrentPickId: null).
    const result = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [
        { gameId: '2026:DAL:KC', teamId: 'KC', expectedCurrentPickId: null },
        { gameId: '2026:BUF:PHI', teamId: 'PHI', expectedCurrentPickId: null },
      ],
      now: new Date('2026-12-09T16:00:00Z'),
    })

    expect(result.status).toBe('conflict')

    const rows = await db.execute({
      sql: `SELECT id, game_id, team_id FROM pick WHERE player_id = 'lg-1:u-vic'`,
      args: [],
    })
    expect(rows.rows).toHaveLength(1)
    expect(rows.rows[0]?.id).toBe('pk-other-tab')
  })

  test('rejects clearing a persisted Pick back to Absent without modifying the database', async () => {
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('pk-persisted', 'lg-1:u-vic', '2026:BUF:PHI', 'BUF', 1765300000)`,
      args: [],
    })

    const result = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [{ gameId: '2026:BUF:PHI', teamId: null, expectedCurrentPickId: 'pk-persisted' }],
      now: new Date('2026-12-09T16:00:00Z'),
    })

    expect(result.status).toBe('invalid')

    const rows = await db.execute({
      sql: `SELECT id, team_id, invalidated_at FROM pick WHERE player_id = 'lg-1:u-vic'`,
      args: [],
    })
    expect(rows.rows).toHaveLength(1)
    expect(rows.rows[0]?.id).toBe('pk-persisted')
    expect(rows.rows[0]?.invalidated_at).toBeNull()
  })

  test('rejects writes to locked Weeks, past Weeks, and future Weeks past their own Lock', async () => {
    // Locked current Week (after Dec 10 18:00Z)
    const afterLock = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [{ gameId: '2026:BUF:PHI', teamId: 'BUF', expectedCurrentPickId: null }],
      now: new Date('2026-12-10T18:00:00Z'),
    })
    expect(afterLock.status).toBe('locked')

    // Past Week 13
    const pastWeek = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 13,
      picks: [{ gameId: '2026:KC:BUF', teamId: 'BUF', expectedCurrentPickId: null }],
      now: new Date('2026-12-09T12:00:00Z'),
    })
    expect(pastWeek.status).toBe('locked')

    // Future Week 15 past its own Lock while current_week is stalled at 14
    const futureLocked = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 15,
      picks: [{ gameId: '2026:KC:SF', teamId: 'KC', expectedCurrentPickId: null }],
      now: new Date('2026-12-18T00:00:00Z'),
    })
    expect(futureLocked.status).toBe('locked')

    // Invalid team for game
    const invalidTeam = await saveWeeklyPicks(db, {
      authCookie: vicToken,
      week: 14,
      picks: [{ gameId: '2026:BUF:PHI', teamId: 'KC', expectedCurrentPickId: null }],
      now: new Date('2026-12-09T12:00:00Z'),
    })
    expect(invalidTeam.status).toBe('invalid')
  })
})
