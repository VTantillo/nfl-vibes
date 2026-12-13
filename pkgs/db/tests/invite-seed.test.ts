import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient } from '@libsql/client'
import type { Client } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'

import { dbPlayer, dbUser, dbUserSession } from '../src/db/schema'

const pkgRoot = join(import.meta.dir, '..')

let tmpDir: string
let client: Client
let db: ReturnType<typeof drizzle>
let seedStdout: string

async function runScript(script: string, url: string, extraEnv?: Record<string, string>) {
  const proc = Bun.spawn([process.execPath, 'run', script], {
    cwd: pkgRoot,
    env: { ...process.env, DATABASE_URL: url, ...extraEnv },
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

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function decodeBase64Url(value: string): string {
  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
  return Buffer.from(padded, 'base64').toString('utf8')
}

describe('launch invite seeding', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-invite-seed-'))
    const url = `file:${join(tmpDir, 'invite-seed.db')}`

    await runScript('db:push', url)
    seedStdout = await runScript('db:seed', url, {
      INVITE_SEED_SECRET: 'test-invite-seed-secret',
    })

    client = createClient({ url })
    db = drizzle({ client })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  test('prints five opaque locator-plus-secret Invite Links and stores only secret SHA-256 hashes', async () => {
    const matches = [...seedStdout.matchAll(/\/join\/([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/g)]
    expect(matches).toHaveLength(5)

    const players = await db.select().from(dbPlayer)
    const users = await db.select().from(dbUser)
    expect(players).toHaveLength(5)
    expect(users).toHaveLength(5)

    const playerById = new Map(players.map((p) => [p.id, p]))
    const seenPlayerIds = new Set<string>()

    for (const match of matches) {
      const [rawUrl, locator, secret] = match
      const decodedPlayerId = decodeBase64Url(locator!)
      seenPlayerIds.add(decodedPlayerId)

      const player = playerById.get(decodedPlayerId)
      expect(player).toBeDefined()
      expect(player?.inviteTokenHash).toBe(await sha256Hex(secret!))
      expect(player?.inviteTokenHash).not.toContain(secret!)
      expect(player?.inviteTokenHash).not.toContain(rawUrl)
    }

    expect(seenPlayerIds.size).toBe(5)
    const sessions = await db.select().from(dbUserSession)
    expect(sessions).toHaveLength(0)
  })
})
