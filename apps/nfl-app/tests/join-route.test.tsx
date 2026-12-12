import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { createClient, type Client } from '@libsql/client'
import { renderToString } from 'react-dom/server'

import { InviteEntryView } from '../src/components/invite-entry-view'
import { AUTH_COOKIE_NAME, buildAuthCookieOptions } from '../src/lib/auth-cookie'
import { handleJoinLoad, handleJoinSubmit } from '../src/lib/join-handlers'
import { loadLeagueSession } from '../src/lib/league-session'
import { pushSchema, seedLaunchFixture } from './helpers/db-fixture'

let tmpDir: string
let client: Client

describe('join route SSR and behavior', () => {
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

  test('server-renders fresh invite with League, Player, named display name input, and Enter League button', () => {
    const html = renderToString(
      <InviteEntryView
        state={{
          status: 'fresh',
          leagueId: 'lg-1',
          leagueName: 'Manning men',
          ownerName: 'Vic',
          playerId: 'lg-1:u-jesse',
          displayName: 'Jesse',
        }}
        onSubmit={async () => ({ status: 'entered', leagueId: 'lg-1' })}
      />,
    )

    expect(html).toContain('Manning men')
    expect(html).toContain('Vic')
    expect(html).toContain('Your display name')
    expect(html).toContain('value="Jesse"')
    expect(html).toContain('Enter League')
    expect(html).toContain('data-slot="field"')
    expect(html).toContain('data-slot="field-label"')
    expect(html).toContain('data-slot="input"')
    expect(html).toContain('data-slot="button"')
  })

  test('server-renders used-invite and invite-not-found states cleanly without credential leakage', () => {
    const usedHtml = renderToString(
      <InviteEntryView
        state={{ status: 'used', leagueName: 'Manning men', ownerName: 'Vic' }}
        onSubmit={async () => ({ status: 'not_found' })}
      />,
    )
    expect(usedHtml).toContain('This invite has already been used')
    expect(usedHtml).toContain('Vic')
    expect(usedHtml).not.toContain('Enter League')

    const notFoundHtml = renderToString(
      <InviteEntryView
        state={{ status: 'not_found' }}
        onSubmit={async () => ({ status: 'not_found' })}
      />,
    )
    expect(notFoundHtml).toContain('Invite not found')
    expect(notFoundHtml).not.toContain('Manning men')
    expect(notFoundHtml).not.toContain('Enter League')
  })

  test('full route flow: Enter sets httpOnly cookie, owning reopen redirects straight in, other browser sees used', async () => {
    const { jesseInvite } = await seedLaunchFixture(client)

    const initial = await handleJoinLoad(client, jesseInvite.token, undefined)
    expect(initial).toEqual({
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

    const cookies = new Map<
      string,
      { value: string; options: ReturnType<typeof buildAuthCookieOptions> }
    >()
    const submitResult = await handleJoinSubmit(
      client,
      { token: jesseInvite.token, displayName: 'Jesse' },
      {
        getAuthCookie: () => cookies.get(AUTH_COOKIE_NAME)?.value,
        setAuthCookie: (value) => {
          cookies.set(AUTH_COOKIE_NAME, { value, options: buildAuthCookieOptions(true) })
        },
      },
    )

    expect(submitResult).toEqual({ status: 'entered', leagueId: 'lg-1' })
    const issuedCookie = cookies.get(AUTH_COOKIE_NAME)
    expect(issuedCookie).toBeDefined()
    expect(issuedCookie?.options.httpOnly).toBe(true)
    expect(issuedCookie?.options.sameSite).toBe('lax')
    expect(issuedCookie?.options.path).toBe('/')
    expect(issuedCookie?.options.secure).toBe(true)

    const ownReopen = await handleJoinLoad(client, jesseInvite.token, issuedCookie?.value)
    expect(ownReopen).toEqual({
      kind: 'redirect',
      leagueId: 'lg-1',
    })

    const otherReopen = await handleJoinLoad(client, jesseInvite.token, undefined)
    expect(otherReopen).toEqual({
      kind: 'render',
      state: {
        status: 'used',
        leagueName: 'Manning men',
        ownerName: 'Vic',
      },
    })

    const leagueView = await loadLeagueSession(client, 'lg-1', issuedCookie?.value)
    expect(leagueView).toEqual({
      status: 'player',
      leagueId: 'lg-1',
      leagueName: 'Manning men',
      currentUser: {
        id: 'u-jesse',
        displayName: 'Jesse',
        isOwner: false,
      },
    })
  })
})
