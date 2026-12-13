import type { Client } from '@libsql/client'

import { sha256Hex } from '../../src/lib/invite-token'

export type LifecycleSceneKey = 'mid-season' | 'field-set' | 'completed-postseason'

export const LIFECYCLE_COOKIES = {
  vic: 'lifecycle-vic-cookie',
  jesse: 'lifecycle-jesse-cookie',
  hector: 'lifecycle-hector-cookie',
  kane: 'lifecycle-kane-cookie',
  ale: 'lifecycle-ale-cookie',
} as const

export const LIFECYCLE_PLAYERS = {
  vic: 'lg-life:u-vic',
  jesse: 'lg-life:u-jesse',
  hector: 'lg-life:u-hector',
  kane: 'lg-life:u-kane',
  ale: 'lg-life:u-ale',
} as const

export const BRACKET_LOCK_EPOCH = Math.floor(Date.parse('2027-01-09T21:30:00Z') / 1000)

export const SCENE_CLOCKS: Record<LifecycleSceneKey, Date> = {
  'mid-season': new Date('2026-12-14T18:00:00Z'),
  'field-set': new Date('2027-01-06T18:00:00Z'),
  'completed-postseason': new Date('2027-02-15T18:00:00Z'),
}

const POSTSEASON_SLOTS = [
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
] as const

type RevisionSeed = {
  team: string
  createdAt: number
  invalidatedAt?: number
  invalidatedReason?:
    | 'player_changed_pick'
    | 'projected_matchup_changed'
    | 'administrator_changed_pick'
}

const DEC_8 = Math.floor(Date.parse('2026-12-08T18:00:00Z') / 1000)
const DEC_9 = Math.floor(Date.parse('2026-12-09T18:00:00Z') / 1000)
const DEC_10 = Math.floor(Date.parse('2026-12-10T18:00:00Z') / 1000)
const DEC_11 = Math.floor(Date.parse('2026-12-11T18:00:00Z') / 1000)
const DEC_12 = Math.floor(Date.parse('2026-12-12T18:00:00Z') / 1000)
const DEC_13 = Math.floor(Date.parse('2026-12-13T18:00:00Z') / 1000)
const DEC_14 = Math.floor(Date.parse('2026-12-14T12:00:00Z') / 1000)
const JAN_3 = Math.floor(Date.parse('2027-01-03T23:00:00Z') / 1000)
const JAN_4 = Math.floor(Date.parse('2027-01-04T18:00:00Z') / 1000)
const JAN_5 = Math.floor(Date.parse('2027-01-05T18:00:00Z') / 1000)

