import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { sha256Hex } from '../src/lib/invite-token'
import { ACTUAL_STANDINGS_VIEW, loadProjectedStandings } from '../src/lib/projected-standings'
import { saveWeeklyPicks } from '../src/lib/weekly-picks'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

const VIC_COOKIE = 'vic-standings-cookie'
const JESSE_COOKIE = 'jesse-standings-cookie'
const OUTSIDER_COOKIE = 'outsider-standings-cookie'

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

async function seedCoreLeagueAndDivisions(db: Client) {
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
      ('lg-1', 'Manning men', 'u-vic', 2026, 10)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
      ('lg-1:u-vic', 'lg-1', 'u-vic', 1000),
      ('lg-1:u-jesse', 'lg-1', 'u-jesse', 1001)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_division (id, name, conference) VALUES
      ('afc-east', 'AFC East', 'AFC'),
      ('afc-west', 'AFC West', 'AFC'),
      ('nfc-east', 'NFC East', 'NFC'),
      ('nfc-west', 'NFC West', 'NFC')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_team (id, short_name, name) VALUES
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('MIA', 'Dolphins', 'Miami Dolphins'),
      ('NE', 'Patriots', 'New England Patriots'),
      ('NYJ', 'Jets', 'New York Jets'),
      ('DEN', 'Broncos', 'Denver Broncos'),
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('LAC', 'Chargers', 'Los Angeles Chargers'),
      ('LV', 'Raiders', 'Las Vegas Raiders'),
      ('DAL', 'Cowboys', 'Dallas Cowboys'),
      ('NYG', 'Giants', 'New York Giants'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('WSH', 'Commanders', 'Washington Commanders'),
      ('ARI', 'Cardinals', 'Arizona Cardinals'),
      ('LAR', 'Rams', 'Los Angeles Rams'),
      ('SEA', 'Seahawks', 'Seattle Seahawks'),
      ('SF', '49ers', 'San Francisco 49ers')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_division_team (id, division_id, team_id) VALUES
      ('dt-buf', 'afc-east', 'BUF'),
      ('dt-mia', 'afc-east', 'MIA'),
      ('dt-ne', 'afc-east', 'NE'),
      ('dt-nyj', 'afc-east', 'NYJ'),
      ('dt-den', 'afc-west', 'DEN'),
      ('dt-kc', 'afc-west', 'KC'),
      ('dt-lac', 'afc-west', 'LAC'),
      ('dt-lv', 'afc-west', 'LV'),
      ('dt-dal', 'nfc-east', 'DAL'),
      ('dt-nyg', 'nfc-east', 'NYG'),
      ('dt-phi', 'nfc-east', 'PHI'),
      ('dt-wsh', 'nfc-east', 'WSH'),
      ('dt-ari', 'nfc-west', 'ARI'),
      ('dt-lar', 'nfc-west', 'LAR'),
      ('dt-sea', 'nfc-west', 'SEA'),
      ('dt-sf', 'nfc-west', 'SF')`,
    args: [],
  })
}

function getDivision(
  result: Awaited<ReturnType<typeof loadProjectedStandings>>,
  divisionId: string,
) {
  if (result.status !== 'ready') throw new Error('expected ready')
  for (const conf of result.conferences) {
    const div = conf.divisions.find((d) => d.divisionId === divisionId)
    if (div) return div
  }
  throw new Error(`division not found: ${divisionId}`)
}

describe('projected standings read model', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-standings-'))
    const url = `file:${join(tmpDir, 'standings.db')}`
    await pushSchema(url)
    client = createClient({ url })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  beforeEach(async () => {
    await seedCoreLeagueAndDivisions(client)
  })

  test('rejects unbound visitors and non-Players', async () => {
    const noCookie = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: undefined,
    })
    expect(noCookie).toEqual({ status: 'unauthorized' })

    const outsider = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: OUTSIDER_COOKIE,
    })
    expect(outsider).toEqual({ status: 'unauthorized' })
  })

  test('resolves actual Game Results first, target Player Current Picks second, omits unpicked Games, handles ties and zero-denominator records, and ignores Invalidated Picks and postseason Games', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:NE@NYJ', 2026, 2, 'NYJ', 'NE'),
        ('2026:3:BUF@NE', 2026, 3, 'NE', 'BUF'),
        ('2026:4:MIA@NYJ', 2026, 4, 'NYJ', 'MIA'),
        ('2026:WC:BUF@KC', 2026, NULL, 'KC', 'BUF')`,
      args: [],
    })

    // Game 1: Actual result BUF wins (Vic picked MIA -> actual wins over pick!)
    // Game 2: Actual result TIE between NE and NYJ (1/2 win, 1/2 loss each)
    // Game 3: No result, Vic has Current Pick BUF (and an older Invalidated Pick NE)
    // Game 4: No result, no pick -> omitted completely
    // Postseason game: ignored for regular-season standings
    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@MIA', 'BUF', 17, 24, 'final'),
        ('2026:2:NE@NYJ', NULL, 20, 20, 'tie'),
        ('2026:WC:BUF@KC', 'KC', 27, 21, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at, invalidated_at, invalidated_reason) VALUES
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@MIA', 'MIA', 1000, NULL, NULL),
        ('p-3-old', 'lg-1:u-vic', '2026:3:BUF@NE', 'NE', 1000, 1100, 'player_changed_pick'),
        ('p-3-cur', 'lg-1:u-vic', '2026:3:BUF@NE', 'BUF', 1100, NULL, NULL),
        ('p-4-inv', 'lg-1:u-vic', '2026:4:MIA@NYJ', 'MIA', 1000, 1100, 'player_changed_pick')`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    expect(result.season).toBe(2026)
    expect(result.mode).toBe('player')
    expect(result.targetPlayer?.id).toBe('lg-1:u-vic')
    expect(result.coverage).toEqual({
      totalGames: 4,
      resultedGames: 2,
      pickedRemainingGames: 1,
      omittedGames: 1,
    })

    const afcEast = getDivision(result, 'afc-east')
    expect(
      afcEast.teams.map((t) => ({
        teamId: t.teamId,
        rank: t.divisionRank,
        w: t.record.wins,
        l: t.record.losses,
        t: t.record.ties,
        g: t.record.gamesPlayed,
        pct: t.record.winPct,
      })),
    ).toEqual([
      { teamId: 'BUF', rank: 1, w: 2, l: 0, t: 0, g: 2, pct: 1 },
      { teamId: 'NYJ', rank: 2, w: 0, l: 0, t: 1, g: 1, pct: 0.5 },
      { teamId: 'NE', rank: 3, w: 0, l: 1, t: 1, g: 2, pct: 0.25 },
      { teamId: 'MIA', rank: 4, w: 0, l: 1, t: 0, g: 1, pct: 0 },
    ])

    // Zero-denominator division (no games played or picked) -> all 0-0-0, winPct 0.0
    const afcWest = getDivision(result, 'afc-west')
    for (const team of afcWest.teams) {
      expect(team.record).toEqual({
        wins: 0,
        losses: 0,
        ties: 0,
        gamesPlayed: 0,
        winPct: 0,
      })
    }
  })

  test('breaks 2-club division ties through head-to-head, division, common-Game percentage, and conference steps', async () => {
    // 1) AFC East: BUF and MIA both 2-1, BUF beat MIA -> head_to_head
    // 2) AFC West: DEN and KC both 2-1, split H2H 1-1, DEN beat LAC (div 2-1) while KC beat DAL (div 1-1) -> division
    // 3) NFC East: DAL and PHI both 2-2, split H2H 1-1 (div 1-1), common opponent ARI (1 game each, no 4-game min): DAL beat ARI, PHI lost to ARI -> common_games
    // 4) NFC West: LAR and SEA both 1-1, no H2H, no div, no common opponents: LAR beat NYG (NFC 1-0) & lost to BUF (AFC); SEA lost to WSH (NFC 0-1) & beat MIA (AFC) -> conference
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:BUF@LAR', 2026, 2, 'LAR', 'BUF'),
        ('2026:3:LV@SEA', 2026, 3, 'SEA', 'LV'),
        ('2026:4:BUF@NYJ', 2026, 4, 'NYJ', 'BUF'),
        ('2026:5:MIA@NYJ', 2026, 5, 'NYJ', 'MIA'),
        ('2026:6:MIA@NE', 2026, 6, 'NE', 'MIA'),

        ('2026:1:DEN@KC', 2026, 1, 'KC', 'DEN'),
        ('2026:2:KC@DEN', 2026, 2, 'DEN', 'KC'),
        ('2026:3:DEN@LAC', 2026, 3, 'LAC', 'DEN'),
        ('2026:4:KC@NYG', 2026, 4, 'NYG', 'KC'),

        ('2026:1:DAL@PHI', 2026, 1, 'PHI', 'DAL'),
        ('2026:2:PHI@DAL', 2026, 2, 'DAL', 'PHI'),
        ('2026:3:DAL@ARI', 2026, 3, 'ARI', 'DAL'),
        ('2026:4:PHI@ARI', 2026, 4, 'ARI', 'PHI'),
        ('2026:5:DAL@LV', 2026, 5, 'LV', 'DAL'),
        ('2026:6:PHI@NE', 2026, 6, 'NE', 'PHI'),

        ('2026:7:LAR@NYG', 2026, 7, 'NYG', 'LAR'),
        ('2026:8:SEA@WSH', 2026, 8, 'WSH', 'SEA')`,
      args: [],
    })

    // Picks determine all outcomes (no actual results needed)
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        -- AFC East: BUF 2-1 (beat MIA, beat LAR, lost to NYJ); MIA 2-1 (lost to BUF, beat NYJ, beat NE)
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@MIA', 'BUF', 100),
        ('p-2', 'lg-1:u-vic', '2026:2:BUF@LAR', 'BUF', 100),
        ('p-3', 'lg-1:u-vic', '2026:3:LV@SEA', 'SEA', 100),
        ('p-4', 'lg-1:u-vic', '2026:4:BUF@NYJ', 'NYJ', 100),
        ('p-5', 'lg-1:u-vic', '2026:5:MIA@NYJ', 'MIA', 100),
        ('p-6', 'lg-1:u-vic', '2026:6:MIA@NE', 'MIA', 100),

        -- AFC West: DEN 2-1 (div 2-1), KC 2-1 (div 1-1)
        ('p-7', 'lg-1:u-vic', '2026:1:DEN@KC', 'DEN', 100),
        ('p-8', 'lg-1:u-vic', '2026:2:KC@DEN', 'KC', 100),
        ('p-9', 'lg-1:u-vic', '2026:3:DEN@LAC', 'DEN', 100),
        ('p-10', 'lg-1:u-vic', '2026:4:KC@NYG', 'KC', 100),

        -- NFC East: DAL 2-2 (H2H 1-1, div 1-1, common ARI 1-0), PHI 2-2 (H2H 1-1, div 1-1, common ARI 0-1)
        ('p-11', 'lg-1:u-vic', '2026:1:DAL@PHI', 'DAL', 100),
        ('p-12', 'lg-1:u-vic', '2026:2:PHI@DAL', 'PHI', 100),
        ('p-13', 'lg-1:u-vic', '2026:3:DAL@ARI', 'DAL', 100),
        ('p-14', 'lg-1:u-vic', '2026:4:PHI@ARI', 'ARI', 100),
        ('p-15', 'lg-1:u-vic', '2026:5:DAL@LV', 'LV', 100),
        ('p-16', 'lg-1:u-vic', '2026:6:PHI@NE', 'PHI', 100),

        -- NFC West: LAR 1-1 (lost to BUF, beat NYG -> conf 1-0), SEA 1-1 (beat MIA, lost to WSH -> conf 0-1)
        ('p-17', 'lg-1:u-vic', '2026:7:LAR@NYG', 'LAR', 100),
        ('p-18', 'lg-1:u-vic', '2026:8:SEA@WSH', 'WSH', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    // AFC East: BUF (2-1) > MIA (2-1) via head_to_head
    const afcEast = getDivision(result, 'afc-east')
    expect(
      afcEast.teams
        .slice(0, 2)
        .map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason, t.unresolvedTie]),
    ).toEqual([
      ['BUF', 1, 'head_to_head', false],
      ['MIA', 2, 'head_to_head', false],
    ])

    // AFC West: DEN (2-1, div 2-1) > KC (2-1, div 1-1) via division
    const afcWest = getDivision(result, 'afc-west')
    expect(
      afcWest.teams
        .slice(0, 2)
        .map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason, t.unresolvedTie]),
    ).toEqual([
      ['DEN', 1, 'division', false],
      ['KC', 2, 'division', false],
    ])

    // NFC East: WSH (1-0) is #1 outright; DAL (2-2) > PHI (2-2) via common_games (1 common opponent ARI)
    const nfcEast = getDivision(result, 'nfc-east')
    expect(
      nfcEast.teams
        .slice(0, 3)
        .map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason, t.unresolvedTie]),
    ).toEqual([
      ['WSH', 1, null, false],
      ['DAL', 2, 'common_games', false],
      ['PHI', 3, 'common_games', false],
    ])

    // NFC West: LAR (1-1, conf 1-0) > ARI (1-1, conf 1-1) > SEA (1-1, conf 0-1) via conference
    const nfcWest = getDivision(result, 'nfc-west')
    expect(
      nfcWest.teams
        .slice(0, 3)
        .map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason, t.unresolvedTie]),
    ).toEqual([
      ['LAR', 1, 'conference', false],
      ['ARI', 2, 'conference', false],
      ['SEA', 3, 'conference', false],
    ])
  })

  test('applies multi-team division mechanics: advances one club per step, restarts residual groups at Step 1, and preserves sticky order', async () => {
    // 3-team tie in AFC East: BUF, MIA, NE all finish 2-2; NYJ finishes 1-2.
    // H2H cycle among {BUF, MIA, NE}: BUF beat NE, NE beat MIA, MIA beat BUF (all 1-1 -> tied at Step 1).
    // Division records: BUF beat NYJ (div 2-1), NE beat NYJ (div 2-1), MIA lost to NYJ (div 1-2) and beat DAL (non-div) -> MIA eliminated at Step 2!
    // Residual {BUF, NE} restarts at Step 1 (H2H): BUF beat NE -> BUF wins #1 via head_to_head.
    // Remaining {MIA, NE} restarts at Step 1 (H2H) for #2: NE beat MIA -> NE wins #2 via head_to_head, MIA is #3.
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@NE', 2026, 1, 'NE', 'BUF'),
        ('2026:2:NE@MIA', 2026, 2, 'MIA', 'NE'),
        ('2026:3:MIA@BUF', 2026, 3, 'BUF', 'MIA'),
        ('2026:4:BUF@NYJ', 2026, 4, 'NYJ', 'BUF'),
        ('2026:5:NE@NYJ', 2026, 5, 'NYJ', 'NE'),
        ('2026:6:MIA@NYJ', 2026, 6, 'NYJ', 'MIA'),
        ('2026:7:BUF@KC', 2026, 7, 'KC', 'BUF'),
        ('2026:8:NE@DEN', 2026, 8, 'DEN', 'NE'),
        ('2026:9:MIA@DAL', 2026, 9, 'DAL', 'MIA')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@NE', 'BUF', 100),
        ('p-2', 'lg-1:u-vic', '2026:2:NE@MIA', 'NE', 100),
        ('p-3', 'lg-1:u-vic', '2026:3:MIA@BUF', 'MIA', 100),
        ('p-4', 'lg-1:u-vic', '2026:4:BUF@NYJ', 'BUF', 100),
        ('p-5', 'lg-1:u-vic', '2026:5:NE@NYJ', 'NE', 100),
        ('p-6', 'lg-1:u-vic', '2026:6:MIA@NYJ', 'NYJ', 100),
        ('p-7', 'lg-1:u-vic', '2026:7:BUF@KC', 'KC', 100),
        ('p-8', 'lg-1:u-vic', '2026:8:NE@DEN', 'DEN', 100),
        ('p-9', 'lg-1:u-vic', '2026:9:MIA@DAL', 'MIA', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    expect(
      afcEast.teams.map((t) => ({
        teamId: t.teamId,
        rank: t.divisionRank,
        reason: t.tiebreakerReason,
        unresolved: t.unresolvedTie,
      })),
    ).toEqual([
      { teamId: 'BUF', rank: 1, reason: 'head_to_head', unresolved: false },
      { teamId: 'NE', rank: 2, reason: 'head_to_head', unresolved: false },
      { teamId: 'MIA', rank: 3, reason: 'head_to_head', unresolved: false },
      { teamId: 'NYJ', rank: 4, reason: null, unresolved: false },
    ])
    expect(afcEast.stickyOrder).toEqual(['BUF', 'NE', 'MIA', 'NYJ'])
  })

  test('computes SOV and SOS from the target Player outcome graph and weighted scheduled opponents with empty-denominator 0.0 behavior', async () => {
    // AFC East: BUF and MIA both 1-1 (0 div, 0 common, 1-1 conf).
    // BUF beat KC (who is 2-1) and lost to DEN (1-1). -> SOV = 2/3.
    // MIA beat LAC (who is 1-2) and lost to LV (1-1). -> SOV = 1/3.
    // BUF wins #1 via sov.
    //
    // NFC East: DAL and PHI both 0-1 (0 wins -> SOV empty denominator = 0.0 for both!).
    // DAL lost to LAR (1-0) and has 2 unplayed scheduled games vs SF (2-0) -> SOS = (1 + 2 + 2) / (1 + 2 + 2) = 1.0.
    // PHI lost to SEA (1-0) and has 2 unplayed scheduled games vs ARI (0-2) -> SOS = (1 + 0 + 0) / (1 + 2 + 2) = 0.2.
    // DAL wins #1 via sos.
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@KC', 2026, 1, 'KC', 'BUF'),
        ('2026:2:BUF@DEN', 2026, 2, 'DEN', 'BUF'),
        ('2026:3:MIA@LAC', 2026, 3, 'LAC', 'MIA'),
        ('2026:4:MIA@LV', 2026, 4, 'LV', 'MIA'),
        ('2026:5:KC@LAC', 2026, 5, 'LAC', 'KC'),
        ('2026:6:KC@DEN', 2026, 6, 'DEN', 'KC'),
        ('2026:7:LAC@LV', 2026, 7, 'LV', 'LAC'),

        ('2026:1:DAL@LAR', 2026, 1, 'LAR', 'DAL'),
        ('2026:2:DAL@SF', 2026, 2, 'SF', 'DAL'),
        ('2026:3:SF@DAL', 2026, 3, 'DAL', 'SF'),
        ('2026:4:PHI@SEA', 2026, 4, 'SEA', 'PHI'),
        ('2026:5:PHI@ARI', 2026, 5, 'ARI', 'PHI'),
        ('2026:6:ARI@PHI', 2026, 6, 'PHI', 'ARI'),
        ('2026:7:SF@ARI', 2026, 7, 'ARI', 'SF'),
        ('2026:8:ARI@SF', 2026, 8, 'SF', 'ARI')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        -- AFC East SOV setup
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@KC', 'BUF', 100),
        ('p-2', 'lg-1:u-vic', '2026:2:BUF@DEN', 'DEN', 100),
        ('p-3', 'lg-1:u-vic', '2026:3:MIA@LAC', 'MIA', 100),
        ('p-4', 'lg-1:u-vic', '2026:4:MIA@LV', 'LV', 100),
        ('p-5', 'lg-1:u-vic', '2026:5:KC@LAC', 'KC', 100),
        ('p-6', 'lg-1:u-vic', '2026:6:KC@DEN', 'KC', 100),
        ('p-7', 'lg-1:u-vic', '2026:7:LAC@LV', 'LAC', 100),

        -- NFC East SOS setup (DAL@SF, SF@DAL, PHI@ARI, ARI@PHI left unpicked/omitted!)
        ('p-8', 'lg-1:u-vic', '2026:1:DAL@LAR', 'LAR', 100),
        ('p-9', 'lg-1:u-vic', '2026:4:PHI@SEA', 'SEA', 100),
        ('p-10', 'lg-1:u-vic', '2026:7:SF@ARI', 'SF', 100),
        ('p-11', 'lg-1:u-vic', '2026:8:ARI@SF', 'SF', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    const buf = afcEast.teams.find((t) => t.teamId === 'BUF')!
    const mia = afcEast.teams.find((t) => t.teamId === 'MIA')!
    expect(buf.divisionRank).toBe(1)
    expect(mia.divisionRank).toBe(2)
    expect(buf.tiebreakerReason).toBe('sov')
    expect(buf.unresolvedTie).toBe(false)
    expect(buf.sov).toBeCloseTo(2 / 3, 10)
    expect(mia.sov).toBeCloseTo(1 / 3, 10)

    const nfcEast = getDivision(result, 'nfc-east')
    const dal = nfcEast.teams.find((t) => t.teamId === 'DAL')!
    const phi = nfcEast.teams.find((t) => t.teamId === 'PHI')!
    expect(dal.sov).toBe(0)
    expect(phi.sov).toBe(0)
    expect(dal.sos).toBeCloseTo(1.0, 10)
    expect(phi.sos).toBeCloseTo(0.2, 10)
    expect(dal.tiebreakerReason).toBe('sos')
    expect(dal.unresolvedTie).toBe(false)
    expect(dal.divisionRank).toBeLessThan(phi.divisionRank)
  })

  test('applies post-SOS fallback chain: Season Pick Affinity, actual NFL point differential, then ascending Team abbreviation with unresolvedTie', async () => {
    // 1) AFC East: BUF and MIA both 1-1 (splitting 2 games vs KC and DEN respectively -> identical 1-1 conf, SOV=0.5, SOS=0.5).
    //    Vic picked MIA in both games (affinity 2/2 = 1.0) and picked against BUF in both games (affinity 0/2 = 0.0).
    //    MIA beats BUF via player_pick_faith with unresolvedTie = true!
    // 2) NFC East: DAL and PHI both 1-1 (splitting 2 games vs LAR and SEA respectively, no picks -> affinity 0.0 for both).
    //    PHI has net point diff +4; DAL has net point diff -4.
    //    PHI beats DAL via actual_point_diff with unresolvedTie = true!
    // 3) NFC West: ARI and SF both 0-0 (no picks, no results) -> alphabetical ARI < SF via unresolved_tie with unresolvedTie = true!
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@KC', 2026, 1, 'KC', 'BUF'),
        ('2026:2:KC@BUF', 2026, 2, 'BUF', 'KC'),
        ('2026:1:MIA@DEN', 2026, 1, 'DEN', 'MIA'),
        ('2026:2:DEN@MIA', 2026, 2, 'MIA', 'DEN'),
        ('2026:1:DAL@LAR', 2026, 1, 'LAR', 'DAL'),
        ('2026:2:LAR@DAL', 2026, 2, 'DAL', 'LAR'),
        ('2026:1:PHI@SEA', 2026, 1, 'SEA', 'PHI'),
        ('2026:2:SEA@PHI', 2026, 2, 'PHI', 'SEA')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@KC', 'BUF', 20, 24, 'final'),
        ('2026:2:KC@BUF', 'KC', 20, 24, 'final'),
        ('2026:1:MIA@DEN', 'MIA', 20, 24, 'final'),
        ('2026:2:DEN@MIA', 'DEN', 20, 24, 'final'),
        ('2026:1:DAL@LAR', 'DAL', 17, 20, 'final'),
        ('2026:2:LAR@DAL', 'LAR', 14, 21, 'final'),
        ('2026:1:PHI@SEA', 'PHI', 10, 21, 'final'),
        ('2026:2:SEA@PHI', 'SEA', 14, 21, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@KC', 'KC', 100),
        ('p-2', 'lg-1:u-vic', '2026:2:KC@BUF', 'KC', 100),
        ('p-3', 'lg-1:u-vic', '2026:1:MIA@DEN', 'MIA', 100),
        ('p-4', 'lg-1:u-vic', '2026:2:DEN@MIA', 'MIA', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    expect(
      afcEast.teams.slice(0, 2).map((t) => ({
        teamId: t.teamId,
        rank: t.divisionRank,
        reason: t.tiebreakerReason,
        unresolved: t.unresolvedTie,
        affinity: t.pickAffinity,
      })),
    ).toEqual([
      {
        teamId: 'MIA',
        rank: 1,
        reason: 'player_pick_faith',
        unresolved: true,
        affinity: { pickedToWin: 2, gamesPickedInvolving: 2, ratio: 1 },
      },
      {
        teamId: 'BUF',
        rank: 2,
        reason: 'player_pick_faith',
        unresolved: true,
        affinity: { pickedToWin: 0, gamesPickedInvolving: 2, ratio: 0 },
      },
    ])

    const nfcEast = getDivision(result, 'nfc-east')
    expect(
      nfcEast.teams.slice(0, 2).map((t) => ({
        teamId: t.teamId,
        rank: t.divisionRank,
        reason: t.tiebreakerReason,
        unresolved: t.unresolvedTie,
        pointDiff: t.actualPointDiff,
      })),
    ).toEqual([
      { teamId: 'PHI', rank: 1, reason: 'actual_point_diff', unresolved: true, pointDiff: 4 },
      { teamId: 'DAL', rank: 2, reason: 'actual_point_diff', unresolved: true, pointDiff: -4 },
    ])

    const nfcWest = getDivision(result, 'nfc-west')
    expect(
      nfcWest.teams.slice(2, 4).map((t) => ({
        teamId: t.teamId,
        rank: t.divisionRank,
        reason: t.tiebreakerReason,
        unresolved: t.unresolvedTie,
      })),
    ).toEqual([
      { teamId: 'ARI', rank: 3, reason: 'unresolved_tie', unresolved: true },
      { teamId: 'SF', rank: 4, reason: 'unresolved_tie', unresolved: true },
    ])
  })

  test('supports Player switching with complete Current Pick visibility and reflects future Pick edits live without persisted snapshots', async () => {
    const futureKickoff = Math.floor(Date.parse('2026-12-20T18:00:00.000Z') / 1000)
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id) VALUES
        ('2026:12:BUF@MIA', 2026, 12, ?, 'MIA', 'BUF')`,
      args: [futureKickoff],
    })

    // Vic picks BUF; Jesse picks MIA (both unlocked future picks)
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-vic-12', 'lg-1:u-vic', '2026:12:BUF@MIA', 'BUF', 1000),
        ('p-jesse-12', 'lg-1:u-jesse', '2026:12:BUF@MIA', 'MIA', 1000)`,
      args: [],
    })

    // Vic views own Projected Standings -> BUF is #1
    const vicOwn = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(vicOwn.status).toBe('ready')
    if (vicOwn.status !== 'ready') return
    expect(vicOwn.targetPlayer?.id).toBe('lg-1:u-vic')
    expect(getDivision(vicOwn, 'afc-east').teams[0]?.teamId).toBe('BUF')

    // Vic switches to Jesse -> sees Jesse's unlocked future Pick (MIA is #1)
    const vicViewingJesse = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: 'lg-1:u-jesse',
    })
    expect(vicViewingJesse.status).toBe('ready')
    if (vicViewingJesse.status !== 'ready') return
    expect(vicViewingJesse.targetPlayer?.id).toBe('lg-1:u-jesse')
    expect(getDivision(vicViewingJesse, 'afc-east').teams[0]?.teamId).toBe('MIA')

    // Jesse edits future Week 12 Pick from MIA -> BUF via saveWeeklyPicks
    const saveResult = await saveWeeklyPicks(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
      week: 12,
      now: new Date('2026-12-10T12:00:00.000Z'),
      picks: [
        {
          gameId: '2026:12:BUF@MIA',
          teamId: 'BUF',
          expectedCurrentPickId: 'p-jesse-12',
        },
      ],
    })
    expect(saveResult.status).toBe('saved')

    // Both Vic (viewing Jesse) and Jesse immediately see BUF #1 live
    const vicAfterEdit = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: 'lg-1:u-jesse',
    })
    const jesseAfterEdit = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: JESSE_COOKIE,
    })
    expect(vicAfterEdit.status).toBe('ready')
    expect(jesseAfterEdit.status).toBe('ready')
    if (vicAfterEdit.status !== 'ready' || jesseAfterEdit.status !== 'ready') return

    expect(getDivision(vicAfterEdit, 'afc-east').teams[0]?.teamId).toBe('BUF')
    expect(getDivision(jesseAfterEdit, 'afc-east').teams[0]?.teamId).toBe('BUF')
  })

  test('compares common Games by W-L-T percentage with unequal game counts and weights repeat wins in SOV while excluding ties from SOV', async () => {
    // AFC East: BUF and MIA both 2-1-1 (pct 0.625), split H2H 0-0-1 (tied in Week 1), no other div games.
    // Common opponent KC: BUF beat KC twice (2-0 = 1.000) and lost to DAL (0-1); MIA beat KC once and lost to KC once (1-1 = 0.500) and beat PHI (1-0).
    // Even if MIA had 2 wins vs a common opp in 3 games (2-1 = 0.667) vs BUF's 1-0 (1.000), percentage decides!
    // Let's test BUF 1-0 (1.000) vs common opp KC, MIA 2-1 (0.667) vs common opps {KC, DEN} where BUF also beat DEN?
    // Simpler: common opp KC only: BUF is 1-0 vs KC (1.000) and 1-1 vs {DAL, PHI}; MIA is 1-1 vs KC (0.500) and 1-0 vs LAR -> unequal games vs KC (1 vs 2)!
    // Wait: both are 2-1-1 overall, 0-0-1 H2H, 0-0-1 div:
    //   BUF: tied MIA (W1), beat KC (W2), beat DAL (W3), lost to PHI (W4) -> 2-1-1, common {KC}: 1-0 (1.000)
    //   MIA: tied BUF (W1), beat KC (W2), lost to KC (W3), beat LAR (W4) -> 2-1-1, common {KC}: 1-1 (0.500)
    // Also verify SOV weighting on AFC West: DEN beat LV twice (LV is 0-3) and tied LAC (LAC is 1-0-1) -> SOV uses LV twice (0-6 = 0.0) and excludes tied LAC!
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:BUF@KC', 2026, 2, 'KC', 'BUF'),
        ('2026:3:BUF@DAL', 2026, 3, 'DAL', 'BUF'),
        ('2026:4:BUF@PHI', 2026, 4, 'PHI', 'BUF'),
        ('2026:5:MIA@KC', 2026, 5, 'KC', 'MIA'),
        ('2026:6:KC@MIA', 2026, 6, 'MIA', 'KC'),
        ('2026:7:MIA@LAR', 2026, 7, 'LAR', 'MIA'),

        ('2026:1:DEN@LV', 2026, 1, 'LV', 'DEN'),
        ('2026:2:LV@DEN', 2026, 2, 'DEN', 'LV'),
        ('2026:3:DEN@LAC', 2026, 3, 'LAC', 'DEN'),
        ('2026:4:LV@LAC', 2026, 4, 'LAC', 'LV')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@MIA', NULL, 20, 20, 'tie'),
        ('2026:3:DEN@LAC', NULL, 17, 17, 'tie')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-1', 'lg-1:u-vic', '2026:2:BUF@KC', 'BUF', 100),
        ('p-2', 'lg-1:u-vic', '2026:3:BUF@DAL', 'BUF', 100),
        ('p-3', 'lg-1:u-vic', '2026:4:BUF@PHI', 'PHI', 100),
        ('p-4', 'lg-1:u-vic', '2026:5:MIA@KC', 'MIA', 100),
        ('p-5', 'lg-1:u-vic', '2026:6:KC@MIA', 'KC', 100),
        ('p-6', 'lg-1:u-vic', '2026:7:MIA@LAR', 'MIA', 100),

        ('p-7', 'lg-1:u-vic', '2026:1:DEN@LV', 'DEN', 100),
        ('p-8', 'lg-1:u-vic', '2026:2:LV@DEN', 'DEN', 100),
        ('p-9', 'lg-1:u-vic', '2026:4:LV@LAC', 'LAC', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    expect(
      afcEast.teams.slice(0, 2).map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason]),
    ).toEqual([
      ['BUF', 1, 'common_games'],
      ['MIA', 2, 'common_games'],
    ])

    // DEN beat LV (0-3) twice and tied LAC (1-0-1) -> SOV excludes tied LAC, so SOV = 0.0
    const afcWest = getDivision(result, 'afc-west')
    const den = afcWest.teams.find((t) => t.teamId === 'DEN')!
    expect(den.record).toEqual({ wins: 2, losses: 0, ties: 1, gamesPlayed: 3, winPct: 2.5 / 3 })
    expect(den.sov).toBe(0)
  })

  test('restarts at 3-club Step 1 when a 4-team division tie eliminates one club', async () => {
    // 4-team tie at 2-2 in AFC East:
    // H2H cycle among all 4: BUF > MIA > NE > NYJ > BUF (all 1-1 in H2H and Division).
    // Common opponent KC: BUF, MIA, NE beat KC (1-0); NYJ lost to KC (0-1) -> NYJ eliminated at common_games!
    // Residual {BUF, MIA, NE} restarts at 3-club Step 1 (H2H among {BUF, MIA, NE}):
    //   BUF 1-0 (1.000), MIA 1-1 (0.500), NE 0-1 (0.000) -> BUF wins #1 via head_to_head!
    // Remaining {MIA, NE, NYJ} restarts at 3-club Step 1:
    //   MIA 1-0 (1.000), NE 1-1 (0.500), NYJ 0-1 (0.000) -> MIA wins #2 via head_to_head!
    // Remaining {NE, NYJ} restarts at 2-club Step 1: NE beat NYJ -> NE #3, NYJ #4!
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:MIA@NE', 2026, 2, 'NE', 'MIA'),
        ('2026:3:NE@NYJ', 2026, 3, 'NYJ', 'NE'),
        ('2026:4:NYJ@BUF', 2026, 4, 'BUF', 'NYJ'),
        ('2026:5:BUF@KC', 2026, 5, 'KC', 'BUF'),
        ('2026:6:MIA@KC', 2026, 6, 'KC', 'MIA'),
        ('2026:7:NE@KC', 2026, 7, 'KC', 'NE'),
        ('2026:8:NYJ@KC', 2026, 8, 'KC', 'NYJ'),
        ('2026:9:BUF@DEN', 2026, 9, 'DEN', 'BUF'),
        ('2026:10:MIA@LAC', 2026, 10, 'LAC', 'MIA'),
        ('2026:11:NE@LV', 2026, 11, 'LV', 'NE'),
        ('2026:12:NYJ@DAL', 2026, 12, 'DAL', 'NYJ')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-1', 'lg-1:u-vic', '2026:1:BUF@MIA', 'BUF', 100),
        ('p-2', 'lg-1:u-vic', '2026:2:MIA@NE', 'MIA', 100),
        ('p-3', 'lg-1:u-vic', '2026:3:NE@NYJ', 'NE', 100),
        ('p-4', 'lg-1:u-vic', '2026:4:NYJ@BUF', 'NYJ', 100),
        ('p-5', 'lg-1:u-vic', '2026:5:BUF@KC', 'BUF', 100),
        ('p-6', 'lg-1:u-vic', '2026:6:MIA@KC', 'MIA', 100),
        ('p-7', 'lg-1:u-vic', '2026:7:NE@KC', 'NE', 100),
        ('p-8', 'lg-1:u-vic', '2026:8:NYJ@KC', 'KC', 100),
        ('p-9', 'lg-1:u-vic', '2026:9:BUF@DEN', 'DEN', 100),
        ('p-10', 'lg-1:u-vic', '2026:10:MIA@LAC', 'LAC', 100),
        ('p-11', 'lg-1:u-vic', '2026:11:NE@LV', 'LV', 100),
        ('p-12', 'lg-1:u-vic', '2026:12:NYJ@DAL', 'NYJ', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    expect(afcEast.teams.map((t) => [t.teamId, t.divisionRank, t.tiebreakerReason])).toEqual([
      ['BUF', 1, 'head_to_head'],
      ['MIA', 2, 'head_to_head'],
      ['NE', 3, 'head_to_head'],
      ['NYJ', 4, 'head_to_head'],
    ])
    expect(afcEast.stickyOrder).toEqual(['BUF', 'MIA', 'NE', 'NYJ'])
  })

  test('continues through post-SOS fallbacks without restarting official steps when affinity eliminates one club of a 3-way tie', async () => {
    // 3-way H2H cycle in AFC East: BUF beat MIA (+3), MIA beat NE (+10), NE beat BUF (+3).
    // All 3 are 1-1 overall, 1-1 H2H, 1-1 div, no common opponents, 1-1 conf, SOV=0.5, SOS=0.5.
    // Picks: Vic picked BUF in BUF@MIA, MIA in MIA@NE, and BUF in NE@BUF ->
    //   BUF affinity = 2/2 (1.0), MIA affinity = 1/2 (0.5), NE affinity = 0/2 (0.0)?
    // Wait: we want 2 teams TIED on affinity eliminating the 3rd!
    //   Vic picked BUF in BUF@MIA (BUF 1/1, MIA 0/1), picked MIA in MIA@NE (MIA 1/2, NE 0/1), and left NE@BUF unpicked ->
    //   Wait: NE@BUF has an actual result, so leaving it unpicked gives:
    //   BUF: picked 1/1 = 1.0; MIA: picked 1/2 = 0.5; NE: picked 0/1 = 0.0 -> all distinct.
    //   Instead, pick MIA in BUF@MIA, NE in MIA@NE, BUF in NE@BUF? All 1/2 = 0.5.
    //   To get BUF=1/2 (0.5), MIA=1/2 (0.5), NE=0/2 (0.0):
    //   - BUF@MIA: pick BUF (BUF 1/1, MIA 0/1)
    //   - MIA@NE:  pick MIA (MIA 1/2, NE 0/1)
    //   - NE@BUF:  pick BUF? Then BUF is 2/2. We want NE to lose BOTH picks it's in (0/2), while BUF & MIA are 1/2!
    //   - Impossible with only 3 games (sum of picked wins = 3, and 1 + 1 + 0 = 2 != 3) UNLESS 1 game is unpicked!
    //   - Leave BUF@MIA unpicked!
    //     - MIA@NE: pick MIA (MIA 1/1 = 1.0, NE 0/1 = 0.0)
    //     - NE@BUF: pick BUF (BUF 1/1 = 1.0, NE 0/2 = 0.0)
    //   - Now BUF affinity = 1.0, MIA affinity = 1.0, NE affinity = 0.0!
    //   - Affinity eliminates NE, leaving {BUF, MIA} tied on affinity!
    //   - Must advance to actual_point_diff (NOT restart at head_to_head where BUF beat MIA)!
    //   - Actual point diffs: MIA beat NE by 10 and lost to BUF by 3 -> MIA = +7; BUF beat MIA by 3 and lost to NE by 3 -> BUF = 0!
    //   - So MIA (+7) MUST win #1 via actual_point_diff with unresolvedTie = true (even though BUF beat MIA head-to-head)!
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:MIA@NE', 2026, 2, 'NE', 'MIA'),
        ('2026:3:NE@BUF', 2026, 3, 'BUF', 'NE')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@MIA', 'BUF', 17, 20, 'final'),
        ('2026:2:MIA@NE', 'MIA', 10, 20, 'final'),
        ('2026:3:NE@BUF', 'NE', 17, 20, 'final')`,
      args: [],
    })

    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-1', 'lg-1:u-vic', '2026:2:MIA@NE', 'MIA', 100),
        ('p-2', 'lg-1:u-vic', '2026:3:NE@BUF', 'BUF', 100)`,
      args: [],
    })

    const result = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const afcEast = getDivision(result, 'afc-east')
    expect(afcEast.teams[0]).toMatchObject({
      teamId: 'MIA',
      divisionRank: 1,
      actualPointDiff: 7,
      tiebreakerReason: 'actual_point_diff',
      unresolvedTie: true,
    })
  })

  test('supports actual results-only standings mode without any Player Picks', async () => {
    await client.execute({
      sql: `INSERT INTO ref_game (id, season, week, home_team_id, away_team_id) VALUES
        ('2026:1:BUF@MIA', 2026, 1, 'MIA', 'BUF'),
        ('2026:2:MIA@NE', 2026, 2, 'NE', 'MIA')`,
      args: [],
    })

    // Game 1 is final (BUF wins). Game 2 is unplayed, but Vic picked MIA to win it.
    await client.execute({
      sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
        ('2026:1:BUF@MIA', 'BUF', 17, 24, 'final')`,
      args: [],
    })
    await client.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
        ('p-vic-2', 'lg-1:u-vic', '2026:2:MIA@NE', 'MIA', 100)`,
      args: [],
    })

    const actual = await loadProjectedStandings(client, {
      leagueId: 'lg-1',
      authCookie: VIC_COOKIE,
      playerId: ACTUAL_STANDINGS_VIEW,
    })
    expect(actual.status).toBe('ready')
    if (actual.status !== 'ready') return

    expect(actual.mode).toBe('actual')
    expect(actual.targetPlayer).toBeNull()
    expect(actual.coverage).toEqual({
      totalGames: 2,
      resultedGames: 1,
      pickedRemainingGames: 0,
      omittedGames: 1,
    })

    const afcEast = getDivision(actual, 'afc-east')
    expect(
      afcEast.teams.map((t) => ({
        teamId: t.teamId,
        w: t.record.wins,
        l: t.record.losses,
        g: t.record.gamesPlayed,
      })),
    ).toEqual([
      { teamId: 'BUF', w: 1, l: 0, g: 1 },
      { teamId: 'MIA', w: 0, l: 1, g: 1 },
      { teamId: 'NE', w: 0, l: 0, g: 0 },
      { teamId: 'NYJ', w: 0, l: 0, g: 0 },
    ])
  })
})
