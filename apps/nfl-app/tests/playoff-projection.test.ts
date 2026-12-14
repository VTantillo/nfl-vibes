import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { sha256Hex } from '../src/lib/invite-token'
import { ACTUAL_STANDINGS_VIEW, loadProjectedStandings } from '../src/lib/projected-standings'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

const VIC_COOKIE = 'vic-playoff-cookie'
const JESSE_COOKIE = 'jesse-playoff-cookie'

const FULL_DIVISIONS = [
  ['afc-east', 'AFC East', 'AFC'],
  ['afc-north', 'AFC North', 'AFC'],
  ['afc-south', 'AFC South', 'AFC'],
  ['afc-west', 'AFC West', 'AFC'],
  ['nfc-east', 'NFC East', 'NFC'],
  ['nfc-north', 'NFC North', 'NFC'],
  ['nfc-south', 'NFC South', 'NFC'],
  ['nfc-west', 'NFC West', 'NFC'],
] as const

const FULL_TEAMS = [
  // AFC East
  ['BUF', 'Bills', 'Buffalo Bills', 'afc-east'],
  ['MIA', 'Dolphins', 'Miami Dolphins', 'afc-east'],
  ['NE', 'Patriots', 'New England Patriots', 'afc-east'],
  ['NYJ', 'Jets', 'New York Jets', 'afc-east'],
  // AFC North
  ['BAL', 'Ravens', 'Baltimore Ravens', 'afc-north'],
  ['CIN', 'Bengals', 'Cincinnati Bengals', 'afc-north'],
  ['CLE', 'Browns', 'Cleveland Browns', 'afc-north'],
  ['PIT', 'Steelers', 'Pittsburgh Steelers', 'afc-north'],
  // AFC South
  ['HOU', 'Texans', 'Houston Texans', 'afc-south'],
  ['IND', 'Colts', 'Indianapolis Colts', 'afc-south'],
  ['JAX', 'Jaguars', 'Jacksonville Jaguars', 'afc-south'],
  ['TEN', 'Titans', 'Tennessee Titans', 'afc-south'],
  // AFC West
  ['DEN', 'Broncos', 'Denver Broncos', 'afc-west'],
  ['KC', 'Chiefs', 'Kansas City Chiefs', 'afc-west'],
  ['LAC', 'Chargers', 'Los Angeles Chargers', 'afc-west'],
  ['LV', 'Raiders', 'Las Vegas Raiders', 'afc-west'],
  // NFC East
  ['DAL', 'Cowboys', 'Dallas Cowboys', 'nfc-east'],
  ['NYG', 'Giants', 'New York Giants', 'nfc-east'],
  ['PHI', 'Eagles', 'Philadelphia Eagles', 'nfc-east'],
  ['WSH', 'Commanders', 'Washington Commanders', 'nfc-east'],
  // NFC North
  ['CHI', 'Bears', 'Chicago Bears', 'nfc-north'],
  ['DET', 'Lions', 'Detroit Lions', 'nfc-north'],
  ['GB', 'Packers', 'Green Bay Packers', 'nfc-north'],
  ['MIN', 'Vikings', 'Minnesota Vikings', 'nfc-north'],
  // NFC South
  ['ATL', 'Falcons', 'Atlanta Falcons', 'nfc-south'],
  ['CAR', 'Panthers', 'Carolina Panthers', 'nfc-south'],
  ['NO', 'Saints', 'New Orleans Saints', 'nfc-south'],
  ['TB', 'Buccaneers', 'Tampa Bay Buccaneers', 'nfc-south'],
  // NFC West
  ['ARI', 'Cardinals', 'Arizona Cardinals', 'nfc-west'],
  ['LAR', 'Rams', 'Los Angeles Rams', 'nfc-west'],
  ['SEA', 'Seahawks', 'Seattle Seahawks', 'nfc-west'],
  ['SF', '49ers', 'San Francisco 49ers', 'nfc-west'],
] as const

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

async function seedFullNflLeague(db: Client) {
  await resetDb(db)

  const [vicHash, jesseHash] = await Promise.all([sha256Hex(VIC_COOKIE), sha256Hex(JESSE_COOKIE)])

  await db.execute({
    sql: `INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-vic', 'Vic', 0),
      ('u-jesse', 'Jesse', 0)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES
      ('sess-vic', 'u-vic', ?),
      ('sess-jesse', 'u-jesse', ?)`,
    args: [vicHash, jesseHash],
  })

  await db.execute({
    sql: `INSERT INTO league (id, name, created_by, current_season, current_week) VALUES
      ('lg-1', 'Manning men', 'u-vic', 2026, 10)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
      ('lg-1:u-vic', 'lg-1', 'u-vic', 1000),
      ('lg-1:u-jesse', 'lg-1', 'u-jesse', 1001)`,
    args: [],
  })

  for (const [id, name, conference] of FULL_DIVISIONS) {
    await db.execute({
      sql: 'INSERT INTO ref_division (id, name, conference) VALUES (?, ?, ?)',
      args: [id, name, conference],
    })
  }

  for (const [id, shortName, fullName, divisionId] of FULL_TEAMS) {
    await db.execute({
      sql: 'INSERT INTO ref_team (id, short_name, name) VALUES (?, ?, ?)',
      args: [id, shortName, fullName],
    })
    await db.execute({
      sql: 'INSERT INTO ref_division_team (id, division_id, team_id) VALUES (?, ?, ?)',
      args: [`dt-${id.toLowerCase()}`, divisionId, id],
    })
  }
}

type FixtureGame = {
  id: string
  week: number
  away: string
  home: string
  winner?: string | 'TIE'
  result?: { winner: string | 'TIE'; homeScore: number; awayScore: number }
  pick?: { playerId?: string; teamId: string }
}

async function insertGames(db: Client, games: ReadonlyArray<FixtureGame>) {
  let pickSeq = 1
  for (const g of games) {
    await db.execute({
      sql: 'INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES (?, 2026, ?, ?, ?)',
      args: [g.id, g.week, g.home, g.away],
    })

    if (g.result) {
      const isTie = g.result.winner === 'TIE'
      await db.execute({
        sql: 'INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES (?, ?, ?, ?, ?)',
        args: [
          g.id,
          isTie ? null : g.result.winner,
          g.result.homeScore,
          g.result.awayScore,
          isTie ? 'tie' : 'final',
        ],
      })
    } else if (g.winner) {
      const isTie = g.winner === 'TIE'
      if (isTie) {
        await db.execute({
          sql: 'INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES (?, NULL, 17, 17, ?)',
          args: [g.id, 'tie'],
        })
      } else {
        await db.execute({
          sql: 'INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES (?, ?, ?, ?, ?)',
          args: [`p-auto-${pickSeq++}`, 'lg-1:u-vic', g.id, g.winner, 100],
        })
      }
    }

    if (g.pick) {
      await db.execute({
        sql: 'INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES (?, ?, ?, ?, ?)',
        args: [`p-exp-${pickSeq++}`, g.pick.playerId ?? 'lg-1:u-vic', g.id, g.pick.teamId, 100],
      })
    }
  }
}

function getConference(
  result: Awaited<ReturnType<typeof loadProjectedStandings>>,
  conference: 'AFC' | 'NFC',
) {
  if (result.status !== 'ready') throw new Error('expected ready')
  const conf = result.conferences.find((c) => c.conference === conference)
  if (!conf) throw new Error(`conference not found: ${conference}`)
  return conf
}

