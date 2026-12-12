import type { Client } from '@libsql/client'

import { enterViaInvite, resolveInvite, type ResolveInviteResult } from './invite-entry'

export type JoinRenderState = Exclude<
  ResolveInviteResult,
  { status: 'already_entered_same_browser' }
>

export type JoinLoadResult =
  | { kind: 'redirect'; leagueId: string }
  | { kind: 'render'; state: JoinRenderState }

export type JoinSubmitResponse =
  | { status: 'entered'; leagueId: string }
  | { status: 'used'; leagueName: string; ownerName: string }
  | { status: 'not_found' }
  | { status: 'already_player'; leagueId: string; leagueName: string }
  | { status: 'invalid_name'; message: string }

export async function handleJoinLoad(
  db: Client,
  rawToken: string,
  authCookie: string | undefined,
): Promise<JoinLoadResult> {
  const resolved = await resolveInvite(db, rawToken, authCookie)
  if (resolved.status === 'already_entered_same_browser') {
    return { kind: 'redirect', leagueId: resolved.leagueId }
  }
  return { kind: 'render', state: resolved }
}

export async function handleJoinSubmit(
  db: Client,
  input: { token: string; displayName: string },
  cookies: {
    getAuthCookie: () => string | undefined
    setAuthCookie: (value: string) => void
  },
): Promise<JoinSubmitResponse> {
  const result = await enterViaInvite(db, {
    rawToken: input.token,
    displayName: input.displayName,
    authCookie: cookies.getAuthCookie(),
  })

  if (result.status === 'entered') {
    if (result.setAuthCookie) {
      cookies.setAuthCookie(result.setAuthCookie)
    }
    return { status: 'entered', leagueId: result.leagueId }
  }

  if (result.status === 'already_entered_same_browser') {
    return { status: 'entered', leagueId: result.leagueId }
  }

  return result
}
