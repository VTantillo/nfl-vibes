import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { enterViaInvite, resolveInvite } from '../src/lib/invite-entry'
import { createInviteToken, sha256Hex } from '../src/lib/invite-token'
import { loadLeagueSession } from '../src/lib/league-session'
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

  test('allows multiple devices to enter via the same Invite Link and keeps both sessions active', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const phoneEntered = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: '  Jesse M.  ',
      authCookie: undefined,
    })

    expect(phoneEntered.status).toBe('entered')
    if (phoneEntered.status !== 'entered') throw new Error('expected entered')
    expect(phoneEntered.leagueId).toBe('lg-1')
    expect(phoneEntered.setAuthCookie).toBeTruthy()

    const userRow = (
      await client.execute({
        sql: `SELECT display_name FROM user WHERE id = 'u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(userRow.display_name).toBe('Jesse M.')

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBe(jesseInvite.secretHash)

    // Same browser reopening the link redirects straight in
    const phoneReopen = await resolveInvite(client, jesseInvite.token, phoneEntered.setAuthCookie!)
    expect(phoneReopen).toEqual({
      status: 'already_entered_same_browser',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
    })

    // Second device (computer) sees the fresh join form with the updated display name
    const computerOpen = await resolveInvite(client, jesseInvite.token, undefined)
    expect(computerOpen).toEqual({
      status: 'fresh',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      ownerName: 'Vic',
      playerId: 'lg-1:u-jesse',
      displayName: 'Jesse M.',
    })

    const computerEntered = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: 'Jesse M.',
      authCookie: undefined,
    })
    expect(computerEntered.status).toBe('entered')
    if (computerEntered.status !== 'entered') throw new Error('expected entered')
    expect(computerEntered.setAuthCookie).toBeTruthy()
    expect(computerEntered.setAuthCookie).not.toBe(phoneEntered.setAuthCookie)

    // Both sessions exist in user_session (stored as SHA-256 hashes only)
    const sessions = (
      await client.execute({
        sql: `SELECT token_hash FROM user_session WHERE user_id = 'u-jesse'`,
        args: [],
      })
    ).rows.map((row) => String(row.token_hash))
    expect(sessions).toHaveLength(2)
    expect(sessions).toContain(await sha256Hex(phoneEntered.setAuthCookie!))
    expect(sessions).toContain(await sha256Hex(computerEntered.setAuthCookie!))
    expect(sessions).not.toContain(phoneEntered.setAuthCookie)
    expect(sessions).not.toContain(computerEntered.setAuthCookie)

    // Both devices remain signed in simultaneously
    const [phoneSession, computerSession] = await Promise.all([
      loadLeagueSession(client, 'lg-1', phoneEntered.setAuthCookie!),
      loadLeagueSession(client, 'lg-1', computerEntered.setAuthCookie!),
    ])
    expect(phoneSession.status).toBe('player')
    expect(computerSession.status).toBe('player')
  })

  test('reuses an existing same-User session without creating a duplicate session row', async () => {
    const existingCookie = 'existing-browser-secret-token'
    const existingHash = await sha256Hex(existingCookie)
    const freshReissue = await createInviteToken('lg-1:u-jesse')

    await client.execute({
      sql: `INSERT INTO user_session (id, user_id, token_hash) VALUES ('sess-1', 'u-jesse', ?)`,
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
        sql: `SELECT display_name FROM user WHERE id = 'u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(userRow.display_name).toBe('Jesse Updated')

    const sessions = (
      await client.execute({
        sql: `SELECT token_hash FROM user_session WHERE user_id = 'u-jesse'`,
        args: [],
      })
    ).rows
    expect(sessions).toHaveLength(1)
    expect(sessions[0]?.token_hash).toBe(existingHash)

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBe(freshReissue.secretHash)
  })

  test('concurrent submissions from two devices both succeed with distinct sessions', async () => {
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

    expect(first.status).toBe('entered')
    expect(second.status).toBe('entered')
    if (first.status !== 'entered' || second.status !== 'entered') {
      throw new Error('expected both to enter')
    }
    expect(first.setAuthCookie).toBeTruthy()
    expect(second.setAuthCookie).toBeTruthy()
    expect(first.setAuthCookie).not.toBe(second.setAuthCookie)

    const sessions = (
      await client.execute({
        sql: `SELECT token_hash FROM user_session WHERE user_id = 'u-jesse'`,
        args: [],
      })
    ).rows.map((row) => String(row.token_hash))
    expect(sessions).toHaveLength(2)
    expect(sessions).toContain(await sha256Hex(first.setAuthCookie!))
    expect(sessions).toContain(await sha256Hex(second.setAuthCookie!))
  })

  test('rejects stale secret or existing League Player without creating a session', async () => {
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

    const jesseSessions = (
      await client.execute({
        sql: `SELECT id FROM user_session WHERE user_id = 'u-jesse'`,
        args: [],
      })
    ).rows
    expect(jesseSessions).toHaveLength(0)

    const jessePlayer = (
      await client.execute({
        sql: `SELECT user_id, invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(jessePlayer.user_id).toBe('u-jesse')
    expect(jessePlayer.invite_token_hash).toBe(jesseInvite.secretHash)
  })

  test('rejects blank display name without creating a session', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const result = await enterViaInvite(client, {
      rawToken: jesseInvite.token,
      displayName: '   ',
      authCookie: undefined,
    })
    expect(result).toEqual({ status: 'invalid_name', message: 'Enter a display name.' })

    const sessions = (
      await client.execute({
        sql: `SELECT id FROM user_session WHERE user_id = 'u-jesse'`,
        args: [],
      })
    ).rows
    expect(sessions).toHaveLength(0)

    const playerRow = (
      await client.execute({
        sql: `SELECT invite_token_hash FROM player WHERE id = 'lg-1:u-jesse'`,
        args: [],
      })
    ).rows[0]!
    expect(playerRow.invite_token_hash).toBe(jesseInvite.secretHash)
  })
})
