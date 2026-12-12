import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { enterViaInvite, resolveInvite } from '../src/lib/invite-entry'
import { createInviteToken, sha256Hex } from '../src/lib/invite-token'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

let tmpDir: string
let client: Client

describe('invite entry resolution', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-invite-entry-'))
    const url = `file:${join(tmpDir, 'invite-entry.db')}`
    await pushSchema(url)
    client = createClient({ url })
  }, 120_000)

  afterAll(() => {
    client.close()
    rmSync(tmpDir, { recursive: true, force: true })
  })

  beforeEach(async () => {
    await seedLaunchFixture(client)
  })

  test('resolves a fresh locator-plus-secret Invite Link with League, Owner, and editable Player name', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const result = await resolveInvite(client, jesseInvite.token, undefined)

    expect(result).toEqual({
      status: 'fresh',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      ownerName: 'Vic',
      playerId: 'lg-1:u-jesse',
      displayName: 'Jesse',
    })
  })

  test('returns not_found for malformed or unknown locators without revealing credential details', async () => {
    const unknownInvite = await createInviteToken('lg-1:u-missing')

    for (const badToken of [
      '',
      'not-a-token',
      'a.b.c',
      '.secret',
      'locator.',
      '!!!.secret',
      unknownInvite.token,
    ]) {
      const result = await resolveInvite(client, badToken, undefined)
      expect(result).toEqual({ status: 'not_found' })
    }
  })

  test('cookie-less Enter binds placeholder User, stores only SHA-256 hash, updates display name, and consumes invite', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const entered = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: '  Jesse M.  ',
      authCookie: undefined,
    })

    expect(entered.status).toBe('entered')
    if (entered.status !== 'entered') throw new Error('expected entered')
    expect(entered.leagueId).toBe('lg-1')
    expect(entered.setAuthCookie).toBeTruthy()

    const userRow = (
      await client.execute({
        sql: `SELECT display_name, auth_token_hash FROM user WHERE id = 'u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(userRow.display_name).toBe('Jesse M.')
    expect(userRow.auth_token_hash).toBe(await sha256Hex(entered.setAuthCookie!))
    expect(userRow.auth_token_hash).not.toBe(entered.setAuthCookie)

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBeNull()

    const ownReopen = await resolveInvite(client, jesseInvite.token, entered.setAuthCookie!)
    expect(ownReopen).toEqual({
      status: 'already_entered_same_browser',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
    })

    const otherBrowserReopen = await resolveInvite(client, jesseInvite.token, undefined)
    expect(otherBrowserReopen).toEqual({
      status: 'used',
      leagueName: 'Manning men',
      ownerName: 'Vic',
    })
  })

  test('reuses an existing same-User credential without rotating auth_token_hash', async () => {
    const existingCookie = 'existing-browser-secret-token'
    const existingHash = await sha256Hex(existingCookie)
    const freshReissue = await createInviteToken('lg-1:u-jesse')

    await client.execute({
      sql: `UPDATE user SET auth_token_hash = ? WHERE id = 'u-jesse'`,
      args: [existingHash],
    })
    await client.execute({
      sql: `UPDATE player SET invite_token_hash = ? WHERE id = 'lg-1:u-jesse'`,
      args: [freshReissue.secretHash],
    })

    const result = await enterViaInvite(client, {
      rawToken: freshReissue.token,
      displayName: 'Jesse Updated',
      authCookie: existingCookie,
    })

    expect(result).toEqual({
      status: 'entered',
      leagueId: 'lg-1',
      setAuthCookie: null,
    })

    const userRow = (
      await client.execute({
        sql: `SELECT display_name, auth_token_hash FROM user WHERE id = 'u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(userRow.display_name).toBe('Jesse Updated')
    expect(userRow.auth_token_hash).toBe(existingHash)

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBeNull()
  })

  test('concurrent double submission allows only one atomic binding with no partial state', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const [first, second] = await Promise.all([
      enterViaInvite(client, {
        rawToken: jesseInvite.token,
        displayName: 'Jesse One',
        authCookie: undefined,
      }),
      enterViaInvite(client, {
        rawToken: jesseInvite.token,
        displayName: 'Jesse Two',
        authCookie: undefined,
      }),
    ])

    const statuses = [first.status, second.status].toSorted()
    expect(statuses).toEqual(['entered', 'used'])

    const winner = first.status === 'entered' ? first : second
    if (winner.status !== 'entered') throw new Error('expected one winner')

    const userRow = (
      await client.execute({
        sql: `SELECT display_name, auth_token_hash FROM user WHERE id = 'u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(userRow.auth_token_hash).toBe(await sha256Hex(winner.setAuthCookie!))

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBeNull()
  })

  test('rejects stale secret or existing League Player without writing partial state', async () => {
    const { vicInvite, jesseInvite } = await seedLaunchFixture(client)

    const staleSecretToken = `${jesseInvite.token.split('.')[0]}.wrong-secret-value`
    const staleResult = await enterViaInvite(client, {
      rawToken: staleSecretToken,
      displayName: 'Stale Attempt',
      authCookie: undefined,
    })
    expect(staleResult).toEqual({
      status: 'used',
      leagueName: 'Manning men',
      ownerName: 'Vic',
    })

    const vicEntered = await enterViaInvite(client, {
      rawToken: vicInvite.token,
      displayName: 'Vic',
      authCookie: undefined,
    })
    if (vicEntered.status !== 'entered' || !vicEntered.setAuthCookie) {
      throw new Error('expected Vic to enter')
    }

    const dupPlayer = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: 'Vic Trying Jesse Link',
      authCookie: vicEntered.setAuthCookie,
    })
    expect(dupPlayer).toEqual({
      status: 'already_player',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
    })

    const jessePlayer = (
      await client.execute({
        sql: `SELECT user_id, invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(jessePlayer.user_id).toBe('u-jesse')
    expect(jessePlayer.invite_token_hash).toBe(jesseInvite.secretHash)
  })

  test('rejects blank display name without consuming the invite', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const result = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: '   ',
      authCookie: undefined,
    })
    expect(result).toEqual({ status: 'invalid_name', message: 'Enter a display name.' })

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBe(jesseInvite.secretHash)
  })
})
