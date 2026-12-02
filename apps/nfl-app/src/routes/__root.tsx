import type { QueryClient } from '@tanstack/react-query'
import {
  Outlet,
  HeadContent,
  Scripts,
  Link,
  useRouterState,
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
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isPrototype = pathname.startsWith('/prototype/')

  return (
    <RootDocument>
      {!isPrototype && (
        <div className={'flex justify-between border-b px-8 py-2'}>
          <div className="flex items-center gap-2">
            <Link to="/" className="[&.active]:font-bold">
              Home
            </Link>
            <Link to="/about" className="[&.active]:font-bold">
              About
            </Link>
          </div>

          <ThemeToggle />
        </div>
      )}
      <Outlet />
    </RootDocument>
  )
}
