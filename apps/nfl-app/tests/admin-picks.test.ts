import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'

import {
  commitAdminStagedChanges,
  commitAdminStagedPicks,
  loadAdminDesk,
} from '../src/lib/admin-picks'
import { loadProjectedBracket } from '../src/lib/bracket'
import { enterViaInvite } from '../src/lib/invite-entry'
import { sha256Hex } from '../src/lib/invite-token'
import { loadLeagueLeaderboard } from '../src/lib/leaderboard'
import { loadLeaguePickHistory } from '../src/lib/pick-history'
import { loadWeeklyPicks, saveWeeklyPicks } from '../src/lib/weekly-picks'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000)

let tmpDir: string
let db: Client
let ownerToken: string
let adminToken: string

async function seedAdminFixture(client: Client) {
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

  // Week 10: past week with 1 postponed straggler (1 resulted, 1 unresulted).
  // Week 11: past week, fully graded (2/2 resulted).
  // Week 12: current week, locked/in-progress (1/2 resulted).
  // Week 13: future week, open (0/2 resulted, kickoff in future).
  // Postseason: 13 fixed slots (WC partially known, DIV/CONF/SB TBD).
  await client.execute({
    sql: `
      INSERT INTO ref_game (id, season, week, kickoff_at, home_team_id, away_team_id) VALUES
        ('2026:BUF:MIA', 2026, 10, ?, 'BUF', 'MIA'),
        ('2026:WSH:DAL', 2026, 10, ?, 'WSH', 'DAL'),

        ('2026:KC:BAL', 2026, 11, ?, 'KC', 'BAL'),
        ('2026:PHI:WSH', 2026, 11, ?, 'PHI', 'WSH'),

        ('2026:DET:GB', 2026, 12, ?, 'DET', 'GB'),
        ('2026:SF:SEA', 2026, 12, ?, 'SF', 'SEA'),

        ('2026:HOU:PIT', 2026, 13, ?, 'HOU', 'PIT'),
        ('2026:TB:PHI', 2026, 13, ?, 'TB', 'PHI'),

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
      epoch('2026-11-08T18:00:00Z'),
      epoch('2026-11-11T00:00:00Z'),
      epoch('2026-11-15T18:00:00Z'),
      epoch('2026-11-15T21:25:00Z'),
      epoch('2026-11-22T18:00:00Z'),
      epoch('2026-11-23T01:20:00Z'),
      epoch('2026-11-29T18:00:00Z'),
      epoch('2026-11-29T21:25:00Z'),
      epoch('2027-01-09T21:30:00Z'),
      epoch('2027-01-10T01:00:00Z'),
      epoch('2027-01-10T18:00:00Z'),
      epoch('2027-01-10T21:30:00Z'),
      epoch('2027-01-11T01:00:00Z'),
      epoch('2027-01-12T01:15:00Z'),
    ],
  })

  await client.execute(`
    INSERT INTO game_result (id, winning_team_id, home_score, away_score, result_status) VALUES
      ('2026:BUF:MIA', 'BUF', 30, 17, 'final'),
      ('2026:KC:BAL', 'KC', 27, 20, 'final'),
      ('2026:PHI:WSH', 'PHI', 24, 14, 'final'),
      ('2026:DET:GB', 'DET', 31, 21, 'final')
  `)

  await client.execute({
    sql: `UPDATE league SET current_season = 2026, current_week = 12, locks_at = ?, bracket_locks_at = ? WHERE id = 'lg-1'`,
    args: [epoch('2026-11-19T18:00:00Z'), epoch('2027-01-09T21:30:00Z')],
  })

  // Create a second League where our platform Administrator is NOT a Player or Owner.
  await client.execute(`
    INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-other-owner', 'Other Owner', 0),
      ('u-admin', 'Platform Admin', 1)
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

  adminToken = 'admin-session-token-secret'
  const adminTokenHash = await sha256Hex(adminToken)
  await client.execute({
    sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES ('sess-admin', 'u-admin', ?)`,
    args: [adminTokenHash],
  })
}

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-admin-picks-'))
  const url = `file:${join(tmpDir, 'admin-picks.db')}`
  await pushSchema(url)
  db = createClient({ url })
}, 120_000)

afterAll(() => {
  db.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

beforeEach(async () => {
  const { vicInvite } = await seedLaunchFixture(db)
  await seedAdminFixture(db)

  const vicEnter = await enterViaInvite(db, {
    rawToken: vicInvite.token,
    displayName: 'Vic',
    authCookie: undefined,
  })
  if (vicEnter.status !== 'entered' || !vicEnter.setAuthCookie) {
    throw new Error('failed to enter vic')
  }
  ownerToken = vicEnter.setAuthCookie
})

describe('loadAdminDesk gating, navigation, and Week/Postseason states', () => {
  test('gates by user.is_admin rather than League ownership and allows switching any League', async () => {
    const now = new Date('2026-11-22T22:00:00Z')

    // Unbound visitor is rejected.
    const anon = await loadAdminDesk(db, { authCookie: undefined, now })
    expect(anon).toEqual({ status: 'unauthorized' })

    // League Owner (Vic) without is_admin=1 is rejected.
    const ownerRes = await loadAdminDesk(db, { authCookie: ownerToken, now })
    expect(ownerRes).toEqual({ status: 'unauthorized' })

    // Platform Administrator who is NOT a Player in either League can load and switch both.
    const adminRes = await loadAdminDesk(db, { authCookie: adminToken, leagueId: 'lg-2', now })
    expect(adminRes.status).toBe('ready')
    if (adminRes.status !== 'ready') return

    expect(adminRes.leagues.map((l) => l.id)).toEqual(['lg-1', 'lg-2'])
    expect(adminRes.selectedLeagueId).toBe('lg-2')
    expect(adminRes.players.map((p) => p.displayName)).toEqual(['Other Owner'])

    // Week state chips cover postponed_straggler, graded, locked, and open.
    const stateByWeek = Object.fromEntries(adminRes.weeks.map((w) => [w.week, w.state]))
    expect(stateByWeek).toEqual({
      10: 'postponed_straggler',
      11: 'graded',
      12: 'locked',
      13: 'open',
    })

    // Postseason view returns all 13 slots with rounds and TBD sides.
    const postRes = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'postseason' },
      now,
    })
    expect(postRes.status).toBe('ready')
    if (postRes.status !== 'ready') return

    expect(postRes.games).toHaveLength(13)
    const div1 = postRes.games.find((g) => g.gameId === '2026:POST:AFC:DIV:1')
    expect(div1?.homeTeamId).toBe('KC')
    expect(div1?.awayTeamId).toBeNull()
    const sb = postRes.games.find((g) => g.gameId === '2026:POST:SB')
    expect(sb?.awayTeamId).toBeNull()
    expect(sb?.homeTeamId).toBeNull()
  })

  test('rejects non-admin commit calls', async () => {
    const res = await commitAdminStagedPicks(db, {
      authCookie: ownerToken,
      writes: [],
    })
    expect(res).toEqual({ status: 'unauthorized' })
  })
})

describe('commitAdminStagedPicks atomic writes, History, Lock preservation, and cascades', () => {
  test('enters first-entry and replaces existing Picks in a graded/locked Week atomically without reopening Lock', async () => {
    const now = new Date('2026-11-22T22:00:00Z')
    const baseTs = Math.floor(now.getTime() / 1000)

    // Seed Vic with an initial Pick of WSH on graded Week 11 game 2026:PHI:WSH (PHI won).
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at)
            VALUES ('pk-vic-w11-phi', 'lg-1:u-vic', '2026:PHI:WSH', 'WSH', ?)`,
      args: [baseTs - 3600],
    })

    // In one atomic commit, Administrator:
    // 1. Replaces Vic's WSH -> PHI on 2026:PHI:WSH (replacement: administrator_changed_pick)
    // 2. First-enters KC for Vic on 2026:KC:BAL (first entry: ordinary pick, no marker)
    // 3. First-enters DET for Vic on locked Week 12 game 2026:DET:GB
    const commitRes = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now,
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:PHI:WSH',
          teamId: 'PHI',
          expectedCurrentPickId: 'pk-vic-w11-phi',
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:KC:BAL',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:DET:GB',
          teamId: 'DET',
          expectedCurrentPickId: null,
        },
      ],
    })

    expect(commitRes.status).toBe('committed')
    if (commitRes.status !== 'committed') return
    expect(commitRes.insertedCount).toBe(2)
    expect(commitRes.replacedCount).toBe(1)

    // Reload Week 11 on Admin desk: Grades re-derived (2-0-0, 2 pts).
    const w11 = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'week', week: 11 },
      now,
    })
    expect(w11.status).toBe('ready')
    if (w11.status !== 'ready') return

    const vicRow = w11.players.find((p) => p.playerId === 'lg-1:u-vic')!
    expect(vicRow.record.wins).toBe(2)
    expect(vicRow.record.points).toBe(2)
    expect(vicRow.rank).toBe(1)

    // Replacement cell shows old-value hint and isAdminReplaced=true.
    const replacedCell = vicRow.cells['2026:PHI:WSH']!
    expect(replacedCell.currentPick?.teamId).toBe('PHI')
    expect(replacedCell.outcomeKind).toBe('win')
    expect(replacedCell.replacedHint).toEqual({ previousTeamId: 'WSH', by: 'administrator' })
    expect(replacedCell.isAdminReplaced).toBe(true)

    // First-entry cell has NO replacement hint and NO admin marker.
    const firstEntryCell = vicRow.cells['2026:KC:BAL']!
    expect(firstEntryCell.currentPick?.teamId).toBe('KC')
    expect(firstEntryCell.outcomeKind).toBe('win')
    expect(firstEntryCell.replacedHint).toBeNull()
    expect(firstEntryCell.isAdminReplaced).toBe(false)

    // Pick History retains both revisions with administrator_changed_pick and distinct logical timestamps.
    const history = await loadLeaguePickHistory(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      playerId: 'lg-1:u-vic',
    })
    expect(history.status).toBe('ready')
    if (history.status !== 'ready') return

    const phiChain = history.timeline.gameChains['2026:PHI:WSH']!
    expect(phiChain).toHaveLength(2)
    expect(phiChain[0]!.invalidatedReason).toBe('administrator_changed_pick')
    expect(phiChain[0]!.isAdministratorAction).toBe(true)
    expect(phiChain[1]!.isCurrent).toBe(true)

    const w11Section = history.timeline.sections.find((s) => s.key === 'W11')!
    const groupLabels = w11Section.groups.map((g) => g.label)
    expect(groupLabels).toContain('Administrator replaced')
    expect(groupLabels).toContain('Initial Picks')

    // Week 12 remains locked for normal Player writes (Lock was NOT reopened).
    const playerSave = await saveWeeklyPicks(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 12,
      now,
      picks: [{ gameId: '2026:SF:SEA', teamId: 'SF', expectedCurrentPickId: null }],
    })
    expect(playerSave.status).toBe('locked')

    const weekly = await loadWeeklyPicks(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 12,
      now,
    })
    expect(weekly.status).toBe('ready')
    if (weekly.status === 'ready') {
      expect(weekly.isLocked).toBe(true)
    }
  })

  test('forbids Pick removal and rolls back the entire transaction atomically on stale revision conflict', async () => {
    const now = new Date('2026-11-22T22:00:00Z')
    const baseTs = Math.floor(now.getTime() / 1000)

    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at)
            VALUES ('pk-vic-w11-phi', 'lg-1:u-vic', '2026:PHI:WSH', 'WSH', ?)`,
      args: [baseTs - 3600],
    })

    // Removal (teamId: null) is rejected.
    const removeRes = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now,
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:PHI:WSH',
          teamId: null,
          expectedCurrentPickId: 'pk-vic-w11-phi',
        },
      ],
    })
    expect(removeRes.status).toBe('invalid')

    // Multi-write batch with 1 valid write + 1 stale expectedCurrentPickId rolls back EVERYTHING.
    const conflictRes = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now,
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:KC:BAL',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:PHI:WSH',
          teamId: 'PHI',
          expectedCurrentPickId: 'stale-pick-id',
        },
      ],
    })
    expect(conflictRes.status).toBe('conflict')

    // Verify zero partial writes landed (KC pick was rolled back).
    const w11 = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'week', week: 11 },
      now,
    })
    expect(w11.status).toBe('ready')
    if (w11.status !== 'ready') return
    const vicRow = w11.players.find((p) => p.playerId === 'lg-1:u-vic')!
    expect(vicRow.cells['2026:KC:BAL']!.currentPick).toBeNull()
    expect(vicRow.cells['2026:PHI:WSH']!.currentPick?.teamId).toBe('WSH')
  })

  test('supports TBD postseason paths and triggers Matchup cascades only before Bracket Lock', async () => {
    const preLockNow = new Date('2026-12-20T18:00:00Z')
    const postLockNow = new Date('2027-01-10T20:00:00Z')

    // Pre-Bracket-Lock: Admin enters WC picks + a DIV pick + a blind SB pick on TBD path.
    const setupRes = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now: preLockNow,
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:2-7',
          teamId: 'BUF',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:3-6',
          teamId: 'BAL',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:4-5',
          teamId: 'HOU',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:DIV:1',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:SB',
          teamId: 'PHI',
          expectedCurrentPickId: null,
        },
      ],
    })
    expect(setupRes.status).toBe('committed')

    const prePostDesk = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'postseason' },
      now: preLockNow,
    })
    expect(prePostDesk.status).toBe('ready')
    if (prePostDesk.status !== 'ready') return
    const vicPre = prePostDesk.players.find((p) => p.playerId === 'lg-1:u-vic')!
    const wc27PickId = vicPre.cells['2026:POST:AFC:WC:2-7']!.currentPick!.pickId

    // Pre-Bracket-Lock replacement of AFC WC 2v7 (BUF -> LAC) changes AFC DIV 1 opponent (HOU -> LAC)
    // and cascades projected_matchup_changed to AFC DIV 1, while preserving unrelated SB pick (PHI).
    const preCascadeRes = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now: new Date('2026-12-20T18:05:00Z'),
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:2-7',
          teamId: 'LAC',
          expectedCurrentPickId: wc27PickId,
        },
      ],
    })
    expect(preCascadeRes.status).toBe('committed')
    if (preCascadeRes.status !== 'committed') return
    expect(preCascadeRes.replacedCount).toBe(1)
    expect(preCascadeRes.cascadedCount).toBe(1)

    const afterCascade = await loadProjectedBracket(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      now: new Date('2026-12-20T18:06:00Z'),
    })
    expect(afterCascade.status).toBe('ready')
    if (afterCascade.status !== 'ready') return
    expect(
      afterCascade.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')?.currentPick,
    ).toBeNull()
    expect(afterCascade.slots.find((s) => s.gameId === '2026:POST:SB')?.currentPick?.teamId).toBe(
      'PHI',
    )

    // Re-enter AFC DIV 1 pick before Bracket Lock, then test POST-Bracket-Lock Admin replacement.
    await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now: new Date('2026-12-20T18:10:00Z'),
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:DIV:1',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
      ],
    })

    const postDeskBefore = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'postseason' },
      now: postLockNow,
    })
    expect(postDeskBefore.status).toBe('ready')
    if (postDeskBefore.status !== 'ready') return
    expect(postDeskBefore.isBracketLocked).toBe(true)
    const wc27PickIdAfter = postDeskBefore.players.find((p) => p.playerId === 'lg-1:u-vic')!.cells[
      '2026:POST:AFC:WC:2-7'
    ]!.currentPick!.pickId

    // Post-Bracket-Lock Admin replacement succeeds WITHOUT triggering Matchup cascade!
    const postLockCommit = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now: postLockNow,
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:2-7',
          teamId: 'BUF',
          expectedCurrentPickId: wc27PickIdAfter,
        },
      ],
    })
    expect(postLockCommit.status).toBe('committed')
    if (postLockCommit.status !== 'committed') return
    expect(postLockCommit.replacedCount).toBe(1)
    expect(postLockCommit.cascadedCount).toBe(0)

    // AFC DIV 1 pick remains intact after post-Lock replacement.
    const postDeskAfter = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'postseason' },
      now: postLockNow,
    })
    expect(postDeskAfter.status).toBe('ready')
    if (postDeskAfter.status !== 'ready') return
    const vicPost = postDeskAfter.players.find((p) => p.playerId === 'lg-1:u-vic')!
    expect(vicPost.cells['2026:POST:AFC:DIV:1']!.currentPick?.teamId).toBe('KC')
  })

  test('exposes quiet pencil flag only on Administrator-replaced Current revisions across player-facing read models', async () => {
    const now = new Date('2026-11-22T22:00:00Z')
    const baseTs = Math.floor(now.getTime() / 1000)

    // Seed Vic with an initial Pick on Week 11 2026:PHI:WSH (WSH) and an open Week 13 pick (HOU).
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
            ('pk-vic-w11-phi', 'lg-1:u-vic', '2026:PHI:WSH', 'WSH', ?),
            ('pk-vic-w13-hou', 'lg-1:u-vic', '2026:HOU:PIT', 'HOU', ?),
            ('pk-vic-wc', 'lg-1:u-vic', '2026:POST:AFC:WC:2-7', 'BUF', ?)`,
      args: [baseTs - 3600, baseTs - 3600, baseTs - 3600],
    })

    // Player replaces their own Week 13 pick (HOU -> PIT): NOT an admin replacement.
    const playerEdit = await saveWeeklyPicks(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 13,
      now,
      picks: [{ gameId: '2026:HOU:PIT', teamId: 'PIT', expectedCurrentPickId: 'pk-vic-w13-hou' }],
    })
    expect(playerEdit.status).toBe('saved')

    // Admin replaces Week 11 PHI:WSH (WSH -> PHI), first-enters Week 11 KC:BAL (KC),
    // and replaces WC 2v7 (BUF -> LAC).
    const adminEdit = await commitAdminStagedPicks(db, {
      authCookie: adminToken,
      now: new Date('2026-11-22T22:05:00Z'),
      writes: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:PHI:WSH',
          teamId: 'PHI',
          expectedCurrentPickId: 'pk-vic-w11-phi',
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:KC:BAL',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:POST:AFC:WC:2-7',
          teamId: 'LAC',
          expectedCurrentPickId: 'pk-vic-wc',
        },
      ],
    })
    expect(adminEdit.status).toBe('committed')

    // Leaderboard Week 11: PHI:WSH isAdminReplaced=true; KC:BAL (first entry) isAdminReplaced=false.
    const lb11 = await loadLeagueLeaderboard(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 11,
    })
    expect(lb11.status).toBe('ready')
    if (lb11.status !== 'ready') return
    const vicLb11 = lb11.weeklyStandings.find((s) => s.player.id === 'lg-1:u-vic')!
    expect(vicLb11.outcomes.find((o) => o.gameId === '2026:PHI:WSH')?.isAdminReplaced).toBe(true)
    expect(vicLb11.outcomes.find((o) => o.gameId === '2026:KC:BAL')?.isAdminReplaced).toBe(false)

    // Leaderboard Week 13: Player's own edit has isAdminReplaced=false.
    const lb13 = await loadLeagueLeaderboard(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 13,
    })
    expect(lb13.status).toBe('ready')
    if (lb13.status !== 'ready') return
    const vicLb13 = lb13.weeklyStandings.find((s) => s.player.id === 'lg-1:u-vic')!
    expect(vicLb13.outcomes.find((o) => o.gameId === '2026:HOU:PIT')?.isAdminReplaced).toBe(false)

    // Weekly Picks Week 11: currentPick.isAdminReplaced & leaguePicks.adminReplacedGameIds.
    const wp11 = await loadWeeklyPicks(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      week: 11,
      now,
    })
    expect(wp11.status).toBe('ready')
    if (wp11.status !== 'ready') return
    expect(wp11.games.find((g) => g.gameId === '2026:PHI:WSH')?.currentPick?.isAdminReplaced).toBe(
      true,
    )
    expect(wp11.games.find((g) => g.gameId === '2026:KC:BAL')?.currentPick?.isAdminReplaced).toBe(
      false,
    )
    const vicWp = wp11.leaguePicks.find((p) => p.playerId === 'lg-1:u-vic')!
    expect(vicWp.adminReplacedGameIds).toEqual(['2026:PHI:WSH'])

    // Bracket: WC 2v7 has isAdminReplaced=true.
    const bracket = await loadProjectedBracket(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      now,
    })
    expect(bracket.status).toBe('ready')
    if (bracket.status !== 'ready') return
    const wcSlot = bracket.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!
    expect(wcSlot.currentPick?.isAdminReplaced).toBe(true)
  })

  test('commits mixed Administrator Pick and Game Result writes atomically with re-derived Grades and distinct Pick History timestamps', async () => {
    // Clear hardcoded actual postseason teams so Projected Matchups depend on actual regular-season Results.
    await db.execute(
      `UPDATE ref_game SET home_team_id = NULL, away_team_id = NULL WHERE week IS NULL`,
    )

    const now = new Date('2026-11-22T22:00:00Z')
    const priorTs = Math.floor(now.getTime() / 1000) - 3600

    // Seed Vic with an initial Week 11 Pick (WSH on 2026:PHI:WSH) and a Week 11 KC Pick on 2026:KC:BAL.
    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at) VALUES
            ('pk-vic-w11-phi', 'lg-1:u-vic', '2026:PHI:WSH', 'WSH', ?),
            ('pk-vic-w11-kc', 'lg-1:u-vic', '2026:KC:BAL', 'KC', ?)`,
      args: [priorTs, priorTs],
    })

    // Seed a Current postseason Pick on Vic's projected AFC WC:2-7 slot.
    const bracketBefore = await loadProjectedBracket(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      now,
    })
    expect(bracketBefore.status).toBe('ready')
    if (bracketBefore.status !== 'ready') return
    const afcWc27Before = bracketBefore.slots.find((s) => s.gameId === '2026:POST:AFC:WC:2-7')!

    await db.execute({
      sql: `INSERT INTO pick (id, player_id, game_id, team_id, created_at)
            VALUES ('pk-vic-afc-wc', 'lg-1:u-vic', '2026:POST:AFC:WC:2-7', ?, ?)`,
      args: [afcWc27Before.homeTeam!.teamId, priorTs + 10],
    })

    // In ONE atomic mixed commit:
    // 1. Correct 2026:KC:BAL Result in place (KC 27-20 -> BAL 28-20) -> cascades Vic's AFC WC:2-7 Pick!
    // 2. Replace Vic's Week 11 Pick on 2026:PHI:WSH (WSH -> PHI) -> administrator_changed_pick
    // 3. First-enter Vic's Week 12 Pick on 2026:DET:GB (DET) -> ordinary first entry
    const res = await commitAdminStagedChanges(db, {
      authCookie: adminToken,
      now,
      resultWrites: [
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
      pickWrites: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:PHI:WSH',
          teamId: 'PHI',
          expectedCurrentPickId: 'pk-vic-w11-phi',
        },
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:DET:GB',
          teamId: 'DET',
          expectedCurrentPickId: null,
        },
      ],
    })

    expect(res.status).toBe('committed')
    if (res.status !== 'committed') return
    expect(res.resultUpdatedCount).toBe(1)
    expect(res.resultInsertedCount).toBe(0)
    expect(res.insertedCount).toBe(1)
    expect(res.replacedCount).toBe(1)
    expect(res.cascadedCount).toBe(1)

    // Admin desk immediately reflects re-derived Week 11 Grades: KC Pick is now a loss, PHI Pick is a win (1-1-0).
    const w11Desk = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'week', week: 11 },
      now,
    })
    expect(w11Desk.status).toBe('ready')
    if (w11Desk.status !== 'ready') return
    const kcGame = w11Desk.games.find((g) => g.gameId === '2026:KC:BAL')!
    expect(kcGame.result).toEqual({
      status: 'final',
      winningTeamId: 'BAL',
      homeScore: 20,
      awayScore: 28,
    })
    const vicRow = w11Desk.players.find((p) => p.playerId === 'lg-1:u-vic')!
    expect(vicRow.record.wins).toBe(1)
    expect(vicRow.record.losses).toBe(1)
    expect(vicRow.cells['2026:KC:BAL']!.outcomeKind).toBe('loss')
    expect(vicRow.cells['2026:PHI:WSH']!.outcomeKind).toBe('win')

    // Pick History has 3 distinct logical timestamps for Initial Picks, Administrator replaced, and Matchup changed!
    const history = await loadLeaguePickHistory(db, {
      authCookie: ownerToken,
      leagueId: 'lg-1',
      playerId: 'lg-1:u-vic',
    })
    expect(history.status).toBe('ready')
    if (history.status !== 'ready') return

    const allGroups = history.timeline.sections.flatMap((s) => s.groups)
    const adminReplaceGroup = allGroups.find((g) => g.label === 'Administrator replaced')!
    const cascadeGroup = allGroups.find((g) => g.label === 'Matchup changed')!
    const initialW12Group = history.timeline.sections
      .find((s) => s.key === 'W12')!
      .groups.find((g) => g.label === 'Initial Picks')!

    expect(adminReplaceGroup).toBeDefined()
    expect(cascadeGroup).toBeDefined()
    expect(initialW12Group).toBeDefined()

    const distinctTimestamps = new Set([
      adminReplaceGroup.timestamp,
      cascadeGroup.timestamp,
      initialW12Group.timestamp,
    ])
    expect(distinctTimestamps.size).toBe(3)
  })

  test('rolls back mixed Administrator Pick and Game Result commit atomically if either side conflicts', async () => {
    const now = new Date('2026-11-22T22:00:00Z')

    // Valid Pick write + stale Result expectation -> zero partial writes.
    const staleResultRes = await commitAdminStagedChanges(db, {
      authCookie: adminToken,
      now,
      pickWrites: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:KC:BAL',
          teamId: 'KC',
          expectedCurrentPickId: null,
        },
      ],
      resultWrites: [
        {
          gameId: '2026:KC:BAL',
          homeScore: 20,
          awayScore: 28,
          expectedPriorResult: null, // stale!
        },
      ],
    })
    expect(staleResultRes.status).toBe('conflict')

    // Valid Result write + stale Pick expectation -> zero partial writes.
    const stalePickRes = await commitAdminStagedChanges(db, {
      authCookie: adminToken,
      now,
      resultWrites: [
        {
          gameId: '2026:SF:SEA',
          homeScore: 24,
          awayScore: 17,
          expectedPriorResult: null,
        },
      ],
      pickWrites: [
        {
          leagueId: 'lg-1',
          playerId: 'lg-1:u-vic',
          gameId: '2026:KC:BAL',
          teamId: 'KC',
          expectedCurrentPickId: 'non-existent-pick-id', // stale!
        },
      ],
    })
    expect(stalePickRes.status).toBe('conflict')

    // Confirm neither 2026:KC:BAL Pick nor 2026:SF:SEA Result landed.
    const w11 = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'week', week: 11 },
      now,
    })
    const w12 = await loadAdminDesk(db, {
      authCookie: adminToken,
      leagueId: 'lg-1',
      view: { kind: 'week', week: 12 },
      now,
    })
    expect(w11.status).toBe('ready')
    expect(w12.status).toBe('ready')
    if (w11.status !== 'ready' || w12.status !== 'ready') return

    expect(
      w11.players.find((p) => p.playerId === 'lg-1:u-vic')!.cells['2026:KC:BAL']!.currentPick,
    ).toBeNull()
    expect(w12.games.find((g) => g.gameId === '2026:SF:SEA')!.result).toBeNull()
  })
})
