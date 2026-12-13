const NY_TIME_ZONE = 'America/New_York'

const nyDateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: NY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const WEEKDAY_TO_THURSDAY_OFFSET: Record<string, number> = {
  Thu: 0,
  Fri: -1,
  Sat: -2,
  Sun: -3,
  Mon: -4,
  Tue: -5,
  Wed: 1,
}

type CivilDateTime = {
  year: number
  month: number
  day: number
  weekday: string
  hour: number
  minute: number
  second: number
}

function getNewYorkParts(utcMs: number): CivilDateTime {
  const parts = nyDateTimeFormatter.formatToParts(new Date(utcMs))
  let year = 0
  let month = 0
  let day = 0
  let weekday = ''
  let hour = 0
  let minute = 0
  let second = 0

  for (const part of parts) {
    switch (part.type) {
      case 'year':
        year = Number(part.value)
        break
      case 'month':
        month = Number(part.value)
        break
      case 'day':
        day = Number(part.value)
        break
      case 'weekday':
        weekday = part.value
        break
      case 'hour':
        hour = Number(part.value) % 24
        break
      case 'minute':
        minute = Number(part.value)
        break
      case 'second':
        second = Number(part.value)
        break
    }
  }

  return { year, month, day, weekday, hour, minute, second }
}

function newYorkWallTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, second)
  let utcMs = targetAsUtc

  // Two passes resolve the exact UTC instant even near DST transitions.
  for (let i = 0; i < 2; i++) {
    const local = getNewYorkParts(utcMs)
    const localAsUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
    )
    utcMs = targetAsUtc - (localAsUtc - utcMs)
  }

  return utcMs
}

export type ResolveWeekLockInput = {
  kickoffs: ReadonlyArray<number | null | undefined>
  persistedLockAt?: number | null
  now?: Date
}

export function resolveWeekLock(input: ResolveWeekLockInput): number | null {
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000)
  let unpassedPersistedSec: number | null = null

  if (input.persistedLockAt !== null && input.persistedLockAt !== undefined) {
    const persistedSec = Math.floor(input.persistedLockAt)
    if (Number.isFinite(persistedSec)) {
      if (nowSec >= persistedSec) {
        return persistedSec
      }
      unpassedPersistedSec = persistedSec
    }
  }

  let earliestKickoffSec: number | null = null
  for (const raw of input.kickoffs) {
    if (raw === null || raw === undefined || !Number.isFinite(raw)) continue
    const sec = Math.floor(raw)
    if (earliestKickoffSec === null || sec < earliestKickoffSec) {
      earliestKickoffSec = sec
    }
  }

  if (earliestKickoffSec === null) return unpassedPersistedSec

  const nyEarliest = getNewYorkParts(earliestKickoffSec * 1000)
  const dayOffset = WEEKDAY_TO_THURSDAY_OFFSET[nyEarliest.weekday] ?? 0
  const thursdayCalendar = new Date(
    Date.UTC(nyEarliest.year, nyEarliest.month - 1, nyEarliest.day + dayOffset),
  )

  const thursdayOnePmSec = Math.floor(
    newYorkWallTimeToUtcMs(
      thursdayCalendar.getUTCFullYear(),
      thursdayCalendar.getUTCMonth() + 1,
      thursdayCalendar.getUTCDate(),
      13,
      0,
      0,
    ) / 1000,
  )

  return Math.min(thursdayOnePmSec, earliestKickoffSec)
}

export type WeekEditabilityReason = 'open' | 'past_week' | 'lock_passed' | 'all_resulted'

export type WeekEditability = {
  isEditable: boolean
  isLocked: boolean
  reason: WeekEditabilityReason
}

export type EvaluateWeekEditabilityInput = {
  week: number
  currentWeek: number
  lockAt: number | null
  totalGames: number
  resultedGames: number
  now?: Date
}

export function evaluateWeekEditability(input: EvaluateWeekEditabilityInput): WeekEditability {
  if (input.week < input.currentWeek) {
    return { isEditable: false, isLocked: true, reason: 'past_week' }
  }

  if (input.totalGames <= 0 || input.resultedGames >= input.totalGames) {
    return { isEditable: false, isLocked: true, reason: 'all_resulted' }
  }

  if (input.lockAt !== null && Number.isFinite(input.lockAt)) {
    const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000)
    if (nowSec >= input.lockAt) {
      return { isEditable: false, isLocked: true, reason: 'lock_passed' }
    }
  }

  return { isEditable: true, isLocked: false, reason: 'open' }
}

export function deriveCurrentWeek(
  leagueCurrentWeek: number | null,
  weeks: ReadonlyArray<{ week: number; totalGames: number; resultedGames: number }>,
): number | null {
  if (leagueCurrentWeek !== null) return leagueCurrentWeek
  const firstUnfinished = weeks.find((w) => w.totalGames > 0 && w.resultedGames < w.totalGames)
  if (firstUnfinished) return firstUnfinished.week
  return weeks[weeks.length - 1]?.week ?? null
}
