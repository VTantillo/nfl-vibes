import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'

import {
  dbGameResult,
  dbLeague,
  dbPick,
  dbPlayer,
  dbRefDivision,
  dbRefDivisionTeam,
  dbRefGame,
  dbRefTeam,
  dbUser,
  dbUserSession,
} from '../src/db/schema'
import { makePickRows } from '../src/scripts/league'
import { dbGameResults } from '../src/scripts/results'

const pkgRoot = join(import.meta.dir, '..')

let tmpDir: string
let url: string
let client: Client
let db: ReturnType<typeof drizzle>

async function runScript(script: string, databaseUrl: string) {
  const proc = Bun.spawn([process.execPath, 'run', script], {
    cwd: pkgRoot,
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      INVITE_SEED_SECRET: 'test-reset-invite-secret',
    },
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [exitCode, stdout, stderr] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ])
  if (exitCode !== 0) {
    throw new Error(`${script} failed (exit ${exitCode})\nstdout:\n${stdout}\nstderr:\n${stderr}`)
  }
  return stdout
}

async function tableCounts() {
  return {
    refTeam: (await db.select().from(dbRefTeam)).length,
    refDivision: (await db.select().from(dbRefDivision)).length,
    refDivisionTeam: (await db.select().from(dbRefDivisionTeam)).length,
    refGame: (await db.select().from(dbRefGame)).length,
    gameResult: (await db.select().from(dbGameResult)).length,
    user: (await db.select().from(dbUser)).length,
    userSession: (await db.select().from(dbUserSession)).length,
    league: (await db.select().from(dbLeague)).length,
    player: (await db.select().from(dbPlayer)).length,
    pick: (await db.select().from(dbPick)).length,
  }
}

describe('db:reset and db:clear scripts', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-reset-clear-'))
    url = `file:${join(tmpDir, 'reset-clear.db')}`

    await runScript('db:push', url)

    client = createClient({ url })
    db = drizzle({ client })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  test('db:reset clears and seeds reference data, league, players, picks, and results with stable invite links', async () => {
    const firstStdout = await runScript('db:reset', url)
    const firstLinks = [...firstStdout.matchAll(/\/join\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)].map(
      (m) => m[0],
    )
    expect(firstLinks).toHaveLength(5)

    const expectedPicks = makePickRows().length
    const counts = await tableCounts()
    expect(counts).toEqual({
      refTeam: 32,
      refDivision: 8,
      refDivisionTeam: 32,
      refGame: 285,
      gameResult: dbGameResults.length,
      user: 5,
      userSession: 0,
      league: 1,
      player: 5,
      pick: expectedPicks,
    })

    const [seededLeague] = await db.select().from(dbLeague)
    expect(seededLeague?.currentSeason).toBe(2026)
    expect(seededLeague?.currentWeek).toBe(14)
    expect(seededLeague?.locksAt?.toISOString()).toBe('2026-12-10T18:00:00.000Z')

    const regularGames = (await db.select().from(dbRefGame)).filter((g) => g.week !== null)
    const timedGames = regularGames.filter((g) => g.kickoffAt !== null)
    const flexGames = regularGames.filter((g) => g.kickoffAt === null)
    expect(timedGames).toHaveLength(248)
    expect(flexGames).toHaveLength(24)

    // Add a user session and re-run db:reset to confirm it cleanly clears and reseeds.
    const [firstUser] = await db.select().from(dbUser)
    await db
      .insert(dbUserSession)
      .values({ id: 'session-1', userId: firstUser!.id, tokenHash: 'hash-1' })
      .run()

    const secondStdout = await runScript('db:reset', url)
    const secondLinks = [...secondStdout.matchAll(/\/join\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)].map(
      (m) => m[0],
    )
    expect(secondLinks).toEqual(firstLinks)
    expect(await tableCounts()).toEqual(counts)
  })

  test('db:clear empties every table', async () => {
    await runScript('db:clear', url)

    expect(await tableCounts()).toEqual({
      refTeam: 0,
      refDivision: 0,
      refDivisionTeam: 0,
      refGame: 0,
      gameResult: 0,
      user: 0,
      userSession: 0,
      league: 0,
      player: 0,
      pick: 0,
    })
  })
})
