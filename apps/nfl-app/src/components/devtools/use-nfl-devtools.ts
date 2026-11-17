import { useRouter, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'

import { nflDevtoolsEvents, nflDevtoolsSnapshot } from './nfl-events'

type ScheduleWeek = {
  week: number
  games: ReadonlyArray<unknown>
}

/**
 * Emits typed route events and lets the devtools panel request a loader refresh.
 * Mount once, next to the router root.
 */
export function useNflDevtoolsBridge() {
  const router = useRouter()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const routeId = useRouterState({
    select: (state) => state.matches.at(-1)?.routeId,
  })

  useEffect(() => {
    const payload = { pathname, routeId }
    nflDevtoolsSnapshot.route = payload
    nflDevtoolsEvents.emit('route:changed', payload)
  }, [pathname, routeId])

  useEffect(
    () =>
      nflDevtoolsEvents.on('schedule:refresh-requested', () => {
        void router.invalidate()
      }),
    [router],
  )
}

/**
 * Emits a typed summary whenever the score loader produces new data.
 */
export function useNflDevtoolsSchedule(weeks: ReadonlyArray<ScheduleWeek>) {
  useEffect(() => {
    const payload = {
      weeks: weeks.map(({ week, games }) => ({ week, games: games.length })),
      totalGames: weeks.reduce((total, { games }) => total + games.length, 0),
      loadedAt: Date.now(),
    }

    nflDevtoolsSnapshot.schedule = payload
    nflDevtoolsEvents.emit('schedule:loaded', payload)
  }, [weeks])
}
