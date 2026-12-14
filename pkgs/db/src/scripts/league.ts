import { readFileSync } from 'node:fs'

import { ulid } from 'ulid'

import type { NewLeague, NewPick, NewPlayer, NewUser } from '../db/schema'

export type LaunchUserSlug = 'vic' | 'jesse' | 'hector' | 'kane' | 'ale'

const LAUNCH_LEAGUE_ID = '01M9P2JCAVQJS1QHDW62Y2DAXG'
const LAUNCH_USER_IDS: Record<LaunchUserSlug, string> = {
  vic: '01M9P2JCAV5A20CYGC4ZSDBQ07',
  jesse: '01M9P2JCAV9Z1B4SPKC2TBARSK',
  hector: '01M9P2JCAV7BJHBCYGWZB9Q446',
  kane: '01M9P2JCAVHVSF694C46WK07EF',
  ale: '01M9P2JCAV51AATA7X22ZAV4GF',
}

const launchDisplayNames: Record<LaunchUserSlug, string> = {
  vic: 'Vic',
  jesse: 'Jesse',
  hector: 'Hector',
  kane: 'Kane',
  ale: 'Ale',
}

export const dbLaunchUsers: Record<LaunchUserSlug, NewUser> = {
  vic: { id: LAUNCH_USER_IDS.vic, displayName: launchDisplayNames.vic, isAdmin: true },
  jesse: { id: LAUNCH_USER_IDS.jesse, displayName: launchDisplayNames.jesse },
  hector: { id: LAUNCH_USER_IDS.hector, displayName: launchDisplayNames.hector },
  kane: { id: LAUNCH_USER_IDS.kane, displayName: launchDisplayNames.kane },
  ale: { id: LAUNCH_USER_IDS.ale, displayName: launchDisplayNames.ale },
}

export const launchUserSlugs = Object.keys(dbLaunchUsers) as Array<LaunchUserSlug>

export const dbOurLeague: NewLeague = {
  id: LAUNCH_LEAGUE_ID,
  name: "We goonin' now bois",
  createdBy: dbLaunchUsers.vic.id,
  currentSeason: 2026,
  currentWeek: 14,
  locksAt: new Date('2026-12-10T18:00:00.000Z'),
}

const getDbPlayerId = (slug: LaunchUserSlug) => `${dbOurLeague.id}:${dbLaunchUsers[slug].id}`

export const dbPlayers: Array<NewPlayer> = launchUserSlugs.map((slug) => ({
  id: getDbPlayerId(slug),
  leagueId: dbOurLeague.id,
  userId: dbLaunchUsers[slug].id,
}))

function parseCsvLine(line: string): Array<string> {
  const values: Array<string> = []
  let value = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]!

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        value += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      values.push(value)
      value = ''
    } else {
      value += char
    }
  }

  values.push(value)
  return values
}

export function makePickRows(): Array<NewPick> {
  const csv = readFileSync(new URL('./res/picks.csv', import.meta.url), 'utf8')
  const lines = csv.split(/\r?\n/).filter((line) => line.length > 0)
  const header = parseCsvLine(lines[0]!)

  const pickIndex = header.indexOf('pick')
  const playerIndex = header.indexOf('player_id')
  const gameIndex = header.indexOf('game_id')

  if (pickIndex === -1 || playerIndex === -1 || gameIndex === -1) {
    throw new Error('picks.csv is missing one of the pick, player_id or game_id columns')
  }

  return lines.slice(1).map((line) => {
    const row = parseCsvLine(line)
    const slug = row[playerIndex]! as LaunchUserSlug

    return {
      id: ulid(),
      playerId: getDbPlayerId(slug),
      gameId: row[gameIndex]!,
      teamId: row[pickIndex]!,
    }
  })
}
