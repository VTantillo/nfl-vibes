import { join } from 'node:path'

import type { Client } from '@libsql/client'

import { createInviteToken } from '../../src/lib/invite-token'

const dbPkgRoot = join(import.meta.dir, '..', '..', '..', '..', 'pkgs', 'db')

export async function pushSchema(url: string): Promise<void> {
  const proc = Bun.spawn([process.execPath, 'run', 'db:push'], {
    cwd: dbPkgRoot,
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
    throw new Error(`db:push failed (exit ${exitCode})\nstdout:\n${stdout}\nstderr:\n${stderr}`)
  }
}

export async function seedLaunchFixture(db: Client) {
  await db.execute('DELETE FROM pick')
  await db.execute('DELETE FROM player')
  await db.execute('DELETE FROM league')
  await db.execute('DELETE FROM user_session')
  await db.execute('DELETE FROM user')

  await db.execute({
    sql: `INSERT INTO user (id, display_name, is_admin) VALUES
      ('u-vic', 'Vic', 0),
      ('u-jesse', 'Jesse', 0)`,
    args: [],
  })
  await db.execute({
    sql: `INSERT INTO league (id, name, created_by) VALUES ('lg-1', 'Manning men', 'u-vic')`,
    args: [],
  })

  const vicInvite = await createInviteToken('lg-1:u-vic')
  const jesseInvite = await createInviteToken('lg-1:u-jesse')

  await db.execute({
    sql: `INSERT INTO player (id, league_id, user_id, invite_token_hash) VALUES
      ('lg-1:u-vic', 'lg-1', 'u-vic', ?),
      ('lg-1:u-jesse', 'lg-1', 'u-jesse', ?)`,
    args: [vicInvite.secretHash, jesseInvite.secretHash],
  })

  return { vicInvite, jesseInvite }
}
