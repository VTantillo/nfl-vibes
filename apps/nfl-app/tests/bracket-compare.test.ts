import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { loadProjectedBracket } from '../src/lib/bracket'
import {
  LIFECYCLE_COOKIES,
  LIFECYCLE_PLAYERS,
  SCENE_CLOCKS,
  seedBracketLifecycleScene,
} from './helpers/bracket-lifecycle-fixtures'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-bracket-compare-'))
  const dbUrl = `file:${join(tmpDir, 'test.db')}`
  await pushSchema(dbUrl)
  client = createClient({ url: dbUrl })
})

afterAll(() => {
  client.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

describe('Bracket comparison read model (Duel and League modes)', () => {
  test('Duel mode selects an opponent, counts disagreements, keeps viewer rails, and exposes both Players Pick History', async () => {
    await seedBracketLifecycleScene(client, 'field-set')
    const now = SCENE_CLOCKS['field-set']

    const duel = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      opponentId: LIFECYCLE_PLAYERS.hector,
      now,
    })

    if (duel.status !== 'ready') throw new Error('expected ready')

    expect(duel.opponentPlayer?.id).toBe(LIFECYCLE_PLAYERS.hector)
    expect(duel.opponentPlayer?.displayName).toBe('Hector')

    // Viewer (Vic) vs Hector in field-set:
    // WC 4-5: Vic HOU vs Hector LAC (disagree)
    // NFC WC 2-7: Vic PHI vs Hector SEA (disagree)
    // NFC DIV:2: Vic PHI vs Hector TB (disagree)
    // AFC CONF: Vic BUF vs Hector KC (disagree)
    // NFC CONF: Vic DET vs Hector blank (incomplete, not counted as disagreement)
    // SB: Vic DET vs Hector KC (disagree)
    expect(duel.duelDisagreementCount).toBe(5)
    expect(duel.duelAgreementCount).toBe(7)

    // Viewer rails are Vic's own projected path (AFC DIV:1 has actual KC beside projected HOU)
    const afcDiv1 = duel.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(afcDiv1.homeTeam?.teamId).toBe('KC')
    expect(afcDiv1.homeTeamSource).toBe('actual')
    expect(afcDiv1.awayTeam?.teamId).toBe('HOU')
    expect(afcDiv1.awayTeamSource).toBe('projected')
    expect(afcDiv1.duelOpponent).toMatchObject({
      playerId: LIFECYCLE_PLAYERS.hector,
      currentPick: { teamId: 'KC' },
      relation: 'agree',
    })
    // Hector's full Pick History on AFC DIV:1 includes DEN (Matchup changed) -> KC (Current)
    expect(afcDiv1.duelOpponent?.pickHistory).toHaveLength(2)
    expect(afcDiv1.duelOpponent?.pickHistory[0]).toMatchObject({
      teamId: 'DEN',
      label: 'Matchup changed',
      isCurrent: false,
    })
    expect(afcDiv1.duelOpponent?.pickHistory[1]).toMatchObject({
      teamId: 'KC',
      label: 'Current',
      isCurrent: true,
    })

    // Vic's own Pick History on AFC CONF includes KC (Pick changed) -> BUF (Current)
    const afcConf = duel.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')!
    expect(afcConf.pickHistory).toHaveLength(2)
    expect(afcConf.pickHistory[0]).toMatchObject({
      teamId: 'KC',
      label: 'Pick changed',
      replacedByTeamId: 'BUF',
    })
    expect(afcConf.pickHistory[1]).toMatchObject({
      teamId: 'BUF',
      label: 'Current',
      replacedFromTeamId: 'KC',
    })
    expect(afcConf.duelOpponent?.relation).toBe('disagree')
    expect(afcConf.duelOpponent?.currentPick?.teamId).toBe('KC')

    // Invalid or self opponentId falls back to the first other League Player
    const fallbackDuel = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      opponentId: LIFECYCLE_PLAYERS.vic,
      now,
    })
    if (fallbackDuel.status !== 'ready') throw new Error('expected ready')
    expect(fallbackDuel.opponentPlayer).not.toBeNull()
    expect(fallbackDuel.opponentPlayer?.id).not.toBe(LIFECYCLE_PLAYERS.vic)
  })

  test('League mode derives stacked per-slot counts, plurality marks, and me-versus-field status', async () => {
    await seedBracketLifecycleScene(client, 'field-set')
    const now = SCENE_CLOCKS['field-set']

    const result = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      now,
    })

    if (result.status !== 'ready') throw new Error('expected ready')

    // AFC WC 4-5 in field-set:
    // Vic: HOU, Hector: LAC, Kane: LAC, Ale: LAC, Jesse: invalidated/blank
    const afcWc45 = result.slots.find((s) => s.gameId === '2026:POST:AFC:WC:4-5')!
    expect(afcWc45.leagueBreakdown.teamCounts).toEqual([
      {
        teamId: 'LAC',
        count: 3,
        playerIds: expect.arrayContaining([
          LIFECYCLE_PLAYERS.hector,
          LIFECYCLE_PLAYERS.kane,
          LIFECYCLE_PLAYERS.ale,
        ]),
        isPlurality: true,
        includesViewer: false,
      },
      {
        teamId: 'HOU',
        count: 1,
        playerIds: [LIFECYCLE_PLAYERS.vic],
        isPlurality: false,
        includesViewer: true,
      },
    ])
    expect(afcWc45.leagueBreakdown.pluralityTeamIds).toEqual(['LAC'])
    expect(afcWc45.leagueBreakdown.hasPluralityTie).toBe(false)
    expect(afcWc45.leagueBreakdown.unpickedCount).toBe(1)
    expect(afcWc45.leagueBreakdown.meVsField).toEqual({
      status: 'against_field',
      sameAsViewerCount: 0,
      differentFromViewerCount: 3,
    })

    // NFC WC 2-7 in field-set:
    // Vic: PHI, Kane: PHI, Ale: PHI, Hector: SEA, Jesse: unpicked
    const nfcWc27 = result.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!
    expect(nfcWc27.leagueBreakdown.pluralityTeamIds).toEqual(['PHI'])
    expect(nfcWc27.leagueBreakdown.unpickedCount).toBe(1)
    expect(nfcWc27.leagueBreakdown.meVsField).toEqual({
      status: 'with_field',
      sameAsViewerCount: 2,
      differentFromViewerCount: 1,
    })
  })

  test('completed-postseason comparison verifies actual-winner and non-participant Grades, frozen post-Lock Picks, and W-L-A Records', async () => {
    await seedBracketLifecycleScene(client, 'completed-postseason')
    const now = SCENE_CLOCKS['completed-postseason']

    const result = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      opponentId: LIFECYCLE_PLAYERS.jesse,
      now,
    })

    if (result.status !== 'ready') throw new Error('expected ready')

    expect(result.isBracketLocked).toBe(true)
    expect(result.canEdit).toBe(false)

    // Vic: 10-3-0, Jesse: 4-8-1 (frozen at Lock, no post-Lock invalidation)
    expect(result.postseasonRecord).toMatchObject({ wins: 10, losses: 3, absent: 0 })
    expect(result.opponentPlayer?.postseasonRecord).toMatchObject({
      wins: 4,
      losses: 8,
      absent: 1,
    })

    // Super Bowl: actual matchup BUF vs DET, winner BUF;
    // Vic picked losing participant DET (loss, grade 0), Jesse picked non-participant BAL (loss, grade 0)
    const sb = result.slots.find((s) => s.gameId === '2026:POST:SB')!
    expect(sb.awayTeam?.teamId).toBe('BUF')
    expect(sb.homeTeam?.teamId).toBe('DET')
    expect(sb.awayTeamSource).toBe('actual')
    expect(sb.homeTeamSource).toBe('actual')
    expect(sb.result?.winningTeamId).toBe('BUF')
    expect(sb.currentPick?.teamId).toBe('DET')
    expect(sb.outcomeKind).toBe('loss')
    expect(sb.grade).toBe(0)
    expect(sb.duelOpponent).toMatchObject({
      currentPick: { teamId: 'BAL' },
      outcomeKind: 'loss',
      grade: 0,
      relation: 'disagree',
    })

    // AFC CONF: actual winner BUF -> Vic picked BUF (win, grade 1)
    const afcConf = result.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')!
    expect(afcConf.result?.winningTeamId).toBe('BUF')
    expect(afcConf.outcomeKind).toBe('win')
    expect(afcConf.grade).toBe(1)

    // NFC WC 2-7: Jesse is Absent (grade null), Vic picked PHI (win, grade 1)
    const nfcWc27 = result.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!
    expect(nfcWc27.outcomeKind).toBe('win')
    expect(nfcWc27.grade).toBe(1)
    expect(nfcWc27.duelOpponent).toMatchObject({
      currentPick: null,
      outcomeKind: 'absent',
      grade: null,
      relation: 'incomplete',
    })

    // League breakdown on NFC WC 3-6 includes Ale's Administrator replaced Pick History (SEA -> TB)
    const nfcWc36 = result.slots.find((s) => s.gameId === '2026:POST:NFC:WC:3-6')!
    const aleEntry = nfcWc36.leagueBreakdown.playerPicks.find(
      (p) => p.playerId === LIFECYCLE_PLAYERS.ale,
    )!
    expect(aleEntry.currentPick?.teamId).toBe('TB')
    expect(aleEntry.grade).toBe(1)
    expect(aleEntry.pickHistory).toHaveLength(2)
    expect(aleEntry.pickHistory[0]?.label).toBe('Administrator replaced')
  })

  test('League mode marks unpicked slots and plurality ties accurately', async () => {
    await seedBracketLifecycleScene(client, 'field-set')
    const now = SCENE_CLOCKS['field-set']

    // Kane has unpicked Divisional and Conference slots in field-set
    const kane = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.kane,
      now,
    })
    if (kane.status !== 'ready') throw new Error('expected ready')

    const afcDiv1 = kane.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(afcDiv1.currentPick).toBeNull()
    expect(afcDiv1.leagueBreakdown.meVsField.status).toBe('unpicked')
    expect(afcDiv1.leagueBreakdown.meVsField.sameAsViewerCount).toBe(0)
    expect(afcDiv1.leagueBreakdown.meVsField.differentFromViewerCount).toBe(
      afcDiv1.leagueBreakdown.pickedPlayerCount,
    )

    // AFC CONF in field-set: Vic picked BUF (1), Hector picked KC (1), others blank -> plurality tie
    const afcConf = kane.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')!
    expect(afcConf.leagueBreakdown.hasPluralityTie).toBe(true)
    expect(afcConf.leagueBreakdown.pluralityTeamIds).toEqual(['BUF', 'KC'])

    // From Vic's perspective on AFC CONF, Vic is tied for the lead
    const vic = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      now,
    })
    if (vic.status !== 'ready') throw new Error('expected ready')
    const vicAfcConf = vic.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')!
    expect(vicAfcConf.leagueBreakdown.meVsField).toEqual({
      status: 'tied_lead',
      sameAsViewerCount: 0,
      differentFromViewerCount: 1,
    })
  })

  test('progressive actuals mid-postseason grades finished Wild Card slots beside pending Divisional slots in Duel and League modes', async () => {
    await seedBracketLifecycleScene(client, 'field-set')
    // Record an actual final result for AFC WC 4-5 (HOU beats LAC) after Bracket Lock
    await client.execute({
      sql: `insert into game_result (id, result_status, winning_team_id, away_score, home_score)
            values ('2026:POST:AFC:WC:4-5', 'final', 'HOU', 17, 24)`,
      args: [],
    })

    const postLockMidWildCard = new Date('2027-01-11T04:00:00Z')
    const result = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      opponentId: LIFECYCLE_PLAYERS.hector,
      now: postLockMidWildCard,
    })
    if (result.status !== 'ready') throw new Error('expected ready')

    expect(result.isBracketLocked).toBe(true)

    // Finished WC 4-5 is graded in Duel mode: Vic (HOU) = win (grade 1), Hector (LAC) = loss (grade 0)
    const wc45 = result.slots.find((s) => s.gameId === '2026:POST:AFC:WC:4-5')!
    expect(wc45.outcomeKind).toBe('win')
    expect(wc45.grade).toBe(1)
    expect(wc45.duelOpponent).toMatchObject({
      currentPick: { teamId: 'LAC' },
      outcomeKind: 'loss',
      grade: 0,
      relation: 'disagree',
    })

    // Later round (AFC DIV:1) remains pending while progressive actuals populate KC (actual) beside HOU (projected)
    const div1 = result.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(div1.homeTeam?.teamId).toBe('KC')
    expect(div1.homeTeamSource).toBe('actual')
    expect(div1.outcomeKind).toBe('pending')
    expect(div1.grade).toBeNull()
    expect(div1.leagueBreakdown.teamCounts.length).toBeGreaterThan(0)
  })
})
