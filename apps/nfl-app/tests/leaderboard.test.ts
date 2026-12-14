import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { sha256Hex } from '../src/lib/invite-token'
import { loadLeagueLeaderboard } from '../src/lib/leaderboard'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

const VIC_COOKIE = 'vic-session-cookie'
const JESSE_COOKIE = 'jesse-session-cookie'
const OUTSIDER_COOKIE = 'outsider-session-cookie'

async function resetDb(db: Client) {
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
}

async function seedCoreLeague(db: Client) {
  await resetDb(db)

  const [vicHash, jesseHash, outsiderHash] = await Promise.all([
    sha256Hex(VIC_COOKIE),
    sha256Hex(JESSE_COOKIE),
    sha256Hex(OUTSIDER_COOKIE),
  ])

  await db.execute({
    sql: `INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-vic', 'Vic', 0),
      ('u-jesse', 'Jesse', 0),
      ('u-hector', 'Hector', 0),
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
    sql: `INSERT INTO league (id, name, created_by) VALUES ('lg-1', 'Manning men', 'u-vic')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
      ('lg-1:u-vic', 'lg-1', 'u-vic', 1000),
      ('lg-1:u-jesse', 'lg-1', 'u-jesse', 1001),
      ('lg-1:u-hector', 'lg-1', 'u-hector', 1002)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_team (id, short_name, name) VALUES
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('DET', 'Lions', 'Detroit Lions'),
      ('GB', 'Packers', 'Green Bay Packers'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('DAL', 'Cowboys', 'Dallas Cowboys')`,
    args: [],
  })
}

describe('league leaderboard read model', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-leaderboard-'))
    const url = `file:${join(tmpDir, 'leaderboard.db')}`
    await pushSchema(url)
    client = createClient({ url })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  beforeEach(async () => {
    await seedCoreLeague(client)
  })

  test('rejects unbound visitors and non-Players from viewing League Records', async () => {
    const noCookie = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: undefined,
    })
    expect(noCookie).toEqual({ status: 'unauthorized' })

    const outsider = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: OUTSIDER_COOKIE,
    })
    expect(outsider).toEqual({ status: 'unauthorized' })
  })

  test('resolves the authenticated User league when leagueId is omitted', async () => {
    const noCookie = await loadLeagueLeaderboard(client, {
      authCookie: undefined,
    })
    expect(noCookie).toEqual({ status: 'unauthorized' })

    const outsider = await loadLeagueLeaderboard(client, {
      authCookie: OUTSIDER_COOKIE,
    })
    expect(outsider).toEqual({ status: 'unauthorized' })

    const board = await loadLeagueLeaderboard(client, {
      authCookie: JESSE_COOKIE,
    })
    expect(board.status).toBe('ready')
    if (board.status !== 'ready') return
    expect(board.leagueId).toBe('lg-1')
    expect(board.leagueName).toBe('Manning men')
    expect(board.currentUser).toEqual({
      id: 'u-jesse',
      displayName: 'Jesse',
      isOwner: false,
    })
  })

  test('defaults Weekly to latest graded Week, aggregates Season, and excludes Invalidated Picks', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:8:BUF@KC', 2026, 8, 'KC', 'BUF'),
        ('2026:8:DET@GB', 2026, 8, 'GB', 'DET'),
        ('2026:9:PHI@DAL', 2026, 9, 'DAL', 'PHI'),
        ('2026:9:KC@DET', 2026, 9, 'DET', 'KC'),
        ('2026:10:BUF@PHI', 2026, 10, 'PHI', 'BUF')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:8:BUF@KC', 'KC', 24, 20, 'final'),
        ('2026:8:DET@GB', 'DET', 17, 27, 'final'),
        ('2026:9:PHI@DAL', 'PHI', 14, 21, 'final'),
        ('2026:9:KC@DET', 'DET', 31, 28, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at, invalidated_at, invalidated_reason) VALUES
        ('p-v-8-1-old', 'lg-1:u-vic', '2026:8:BUF@KC', 'BUF', 2000, 2100, 'player_changed_pick'),
        ('p-v-8-1-cur', 'lg-1:u-vic', '2026:8:BUF@KC', 'KC', 2100, NULL, NULL),
        ('p-v-8-2', 'lg-1:u-vic', '2026:8:DET@GB', 'DET', 2000, NULL, NULL),
        ('p-v-9-1-old', 'lg-1:u-vic', '2026:9:PHI@DAL', 'DAL', 3000, 3100, 'admin_changed_pick'),
        ('p-v-9-1-cur', 'lg-1:u-vic', '2026:9:PHI@DAL', 'PHI', 3100, NULL, NULL),
        ('p-v-9-2', 'lg-1:u-vic', '2026:9:KC@DET', 'KC', 3000, NULL, NULL),
        ('p-j-8-1', 'lg-1:u-jesse', '2026:8:BUF@KC', 'KC', 2000, NULL, NULL),
        ('p-j-8-2', 'lg-1:u-jesse', '2026:8:DET@GB', 'GB', 2000, NULL, NULL),
        ('p-j-9-1', 'lg-1:u-jesse', '2026:9:PHI@DAL', 'PHI', 3000, NULL, NULL),
        ('p-j-9-2', 'lg-1:u-jesse', '2026:9:KC@DET', 'DET', 3000, NULL, NULL),
        ('p-h-8-1-inv', 'lg-1:u-hector', '2026:8:BUF@KC', 'KC', 2000, 2050, 'player_changed_pick'),
        ('p-h-8-2', 'lg-1:u-hector', '2026:8:DET@GB', 'DET', 2000, NULL, NULL),
        ('p-h-9-1', 'lg-1:u-hector', '2026:9:PHI@DAL', 'DAL', 3000, NULL, NULL),
        ('p-h-9-2', 'lg-1:u-hector', '2026:9:KC@DET', 'DET', 3000, NULL, NULL)`,
      args: [],
    })

    const result = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected ready')

    expect(result.defaultWeek).toBe(9)
    expect(result.selectedWeek).toBe(9)
    expect(result.season).toBe(2026)

    expect(
      result.weeklyStandings.map((s) => ({
        name: s.player.displayName,
        rank: s.rank,
        w: s.record.wins,
        l: s.record.losses,
        a: s.record.absent,
        pts: s.record.points,
      })),
    ).toEqual([
      { name: 'Jesse', rank: 1, w: 2, l: 0, a: 0, pts: 2 },
      { name: 'Hector', rank: 2, w: 1, l: 1, a: 0, pts: 1 },
      { name: 'Vic', rank: 2, w: 1, l: 1, a: 0, pts: 1 },
    ])

    expect(
      result.seasonStandings.map((s) => ({
        name: s.player.displayName,
        rank: s.rank,
        w: s.record.wins,
        l: s.record.losses,
        a: s.record.absent,
        pts: s.record.points,
      })),
    ).toEqual([
      { name: 'Jesse', rank: 1, w: 3, l: 1, a: 0, pts: 3 },
      { name: 'Vic', rank: 1, w: 3, l: 1, a: 0, pts: 3 },
      { name: 'Hector', rank: 3, w: 2, l: 1, a: 1, pts: 2 },
    ])
  })

  test('enforces closed-Week Absent rules across partial locked Weeks, locked unplayed Games, pending Current Picks, open future Weeks, and pre-participation Weeks', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@KC', 2026, 1, 'KC', 'BUF'),
        ('2026:8:BUF@KC', 2026, 8, 'KC', 'BUF'),
        ('2026:8:DET@GB', 2026, 8, 'GB', 'DET'),
        ('2026:8:PHI@DAL', 2026, 8, 'DAL', 'PHI'),
        ('2026:9:KC@DET', 2026, 9, 'DET', 'KC'),
        ('2026:9:BUF@PHI', 2026, 9, 'PHI', 'BUF'),
        ('2026:10:GB@DAL', 2026, 10, 'DAL', 'GB'),
        ('2026:10:KC@PHI', 2026, 10, 'PHI', 'KC')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@KC', 'KC', 27, 20, 'final'),
        ('2026:8:BUF@KC', 'BUF', 17, 24, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-v-8-1', 'lg-1:u-vic', '2026:8:BUF@KC', 'BUF', 100),
        ('p-v-8-2', 'lg-1:u-vic', '2026:8:DET@GB', 'DET', 100),
        ('p-j-8-1', 'lg-1:u-jesse', '2026:8:BUF@KC', 'KC', 100),
        ('p-v-9-1', 'lg-1:u-vic', '2026:9:KC@DET', 'DET', 200),
        ('p-v-10-1', 'lg-1:u-vic', '2026:10:GB@DAL', 'GB', 300)`,
      args: [],
    })

    const partial = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
      lockedWeeks: [9],
    })
    expect(partial.status).toBe('ready')
    if (partial.status !== 'ready') throw new Error('expected ready')

    expect(partial.defaultWeek).toBe(8)
    expect(partial.selectedWeekState).toBe('partial')

    const vicW8 = partial.weeklyStandings.find((s) => s.player.displayName === 'Vic')!
    expect(vicW8.record).toEqual({
      wins: 1,
      losses: 0,
      absent: 1,
      pending: 1,
      points: 1,
      attempted: 1,
      accuracy: 1,
    })
    expect(
      vicW8.outcomes.map((o) => ({ id: o.gameId, kind: o.kind, pick: o.pickedTeamId })),
    ).toEqual([
      { id: '2026:8:BUF@KC', kind: 'win', pick: 'BUF' },
      { id: '2026:8:DET@GB', kind: 'pending', pick: 'DET' },
      { id: '2026:8:PHI@DAL', kind: 'absent', pick: null },
    ])

    const vicSeason = partial.seasonStandings.find((s) => s.player.displayName === 'Vic')!
    expect(vicSeason.record).toEqual({
      wins: 1,
      losses: 0,
      absent: 2,
      pending: 2,
      points: 1,
      attempted: 1,
      accuracy: 1,
    })
    expect(vicSeason.weeklyBreakdown.map((b) => b.week)).toEqual([8, 9])

    const preParticipation = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
      week: 1,
      lockedWeeks: [9],
    })
    expect(preParticipation.status).toBe('ready')
    if (preParticipation.status !== 'ready') throw new Error('expected ready')

    const vicW1 = preParticipation.weeklyStandings.find((s) => s.player.displayName === 'Vic')!
    expect(vicW1.record).toEqual({
      wins: 0,
      losses: 0,
      absent: 0,
      pending: 0,
      points: 0,
      attempted: 0,
      accuracy: null,
    })
    expect(vicW1.outcomes).toEqual([
      { gameId: '2026:1:BUF@KC', pickedTeamId: null, kind: 'unpicked', isAdminReplaced: false },
    ])

    const lockedUnplayed = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
      week: 9,
      lockedWeeks: [9],
    })
    expect(lockedUnplayed.status).toBe('ready')
    if (lockedUnplayed.status !== 'ready') throw new Error('expected ready')

    expect(lockedUnplayed.selectedWeekState).toBe('locked')
    const vicW9 = lockedUnplayed.weeklyStandings.find((s) => s.player.displayName === 'Vic')!
    expect(vicW9.record).toEqual({
      wins: 0,
      losses: 0,
      absent: 1,
      pending: 1,
      points: 0,
      attempted: 0,
      accuracy: null,
    })
    expect(
      vicW9.outcomes.map((o) => ({ id: o.gameId, kind: o.kind, pick: o.pickedTeamId })),
    ).toEqual([
      { id: '2026:9:BUF@PHI', kind: 'absent', pick: null },
      { id: '2026:9:KC@DET', kind: 'pending', pick: 'DET' },
    ])

    const openFuture = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
      week: 10,
      lockedWeeks: [9],
    })
    expect(openFuture.status).toBe('ready')
    if (openFuture.status !== 'ready') throw new Error('expected ready')

    expect(openFuture.selectedWeekState).toBe('open')
    const vicW10 = openFuture.weeklyStandings.find((s) => s.player.displayName === 'Vic')!
    expect(vicW10.record).toEqual({
      wins: 0,
      losses: 0,
      absent: 0,
      pending: 1,
      points: 0,
      attempted: 0,
      accuracy: null,
    })
    expect(
      vicW10.outcomes.map((o) => ({ id: o.gameId, kind: o.kind, pick: o.pickedTeamId })),
    ).toEqual([
      { id: '2026:10:GB@DAL', kind: 'pending', pick: 'GB' },
      { id: '2026:10:KC@PHI', kind: 'unpicked', pick: null },
    ])
  })

  test('defaults to the active picked Week rather than an empty pre-participation graded Week', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:7:BUF@KC', 2026, 7, 'KC', 'BUF'),
        ('2026:8:DET@GB', 2026, 8, 'GB', 'DET')`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:7:BUF@KC', 'KC', 24, 17, 'final')`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-v-8-1', 'lg-1:u-vic', '2026:8:DET@GB', 'DET', 100)`,
      args: [],
    })

    const board = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
    })
    expect(board.status).toBe('ready')
    if (board.status !== 'ready') throw new Error('expected ready')

    expect(board.defaultWeek).toBe(8)
    expect(board.selectedWeek).toBe(8)
  })

  test('grades tied Games as attempted 0-point losses, computes W/(W+L) accuracy, and assigns shared competition ranks without tie-breaking', async () => {
    await client.execute({
      sql: `INSERT INTO user (id, display_name, is_admin) VALUES
        ('u-kane', 'Kane', 0),
        ('u-ale', 'Ale', 0)`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
        ('lg-1:u-kane', 'lg-1', 'u-kane', 1003),
        ('lg-1:u-ale', 'lg-1', 'u-ale', 1004)`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:8:BUF@KC', 2026, 8, 'KC', 'BUF'),
        ('2026:8:DET@GB', 2026, 8, 'GB', 'DET'),
        ('2026:8:PHI@DAL', 2026, 8, 'DAL', 'PHI'),
        ('2026:8:KC@DET', 2026, 8, 'DET', 'KC')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:8:BUF@KC', 'KC', 24, 21, 'final'),
        ('2026:8:DET@GB', 'DET', 14, 28, 'final'),
        ('2026:8:PHI@DAL', NULL, 20, 20, 'tie'),
        ('2026:8:KC@DET', 'KC', 20, 27, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-a-1', 'lg-1:u-ale', '2026:8:BUF@KC', 'KC', 100),
        ('p-a-2', 'lg-1:u-ale', '2026:8:DET@GB', 'DET', 100),
        ('p-a-3', 'lg-1:u-ale', '2026:8:PHI@DAL', 'PHI', 100),
        ('p-a-4', 'lg-1:u-ale', '2026:8:KC@DET', 'KC', 100),

        ('p-v-1', 'lg-1:u-vic', '2026:8:BUF@KC', 'KC', 100),
        ('p-v-2', 'lg-1:u-vic', '2026:8:DET@GB', 'DET', 100),

        ('p-j-1', 'lg-1:u-jesse', '2026:8:BUF@KC', 'KC', 100),
        ('p-j-2', 'lg-1:u-jesse', '2026:8:DET@GB', 'DET', 100),
        ('p-j-3', 'lg-1:u-jesse', '2026:8:PHI@DAL', 'DAL', 100),
        ('p-j-4', 'lg-1:u-jesse', '2026:8:KC@DET', 'DET', 100),

        ('p-h-1', 'lg-1:u-hector', '2026:8:BUF@KC', 'KC', 100),
        ('p-h-2', 'lg-1:u-hector', '2026:8:DET@GB', 'DET', 100),
        ('p-h-3', 'lg-1:u-hector', '2026:8:KC@DET', 'DET', 100),

        ('p-k-1', 'lg-1:u-kane', '2026:8:BUF@KC', 'KC', 100),
        ('p-k-2', 'lg-1:u-kane', '2026:8:DET@GB', 'GB', 100),
        ('p-k-3', 'lg-1:u-kane', '2026:8:PHI@DAL', 'PHI', 100)`,
      args: [],
    })

    const result = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('expected ready')

    expect(
      result.weeklyStandings.map((s) => ({
        rank: s.rank,
        name: s.player.displayName,
        w: s.record.wins,
        l: s.record.losses,
        a: s.record.absent,
        pts: s.record.points,
        acc: s.record.accuracy,
      })),
    ).toEqual([
      { rank: 1, name: 'Ale', w: 3, l: 1, a: 0, pts: 3, acc: 3 / 4 },
      { rank: 2, name: 'Hector', w: 2, l: 1, a: 1, pts: 2, acc: 2 / 3 },
      { rank: 2, name: 'Jesse', w: 2, l: 2, a: 0, pts: 2, acc: 2 / 4 },
      { rank: 2, name: 'Vic', w: 2, l: 0, a: 2, pts: 2, acc: 1 },
      { rank: 5, name: 'Kane', w: 1, l: 2, a: 1, pts: 1, acc: 1 / 3 },
    ])

    const tieGame = result.games.find((g) => g.gameId === '2026:8:PHI@DAL')!
    expect(tieGame.result).toEqual({
      status: 'tie',
      winningTeamId: null,
      homeScore: 20,
      awayScore: 20,
    })
  })

  test('re-derives Grades and competition rankings immediately when a Game Result changes without persisted Grade rows', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:8:BUF@KC', 2026, 8, 'KC', 'BUF'),
        ('2026:8:DET@GB', 2026, 8, 'GB', 'DET')`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:8:BUF@KC', 'KC', 24, 21, 'final'),
        ('2026:8:DET@GB', 'GB', 21, 17, 'final')`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-v-1', 'lg-1:u-vic', '2026:8:BUF@KC', 'KC', 100),
        ('p-v-2', 'lg-1:u-vic', '2026:8:DET@GB', 'GB', 100),
        ('p-j-1', 'lg-1:u-jesse', '2026:8:BUF@KC', 'BUF', 100),
        ('p-j-2', 'lg-1:u-jesse', '2026:8:DET@GB', 'DET', 100),
        ('p-h-1', 'lg-1:u-hector', '2026:8:BUF@KC', 'KC', 100),
        ('p-h-2', 'lg-1:u-hector', '2026:8:DET@GB', 'DET', 100)`,
      args: [],
    })

    const before = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(before.status).toBe('ready')
    if (before.status !== 'ready') throw new Error('expected ready')

    expect(
      before.weeklyStandings.map((s) => [
        s.rank,
        s.player.displayName,
        s.record.wins,
        s.record.losses,
      ]),
    ).toEqual([
      [1, 'Vic', 2, 0],
      [2, 'Hector', 1, 1],
      [3, 'Jesse', 0, 2],
    ])

    await client.execute({
      sql: `UPDATE game_result SET winning_team_id = 'BUF', home_score = 21, away_score = 24 WHERE id = '2026:8:BUF@KC'`,
      args: [],
    })
    await client.execute({
      sql: `UPDATE game_result SET winning_team_id = 'DET', home_score = 17, away_score = 21 WHERE id = '2026:8:DET@GB'`,
      args: [],
    })

    const after = await loadLeagueLeaderboard(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(after.status).toBe('ready')
    if (after.status !== 'ready') throw new Error('expected ready')

    expect(
      after.weeklyStandings.map((s) => [
        s.rank,
        s.player.displayName,
        s.record.wins,
        s.record.losses,
      ]),
    ).toEqual([
      [1, 'Jesse', 2, 0],
      [2, 'Hector', 1, 1],
      [3, 'Vic', 0, 2],
    ])
  })

  test('derives Weekly and Season Records accurately against a copy of the imported launch database', async () => {
    const launchDbCopy = join(tmpDir, 'launch-copy.db')
    copyFileSync(join(import.meta.dir, '..', 'nfl.db'), launchDbCopy)

    const launchClient = createClient({ url: `file:${launchDbCopy}` })
    try {
      const vicToken = 'launch-vic-session'
      const vicHash = await sha256Hex(vicToken)
      const vicRow = (
        await launchClient.execute(`SELECT id FROM user WHERE display_name = 'Vic' LIMIT 1`)
      ).rows[0]!
      await launchClient.execute({
        sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES ('sess-launch-vic', ?, ?)`,
        args: [String(vicRow.id), vicHash],
      })

      const leagueRow = (await launchClient.execute(`SELECT id FROM league LIMIT 1`)).rows[0]!
      const leagueId = String(leagueRow.id)

      const board = await loadLeagueLeaderboard(launchClient, {
        leagueId,
        authCookie: vicToken,
      })
      expect(board.status).toBe('ready')
      if (board.status !== 'ready') throw new Error('expected ready')

      expect(board.leagueName).toBe('Manning men')
      expect(board.season).toBe(2026)
      expect(board.defaultWeek).toBe(13)
      expect(board.selectedWeek).toBe(13)
      expect(board.selectedWeekState).toBe('graded')
      expect(board.weeklyStandings).toHaveLength(5)
      expect(board.seasonStandings).toHaveLength(5)

      for (const standing of board.seasonStandings) {
        expect(standing.record.wins + standing.record.losses).toBe(86)
        expect(standing.record.absent).toBe(0)
        expect(standing.record.points).toBe(standing.record.wins)
        expect(standing.record.accuracy).toBeCloseTo(standing.record.wins / 86, 10)
      }

      for (const standing of board.weeklyStandings) {
        expect(standing.record.wins + standing.record.losses).toBe(14)
        expect(standing.record.absent).toBe(0)
        expect(standing.outcomes).toHaveLength(14)
      }
    } finally {
      launchClient.close()
    }
  })
})
