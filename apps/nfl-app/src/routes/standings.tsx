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
  type ProjectedConferenceStandings,
  type ProjectedDivisionStandings,
  type ProjectedPlayoffSeed,
  type ProjectedStandingsResult,
  type TeamProjectionDelta,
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

type TiebreakTooltipPayload = {
  teamId: string
  tiebreakerReason: TiebreakerReason | null
  unresolvedTie: boolean
  sov: number
  sos: number
}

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

function formatTiebreakTooltip(payload: TiebreakTooltipPayload): string {
  const strength = `SOV ${formatPct(payload.sov)} · SOS ${formatPct(payload.sos)}`
  if (payload.tiebreakerReason === null) return strength
  return `${TIEBREAKER_META[payload.tiebreakerReason].description}. ${strength}`
}

function formatRecordDelta(delta: TeamProjectionDelta): string | null {
  if (delta.wins === 0 && delta.losses === 0 && delta.ties === 0) return null
  const parts = [`+${delta.wins}`, `-${delta.losses}`]
  if (delta.ties > 0) parts.push(`${delta.ties}T`)
  return parts.join('/')
}

function RankDeltaBadge({ value, label }: { value: number; label: string }) {
  if (value === 0) return null
  const isUp = value > 0
  return (
    <span
      aria-label={label}
      className={cn(
        'font-mono text-[10px] font-semibold tabular-nums',
        isUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400',
      )}
    >
      {isUp ? `▲${value}` : `▼${Math.abs(value)}`}
    </span>
  )
}

function PlayoffStatusBadge({ delta }: { delta: TeamProjectionDelta }) {
  if (delta.playoffStatus === 'in') {
    return (
      <span className="border border-emerald-500/40 bg-emerald-500/10 px-1 py-0.5 font-mono text-[9px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
        IN
      </span>
    )
  }
  if (delta.playoffStatus === 'out') {
    return (
      <span className="border border-rose-500/40 bg-rose-500/10 px-1 py-0.5 font-mono text-[9px] font-bold tracking-wider text-rose-700 uppercase dark:text-rose-300">
        OUT
      </span>
    )
  }
  return null
}

function SeedDeltaCell({ delta }: { delta: TeamProjectionDelta }) {
  if (delta.playoffStatus === 'in') {
    return <PlayoffStatusBadge delta={delta} />
  }
  if (delta.playoffSeed !== null && delta.playoffSeed !== 0) {
    return (
      <RankDeltaBadge
        value={delta.playoffSeed}
        label={
          delta.playoffSeed > 0
            ? `Up ${delta.playoffSeed} playoff seeds vs Actual NFL`
            : `Down ${Math.abs(delta.playoffSeed)} playoff seeds vs Actual NFL`
        }
      />
    )
  }
  return <span className="text-muted-foreground font-mono text-[10px]">—</span>
}

