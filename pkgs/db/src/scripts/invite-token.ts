function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function generateRandomSecret(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return bytesToBase64Url(bytes)
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function deriveDeterministicSecret(seedSecret: string, playerId: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(seedSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`invite:${playerId}`))
  return bytesToBase64Url(new Uint8Array(signature))
}

export async function createInviteToken(
  playerId: string,
  seedSecret?: string,
): Promise<{
  token: string
  secretHash: string
}> {
  const locator = bytesToBase64Url(new TextEncoder().encode(playerId))
  const secret = seedSecret
    ? await deriveDeterministicSecret(seedSecret, playerId)
    : generateRandomSecret(32)
  const secretHash = await sha256Hex(secret)
  return {
    token: `${locator}.${secret}`,
    secretHash,
  }
}
