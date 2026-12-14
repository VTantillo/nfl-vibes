import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Button } from '@ui-sdk/react/button'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import {
  createPopoverController,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import { AlertTriangle, Check, Eye, Lock, ShieldAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'

import { AdminReplacedPencil } from '@/components/admin-replaced-pencil'
import {
  buildAdminCommitPayload,
  discardStagedPicks,
  removeStagedPick,
  stageAdminPick,
  stagedPickKey,
  type AdminStagedPickItem,
} from '@/lib/admin-desk-draft'
import {
  commitAdminStagedPicks,
  loadAdminDesk,
  type AdminDeskCell,
  type AdminDeskGame,
  type AdminDeskPlayerRow,
  type AdminDeskResult,
  type AdminDeskView,
  type AdminWeekState,
  type AdminWeekSummary,
} from '@/lib/admin-picks'
import { readAuthCookie } from '@/lib/auth-cookie'
import type { BracketRound } from '@/lib/bracket-engine'
import { db } from '@/lib/db'
import type { PickOutcomeKind } from '@/lib/leaderboard'
import { cn } from '@/lib/utils'

const adminSearchSchema = z.object({
  league: z.string().min(1).optional().catch(undefined),
  week: z.coerce.number().int().positive().optional().catch(undefined),
  phase: z.enum(['week', 'postseason']).optional().catch(undefined),
})

const loadAdminDeskServerFn = createServerFn({ method: 'GET' })
  .validator((input: { leagueId?: string; week?: number; phase?: 'week' | 'postseason' }) =>
    z
      .object({
        leagueId: z.string().min(1).optional(),
        week: z.number().int().positive().optional(),
        phase: z.enum(['week', 'postseason']).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const view: AdminDeskView | undefined =
      data.phase === 'postseason'
        ? { kind: 'postseason' }
        : data.week !== undefined
          ? { kind: 'week', week: data.week }
          : undefined

    return loadAdminDesk(db, {
      authCookie: readAuthCookie(),
      leagueId: data.leagueId,
      view,
    })
  })

const commitAdminPicksServerFn = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      writes: Array<{
        leagueId: string
        playerId: string
        gameId: string
        teamId: string | null
        expectedCurrentPickId: string | null
      }>
    }) =>
      z
        .object({
          writes: z.array(
            z.object({
              leagueId: z.string().min(1),
              playerId: z.string().min(1),
              gameId: z.string().min(1),
              teamId: z.string().min(1).nullable(),
              expectedCurrentPickId: z.string().min(1).nullable(),
            }),
          ),
        })
        .parse(input),
  )
  .handler(async ({ data }) => {
    return commitAdminStagedPicks(db, {
      authCookie: readAuthCookie(),
      writes: data.writes,
    })
  })

export const Route = createFileRoute('/admin')({
  validateSearch: adminSearchSchema,
  loaderDeps: ({ search }) => ({
    league: search.league,
    week: search.week,
    phase: search.phase,
  }),
  loader: async ({ deps }) => {
    return loadAdminDeskServerFn({
      data: {
        leagueId: deps.league,
        week: deps.week,
        phase: deps.phase,
      },
    })
  },
  component: AdminDeskRouteComponent,
})

type ReadyAdminDeskData = Extract<AdminDeskResult, { status: 'ready' }>

type PickPopoverPayload = {
  player: AdminDeskPlayerRow
  game: AdminDeskGame
  cell: AdminDeskCell
}

const POSTSEASON_ROUNDS: Array<{ key: BracketRound; label: string; blurb: string }> = [
  { key: 'WC', label: 'Wild Card', blurb: 'Six opening-round matchups across AFC and NFC.' },
  {
    key: 'DIV',
    label: 'Divisional',
    blurb: 'Top seeds host lowest remaining winners; unresolved sides stay TBD.',
  },
  { key: 'CONF', label: 'Conference Championships', blurb: 'AFC and NFC title games.' },
  { key: 'SB', label: 'Super Bowl', blurb: 'Season championship slot.' },
]

