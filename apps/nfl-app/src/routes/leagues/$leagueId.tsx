import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Trophy } from 'lucide-react'
import { z } from 'zod'

import { readAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import { loadLeagueSession } from '@/lib/league-session'

const loadLeague = createServerFn({ method: 'GET' })
  .validator((input: { leagueId: string }) => z.object({ leagueId: z.string() }).parse(input))
  .handler(async ({ data }) => {
    return loadLeagueSession(db, data.leagueId, readAuthCookie())
  })

export const Route = createFileRoute('/leagues/$leagueId')({
  loader: async ({ params }) => {
    return loadLeague({ data: { leagueId: params.leagueId } })
  },
  component: LeagueRouteComponent,
})

function LeagueRouteComponent() {
  const data = Route.useLoaderData()

  if (data.status === 'unauthorized') {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col px-5 py-8 sm:justify-center">
        <section className="border-border bg-card text-card-foreground border p-6 text-center sm:p-8">
          <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
            Private League
          </p>
          <h1 className="text-foreground mt-2 text-2xl font-black tracking-tight uppercase">
            Invite Link required
          </h1>
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
            Open your personal Invite Link from your League&apos;s Owner to enter this League on
            this browser.
          </p>
        </section>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <header className="border-border bg-card text-card-foreground border p-6">
        <div className="flex items-center gap-3">
          <span className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center">
            <Trophy className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
              League
            </p>
            <h1 className="text-foreground truncate text-2xl font-black tracking-tight uppercase sm:text-3xl">
              {data.leagueName}
            </h1>
          </div>
        </div>
        <p className="text-muted-foreground mt-4 text-sm">
          Signed in as{' '}
          <span className="text-foreground font-semibold">{data.currentUser.displayName}</span>
          {data.currentUser.isOwner ? ' (Owner)' : ''}
        </p>
      </header>
    </main>
  )
}
