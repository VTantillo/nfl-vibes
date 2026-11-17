import { useEffect, useRef, useState } from 'react'

import { nflDevtoolsEvents, nflDevtoolsSnapshot, type NflDevtoolsEvents } from './nfl-events'

type TimelineEntry = {
  id: number
  label: string
  detail: string
  at: number
}

type Props = {
  theme?: 'light' | 'dark'
}

const MAX_ENTRIES = 12

export function NflDevtoolsPanel({ theme = 'dark' }: Props) {
  const [schedule, setSchedule] = useState<NflDevtoolsEvents['schedule:loaded'] | undefined>(
    nflDevtoolsSnapshot.schedule,
  )
  const [route, setRoute] = useState<NflDevtoolsEvents['route:changed'] | undefined>(
    nflDevtoolsSnapshot.route,
  )
  const [timeline, setTimeline] = useState<Array<TimelineEntry>>([])
  const [isRefreshing, setIsRefreshing] = useState(false)
  const nextId = useRef(0)

  useEffect(() => {
    const push = (label: string, detail: string, at = Date.now()) => {
      const entry = { id: nextId.current++, label, detail, at }
      setTimeline((current) => [entry, ...current].slice(0, MAX_ENTRIES))
    }

    const offSchedule = nflDevtoolsEvents.on('schedule:loaded', (event) => {
      setSchedule(event.payload)
      setIsRefreshing(false)
      push(
        'schedule:loaded',
        `${event.payload.totalGames} games across ${event.payload.weeks.length} weeks`,
      )
    })

    const offRoute = nflDevtoolsEvents.on('route:changed', (event) => {
      setRoute(event.payload)
      push('route:changed', event.payload.pathname)
    })

    return () => {
      offSchedule()
      offRoute()
    }
  }, [])

  useEffect(() => {
    if (!isRefreshing) return

    const timeout = window.setTimeout(() => setIsRefreshing(false), 5000)
    return () => window.clearTimeout(timeout)
  }, [isRefreshing])

  const isDark = theme === 'dark'
  const surface = isDark ? 'bg-neutral-950 text-neutral-100' : 'bg-white text-neutral-900'
  const muted = isDark ? 'text-neutral-400' : 'text-neutral-500'
  const border = isDark ? 'border-neutral-800' : 'border-neutral-200'
  const card = isDark ? 'bg-neutral-900' : 'bg-neutral-100'

  return (
    <div className={`flex h-full flex-col gap-4 overflow-auto p-4 text-sm ${surface}`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">NFL Vibes</h2>
          <p className={muted}>Typed runtime events and score loader inspection.</p>
        </div>
        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => {
            setIsRefreshing(true)
            nflDevtoolsEvents.emit('schedule:refresh-requested', undefined)
          }}
          className={`rounded-md border px-3 py-1.5 font-medium disabled:opacity-50 ${border}`}
        >
          {isRefreshing ? 'Refreshing…' : 'Refresh scores'}
        </button>
      </header>

      <section className={`rounded-lg border p-3 ${border} ${card}`}>
        <h3 className={`text-xs font-semibold uppercase ${muted}`}>Route</h3>
        <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-1">
          <dt className={muted}>Path</dt>
          <dd className="font-mono">{route?.pathname ?? '—'}</dd>
          <dt className={muted}>Route id</dt>
          <dd className="truncate font-mono">{route?.routeId ?? '—'}</dd>
        </dl>
      </section>

      <section className={`rounded-lg border p-3 ${border} ${card}`}>
        <h3 className={`text-xs font-semibold uppercase ${muted}`}>Last schedule load</h3>
        {schedule ? (
          <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-1">
            <dt className={muted}>Weeks</dt>
            <dd>{schedule.weeks.length}</dd>
            <dt className={muted}>Games</dt>
            <dd>{schedule.totalGames}</dd>
            <dt className={muted}>Loaded</dt>
            <dd>{new Date(schedule.loadedAt).toLocaleTimeString()}</dd>
          </dl>
        ) : (
          <p className={`mt-2 ${muted}`}>No schedule has loaded yet.</p>
        )}
      </section>

      <section className="min-h-0">
        <h3 className={`text-xs font-semibold uppercase ${muted}`}>Event timeline</h3>
        {timeline.length === 0 ? (
          <p className={`mt-2 ${muted}`}>
            No events yet. Navigate between routes or refresh the scores.
          </p>
        ) : (
          <ol className="mt-2 space-y-1">
            {timeline.map((entry) => (
              <li
                key={entry.id}
                className={`flex items-baseline justify-between gap-3 rounded-md border px-2 py-1.5 ${border}`}
              >
                <span className="font-mono text-xs">{entry.label}</span>
                <span className={`truncate text-xs ${muted}`}>{entry.detail}</span>
                <time className={`shrink-0 text-xs ${muted}`}>
                  {new Date(entry.at).toLocaleTimeString()}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
