import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { loadProjectedBracket, saveBracketPick } from '../src/lib/bracket'
import { sha256Hex } from '../src/lib/invite-token'
import { saveWeeklyPicks } from '../src/lib/weekly-picks'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

const VIC_COOKIE = 'vic-bracket-cookie'
const JESSE_COOKIE = 'jesse-bracket-cookie'
const OUTSIDER_COOKIE = 'outsider-bracket-cookie'

const POSTSEASON_IDS = [
  '2026:POST:AFC:WC:2-7',
  '2026:POST:AFC:WC:3-6',
  '2026:POST:AFC:WC:4-5',
  '2026:POST:NFC:WC:2-7',
  '2026:POST:NFC:WC:3-6',
  '2026:POST:NFC:WC:4-5',
  '2026:POST:AFC:DIV:1',
  '2026:POST:AFC:DIV:2',
  '2026:POST:NFC:DIV:1',
  '2026:POST:NFC:DIV:2',
  '2026:POST:AFC:CONF',
  '2026:POST:NFC:CONF',
  '2026:POST:SB',
]

async function seedBracketFixture(db: Client) {
  await db.execute('DELETE FROM pick')
  await db.execute('DELETE FROM game_result')
  await db.execute('DELETE FROM ref_game')
  await db.execute('DELETE FROM ref_division_team')
  await db.execute('DELETE FROM ref_division')
  await db.execute('DELETE FROM ref_team')
  await db.execute('DELETE FROM player')
  await db.execute('DELETE FROM league')
  await db.execute('DELETE FROM user_session')
  await db.execute('DELETE FROM user')

  const [vicHash, jesseHash, outsiderHash] = await Promise.all([
    sha256Hex(VIC_COOKIE),
    sha256Hex(JESSE_COOKIE),
    sha256Hex(OUTSIDER_COOKIE),
  ])

  await db.execute({
    sql: `INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-vic', 'Vic', 0),
      ('u-jesse', 'Jesse', 0),
      ('u-outsider', 'Outsider', 0)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES
      ('sess-vic', 'u-vic', ?),
      ('sess-jesse', 'u-jesse', ?),
      ('sess-outsider', 'u-outsider', ?)`,
    args: [vicHash, jesseHash, outsiderHash],
  })

  await db.execute({
    sql: `INSERT INTO league (id, name, created_by, current_season, current_week) VALUES
      ('lg-1', 'Manning men', 'u-vic', 2026, 18)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
      ('lg-1:u-vic', 'lg-1', 'u-vic', 1000),
      ('lg-1:u-jesse', 'lg-1', 'u-jesse', 1001)`,
    args: [],
  })

  // 4 divisions per conference (8 total), 2 teams per division (16 teams: 8 AFC, 8 NFC)
  // Enough to produce distinct 7-team playoff fields per conference!
  await db.execute({
    sql: `INSERT INTO ref_division (id, name, conference) VALUES
      ('afc-east', 'AFC East', 'AFC'),
      ('afc-north', 'AFC North', 'AFC'),
      ('afc-south', 'AFC South', 'AFC'),
      ('afc-west', 'AFC West', 'AFC'),
      ('nfc-east', 'NFC East', 'NFC'),
      ('nfc-north', 'NFC North', 'NFC'),
      ('nfc-south', 'NFC South', 'NFC'),
      ('nfc-west', 'NFC West', 'NFC')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_team (id, short_name, name) VALUES
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('MIA', 'Dolphins', 'Miami Dolphins'),
      ('BAL', 'Ravens', 'Baltimore Ravens'),
      ('PIT', 'Steelers', 'Pittsburgh Steelers'),
      ('HOU', 'Texans', 'Houston Texans'),
      ('IND', 'Colts', 'Indianapolis Colts'),
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('DEN', 'Broncos', 'Denver Broncos'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('DAL', 'Cowboys', 'Dallas Cowboys'),
      ('DET', 'Lions', 'Detroit Lions'),
      ('GB', 'Packers', 'Green Bay Packers'),
      ('TB', 'Buccaneers', 'Tampa Bay Buccaneers'),
      ('ATL', 'Falcons', 'Atlanta Falcons'),
      ('LAR', 'Rams', 'Los Angeles Rams'),
      ('SF', '49ers', 'San Francisco 49ers')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_division_team (id, division_id, team_id) VALUES
      ('dt-1', 'afc-east', 'BUF'),
      ('dt-2', 'afc-east', 'MIA'),
      ('dt-3', 'afc-north', 'BAL'),
      ('dt-4', 'afc-north', 'PIT'),
      ('dt-5', 'afc-south', 'HOU'),
      ('dt-6', 'afc-south', 'IND'),
      ('dt-7', 'afc-west', 'KC'),
      ('dt-8', 'afc-west', 'DEN'),
      ('dt-9', 'nfc-east', 'PHI'),
      ('dt-10', 'nfc-east', 'DAL'),
      ('dt-11', 'nfc-north', 'DET'),
      ('dt-12', 'nfc-north', 'GB'),
      ('dt-13', 'nfc-south', 'TB'),
      ('dt-14', 'nfc-south', 'ATL'),
      ('dt-15', 'nfc-west', 'LAR'),
      ('dt-16', 'nfc-west', 'SF')`,
    args: [],
  })

  // Seed a regular-season game in Week 18 so Vic and Jesse can diverge on AFC seeding
  await db.execute({
    sql: `INSERT INTO ref_game (id, season, week, kickoff_at, away_team_id, home_team_id) VALUES
      ('2026:1:MIA@BUF', 2026, 1, 1789318800, 'MIA', 'BUF'),
      ('2026:1:PIT@BAL', 2026, 1, 1789318800, 'PIT', 'BAL'),
      ('2026:1:IND@HOU', 2026, 1, 1789318800, 'IND', 'HOU'),
      ('2026:1:DEN@KC', 2026, 1, 1789318800, 'DEN', 'KC'),
      ('2026:18:BUF@KC', 2026, 18, 1799000000, 'BUF', 'KC')`,
    args: [],
  })

  // Week 1 actual results give BUF, BAL, HOU, KC 1-0 starts
  await db.execute({
    sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
      ('2026:1:MIA@BUF', 'BUF', 24, 17, 'final'),
      ('2026:1:PIT@BAL', 'BAL', 21, 14, 'final'),
      ('2026:1:IND@HOU', 'HOU', 20, 10, 'final'),
      ('2026:1:DEN@KC', 'KC', 27, 13, 'final')`,
    args: [],
  })

  // Seed the 13 fixed postseason Game rows
  for (const id of POSTSEASON_IDS) {
    await db.execute({
      sql: `INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id)
            VALUES (?, 2026, NULL, NULL, NULL, NULL)`,
      args: [id],
    })
  }
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-bracket-test-'))
  const dbUrl = `file:${join(tmpDir, 'test.db')}`
  await pushSchema(dbUrl)
  client = createClient({ url: dbUrl })
})

afterAll(() => {
  client.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

beforeEach(async () => {
  await seedBracketFixture(client)
})

describe('Bracket read and write handlers', () => {
  test('rejects unbound visitors and non-Players', async () => {
    const anon = await loadProjectedBracket(client, { authCookie: undefined })
    expect(anon.status).toBe('unauthorized')

    const outsider = await loadProjectedBracket(client, {
      leagueId: 'lg-1',
      authCookie: OUTSIDER_COOKIE,
    })
    expect(outsider.status).toBe('unauthorized')

    const writeAnon = await saveBracketPick(client, {
      authCookie: undefined,
      gameId: '2026:POST:AFC:WC:2-7',
      teamId: 'BUF',
      expectedCurrentPickId: null,
    })
    expect(writeAnon.status).toBe('unauthorized')
  })

  test('shows different Wild Card Projected Matchups per Player on the same 13 fixed postseason Game rows', async () => {
    // Vic picks KC over BUF in Week 18 -> KC is #1 (2-0), BUF drops to 1-1
    // Jesse picks BUF over KC in Week 18 -> BUF is #1 (2-0), KC drops to 1-1
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('pk-vic-w18', 'lg-1:u-vic', '2026:18:BUF@KC', 'KC', 1790000000),
        ('pk-jesse-w18', 'lg-1:u-jesse', '2026:18:BUF@KC', 'BUF', 1790000000)`,
      args: [],
    })

    const vicBracket = await loadProjectedBracket(client, { authCookie: VIC_COOKIE })
    const jesseBracket = await loadProjectedBracket(client, {
      authCookie: VIC_COOKIE,
      playerId: 'lg-1:u-jesse',
    })

    expect(vicBracket.status).toBe('ready')
    expect(jesseBracket.status).toBe('ready')
    if (vicBracket.status !== 'ready' || jesseBracket.status !== 'ready') return

    expect(vicBracket.slots).toHaveLength(13)
    expect(jesseBracket.slots).toHaveLength(13)
    expect(vicBracket.canEdit).toBe(true)
    expect(jesseBracket.canEdit).toBe(false)

    const vicDiv1 = vicBracket.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')
    const jesseDiv1 = jesseBracket.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')

    expect(vicDiv1?.homeTeam?.teamId).toBe('KC')
    expect(jesseDiv1?.homeTeam?.teamId).toBe('BUF')

    // Confirm ref_game still has exactly 13 postseason rows (no per-Player rows)
    const countRes = await client.execute(`SELECT COUNT(*) as cnt FROM ref_game WHERE week IS NULL`)
    expect(Number(countRes.rows[0]?.cnt)).toBe(13)
  })

  test('allows independent blind later-round Picks on TBD paths and advances Picks across rounds', async () => {
    const now = new Date('2026-11-01T12:00:00Z')
    const before = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now })
    if (before.status !== 'ready') throw new Error('expected ready')

    // Super Bowl is TBD vs TBD, yet Vic can make an independent blind championship pick
    const sbSlot = before.slots.find((s) => s.gameId === '2026:POST:SB')!
    expect(sbSlot.awayTeam).toBeNull()
    expect(sbSlot.homeTeam).toBeNull()

    const blindSave = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:SB',
      teamId: 'KC',
      expectedCurrentPickId: null,
      now,
    })
    expect(blindSave.status).toBe('saved')

    const afterBlind = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now })
    if (afterBlind.status !== 'ready') throw new Error('expected ready')
    expect(afterBlind.slots.find((s) => s.gameId === '2026:POST:SB')?.currentPick?.teamId).toBe(
      'KC',
    )
    // Earlier rounds remain TBD (not invented)
    expect(afterBlind.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')?.awayTeam).toBeNull()
  })

  test('replaces an earlier Bracket Pick and cascades projected_matchup_changed with one shared timestamp while preserving unaffected slots', async () => {
    const t0 = new Date('2026-11-01T12:00:00Z')
    const initial = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t0 })
    if (initial.status !== 'ready') throw new Error('expected ready')

    const slot = (b: typeof initial, id: string) => b.slots.find((s) => s.gameId === id)!

    // Pick all 3 AFC Wild Card games (all home favorites: #2, #3, #4)
    const afc27Home = slot(initial, '2026:POST:AFC:WC:2-7').homeTeam!.teamId
    const afc36Home = slot(initial, '2026:POST:AFC:WC:3-6').homeTeam!.teamId
    const afc45Home = slot(initial, '2026:POST:AFC:WC:4-5').homeTeam!.teamId
    const afc45Away = slot(initial, '2026:POST:AFC:WC:4-5').awayTeam!.teamId
    const nfc27Home = slot(initial, '2026:POST:NFC:WC:2-7').homeTeam!.teamId

    const p27 = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:WC:2-7',
      teamId: afc27Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    const p36 = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:WC:3-6',
      teamId: afc36Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    const p45 = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:WC:4-5',
      teamId: afc45Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    const pNfc27 = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:NFC:WC:2-7',
      teamId: nfc27Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    if (
      p27.status !== 'saved' ||
      p36.status !== 'saved' ||
      p45.status !== 'saved' ||
      pNfc27.status !== 'saved'
    ) {
      throw new Error('expected all WC saves to succeed')
    }

    // Now pick AFC DIV:1 (#1 home), AFC DIV:2 (#2 home), and AFC CONF (#1 home)
    const afterWc = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t0 })
    if (afterWc.status !== 'ready') throw new Error('expected ready')

    const div1Home = slot(afterWc, '2026:POST:AFC:DIV:1').homeTeam!.teamId
    const div2Home = slot(afterWc, '2026:POST:AFC:DIV:2').homeTeam!.teamId

    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:DIV:1',
      teamId: div1Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:DIV:2',
      teamId: div2Home,
      expectedCurrentPickId: null,
      now: t0,
    })
    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:CONF',
      teamId: div1Home,
      expectedCurrentPickId: null,
      now: t0,
    })

    // Flip AFC WC:4-5 from #4 to #5 -> DIV:1 and CONF change, while DIV:2 and NFC WC:2-7 stay unchanged!
    const t1 = new Date('2026-11-02T12:00:00Z')
    const flipRes = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: '2026:POST:AFC:WC:4-5',
      teamId: afc45Away,
      expectedCurrentPickId: p45.pickId,
      now: t1,
    })

    expect(flipRes.status).toBe('saved')
    if (flipRes.status !== 'saved') return

    expect(flipRes.replaced).toBe(true)
    expect(flipRes.invalidatedGameIds).toEqual(['2026:POST:AFC:DIV:1', '2026:POST:AFC:CONF'])
    expect(flipRes.cascadeInvalidatedAt).not.toBeNull()

    // Verify DB rows: DIV:1 and CONF invalidated with projected_matchup_changed and one shared timestamp
    const invalidatedRows = await client.execute({
      sql: `SELECT game_id, invalidated_at, invalidated_reason
            FROM pick
            WHERE player_id = 'lg-1:u-vic'
              AND invalidated_reason = 'projected_matchup_changed'
            ORDER BY game_id`,
      args: [],
    })
    expect(invalidatedRows.rows).toHaveLength(2)
    expect(invalidatedRows.rows.map((r) => String(r.game_id))).toEqual([
      '2026:POST:AFC:CONF',
      '2026:POST:AFC:DIV:1',
    ])
    expect(Number(invalidatedRows.rows[0]?.invalidated_at)).toBe(
      Number(invalidatedRows.rows[1]?.invalidated_at),
    )
    expect(Number(invalidatedRows.rows[0]?.invalidated_at)).toBe(flipRes.cascadeInvalidatedAt)

    // Verify reloaded bracket: DIV:1 and CONF are Absent with needsRepick; DIV:2 and NFC WC:2-7 survived!
    const afterFlip = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t1 })
    if (afterFlip.status !== 'ready') throw new Error('expected ready')

    expect(slot(afterFlip, '2026:POST:AFC:DIV:1').currentPick).toBeNull()
    expect(slot(afterFlip, '2026:POST:AFC:DIV:1').needsRepick).not.toBeNull()
    expect(slot(afterFlip, '2026:POST:AFC:CONF').currentPick).toBeNull()
    expect(slot(afterFlip, '2026:POST:AFC:CONF').needsRepick).not.toBeNull()
    expect(slot(afterFlip, '2026:POST:AFC:DIV:2').currentPick?.teamId).toBe(div2Home)
    expect(slot(afterFlip, '2026:POST:NFC:WC:2-7').currentPick?.teamId).toBe(nfc27Home)
  })

  test('rejects stale expectedCurrentPickId with conflict and rejects writes at or after Bracket Lock', async () => {
    const wcKickoff = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)
    await client.execute({
      sql: `UPDATE ref_game SET kickoff_at = ? WHERE id = '2026:POST:AFC:WC:2-7'`,
      args: [wcKickoff],
    })

    const beforeLock = new Date('2027-01-09T21:29:59Z')
    const loaded = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: beforeLock })
    if (loaded.status !== 'ready') throw new Error('expected ready')
    expect(loaded.bracketLockAt).toBe(wcKickoff)
    expect(loaded.isBracketLocked).toBe(false)

    const wcSlot = loaded.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    const first = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: wcSlot.gameId,
      teamId: wcSlot.homeTeam!.teamId,
      expectedCurrentPickId: null,
      now: beforeLock,
    })
    expect(first.status).toBe('saved')

    // Stale expectedCurrentPickId fails with conflict
    const conflict = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: wcSlot.gameId,
      teamId: wcSlot.awayTeam!.teamId,
      expectedCurrentPickId: 'stale-pick-id',
      now: beforeLock,
    })
    expect(conflict.status).toBe('conflict')

    // At the exact Bracket Lock instant, ordinary editing closes
    const atLock = new Date('2027-01-09T21:30:00Z')
    const lockedRead = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: atLock })
    if (lockedRead.status !== 'ready') throw new Error('expected ready')
    expect(lockedRead.isBracketLocked).toBe(true)
    expect(lockedRead.canEdit).toBe(false)

    const lockedWrite = await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: wcSlot.gameId,
      teamId: wcSlot.awayTeam!.teamId,
      expectedCurrentPickId: first.status === 'saved' ? first.pickId : null,
      now: atLock,
    })
    expect(lockedWrite.status).toBe('locked')
  })

  test('regular-season Pick change before Bracket Lock invalidates only affected postseason Picks with one shared timestamp', async () => {
    const t0 = new Date('2026-12-01T12:00:00Z')
    // Start with Vic picking KC over BUF in Week 18 (so KC is #1, BUF is in WC)
    const initialRegSave = await saveWeeklyPicks(client, {
      authCookie: VIC_COOKIE,
      week: 18,
      picks: [{ gameId: '2026:18:BUF@KC', teamId: 'KC', expectedCurrentPickId: null }],
      now: t0,
    })
    expect(initialRegSave.status).toBe('saved')

    const regPickRow = await client.execute({
      sql: `SELECT id FROM pick WHERE player_id = 'lg-1:u-vic' AND game_id = '2026:18:BUF@KC' AND invalidated_at IS NULL`,
      args: [],
    })
    const regPickId = String(regPickRow.rows[0]?.id)

    // Load Vic's bracket and make picks in AFC WC:2-7, AFC DIV:1, and NFC WC:2-7
    const b0 = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t0 })
    if (b0.status !== 'ready') throw new Error('expected ready')
    const afc27 = b0.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    const afcDiv1 = b0.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    const nfc27 = b0.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!

    expect(afcDiv1.homeTeam?.teamId).toBe('KC')

    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: afc27.gameId,
      teamId: afc27.homeTeam!.teamId,
      expectedCurrentPickId: null,
      now: t0,
    })
    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: afcDiv1.gameId,
      teamId: afcDiv1.homeTeam!.teamId,
      expectedCurrentPickId: null,
      now: t0,
    })
    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: nfc27.gameId,
      teamId: nfc27.homeTeam!.teamId,
      expectedCurrentPickId: null,
      now: t0,
    })

    // Flip Week 18 pick from KC to BUF -> AFC #1 becomes BUF (changing AFC DIV:1 and AFC WC slots),
    // while NFC WC:2-7 is completely unaffected!
    const t1 = new Date('2026-12-02T12:00:00Z')
    const flipReg = await saveWeeklyPicks(client, {
      authCookie: VIC_COOKIE,
      week: 18,
      picks: [{ gameId: '2026:18:BUF@KC', teamId: 'BUF', expectedCurrentPickId: regPickId }],
      now: t1,
    })
    expect(flipReg.status).toBe('saved')

    const after = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t1 })
    if (after.status !== 'ready') throw new Error('expected ready')

    expect(after.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')?.homeTeam?.teamId).toBe(
      'BUF',
    )
    expect(after.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')?.currentPick).toBeNull()
    expect(after.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')?.needsRepick).not.toBeNull()
    // NFC WC:2-7 survived untouched!
    expect(after.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')?.currentPick?.teamId).toBe(
      nfc27.homeTeam!.teamId,
    )

    // Verify all projected_matchup_changed invalidations share one timestamp
    const invRows = await client.execute({
      sql: `SELECT game_id, invalidated_at FROM pick
            WHERE player_id = 'lg-1:u-vic' AND invalidated_reason = 'projected_matchup_changed'`,
      args: [],
    })
    expect(invRows.rows.length).toBeGreaterThanOrEqual(1)
    const uniqueTimestamps = new Set(invRows.rows.map((r) => Number(r.invalidated_at)))
    expect(uniqueTimestamps.size).toBe(1)
  })

  test('regular-season Pick change after Bracket Lock does not auto-invalidate locked postseason Picks', async () => {
    const t0 = new Date('2026-12-01T12:00:00Z')
    const initialRegSave = await saveWeeklyPicks(client, {
      authCookie: VIC_COOKIE,
      week: 18,
      picks: [{ gameId: '2026:18:BUF@KC', teamId: 'KC', expectedCurrentPickId: null }],
      now: t0,
    })
    expect(initialRegSave.status).toBe('saved')

    const regPickRow = await client.execute({
      sql: `SELECT id FROM pick WHERE player_id = 'lg-1:u-vic' AND game_id = '2026:18:BUF@KC' AND invalidated_at IS NULL`,
      args: [],
    })
    const regPickId = String(regPickRow.rows[0]?.id)

    const b0 = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: t0 })
    if (b0.status !== 'ready') throw new Error('expected ready')
    const afcDiv1 = b0.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!

    await saveBracketPick(client, {
      authCookie: VIC_COOKIE,
      gameId: afcDiv1.gameId,
      teamId: afcDiv1.homeTeam!.teamId,
      expectedCurrentPickId: null,
      now: t0,
    })

    // Set Bracket Lock to a passed timestamp (while Week 18 kickoff is still in the future)
    const passedBracketLock = Math.floor(Date.parse('2026-12-02T00:00:00Z') / 1000)
    await client.execute({
      sql: `UPDATE league SET bracket_locks_at = ? WHERE id = 'lg-1'`,
      args: [passedBracketLock],
    })

    const tAfterLock = new Date('2026-12-02T12:00:00Z')
    const flipReg = await saveWeeklyPicks(client, {
      authCookie: VIC_COOKIE,
      week: 18,
      picks: [{ gameId: '2026:18:BUF@KC', teamId: 'BUF', expectedCurrentPickId: regPickId }],
      now: tAfterLock,
    })
    expect(flipReg.status).toBe('saved')

    // Frozen AFC DIV:1 pick MUST NOT be invalidated after Bracket Lock
    const after = await loadProjectedBracket(client, { authCookie: VIC_COOKIE, now: tAfterLock })
    if (after.status !== 'ready') throw new Error('expected ready')
    expect(after.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')?.currentPick?.teamId).toBe(
      afcDiv1.homeTeam!.teamId,
    )
  })

  test('exposes progressive actuals, League-wide re-pick alarms before Lock, and derived postseason Records after Lock', async () => {
    const wcKickoff = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)

    // Arrange: Wild Card kickoff + actual home on AFC DIV:1 (KC) and actual AFC WC:2-7 (BUF vs MIA)
    await client.execute({
      sql: `UPDATE ref_game SET kickoff_at = ?, home_team_id = 'BUF', away_team_id = 'MIA'
            WHERE id = '2026:POST:AFC:WC:2-7'`,
      args: [wcKickoff],
    })
    await client.execute({
      sql: `UPDATE ref_game SET home_team_id = 'KC' WHERE id = '2026:POST:AFC:DIV:1'`,
      args: [],
    })

    // Arrange: Jesse has 2 projected_matchup_changed invalidations awaiting re-pick; Vic has a Current Pick on AFC WC:2-7
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at, invalidated_at, invalidated_reason) VALUES
        ('pk-vic-wc27', 'lg-1:u-vic', '2026:POST:AFC:WC:2-7', 'BUF', 1790000000, NULL, NULL),
        ('pk-jesse-inv-1', 'lg-1:u-jesse', '2026:POST:AFC:WC:2-7', 'KC', 1790000000, 1790005000, 'projected_matchup_changed'),
        ('pk-jesse-inv-2', 'lg-1:u-jesse', '2026:POST:AFC:DIV:1', 'BAL', 1790000000, 1790005000, 'projected_matchup_changed')`,
      args: [],
    })

    // Before Bracket Lock: Vic viewing his own Bracket still sees Jesse's League-wide re-pick alarm!
    const beforeLock = await loadProjectedBracket(client, {
      authCookie: VIC_COOKIE,
      now: new Date('2027-01-08T12:00:00Z'),
    })
    expect(beforeLock.status).toBe('ready')
    if (beforeLock.status !== 'ready') return

    expect(beforeLock.isBracketLocked).toBe(false)
    expect(beforeLock.repickCount).toBe(0)
    expect(beforeLock.leagueRepickAlarms).toEqual([
      { playerId: 'lg-1:u-jesse', displayName: 'Jesse', repickCount: 2 },
    ])
    expect(beforeLock.postseasonRecord).toEqual({
      wins: 0,
      losses: 0,
      absent: 0,
      pending: 1,
      points: 0,
      attempted: 0,
      accuracy: null,
    })

    const wc27 = beforeLock.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    expect(wc27.homeTeam?.teamId).toBe('BUF')
    expect(wc27.homeTeamSource).toBe('actual')
    expect(wc27.awayTeam?.teamId).toBe('MIA')
    expect(wc27.awayTeamSource).toBe('actual')

    const div1 = beforeLock.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(div1.homeTeam?.teamId).toBe('KC')
    expect(div1.homeTeamSource).toBe('actual')
    expect(div1.awayTeam).toBeNull()
    expect(div1.awayTeamSource).toBeNull()

    // After Bracket Lock + actual result on AFC WC:2-7 (BUF wins 24-20):
    // - League-wide re-pick alarms clear (no re-picking after Lock)
    // - Vic has 1-0-12 (1 win, 0 losses, 12 Absent), accuracy 1.0
    // - Jesse has 0-0-13 (all 13 Absent, accuracy null)
    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status)
            VALUES ('2026:POST:AFC:WC:2-7', 'BUF', 24, 20, 'final')`,
      args: [],
    })

    const afterLock = await loadProjectedBracket(client, {
      authCookie: VIC_COOKIE,
      now: new Date('2027-01-10T12:00:00Z'),
    })
    expect(afterLock.status).toBe('ready')
    if (afterLock.status !== 'ready') return

    expect(afterLock.isBracketLocked).toBe(true)
    expect(afterLock.leagueRepickAlarms).toEqual([])
    expect(afterLock.postseasonRecord).toEqual({
      wins: 1,
      losses: 0,
      absent: 12,
      pending: 0,
      points: 1,
      attempted: 1,
      accuracy: 1,
    })
    expect(afterLock.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')?.grade).toBe(1)
    expect(afterLock.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')?.result).toEqual({
      status: 'final',
      winningTeamId: 'BUF',
      homeScore: 24,
      awayScore: 20,
    })
    const jesseMeta = afterLock.players.find((p) => p.id === 'lg-1:u-jesse')!
    expect(jesseMeta.repickCount).toBe(0)
    expect(jesseMeta.postseasonRecord).toEqual({
      wins: 0,
      losses: 0,
      absent: 13,
      pending: 0,
      points: 0,
      attempted: 0,
      accuracy: null,
    })
  })
})
