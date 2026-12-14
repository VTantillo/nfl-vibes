import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'

import { loadProjectedBracket } from '../src/lib/bracket'
import { writeGameResults } from '../src/lib/game-results'
import { enterViaInvite } from '../src/lib/invite-entry'
import { sha256Hex } from '../src/lib/invite-token'
import { loadLeagueLeaderboard } from '../src/lib/leaderboard'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000)

let tmpDir: string
let db: Client
let vicToken: string
let otherOwnerToken: string

async function seedResultFixture(client: Client) {
  await client.execute('DELETE FROM pick')
  await client.execute('DELETE FROM game_result')
  await client.execute('DELETE FROM ref_game')
  await client.execute('DELETE FROM ref_division_team')
  await client.execute('DELETE FROM ref_division')
  await client.execute('DELETE FROM ref_team')

  await client.execute(`
    INSERT INTO ref_team (id, short_name, name) VALUES
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('BAL', 'Ravens', 'Baltimore Ravens'),
      ('HOU', 'Texans', 'Houston Texans'),
      ('PIT', 'Steelers', 'Pittsburgh Steelers'),
      ('DEN', 'Broncos', 'Denver Broncos'),
      ('LAC', 'Chargers', 'LA Chargers'),
      ('MIA', 'Dolphins', 'Miami Dolphins'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('DET', 'Lions', 'Detroit Lions'),
      ('SF', '49ers', 'San Francisco 49ers'),
      ('GB', 'Packers', 'Green Bay Packers'),
      ('TB', 'Buccaneers', 'Tampa Bay Buccaneers'),
      ('DAL', 'Cowboys', 'Dallas Cowboys'),
      ('SEA', 'Seahawks', 'Seattle Seahawks'),
      ('WSH', 'Commanders', 'Washington Commanders')
  `)

  await client.execute(`
    INSERT INTO ref_division (id, name, conference) VALUES
      ('AFC-EAST', 'AFC East', 'AFC'),
      ('AFC-NORTH', 'AFC North', 'AFC'),
      ('AFC-SOUTH', 'AFC South', 'AFC'),
      ('AFC-WEST', 'AFC West', 'AFC'),
      ('NFC-EAST', 'NFC East', 'NFC'),
      ('NFC-NORTH', 'NFC North', 'NFC'),
      ('NFC-SOUTH', 'NFC South', 'NFC'),
      ('NFC-WEST', 'NFC West', 'NFC')
  `)

  await client.execute(`
    INSERT INTO ref_division_team (id, division_id, team_id) VALUES
      ('AFC-EAST:BUF', 'AFC-EAST', 'BUF'),
      ('AFC-EAST:MIA', 'AFC-EAST', 'MIA'),
      ('AFC-NORTH:BAL', 'AFC-NORTH', 'BAL'),
      ('AFC-NORTH:PIT', 'AFC-NORTH', 'PIT'),
      ('AFC-SOUTH:HOU', 'AFC-SOUTH', 'HOU'),
      ('AFC-WEST:KC', 'AFC-WEST', 'KC'),
      ('AFC-WEST:DEN', 'AFC-WEST', 'DEN'),
      ('AFC-WEST:LAC', 'AFC-WEST', 'LAC'),
      ('NFC-EAST:PHI', 'NFC-EAST', 'PHI'),
      ('NFC-EAST:DAL', 'NFC-EAST', 'DAL'),
      ('NFC-EAST:WSH', 'NFC-EAST', 'WSH'),
      ('NFC-NORTH:DET', 'NFC-NORTH', 'DET'),
      ('NFC-NORTH:GB', 'NFC-NORTH', 'GB'),
      ('NFC-SOUTH:TB', 'NFC-SOUTH', 'TB'),
      ('NFC-WEST:SF', 'NFC-WEST', 'SF'),
      ('NFC-WEST:SEA', 'NFC-WEST', 'SEA')
  `)

  await client.execute({
    sql: `
      INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id) VALUES
        ('2026:KC:BAL', 2026, 11, ?, 'KC', 'BAL'),
        ('2026:PHI:WSH', 2026, 11, ?, 'PHI', 'WSH'),
        ('2026:DET:GB', 2026, 12, ?, 'DET', 'GB'),
        ('2026:POST:AFC:WC:2-7', 2026, NULL, ?, 'BUF', 'LAC'),
        ('2026:POST:AFC:WC:3-6', 2026, NULL, ?, 'BAL', 'DEN'),
        ('2026:POST:AFC:WC:4-5', 2026, NULL, ?, 'HOU', 'PIT'),
        ('2026:POST:NFC:WC:2-7', 2026, NULL, ?, 'DET', 'SEA'),
        ('2026:POST:NFC:WC:3-6', 2026, NULL, ?, 'SF', 'GB'),
        ('2026:POST:NFC:WC:4-5', 2026, NULL, ?, 'TB', 'DAL'),
        ('2026:POST:AFC:DIV:1', 2026, NULL, NULL, 'KC', NULL),
        ('2026:POST:AFC:DIV:2', 2026, NULL, NULL, NULL, NULL),
        ('2026:POST:NFC:DIV:1', 2026, NULL, NULL, 'PHI', NULL),
        ('2026:POST:NFC:DIV:2', 2026, NULL, NULL, NULL, NULL),
        ('2026:POST:AFC:CONF', 2026, NULL, NULL, NULL, NULL),
        ('2026:POST:NFC:CONF', 2026, NULL, NULL, NULL, NULL),
        ('2026:POST:SB', 2026, NULL, NULL, NULL, NULL)
    `,
    args: [
      epoch('2026-11-15T18:00:00Z'),
      epoch('2026-11-15T21:25:00Z'),
      epoch('2026-11-22T18:00:00Z'),
      epoch('2027-01-09T21:30:00Z'),
      epoch('2027-01-10T01:00:00Z'),
      epoch('2027-01-10T18:00:00Z'),
      epoch('2027-01-10T21:30:00Z'),
      epoch('2027-01-11T01:00:00Z'),
      epoch('2027-01-12T01:15:00Z'),
    ],
  })

  await client.execute({
    sql: `UPDATE league SET current_season = 2026, current_week = 12, locks_at = ?, bracket_locks_at = ? WHERE id = 'lg-1'`,
    args: [epoch('2026-11-19T18:00:00Z'), epoch('2027-01-09T21:30:00Z')],
  })

  // Second League to prove Game Results are global across every League.
  await client.execute(`
    INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-other-owner', 'Other Owner', 0)
  `)
  await client.execute({
    sql: `INSERT INTO league (id, name, created_by, current_season, current_week, locks_at, bracket_locks_at)
          VALUES ('lg-2', 'Work Circle', 'u-other-owner', 2026, 12, ?, ?)`,
    args: [epoch('2026-11-19T18:00:00Z'), epoch('2027-01-09T21:30:00Z')],
  })
  await client.execute(`
    INSERT INTO player (id, league_id, user_id) VALUES
      ('lg-2:u-other-owner', 'lg-2', 'u-other-owner')
  `)

  otherOwnerToken = 'other-owner-token'
  const otherHash = await sha256Hex(otherOwnerToken)
  await client.execute({
    sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES ('sess-other', 'u-other-owner', ?)`,
    args: [otherHash],
  })
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-game-results-'))
  const url = `file:${join(tmpDir, 'game-results.db')}`
  await pushSchema(url)
  db = createClient({ url })
}, 120_000)

afterAll(() => {
  db.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

beforeEach(async () => {
  const { vicInvite } = await seedLaunchFixture(db)
  await seedResultFixture(db)

  const vicEnter = await enterViaInvite(db, {
    rawToken: vicInvite.token,
    displayName: 'Vic',
    authCookie: undefined,
  })
  if (vicEnter.status !== 'entered' || !vicEnter.setAuthCookie) {
    throw new Error('failed to enter vic')
  }
  vicToken = vicEnter.setAuthCookie
})

describe('shared Game Result choke point: validation, concurrency, and global grading', () => {
  test('validates unequal scores, regular-season ties, postseason winner requirement, and rejects incomplete/conflicting outcomes', async () => {
    const now = new Date('2026-11-22T22:00:00Z')

    // Rejects score-conflicting winner (KC > BAL but claims BAL won).
    const conflictWinner = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 27,
          awayScore: 20,
          status: 'final',
          winningTeamId: 'BAL',
          expectedPriorResult: null,
        },
      ],
    })
    expect(conflictWinner.status).toBe('invalid')

    // Rejects score-conflicting tie (equal scores but claims winner).
    const conflictTie = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 20,
          awayScore: 20,
          status: 'final',
          winningTeamId: 'KC',
          expectedPriorResult: null,
        },
      ],
    })
    expect(conflictTie.status).toBe('invalid')

    // Rejects negative or non-integer scores.
    const badScore = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: -3,
          awayScore: 10,
          expectedPriorResult: null,
        },
      ],
    })
    expect(badScore.status).toBe('invalid')

    // Rejects tie in postseason Game.
    const postTie = await writeGameResults(db, {
      now: new Date('2027-01-10T01:00:00Z'),
      writes: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          homeScore: 24,
          awayScore: 24,
          expectedPriorResult: null,
        },
      ],
    })
    expect(postTie.status).toBe('invalid')

    // Rejects postseason Game whose actual participants are still TBD.
    const tbdPost = await writeGameResults(db, {
      now: new Date('2027-01-17T01:00:00Z'),
      writes: [
        {
          gameId: '2026:POST:AFC:DIV:2',
          homeScore: 24,
          awayScore: 17,
          expectedPriorResult: null,
        },
      ],
    })
    expect(tbdPost.status).toBe('invalid')

    // Accepts unequal scores (auto-deriving winner) and regular-season tie (tie status, null winner).
    const validRes = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 27,
          awayScore: 20,
          expectedPriorResult: null,
        },
        {
          gameId: '2026:PHI:WSH',
          homeScore: 21,
          awayScore: 21,
          expectedPriorResult: null,
        },
      ],
    })
    expect(validRes.status).toBe('committed')
    if (validRes.status !== 'committed') return
    expect(validRes.insertedCount).toBe(2)
    expect(validRes.updatedCount).toBe(0)

    const rows = await db.execute(
      `SELECT id, winning_team_id, home_score, away_score, result_status FROM game_result ORDER BY id`,
    )
    expect(rows.rows).toEqual([
      {
        id: '2026:KC:BAL',
        winning_team_id: 'KC',
        home_score: 27,
        away_score: 20,
        result_status: 'final',
      },
      {
        id: '2026:PHI:WSH',
        winning_team_id: null,
        home_score: 21,
        away_score: 21,
        result_status: 'tie',
      },
    ])
  })

  test('verifies expectedPriorResult, aborts stale writes atomically, updates in place, and re-derives Grades globally across every League', async () => {
    const now = new Date('2026-11-22T22:00:00Z')
    const pickTs = Math.floor(now.getTime() / 1000) - 3600

    // Vic in lg-1 picks KC; Other Owner in lg-2 picks BAL on the same global Game 2026:KC:BAL.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
            ('pk-vic-kc', 'lg-1:u-vic', '2026:KC:BAL', 'KC', ?),
            ('pk-other-bal', 'lg-2:u-other-owner', '2026:KC:BAL', 'BAL', ?)`,
      args: [pickTs, pickTs],
    })

    // First write: KC beats BAL 27-20.
    const first = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 27,
          awayScore: 20,
          expectedPriorResult: null,
        },
      ],
    })
    expect(first.status).toBe('committed')

    // Verify Grades in BOTH Leagues.
    const lb1Before = await loadLeagueLeaderboard(db, {
      authCookie: vicToken,
      leagueId: 'lg-1',
      week: 11,
    })
    const lb2Before = await loadLeagueLeaderboard(db, {
      authCookie: otherOwnerToken,
      leagueId: 'lg-2',
      week: 11,
    })
    expect(lb1Before.status).toBe('ready')
    expect(lb2Before.status).toBe('ready')
    if (lb1Before.status !== 'ready' || lb2Before.status !== 'ready') return

    expect(lb1Before.weeklyStandings.find((s) => s.player.id === 'lg-1:u-vic')?.record.wins).toBe(1)
    expect(
      lb2Before.weeklyStandings.find((s) => s.player.id === 'lg-2:u-other-owner')?.record.losses,
    ).toBe(1)

    // Stale expectedPriorResult in a 2-write batch aborts the whole transaction without partial state.
    const stale = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:PHI:WSH',
          homeScore: 24,
          awayScore: 17,
          expectedPriorResult: null,
        },
        {
          gameId: '2026:KC:BAL',
          homeScore: 20,
          awayScore: 28,
          expectedPriorResult: null, // stale: a result already exists!
        },
      ],
    })
    expect(stale.status).toBe('conflict')

    // Confirm zero partial writes landed (2026:PHI:WSH was rolled back).
    const afterStale = await db.execute(`SELECT id FROM game_result ORDER BY id`)
    expect(afterStale.rows.map((r) => r.id)).toEqual(['2026:KC:BAL'])

    // Correct 2026:KC:BAL in place with accurate expectedPriorResult: BAL beats KC 28-20.
    const corrected = await writeGameResults(db, {
      now,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 20,
          awayScore: 28,
          expectedPriorResult: {
            status: 'final',
            winningTeamId: 'KC',
            homeScore: 27,
            awayScore: 20,
          },
        },
      ],
    })
    expect(corrected.status).toBe('committed')
    if (corrected.status !== 'committed') return
    expect(corrected.insertedCount).toBe(0)
    expect(corrected.updatedCount).toBe(1)

    // Only one game_result row exists (updated in place, no Result history).
    const afterCorrect = await db.execute(
      `SELECT id, winning_team_id, home_score, away_score, result_status FROM game_result`,
    )
    expect(afterCorrect.rows).toEqual([
      {
        id: '2026:KC:BAL',
        winning_team_id: 'BAL',
        home_score: 20,
        away_score: 28,
        result_status: 'final',
      },
    ])

    // Both Leagues immediately re-derive Grades from the single global correction!
    const lb1After = await loadLeagueLeaderboard(db, {
      authCookie: vicToken,
      leagueId: 'lg-1',
      week: 11,
    })
    const lb2After = await loadLeagueLeaderboard(db, {
      authCookie: otherOwnerToken,
      leagueId: 'lg-2',
      week: 11,
    })
    expect(lb1After.status).toBe('ready')
    expect(lb2After.status).toBe('ready')
    if (lb1After.status !== 'ready' || lb2After.status !== 'ready') return

    expect(lb1After.weeklyStandings.find((s) => s.player.id === 'lg-1:u-vic')?.record.wins).toBe(0)
    expect(lb1After.weeklyStandings.find((s) => s.player.id === 'lg-1:u-vic')?.record.losses).toBe(
      1,
    )
    expect(
      lb2After.weeklyStandings.find((s) => s.player.id === 'lg-2:u-other-owner')?.record.wins,
    ).toBe(1)
    expect(
      lb2After.weeklyStandings.find((s) => s.player.id === 'lg-2:u-other-owner')?.record.losses,
    ).toBe(0)
  })

  test('advances actual postseason participants through fixed Game rows using NFL reseeding and hosting constraints, including on correction', async () => {
    const postLockNow = new Date('2027-01-12T04:00:00Z')

    // Partial Wild Card result: #2 BUF wins WC 2-7 -> guaranteed to host AFC DIV:2 even before 3-6 and 4-5 finish.
    const partialRes = await writeGameResults(db, {
      now: postLockNow,
      writes: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          homeScore: 27,
          awayScore: 17,
          expectedPriorResult: null,
        },
      ],
    })
    expect(partialRes.status).toBe('committed')

    const afterPartial = await db.execute(
      `SELECT id, home_team_id, away_team_id FROM ref_game WHERE id IN ('2026:POST:AFC:DIV:1', '2026:POST:AFC:DIV:2') ORDER BY id`,
    )
    expect(afterPartial.rows).toEqual([
      { id: '2026:POST:AFC:DIV:1', home_team_id: 'KC', away_team_id: null },
      { id: '2026:POST:AFC:DIV:2', home_team_id: 'BUF', away_team_id: null },
    ])

    // Finish AFC Wild Card + correct WC 2-7 to upset (#7 LAC beats #2 BUF), #3 BAL beats #6 DEN, #5 PIT beats #4 HOU.
    const wcAll = await writeGameResults(db, {
      now: postLockNow,
      writes: [
        {
          gameId: '2026:POST:AFC:WC:2-7',
          homeScore: 17,
          awayScore: 24,
          expectedPriorResult: {
            status: 'final',
            winningTeamId: 'BUF',
            homeScore: 27,
            awayScore: 17,
          },
        },
        {
          gameId: '2026:POST:AFC:WC:3-6',
          homeScore: 28,
          awayScore: 14,
          expectedPriorResult: null,
        },
        {
          gameId: '2026:POST:AFC:WC:4-5',
          homeScore: 13,
          awayScore: 20,
          expectedPriorResult: null,
        },
      ],
    })
    expect(wcAll.status).toBe('committed')

    // Reseeded AFC Divisional: #1 KC hosts #7 LAC (DIV:1); #3 BAL (div champ) hosts #5 PIT (DIV:2).
    const afterWc = await db.execute(
      `SELECT id, home_team_id, away_team_id FROM ref_game WHERE id IN ('2026:POST:AFC:DIV:1', '2026:POST:AFC:DIV:2') ORDER BY id`,
    )
    expect(afterWc.rows).toEqual([
      { id: '2026:POST:AFC:DIV:1', home_team_id: 'KC', away_team_id: 'LAC' },
      { id: '2026:POST:AFC:DIV:2', home_team_id: 'BAL', away_team_id: 'PIT' },
    ])

    // Now finish AFC Divisional: #7 LAC upsets #1 KC, #3 BAL beats #5 PIT -> #3 BAL (div champ) hosts #7 LAC in AFC CONF.
    const afcDiv = await writeGameResults(db, {
      now: new Date('2027-01-19T04:00:00Z'),
      writes: [
        {
          gameId: '2026:POST:AFC:DIV:1',
          homeScore: 20,
          awayScore: 23,
          expectedPriorResult: null,
        },
        {
          gameId: '2026:POST:AFC:DIV:2',
          homeScore: 31,
          awayScore: 17,
          expectedPriorResult: null,
        },
      ],
    })
    expect(afcDiv.status).toBe('committed')

    const afterDiv = await db.execute(
      `SELECT id, home_team_id, away_team_id FROM ref_game WHERE id = '2026:POST:AFC:CONF'`,
    )
    expect(afterDiv.rows).toEqual([
      { id: '2026:POST:AFC:CONF', home_team_id: 'BAL', away_team_id: 'LAC' },
    ])

    // Finish AFC CONF (BAL wins) -> AFC champ occupies SB away_team_id without changing the fixed SB row key.
    const afcConf = await writeGameResults(db, {
      now: new Date('2027-01-26T04:00:00Z'),
      writes: [
        {
          gameId: '2026:POST:AFC:CONF',
          homeScore: 27,
          awayScore: 24,
          expectedPriorResult: null,
        },
      ],
    })
    expect(afcConf.status).toBe('committed')

    const afterConf = await db.execute(
      `SELECT id, home_team_id, away_team_id FROM ref_game WHERE id = '2026:POST:SB'`,
    )
    expect(afterConf.rows).toEqual([
      { id: '2026:POST:SB', home_team_id: null, away_team_id: 'BAL' },
    ])

    // Correcting AFC DIV:2 (BAL -> PIT) after AFC CONF already had BAL winning removes the now-eliminated BAL from CONF and SB.
    const div2Corrected = await writeGameResults(db, {
      now: new Date('2027-01-26T04:05:00Z'),
      writes: [
        {
          gameId: '2026:POST:AFC:DIV:2',
          homeScore: 17,
          awayScore: 24,
          expectedPriorResult: {
            status: 'final',
            winningTeamId: 'BAL',
            homeScore: 31,
            awayScore: 17,
          },
        },
      ],
    })
    expect(div2Corrected.status).toBe('committed')

    const afterDiv2Correct = await db.execute(
      `SELECT id, home_team_id, away_team_id FROM ref_game WHERE id IN ('2026:POST:AFC:CONF', '2026:POST:SB') ORDER BY id`,
    )
    expect(afterDiv2Correct.rows).toEqual([
      { id: '2026:POST:AFC:CONF', home_team_id: 'PIT', away_team_id: 'LAC' },
      { id: '2026:POST:SB', home_team_id: null, away_team_id: null },
    ])
  })

  test('cascades only affected Current postseason Picks across all Leagues before Bracket Lock, and never auto-invalidates after Bracket Lock', async () => {
    // Clear hardcoded actual postseason teams so Projected Matchups come from Playoff Projection.
    await db.execute(
      `UPDATE ref_game SET home_team_id = NULL, away_team_id = NULL WHERE week IS NULL`,
    )

    const preLockNow = new Date('2026-11-22T22:00:00Z')
    const baseTs = Math.floor(preLockNow.getTime() / 1000) - 3600

    // Vic (lg-1) projected KC to beat BAL; Other Owner (lg-2) projected BAL to beat KC.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
            ('pk-vic-reg', 'lg-1:u-vic', '2026:KC:BAL', 'KC', ?),
            ('pk-other-reg', 'lg-2:u-other-owner', '2026:KC:BAL', 'BAL', ?)`,
      args: [baseTs, baseTs],
    })

    // Load each Player's Projected Bracket before the Result arrives so we pick their actual projected WC teams.
    const vicBracketBefore = await loadProjectedBracket(db, {
      authCookie: vicToken,
      leagueId: 'lg-1',
      now: preLockNow,
    })
    const otherBracketBefore = await loadProjectedBracket(db, {
      authCookie: otherOwnerToken,
      leagueId: 'lg-2',
      now: preLockNow,
    })
    expect(vicBracketBefore.status).toBe('ready')
    expect(otherBracketBefore.status).toBe('ready')
    if (vicBracketBefore.status !== 'ready' || otherBracketBefore.status !== 'ready') return

    const vicAfcWc27 = vicBracketBefore.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    const vicNfcWc27 = vicBracketBefore.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!
    const otherAfcWc27 = otherBracketBefore.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!

    // Give both Players Current postseason Picks on AFC WC:2-7 and Vic on NFC WC:2-7.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
            ('pk-vic-afc-wc', 'lg-1:u-vic', '2026:POST:AFC:WC:2-7', ?, ?),
            ('pk-vic-nfc-wc', 'lg-1:u-vic', '2026:POST:NFC:WC:2-7', ?, ?),
            ('pk-other-afc-wc', 'lg-2:u-other-owner', '2026:POST:AFC:WC:2-7', ?, ?)`,
      args: [
        vicAfcWc27.homeTeam!.teamId,
        baseTs + 10,
        vicNfcWc27.homeTeam!.teamId,
        baseTs + 10,
        otherAfcWc27.homeTeam!.teamId,
        baseTs + 10,
      ],
    })

    // Enter actual Game Result BEFORE Bracket Lock: BAL beats KC 28-20.
    // This changes Vic's AFC projection (he had KC) -> invalidates Vic's AFC WC:2-7 pick,
    // preserves Vic's unrelated NFC WC:2-7 pick, and does NOT invalidate Other Owner's AFC WC:2-7 pick (he already had BAL)!
    const preLockWrite = await writeGameResults(db, {
      now: preLockNow,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 20,
          awayScore: 28,
          expectedPriorResult: null,
        },
      ],
    })
    expect(preLockWrite.status).toBe('committed')
    if (preLockWrite.status !== 'committed') return
    expect(preLockWrite.cascadedCount).toBe(1)

    const vicBracketAfter = await loadProjectedBracket(db, {
      authCookie: vicToken,
      leagueId: 'lg-1',
      now: preLockNow,
    })
    const otherBracketAfter = await loadProjectedBracket(db, {
      authCookie: otherOwnerToken,
      leagueId: 'lg-2',
      now: preLockNow,
    })
    expect(vicBracketAfter.status).toBe('ready')
    expect(otherBracketAfter.status).toBe('ready')
    if (vicBracketAfter.status !== 'ready' || otherBracketAfter.status !== 'ready') return

    // Vic's AFC WC:2-7 was selectively invalidated (Absent + needsRepick), NFC WC:2-7 preserved.
    const vicAfcAfter = vicBracketAfter.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    const vicNfcAfter = vicBracketAfter.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!
    expect(vicAfcAfter.currentPick).toBeNull()
    expect(vicAfcAfter.needsRepick).not.toBeNull()
    expect(vicNfcAfter.currentPick?.teamId).toBe(vicNfcWc27.homeTeam!.teamId)

    // Other Owner's AFC WC:2-7 was unaffected and remains Current.
    const otherAfcAfter = otherBracketAfter.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    expect(otherAfcAfter.currentPick?.teamId).toBe(otherAfcWc27.homeTeam!.teamId)

    // Now advance past Bracket Lock and correct 2026:KC:BAL to KC win (would have changed Other Owner's AFC projection).
    const postLockNow = new Date('2027-01-10T20:00:00Z')
    const postLockWrite = await writeGameResults(db, {
      now: postLockNow,
      writes: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 31,
          awayScore: 20,
          expectedPriorResult: {
            status: 'final',
            winningTeamId: 'BAL',
            homeScore: 20,
            awayScore: 28,
          },
        },
      ],
    })
    expect(postLockWrite.status).toBe('committed')
    if (postLockWrite.status !== 'committed') return
    expect(postLockWrite.cascadedCount).toBe(0)

    // Other Owner's frozen postseason Pick remains intact after Bracket Lock.
    const otherPostLock = await loadProjectedBracket(db, {
      authCookie: otherOwnerToken,
      leagueId: 'lg-2',
      now: postLockNow,
    })
    expect(otherPostLock.status).toBe('ready')
    if (otherPostLock.status !== 'ready') return
    expect(
      otherPostLock.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')?.currentPick?.teamId,
    ).toBe(otherAfcWc27.homeTeam!.teamId)
  })
})
