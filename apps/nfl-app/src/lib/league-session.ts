import type { Client } from '@libsql/client'

import { sha256Hex } from './invite-token'
import getLeagueSession from './queries/get-league-session.sql'
import getUserLeagueSession from './queries/get-user-league-session.sql'

export type LeagueSessionResult =
  | {
      status: 'player'
      leagueId: string
      leagueName: string
      currentUser: {
        id: string
        displayName: string
        isOwner: boolean
      }
    }
  | {
      status: 'unauthorized'
    }

export async function loadLeagueSession(
  db: Client,
  leagueId: string | undefined,
  authCookie: string | undefined,
): Promise<LeagueSessionResult> {
  if (!authCookie) return { status: 'unauthorized' }

  const authHash = await sha256Hex(authCookie)
  const playerRow = leagueId
    ? await getLeagueSession.run(db, {
        auth_token_hash: authHash,
        league_id: leagueId,
      })
    : await getUserLeagueSession.run(db, {
        auth_token_hash: authHash,
      })

  if (!playerRow) return { status: 'unauthorized' }

  return {
    status: 'player',
    leagueId: playerRow.league_id,
    leagueName: playerRow.league_name,
    currentUser: {
      id: playerRow.user_id,
      displayName: playerRow.display_name,
      isOwner: playerRow.user_id === playerRow.owner_id,
    },
  }
}
