import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  GitCommitHorizontal,
  History,
  Pencil,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'

import { readAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import {
  formatPickHistoryTimestamp,
  loadLeaguePickHistory,
  type DerivedRevisionGroup,
  type LeaguePickHistoryResult,
  type PickHistoryGroupItem,
  type PickRevisionEntry,
  type RevisionGroupLabel,
} from '@/lib/pick-history'
import { cn } from '@/lib/utils'

const historySearchSchema = z.object({
  player: z.string().min(1).optional().catch(undefined),
})

const loadPickHistoryServerFn = createServerFn({ method: 'GET' })
  .validator((input: { playerId?: string }) =>
    z
      .object({
        playerId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadLeaguePickHistory(db, {
      authCookie: readAuthCookie(),
      playerId: data.playerId,
    })
  })

export const Route = createFileRoute('/history')({
  validateSearch: historySearchSchema,
  loaderDeps: ({ search }) => ({ playerId: search.player }),
  loader: async ({ deps }) => {
    return loadPickHistoryServerFn({ data: { playerId: deps.playerId } })
  },
  component: PickHistoryRouteComponent,
})

type ReadyPickHistoryData = Extract<LeaguePickHistoryResult, { status: 'ready' }>

function groupTone(label: RevisionGroupLabel) {
  switch (label) {
    case 'Initial Picks':
      return {
        dot: 'bg-muted-foreground/70 ring-background',
        badge: 'border-border bg-muted text-muted-foreground',
        card: 'border-border bg-card',
      }
    case 'Pick changed':
      return {
        dot: 'bg-primary ring-background',
        badge: 'border-primary/40 bg-primary/10 text-primary',
        card: 'border-primary/35 bg-card',
      }
    case 'Administrator replaced':
      return {
        dot: 'bg-foreground/80 ring-background',
        badge: 'border-foreground/30 bg-muted text-foreground',
        card: 'border-foreground/30 bg-card',
      }
    case 'Matchup changed':
      return {
        dot: 'bg-amber-500 ring-background dark:bg-amber-400',
        badge:
          'border-amber-500/50 bg-amber-500/15 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-300',
        card: 'border-amber-500/60 bg-amber-500/[0.04] dark:border-amber-400/50 dark:bg-amber-950/20',
      }
  }
}

function GroupLabelBadge({ label }: { label: RevisionGroupLabel }) {
  const tone = groupTone(label)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
        tone.badge,
      )}
    >
      {label === 'Administrator replaced' && (
        <Pencil className="size-3 shrink-0" aria-hidden="true" />
      )}
      {label === 'Matchup changed' && (
        <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
      )}
      {label === 'Pick changed' && (
        <GitCommitHorizontal className="size-3 shrink-0" aria-hidden="true" />
      )}
      {label === 'Initial Picks' && <Sparkles className="size-3 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  )
}

function GameChainCollapsible({
  slotLabel,
  chain,
}: {
  slotLabel: string
  chain: ReadonlyArray<PickRevisionEntry>
}) {
  return (
    <Collapsible className="mt-1.5">
      <CollapsibleTrigger
        aria-label={`Toggle full revision chain for ${slotLabel}`}
        className="text-muted-foreground hover:text-primary focus-visible:outline-ring inline-flex items-center gap-1 font-mono text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {(state) => (
          <>
            <History className="size-3 shrink-0" aria-hidden="true" />
            <span>{state.open ? 'Hide game chain' : `${chain.length} revisions on this game`}</span>
          </>
        )}
      </CollapsibleTrigger>
      <CollapsiblePanel className="mt-2">
        <div className="border-border bg-muted/35 border p-2.5">
          <p className="text-muted-foreground mb-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
            Full revision chain · {slotLabel}
          </p>
          <ol className="space-y-1.5" aria-label={`Revision chain for ${slotLabel}`}>
            {chain.map((rev, idx) => (
              <li
                key={rev.pickId}
                className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
                    #{idx + 1}
                  </span>
                  <span
                    className={cn(
                      'border px-1.5 py-0.5 font-mono text-[11px] font-bold',
                      rev.isCurrent
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground line-through',
                    )}
                  >
                    {rev.teamId}
                  </span>
                  <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px]">
                    {rev.isAdministratorAction && (
                      <Pencil className="size-3 shrink-0" aria-hidden="true" />
                    )}
                    {rev.friendlyReason ?? 'Current Pick'}
                  </span>
                </div>
                <time className="text-muted-foreground font-mono text-[10px] tabular-nums">
                  {formatPickHistoryTimestamp(rev.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

function GroupItemRow({
  item,
  groupLabel,
  isCascade,
  chain,
}: {
  item: PickHistoryGroupItem
  groupLabel: RevisionGroupLabel
  isCascade: boolean
  chain: ReadonlyArray<PickRevisionEntry> | undefined
}) {
  return (
    <div className="py-2 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {isCascade && (
              <span className="border border-amber-500/50 bg-amber-500/15 px-1 py-px font-mono text-[9px] font-bold tracking-wider text-amber-900 uppercase dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-300">
                {item.sectionShortLabel}
              </span>
            )}
            <span className="text-foreground truncate text-xs font-semibold">{item.slotLabel}</span>
          </div>
          {item.friendlyReason && !isCascade && (
            <p className="text-muted-foreground mt-0.5 inline-flex items-center gap-1 text-[11px]">
              {item.isAdministratorAction && (
                <Pencil className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{item.friendlyReason}</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs">
          {item.oldPick && (
            <span className="border-border bg-muted text-muted-foreground border px-1.5 py-0.5 line-through">
              {item.oldPick.teamId}
            </span>
          )}
          {item.oldPick && item.newPick && (
            <ArrowRight className="text-muted-foreground size-3 shrink-0" aria-hidden="true" />
          )}
          {item.newPick ? (
            <span
              className={cn(
                'border px-1.5 py-0.5 font-bold',
                groupLabel === 'Pick changed'
                  ? 'border-primary/50 bg-primary/15 text-primary'
                  : 'border-foreground/20 bg-foreground text-background',
              )}
            >
              {item.newPick.teamId}
            </span>
          ) : (
            <span
              className={cn(
                'border px-1.5 py-0.5 font-sans text-[10px] font-semibold',
                item.currentlyAbsent
                  ? 'border-dashed border-amber-500/70 text-amber-900 dark:border-amber-400/60 dark:text-amber-300'
                  : 'border-border bg-muted/60 text-muted-foreground',
              )}
            >
              {item.currentlyAbsent ? 'Absent' : 'Re-picked'}
            </span>
          )}
        </div>
      </div>

      {item.gameChainLength > 1 && chain && (
        <GameChainCollapsible slotLabel={item.slotLabel} chain={chain} />
      )}
    </div>
  )
}

function RevisionGroupCard({
  group,
  sectionLabelByKey,
  gameChains,
}: {
  group: DerivedRevisionGroup
  sectionLabelByKey: Record<string, string>
  gameChains: Record<string, Array<PickRevisionEntry>>
}) {
  const tone = groupTone(group.label)
  const cascadeRoundPath = group.sectionsTouched
    .map((key) => sectionLabelByKey[key] ?? key)
    .join(' → ')

  return (
    <article
      aria-label={`${group.label} at ${formatPickHistoryTimestamp(group.timestamp)}`}
      className={cn('relative border p-3.5', tone.card)}
    >
      <span
        aria-hidden="true"
        className={cn('absolute top-4 -left-[25px] size-2.5 ring-4', tone.dot)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <GroupLabelBadge label={group.label} />
          {group.isCascade && (
            <span className="border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900 dark:text-amber-300">
              {group.items.length} slots cascaded
            </span>
          )}
        </div>
        <time className="text-muted-foreground font-mono text-[11px] tabular-nums">
          {formatPickHistoryTimestamp(group.timestamp)}
        </time>
      </div>

      {group.isCascade && (
        <p className="mt-2 text-xs text-amber-900 dark:text-amber-200">
          Playoff Projection changed this matchup across{' '}
          <span className="font-semibold">{cascadeRoundPath}</span>. Invalidated Picks became Absent
          until re-picked.
        </p>
      )}

      {group.isBulkInitial ? (
        <Collapsible className="mt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1" aria-label="Initial Picks summary chips">
              {group.items.slice(0, 6).map((item) => (
                <span
                  key={item.gameId}
                  className="border-border bg-muted text-foreground border px-1.5 py-0.5 font-mono text-[11px] font-semibold"
                >
                  {item.newPick?.teamId}
                </span>
              ))}
              {group.items.length > 6 && (
                <span className="text-muted-foreground self-center px-1 font-mono text-[11px]">
                  +{group.items.length - 6} more
                </span>
              )}
            </div>
            <CollapsibleTrigger
              aria-label={`Expand ${group.items.length} Initial Picks`}
              className="text-primary focus-visible:outline-ring inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {(state) => (
                <>
                  <span>{state.open ? 'Collapse' : `Show ${group.items.length}`}</span>
                  <ChevronDown
                    className={cn('size-3.5 transition-transform', state.open && 'rotate-180')}
                    aria-hidden="true"
                  />
                </>
              )}
            </CollapsibleTrigger>
          </div>
          <CollapsiblePanel className="border-border/80 mt-2.5 border-t pt-2.5">
            <div className="divide-border/60 divide-y">
              {group.items.map((item) => (
                <GroupItemRow
                  key={item.gameId}
                  item={item}
                  groupLabel={group.label}
                  isCascade={false}
                  chain={gameChains[item.gameId]}
                />
              ))}
            </div>
          </CollapsiblePanel>
        </Collapsible>
      ) : (
        <div className="divide-border/60 mt-2.5 divide-y">
          {group.items.map((item) => (
            <GroupItemRow
              key={item.gameId}
              item={item}
              groupLabel={group.label}
              isCascade={group.isCascade}
              chain={gameChains[item.gameId]}
            />
          ))}
        </div>
      )}
    </article>
  )
}

function PickHistoryView({
  data,
  onSelectPlayer,
}: {
  data: ReadyPickHistoryData
  onSelectPlayer: (playerId: string) => void
}) {
  const [activePlayerId, setActivePlayerId] = useState(data.selectedPlayerId)
  const [activeJumpKey, setActiveJumpKey] = useState<string | null>(null)

  const selectedPlayer =
    data.players.find((p) => p.playerId === data.selectedPlayerId) ?? data.players[0]
  const isViewer = data.selectedPlayerId === data.viewerPlayerId

  const sectionLabelByKey: Record<string, string> = {}
  for (const s of data.timeline.sections) {
    sectionLabelByKey[s.key] = s.label
  }

  const jumpToSection = (sectionKey: string) => {
    setActiveJumpKey(sectionKey)
    const sectionEl = document.getElementById(`history-section-${sectionKey}`)
    sectionEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const headingEl = document.getElementById(`history-heading-${sectionKey}`)
    headingEl?.focus({ preventScroll: true })
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-20 sm:px-6">
      <header className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-primary font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
              Pick History · {data.season} Season · {data.leagueName}
            </p>
            <h1 className="font-heading text-foreground mt-1 text-2xl font-bold tracking-tight uppercase sm:text-3xl">
              {isViewer ? 'Your timeline' : `${selectedPlayer?.displayName ?? 'Player'}’s timeline`}
            </h1>
          </div>
          <span className="border-border bg-muted text-muted-foreground border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums">
            {data.timeline.totalGroups} {data.timeline.totalGroups === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </header>

      <div className="border-border bg-background/95 sticky top-0 z-20 -mx-1 border-b px-1 py-2.5 backdrop-blur">
        <div className="overflow-x-auto pb-1">
          <ToggleGroup
            value={[activePlayerId]}
            deselectable={false}
            aria-label="League Players"
            onValueChange={(nextValues) => {
              const nextPlayerId = nextValues[0]
              if (!nextPlayerId || nextPlayerId === activePlayerId) return
              setActivePlayerId(nextPlayerId)
              onSelectPlayer(nextPlayerId)
            }}
            className="flex items-center gap-1.5"
          >
            {data.players.map((player) => (
              <Toggle
                key={player.playerId}
                value={player.playerId}
                className="border-border bg-background text-foreground hover:bg-accent focus-visible:outline-ring data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground inline-flex shrink-0 items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span>{player.displayName}</span>
                {player.isCurrentUser && (
                  <span className="font-mono text-[10px] uppercase opacity-75">you</span>
                )}
              </Toggle>
            ))}
          </ToggleGroup>
        </div>

        {data.timeline.jumpSections.length > 0 && (
          <nav
            aria-label="Jump to Week or Round"
            className="mt-2 flex items-center gap-1 overflow-x-auto pt-0.5 pb-0.5"
          >
            <span className="text-muted-foreground mr-1 shrink-0 font-mono text-[10px] font-semibold tracking-wider uppercase">
              Jump
            </span>
            {data.timeline.jumpSections.map((section) => {
              const isActive = activeJumpKey === section.key
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => jumpToSection(section.key)}
                  className={cn(
                    'focus-visible:outline-ring shrink-0 border px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                    isActive
                      ? 'border-foreground bg-foreground text-background'
                      : section.phase === 'postseason'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 hover:bg-amber-500/20 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'border-border bg-muted/60 text-foreground hover:bg-accent',
                  )}
                >
                  {section.shortLabel}
                </button>
              )
            })}
          </nav>
        )}
      </div>

      {data.timeline.sections.length === 0 ? (
        <section
          aria-label="Empty Pick History"
          className="border-border bg-card mt-6 border p-6 text-center"
        >
          <p className="text-foreground text-sm font-semibold">No Picks recorded yet.</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Revisions appear here automatically once Picks are saved for regular-season Weeks or
            postseason rounds.
          </p>
        </section>
      ) : (
        <div className="mt-4 space-y-7">
          {data.timeline.sections.map((section) => (
            <section
              key={section.key}
              id={`history-section-${section.key}`}
              aria-labelledby={`history-heading-${section.key}`}
              className="scroll-mt-28"
            >
              <div className="bg-background/95 sticky top-[88px] z-10 -mx-1 mb-3 flex items-center justify-between px-1 py-1.5 backdrop-blur">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
                      section.phase === 'postseason'
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'border-border bg-muted text-muted-foreground',
                    )}
                  >
                    {section.phase === 'postseason' ? 'Postseason' : 'Regular'}
                  </span>
                  <h2
                    id={`history-heading-${section.key}`}
                    tabIndex={-1}
                    className="font-heading text-foreground focus-visible:outline-ring text-lg font-bold uppercase focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {section.label}
                  </h2>
                </div>
                <span className="text-muted-foreground font-mono text-[11px] tabular-nums">
                  {section.groups.length} {section.groups.length === 1 ? 'group' : 'groups'}
                </span>
              </div>

              <div className="border-border relative ml-2.5 border-l-2 pl-5">
                <div className="space-y-3.5">
                  {section.groups.map((group) => (
                    <RevisionGroupCard
                      key={group.id}
                      group={group}
                      sectionLabelByKey={sectionLabelByKey}
                      gameChains={data.timeline.gameChains}
                    />
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  )
}

function PickHistoryRouteComponent() {
  const data = Route.useLoaderData()
  const navigate = useNavigate({ from: '/history' })

  if (data.status === 'unauthorized') {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <section className="border-border bg-card border p-6">
          <h1 className="font-heading text-foreground text-xl font-bold uppercase">Pick History</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Open your personal Invite Link to enter your League and explore Pick History.
          </p>
        </section>
      </main>
    )
  }

  return (
    <PickHistoryView
      key={data.selectedPlayerId}
      data={data}
      onSelectPlayer={(nextPlayerId) => {
        void navigate({
          search: (prev) => ({
            ...prev,
            player: nextPlayerId === data.viewerPlayerId ? undefined : nextPlayerId,
          }),
        })
      }}
    />
  )
}
