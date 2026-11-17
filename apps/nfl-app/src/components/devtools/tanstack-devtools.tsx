import { TanStackDevtools } from '@tanstack/react-devtools'
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'

import { NflDevtoolsPanel } from './nfl-devtools-panel'

/**
 * The single TanStack Devtools adapter mount for the app.
 *
 * The Vite plugin strips this import and the `<TanStackDevtools>` JSX from
 * production builds, along with the plugin components referenced below.
 */
export function Devtools() {
  return (
    <TanStackDevtools
      eventBusConfig={{ connectToServerBus: true }}
      config={{ triggerMode: 'fixed', position: 'bottom-right' }}
      plugins={[
        {
          id: 'nfl-vibes',
          name: 'NFL Vibes',
          render: (_el, props) => <NflDevtoolsPanel theme={props.theme} />,
        },
        {
          id: 'tanstack-query',
          name: 'TanStack Query',
          render: <ReactQueryDevtoolsPanel />,
        },
        {
          id: 'tanstack-router',
          name: 'TanStack Router',
          render: <TanStackRouterDevtoolsPanel />,
        },
      ]}
    />
  )
}
