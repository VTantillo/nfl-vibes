import { getCookie, getRequestProtocol, setCookie } from '@tanstack/react-start/server'

export const AUTH_COOKIE_NAME = 'nfl_vibes_auth'

const FOUR_HUNDRED_DAYS_SECONDS = 60 * 60 * 24 * 400

export function buildAuthCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge: FOUR_HUNDRED_DAYS_SECONDS,
  }
}

export function readAuthCookie(): string | undefined {
  return getCookie(AUTH_COOKIE_NAME)
}

export function writeAuthCookie(token: string): void {
  const secure = getRequestProtocol() === 'https' || process.env.NODE_ENV === 'production'
  setCookie(AUTH_COOKIE_NAME, token, buildAuthCookieOptions(secure))
}
