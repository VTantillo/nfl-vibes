import { readFileSync } from 'node:fs'

import { ulid } from 'ulid'

import type { NewLeague, NewPick, NewPlayer } from '../db/schema'

export const dbOurLeague: NewLeague = {
  id: ulid(),
  name: 'Manning men',
}

export const dbPlayers: Array<NewPlayer> = [
  {
    id: 'vic',
    name: 'Vic',
    leagueId: dbOurLeague.id,
  },
  {
    id: 'jesse',
    name: 'Jesse',
    leagueId: dbOurLeague.id,
  },
  {
    id: 'hector',
    name: 'Hector',
    leagueId: dbOurLeague.id,
  },
  {
    id: 'kane',
    name: 'Kane',
    leagueId: dbOurLeague.id,
  },
  {
    id: 'ale',
    name: 'Ale',
    leagueId: dbOurLeague.id,
  },
]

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

    return {
      id: ulid(),
      playerId: row[playerIndex]!,
      gameId: row[gameIndex]!,
      teamId: row[pickIndex]!,
    }
  })
}