function TiebreakerCell({
  payload,
  controller,
}: {
  payload: TiebreakTooltipPayload
  controller: ReturnType<typeof createTooltipController<TiebreakTooltipPayload>>
}) {
  if (payload.tiebreakerReason === null) {
    return (
      <TooltipTrigger
        controller={controller}
        payload={payload}
        aria-label={`${payload.teamId} strength of victory and schedule`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center justify-center p-1 transition-colors"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
    )
  }

  const meta = TIEBREAKER_META[payload.tiebreakerReason]

  return (
    <TooltipTrigger
      controller={controller}
      payload={payload}
      aria-label={`${payload.teamId} tiebreaker: ${meta.shortLabel}`}
      className={cn(
        'inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide uppercase transition-colors',
        payload.unresolvedTie
          ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300'
          : 'border-border bg-muted text-muted-foreground hover:text-foreground',
      )}
    >
      {payload.unresolvedTie && <AlertTriangle className="size-2.5 shrink-0" aria-hidden="true" />}
      {meta.shortLabel}
    </TooltipTrigger>
  )
}

function PlayoffProjectionCard({
  conference,
  showDeltas,
  tiebreakTooltip,
}: {
  conference: ProjectedConferenceStandings
  showDeltas: boolean
  tiebreakTooltip: ReturnType<typeof createTooltipController<TiebreakTooltipPayload>>
}) {
  return (
    <section
      aria-label={`${conference.conference} Playoff Projection`}
      className="border-border bg-card text-card-foreground border"
    >
      <div className="border-border bg-muted/35 flex items-center justify-between border-b px-3.5 py-2.5">
        <h3 className="font-heading text-sm font-bold tracking-wide uppercase">
          {conference.conference} Playoff Seeds
        </h3>
        <span className="text-muted-foreground font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
          1–4 Div · 5–7 WC
        </span>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-border text-muted-foreground border-b font-mono text-[10px] uppercase">
            <th scope="col" className="w-12 py-2 pl-3 text-left font-semibold">
              Seed
            </th>
            <th scope="col" className="py-2 pr-2 text-left font-semibold">
              Team
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              W-L-T
            </th>
            {showDeltas && (
              <th scope="col" className="px-2 py-2 text-right font-semibold">
                vs NFL
              </th>
            )}
            <th scope="col" className="py-2 pr-3 pl-2 text-right font-semibold">
              Tiebreak
            </th>
          </tr>
        </thead>
        <tbody className="divide-border/70 divide-y">
          {conference.playoffSeeds.map((seed: ProjectedPlayoffSeed, index) => {
            const recordDelta = showDeltas ? formatRecordDelta(seed.delta) : null
            const isWildCardBoundary =
              !seed.isDivisionWinner &&
              index > 0 &&
              conference.playoffSeeds[index - 1]?.isDivisionWinner

            return (
              <tr
                key={seed.teamId}
                className={cn(
                  'transition-colors',
                  seed.hasBye && 'bg-primary/5',
                  isWildCardBoundary && 'border-border border-t-2',
                )}
              >
                <td className="py-2.5 pl-3 font-mono font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span>#{seed.seed}</span>
                    {seed.hasBye && (
                      <span className="bg-primary/15 text-primary px-1 py-0.5 text-[9px] font-bold tracking-wider uppercase">
                        BYE
                      </span>
                    )}
                  </span>
                </td>
                <td className="py-2.5 pr-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono font-bold">{seed.teamId}</span>
                    <span className="text-muted-foreground hidden truncate sm:inline">
                      {seed.shortName}
                    </span>
                    <span className="text-muted-foreground font-mono text-[10px] uppercase">
                      {seed.isDivisionWinner
                        ? seed.divisionName.replace(`${seed.conference} `, '')
                        : 'WC'}
                    </span>
                  </div>
                </td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                  <span className="font-semibold">{formatWlt(seed.record)}</span>
                  {recordDelta && (
                    <span className="text-muted-foreground ml-1.5 text-[10px]">
                      ({recordDelta})
                    </span>
                  )}
                </td>
                {showDeltas && (
                  <td className="px-2 py-2.5 text-right">
                    <SeedDeltaCell delta={seed.delta} />
                  </td>
                )}
                <td className="py-2.5 pr-3 pl-2 text-right">
                  <TiebreakerCell payload={seed} controller={tiebreakTooltip} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function ConferenceTableCard({
  conference,
  showDeltas,
  tiebreakTooltip,
}: {
  conference: ProjectedConferenceStandings
  showDeltas: boolean
  tiebreakTooltip: ReturnType<typeof createTooltipController<TiebreakTooltipPayload>>
}) {
  return (
    <section
      aria-label={`${conference.conference} Conference Standings`}
      className="border-border bg-card text-card-foreground border"
    >
      <div className="border-border bg-muted/35 flex items-center justify-between border-b px-3.5 py-2.5">
        <h3 className="font-heading text-sm font-bold tracking-wide uppercase">
          {conference.conference} Standings
        </h3>
        <span className="text-muted-foreground font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
          1–{conference.teams.length}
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
          {conference.teams.map((team) => {
            const recordDelta = showDeltas ? formatRecordDelta(team.delta) : null
            return (
              <tr
                key={team.teamId}
                className={cn('transition-colors', team.conferenceRank === 1 && 'bg-primary/5')}
              >
                <td className="py-2.5 pl-3 font-mono font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <span>{team.conferenceRank}</span>
                    {showDeltas && (
                      <RankDeltaBadge
                        value={team.delta.conferenceRank}
                        label={
                          team.delta.conferenceRank > 0
                            ? `Up ${team.delta.conferenceRank} in conference vs Actual NFL`
                            : `Down ${Math.abs(team.delta.conferenceRank)} in conference vs Actual NFL`
                        }
                      />
                    )}
                  </span>
                </td>
                <td className="py-2.5 pr-2">
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold">{team.teamId}</span>
                    <span className="text-muted-foreground hidden truncate sm:inline">
                      {team.shortName}
                    </span>
                    {team.playoffSeed !== null && (
                      <span className="border-border bg-muted text-muted-foreground border px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums">
                        #{team.playoffSeed}
                      </span>
                    )}
                    {showDeltas && <PlayoffStatusBadge delta={team.delta} />}
                  </span>
                </td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                  <span className="font-semibold">{formatWlt(team.record)}</span>
                  {recordDelta && (
                    <span className="text-muted-foreground ml-1 text-[10px]">({recordDelta})</span>
                  )}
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
                  <TiebreakerCell payload={team} controller={tiebreakTooltip} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function DivisionTableCard({
  division,
  showDeltas,
  tiebreakTooltip,
}: {
  division: ProjectedDivisionStandings
  showDeltas: boolean
  tiebreakTooltip: ReturnType<typeof createTooltipController<TiebreakTooltipPayload>>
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
          {division.teams.map((team) => {
            const recordDelta = showDeltas ? formatRecordDelta(team.delta) : null
            return (
              <tr
                key={team.teamId}
                className={cn('transition-colors', team.divisionRank === 1 && 'bg-primary/5')}
              >
                <td className="py-2.5 pl-3 font-mono font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <span>{team.divisionRank}</span>
                    {showDeltas && (
                      <RankDeltaBadge
                        value={team.delta.divisionRank}
                        label={
                          team.delta.divisionRank > 0
                            ? `Up ${team.delta.divisionRank} in division vs Actual NFL`
                            : `Down ${Math.abs(team.delta.divisionRank)} in division vs Actual NFL`
                        }
                      />
                    )}
                  </span>
                </td>
                <td className="py-2.5 pr-2">
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold">{team.teamId}</span>
                    <span className="text-muted-foreground hidden truncate sm:inline">
                      {team.shortName}
                    </span>
                    {team.playoffSeed !== null && (
                      <span className="border-border bg-muted text-muted-foreground border px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums">
                        #{team.playoffSeed}
                      </span>
                    )}
                    {showDeltas && <PlayoffStatusBadge delta={team.delta} />}
                  </span>
                </td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                  <span className="font-semibold">{formatWlt(team.record)}</span>
                  {recordDelta && (
                    <span className="text-muted-foreground ml-1 text-[10px]">({recordDelta})</span>
                  )}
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
                  <TiebreakerCell payload={team} controller={tiebreakTooltip} />
                </td>
              </tr>
            )
          })}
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
  const [tiebreakTooltip] = useState(() => createTooltipController<TiebreakTooltipPayload>())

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

  const showDeltas = data.mode === 'player'

  const hasUnresolvedTies = useMemo(
    () =>
      data.conferences.some(
        (conf) =>
          conf.playoffSeeds.some((seed) => seed.unresolvedTie) ||
          conf.teams.some((team) => team.unresolvedTie) ||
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

      <section aria-label="Playoff Projection" className="mt-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-foreground font-mono text-xs font-bold tracking-[0.18em] uppercase">
            {data.mode === 'actual' ? 'Actual Playoff Field' : 'Playoff Projection'}
          </h2>
          {showDeltas && (
            <span className="text-muted-foreground font-mono text-[10px] uppercase">
              Deltas vs Actual NFL Standings (results only)
            </span>
          )}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {data.conferences.map((conf) => (
            <PlayoffProjectionCard
              key={conf.conference}
              conference={conf}
              showDeltas={showDeltas}
              tiebreakTooltip={tiebreakTooltip}
            />
          ))}
        </div>
      </section>

      <section aria-label="Conference Standings" className="mt-8">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-foreground font-mono text-xs font-bold tracking-[0.18em] uppercase">
            {data.mode === 'actual' ? 'Actual Conference Standings' : 'Conference Standings'}
          </h2>
          <span className="text-muted-foreground font-mono text-[10px] uppercase">
            Ordered by overall record · NFL tiebreakers
          </span>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {data.conferences.map((conf) => (
            <ConferenceTableCard
              key={conf.conference}
              conference={conf}
              showDeltas={showDeltas}
              tiebreakTooltip={tiebreakTooltip}
            />
          ))}
        </div>
      </section>

      <div className="mt-8 space-y-8">
        {data.conferences.map((conf) => (
          <section key={conf.conference} aria-label={`${conf.conference} divisions`}>
            <h2 className="text-foreground mb-3 font-mono text-xs font-bold tracking-[0.18em] uppercase">
              {conf.conference} Divisions
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {conf.divisions.map((division) => (
                <DivisionTableCard
                  key={division.divisionId}
                  division={division}
                  showDeltas={showDeltas}
                  tiebreakTooltip={tiebreakTooltip}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <Tooltip controller={tiebreakTooltip} toggleable delay={200}>
        <TooltipContent<TiebreakTooltipPayload>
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
            Amber tiebreak badges mark division ranks, conference ranks, or playoff seeds that
            remained equal through Strength of Schedule. Because winner-only Picks do not fabricate
            score margins or touchdowns, those ties are ordered deterministically by Season Pick
            Affinity, actual NFL point differential, then ascending Team abbreviation.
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