function weekStateBadge(summary: AdminWeekSummary): { label: string; className: string } {
  switch (summary.state) {
    case 'graded':
      return {
        label: 'graded',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      }
    case 'postponed_straggler':
      return {
        label: 'straggler',
        className: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
      }
    case 'locked':
      return {
        label: summary.isCurrent ? 'current' : 'locked',
        className: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
      }
    case 'open':
      return {
        label: 'open',
        className: 'bg-muted text-muted-foreground',
      }
  }
}

function weekStatusSummary(
  state: AdminWeekState | null,
  view: AdminDeskView,
  isBracketLocked: boolean,
): string {
  if (view.kind === 'postseason') {
    return isBracketLocked
      ? 'Bracket Lock has passed — Administrator edits write past the Bracket Lock without reopening it or cascading downstream Picks.'
      : 'Bracket Lock is still ahead — Administrator edits to earlier rounds cascade affected downstream Projected Matchups.'
  }
  switch (state) {
    case 'graded':
      return 'Fully graded Week — Administrator edits write past the Lock without reopening it and re-derive Grades immediately on commit.'
    case 'postponed_straggler':
      return 'Past Week with a postponed straggler still pending a Game Result — Picks remain editable by Administrator without reopening the Lock.'
    case 'locked':
      return 'Locked / in-progress Week — Administrator edits write past the Lock without reopening it.'
    case 'open':
      return 'Open Week before Lock — Administrator edits behave identically to Player writes except replacements record administrator_changed_pick.'
    default:
      return ''
  }
}

function outcomeChipClass(kind: PickOutcomeKind): string {
  switch (kind) {
    case 'win':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
    case 'loss':
      return 'bg-red-500/10 text-red-700 dark:text-red-400'
    case 'pending':
      return 'border border-dashed border-border text-muted-foreground'
    case 'absent':
      return 'text-muted-foreground/60'
    case 'unpicked':
      return 'text-muted-foreground/50'
  }
}

function matchupDisplay(game: AdminDeskGame): string {
  if (game.round !== null) {
    const away = game.awayTeamId ?? 'TBD'
    const home = game.homeTeamId ?? 'TBD'
    return `${game.slotLabel} (${away} @ ${home})`
  }
  return `${game.awayTeamId ?? 'TBD'} @ ${game.homeTeamId ?? 'TBD'}`
}

function AdminDeskRouteComponent() {
  const data = Route.useLoaderData()
  const navigate = useNavigate({ from: '/admin' })
  const router = useRouter()

  if (data.status === 'unauthorized') {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border-border bg-card border p-6">
          <div className="mb-3 flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
            <h1 className="text-lg font-bold">Administrator access required</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            This desk is restricted to platform Administrators. League ownership does not grant
            access to platform-wide Pick corrections.
          </p>
        </div>
      </main>
    )
  }

  return (
    <AdminDeskViewComponent
      data={data}
      onSelectLeague={(leagueId) => {
        void navigate({
          search: (prev) => ({ ...prev, league: leagueId }),
        })
      }}
      onSelectWeek={(week) => {
        void navigate({
          search: (prev) => ({ ...prev, phase: 'week', week }),
        })
      }}
      onSelectPostseason={() => {
        void navigate({
          search: (prev) => ({ ...prev, phase: 'postseason', week: undefined }),
        })
      }}
      onRefresh={() => router.invalidate()}
    />
  )
}

