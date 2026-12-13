const CROCKFORD_BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export const MAX_BUSY_RETRIES = 6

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
