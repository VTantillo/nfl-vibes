// PROTOTYPE (throwaway) — Variant A: "Chronicle"
// Vertical timeline spine organized into sticky Week (regular season) and
// Round (postseason) sections, with a Player switcher and horizontal Week/Round
// jump strip. Bulk Initial Picks collapse to a compact chip summary; edits show
// inline old -> new diffs with expandable multi-revision Game chains; cascading
// postseason invalidations collapse into one amber callout card.

import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  GitCommitHorizontal,
  History,
  Pencil,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import {
  PLAYERS,
  RAW_PICKS,
  REASON_COPY,
  SECTION_MAP,
  SECTIONS,
  deriveGameChains,
  deriveRevisionGroups,
  formatShortTimestamp,
  type DerivedRevisionGroup,
  type GameRevisionChain,
  type PlayerId,
  type RevisionGroupLabel,
  type SectionKey,
  type Viewport,
} from './data'
import { cn } from '@/lib/utils'

function labelTone(label: RevisionGroupLabel) {
  switch (label) {
    case 'Initial Picks':
      return {
        dot: 'bg-stone-400 dark:bg-stone-500 ring-stone-200 dark:ring-stone-800',
        badge: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
        border: 'border-stone-200/90 dark:border-stone-800',
      }
    case 'Pick changed':
      return {
        dot: 'bg-orange-600 dark:bg-orange-500 ring-orange-100 dark:ring-orange-950',
        badge: 'bg-orange-50 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
        border: 'border-orange-200/80 dark:border-orange-900/50',
      }
    case 'Administrator replaced':
      return {
        dot: 'bg-stone-700 dark:bg-stone-300 ring-stone-200 dark:ring-stone-800',
        badge: 'bg-stone-200/80 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
        border: 'border-stone-300 dark:border-stone-700',
      }
    case 'Matchup changed':
      return {
        dot: 'bg-amber-500 dark:bg-amber-400 ring-amber-100 dark:ring-amber-950',
        badge: 'bg-amber-100/90 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300',
        border: 'border-amber-300/90 dark:border-amber-800/70',
      }
  }
}

