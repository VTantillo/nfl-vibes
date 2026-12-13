import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import {
  createTooltipController,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ui-sdk/react/tooltip'
import { AlertTriangle, Check, ChevronDown, Info, TableProperties } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'

import { readAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import {
  ACTUAL_STANDINGS_VIEW,
  loadProjectedStandings,
  type ProjectedDivisionStandings,
  type ProjectedDivisionTeam,
  type ProjectedStandingsResult,
  type TeamRecord,
  type TiebreakerReason,
} from '@/lib/projected-standings'
import { cn } from '@/lib/utils'

const standingsSearchSchema = z.object({
  player: z.string().min(1).optional().catch(undefined),
})

const loadStandings = createServerFn({ method: 'GET' })
  .validator((input: { playerId?: string }) =>
    z
      .object({
        playerId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadProjectedStandings(db, {
      authCookie: readAuthCookie(),
      playerId: data.playerId,
    })
  })

export const Route = createFileRoute('/standings')({
  validateSearch: standingsSearchSchema,
  loaderDeps: ({ search }) => ({ playerId: search.player }),
  loader: async ({ deps }) => {
    return loadStandings({ data: { playerId: deps.playerId } })
  },
  component: StandingsRouteComponent,
})

type ReadyStandingsData = Extract<ProjectedStandingsResult, { status: 'ready' }>

const ACTUAL_VIEW_LABEL = 'Actual NFL (Results only)'

const TIEBREAKER_META: Record<TiebreakerReason, { shortLabel: string; description: string }> = {
  head_to_head: {
    shortLabel: 'H2H',
    description: 'Broken by head-to-head record among tied clubs',
  },
  division: {
    shortLabel: 'DIV',
    description: 'Broken by division won-lost-tied percentage',
  },
  common_games: {
    shortLabel: 'CMN',
    description: 'Broken by common-Games won-lost-tied percentage',
  },
  conference: {
    shortLabel: 'CONF',
    description: 'Broken by conference won-lost-tied percentage',
  },
  sov: {
    shortLabel: 'SOV',
    description: 'Broken by Strength of Victory',
  },
  sos: {
    shortLabel: 'SOS',
    description: 'Broken by Strength of Schedule',
  },
  player_pick_faith: {
    shortLabel: 'Affinity',
    description:
      'Post-SOS fallback: Player Season Pick Affinity (official ladder tied through SOS)',
  },
  actual_point_diff: {
    shortLabel: 'Pt Diff',
    description:
      'Post-SOS fallback: actual NFL point differential (official ladder tied through SOS)',
  },
  unresolved_tie: {
    shortLabel: 'Unresolved',
    description:
      'Post-SOS fallback: ascending Team abbreviation (official ladder and fallbacks tied)',
  },
}

function formatWlt(record: TeamRecord): string {
  return record.ties > 0
    ? `${record.wins}-${record.losses}-${record.ties}`
    : `${record.wins}-${record.losses}`
}

function formatPct(value: number): string {
  if (value >= 1) return '1.000'
  return value.toFixed(3).replace(/^0/, '')
}

function formatPlayerLabel(player: { displayName: string; isCurrentUser: boolean }): string {
  return player.isCurrentUser ? `${player.displayName} (you)` : player.displayName
}

function formatTiebreakTooltip(team: ProjectedDivisionTeam): string {
  const strength = `SOV ${formatPct(team.sov)} · SOS ${formatPct(team.sos)}`
  if (team.tiebreakerReason === null) return strength
  return `${TIEBREAKER_META[team.tiebreakerReason].description}. ${strength}`
}

function TiebreakerCell({
  team,
  controller,
}: {
  team: ProjectedDivisionTeam
  controller: ReturnType<typeof createTooltipController<ProjectedDivisionTeam>>
}) {
  if (team.tiebreakerReason === null) {
    return (
      <TooltipTrigger
        controller={controller}
        payload={team}
        aria-label={`${team.teamId} strength of victory and schedule`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center justify-center p-1 transition-colors"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
    )
  }

  const meta = TIEBREAKER_META[team.tiebreakerReason]

  return (
    <TooltipTrigger
      controller={controller}
      payload={team}
      aria-label={`${team.teamId} tiebreaker: ${meta.shortLabel}`}
      className={cn(
        'inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase transition-colors',
        team.unresolvedTie
          ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
          : 'border-border bg-muted text-muted-foreground hover:text-foreground',
      )}
    >
      {team.unresolvedTie && <AlertTriangle className="size-2.5 shrink-0" aria-hidden="true" />}
      {meta.shortLabel}
    </TooltipTrigger>
  )
}

function DivisionTableCard({
  division,
  tiebreakTooltip,
}: {
  division: ProjectedDivisionStandings
  tiebreakTooltip: ReturnType<typeof createTooltipController<ProjectedDivisionTeam>>
}) {
  return (
    <section
      aria-label={division.divisionName}
      className="border-border bg-card text-card-foreground border"
    >
      <div className="border-border bg-muted/35 flex items-center justify-between border-b px-3.5 py-2.5">
        <h3 className="font-heading text-sm font-bold tracking-wide uppercase">
          {division.divisionName}
        </h3>
        <span className="text-muted-foreground font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
          {division.conference}
        </span>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-border text-muted-foreground border-b font-mono text-[10px] uppercase">
            <th scope="col" className="w-7 py-2 pl-3 text-left font-semibold">
              #
            </th>
            <th scope="col" className="py-2 pr-2 text-left font-semibold">
              Team
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              W-L-T
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              PCT
            </th>
            <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
              DIV
            </th>
            <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
              CONF
            </th>
            <th scope="col" className="py-2 pr-3 pl-2 text-right font-semibold">
              Tiebreak
            </th>
          </tr>
        </thead>
        <tbody className="divide-border/70 divide-y">
          {division.teams.map((team) => (
            <tr
              key={team.teamId}
              className={cn('transition-colors', team.divisionRank === 1 && 'bg-primary/5')}
            >
              <td className="py-2.5 pl-3 font-mono font-bold tabular-nums">{team.divisionRank}</td>
              <td className="py-2.5 pr-2">
                <span className="inline-flex items-baseline gap-1.5">
                  <span className="font-mono font-bold">{team.teamId}</span>
                  <span className="text-muted-foreground hidden truncate sm:inline">
                    {team.shortName}
                  </span>
                </span>
              </td>
              <td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums">
                {formatWlt(team.record)}
              </td>
              <td className="text-muted-foreground px-2 py-2.5 text-right font-mono tabular-nums">
                {formatPct(team.record.winPct)}
              </td>
              <td className="text-muted-foreground hidden px-2 py-2.5 text-right font-mono tabular-nums sm:table-cell">
                {formatWlt(team.divisionRecord)}
              </td>
              <td className="text-muted-foreground hidden px-2 py-2.5 text-right font-mono tabular-nums sm:table-cell">
                {formatWlt(team.conferenceRecord)}
              </td>
              <td className="py-2.5 pr-3 pl-2 text-right">
                <TiebreakerCell team={team} controller={tiebreakTooltip} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function ProjectedStandingsView({
  data,
  onSelectView,
}: {
  data: ReadyStandingsData
  onSelectView: (viewId: string) => void
}) {
  const currentViewId =
    data.mode === 'actual'
      ? ACTUAL_STANDINGS_VIEW
      : (data.targetPlayer?.id ?? ACTUAL_STANDINGS_VIEW)
  const [pendingViewId, setPendingViewId] = useState<string | null>(null)
  const [lastPropViewId, setLastPropViewId] = useState(currentViewId)
  const [tiebreakTooltip] = useState(() => createTooltipController<ProjectedDivisionTeam>())

  if (currentViewId !== lastPropViewId) {
    setLastPropViewId(currentViewId)
    setPendingViewId(null)
  }

  const viewItems = useMemo(
    () => [
      { value: ACTUAL_STANDINGS_VIEW, label: ACTUAL_VIEW_LABEL },
      ...data.players.map((player) => ({
        value: player.id,
        label: formatPlayerLabel(player),
      })),
    ],
    [data.players],
  )

  const activeViewValue =
    pendingViewId !== null && viewItems.some((item) => item.value === pendingViewId)
      ? pendingViewId
      : currentViewId

  const hasUnresolvedTies = useMemo(
    () =>
      data.conferences.some((conf) =>
        conf.divisions.some((div) => div.teams.some((team) => team.unresolvedTie)),
      ),
    [data.conferences],
  )

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-border bg-card text-card-foreground border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center">
              <TableProperties className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
                {data.season ? `${data.season} Season` : 'League'} · {data.leagueName}
              </p>
              <h1 className="text-foreground truncate text-2xl font-black tracking-tight uppercase sm:text-3xl">
                {data.mode === 'actual' ? 'Actual Standings' : 'Projected Standings'}
              </h1>
            </div>
          </div>

          <Field className="flex flex-row items-center gap-2">
            <FieldLabel className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
              View
            </FieldLabel>
            <Select
              items={viewItems}
              value={activeViewValue}
              onValueChange={(next) => {
                if (!next) return
                setPendingViewId(next)
                onSelectView(next)
              }}
            >
              <SelectTrigger className="border-input bg-background text-foreground inline-flex h-9 min-w-48 items-center justify-between gap-2 border px-3 text-xs font-semibold">
                <SelectValue />
                <ChevronDown
                  className="text-muted-foreground size-3.5 shrink-0"
                  aria-hidden="true"
                />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover text-popover-foreground z-50 max-h-72 overflow-y-auto border p-1 shadow-md">
                {viewItems.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    label={item.label}
                    className="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-default items-center justify-between gap-3 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-medium">{item.label}</span>
                    <SelectItemIndicator>
                      <Check className="size-3.5" aria-hidden="true" />
                    </SelectItemIndicator>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="border-border text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs tabular-nums">
          <span>
            {data.mode === 'actual' ? (
              <>
                {data.coverage.resultedGames} final · {data.coverage.omittedGames} remaining
                unplayed
              </>
            ) : (
              <>
                {data.coverage.resultedGames} actual · {data.coverage.pickedRemainingGames} picked ·{' '}
                {data.coverage.omittedGames} unpicked omitted
              </>
            )}
          </span>
          <span>Hover or tap Tiebreak for SOV &amp; SOS</span>
        </div>
      </header>

      <div className="mt-6 space-y-8">
        {data.conferences.map((conf) => (
          <section key={conf.conference} aria-label={`${conf.conference} divisions`}>
            <h2 className="text-foreground mb-3 font-mono text-xs font-bold tracking-[0.18em] uppercase">
              {conf.conference} Conference
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {conf.divisions.map((division) => (
                <DivisionTableCard
                  key={division.divisionId}
                  division={division}
                  tiebreakTooltip={tiebreakTooltip}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <Tooltip controller={tiebreakTooltip} toggleable delay={200}>
        <TooltipContent<ProjectedDivisionTeam>
          side="top"
          align="end"
          sideOffset={6}
          className="border-border bg-popover text-popover-foreground z-50 max-w-xs border px-2.5 py-1.5 text-xs leading-snug shadow-md"
        >
          {(state) => (state.payload ? formatTiebreakTooltip(state.payload) : null)}
        </TooltipContent>
      </Tooltip>

      {hasUnresolvedTies && (
        <aside className="text-muted-foreground mt-6 flex items-start gap-2.5 border border-amber-500/40 bg-amber-500/5 p-3.5 text-xs leading-relaxed">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <p>
            Amber tiebreak badges mark ties that remained equal through Strength of Schedule.
            Because winner-only Picks do not fabricate score margins or touchdowns, those ties are
            ordered deterministically by Season Pick Affinity, actual NFL point differential, then
            ascending Team abbreviation.
          </p>
        </aside>
      )}
    </main>
  )
}

function StandingsRouteComponent() {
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
    <ProjectedStandingsView
      data={data}
      onSelectView={(viewId) => {
        void navigate({ search: { player: viewId } })
      }}
    />
  )
}
