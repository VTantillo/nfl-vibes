import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion'
import { Button } from '@ui-sdk/react/button'
import {
  createDrawerController,
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { Check, ChevronDown, Trophy, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'

import { readAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import {
  loadLeagueLeaderboard,
  type LeaderboardGame,
  type LeaderboardStanding,
  type LeaderboardWeekSummary,
  type LeagueLeaderboardResult,
  type PickOutcomeKind,
  type PlayerGameOutcome,
  type RecordTotals,
  type WeekState,
} from '@/lib/leaderboard'
import { cn } from '@/lib/utils'

const leagueSearchSchema = z.object({
  week: z.coerce.number().int().positive().optional().catch(undefined),
})

const loadLeaderboard = createServerFn({ method: 'GET' })
  .validator((input: { leagueId: string; week?: number }) =>
    z
      .object({
        leagueId: z.string(),
        week: z.number().int().positive().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadLeagueLeaderboard(db, {
      leagueId: data.leagueId,
      authCookie: readAuthCookie(),
      week: data.week,
    })
  })

export const Route = createFileRoute('/leagues/$leagueId')({
  validateSearch: leagueSearchSchema,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: async ({ params, deps }) => {
    return loadLeaderboard({ data: { leagueId: params.leagueId, week: deps.week } })
  },
  component: LeagueRouteComponent,
})

type ReadyLeaderboardData = Extract<LeagueLeaderboardResult, { status: 'ready' }>

type LeaderboardScope = 'weekly' | 'season'

interface LeagueLeaderboardViewProps {
  data: ReadyLeaderboardData
  onSelectWeek: (week: number) => void
}

const OUTCOME_STYLE: Record<
  PickOutcomeKind,
  { tileClass: string; markGlyph: string; markClass: string }
> = {
  win: {
    tileClass: 'bg-emerald-600 dark:bg-emerald-500',
    markGlyph: '✓',
    markClass: 'text-emerald-700 dark:text-emerald-400',
  },
  loss: {
    tileClass: 'bg-red-600 dark:bg-red-500',
    markGlyph: '✗',
    markClass: 'text-red-700 dark:text-red-400',
  },
  pending: {
    tileClass: 'bg-amber-500 dark:bg-amber-400',
    markGlyph: '◔',
    markClass: 'text-amber-700 dark:text-amber-400',
  },
  absent: {
    tileClass: 'bg-muted-foreground/30',
    markGlyph: '·',
    markClass: 'text-muted-foreground',
  },
  unpicked: {
    tileClass: 'border border-dashed border-muted-foreground/45',
    markGlyph: '—',
    markClass: 'text-muted-foreground',
  },
}

function formatRecord(record: RecordTotals): string {
  return `${record.wins}-${record.losses}-${record.absent}`
}

function formatRecordSecondary(record: RecordTotals): string {
  const accuracy = record.accuracy === null ? '— acc' : `${Math.round(record.accuracy * 100)}% acc`
  const points = record.points === 1 ? '1 pt' : `${record.points} pts`
  const pending = record.pending > 0 ? ` · ${record.pending} pending` : ''
  return `${accuracy} · ${points}${pending}`
}

function weekStateLabel(state: WeekState | null): string {
  switch (state) {
    case 'graded':
      return 'Graded'
    case 'partial':
      return 'In progress · Locked'
    case 'locked':
      return 'Locked · Pending results'
    case 'open':
      return 'Open · Pre-Lock'
    default:
      return ''
  }
}

function weekOptionHint(summary: LeaderboardWeekSummary): string {
  switch (summary.state) {
    case 'graded':
      return summary.hasPicks ? 'Graded' : 'No picks'
    case 'partial':
      return `${summary.resultedGames}/${summary.totalGames} final`
    case 'locked':
      return 'Locked'
    case 'open':
      return summary.hasPicks ? 'Open · Picks in' : 'Open'
  }
}

function outcomeTooltip(outcome: PlayerGameOutcome, game: LeaderboardGame | undefined): string {
  const matchup = game ? `${game.awayTeamId} @ ${game.homeTeamId}` : outcome.gameId
  if (outcome.kind === 'win') return `${matchup}: ${outcome.pickedTeamId} won`
  if (outcome.kind === 'loss') {
    if (game?.result?.status === 'tie') return `${matchup}: ${outcome.pickedTeamId} (tied game)`
    return `${matchup}: ${outcome.pickedTeamId} missed`
  }
  if (outcome.kind === 'pending') return `${matchup}: ${outcome.pickedTeamId} (pending)`
  if (outcome.kind === 'absent') return `${matchup}: Absent`
  return `${matchup}: Open`
}

function ResultStrip({
  outcomes,
  gameById,
  weekLabel,
  compact = false,
}: {
  outcomes: ReadonlyArray<PlayerGameOutcome>
  gameById: ReadonlyMap<string, LeaderboardGame>
  weekLabel?: string
  compact?: boolean
}) {
  return (
    <span
      data-result-strip="true"
      className={cn('inline-flex flex-wrap items-center', compact ? 'gap-0.5' : 'gap-1')}
      aria-hidden="true"
    >
      {weekLabel && (
        <span className="text-muted-foreground mr-1 font-mono text-[10px] font-semibold uppercase">
          {weekLabel}
        </span>
      )}
      {outcomes.map((outcome) => (
        <span
          key={outcome.gameId}
          title={outcomeTooltip(outcome, gameById.get(outcome.gameId))}
          className={cn(
            compact ? 'size-2 rounded-[2px]' : 'h-2 w-3.5 rounded-[2px]',
            OUTCOME_STYLE[outcome.kind].tileClass,
          )}
        />
      ))}
    </span>
  )
}

function OutcomeMark({ kind }: { kind: PickOutcomeKind }) {
  const style = OUTCOME_STYLE[kind]
  return (
    <span
      className={cn('w-4 shrink-0 text-center text-xs font-bold', style.markClass)}
      aria-hidden="true"
    >
      {style.markGlyph}
    </span>
  )
}

function GameComparisonList({
  standing,
  selectedWeek,
  scope,
  gameById,
  onSelectWeek,
  singleColumn = false,
}: {
  standing: LeaderboardStanding
  selectedWeek: number | null
  scope: LeaderboardScope
  gameById: ReadonlyMap<string, LeaderboardGame>
  onSelectWeek: (week: number) => void
  singleColumn?: boolean
}) {
  return (
    <div className="space-y-3">
      {scope === 'season' && standing.weeklyBreakdown.length > 0 && (
        <div>
          <p className="text-muted-foreground mb-1.5 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase">
            Weekly records
          </p>
          <div className="flex flex-wrap gap-1.5">
            {standing.weeklyBreakdown.map((entry) => {
              const isSelected = entry.week === selectedWeek
              return (
                <Button
                  key={entry.week}
                  type="button"
                  onClick={() => onSelectWeek(entry.week)}
                  className={cn(
                    'h-auto border px-2 py-1 text-xs tabular-nums transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-accent',
                  )}
                >
                  W{entry.week}: {formatRecord(entry.record)}
                </Button>
              )
            })}
          </div>
        </div>
      )}

      <div>
        {selectedWeek !== null && (
          <p className="text-muted-foreground mb-1.5 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase">
            Week {selectedWeek} picks vs results
          </p>
        )}
        {standing.outcomes.length === 0 ? (
          <p className="text-muted-foreground text-xs">No Games scheduled for this Week.</p>
        ) : (
          <ul
            className={cn(
              'grid gap-x-4 gap-y-1',
              singleColumn ? 'divide-border/60 grid-cols-1 divide-y' : 'sm:grid-cols-2',
            )}
          >
            {standing.outcomes.map((outcome) => {
              const game = gameById.get(outcome.gameId)
              const matchup = game ? `${game.awayTeamId} @ ${game.homeTeamId}` : outcome.gameId
              const result = game?.result ?? null

              return (
                <li
                  key={outcome.gameId}
                  className={cn(
                    'flex items-center gap-2 text-xs',
                    singleColumn ? 'py-2 first:pt-0 last:pb-0' : 'py-1',
                  )}
                >
                  <span className="text-muted-foreground w-[5.25rem] shrink-0 font-mono tabular-nums">
                    {matchup}
                  </span>
                  <span className="bg-muted text-foreground inline-flex min-w-[3rem] shrink-0 items-center justify-center px-1.5 py-0.5 font-mono font-semibold tabular-nums">
                    {outcome.pickedTeamId ?? '—'}
                  </span>
                  <OutcomeMark kind={outcome.kind} />
                  <span className="text-muted-foreground min-w-0 flex-1 truncate tabular-nums">
                    {result !== null ? (
                      result.status === 'tie' ? (
                        <span className="text-foreground font-medium">
                          TIE ({result.awayScore}–{result.homeScore})
                        </span>
                      ) : (
                        <>
                          won{' '}
                          <span className="text-foreground font-medium">
                            {result.winningTeamId}
                          </span>{' '}
                          ({result.awayScore}–{result.homeScore})
                        </>
                      )
                    ) : outcome.kind === 'pending' ? (
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        Pending
                      </span>
                    ) : outcome.kind === 'absent' ? (
                      <span>Absent · Pending</span>
                    ) : (
                      <span>Open · Pending</span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function LeagueLeaderboardView({ data, onSelectWeek }: LeagueLeaderboardViewProps) {
  const [scope, setScope] = useState<LeaderboardScope>('weekly')
  const [pendingWeek, setPendingWeek] = useState<string | null>(null)
  const [compareDrawer] = useState(() => createDrawerController<string>())

  const activeWeekValue =
    pendingWeek !== null && data.weeks.some((w) => String(w.week) === pendingWeek)
      ? pendingWeek
      : data.selectedWeek !== null
        ? String(data.selectedWeek)
        : null

  const [lastPropWeek, setLastPropWeek] = useState(data.selectedWeek)
  if (data.selectedWeek !== lastPropWeek) {
    setLastPropWeek(data.selectedWeek)
    setPendingWeek(null)
  }

  const gameById = useMemo(
    () => new Map(data.games.map((game) => [game.gameId, game])),
    [data.games],
  )

  const standings = scope === 'weekly' ? data.weeklyStandings : data.seasonStandings
  const standingsByPlayerId = useMemo(
    () => new Map(standings.map((entry) => [entry.player.id, entry])),
    [standings],
  )

  const weekItems = useMemo(
    () =>
      data.weeks.map((summary) => ({
        value: String(summary.week),
        label: `Week ${summary.week}`,
      })),
    [data.weeks],
  )

  const weeklyScopeLabel = data.selectedWeek !== null ? `Week ${data.selectedWeek}` : 'Weekly'
  const stripWeekLabel =
    scope === 'season' && data.selectedWeek !== null ? `W${data.selectedWeek}` : undefined
  const stateBanner = weekStateLabel(data.selectedWeekState)

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-border bg-card text-card-foreground border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center">
              <Trophy className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
                {data.season ? `${data.season} Season` : 'League'} · Leaderboard
              </p>
              <h1 className="text-foreground truncate text-2xl font-black tracking-tight uppercase sm:text-3xl">
                {data.leagueName}
              </h1>
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            Signed in as{' '}
            <span className="text-foreground font-semibold">{data.currentUser.displayName}</span>
            {data.currentUser.isOwner ? ' (Owner)' : ''}
          </p>
        </div>

        <div className="border-border mt-5 flex flex-wrap items-end justify-between gap-3 border-t pt-4">
          <SegmentedControl
            aria-label="Leaderboard scope"
            value={scope}
            onValueChange={(next) => {
              if (next === 'weekly' || next === 'season') setScope(next)
            }}
            className="border-border bg-muted relative inline-flex items-center border p-0.5 text-sm"
          >
            <SegmentedControlIndicator className="bg-primary pointer-events-none absolute top-[var(--segmented-control-indicator-top)] left-[var(--segmented-control-indicator-left)] h-[var(--segmented-control-indicator-height)] w-[var(--segmented-control-indicator-width)] transition-all duration-150 not-data-visible:hidden" />
            <SegmentedControlItem
              value="weekly"
              className="data-checked:text-primary-foreground data-unchecked:text-muted-foreground data-unchecked:hover:text-foreground relative z-10 px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase transition-colors"
            >
              {weeklyScopeLabel}
            </SegmentedControlItem>
            <SegmentedControlItem
              value="season"
              className="data-checked:text-primary-foreground data-unchecked:text-muted-foreground data-unchecked:hover:text-foreground relative z-10 px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase transition-colors"
            >
              Season
            </SegmentedControlItem>
          </SegmentedControl>

          {data.weeks.length > 0 && data.selectedWeek !== null && (
            <Field className="flex flex-row items-center gap-2">
              <FieldLabel className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
                Week
              </FieldLabel>
              <Select
                items={weekItems}
                value={activeWeekValue}
                onValueChange={(next) => {
                  if (!next) return
                  const parsed = Number(next)
                  if (Number.isInteger(parsed)) {
                    setPendingWeek(next)
                    setScope('weekly')
                    onSelectWeek(parsed)
                  }
                }}
              >
                <SelectTrigger className="border-input bg-background text-foreground inline-flex h-9 min-w-[8.5rem] items-center justify-between gap-2 border px-3 text-xs font-semibold">
                  <SelectValue />
                  <ChevronDown
                    className="text-muted-foreground size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover text-popover-foreground z-50 max-h-72 overflow-y-auto border p-1 shadow-md">
                  {data.weeks.map((summary) => (
                    <SelectItem
                      key={summary.week}
                      value={String(summary.week)}
                      label={`Week ${summary.week}`}
                      className="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-default items-center justify-between gap-3 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium">Week {summary.week}</span>
                      <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                        <span>{weekOptionHint(summary)}</span>
                        <SelectItemIndicator>
                          <Check className="size-3.5" aria-hidden="true" />
                        </SelectItemIndicator>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </div>

        <div className="text-muted-foreground mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            {scope === 'weekly' && data.selectedWeek !== null ? (
              <>
                Week {data.selectedWeek}
                {stateBanner ? ` · ${stateBanner}` : ''}
                {data.defaultWeek === data.selectedWeek ? ' · Latest graded Week' : ''}
              </>
            ) : (
              <>All graded Current Picks · {data.season ?? ''} Season</>
            )}
          </span>
          <span>Ties share a rank · W-L-A</span>
        </div>
      </header>

      <section aria-label="Leaderboard standings" className="mt-5">
        <div className="hidden md:block">
          <Accordion aria-label="Player rankings" className="w-full max-w-none space-y-2.5">
            {standings.map((standing) => (
              <AccordionItem
                key={standing.player.id}
                value={standing.player.id}
                className={cn(
                  'border-border bg-card text-card-foreground overflow-hidden border',
                  standing.rank === 1 && 'border-primary/60',
                  standing.player.isCurrentUser && 'bg-accent/35',
                )}
              >
                <AccordionHeader className="m-0">
                  <AccordionTrigger className="hover:bg-accent/40 flex h-auto w-full items-center gap-4 px-4 py-3.5 text-left transition-colors">
                    <span className="font-heading w-8 shrink-0 text-center text-2xl font-bold tabular-nums">
                      {standing.rank}
                    </span>{' '}
                    <span
                      className="bg-muted text-foreground grid size-10 shrink-0 place-items-center font-mono text-xs font-bold"
                      aria-hidden="true"
                    >
                      {standing.player.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5 truncate font-semibold">
                        <span className="truncate">{standing.player.displayName}</span>
                        {standing.player.isCurrentUser && (
                          <span className="text-muted-foreground font-mono text-[11px] font-normal">
                            {' '}
                            (you)
                          </span>
                        )}
                      </span>{' '}
                      <span className="mt-1.5 block">
                        <ResultStrip
                          outcomes={standing.outcomes}
                          gameById={gameById}
                          weekLabel={stripWeekLabel}
                        />
                      </span>
                    </span>{' '}
                    <span className="shrink-0 text-right">
                      <span className="font-heading block text-2xl font-bold tabular-nums">
                        {formatRecord(standing.record)}
                      </span>{' '}
                      <span className="text-muted-foreground mt-0.5 block text-xs tabular-nums">
                        {formatRecordSecondary(standing.record)}
                      </span>
                    </span>
                    <ChevronDown
                      className="text-muted-foreground size-4 shrink-0 transition-transform duration-150 [[data-open]_&]:rotate-180"
                      aria-hidden="true"
                    />
                  </AccordionTrigger>
                </AccordionHeader>
                <AccordionPanel className="border-border bg-muted/25 border-t px-4 py-3.5">
                  <GameComparisonList
                    standing={standing}
                    selectedWeek={data.selectedWeek}
                    scope={scope}
                    gameById={gameById}
                    onSelectWeek={(week) => {
                      setScope('weekly')
                      onSelectWeek(week)
                    }}
                  />
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        <div className="md:hidden">
          <div className="border-border bg-card text-card-foreground divide-border divide-y border">
            {standings.map((standing) => (
              <DrawerTrigger
                key={standing.player.id}
                controller={compareDrawer}
                payload={standing.player.id}
                className={cn(
                  'hover:bg-accent/40 flex h-auto w-full items-center gap-3 px-3.5 py-3 text-left transition-colors',
                  standing.player.isCurrentUser && 'bg-accent/35',
                )}
              >
                <span className="sr-only">Compare picks for </span>
                <span className="font-heading w-6 shrink-0 text-center text-lg font-bold tabular-nums">
                  {standing.rank}
                </span>{' '}
                <span
                  className="bg-muted text-foreground grid size-8 shrink-0 place-items-center font-mono text-[11px] font-bold"
                  aria-hidden="true"
                >
                  {standing.player.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {standing.player.displayName}
                      {standing.player.isCurrentUser && (
                        <span className="text-muted-foreground ml-1 font-mono text-[10px] font-normal">
                          {' '}
                          (you)
                        </span>
                      )}
                    </span>{' '}
                    <span className="font-heading shrink-0 text-base font-bold tabular-nums">
                      {formatRecord(standing.record)}
                    </span>
                  </span>{' '}
                  <span className="mt-1 flex items-center justify-between gap-2">
                    <ResultStrip
                      outcomes={standing.outcomes}
                      gameById={gameById}
                      weekLabel={stripWeekLabel}
                      compact
                    />
                    <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                      {formatRecordSecondary(standing.record)}
                    </span>
                  </span>
                </span>
              </DrawerTrigger>
            ))}
          </div>

          <Drawer controller={compareDrawer} side="bottom">
            <DrawerBackdrop className="bg-black/45" />
            <DrawerContent<string>
              keepMounted
              initialFocus="content"
              className="border-border bg-card text-card-foreground flex max-h-[82dvh] w-full flex-col border-t shadow-2xl"
            >
              {(state) => {
                const active = state.payload ? standingsByPlayerId.get(state.payload) : undefined
                return (
                  <>
                    <div
                      className="bg-muted-foreground/30 mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full"
                      aria-hidden="true"
                    />
                    <div className="border-border flex items-start justify-between gap-3 border-b px-4 pt-3 pb-3">
                      <div className="min-w-0">
                        <DrawerTitle className="font-heading truncate text-lg font-bold">
                          {active
                            ? `${active.player.displayName} — ${scope === 'weekly' ? weeklyScopeLabel : 'Season'}`
                            : 'Player comparison'}
                        </DrawerTitle>
                        <DrawerDescription className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                          {active
                            ? `Rank #${active.rank} · ${formatRecord(active.record)} · ${formatRecordSecondary(active.record)}`
                            : 'Select a Player to compare Picks against actual winners.'}
                        </DrawerDescription>
                      </div>
                      <DrawerClose
                        aria-label="Close comparison"
                        className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 shrink-0 place-items-center border border-transparent"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </DrawerClose>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
                      {state.open && active && (
                        <GameComparisonList
                          standing={active}
                          selectedWeek={data.selectedWeek}
                          scope={scope}
                          gameById={gameById}
                          onSelectWeek={(week) => {
                            setScope('weekly')
                            onSelectWeek(week)
                          }}
                          singleColumn
                        />
                      )}
                    </div>
                  </>
                )
              }}
            </DrawerContent>
          </Drawer>
        </div>
      </section>

      <p className="text-muted-foreground mt-4 text-center text-xs leading-relaxed">
        Ranked by correct Picks (points); ties share a rank. Accuracy counts graded attempts only —
        Absent Picks and pending Games are excluded.
      </p>
    </main>
  )
}

function LeagueRouteComponent() {
  const data = Route.useLoaderData()
  const navigate = useNavigate({ from: Route.fullPath })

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
    <LeagueLeaderboardView
      data={data}
      onSelectWeek={(week) => {
        void navigate({ search: { week } })
      }}
    />
  )
}
