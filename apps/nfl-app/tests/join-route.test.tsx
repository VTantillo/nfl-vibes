import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'

import { AUTH_COOKIE_NAME, buildAuthCookieOptions } from '../src/lib/auth-cookie'
import { handleJoinLoad, handleJoinSubmit } from '../src/lib/join-handlers'
import { loadLeagueSession } from '../src/lib/league-session'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

let tmpDir: string
let client: Client

describe('join route behavior', () => {
  beforeAll(async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'nfl-vibes-join-route-'))
    const url = `file:${join(tmpDir, 'join-route.db')}`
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

  test('full route flow: phone and computer can both enter via the same Invite Link and stay signed in', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const phoneLoad = await handleJoinLoad(client, jesseInvite.token, undefined)
    expect(phoneLoad).toEqual({
      kind: 'render',
      state: {
        status: 'fresh',
        leagueId: 'lg-1',
        leagueName: 'Manning men',
        ownerName: 'Vic',
        playerId: 'lg-1:u-jesse',
        displayName: 'Jesse',
      },
    })

    const phoneCookies = new Map<
      string,
      { value: string; options: ReturnType<typeof buildAuthCookieOptions> }
    >()
    const phoneSubmit = await handleJoinSubmit(
      client,
      { token: jesseInvite.token, displayName: 'Jesse' },
      {
        getAuthCookie: () => phoneCookies.get(AUTH_COOKIE_NAME)?.value,
        setAuthCookie: (value) => {
          phoneCookies.set(AUTH_COOKIE_NAME, { value, options: buildAuthCookieOptions(true) })
        },
      },
    )

    expect(phoneSubmit).toEqual({ status: 'entered', leagueId: 'lg-1' })
    const phoneCookie = phoneCookies.get(AUTH_COOKIE_NAME)
    expect(phoneCookie).toBeDefined()
    expect(phoneCookie?.options.httpOnly).toBe(true)
    expect(phoneCookie?.options.sameSite).toBe('lax')
    expect(phoneCookie?.options.path).toBe('/')
    expect(phoneCookie?.options.secure).toBe(true)

    // Same browser (phone) reopening the link redirects straight to the league
    const phoneReopen = await handleJoinLoad(client, jesseInvite.token, phoneCookie?.value)
    expect(phoneReopen).toEqual({
      kind: 'redirect',
      leagueId: 'lg-1',
    })

    // Second browser (computer) opening the same link gets the join form and its own session
    const computerLoad = await handleJoinLoad(client, jesseInvite.token, undefined)
    expect(computerLoad).toEqual({
      kind: 'render',
      state: {
        status: 'fresh',
        leagueId: 'lg-1',
        leagueName: 'Manning men',
        ownerName: 'Vic',
        playerId: 'lg-1:u-jesse',
        displayName: 'Jesse',
      },
    })

    const computerCookies = new Map<string, string>()
    const computerSubmit = await handleJoinSubmit(
      client,
      { token: jesseInvite.token, displayName: 'Jesse' },
      {
        getAuthCookie: () => computerCookies.get(AUTH_COOKIE_NAME),
        setAuthCookie: (value) => {
          computerCookies.set(AUTH_COOKIE_NAME, value)
        },
      },
    )
    expect(computerSubmit).toEqual({ status: 'entered', leagueId: 'lg-1' })
    const computerCookie = computerCookies.get(AUTH_COOKIE_NAME)
    expect(computerCookie).toBeDefined()
    expect(computerCookie).not.toBe(phoneCookie?.value)

    // Both phone and computer sessions are active simultaneously
    const [phoneLeagueView, computerLeagueView] = await Promise.all([
      loadLeagueSession(client, undefined, phoneCookie?.value),
      loadLeagueSession(client, undefined, computerCookie),
    ])
    const expectedView = {
      status: 'player' as const,
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      currentUser: {
        id: 'u-jesse',
        displayName: 'Jesse',
        isOwner: false,
      },
    }
    expect(phoneLeagueView).toEqual(expectedView)
    expect(computerLeagueView).toEqual(expectedView)
  })
})