function AdminDeskViewComponent({
  data,
  onSelectLeague,
  onSelectWeek,
  onSelectPostseason,
  onRefresh,
}: {
  data: ReadyAdminDeskData
  onSelectLeague: (leagueId: string) => void
  onSelectWeek: (week: number) => void
  onSelectPostseason: () => void
  onRefresh: () => Promise<void>
}) {
  const [pending, setPending] = useState<Array<AdminStagedPickItem>>([])
  const [trayOpen, setTrayOpen] = useState(false)
  const [isCommitting, setIsCommitting] = useState(false)
  const [feedback, setFeedback] = useState<
    { kind: 'success'; message: string } | { kind: 'error'; message: string } | null
  >(null)
  const [pickPopover] = useState(() => createPopoverController<PickPopoverPayload>())

  const stagedByKey = useMemo(() => new Map(pending.map((item) => [item.id, item])), [pending])

  const selectedWeekSummary =
    data.view.kind === 'week'
      ? (data.weeks.find((w) => w.week === (data.view as { kind: 'week'; week: number }).week) ??
        null)
      : null

  const leagueId = data.selectedLeagueId ?? ''
  const leagueName = data.selectedLeagueName ?? ''

  const handleStagePick = (payload: PickPopoverPayload, teamId: string) => {
    setFeedback(null)
    setPending((prev) =>
      stageAdminPick(prev, {
        leagueId,
        leagueName,
        playerId: payload.player.playerId,
        playerName: payload.player.displayName,
        gameId: payload.game.gameId,
        matchupLabel: matchupDisplay(payload.game),
        teamId,
        previousTeamId: payload.cell.currentPick?.teamId ?? null,
        expectedCurrentPickId: payload.cell.currentPick?.pickId ?? null,
      }),
    )
    pickPopover.close()
  }

  const handleCommit = async () => {
    if (pending.length === 0 || isCommitting) return
    setIsCommitting(true)
    setFeedback(null)
    try {
      const writes = buildAdminCommitPayload(pending)
      const res = await commitAdminPicksServerFn({ data: { writes } })
      if (res.status === 'committed') {
        setPending([])
        setTrayOpen(false)
        await onRefresh()
        const parts: Array<string> = []
        if (res.insertedCount > 0) parts.push(`${res.insertedCount} entered`)
        if (res.replacedCount > 0) parts.push(`${res.replacedCount} replaced`)
        if (res.cascadedCount > 0) parts.push(`${res.cascadedCount} cascaded`)
        setFeedback({
          kind: 'success',
          message: `Committed atomically (${parts.join(', ') || 'no changes'}). Grades and Bracket state refreshed.`,
        })
      } else if (res.status === 'conflict' || res.status === 'invalid') {
        setFeedback({ kind: 'error', message: res.message })
      } else {
        setFeedback({ kind: 'error', message: 'Administrator session expired or unauthorized.' })
      }
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Failed to commit staged writes.',
      })
    } finally {
      setIsCommitting(false)
    }
  }

  const viewTitle =
    data.view.kind === 'week'
      ? `Week ${data.view.week}`
      : `Postseason${data.isBracketLocked ? ' · Bracket Locked' : ''}`

  return (
    <div className="mx-auto flex max-w-[1520px] gap-0 px-4 pt-6 pb-36">
      {/* Left Rail */}
      <aside className="border-border w-60 shrink-0 border-r pr-4">
        <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          Administrator
        </p>
        <h1 className="mb-1 text-xl font-black tracking-tight">The desk</h1>
        <p className="text-muted-foreground mb-4 text-xs">
          Signed in as{' '}
          <span className="text-foreground font-medium">{data.currentUser.displayName}</span>
        </p>

        {/* League switcher */}
        <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wider uppercase">
          Leagues
        </p>
        <div className="mb-5 space-y-1">
          {data.leagues.map((league) => (
            <Button
              key={league.id}
              type="button"
              onClick={() => onSelectLeague(league.id)}
              className={cn(
                'block w-full rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
                league.id === data.selectedLeagueId
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'hover:bg-muted text-foreground',
              )}
            >
              {league.name}
            </Button>
          ))}
        </div>

        {/* Weeks & Postseason */}
        <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wider uppercase">
          Weeks &amp; Postseason
        </p>
        <div className="mb-4 max-h-[360px] space-y-0.5 overflow-y-auto pr-1">
          {data.weeks.map((summary) => {
            const badge = weekStateBadge(summary)
            const active = data.view.kind === 'week' && data.view.week === summary.week
            return (
              <Button
                key={summary.week}
                type="button"
                onClick={() => onSelectWeek(summary.week)}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
                  active
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'hover:bg-muted text-foreground',
                )}
              >
                <span>Week {summary.week}</span>
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide uppercase',
                    badge.className,
                  )}
                >
                  {badge.label}
                </span>
              </Button>
            )
          })}

          <Button
            type="button"
            onClick={onSelectPostseason}
            className={cn(
              'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
              data.view.kind === 'postseason'
                ? 'bg-primary/10 text-primary font-semibold'
                : 'hover:bg-muted text-foreground',
            )}
          >
            <span>Postseason</span>
            <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide uppercase">
              {data.isBracketLocked ? 'locked' : 'open'}
            </span>
          </Button>
        </div>

        {/* Player-view preview Dialog */}
        <Dialog>
          <DialogTrigger className="bg-primary text-primary-foreground mt-2 flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold hover:opacity-90">
            <Eye className="size-3.5" aria-hidden="true" />
            Player view preview
          </DialogTrigger>
          <DialogBackdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <DialogContent className="bg-background border-border fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-full max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto border p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-muted-foreground font-mono text-[11px] font-semibold tracking-wider uppercase">
                  Preview — what Players see
                </p>
                <DialogTitle className="text-xl font-bold">
                  {leagueName} · {viewTitle}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground mt-1 text-xs">
                  No admin chrome or old-value hints appear here. Only Administrator-replaced
                  Current Picks carry the quiet pencil icon.
                </DialogDescription>
              </div>
              <DialogClose
                aria-label="Close preview"
                className="hover:bg-muted inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs"
              >
                <X className="size-3.5" aria-hidden="true" /> Close
              </DialogClose>
            </div>

            <div className="space-y-3">
              {data.players.map((player) => (
                <div key={player.playerId} className="border-border bg-card border p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground font-mono text-xs font-bold">
                        #{player.rank}
                      </span>
                      <span className="font-semibold">{player.displayName}</span>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {player.record.wins}-{player.record.losses}-{player.record.absent} ·{' '}
                      {player.record.points} pt{player.record.points === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.games.map((game) => {
                      const cell = player.cells[game.gameId]
                      if (!cell) return null
                      return (
                        <span
                          key={game.gameId}
                          title={matchupDisplay(game)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums',
                            outcomeChipClass(cell.outcomeKind),
                          )}
                        >
                          {cell.currentPick?.teamId ?? '—'}
                          {cell.isAdminReplaced && <AdminReplacedPencil />}
                        </span>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pl-6">
        {/* Status banner */}
        <div className="border-border bg-card mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm">
          <AlertTriangle
            className="text-muted-foreground mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p className="text-muted-foreground leading-snug">
            <span className="text-foreground font-semibold">
              {viewTitle} · {leagueName} —
            </span>{' '}
            {weekStatusSummary(selectedWeekSummary?.state ?? null, data.view, data.isBracketLocked)}{' '}
            <span className="text-foreground">
              Click any Player cell to stage a write; nothing lands until you commit the tray.
            </span>
          </p>
        </div>

        {/* Commit / Error feedback */}
        {feedback && (
          <div
            role="status"
            className={cn(
              'mb-4 flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium',
              feedback.kind === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
            )}
          >
            <span className="flex items-center gap-1.5">
              {feedback.kind === 'success' && <Check className="size-3.5" aria-hidden="true" />}
              {feedback.message}
            </span>
            <Button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}

        {/* Regular-season grid */}
        {data.view.kind === 'week' && (
          <AdminPlayersByGamesGrid
            leagueId={leagueId}
            games={data.games}
            players={data.players}
            stagedByKey={stagedByKey}
            pickPopover={pickPopover}
            isOpen={selectedWeekSummary?.state === 'open'}
          />
        )}

        {/* Postseason grids grouped by round */}
        {data.view.kind === 'postseason' && (
          <div className="space-y-6">
            {POSTSEASON_ROUNDS.map((round) => {
              const roundGames = data.games.filter((g) => g.round === round.key)
              if (roundGames.length === 0) return null
              return (
                <section key={round.key}>
                  <div className="mb-2 flex items-baseline gap-2">
                    <h2 className="text-lg font-bold">{round.label}</h2>
                    <p className="text-muted-foreground text-xs">{round.blurb}</p>
                  </div>
                  <AdminPlayersByGamesGrid
                    leagueId={leagueId}
                    games={roundGames}
                    players={data.players}
                    stagedByKey={stagedByKey}
                    pickPopover={pickPopover}
                    isOpen={!data.isBracketLocked}
                  />
                </section>
              )
            })}
          </div>
        )}
      </main>

      {/* Shared Pick Chooser Popover */}
      <Popover controller={pickPopover}>
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={6}
          className="bg-card border-border z-50 w-72 rounded-xl border p-4 shadow-xl"
        >
          {(state) => {
            const payload = state.payload as PickPopoverPayload | undefined
            if (!payload) return null
            const { player, game, cell } = payload
            const staged = stagedByKey.get(stagedPickKey(leagueId, player.playerId, game.gameId))
            const away = game.awayTeamId ?? cell.projectedAwayTeamId ?? 'TBD'
            const home = game.homeTeamId ?? cell.projectedHomeTeamId ?? 'TBD'

            return (
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <PopoverTitle className="text-sm font-bold">
                    {player.displayName} · {away} @ {home}
                  </PopoverTitle>
                  <PopoverClose
                    aria-label="Close chooser"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </PopoverClose>
                </div>

                <p className="text-muted-foreground mb-3 text-xs">
                  {cell.currentPick ? (
                    <>
                      Current Pick{' '}
                      <span className="bg-muted text-foreground rounded px-1 py-0.5 font-mono font-bold">
                        {cell.currentPick.teamId}
                      </span>{' '}
                      — stage a replacement (Pick removal is forbidden):
                    </>
                  ) : (
                    <>
                      No Current Pick (Absent) — stage a first-entry Pick on this Player&apos;s
                      behalf:
                    </>
                  )}
                </p>

                <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                  {cell.eligibleTeamIds.map((teamId) => {
                    const isStaged = staged?.teamId === teamId
                    const isCurrent = cell.currentPick?.teamId === teamId
                    return (
                      <Button
                        key={teamId}
                        type="button"
                        onClick={() => handleStagePick(payload, teamId)}
                        className={cn(
                          'min-w-14 flex-1 rounded-md border px-2.5 py-1.5 font-mono text-xs font-bold transition-colors',
                          isStaged
                            ? 'border-primary bg-primary text-primary-foreground'
                            : isCurrent
                              ? 'border-foreground/40 bg-muted text-foreground'
                              : 'border-border hover:border-foreground/50 hover:bg-muted/60',
                        )}
                      >
                        {teamId}
                      </Button>
                    )
                  })}
                </div>

                <p className="text-muted-foreground mt-2.5 text-[10px]">
                  Staged client-side only — review in the tray, then Commit.
                </p>
              </div>
            )
          }}
        </PopoverContent>
      </Popover>

      {/* Staged Pending Tray */}
      {pending.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 w-full max-w-3xl -translate-x-1/2 px-4">
          <div className="bg-card border-border rounded-2xl border p-3.5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                {pending.length} pending write{pending.length === 1 ? '' : 's'}
                <span className="text-muted-foreground ml-2 text-xs font-normal">
                  nothing is written until you commit
                </span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => setTrayOpen((open) => !open)}
                  className="hover:bg-muted border-border rounded-full border px-3 py-1.5 text-xs font-medium"
                >
                  {trayOpen ? 'Hide' : 'Review'}
                </Button>
                <Button
                  type="button"
                  disabled={isCommitting}
                  onClick={() => {
                    setPending(discardStagedPicks())
                    setTrayOpen(false)
                  }}
                  className="hover:bg-muted border-border rounded-full border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  Discard
                </Button>
                <Button
                  type="button"
                  disabled={isCommitting}
                  onClick={() => void handleCommit()}
                  className="bg-primary text-primary-foreground rounded-full px-4 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {isCommitting
                    ? 'Committing...'
                    : `Commit ${pending.length} write${pending.length === 1 ? '' : 's'}`}
                </Button>
              </div>
            </div>

            {trayOpen && (
              <ul className="border-border mt-3 max-h-56 space-y-2 overflow-y-auto border-t pt-3">
                {pending.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-xs">
                    <span className="bg-primary/10 text-primary mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                      pick
                    </span>
                    <span className="text-muted-foreground flex-1 leading-snug">
                      {item.sentence}
                    </span>
                    <Button
                      type="button"
                      aria-label={`Remove staged write for ${item.playerName} ${item.matchupLabel}`}
                      onClick={() => setPending((prev) => removeStagedPick(prev, item.id))}
                      className="text-muted-foreground hover:text-foreground shrink-0 p-0.5"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function AdminPlayersByGamesGrid({
  leagueId,
  games,
  players,
  stagedByKey,
  pickPopover,
  isOpen,
}: {
  leagueId: string
  games: ReadonlyArray<AdminDeskGame>
  players: ReadonlyArray<AdminDeskPlayerRow>
  stagedByKey: ReadonlyMap<string, AdminStagedPickItem>
  pickPopover: ReturnType<typeof createPopoverController<PickPopoverPayload>>
  isOpen: boolean
}) {
  if (games.length === 0) {
    return (
      <div className="border-border bg-card text-muted-foreground rounded-xl border p-6 text-sm">
        No Games in this view.
      </div>
    )
  }

  return (
    <div className="border-border bg-card overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-border border-b">
            <th className="bg-card sticky left-0 z-10 min-w-44 px-3 py-2.5 text-left font-semibold">
              Player
            </th>
            {games.map((game) => (
              <th key={game.gameId} className="min-w-28 px-2 py-2.5 text-center align-bottom">
                {game.round !== null && (
                  <div className="text-muted-foreground mb-0.5 font-mono text-[10px] font-normal">
                    {game.slotLabel}
                  </div>
                )}
                <div className="font-mono text-[11px] font-bold whitespace-nowrap">
                  {game.awayTeamId ?? 'TBD'} @ {game.homeTeamId ?? 'TBD'}
                </div>
                <div className="mt-1">
                  {game.result ? (
                    <span className="bg-muted text-foreground inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
                      {game.result.status === 'tie'
                        ? `TIE ${game.result.awayScore}-${game.result.homeScore}`
                        : `${game.result.winningTeamId} ${game.result.awayScore}-${game.result.homeScore}`}
                    </span>
                  ) : game.isStraggler ? (
                    <span className="inline-block rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      Straggler
                    </span>
                  ) : isOpen ? (
                    <span className="border-border text-muted-foreground inline-block rounded border border-dashed px-1.5 py-0.5 font-mono text-[10px]">
                      Open
                    </span>
                  ) : (
                    <span className="border-border text-muted-foreground inline-flex items-center gap-0.5 rounded border border-dashed px-1.5 py-0.5 font-mono text-[10px]">
                      <Lock className="size-2.5" aria-hidden="true" /> Pending
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border/60 divide-y">
          {players.map((player) => (
            <tr key={player.playerId} className="hover:bg-muted/30">
              <td className="bg-card sticky left-0 z-10 px-3 py-2.5 align-middle">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    <span className="text-muted-foreground mr-1.5 font-mono text-[11px]">
                      #{player.rank}
                    </span>
                    {player.displayName}
                  </span>
                  <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                    {player.record.wins}-{player.record.losses}-{player.record.absent}
                  </span>
                </div>
              </td>
              {games.map((game) => {
                const cell = player.cells[game.gameId]
                if (!cell)
                  return (
                    <td key={game.gameId} className="px-2 py-2 text-center">
                      —
                    </td>
                  )

                const staged = stagedByKey.get(
                  stagedPickKey(leagueId, player.playerId, game.gameId),
                )

                return (
                  <td key={game.gameId} className="px-2 py-2 text-center align-middle">
                    <PopoverTrigger
                      controller={pickPopover}
                      payload={{ player, game, cell }}
                      aria-label={`Edit ${player.displayName} Pick for ${matchupDisplay(game)}`}
                      className={cn(
                        'inline-flex flex-col items-center gap-0.5 rounded-md px-1.5 py-1 transition-colors hover:bg-muted',
                        staged && 'ring-primary bg-primary/5 ring-1',
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={cn(
                            'inline-grid min-w-10 place-items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums',
                            staged
                              ? 'bg-primary text-primary-foreground'
                              : outcomeChipClass(cell.outcomeKind),
                          )}
                        >
                          {staged ? staged.teamId : (cell.currentPick?.teamId ?? '—')}
                        </span>
                      </span>

                      {staged ? (
                        <span className="text-primary font-mono text-[9px] font-semibold uppercase">
                          staged
                        </span>
                      ) : cell.replacedHint ? (
                        <span className="text-muted-foreground inline-flex items-center gap-0.5 text-[10px] whitespace-nowrap">
                          was {cell.replacedHint.previousTeamId}
                          {cell.replacedHint.by === 'administrator' ? (
                            <AdminReplacedPencil />
                          ) : (
                            <span className="opacity-70">(player)</span>
                          )}
                        </span>
                      ) : null}
                    </PopoverTrigger>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