const VIC_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [{ team: 'BUF', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:3-6': [{ team: 'BAL', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:4-5': [{ team: 'HOU', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:2-7': [{ team: 'PHI', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:3-6': [{ team: 'TB', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:AFC:DIV:1': [{ team: 'KC', createdAt: DEC_9 }],
  '2026:POST:AFC:DIV:2': [{ team: 'BUF', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:1': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:AFC:CONF': [
    {
      team: 'KC',
      createdAt: DEC_9,
      invalidatedAt: DEC_12,
      invalidatedReason: 'player_changed_pick',
    },
    { team: 'BUF', createdAt: DEC_12 },
  ],
  '2026:POST:NFC:CONF': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:SB': [{ team: 'DET', createdAt: DEC_10 }],
}

const HECTOR_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [{ team: 'BUF', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:3-6': [{ team: 'BAL', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:4-5': [{ team: 'LAC', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:2-7': [{ team: 'SEA', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:3-6': [{ team: 'TB', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:AFC:DIV:1': [
    {
      team: 'DEN',
      createdAt: DEC_9,
      invalidatedAt: DEC_13,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'KC', createdAt: DEC_14 },
  ],
  '2026:POST:AFC:DIV:2': [{ team: 'BUF', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:1': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'TB', createdAt: DEC_9 }],
  '2026:POST:AFC:CONF': [{ team: 'KC', createdAt: DEC_9 }],
  '2026:POST:SB': [{ team: 'KC', createdAt: DEC_10 }],
}

const KANE_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [{ team: 'BUF', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:3-6': [{ team: 'BAL', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:4-5': [{ team: 'LAC', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:2-7': [{ team: 'PHI', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:3-6': [{ team: 'WSH', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:SB': [{ team: 'DET', createdAt: DEC_10 }],
}

const ALE_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [{ team: 'MIA', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:4-5': [{ team: 'LAC', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:2-7': [{ team: 'PHI', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:3-6': [
    {
      team: 'SEA',
      createdAt: DEC_8,
      invalidatedAt: DEC_11,
      invalidatedReason: 'administrator_changed_pick',
    },
    { team: 'TB', createdAt: DEC_11 },
  ],
  '2026:POST:NFC:WC:4-5': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:AFC:DIV:1': [{ team: 'KC', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:1': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:NFC:CONF': [{ team: 'PHI', createdAt: DEC_9 }],
}

const JESSE_MID_SEASON_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [{ team: 'KC', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:3-6': [{ team: 'BUF', createdAt: DEC_8 }],
  '2026:POST:AFC:WC:4-5': [
    {
      team: 'LAC',
      createdAt: DEC_8,
      invalidatedAt: DEC_10,
      invalidatedReason: 'player_changed_pick',
    },
    { team: 'DEN', createdAt: DEC_10 },
  ],
  '2026:POST:NFC:WC:2-7': [{ team: 'DET', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:3-6': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [{ team: 'SEA', createdAt: DEC_8 }],
  '2026:POST:AFC:DIV:1': [{ team: 'BAL', createdAt: DEC_9 }],
  '2026:POST:AFC:DIV:2': [{ team: 'KC', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:1': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:AFC:CONF': [{ team: 'KC', createdAt: DEC_9 }],
  '2026:POST:NFC:CONF': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:SB': [{ team: 'PHI', createdAt: DEC_10 }],
}

const JESSE_FIELD_SET_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [
    {
      team: 'KC',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BUF', createdAt: JAN_4 },
  ],
  '2026:POST:AFC:WC:3-6': [
    {
      team: 'BUF',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:AFC:WC:4-5': [
    {
      team: 'DEN',
      createdAt: DEC_10,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:NFC:WC:2-7': [
    {
      team: 'DET',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:NFC:WC:3-6': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [
    {
      team: 'SEA',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'GB', createdAt: JAN_4 },
  ],
  '2026:POST:AFC:DIV:1': [
    {
      team: 'BAL',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:AFC:DIV:2': [
    {
      team: 'KC',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:NFC:DIV:1': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:AFC:CONF': [
    {
      team: 'KC',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:NFC:CONF': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:SB': [
    {
      team: 'PHI',
      createdAt: DEC_10,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
}

const JESSE_DONE_PICKS: Record<string, Array<RevisionSeed>> = {
  '2026:POST:AFC:WC:2-7': [
    {
      team: 'KC',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BUF', createdAt: JAN_4 },
  ],
  '2026:POST:AFC:WC:3-6': [
    {
      team: 'BUF',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BAL', createdAt: JAN_5 },
  ],
  '2026:POST:AFC:WC:4-5': [
    {
      team: 'DEN',
      createdAt: DEC_10,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'HOU', createdAt: JAN_5 },
  ],
  // Never re-picked: closes Absent at Bracket Lock
  '2026:POST:NFC:WC:2-7': [
    {
      team: 'DET',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
  ],
  '2026:POST:NFC:WC:3-6': [{ team: 'GB', createdAt: DEC_8 }],
  '2026:POST:NFC:WC:4-5': [
    {
      team: 'SEA',
      createdAt: DEC_8,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'GB', createdAt: JAN_4 },
  ],
  '2026:POST:AFC:DIV:1': [
    {
      team: 'BAL',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'KC', createdAt: JAN_5 },
  ],
  '2026:POST:AFC:DIV:2': [
    {
      team: 'KC',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BAL', createdAt: JAN_5 },
  ],
  '2026:POST:NFC:DIV:1': [{ team: 'PHI', createdAt: DEC_9 }],
  '2026:POST:NFC:DIV:2': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:AFC:CONF': [
    {
      team: 'KC',
      createdAt: DEC_9,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BAL', createdAt: JAN_5 },
  ],
  '2026:POST:NFC:CONF': [{ team: 'DET', createdAt: DEC_9 }],
  '2026:POST:SB': [
    {
      team: 'PHI',
      createdAt: DEC_10,
      invalidatedAt: JAN_3,
      invalidatedReason: 'projected_matchup_changed',
    },
    { team: 'BAL', createdAt: JAN_5 },
  ],
}

async function insertPickMap(
  db: Client,
  playerId: string,
  picks: Record<string, Array<RevisionSeed>>,
  prefix: string,
) {
  let seq = 0
  for (const [gameId, revisions] of Object.entries(picks)) {
    for (const rev of revisions) {
      seq++
      await db.execute({
        sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at, invalidated_at, invalidated_reason)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `${prefix}-${seq}`,
          playerId,
          gameId,
          rev.team,
          rev.createdAt,
          rev.invalidatedAt ?? null,
          rev.invalidatedReason ?? null,
        ],
      })
    }
  }
}

/**
 * Seeds one of the three authored Bracket lifecycle scenes (mid-season,
 * field-set, completed-postseason) into an isolated SQLite database so tests
 * can exercise the full Bracket read/write lifecycle through public handlers.
 */
export async function seedBracketLifecycleScene(
  db: Client,
  scene: LifecycleSceneKey,
  options?: { omitDerivedActualLaterRoundTeams?: boolean },
) {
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

  const [vicHash, jesseHash, hectorHash, kaneHash, aleHash] = await Promise.all([
    sha256Hex(LIFECYCLE_COOKIES.vic),
    sha256Hex(LIFECYCLE_COOKIES.jesse),
    sha256Hex(LIFECYCLE_COOKIES.hector),
    sha256Hex(LIFECYCLE_COOKIES.kane),
    sha256Hex(LIFECYCLE_COOKIES.ale),
  ])

  await db.execute({
    sql: `INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-vic', 'Vic', 0),
      ('u-jesse', 'Jesse', 0),
      ('u-hector', 'Hector', 0),
      ('u-kane', 'Kane', 0),
      ('u-ale', 'Ale', 0)`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES
      ('sess-vic', 'u-vic', ?),
      ('sess-jesse', 'u-jesse', ?),
      ('sess-hector', 'u-hector', ?),
      ('sess-kane', 'u-kane', ?),
      ('sess-ale', 'u-ale', ?)`,
    args: [vicHash, jesseHash, hectorHash, kaneHash, aleHash],
  })

  await db.execute({
    sql: `INSERT INTO league (id, name, created_by, current_season, current_week, bracket_locks_at) VALUES
      ('lg-life', 'Manning men', 'u-vic', 2026, ?, ?)`,
    args: [scene === 'mid-season' ? 15 : 18, BRACKET_LOCK_EPOCH],
  })

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, joined_at) VALUES
      ('lg-life:u-vic', 'lg-life', 'u-vic', 1000),
      ('lg-life:u-jesse', 'lg-life', 'u-jesse', 1001),
      ('lg-life:u-hector', 'lg-life', 'u-hector', 1002),
      ('lg-life:u-kane', 'lg-life', 'u-kane', 1003),
      ('lg-life:u-ale', 'lg-life', 'u-ale', 1004)`,
    args: [],
  })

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

  // 16 teams across 8 divisions: the 14 playoff teams from the authored scenes + 2 non-playoff teams
  await db.execute({
    sql: `INSERT INTO ref_team (id, short_name, name) VALUES
      ('KC', 'Chiefs', 'Kansas City Chiefs'),
      ('BUF', 'Bills', 'Buffalo Bills'),
      ('BAL', 'Ravens', 'Baltimore Ravens'),
      ('HOU', 'Texans', 'Houston Texans'),
      ('LAC', 'Chargers', 'Los Angeles Chargers'),
      ('DEN', 'Broncos', 'Denver Broncos'),
      ('MIA', 'Dolphins', 'Miami Dolphins'),
      ('NYJ', 'Jets', 'New York Jets'),
      ('DET', 'Lions', 'Detroit Lions'),
      ('PHI', 'Eagles', 'Philadelphia Eagles'),
      ('TB', 'Buccaneers', 'Tampa Bay Buccaneers'),
      ('ATL', 'Falcons', 'Atlanta Falcons'),
      ('GB', 'Packers', 'Green Bay Packers'),
      ('WSH', 'Commanders', 'Washington Commanders'),
      ('SEA', 'Seahawks', 'Seattle Seahawks'),
      ('ARI', 'Cardinals', 'Arizona Cardinals')`,
    args: [],
  })

  await db.execute({
    sql: `INSERT INTO ref_division_team (id, division_id, team_id) VALUES
      ('dt-1', 'afc-west', 'KC'),
      ('dt-2', 'afc-west', 'LAC'),
      ('dt-3', 'afc-west', 'DEN'),
      ('dt-4', 'afc-east', 'BUF'),
      ('dt-5', 'afc-east', 'MIA'),
      ('dt-6', 'afc-north', 'BAL'),
      ('dt-7', 'afc-north', 'NYJ'),
      ('dt-8', 'afc-south', 'HOU'),
      ('dt-9', 'nfc-north', 'DET'),
      ('dt-10', 'nfc-north', 'GB'),
      ('dt-11', 'nfc-east', 'PHI'),
      ('dt-12', 'nfc-east', 'WSH'),
      ('dt-13', 'nfc-south', 'TB'),
      ('dt-14', 'nfc-south', 'ATL'),
      ('dt-15', 'nfc-west', 'SEA'),
      ('dt-16', 'nfc-west', 'ARI')`,
    args: [],
  })

  // Regular-season baseline games establishing chalk seeding:
  // AFC: #1 KC, #2 BUF, #3 BAL, #4 HOU, #5 LAC, #6 DEN, #7 MIA
  // NFC: #1 DET, #2 PHI, #3 TB, #4 SEA (or ATL div), #5 GB, #6 WSH, #7 SEA
  // Plus a Week 15 game (BAL@KC) and (PHI@DET) where Jesse picks BAL & PHI to diverge his #1 seeds!
  const regGames: Array<[string, number, string, string, string | null]> = [
    // AFC baseline results
    ['2026:1:NYJ@KC', 1, 'NYJ', 'KC', 'KC'],
    ['2026:2:DEN@KC', 2, 'DEN', 'KC', 'KC'],
    ['2026:3:LAC@KC', 3, 'LAC', 'KC', 'KC'],
    ['2026:4:MIA@KC', 4, 'MIA', 'KC', 'KC'],
    ['2026:1:MIA@BUF', 1, 'MIA', 'BUF', 'BUF'],
    ['2026:2:NYJ@BUF', 2, 'NYJ', 'BUF', 'BUF'],
    ['2026:3:DEN@BUF', 3, 'DEN', 'BUF', 'BUF'],
    ['2026:1:NYJ@BAL', 1, 'NYJ', 'BAL', 'BAL'],
    ['2026:2:MIA@BAL', 2, 'MIA', 'BAL', 'BAL'],
    ['2026:1:NYJ@HOU', 1, 'NYJ', 'HOU', 'HOU'],
    ['2026:1:DEN@LAC', 1, 'DEN', 'LAC', 'LAC'],
    ['2026:2:MIA@LAC', 2, 'MIA', 'LAC', 'LAC'],
    ['2026:1:MIA@DEN', 1, 'MIA', 'DEN', 'DEN'],
    // NFC baseline results
    ['2026:1:ARI@DET', 1, 'ARI', 'DET', 'DET'],
    ['2026:2:GB@DET', 2, 'GB', 'DET', 'DET'],
    ['2026:3:WSH@DET', 3, 'WSH', 'DET', 'DET'],
    ['2026:4:SEA@DET', 4, 'SEA', 'DET', 'DET'],
    ['2026:1:WSH@PHI', 1, 'WSH', 'PHI', 'PHI'],
    ['2026:2:ARI@PHI', 2, 'ARI', 'PHI', 'PHI'],
    ['2026:3:SEA@PHI', 3, 'SEA', 'PHI', 'PHI'],
    ['2026:1:ATL@TB', 1, 'ATL', 'TB', 'TB'],
    ['2026:2:ARI@TB', 2, 'ARI', 'TB', 'TB'],
    ['2026:1:ARI@SEA', 1, 'ARI', 'SEA', 'SEA'],
    ['2026:1:WSH@GB', 1, 'WSH', 'GB', 'GB'],
    ['2026:2:ARI@GB', 2, 'ARI', 'GB', 'GB'],
    ['2026:1:ARI@WSH', 1, 'ARI', 'WSH', 'WSH'],
    // Week 15 swing games (unplayed in mid-season; final in field-set & completed-postseason)
    ['2026:15:BAL@KC', 15, 'BAL', 'KC', scene === 'mid-season' ? null : 'KC'],
    ['2026:15:PHI@DET', 15, 'PHI', 'DET', scene === 'mid-season' ? null : 'DET'],
    ['2026:16:BAL@BUF', 16, 'BAL', 'BUF', scene === 'mid-season' ? null : 'BUF'],
  ]

  for (const [id, week, away, home, winner] of regGames) {
    const kickoff = Math.floor(Date.parse('2026-09-13T17:00:00Z') / 1000) + (week - 1) * 604800
    await db.execute({
      sql: `INSERT INTO ref_game (id, season, week, kickoff_at, away_team_id, home_team_id)
            VALUES (?, 2026, ?, ?, ?, ?)`,
      args: [id, week, kickoff, away, home],
    })
    if (winner !== null) {
      await db.execute({
        sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status)
              VALUES (?, ?, ?, ?, 'final')`,
        args: [id, winner, winner === home ? 24 : 17, winner === away ? 24 : 17],
      })
    }
  }

  // Jesse's Week 15-16 regular-season picks flip BAL over KC & BUF and PHI over DET in mid-season
  await db.execute({
    sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
      ('pk-jesse-w15-afc', 'lg-life:u-jesse', '2026:15:BAL@KC', 'BAL', ?),
      ('pk-jesse-w16-afc', 'lg-life:u-jesse', '2026:16:BAL@BUF', 'BAL', ?),
      ('pk-jesse-w15-nfc', 'lg-life:u-jesse', '2026:15:PHI@DET', 'PHI', ?),
      ('pk-vic-w15-afc', 'lg-life:u-vic', '2026:15:BAL@KC', 'KC', ?),
      ('pk-vic-w16-afc', 'lg-life:u-vic', '2026:16:BAL@BUF', 'BUF', ?),
      ('pk-vic-w15-nfc', 'lg-life:u-vic', '2026:15:PHI@DET', 'DET', ?)`,
    args: [DEC_8, DEC_8, DEC_8, DEC_8, DEC_8, DEC_8],
  })

  // Seed all 13 fixed postseason rows
  const actualParticipants: Record<string, { home?: string; away?: string }> =
    scene === 'mid-season'
      ? {}
      : scene === 'field-set' || options?.omitDerivedActualLaterRoundTeams
        ? {
            '2026:POST:AFC:WC:2-7': { home: 'BUF', away: 'MIA' },
            '2026:POST:AFC:WC:3-6': { home: 'BAL', away: 'DEN' },
            '2026:POST:AFC:WC:4-5': { home: 'HOU', away: 'LAC' },
            '2026:POST:NFC:WC:2-7': { home: 'PHI', away: 'SEA' },
            '2026:POST:NFC:WC:3-6': { home: 'TB', away: 'WSH' },
            '2026:POST:NFC:WC:4-5': { home: 'ATL', away: 'GB' },
            '2026:POST:AFC:DIV:1': { home: 'KC' },
            '2026:POST:NFC:DIV:1': { home: 'DET' },
          }
        : {
            '2026:POST:AFC:WC:2-7': { home: 'BUF', away: 'MIA' },
            '2026:POST:AFC:WC:3-6': { home: 'BAL', away: 'DEN' },
            '2026:POST:AFC:WC:4-5': { home: 'HOU', away: 'LAC' },
            '2026:POST:NFC:WC:2-7': { home: 'PHI', away: 'SEA' },
            '2026:POST:NFC:WC:3-6': { home: 'TB', away: 'WSH' },
            '2026:POST:NFC:WC:4-5': { home: 'ATL', away: 'GB' },
            '2026:POST:AFC:DIV:1': { home: 'KC', away: 'LAC' },
            '2026:POST:AFC:DIV:2': { home: 'BUF', away: 'BAL' },
            '2026:POST:NFC:DIV:1': { home: 'DET', away: 'GB' },
            '2026:POST:NFC:DIV:2': { home: 'PHI', away: 'TB' },
            // #2 BUF (division champion) hosts #5 LAC (wild card) per NFL hosting rules
            '2026:POST:AFC:CONF': { home: 'BUF', away: 'LAC' },
            '2026:POST:NFC:CONF': { home: 'DET', away: 'PHI' },
            '2026:POST:SB': { home: 'DET', away: 'BUF' },
          }

  for (const id of POSTSEASON_SLOTS) {
    const actual = actualParticipants[id]
    const kickoffAt = id === '2026:POST:AFC:WC:2-7' ? BRACKET_LOCK_EPOCH : null
    await db.execute({
      sql: `INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id)
            VALUES (?, 2026, NULL, ?, ?, ?)`,
      args: [id, kickoffAt, actual?.home ?? null, actual?.away ?? null],
    })
  }

  if (scene === 'completed-postseason') {
    const results: Array<[string, string, number, number]> = [
      ['2026:POST:AFC:WC:2-7', 'BUF', 24, 20],
      ['2026:POST:AFC:WC:3-6', 'BAL', 17, 10],
      ['2026:POST:AFC:WC:4-5', 'LAC', 20, 27],
      ['2026:POST:NFC:WC:2-7', 'PHI', 31, 16],
      ['2026:POST:NFC:WC:3-6', 'TB', 23, 21],
      ['2026:POST:NFC:WC:4-5', 'GB', 27, 30],
      ['2026:POST:AFC:DIV:1', 'LAC', 23, 26],
      ['2026:POST:AFC:DIV:2', 'BUF', 28, 25],
      ['2026:POST:NFC:DIV:1', 'DET', 35, 20],
      ['2026:POST:NFC:DIV:2', 'PHI', 19, 16],
      ['2026:POST:AFC:CONF', 'BUF', 30, 21],
      ['2026:POST:NFC:CONF', 'DET', 27, 24],
      ['2026:POST:SB', 'BUF', 27, 31],
    ]
    for (const [gameId, winner, homeScore, awayScore] of results) {
      await db.execute({
        sql: `INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status)
              VALUES (?, ?, ?, ?, 'final')`,
        args: [gameId, winner, homeScore, awayScore],
      })
    }
  }

  await insertPickMap(db, LIFECYCLE_PLAYERS.vic, VIC_PICKS, 'pk-vic')
  await insertPickMap(db, LIFECYCLE_PLAYERS.hector, HECTOR_PICKS, 'pk-hector')
  await insertPickMap(db, LIFECYCLE_PLAYERS.kane, KANE_PICKS, 'pk-kane')
  await insertPickMap(db, LIFECYCLE_PLAYERS.ale, ALE_PICKS, 'pk-ale')
  await insertPickMap(
    db,
    LIFECYCLE_PLAYERS.jesse,
    scene === 'mid-season'
      ? JESSE_MID_SEASON_PICKS
      : scene === 'field-set'
        ? JESSE_FIELD_SET_PICKS
        : JESSE_DONE_PICKS,
    'pk-jesse',
  )
}
