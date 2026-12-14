import type { Transaction } from '@libsql/client'

import insertPickRevision from './queries/insert-pick-revision.sql'
import invalidatePickRevision from './queries/invalidate-pick-revision.sql'

const CROCKFORD_BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export const MAX_BUSY_RETRIES = 6

export type PickReplacementReason = 'player_changed_pick' | 'administrator_changed_pick'

export class PickWriteConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PickWriteConflictError'
  }
}

export function createUlid(timestampMs = Date.now()): string {
  let time = Math.max(0, Math.floor(timestampMs))
  let timePart = ''
  for (let i = 0; i < 10; i++) {
    timePart = CROCKFORD_BASE32[time % 32] + timePart
    time = Math.floor(time / 32)
  }

  const randomBytes = new Uint8Array(10)
  crypto.getRandomValues(randomBytes)
  let randPart = ''
  let buffer = 0
  let bits = 0
  for (const byte of randomBytes) {
    buffer = (buffer << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      randPart += CROCKFORD_BASE32[(buffer >>> bits) & 31]
    }
  }
  return timePart + randPart.slice(0, 16)
}

export function errorMatches(error: unknown, pattern: RegExp): boolean {
  let current: unknown = error
  while (current instanceof Error) {
    if (pattern.test(current.message)) return true
    current = (current as Error & { cause?: unknown }).cause
  }
  return false
}

export async function writePickRevisionInTx(
  tx: Transaction,
  input: {
    playerId: string
    gameId: string
    teamId: string
    expectedCurrentPickId: string | null
    existingCurrentPick: { pickId: string; teamId: string } | null
    replacementReason: PickReplacementReason
    savedAt: number
    ulidTimestampMs: number
    conflictLabel: string
  },
): Promise<{
  pickId: string
  action: 'noop' | 'inserted' | 'replaced'
}> {
  if (input.expectedCurrentPickId !== null) {
    if (
      input.existingCurrentPick &&
      input.existingCurrentPick.pickId === input.expectedCurrentPickId &&
      input.existingCurrentPick.teamId === input.teamId
    ) {
      return {
        pickId: input.existingCurrentPick.pickId,
        action: 'noop',
      }
    }

    const invalidated = await invalidatePickRevision.run(tx, {
      invalidated_at: input.savedAt,
      invalidated_reason: input.replacementReason,
      pick_id: input.expectedCurrentPickId,
      player_id: input.playerId,
      game_id: input.gameId,
    })

    if (!invalidated) {
      throw new PickWriteConflictError(
        `Pick for ${input.conflictLabel} changed in another session. Refresh and try again.`,
      )
    }
  }

  const newPickId = createUlid(input.ulidTimestampMs)
  const insertRes = await insertPickRevision.try(tx, {
    id: newPickId,
    player_id: input.playerId,
    game_id: input.gameId,
    team_id: input.teamId,
    created_at: input.savedAt,
  })

  if (insertRes.error) {
    if (insertRes.error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new PickWriteConflictError(
        `Conflicting Pick write for ${input.conflictLabel}. Refresh and try again.`,
      )
    }
    throw insertRes.error
  }

  return {
    pickId: newPickId,
    action: input.expectedCurrentPickId !== null ? 'replaced' : 'inserted',
  }
}