describe('playoff projection seeding and actual NFL deltas', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-playoff-'))
    const url = `file:${join(tmpDir, 'playoff.db')}`
    await pushSchema(url)
    client = createClient({ url })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  beforeEach(async () => {
    await seedFullNflLeague(client)
  })

  test('seeds division winners 1-4 (with #1 bye) and Wild Cards 5-7, applying 2-club WC common-Game 4-game minimum', async () => {
    // AFC division winners:
    // - BUF (AFC East): 5-0 -> Seed 1 (BYE)
    // - BAL (AFC North): 4-1 -> Seed 2
    // - HOU (AFC South): 4-2 -> Seed 3 (ties KC at 4-2? No, make HOU 3-2 and KC 3-2 so we test 2-club WC common-game 4-game minimum!)
    // Actually let's test the 4-game common minimum cleanly on Seeds 3 & 4 (HOU vs KC, both 4-2, same conf record 2-2):
    //   Common opponents between HOU and KC: {DAL, PHI, CHI, DET} (4 NFC games each!).
    //   Wait: if they only have 3 common games, common_games MUST BE SKIPPED!
    //   Let's test BOTH:
    //   1) Seeds 2 vs 3: BAL (3-1) vs HOU (3-1), no H2H, both conf 1-1, 3 common opponents {DAL, PHI, NYG} where BAL is 2-1 and HOU is 1-2?
    //      Wait: if both are 3-1 overall and 1-1 conf, they only have 2 non-conf games, so let's give them 4 games each!
    //      Even cleaner:
    //      - BUF (AFC East #1): 5-0 -> Seed 1 (BYE)
    //      - BAL (AFC North #1): 4-2 (conf 2-1, 3 common opps {DAL, NYG, WSH}: BAL 2-1, HOU 1-2 -> ONLY 3 common games, so common_games is SKIPPED!)
    //        Let's make HOU have higher SOV so HOU beats BAL via sov (proving <4 common games was skipped!).
    //      - KC (AFC West #1): 1-0 -> wait, make KC 5-1? Let's make:
    //        - BUF: 6-0 -> Seed 1 (BYE)
    //        - KC:  5-1 -> Seed 2
    //        - BAL & HOU: both 4-2, no H2H, both conf 2-1 (3 conf games), 3 common opponents {DAL, NYG, WSH}:
    //          BAL beat DAL, NYG and lost to WSH (2-1 vs 3 common opps)
    //          HOU beat DAL, lost to NYG, beat WSH? No, HOU beat DAL and lost to NYG, WSH (1-2 vs 3 common opps) -> wait, then HOU only has 1 non-conf win, so needs 3 conf wins -> conf wouldn't tie.
    //          To have BAL and HOU tie on overall AND conf while differing on 3 common games:
    //          Make 3 common opponents all NFC (DAL, NYG, WSH) + 1 non-common NFC each (BAL vs PHI, HOU vs CHI):
    //            BAL: beat DAL, NYG, lost to WSH, lost to PHI -> 2-2 NFC; beat CLE, CIN -> 2-0 AFC -> 4-2 overall!
    //            HOU: beat DAL, lost to NYG, lost to WSH, beat CHI -> 2-2 NFC; beat IND, TEN -> 2-0 AFC -> 4-2 overall!
    //            Now BAL vs common {DAL, NYG, WSH} is 2-1, HOU is 1-2 — ONLY 3 common games (< 4), so common_games MUST be skipped!
    //            Check SOV: HOU beat CHI (give CHI 2-0) while BAL beat NYG (0-2) -> HOU has higher SOV -> HOU wins Seed 3 via 'sov'!
    //      - Wild Cards (Seeds 5-7):
    //        - MIA (AFC East #2): 4-2 -> Seed 5
    //        - CIN (AFC North #2) & DEN (AFC West #2): both 4-2, no H2H, both conf 0-0 (4 NFC games each, ALL 4 common opponents {ARI, LAR, SEA, SF} -> 4 common games >= 4!):
    //          Actually to be 4-2 with 4 common games:
    //            CIN: beat ARI, LAR, SEA, lost to SF (3-1 common), beat PIT, lost to CLE (1-1 conf) -> 4-2 overall!
    //            DEN: beat ARI, LAR, lost to SEA, lost to SF (2-2 common), beat LAC, LV (2-0 conf)? No, conf must tie (1-1)!
    //            So add 1 non-common NFC game each:
    //            CIN: vs common {ARI, LAR, SEA, SF} = 3-1; vs non-common ATL = 0-1; conf = 1-0 (beat PIT) -> 4-2 overall!
    //            DEN: vs common {ARI, LAR, SEA, SF} = 2-2; vs non-common CAR = 1-0; conf = 1-0 (beat LV) -> 4-2 overall!
    //            Now CIN and DEN have: same overall (4-2), no H2H, same conf (1-0), 4 common games (3-1 vs 2-2)!
    //            CIN wins Seed 6 over DEN (Seed 7) via 'common_games'!
    await insertGames(client, [
      // BUF 6-0 (AFC East #1 -> Seed 1)
      { id: '2026:1:BUF@NE', week: 1, away: 'BUF', home: 'NE', winner: 'BUF' },
      { id: '2026:2:BUF@NYJ', week: 2, away: 'BUF', home: 'NYJ', winner: 'BUF' },
      { id: '2026:3:NE@BUF', week: 3, away: 'NE', home: 'BUF', winner: 'BUF' },
      { id: '2026:4:NYJ@BUF', week: 4, away: 'NYJ', home: 'BUF', winner: 'BUF' },
      { id: '2026:5:BUF@MIA', week: 5, away: 'BUF', home: 'MIA', winner: 'BUF' },
      { id: '2026:6:MIA@BUF', week: 6, away: 'MIA', home: 'BUF', winner: 'BUF' },

      // KC 5-1 (AFC West #1 -> Seed 2)
      { id: '2026:1:KC@LV', week: 1, away: 'KC', home: 'LV', winner: 'KC' },
      { id: '2026:2:KC@LAC', week: 2, away: 'KC', home: 'LAC', winner: 'KC' },
      { id: '2026:3:LV@KC', week: 3, away: 'LV', home: 'KC', winner: 'KC' },
      { id: '2026:4:LAC@KC', week: 4, away: 'LAC', home: 'KC', winner: 'KC' },
      { id: '2026:5:KC@JAX', week: 5, away: 'KC', home: 'JAX', winner: 'KC' },
      { id: '2026:6:KC@NO', week: 6, away: 'KC', home: 'NO', winner: 'NO' },

      // BAL (AFC North #1, 4-2) vs HOU (AFC South #1, 4-2)
      // 3 common opponents {DAL, NYG, WSH} -> < 4 common games -> common_games skipped -> HOU wins on SOV!
      { id: '2026:1:BAL@CLE', week: 1, away: 'BAL', home: 'CLE', winner: 'BAL' },
      { id: '2026:2:BAL@JAX', week: 2, away: 'BAL', home: 'JAX', winner: 'BAL' },
      { id: '2026:3:BAL@DAL', week: 3, away: 'BAL', home: 'DAL', winner: 'BAL' },
      { id: '2026:4:BAL@NYG', week: 4, away: 'BAL', home: 'NYG', winner: 'BAL' },
      { id: '2026:5:BAL@WSH', week: 5, away: 'BAL', home: 'WSH', winner: 'WSH' },
      { id: '2026:6:BAL@PHI', week: 6, away: 'BAL', home: 'PHI', winner: 'PHI' },

      { id: '2026:1:HOU@IND', week: 1, away: 'HOU', home: 'IND', winner: 'HOU' },
      { id: '2026:2:HOU@TEN', week: 2, away: 'HOU', home: 'TEN', winner: 'HOU' },
      { id: '2026:3:HOU@DAL', week: 3, away: 'HOU', home: 'DAL', winner: 'HOU' },
      { id: '2026:4:HOU@NYG', week: 4, away: 'HOU', home: 'NYG', winner: 'NYG' },
      { id: '2026:5:HOU@WSH', week: 5, away: 'HOU', home: 'WSH', winner: 'WSH' },
      { id: '2026:6:HOU@CHI', week: 6, away: 'HOU', home: 'CHI', winner: 'HOU' },

      // Boost CHI (NFC) so HOU's SOV is clearly higher than BAL's SOV without disturbing AFC Wild Card records
      { id: '2026:7:CHI@DET', week: 7, away: 'CHI', home: 'DET', winner: 'CHI' },
      { id: '2026:8:CHI@MIN', week: 8, away: 'CHI', home: 'MIN', winner: 'CHI' },
      { id: '2026:9:CHI@GB', week: 9, away: 'CHI', home: 'GB', winner: 'CHI' },

      // MIA (AFC East #2): 5-2 -> outright Seed 5
      { id: '2026:1:MIA@NE', week: 1, away: 'MIA', home: 'NE', winner: 'MIA' },
      { id: '2026:2:MIA@NYJ', week: 2, away: 'MIA', home: 'NYJ', winner: 'MIA' },
      { id: '2026:3:NE@MIA', week: 3, away: 'NE', home: 'MIA', winner: 'MIA' },
      { id: '2026:4:NYJ@MIA', week: 4, away: 'NYJ', home: 'MIA', winner: 'MIA' },
      { id: '2026:7:MIA@TB', week: 7, away: 'MIA', home: 'TB', winner: 'MIA' },

      // CIN (AFC North #2, 3-3) vs DEN (AFC West #2, 3-3) for Seeds 6 & 7
      // Both 0-1 in conf (lost to CLE / LAC respectively? Use PIT/LV and give PIT/LV losses so they stay below 3-3)
      // 4 common opponents {ARI, LAR, SEA, SF} -> meets 4-game minimum -> CIN (3-1) beats DEN (2-2) via common_games!
      { id: '2026:1:CIN@PIT', week: 1, away: 'CIN', home: 'PIT', winner: 'PIT' },
      { id: '2026:2:CIN@ARI', week: 2, away: 'CIN', home: 'ARI', winner: 'CIN' },
      { id: '2026:3:CIN@LAR', week: 3, away: 'CIN', home: 'LAR', winner: 'CIN' },
      { id: '2026:4:CIN@SEA', week: 4, away: 'CIN', home: 'SEA', winner: 'CIN' },
      { id: '2026:5:CIN@SF', week: 5, away: 'CIN', home: 'SF', winner: 'SF' },
      { id: '2026:6:CIN@ATL', week: 6, away: 'CIN', home: 'ATL', winner: 'ATL' },

      { id: '2026:1:DEN@LV', week: 1, away: 'DEN', home: 'LV', winner: 'LV' },
      { id: '2026:2:DEN@ARI', week: 2, away: 'DEN', home: 'ARI', winner: 'DEN' },
      { id: '2026:3:DEN@LAR', week: 3, away: 'DEN', home: 'LAR', winner: 'DEN' },
      { id: '2026:4:DEN@SEA', week: 4, away: 'DEN', home: 'SEA', winner: 'SEA' },
      { id: '2026:5:DEN@SF', week: 5, away: 'DEN', home: 'SF', winner: 'SF' },
      { id: '2026:6:DEN@CAR', week: 6, away: 'DEN', home: 'CAR', winner: 'DEN' },

      // Keep PIT below .500 (1-2) so PIT doesn't pass CIN/DEN
      { id: '2026:7:PIT@GB', week: 7, away: 'PIT', home: 'GB', winner: 'GB' },
      { id: '2026:8:PIT@NO', week: 8, away: 'PIT', home: 'NO', winner: 'NO' },
    ])

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afc = getConference(result, 'AFC')
    expect(
      afc.playoffSeeds.map((s) => ({
        seed: s.seed,
        teamId: s.teamId,
        isDivisionWinner: s.isDivisionWinner,
        hasBye: s.hasBye,
        reason: s.tiebreakerReason,
        unresolved: s.unresolvedTie,
      })),
    ).toEqual([
      {
        seed: 1,
        teamId: 'BUF',
        isDivisionWinner: true,
        hasBye: true,
        reason: null,
        unresolved: false,
      },
      {
        seed: 2,
        teamId: 'KC',
        isDivisionWinner: true,
        hasBye: false,
        reason: null,
        unresolved: false,
      },
      {
        seed: 3,
        teamId: 'HOU',
        isDivisionWinner: true,
        hasBye: false,
        reason: 'sov',
        unresolved: false,
      },
      {
        seed: 4,
        teamId: 'BAL',
        isDivisionWinner: true,
        hasBye: false,
        reason: 'sov',
        unresolved: false,
      },
      {
        seed: 5,
        teamId: 'MIA',
        isDivisionWinner: false,
        hasBye: false,
        reason: null,
        unresolved: false,
      },
      {
        seed: 6,
        teamId: 'CIN',
        isDivisionWinner: false,
        hasBye: false,
        reason: 'common_games',
        unresolved: false,
      },
      {
        seed: 7,
        teamId: 'DEN',
        isDivisionWinner: false,
        hasBye: false,
        reason: 'common_games',
        unresolved: false,
      },
    ])
  })

  test('applies per-division pre-trimming, sticky division order, and per-seat re-entry for Wild Card seeds', async () => {
    // AFC division winners (clear):
    //   BUF (AFC East #1): 4-0 -> Seed 1
    //   BAL (AFC North #1): 3-0 -> Seed 2
    //   HOU (AFC South #1): 3-1 -> Seed 3
    //   KC  (AFC West #1): 2-0 -> Seed 4 (wait: 2-0 is 1.000! Make KC 3-1, BAL 3-0, BUF 4-0, HOU 3-1? Even simpler: 5-0, 4-0, 3-0? No, 1.000 ties! Use distinct win%: 5-0, 4-1, 4-2, 3-2)
    //   - BUF: 4-0 (1.000) -> Seed 1
    //   - BAL: 3-1 (0.750) -> Seed 2
    //   - HOU: 2-1 (0.667) -> Seed 3
    //   - KC:  3-2 (0.600) -> Seed 4
    //
    // Wild Card 3-way tie at 2-2 (0.500): MIA (AFC East #2), NE (AFC East #3), DEN (AFC West #2).
    //   - In AFC East: MIA beat NE -> sticky order has MIA ahead of NE!
    //   - Cross-division H2H: DEN beat MIA, while NE beat DEN!
    //   - Seed 5 ({MIA, NE, DEN}):
    //       Step 1 per-division pre-trim eliminates NE (keeps MIA for AFC East).
    //       Residual 2-club {MIA, DEN} restarts at 2-club Step 1 (H2H): DEN beat MIA -> DEN wins Seed 5 via head_to_head!
    //   - Seed 6 ({MIA, NE} — NE re-enters!):
    //       Same-division tie -> sticky division order picks MIA via head_to_head!
    //   - Seed 7 ({NE}):
    //       NE takes Seed 7 (inheriting head_to_head from the same 2-2 tie bucket)!
    await insertGames(client, [
      // BUF 4-0 (AFC East #1)
      { id: '2026:1:BUF@NYJ', week: 1, away: 'BUF', home: 'NYJ', winner: 'BUF' },
      { id: '2026:2:NYJ@BUF', week: 2, away: 'NYJ', home: 'BUF', winner: 'BUF' },
      { id: '2026:3:BUF@DAL', week: 3, away: 'BUF', home: 'DAL', winner: 'BUF' },
      { id: '2026:4:BUF@NYG', week: 4, away: 'BUF', home: 'NYG', winner: 'BUF' },

      // BAL 3-1 (AFC North #1)
      { id: '2026:1:BAL@CLE', week: 1, away: 'BAL', home: 'CLE', winner: 'BAL' },
      { id: '2026:2:BAL@PIT', week: 2, away: 'BAL', home: 'PIT', winner: 'BAL' },
      { id: '2026:3:BAL@CIN', week: 3, away: 'BAL', home: 'CIN', winner: 'BAL' },
      { id: '2026:4:BAL@PHI', week: 4, away: 'BAL', home: 'PHI', winner: 'PHI' },

      // HOU 2-1 (AFC South #1)
      { id: '2026:1:HOU@IND', week: 1, away: 'HOU', home: 'IND', winner: 'HOU' },
      { id: '2026:2:HOU@TEN', week: 2, away: 'HOU', home: 'TEN', winner: 'HOU' },
      { id: '2026:3:HOU@WSH', week: 3, away: 'HOU', home: 'WSH', winner: 'WSH' },

      // KC 3-2 (AFC West #1)
      { id: '2026:1:KC@LV', week: 1, away: 'KC', home: 'LV', winner: 'KC' },
      { id: '2026:2:KC@LAC', week: 2, away: 'KC', home: 'LAC', winner: 'KC' },
      { id: '2026:3:KC@JAX', week: 3, away: 'KC', home: 'JAX', winner: 'KC' },
      { id: '2026:4:KC@CHI', week: 4, away: 'KC', home: 'CHI', winner: 'CHI' },
      { id: '2026:5:KC@DET', week: 5, away: 'KC', home: 'DET', winner: 'DET' },

      // MIA (2-2): beat NE, lost to DEN, beat GB, lost to MIN
      { id: '2026:1:MIA@NE', week: 1, away: 'MIA', home: 'NE', winner: 'MIA' },
      { id: '2026:2:MIA@DEN', week: 2, away: 'MIA', home: 'DEN', winner: 'DEN' },
      { id: '2026:3:MIA@GB', week: 3, away: 'MIA', home: 'GB', winner: 'MIA' },
      { id: '2026:4:MIA@MIN', week: 4, away: 'MIA', home: 'MIN', winner: 'MIN' },

      // NE (2-2): lost to MIA, beat DEN, beat ATL, lost to CAR
      { id: '2026:2:NE@DEN', week: 2, away: 'NE', home: 'DEN', winner: 'NE' },
      { id: '2026:3:NE@ATL', week: 3, away: 'NE', home: 'ATL', winner: 'NE' },
      { id: '2026:4:NE@CAR', week: 4, away: 'NE', home: 'CAR', winner: 'CAR' },

      // DEN (2-2): beat MIA, lost to NE, beat NO, lost to TB
      { id: '2026:3:DEN@NO', week: 3, away: 'DEN', home: 'NO', winner: 'DEN' },
      { id: '2026:4:DEN@TB', week: 4, away: 'DEN', home: 'TB', winner: 'TB' },
    ])

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afc = getConference(result, 'AFC')
    expect(
      afc.playoffSeeds.slice(4, 7).map((s) => ({
        seed: s.seed,
        teamId: s.teamId,
        reason: s.tiebreakerReason,
        unresolved: s.unresolvedTie,
      })),
    ).toEqual([
      { seed: 5, teamId: 'DEN', reason: 'head_to_head', unresolved: false },
      { seed: 6, teamId: 'MIA', reason: 'head_to_head', unresolved: false },
      { seed: 7, teamId: 'NE', reason: 'head_to_head', unresolved: false },
    ])
  })

  test('skips non-sweep H2H in 3+ Wild Card tie and restarts residual 2-club group at Step 1', async () => {
    // AFC division winners (Seeds 1-3 tied at 2-2): BUF, BAL, HOU (KC is 0-1 -> Seed 4)
    //   - BUF beat BAL, neither played HOU -> NOT a 3-team sweep (H2H sweep skipped).
    //   - Conference step: BUF (1-1), BAL (1-1), HOU (0-2) -> HOU eliminated at conference.
    //   - Residual 2-club {BUF, BAL} restarts at 2-club Step 1 (H2H): BUF beat BAL -> BUF wins Seed 1 via head_to_head!
    //   - Next seat (Seed 2) has {BAL, HOU} -> didn't play -> BAL (1-1 conf) > HOU (0-2 conf) -> BAL Seed 2 via conference, HOU Seed 3!
    await insertGames(client, [
      { id: '2026:1:BUF@BAL', week: 1, away: 'BUF', home: 'BAL', winner: 'BUF' },
      { id: '2026:2:BUF@NYJ', week: 2, away: 'BUF', home: 'NYJ', winner: 'NYJ' },
      { id: '2026:3:BUF@ARI', week: 3, away: 'BUF', home: 'ARI', winner: 'BUF' },
      { id: '2026:4:BUF@SF', week: 4, away: 'BUF', home: 'SF', winner: 'SF' },

      { id: '2026:2:BAL@CLE', week: 2, away: 'BAL', home: 'CLE', winner: 'BAL' },
      { id: '2026:3:BAL@NO', week: 3, away: 'BAL', home: 'NO', winner: 'BAL' },
      { id: '2026:4:BAL@ATL', week: 4, away: 'BAL', home: 'ATL', winner: 'ATL' },

      { id: '2026:1:HOU@IND', week: 1, away: 'HOU', home: 'IND', winner: 'IND' },
      { id: '2026:2:HOU@TEN', week: 2, away: 'HOU', home: 'TEN', winner: 'TEN' },
      { id: '2026:3:HOU@GB', week: 3, away: 'HOU', home: 'GB', winner: 'HOU' },
      { id: '2026:4:HOU@CHI', week: 4, away: 'HOU', home: 'CHI', winner: 'HOU' },

      // Keep NYJ, IND, TEN below 2-2 (1-2 each) and KC at 0-1
      { id: '2026:5:NYJ@SF', week: 5, away: 'NYJ', home: 'SF', winner: 'SF' },
      { id: '2026:6:NYJ@SEA', week: 6, away: 'NYJ', home: 'SEA', winner: 'SEA' },
      { id: '2026:5:IND@SF', week: 5, away: 'IND', home: 'SF', winner: 'SF' },
      { id: '2026:6:IND@SEA', week: 6, away: 'IND', home: 'SEA', winner: 'SEA' },
      { id: '2026:5:TEN@ARI', week: 5, away: 'TEN', home: 'ARI', winner: 'ARI' },
      { id: '2026:6:TEN@LAR', week: 6, away: 'TEN', home: 'LAR', winner: 'LAR' },
      { id: '2026:5:KC@LAR', week: 5, away: 'KC', home: 'LAR', winner: 'LAR' },
    ])

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afc = getConference(result, 'AFC')
    expect(afc.playoffSeeds.slice(0, 3).map((s) => [s.seed, s.teamId, s.tiebreakerReason])).toEqual(
      [
        [1, 'BUF', 'head_to_head'],
        [2, 'BAL', 'conference'],
        [3, 'HOU', 'conference'],
      ],
    )
  })

  test('applies 3+ Wild Card winner sweep and loser sweep with residual-group restart', async () => {
    // NFC division winners:
    //   SF: 3-0 -> Seed 1
    //   DAL, DET, TB tied at 2-1 (Seeds 2-4): DAL beat DET AND DAL beat TB -> winner sweep -> DAL Seed 2 via head_to_head!
    // NFC Wild Cards (Seeds 5-7 tied at 2-2): PHI, MIN, CAR (all different divisions):
    //   CAR lost to PHI and lost to MIN -> loser sweep eliminates CAR!
    //   Residual {PHI, MIN} restarts at 2-club Step 1 (no H2H) -> PHI (conf 2-0) beats MIN (conf 1-1) via conference!
    //   Remaining {MIN, CAR} for Seed 6 -> MIN beat CAR -> MIN Seed 6 via head_to_head, CAR Seed 7!
    await insertGames(client, [
      // SF 3-0 (NFC West #1 -> Seed 1)
      { id: '2026:1:SF@ARI', week: 1, away: 'SF', home: 'ARI', winner: 'SF' },
      { id: '2026:2:SF@LAR', week: 2, away: 'SF', home: 'LAR', winner: 'SF' },
      { id: '2026:3:SF@SEA', week: 3, away: 'SF', home: 'SEA', winner: 'SF' },

      // DAL, DET, TB all 2-1 (NFC East/North/South #1 -> Seeds 2-4)
      { id: '2026:1:DAL@DET', week: 1, away: 'DAL', home: 'DET', winner: 'DAL' },
      { id: '2026:2:DAL@TB', week: 2, away: 'DAL', home: 'TB', winner: 'DAL' },
      { id: '2026:3:DAL@BUF', week: 3, away: 'DAL', home: 'BUF', winner: 'BUF' },
      { id: '2026:2:DET@CHI', week: 2, away: 'DET', home: 'CHI', winner: 'DET' },
      { id: '2026:3:DET@GB', week: 3, away: 'DET', home: 'GB', winner: 'DET' },
      { id: '2026:2:TB@NO', week: 2, away: 'TB', home: 'NO', winner: 'TB' },
      { id: '2026:3:TB@ATL', week: 3, away: 'TB', home: 'ATL', winner: 'TB' },

      // NFC Wild Cards: PHI (2-2, conf 2-0), MIN (2-2, conf 1-1), CAR (2-2, conf 0-2)
      { id: '2026:1:PHI@CAR', week: 1, away: 'PHI', home: 'CAR', winner: 'PHI' },
      { id: '2026:2:MIN@CAR', week: 2, away: 'MIN', home: 'CAR', winner: 'MIN' },
      { id: '2026:3:CAR@LV', week: 3, away: 'CAR', home: 'LV', winner: 'CAR' },
      { id: '2026:4:CAR@PIT', week: 4, away: 'CAR', home: 'PIT', winner: 'CAR' },

      { id: '2026:2:PHI@WSH', week: 2, away: 'PHI', home: 'WSH', winner: 'PHI' },
      { id: '2026:3:PHI@LV', week: 3, away: 'PHI', home: 'LV', winner: 'LV' },
      { id: '2026:4:PHI@PIT', week: 4, away: 'PHI', home: 'PIT', winner: 'PIT' },

      { id: '2026:1:MIN@CHI', week: 1, away: 'MIN', home: 'CHI', winner: 'CHI' },
      { id: '2026:5:CHI@TEN', week: 5, away: 'CHI', home: 'TEN', winner: 'TEN' },
      { id: '2026:3:MIN@LV', week: 3, away: 'MIN', home: 'LV', winner: 'MIN' },
      { id: '2026:4:MIN@PIT', week: 4, away: 'MIN', home: 'PIT', winner: 'PIT' },
    ])

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const nfc = getConference(result, 'NFC')
    expect(nfc.playoffSeeds[1]).toMatchObject({
      seed: 2,
      teamId: 'DAL',
      tiebreakerReason: 'head_to_head',
      unresolvedTie: false,
    })

    expect(nfc.playoffSeeds.slice(4, 7).map((s) => [s.seed, s.teamId, s.tiebreakerReason])).toEqual(
      [
        [5, 'PHI', 'conference'],
        [6, 'MIN', 'head_to_head'],
        [7, 'CAR', 'head_to_head'],
      ],
    )
  })

  test('resolves post-SOS seed ties deterministically via Pick Affinity, actual point differential, then Team abbreviation with unresolvedTie', async () => {
    // All 4 AFC division winners finish 1-1 with identical conference (0-0), common (0), SOV (0.5), SOS (0.5):
    //   Each plays 2 NFC games against a dedicated 1-1 NFC opponent (splitting 1-1):
    //   - BUF vs DAL (actual results: BUF +3, DAL +3 -> BUF actualPointDiff = 0; Vic picks BUF in both -> affinity 1.0)
    //   - BAL vs CHI (actual results: BAL +10, CHI +3 -> BAL actualPointDiff = +7; Vic picks BAL 0/2 -> affinity 0.0)
    //   - HOU vs ATL (actual results: HOU +3, ATL +3 -> HOU actualPointDiff = 0; Vic leaves unpicked -> affinity 0.0)
    //   - KC  vs ARI (actual results: KC  +3, ARI +3 -> KC  actualPointDiff = 0; Vic leaves unpicked -> affinity 0.0)
    //
    // Expected AFC Seeds 1-4:
    //   Seed 1: BUF (affinity 1.0 beats 0.0 -> player_pick_faith, unresolvedTie: true)
    //   Seed 2: BAL (affinity tied 0.0, actualPointDiff +7 > 0 -> actual_point_diff, unresolvedTie: true)
    //   Seed 3: HOU (affinity 0.0, pointDiff 0, alphabetical HOU < KC -> unresolved_tie, unresolvedTie: true)
    //   Seed 4: KC  (unresolved_tie, unresolvedTie: true)
    await insertGames(client, [
      {
        id: '2026:1:BUF@DAL',
        week: 1,
        away: 'BUF',
        home: 'DAL',
        result: { winner: 'BUF', homeScore: 17, awayScore: 20 },
        pick: { teamId: 'BUF' },
      },
      {
        id: '2026:2:DAL@BUF',
        week: 2,
        away: 'DAL',
        home: 'BUF',
        result: { winner: 'DAL', homeScore: 17, awayScore: 20 },
        pick: { teamId: 'BUF' },
      },
      {
        id: '2026:1:BAL@CHI',
        week: 1,
        away: 'BAL',
        home: 'CHI',
        result: { winner: 'BAL', homeScore: 10, awayScore: 20 },
        pick: { teamId: 'CHI' },
      },
      {
        id: '2026:2:CHI@BAL',
        week: 2,
        away: 'CHI',
        home: 'BAL',
        result: { winner: 'CHI', homeScore: 17, awayScore: 20 },
        pick: { teamId: 'CHI' },
      },
      {
        id: '2026:1:HOU@ATL',
        week: 1,
        away: 'HOU',
        home: 'ATL',
        result: { winner: 'HOU', homeScore: 17, awayScore: 20 },
      },
      {
        id: '2026:2:ATL@HOU',
        week: 2,
        away: 'ATL',
        home: 'HOU',
        result: { winner: 'ATL', homeScore: 17, awayScore: 20 },
      },
      {
        id: '2026:1:KC@ARI',
        week: 1,
        away: 'KC',
        home: 'ARI',
        result: { winner: 'KC', homeScore: 17, awayScore: 20 },
      },
      {
        id: '2026:2:ARI@KC',
        week: 2,
        away: 'ARI',
        home: 'KC',
        result: { winner: 'ARI', homeScore: 17, awayScore: 20 },
      },
    ])

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afc = getConference(result, 'AFC')
    expect(
      afc.playoffSeeds.slice(0, 4).map((s) => ({
        seed: s.seed,
        teamId: s.teamId,
        reason: s.tiebreakerReason,
        unresolved: s.unresolvedTie,
      })),
    ).toEqual([
      { seed: 1, teamId: 'BUF', reason: 'player_pick_faith', unresolved: true },
      { seed: 2, teamId: 'BAL', reason: 'actual_point_diff', unresolved: true },
      { seed: 3, teamId: 'HOU', reason: 'unresolved_tie', unresolved: true },
      { seed: 4, teamId: 'KC', reason: 'unresolved_tie', unresolved: true },
    ])
  })

  test('matches the documented 2020 NFC SOV anchor (Rams .441 vs Seahawks .424) with repeat wins and tied opponents', async () => {
    // Anchor: 2020 NFL Record & Fact Book p. 244 — Rams .441 (70.5/160) vs Seahawks .424 (81.5/192).
    // Uses repeat-win weighting (LAR sweeps ARI; SEA sweeps SF) and a tied beaten opponent (PHI 4-11-1).
    const games: Array<FixtureGame> = []
    let seq = 1
    const add = (away: string, home: string, winner: string | 'TIE') => {
      const week = ((seq - 1) % 18) + 1
      games.push({ id: `2026:${week}:SOV${seq++}:${away}@${home}`, week, away, home, winner })
    }

    // Shared beaten opponent PHI (4-11-1): loses to LAR and SEA, ties CIN, 4 wins vs NYJ, 9 losses vs CLE
    add('LAR', 'PHI', 'LAR')
    add('SEA', 'PHI', 'SEA')
    add('PHI', 'CIN', 'TIE')
    for (let i = 0; i < 4; i++) add('PHI', 'NYJ', 'PHI')
    for (let i = 0; i < 9; i++) add('PHI', 'CLE', 'CLE')

    // Swept division rival for LAR: ARI (8-8-0)
    add('LAR', 'ARI', 'LAR')
    add('ARI', 'LAR', 'LAR')
    for (let i = 0; i < 8; i++) add('ARI', 'NYJ', 'ARI')
    for (let i = 0; i < 6; i++) add('ARI', 'CLE', 'CLE')

    // Swept division rival for SEA: SF (6-10-0)
    add('SEA', 'SF', 'SEA')
    add('SF', 'SEA', 'SEA')
    for (let i = 0; i < 6; i++) add('SF', 'NYJ', 'SF')
    for (let i = 0; i < 8; i++) add('SF', 'CLE', 'CLE')

    // 7 other NFC opponents beaten by both LAR and SEA (wins sum to 50 across 112 games: 8 + 7*6)
    const sharedOpponents: Array<[string, number]> = [
      ['DAL', 8],
      ['NYG', 7],
      ['WSH', 7],
      ['CHI', 7],
      ['DET', 7],
      ['GB', 7],
      ['MIN', 7],
    ]
    for (const [opp, targetWins] of sharedOpponents) {
      add('LAR', opp, 'LAR')
      add('SEA', opp, 'SEA')
      for (let i = 0; i < targetWins; i++) add(opp, 'NYJ', opp)
      for (let i = 0; i < 14 - targetWins; i++) add(opp, 'CLE', 'CLE')
    }

    // 2 additional NFC opponents beaten by SEA: ATL (8-8-0) and CAR (7-9-0)
    for (const [opp, targetWins] of [
      ['ATL', 8],
      ['CAR', 7],
    ] as const) {
      add('SEA', opp, 'SEA')
      for (let i = 0; i < targetWins; i++) add(opp, 'NYJ', opp)
      for (let i = 0; i < 15 - targetWins; i++) add(opp, 'CLE', 'CLE')
    }

    await insertGames(client, games)

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const nfc = getConference(result, 'NFC')
    const nfcWest = nfc.divisions.find((d) => d.divisionId === 'nfc-west')!
    const lar = nfcWest.teams.find((t) => t.teamId === 'LAR')!
    const sea = nfcWest.teams.find((t) => t.teamId === 'SEA')!

    expect(lar.sov).toBeCloseTo(70.5 / 160, 10)
    expect(sea.sov).toBeCloseTo(81.5 / 192, 10)
    expect(lar.sov.toFixed(3)).toBe('0.441')
    expect(sea.sov.toFixed(3)).toBe('0.424')
  })

  test('produces concrete 7-Team Playoff Projections with empty denominators when no Games have results or Picks', async () => {
    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    for (const confId of ['AFC', 'NFC'] as const) {
      const conf = getConference(result, confId)
      expect(conf.playoffSeeds).toHaveLength(7)
      expect(conf.playoffSeeds.map((s) => s.seed)).toEqual([1, 2, 3, 4, 5, 6, 7])
      expect(conf.playoffSeeds[0]?.hasBye).toBe(true)
      expect(conf.playoffSeeds.slice(0, 4).every((s) => s.isDivisionWinner)).toBe(true)
      expect(conf.playoffSeeds.slice(4, 7).every((s) => !s.isDivisionWinner)).toBe(true)
      for (const seed of conf.playoffSeeds) {
        expect(seed.record.winPct).toBe(0)
        expect(seed.sov).toBe(0)
        expect(seed.sos).toBe(0)
        expect(seed.tiebreakerReason).toBe('unresolved_tie')
        expect(seed.unresolvedTie).toBe(true)
      }
    }
  })

  test('computes Actual NFL deltas for W-L-T, division rank, playoff seed, and IN/OUT per Player without persisted snapshots', async () => {
    // Actual NFL Results (Weeks 1-2):
    //   AFC East:  BUF 2-0 (#1, Seed 1), MIA 1-1 (#2, Seed 5), NE 0-1 (#3, OUT), NYJ 0-2 (#4, OUT)
    //   AFC North: BAL 2-0 (#1, Seed 2? tied with BUF), CIN 1-1 (#2, Seed 6), CLE 0-1, PIT 0-1
    //   AFC South: HOU 1-0 (#1), IND 0-1, JAX 0-1, TEN 0-1
    //   AFC West:  KC  1-0 (#1), DEN 1-1 (#2, Seed 7), LAC 0-1 (#3, OUT), LV 0-1 (#4, OUT)
    //
    // Remaining unplayed Games (Weeks 3-5) with Vic's Picks:
    //   - MIA beats BUF, MIA beats NE, MIA beats NYJ -> MIA goes from 1-1 to 4-1 (+3W, +0L), jumps BUF (#2 -> #1 div, +1; Seed #5 -> #1, +4)!
    //   - BUF loses to MIA and loses to KC -> BUF goes from 2-0 to 2-2 (+0W, +2L), drops #1 -> #2 div (-1)!
    //   - LAC beats DEN, LAC beats LV, LAC beats JAX -> LAC goes from 0-1 to 3-1 (+3W, +0L), moves IN to playoffs (playoffStatus: 'in')!
    //   - DEN loses to LAC and loses to IND -> DEN goes from 1-1 to 1-3 (+0W, +2L), drops OUT of playoffs (playoffStatus: 'out')!
    //   - Jesse picks the opposite on MIA@BUF and LAC@DEN so Jesse's deltas differ from Vic's!
    await insertGames(client, [
      // Actual Results (Weeks 1-2)
      {
        id: '2026:1:BUF@MIA',
        week: 1,
        away: 'BUF',
        home: 'MIA',
        result: { winner: 'BUF', homeScore: 17, awayScore: 24 },
      },
      {
        id: '2026:2:BUF@NYJ',
        week: 2,
        away: 'BUF',
        home: 'NYJ',
        result: { winner: 'BUF', homeScore: 10, awayScore: 27 },
      },
      {
        id: '2026:2:MIA@NE',
        week: 2,
        away: 'MIA',
        home: 'NE',
        result: { winner: 'MIA', homeScore: 14, awayScore: 21 },
      },
      {
        id: '2026:1:BAL@CLE',
        week: 1,
        away: 'BAL',
        home: 'CLE',
        result: { winner: 'BAL', homeScore: 10, awayScore: 20 },
      },
      {
        id: '2026:2:BAL@CIN',
        week: 2,
        away: 'BAL',
        home: 'CIN',
        result: { winner: 'BAL', homeScore: 14, awayScore: 21 },
      },
      {
        id: '2026:1:CIN@PIT',
        week: 1,
        away: 'CIN',
        home: 'PIT',
        result: { winner: 'CIN', homeScore: 13, awayScore: 23 },
      },
      {
        id: '2026:1:HOU@TEN',
        week: 1,
        away: 'HOU',
        home: 'TEN',
        result: { winner: 'HOU', homeScore: 10, awayScore: 17 },
      },
      {
        id: '2026:2:HOU@JAX',
        week: 2,
        away: 'HOU',
        home: 'JAX',
        result: { winner: 'HOU', homeScore: 14, awayScore: 24 },
      },
      {
        id: '2026:1:KC@LV',
        week: 1,
        away: 'KC',
        home: 'LV',
        result: { winner: 'KC', homeScore: 14, awayScore: 28 },
      },
      {
        id: '2026:2:KC@DEN',
        week: 2,
        away: 'KC',
        home: 'DEN',
        result: { winner: 'KC', homeScore: 17, awayScore: 24 },
      },
      {
        id: '2026:1:DEN@LAC',
        week: 1,
        away: 'DEN',
        home: 'LAC',
        result: { winner: 'DEN', homeScore: 17, awayScore: 20 },
      },
      {
        id: '2026:2:NYJ@DAL',
        week: 2,
        away: 'NYJ',
        home: 'DAL',
        result: { winner: 'DAL', homeScore: 24, awayScore: 10 },
      },

      // Future unplayed Games (Weeks 3-5) with Vic's Picks
      { id: '2026:3:MIA@BUF', week: 3, away: 'MIA', home: 'BUF', pick: { teamId: 'MIA' } },
      { id: '2026:4:NE@MIA', week: 4, away: 'NE', home: 'MIA', pick: { teamId: 'MIA' } },
      { id: '2026:5:NYJ@MIA', week: 5, away: 'NYJ', home: 'MIA', pick: { teamId: 'MIA' } },
      { id: '2026:4:BUF@KC', week: 4, away: 'BUF', home: 'KC', pick: { teamId: 'KC' } },
      { id: '2026:3:LAC@DEN', week: 3, away: 'LAC', home: 'DEN', pick: { teamId: 'LAC' } },
      { id: '2026:4:LAC@LV', week: 4, away: 'LAC', home: 'LV', pick: { teamId: 'LAC' } },
      { id: '2026:5:LAC@JAX', week: 5, away: 'LAC', home: 'JAX', pick: { teamId: 'LAC' } },
      { id: '2026:4:DEN@IND', week: 4, away: 'DEN', home: 'IND', pick: { teamId: 'IND' } },
    ])

    // Add Jesse's opposite picks on Week 3 games
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-jesse-1', 'lg-1:u-jesse', '2026:3:MIA@BUF', 'BUF', 100),
        ('p-jesse-2', 'lg-1:u-jesse', '2026:3:LAC@DEN', 'DEN', 100)`,
      args: [],
    })

    // 1. Check Actual mode first: all deltas must be zero / unchanged
    const actualResult = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: ACTUAL_STANDINGS_VIEW,
    })
    expect(actualResult.status).toBe('ready')
    if (actualResult.status !== 'ready') return

    const actualAfc = getConference(actualResult, 'AFC')
    const actualTeamById = new Map(
      actualAfc.divisions.flatMap((d) => d.teams).map((t) => [t.teamId, t]),
    )
    expect(actualTeamById.get('DEN')?.playoffSeed).toBe(7)
    expect(actualTeamById.get('LAC')?.playoffSeed).toBeNull()
    expect(actualTeamById.get('MIA')?.delta).toMatchObject({
      wins: 0,
      losses: 0,
      ties: 0,
      divisionRank: 0,
      playoffSeed: 0,
      playoffStatus: 'unchanged_in',
    })
    expect(actualTeamById.get('LAC')?.delta).toMatchObject({
      wins: 0,
      losses: 0,
      ties: 0,
      divisionRank: 0,
      playoffSeed: null,
      playoffStatus: 'unchanged_out',
    })

    // 2. Check Vic's Projection deltas against Actual NFL Standings
    const vicResult = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(vicResult.status).toBe('ready')
    if (vicResult.status !== 'ready') return

    const vicAfc = getConference(vicResult, 'AFC')
    const vicTeamById = new Map(vicAfc.divisions.flatMap((d) => d.teams).map((t) => [t.teamId, t]))

    const mia = vicTeamById.get('MIA')!
    const actualMiaSeed = actualTeamById.get('MIA')!.playoffSeed!
    expect(mia.divisionRank).toBe(1)
    expect(mia.playoffSeed).not.toBeNull()
    expect(mia.delta).toMatchObject({
      wins: 3,
      losses: 0,
      ties: 0,
      divisionRank: 1, // moved up from #2 to #1
      playoffSeed: actualMiaSeed - mia.playoffSeed!,
      playoffStatus: 'unchanged_in',
      actualDivisionRank: 2,
      actualPlayoffSeed: actualMiaSeed,
    })

    const buf = vicTeamById.get('BUF')!
    expect(buf.divisionRank).toBe(2)
    expect(buf.delta).toMatchObject({
      wins: 0,
      losses: 2,
      ties: 0,
      divisionRank: -1, // dropped from #1 to #2
      actualDivisionRank: 1,
    })

    const lac = vicTeamById.get('LAC')!
    expect(lac.playoffSeed).not.toBeNull()
    expect(lac.delta).toMatchObject({
      wins: 3,
      losses: 0,
      ties: 0,
      playoffSeed: null,
      playoffStatus: 'in',
      actualPlayoffSeed: null,
    })

    const den = vicTeamById.get('DEN')!
    expect(den.playoffSeed).toBeNull()
    expect(den.delta).toMatchObject({
      wins: 0,
      losses: 2,
      ties: 0,
      playoffSeed: null,
      playoffStatus: 'out',
      actualPlayoffSeed: 7,
    })

    const nyj = vicTeamById.get('NYJ')!
    expect(nyj.playoffSeed).toBeNull()
    expect(nyj.delta.playoffStatus).toBe('unchanged_out')

    // 3. Switch to Jesse: BUF stays #1 (+1W), DEN stays IN (+1W), LAC stays OUT (+1L)
    const jesseResult = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: 'lg-1:u-jesse',
    })
    expect(jesseResult.status).toBe('ready')
    if (jesseResult.status !== 'ready') return

    const jesseAfc = getConference(jesseResult, 'AFC')
    const jesseTeamById = new Map(
      jesseAfc.divisions.flatMap((d) => d.teams).map((t) => [t.teamId, t]),
    )
    expect(jesseTeamById.get('BUF')?.delta).toMatchObject({
      wins: 1,
      losses: 0,
      divisionRank: 0,
      playoffStatus: 'unchanged_in',
    })
    expect(jesseTeamById.get('DEN')?.delta).toMatchObject({
      wins: 1,
      losses: 0,
      playoffStatus: 'unchanged_in',
    })
    expect(jesseTeamById.get('LAC')?.delta).toMatchObject({
      wins: 0,
      losses: 1,
      playoffStatus: 'unchanged_out',
    })
  })

  test('ranks all 16 conference teams by pure overall record with NFL tiebreakers and conferenceRank deltas', async () => {
    // Actual NFL (Week 1):
    //   BUF 1-0, HOU 1-0, KC 0-1, MIA 0-1
    // Vic's Picks (Weeks 2-5):
    //   - BUF finishes 5-0 (AFC East #1, Playoff Seed #1, Conf #1)
    //   - MIA finishes 4-1 (AFC East #2, Playoff Seed #5, Conf #2 — ahead of 3-2 / 2-2 div winners!)
    //   - BAL finishes 3-1 (AFC North #1, Playoff Seed #2, Conf #3)
    //   - KC  finishes 2-2 (AFC West #1, Playoff Seed #3, Conf #4 — beats HOU via H2H)
    //   - HOU finishes 2-2 (AFC South #1, Playoff Seed #4, Conf #5 — lost H2H to KC)
    await insertGames(client, [
      // Week 1 actual results
      {
        id: '2026:1:BUF@MIA',
        week: 1,
        away: 'BUF',
        home: 'MIA',
        result: { winner: 'BUF', homeScore: 17, awayScore: 24 },
      },
      {
        id: '2026:1:HOU@KC',
        week: 1,
        away: 'HOU',
        home: 'KC',
        result: { winner: 'HOU', homeScore: 14, awayScore: 21 },
      },
      {
        id: '2026:1:BAL@CLE',
        week: 1,
        away: 'BAL',
        home: 'CLE',
        result: { winner: 'BAL', homeScore: 10, awayScore: 20 },
      },

      // Weeks 2-5 picks for Vic
      { id: '2026:2:BUF@NE', week: 2, away: 'BUF', home: 'NE', winner: 'BUF' },
      { id: '2026:3:BUF@NYJ', week: 3, away: 'BUF', home: 'NYJ', winner: 'BUF' },
      { id: '2026:4:BUF@DAL', week: 4, away: 'BUF', home: 'DAL', winner: 'BUF' },
      { id: '2026:5:BUF@NYG', week: 5, away: 'BUF', home: 'NYG', winner: 'BUF' },

      { id: '2026:2:MIA@NE', week: 2, away: 'MIA', home: 'NE', winner: 'MIA' },
      { id: '2026:3:MIA@NYJ', week: 3, away: 'MIA', home: 'NYJ', winner: 'MIA' },
      { id: '2026:4:MIA@PHI', week: 4, away: 'MIA', home: 'PHI', winner: 'MIA' },
      { id: '2026:5:MIA@WSH', week: 5, away: 'MIA', home: 'WSH', winner: 'MIA' },

      { id: '2026:2:BAL@CIN', week: 2, away: 'BAL', home: 'CIN', winner: 'BAL' },
      { id: '2026:3:BAL@PIT', week: 3, away: 'BAL', home: 'PIT', winner: 'BAL' },
      { id: '2026:4:BAL@CHI', week: 4, away: 'BAL', home: 'CHI', winner: 'CHI' },

      // KC & HOU both finish 2-2, KC beat HOU in Week 2 (Wait: HOU beat KC in Week 1, so let's give KC a 2-0 over HOU? No, make Week 1 HOU@IND and Week 2 KC@HOU so KC owns H2H!)
      // Instead, Week 1 HOU beat KC, so HOU owns H2H over KC (1-0)!
      { id: '2026:2:HOU@IND', week: 2, away: 'HOU', home: 'IND', winner: 'HOU' },
      { id: '2026:3:HOU@DET', week: 3, away: 'HOU', home: 'DET', winner: 'DET' },
      { id: '2026:4:HOU@GB', week: 4, away: 'HOU', home: 'GB', winner: 'GB' },

      { id: '2026:2:KC@LV', week: 2, away: 'KC', home: 'LV', winner: 'KC' },
      { id: '2026:3:KC@LAC', week: 3, away: 'KC', home: 'LAC', winner: 'KC' },
      { id: '2026:4:KC@MIN', week: 4, away: 'KC', home: 'MIN', winner: 'MIN' },
    ])

    const actual = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: ACTUAL_STANDINGS_VIEW,
    })
    const vic = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(actual.status).toBe('ready')
    expect(vic.status).toBe('ready')
    if (actual.status !== 'ready' || vic.status !== 'ready') return

    const actualAfc = getConference(actual, 'AFC')
    const vicAfc = getConference(vic, 'AFC')

    expect(vicAfc.teams).toHaveLength(16)
    expect(vicAfc.teams.map((t) => t.conferenceRank)).toEqual(
      Array.from({ length: 16 }, (_, idx) => idx + 1),
    )

    // Pure record order: MIA (4-1, Wild Card Seed #5) ranks #2 in conference ahead of BAL (3-1, Seed #2), HOU (2-2, Seed #3), and KC (2-2, Seed #4)
    expect(
      vicAfc.teams.slice(0, 5).map((t) => ({
        rank: t.conferenceRank,
        teamId: t.teamId,
        playoffSeed: t.playoffSeed,
        reason: t.tiebreakerReason,
      })),
    ).toEqual([
      { rank: 1, teamId: 'BUF', playoffSeed: 1, reason: null },
      { rank: 2, teamId: 'MIA', playoffSeed: 5, reason: null },
      { rank: 3, teamId: 'BAL', playoffSeed: 2, reason: null },
      { rank: 4, teamId: 'HOU', playoffSeed: 3, reason: 'head_to_head' },
      { rank: 5, teamId: 'KC', playoffSeed: 4, reason: 'head_to_head' },
    ])

    // Playoff projection still puts division winners 1-4 ahead of Wild Card MIA (#5)
    expect(vicAfc.playoffSeeds.slice(0, 5).map((s) => s.teamId)).toEqual([
      'BUF',
      'BAL',
      'HOU',
      'KC',
      'MIA',
    ])

    // Verify conferenceRank delta vs Actual NFL for MIA (0-1 in actual -> jumped up to #2 in Vic's projection)
    const actualMia = actualAfc.teams.find((t) => t.teamId === 'MIA')!
    const vicMia = vicAfc.teams.find((t) => t.teamId === 'MIA')!
    expect(actualMia.conferenceRank).toBeGreaterThan(2)
    expect(vicMia.delta.actualConferenceRank).toBe(actualMia.conferenceRank)
    expect(vicMia.delta.conferenceRank).toBe(actualMia.conferenceRank - 2)
  })
})
