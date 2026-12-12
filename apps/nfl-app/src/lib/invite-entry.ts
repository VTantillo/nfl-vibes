import type { Client, Transaction } from '@libsql/client'

import {
  constantTimeEqualHex,
  generateRandomSecret,
  parseInviteToken,
  sha256Hex,
} from './invite-token'
import bindUserCredential from './queries/bind-user-credential.sql'
import consumePlayerInvite from './queries/consume-player-invite.sql'
import getLeaguePlayerByUser from './queries/get-league-player-by-user.sql'
import getPlayerInvite from './queries/get-player-invite.sql'
import getUserByAuthHash from './queries/get-user-by-auth-hash.sql'
import updateUserDisplayName from './queries/update-user-display-name.sql'

export type ResolveInviteResult =
  | {
      status: 'fresh'
      leagueId: string
      leagueName: string
      ownerName: string
      playerId: string
      displayName: string
    }
  | {
      status: 'already_entered_same_browser'
      leagueId: string
      leagueName: string
    }
  | {
      status: 'used'
      leagueName: string
      ownerName: string
    }
  | {
      status: 'not_found'
    }

export type EnterViaInviteResult =
  | {
      status: 'entered'
      leagueId: string
      setAuthCookie: string | null
    }
  | {
      status: 'already_entered_same_browser'
      leagueId: string
    }
  | {
      status: 'used'
      leagueName: string
      ownerName: string
    }
  | {
      status: 'not_found'
    }
  | {
      status: 'already_player'
      leagueId: string
      leagueName: string
    }
  | {
      status: 'invalid_name'
      message: string
    }

const MAX_DISPLAY_NAME_LENGTH = 60
const MAX_BUSY_RETRIES = 6

function errorMatches(error: unknown, pattern: RegExp): boolean {
  let current: unknown = error
  while (current instanceof Error) {
    if (pattern.test(current.message)) return true
    current = (current as Error & { cause?: unknown }).cause
  }
  return false
}

async function resolveStaleOutcome(
  db: Client,
  rawToken: string,
  authCookie: string | undefined,
  onFresh?: 'already_player',
): Promise<EnterViaInviteResult> {
  const latest = await resolveInvite(db, rawToken, authCookie)
  if (latest.status === 'already_entered_same_browser') {
    return { status: 'already_entered_same_browser', leagueId: latest.leagueId }
  }
  if (latest.status === 'used') {
    return { status: 'used', leagueName: latest.leagueName, ownerName: latest.ownerName }
  }
  if (latest.status === 'fresh' && onFresh === 'already_player') {
    return { status: 'already_player', leagueId: latest.leagueId, leagueName: latest.leagueName }
  }
  return { status: 'not_found' }
}

export async function resolveInvite(
  db: Client,
  rawToken: string,
  authCookie: string | undefined,
): Promise<ResolveInviteResult> {
  const parsed = parseInviteToken(rawToken)
  if (!parsed) return { status: 'not_found' }

  const player = await getPlayerInvite.run(db, { player_id: parsed.playerId })
  if (!player) return { status: 'not_found' }

  const secretHash = await sha256Hex(parsed.secret)
  if (
    player.invite_token_hash !== null &&
    constantTimeEqualHex(player.invite_token_hash, secretHash)
  ) {
    return {
      status: 'fresh',
      leagueId: player.league_id,
      leagueName: player.league_name,
      ownerName: player.owner_name,
      playerId: player.player_id,
      displayName: player.display_name,
    }
  }

  if (authCookie) {
    const authHash = await sha256Hex(authCookie)
    const currentUser = await getUserByAuthHash.run(db, { auth_token_hash: authHash })
    if (currentUser?.id === player.user_id) {
      return {
        status: 'already_entered_same_browser',
        leagueId: player.league_id,
        leagueName: player.league_name,
      }
    }
  }

  return {
    status: 'used',
    leagueName: player.league_name,
    ownerName: player.owner_name,
  }
}

