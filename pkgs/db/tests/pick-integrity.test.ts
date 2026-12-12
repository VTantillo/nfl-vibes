import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'

import { dbLeague, dbPick, dbPlayer, dbRefGame, dbRefTeam, dbUser } from '../src/db/schema'

// Infrastructure verification for the pick table's revision constraints.
// The schema is delivered the same way the launch runbook delivers it —
// `drizzle-kit push` (dialect: 'turso') from pkgs/db — into an isolated
// local SQLite file, then the physical table behavior is exercised.

const pkgRoot = join(import.meta.dir, '..')

let tmpDir: string
let client: Client
let db: ReturnType<typeof drizzle>

async function pushSchema(url: string): Promise<void> {
  const proc = Bun.spawn([process.execPath, 'run', 'db:push'], {
    cwd: pkgRoot,
    env: { ...process.env, DATABASE_URL: url },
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
    throw new Error(
      `drizzle-kit push failed (exit ${exitCode})\nstdout:\n${stdout}\nstderr:\n${stderr}`,
    )
  }
}

async function insertPick(
  id: string,
  playerId: string,
  gameId: string,
  teamId: string,
): Promise<void> {
  await db.insert(dbPick).values({ id, playerId, gameId, teamId }).run()
}

async function invalidatePick(id: string, reason: string): Promise<void> {
  await db
    .update(dbPick)
    .set({ invalidatedAt: new Date('2026-11-19T15:50:00Z'), invalidatedReason: reason })
    .where(eq(dbPick.id, id))
    .run()
}

async function picksFor(playerId: string, gameId: string) {
  return db
    .select()
    .from(dbPick)
    .where(and(eq(dbPick.playerId, playerId), eq(dbPick.gameId, gameId)))
}

/** Collects an error's message plus its whole cause chain into one string. */
function errorChain(error: unknown): string {
  const parts: Array<string> = []
  let current: unknown = error
  while (current instanceof Error) {
    parts.push(current.message)
    current = (current as Error & { cause?: unknown }).cause
  }
  return parts.join('\n')
}

/** Expects the write to be rejected by a UNIQUE constraint somewhere in the error chain. */
async function expectUniqueRejection(write: Promise<unknown>): Promise<void> {
  const error = await write.then(
    () => {
      throw new Error('expected the write to be rejected, but it succeeded')
    },
    (e: unknown) => e,
  )
  expect(errorChain(error)).toMatch(/UNIQUE constraint failed/i)
}

describe('pick revision integrity', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-pick-integrity-'))
    const url = `file:${join(tmpDir, 'pick-integrity.db')}`

    await pushSchema(url)

    client = createClient({ url })
    db = drizzle({ client })

    await db
      .insert(dbUser)
      .values([
        { id: 'u1', displayName: 'One' },
        { id: 'u2', displayName: 'Two' },
        { id: 'u3', displayName: 'Three' },
      ])
      .run()
    await db
      .insert(dbLeague)
      .values({ id: 'league-1', name: 'Pick integrity league', createdBy: 'u1' })
      .run()
    await db
      .insert(dbPlayer)
      .values([
        { id: 'league-1:u1', leagueId: 'league-1', userId: 'u1' },
        { id: 'league-1:u2', leagueId: 'league-1', userId: 'u2' },
        { id: 'league-1:u3', leagueId: 'league-1', userId: 'u3' },
      ])
      .run()
    await db
      .insert(dbRefTeam)
      .values([
        { id: 'TAA', name: 'TAA', fullName: 'Team A' },
        { id: 'TBB', name: 'TBB', fullName: 'Team B' },
      ])
      .run()
    await db
      .insert(dbRefGame)
      .values([
        { id: 'g1', season: 2026 },
        { id: 'g2', season: 2026 },
        { id: 'g3', season: 2026 },
      ])
      .run()
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  test('rejects a second Current Pick for the same Player and Game', async () => {
    await insertPick('dup-1', 'league-1:u1', 'g1', 'TAA')
    await expectUniqueRejection(insertPick('dup-2', 'league-1:u1', 'g1', 'TBB'))
  })

  test('frees the slot for a replacement Current Pick once the previous Pick is Invalidated', async () => {
    await insertPick('swap-1', 'league-1:u1', 'g2', 'TAA')
    await invalidatePick('swap-1', 'player_changed_pick')
    await insertPick('swap-2', 'league-1:u1', 'g2', 'TBB')

    const rows = await picksFor('league-1:u1', 'g2')
    const current = rows.filter((row) => row.invalidatedAt === null)
    expect(current).toHaveLength(1)
    expect(current[0]?.id).toBe('swap-2')
  })

  test('lets Invalidated revisions accumulate freely as Pick History', async () => {
    await insertPick('hist-1', 'league-1:u2', 'g1', 'TAA')
    await invalidatePick('hist-1', 'player_changed_pick')
    await insertPick('hist-2', 'league-1:u2', 'g1', 'TBB')
    await invalidatePick('hist-2', 'admin_changed_pick')
    await insertPick('hist-3', 'league-1:u2', 'g1', 'TAA')

    const history = (await picksFor('league-1:u2', 'g1')).toSorted((a, b) =>
      a.id.localeCompare(b.id),
    )
    expect(history).toHaveLength(3)
    expect(history[0]?.invalidatedAt).not.toBeNull()
    expect(history[0]?.invalidatedReason).toBe('player_changed_pick')
    expect(history[1]?.invalidatedAt).not.toBeNull()
    expect(history[1]?.invalidatedReason).toBe('admin_changed_pick')
    expect(history[2]?.invalidatedAt).toBeNull()
    expect(history[2]?.invalidatedReason).toBeNull()
  })

  test('still permits Current Picks for other Player and Game pairs', async () => {
    await insertPick('pair-1', 'league-1:u1', 'g3', 'TAA')
    await insertPick('pair-2', 'league-1:u3', 'g1', 'TBB')
    await insertPick('pair-3', 'league-1:u3', 'g3', 'TAA')

    const current = await picksFor('league-1:u3', 'g3')
    expect(current).toHaveLength(1)
    expect(current[0]?.teamId).toBe('TAA')
  })
})
