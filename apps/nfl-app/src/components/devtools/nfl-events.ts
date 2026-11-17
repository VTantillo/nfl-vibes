import { EventClient } from '@tanstack/devtools-event-client'

export type WeekInspection = {
  week: number
  games: number
}

/**
 * Typed events emitted by the app and consumed by the NFL Vibes devtools panel.
 * Suffixes only: `EventClient` prefixes them with the `nfl-vibes` plugin id.
 */
export type NflDevtoolsEvents = {
  'schedule:loaded': {
    weeks: Array<WeekInspection>
    totalGames: number
    loadedAt: number
  }
  'schedule:refresh-requested': void
  'route:changed': {
    pathname: string
    routeId: string | undefined
  }
}

class NflDevtoolsEventClient extends EventClient<NflDevtoolsEvents> {
  constructor() {
    super({ pluginId: 'nfl-vibes' })
  }
}

export const nflDevtoolsEvents = new NflDevtoolsEventClient()

/**
 * Last known payloads, so the panel has something to show when it is opened
 * after the app has already emitted its initial events.
 */
export const nflDevtoolsSnapshot: {
  schedule?: NflDevtoolsEvents['schedule:loaded']
  route?: NflDevtoolsEvents['route:changed']
} = {}