export async function enterViaInvite(
  db: Client,
  input: {
    rawToken: string
    displayName: string
    authCookie: string | undefined
  },
): Promise<EnterViaInviteResult> {
  const trimmedName = input.displayName.trim()
  if (trimmedName.length === 0) {
    return { status: 'invalid_name', message: 'Enter a display name.' }
  }
  if (trimmedName.length > MAX_DISPLAY_NAME_LENGTH) {
    return {
      status: 'invalid_name',
      message: `Display name must be ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`,
    }
  }

  const parsed = parseInviteToken(input.rawToken)
  if (!parsed) return { status: 'not_found' }

  const expectedInviteHash = await sha256Hex(parsed.secret)
  const cookieAuthHash = input.authCookie ? await sha256Hex(input.authCookie) : null

  for (let attempt = 0; attempt <= MAX_BUSY_RETRIES; attempt++) {
    let tx: Transaction | null = null
    try {
      tx = await db.transaction('write')

      const player = await getPlayerInvite.run(tx, { player_id: parsed.playerId })
      if (!player) {
        await tx.rollback()
        return { status: 'not_found' }
      }

      const currentUser = cookieAuthHash
        ? await getUserByAuthHash.run(tx, { auth_token_hash: cookieAuthHash })
        : null
      const currentUserId = currentUser?.id ?? null

      if (
        player.invite_token_hash === null ||
        !constantTimeEqualHex(player.invite_token_hash, expectedInviteHash)
      ) {
        await tx.rollback()
        if (currentUserId === player.user_id) {
          return { status: 'already_entered_same_browser', leagueId: player.league_id }
        }
        return { status: 'used', leagueName: player.league_name, ownerName: player.owner_name }
      }

      if (currentUserId === player.user_id) {
        const consumed = await consumePlayerInvite.run(tx, {
          player_id: player.player_id,
          expected_invite_hash: expectedInviteHash,
        })
        if (!consumed) {
          await tx.rollback()
          return resolveStaleOutcome(db, input.rawToken, input.authCookie)
        }

        await updateUserDisplayName.run(tx, {
          display_name: trimmedName,
          user_id: player.user_id,
        })
        await tx.commit()
        return { status: 'entered', leagueId: player.league_id, setAuthCookie: null }
      }

      if (currentUserId !== null && player.user_auth_token_hash === null) {
        const existingPlayer = await getLeaguePlayerByUser.run(tx, {
          league_id: player.league_id,
          user_id: currentUserId,
        })
        if (existingPlayer) {
          await tx.rollback()
          return {
            status: 'already_player',
            leagueId: player.league_id,
            leagueName: player.league_name,
          }
        }
      }

      const rawCredential = generateRandomSecret(32)
      const credentialHash = await sha256Hex(rawCredential)

      const consumed = await consumePlayerInvite.run(tx, {
        player_id: player.player_id,
        expected_invite_hash: expectedInviteHash,
      })
      if (!consumed) {
        await tx.rollback()
        return resolveStaleOutcome(db, input.rawToken, input.authCookie)
      }

      await bindUserCredential.run(tx, {
        display_name: trimmedName,
        auth_token_hash: credentialHash,
        user_id: player.user_id,
      })

      await tx.commit()
      return { status: 'entered', leagueId: player.league_id, setAuthCookie: rawCredential }
    } catch (error) {
      if (tx && !tx.closed) {
        await tx.rollback().catch(() => {})
      }
      if (
        errorMatches(
          error,
          /SQLITE_BUSY|database is locked|cannot start a transaction within a transaction/i,
        ) &&
        attempt < MAX_BUSY_RETRIES
      ) {
        await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)))
        continue
      }
      if (errorMatches(error, /UNIQUE constraint failed|SQLITE_CONSTRAINT/i)) {
        return resolveStaleOutcome(db, input.rawToken, input.authCookie, 'already_player')
      }
      throw error
    }
  }

  return resolveStaleOutcome(db, input.rawToken, input.authCookie)
}