export function VariantChronicle({
  viewer,
  viewport,
}: {
  viewer: PlayerId
  viewport: Viewport
}) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerId>(viewer)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [openChainGameId, setOpenChainGameId] = useState<string | null>(null)
  const [activeJump, setActiveJump] = useState<SectionKey | null>(null)

  useEffect(() => {
    setSelectedPlayer(viewer)
    setOpenChainGameId(null)
  }, [viewer])

  const groups = useMemo(
    () => deriveRevisionGroups(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )
  const chains = useMemo(
    () => deriveGameChains(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )

  // Group derived revision groups into sections: Postseason (WC, DIV, CONF, SB) + Regular (W12 -> W8)
  const sectionBuckets = useMemo(() => {
    const orderedKeys: SectionKey[] = ['WC', 'DIV', 'CONF', 'SB', 'W12', 'W11', 'W10', 'W9', 'W8']
    return orderedKeys
      .map((key) => {
        const sectionGroups = groups
          .filter((g) => g.primarySection === key)
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        return {
          section: SECTION_MAP[key],
          groups: sectionGroups,
        }
      })
      .filter((bucket) => bucket.groups.length > 0)
  }, [groups])

  const toggleGroup = (id: string) =>
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }))

  const jumpTo = (key: SectionKey) => {
    setActiveJump(key)
    const el = document.getElementById(`chronicle-sec-${key}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const player = PLAYERS.find((p) => p.id === selectedPlayer) ?? PLAYERS[0]
  const isPhone = viewport === 'phone'

  return (
    <div
      className={cn(
        'mx-auto w-full pb-28 pt-5 transition-all',
        isPhone
          ? 'max-w-[390px] border-x border-stone-200/80 bg-stone-50/70 shadow-sm dark:border-stone-800 dark:bg-stone-950'
          : 'max-w-3xl px-6',
      )}
    >
      {/* Header */}
      <header className={cn('border-b border-stone-200 pb-4 dark:border-stone-800', isPhone ? 'px-4' : '')}>
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-orange-700 uppercase dark:text-orange-400">
              Pick History
            </p>
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              {selectedPlayer === viewer ? 'Your timeline' : `${player.name}’s timeline`}
            </h1>
          </div>
          <span className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {groups.length} {groups.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {/* Player switcher */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {PLAYERS.map((p) => {
            const active = p.id === selectedPlayer
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPlayer(p.id)
                  setOpenChainGameId(null)
                }}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-orange-600 bg-orange-600 text-white dark:border-orange-500 dark:bg-orange-500 dark:text-stone-950'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
                )}
              >
                <span>{p.name}</span>
                {p.id === viewer && (
                  <span
                    className={cn(
                      'text-[10px]',
                      active ? 'text-orange-100 dark:text-stone-900/75' : 'text-stone-400',
                    )}
                  >
                    you
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Week / Round jump strip */}
        <div className="mt-2.5 flex items-center gap-1 overflow-x-auto pt-1">
          <span className="mr-1 shrink-0 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
            Jump
          </span>
          {SECTIONS.filter((s) => sectionBuckets.some((b) => b.section.key === s.key)).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => jumpTo(s.key)}
              className={cn(
                'shrink-0 rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                activeJump === s.key
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950'
                  : s.phase === 'postseason'
                    ? 'bg-amber-100/70 text-amber-900 hover:bg-amber-200/70 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'bg-stone-200/60 text-stone-700 hover:bg-stone-200 dark:bg-stone-800/80 dark:text-stone-300',
              )}
            >
              {s.shortLabel}
            </button>
          ))}
        </div>
      </header>

      {/* Vertical timeline spine */}
      <div className={cn('mt-4 space-y-7', isPhone ? 'px-4' : '')}>
        {sectionBuckets.map(({ section, groups: secGroups }) => (
          <section key={section.key} id={`chronicle-sec-${section.key}`} className="scroll-mt-4">
            <div className="sticky top-0 z-10 -mx-1 mb-3 flex items-center justify-between bg-stone-50/95 px-1 py-1.5 backdrop-blur dark:bg-stone-950/95">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase',
                    section.phase === 'postseason'
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
                  )}
                >
                  {section.phase === 'postseason' ? 'Postseason' : 'Regular'}
                </span>
                <h2 className="font-heading text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {section.label}
                </h2>
              </div>
              <span className="text-[11px] text-stone-500">
                {secGroups.length} {secGroups.length === 1 ? 'group' : 'groups'}
              </span>
            </div>

            <div className="relative ml-2.5 border-l-2 border-stone-200 pl-5 dark:border-stone-800">
              <div className="space-y-3.5">
                {secGroups.map((group) => (
                  <ChronicleGroupCard
                    key={group.id}
                    group={group}
                    chains={chains}
                    expanded={!!expandedGroups[group.id]}
                    onToggle={() => toggleGroup(group.id)}
                    openChainGameId={openChainGameId}
                    onToggleChain={(gid) =>
                      setOpenChainGameId((prev) => (prev === gid ? null : gid))
                    }
                  />
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function ChronicleGroupCard({
  group,
  chains,
  expanded,
  onToggle,
  openChainGameId,
  onToggleChain,
}: {
  group: DerivedRevisionGroup
  chains: Map<string, GameRevisionChain>
  expanded: boolean
  onToggle: () => void
  openChainGameId: string | null
  onToggleChain: (gameId: string) => void
}) {
  const tone = labelTone(group.label)
  const isBulkInitial = group.label === 'Initial Picks' && group.items.length > 2
  const showItems = !isBulkInitial || expanded

  return (
    <article
      className={cn(
        'relative rounded-xl border bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] dark:bg-stone-900/90',
        tone.border,
      )}
    >
      {/* Timeline dot */}
      <span
        className={cn(
          'absolute -left-[27px] top-4 size-3 rounded-full ring-4',
          tone.dot,
        )}
      />

      {/* Card header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold',
              tone.badge,
            )}
          >
            {group.label === 'Administrator replaced' && <Pencil className="size-3" />}
            {group.label === 'Matchup changed' && <AlertTriangle className="size-3" />}
            {group.label === 'Pick changed' && <GitCommitHorizontal className="size-3" />}
            {group.label === 'Initial Picks' && <Sparkles className="size-3" />}
            {group.label}
          </span>
          {group.isCascade && (
            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              {group.items.length} games cascaded
            </span>
          )}
        </div>
        <time className="text-[11px] tabular-nums text-stone-500">
          {formatShortTimestamp(group.timestamp)}
        </time>
      </div>

      {/* Cross-round cascade banner */}
      {group.isCascade && (
        <p className="mt-2 text-xs text-amber-900/90 dark:text-amber-200/90">
          {REASON_COPY.projected_matchup_changed} across{' '}
          <span className="font-semibold">
            {group.sectionsTouched.map((s) => SECTION_MAP[s].label).join(' → ')}
          </span>
          . Invalidated Picks became Absent until re-picked.
        </p>
      )}

      {/* Bulk initial picks summary */}
      {isBulkInitial && !expanded && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {group.items.slice(0, 5).map((item) => (
              <span
                key={item.gameId}
                className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300"
              >
                {item.newPick?.teamId}
              </span>
            ))}
            {group.items.length > 5 && (
              <span className="px-1 text-[11px] text-stone-500">
                +{group.items.length - 5} more
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-orange-700 hover:underline dark:text-orange-400"
          >
            Show {group.items.length}
            <ChevronDown className="size-3.5" />
          </button>
        </div>
      )}

      {/* Expanded item rows */}
      {showItems && (
        <div className="mt-2.5 divide-y divide-stone-100 dark:divide-stone-800/80">
          {group.items.map((item) => {
            const chain = chains.get(item.gameId)
            const chainOpen = openChainGameId === item.gameId
            return (
              <div key={item.gameId} className="py-2 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {group.isCascade && (
                        <span className="rounded bg-amber-100/80 px-1 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                          {SECTION_MAP[item.game.section].shortLabel}
                        </span>
                      )}
                      <span className="truncate text-xs font-medium text-stone-700 dark:text-stone-200">
                        {item.game.slotLabel}
                      </span>
                    </div>
                    {item.reason && !group.isCascade && (
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        {REASON_COPY[item.reason]}
                      </p>
                    )}
                  </div>

                  {/* Diff pill */}
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs">
                    {item.oldPick && (
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-400 line-through dark:bg-stone-800 dark:text-stone-500">
                        {item.oldPick.teamId}
                      </span>
                    )}
                    {item.oldPick && item.newPick && (
                      <ArrowRight className="size-3 text-stone-400" />
                    )}
                    {item.newPick ? (
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 font-semibold',
                          group.label === 'Pick changed'
                            ? 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-300'
                            : 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950',
                        )}
                      >
                        {item.newPick.teamId}
                      </span>
                    ) : (
                      <span className="rounded border border-dashed border-amber-400 px-1.5 py-0.5 font-sans text-[10px] font-medium text-amber-800 dark:border-amber-700 dark:text-amber-300">
                        {item.currentlyAbsent ? 'Absent' : 'Re-picked later'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Multi-revision chain toggle */}
                {item.gameChainLength > 1 && chain && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleChain(item.gameId)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-orange-700 dark:hover:text-orange-400"
                    >
                      <History className="size-3" />
                      {chainOpen
                        ? 'Hide game chain'
                        : `${item.gameChainLength} revisions on this game`}
                    </button>
                    {chainOpen && (
                      <div className="mt-2 rounded-lg border border-stone-200/80 bg-stone-50 p-2.5 dark:border-stone-800 dark:bg-stone-950/70">
                        <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                          Full revision chain · {item.game.slotLabel}
                        </p>
                        <ol className="space-y-1.5">
                          {chain.revisions.map((rev, idx) => (
                            <li
                              key={rev.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-stone-400">
                                  #{idx + 1}
                                </span>
                                <span
                                  className={cn(
                                    'rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold',
                                    rev.invalidatedAt === null
                                      ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-stone-950'
                                      : 'bg-stone-200/80 text-stone-500 line-through dark:bg-stone-800 dark:text-stone-400',
                                  )}
                                >
                                  {rev.teamId}
                                </span>
                                <span className="text-[11px] text-stone-500">
                                  {rev.invalidatedReason
                                    ? REASON_COPY[rev.invalidatedReason]
                                    : 'Current Pick'}
                                </span>
                              </div>
                              <span className="text-[10px] tabular-nums text-stone-400">
                                {formatShortTimestamp(rev.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          {isBulkInitial && (
            <button
              type="button"
              onClick={onToggle}
              className="mt-2 inline-flex items-center gap-0.5 pt-2 text-xs font-medium text-stone-500 hover:text-stone-900 dark:hover:text-stone-200"
            >
              Collapse <ChevronUp className="size-3.5" />
            </button>
          )}
        </div>
      )}
    </article>
  )
}
