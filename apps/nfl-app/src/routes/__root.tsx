import type { QueryClient } from '@tanstack/react-query'
import {
  Outlet,
  HeadContent,
  Scripts,
  Link,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { useNflDevtoolsBridge } from '@/components/devtools/use-nfl-devtools'
import { Providers } from '@/components/providers'
import { ThemeToggle } from '@/components/theme-toggle'

import appCss from '../index.css?url'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'NFL Vibes',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  component: RootComponent,
})

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Providers>{children}</Providers>
        <Scripts />
      </body>
    </html>
  )
}

function RootComponent() {
  useNflDevtoolsBridge()

  return (
    <RootDocument>
      <nav aria-label="Primary" className="flex items-center justify-between border-b px-8 py-2">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-8 items-center rounded-(--ui-radius) px-2 py-1 text-base font-normal select-none focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:font-bold"
          >
            Home
          </Link>

          <Link
            to="/picks"
            className="text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-8 items-center rounded-(--ui-radius) px-2 py-1 text-base font-normal select-none focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:font-bold"
          >
            Picks
          </Link>

          <Link
            to="/standings"
            className="text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-8 items-center rounded-(--ui-radius) px-2 py-1 text-base font-normal select-none focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:font-bold"
          >
            Standings
          </Link>

          <Link
            to="/bracket"
            className="text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-8 items-center rounded-(--ui-radius) px-2 py-1 text-base font-normal select-none focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:font-bold"
          >
            Bracket
          </Link>

          <Link
            to="/history"
            className="text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-ring inline-flex h-8 items-center rounded-(--ui-radius) px-2 py-1 text-base font-normal select-none focus-visible:outline-2 focus-visible:outline-offset-2 [&.active]:font-bold"
          >
            History
          </Link>
        </div>

        <ThemeToggle />
      </nav>
      <Outlet />
    </RootDocument>
  )
}
