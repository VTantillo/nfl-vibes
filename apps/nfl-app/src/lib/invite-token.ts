const BASE64URL_SEGMENT = /^[A-Za-z0-9_-]+$/

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToUtf8(segment: string): string | null {
  if (!BASE64URL_SEGMENT.test(segment)) return null
  const padded =
    segment.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (segment.length % 4)) % 4)
  try {
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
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

export function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

export async function createInviteToken(playerId: string): Promise<{
  token: string
  secretHash: string
}> {
  const locator = bytesToBase64Url(new TextEncoder().encode(playerId))
  const secret = generateRandomSecret(32)
  const secretHash = await sha256Hex(secret)
  return {
    token: `${locator}.${secret}`,
    secretHash,
  }
}

export function parseInviteToken(rawToken: string): { playerId: string; secret: string } | null {
  const parts = rawToken.split('.')
  if (parts.length !== 2) return null

  const [locator, secret] = parts
  if (!locator || !secret || !BASE64URL_SEGMENT.test(secret)) return null

  const playerId = base64UrlToUtf8(locator)
  if (!playerId) return null

  return { playerId, secret }
}
