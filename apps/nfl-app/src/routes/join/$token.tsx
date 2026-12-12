import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { InviteEntryView } from '@/components/invite-entry-view'
import { readAuthCookie, writeAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import { handleJoinLoad, handleJoinSubmit } from '@/lib/join-handlers'

const loadInvite = createServerFn({ method: 'GET' })
  .validator((input: { token: string }) => z.object({ token: z.string() }).parse(input))
  .handler(async ({ data }) => {
    return handleJoinLoad(db, data.token, readAuthCookie())
  })

const submitInvite = createServerFn({ method: 'POST' })
  .validator((input: { token: string; displayName: string }) =>
    z
      .object({
        token: z.string(),
        displayName: z.string(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return handleJoinSubmit(db, data, {
      getAuthCookie: readAuthCookie,
      setAuthCookie: writeAuthCookie,
    })
  })

export const Route = createFileRoute('/join/$token')({
  loader: async ({ params }) => {
    const result = await loadInvite({ data: { token: params.token } })
    if (result.kind === 'redirect') {
      throw redirect({
        to: '/leagues/$leagueId',
        params: { leagueId: result.leagueId },
      })
    }
    return result.state
  },
  component: JoinRouteComponent,
})

function JoinRouteComponent() {
  const { token } = Route.useParams()
  const state = Route.useLoaderData()
  const navigate = useNavigate()

  return (
    <InviteEntryView
      key={token}
      state={state}
      onSubmit={(displayName) => submitInvite({ data: { token, displayName } })}
      onEntered={(leagueId) => {
        void navigate({ to: '/leagues/$leagueId', params: { leagueId } })
      }}
    />
  )
}
