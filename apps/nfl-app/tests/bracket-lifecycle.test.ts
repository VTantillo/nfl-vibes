import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { loadProjectedBracket, saveBracketPick } from '../src/lib/bracket'
import {
  BRACKET_LOCK_EPOCH,
  LIFECYCLE_COOKIES,
  LIFECYCLE_PLAYERS,
  SCENE_CLOCKS,
  seedBracketLifecycleScene,
} from './helpers/bracket-lifecycle-fixtures'
import { pushSchema } from './helpers/db-fixture'

let tmpDir: string
let client: Client

beforeAll(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), 'nfl-bracket-lifecycle-'))
  const dbUrl = `file:${join(tmpDir, 'test.db')}`
  await pushSchema(dbUrl)
  client = createClient({ url: dbUrl })
})

afterAll(() => {
  client.close()
  rmSync(tmpDir, { recursive: true, force: true })
})

describe('Bracket lifecycle scenes (mid-season, field-set, completed-postseason)', () => {
  test('mid-season scene: per-Player differing fields, TBD paths, blind SB pick, and 0 Absent before Lock', async () => {
    await seedBracketLifecycleScene(client, 'mid-season')
    const now = SCENE_CLOCKS['mid-season']

    const vic = await loadProjectedBracket(client, { authCookie: LIFECYCLE_COOKIES.vic, now })
    const jesse = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      playerId: LIFECYCLE_PLAYERS.jesse,
      now,
    })
    const kane = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      playerId: LIFECYCLE_PLAYERS.kane,
      now,
    })

    if (vic.status !== 'ready' || jesse.status !== 'ready' || kane.status !== 'ready') {
      throw new Error('expected all bracket loads to succeed')
    }

    expect(vic.isBracketLocked).toBe(false)
    expect(vic.bracketLockAt).toBe(BRACKET_LOCK_EPOCH)
    expect(vic.slots).toHaveLength(13)
    expect(vic.leagueRepickAlarms).toEqual([])

    // No postseason actuals yet: all resolved sides are projected
    const vicDiv1 = vic.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    const jesseDiv1 = jesse.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(vicDiv1.homeTeam?.teamId).toBe('KC')
    expect(vicDiv1.homeTeamSource).toBe('projected')
    expect(jesseDiv1.homeTeam?.teamId).toBe('BAL')
    expect(jesseDiv1.homeTeamSource).toBe('projected')

    // Kane has Wild Cards only + blind Super Bowl pick on TBD vs TBD path
    const kaneSb = kane.slots.find((s) => s.gameId === '2026:POST:SB')!
    expect(kaneSb.awayTeam).toBeNull()
    expect(kaneSb.homeTeam).toBeNull()
    expect(kaneSb.currentPick?.teamId).toBe('DET')

    // Before Bracket Lock, blanks are unpicked (never counted as Absent)
    expect(kane.postseasonRecord).toEqual({
      wins: 0,
      losses: 0,
      absent: 0,
      pending: 7,
      points: 0,
      attempted: 0,
      accuracy: null,
    })
  })

  test('field-set scene: progressive actuals beside projected/TBD sides and League-wide re-pick alarms', async () => {
    await seedBracketLifecycleScene(client, 'field-set')
    const now = SCENE_CLOCKS['field-set']

    const vic = await loadProjectedBracket(client, { authCookie: LIFECYCLE_COOKIES.vic, now })
    const jesse = await loadProjectedBracket(client, { authCookie: LIFECYCLE_COOKIES.jesse, now })

    if (vic.status !== 'ready' || jesse.status !== 'ready') {
      throw new Error('expected ready')
    }

    expect(vic.isBracketLocked).toBe(false)

    // League-wide re-pick alarm is visible to Vic even though Vic himself owes 0 re-picks
    expect(vic.repickCount).toBe(0)
    expect(vic.leagueRepickAlarms).toEqual([
      { playerId: LIFECYCLE_PLAYERS.jesse, displayName: 'Jesse', repickCount: 7 },
    ])

    // All 6 Wild Card games are actual on both sides
    for (const slot of vic.slots.filter((s) => s.round === 'WC')) {
      expect(slot.homeTeamSource).toBe('actual')
      expect(slot.awayTeamSource).toBe('actual')
    }

    // AFC DIV:1 has actual home KC beside Vic's projected away HOU
    const vicDiv1 = vic.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(vicDiv1.homeTeam?.teamId).toBe('KC')
    expect(vicDiv1.homeTeamSource).toBe('actual')
    expect(vicDiv1.awayTeam?.teamId).toBe('HOU')
    expect(vicDiv1.awayTeamSource).toBe('projected')

    // Same fixed row for Jesse has actual home KC beside TBD away (his WC 3-6 and 4-5 are invalidated/blank)
    const jesseDiv1 = jesse.slots.find((s) => s.gameId === '2026:POST:AFC:DIV:1')!
    expect(jesseDiv1.homeTeam?.teamId).toBe('KC')
    expect(jesseDiv1.homeTeamSource).toBe('actual')
    expect(jesseDiv1.awayTeam).toBeNull()
    expect(jesseDiv1.awayTeamSource).toBeNull()
    expect(jesseDiv1.needsRepick?.previousTeamId).toBe('BAL')

    // Jesse re-picks AFC WC:3-6 (BAL) before Bracket Lock -> League-wide alarm drops from 7 to 6
    const repick = await saveBracketPick(client, {
      authCookie: LIFECYCLE_COOKIES.jesse,
      gameId: '2026:POST:AFC:WC:3-6',
      teamId: 'BAL',
      expectedCurrentPickId: null,
      now,
    })
    expect(repick.status).toBe('saved')

    const vicAfter = await loadProjectedBracket(client, { authCookie: LIFECYCLE_COOKIES.vic, now })
    if (vicAfter.status !== 'ready') throw new Error('expected ready')
    expect(vicAfter.leagueRepickAlarms).toEqual([
      { playerId: LIFECYCLE_PLAYERS.jesse, displayName: 'Jesse', repickCount: 6 },
    ])
  })

  test('completed-postseason scene: locked Brackets, derived actual advancement, diverged-opponent grading, and exact W-L-A Records', async () => {
    // Omit explicit home/away on DIV:2, CONF, SB in ref_game so actual winner advancement + NFL hosting rules are proven end-to-end!
    await seedBracketLifecycleScene(client, 'completed-postseason', {
      omitDerivedActualLaterRoundTeams: true,
    })
    const now = SCENE_CLOCKS['completed-postseason']

    const vic = await loadProjectedBracket(client, { authCookie: LIFECYCLE_COOKIES.vic, now })
    const jesse = await loadProjectedBracket(client, {
      authCookie: LIFECYCLE_COOKIES.vic,
      playerId: LIFECYCLE_PLAYERS.jesse,
      now,
    })

    if (vic.status !== 'ready' || jesse.status !== 'ready') {
      throw new Error('expected ready')
    }

    expect(vic.isBracketLocked).toBe(true)
    expect(vic.canEdit).toBe(false)
    expect(vic.leagueRepickAlarms).toEqual([])

    // Actual winners advanced through the fixed rows with NFL reseeding & division-champion hosting:
    // #2 BUF (division champion) hosts #5 LAC (non-division champion) in AFC Championship!
    const afcConf = vic.slots.find((s) => s.gameId === '2026:POST:AFC:CONF')!
    expect(afcConf.homeTeam?.teamId).toBe('BUF')
    expect(afcConf.homeTeamSource).toBe('actual')
    expect(afcConf.awayTeam?.teamId).toBe('LAC')
    expect(afcConf.awayTeamSource).toBe('actual')

    // Vic picked BUF in AFC:CONF against his projected KC — opponent diverged (LAC), yet BUF won -> 1 point!
    expect(afcConf.currentPick?.teamId).toBe('BUF')
    expect(afcConf.grade).toBe(1)
    expect(afcConf.outcomeKind).toBe('win')

    // Super Bowl: actual AFC winner BUF vs actual NFC winner DET
    const sb = vic.slots.find((s) => s.gameId === '2026:POST:SB')!
    expect(sb.awayTeam?.teamId).toBe('BUF')
    expect(sb.awayTeamSource).toBe('actual')
    expect(sb.homeTeam?.teamId).toBe('DET')
    expect(sb.homeTeamSource).toBe('actual')

    // Jesse's locked non-participant Pick (BAL in SB) stays unchanged and counts as a 0-point attempted miss;
    // Jesse's blank NFC:WC:2-7 stays Absent outside accuracy.
    const jesseSb = jesse.slots.find((s) => s.gameId === '2026:POST:SB')!
    expect(jesseSb.currentPick?.teamId).toBe('BAL')
    expect(jesseSb.grade).toBe(0)
    expect(jesseSb.outcomeKind).toBe('loss')

    const jesseNfc27 = jesse.slots.find((s) => s.gameId === '2026:POST:NFC:WC:2-7')!
    expect(jesseNfc27.currentPick).toBeNull()
    expect(jesseNfc27.needsRepick).toBeNull()
    expect(jesseNfc27.grade).toBeNull()
    expect(jesseNfc27.outcomeKind).toBe('absent')

    // Exact authored postseason W-L-A Records across all 5 Players
    const recordByName = new Map(vic.players.map((p) => [p.displayName, p.postseasonRecord]))

    expect(recordByName.get('Vic')).toEqual({
      wins: 10,
      losses: 3,
      absent: 0,
      pending: 0,
      points: 10,
      attempted: 13,
      accuracy: 10 / 13,
    })
    expect(recordByName.get('Jesse')).toEqual({
      wins: 4,
      losses: 8,
      absent: 1,
      pending: 0,
      points: 4,
      attempted: 12,
      accuracy: 4 / 12,
    })
    expect(recordByName.get('Hector')).toEqual({
      wins: 7,
      losses: 5,
      absent: 1,
      pending: 0,
      points: 7,
      attempted: 12,
      accuracy: 7 / 12,
    })
    expect(recordByName.get('Kane')).toEqual({
      wins: 5,
      losses: 2,
      absent: 6,
      pending: 0,
      points: 5,
      attempted: 7,
      accuracy: 5 / 7,
    })
    expect(recordByName.get('Ale')).toEqual({
      wins: 6,
      losses: 3,
      absent: 4,
      pending: 0,
      points: 6,
      attempted: 9,
      accuracy: 6 / 9,
    })

    // Post-Lock writes are rejected
    const lockedWrite = await saveBracketPick(client, {
      authCookie: LIFECYCLE_COOKIES.jesse,
      gameId: '2026:POST:NFC:WC:2-7',
      teamId: 'PHI',
      expectedCurrentPickId: null,
      now,
    })
    expect(lockedWrite.status).toBe('locked')
  })
})
