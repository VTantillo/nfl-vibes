// PROTOTYPE (throwaway) — Variant C: "Chapters"
// Phone-first high-density index + visual Season Scrubber + focused bottom sheet
// inspector. Every Week & Postseason Round appears on a visual pip strip showing
// revision activity at a glance; tapping any compact revision-group row opens a
// sheet with linked old -> new Picks, invalidation reasons, and a dedicated
// "Game Chain" drill-down for multi-revision games.

import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  GitCommitHorizontal,
  History,
  Pencil,
  Sparkles,
  X,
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
  type PlayerId,
  type RevisionGroupLabel,
  type SectionKey,
  type Viewport,
} from './data'
import { cn } from '@/lib/utils'

type FilterKind = 'all' | 'changes' | 'cascades' | 'admin'

export function VariantChapters({
  viewer,
  viewport,
}: {
  viewer: PlayerId
  viewport: Viewport
}) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerId>(viewer)
  const [sectionFilter, setSectionFilter] = useState<SectionKey | 'ALL'>('ALL')
  const [kindFilter, setKindFilter] = useState<FilterKind>('all')
  const [sheetGroupId, setSheetGroupId] = useState<string | null>(null)
  const [sheetChainGameId, setSheetChainGameId] = useState<string | null>(null)

  useEffect(() => {
    setSelectedPlayer(viewer)
    setSectionFilter('ALL')
    setSheetGroupId(null)
    setSheetChainGameId(null)
  }, [viewer])

  const allGroups = useMemo(
    () => deriveRevisionGroups(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )
  const chains = useMemo(
    () => deriveGameChains(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )

  const filteredGroups = useMemo(() => {
    return allGroups
      .filter((g) => {
        if (sectionFilter !== 'ALL' && !g.sectionsTouched.includes(sectionFilter)) return false
        if (kindFilter === 'changes') return g.label === 'Pick changed'
        if (kindFilter === 'cascades') return g.label === 'Matchup changed'
        if (kindFilter === 'admin') return g.label === 'Administrator replaced'
        return true
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  }, [allGroups, sectionFilter, kindFilter])

  const activeGroup: DerivedRevisionGroup | null =
    allGroups.find((g) => g.id === sheetGroupId) ?? null
  const activeChain = sheetChainGameId ? chains.get(sheetChainGameId) ?? null : null

  const isPhone = viewport === 'phone'
  const player = PLAYERS.find((p) => p.id === selectedPlayer) ?? PLAYERS[0]

  return (
    <div
      className={cn(
        'relative mx-auto w-full pb-28 pt-5 transition-all',
        isPhone
          ? 'max-w-[390px] border-x border-stone-200/80 bg-stone-50/70 px-3.5 dark:border-stone-800 dark:bg-stone-950'
          : 'max-w-3xl px-6',
      )}
    >
      {/* Header + Player pills */}
      <header className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-orange-700 uppercase dark:text-orange-400">
              Pick History · Index
            </p>
            <h1 className="font-heading text-2xl font-semibold text-stone-900 dark:text-stone-50">
              {selectedPlayer === viewer ? 'Your Pick History' : `${player.name}’s Pick History`}
            </h1>
          </div>
          <span className="font-mono text-xs text-stone-500">
            {filteredGroups.length}/{allGroups.length}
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
                  setSectionFilter('ALL')
                  setSheetGroupId(null)
                  setSheetChainGameId(null)
                }}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-950'
                    : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300',
                )}
              >
                {p.name}
                {p.id === viewer ? ' · you' : ''}
              </button>
            )
          })}
        </div>
      </header>

      {/* Visual Season Scrubber: Weeks + Postseason Rounds with activity pips */}
      <div className="rounded-xl border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
            Season scrubber · tap to jump
          </span>
          {sectionFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSectionFilter('ALL')}
              className="text-[10px] font-semibold text-orange-700 hover:underline dark:text-orange-400"
            >
              Show all
            </button>
          )}
        </div>
        <div className="grid grid-cols-9 gap-1">
          {SECTIONS.map((s) => {
            const secGroups = allGroups.filter((g) => g.sectionsTouched.includes(s.key))
            const hasActivity = secGroups.length > 0
            const active = sectionFilter === s.key
            return (
              <button
                key={s.key}
                type="button"
                disabled={!hasActivity}
                onClick={() => setSectionFilter(active ? 'ALL' : s.key)}
                className={cn(
                  'flex flex-col items-center rounded-lg border px-1 py-1.5 transition-colors',
                  active
                    ? 'border-orange-600 bg-orange-50 dark:border-orange-400 dark:bg-orange-950/60'
                    : hasActivity
                      ? 'border-stone-200/80 bg-stone-50 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-950'
                      : 'cursor-not-allowed border-transparent bg-transparent opacity-35',
                )}
              >
                <span
                  className={cn(
                    'text-[10px] font-semibold',
                    s.phase === 'postseason'
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-stone-700 dark:text-stone-300',
                  )}
                >
                  {s.shortLabel.replace('Wk ', 'W')}
                </span>
                <div className="mt-1 flex h-2 items-center gap-0.5">
                  {secGroups.slice(0, 4).map((g) => (
                    <span
                      key={g.id}
                      className={cn(
                        'size-1.5 rounded-full',
                        pipColor(g.label),
                      )}
                    />
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Filter chips */}
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'All events'],
            ['changes', 'Pick changed'],
            ['cascades', 'Matchup changed'],
            ['admin', 'Admin'],
          ] as [FilterKind, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setKindFilter(key)}
            className={cn(
              'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
              kindFilter === key
                ? 'border-orange-600 bg-orange-600 text-white dark:border-orange-500 dark:bg-orange-500 dark:text-stone-950'
                : 'border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Compact, high-density event index */}
      <div className="mt-3 divide-y divide-stone-200/80 overflow-hidden rounded-xl border border-stone-200 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-900">
        {filteredGroups.length === 0 ? (
          <p className="p-6 text-center text-xs text-stone-500">
            No revision groups match this filter.
          </p>
        ) : (
          filteredGroups.map((group) => {
            const hasMultiChain = group.items.some((i) => i.gameChainLength > 1)
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setSheetGroupId(group.id)
                  setSheetChainGameId(null)
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-stone-50 dark:hover:bg-stone-800/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('size-2 rounded-full', pipColor(group.label))} />
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      {group.label}
                    </span>
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                      {group.isCascade
                        ? group.sectionsTouched.map((s) => SECTION_MAP[s].shortLabel).join('→')
                        : SECTION_MAP[group.primarySection].label}
                    </span>
                    {hasMultiChain && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-orange-700 dark:text-orange-400">
                        <History className="size-2.5" /> chain
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-stone-500">
                    {summarizeGroup(group)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[10px] tabular-nums text-stone-400">
                    {formatShortTimestamp(group.timestamp)}
                  </span>
                  <ChevronRight className="size-4 text-stone-400" />
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Focused inspection bottom sheet */}
      {activeGroup && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-2 backdrop-blur-[1px]">
          <div className="mb-14 max-h-[75vh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl dark:border-stone-700 dark:bg-stone-900">
            <div className="flex items-start justify-between gap-2 border-b border-stone-200 pb-3 dark:border-stone-800">
              <div>
                <div className="flex items-center gap-1.5">
                  {activeGroup.label === 'Matchup changed' && (
                    <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                  )}
                  {activeGroup.label === 'Administrator replaced' && (
                    <Pencil className="size-4 text-stone-600 dark:text-stone-300" />
                  )}
                  {activeGroup.label === 'Pick changed' && (
                    <GitCommitHorizontal className="size-4 text-orange-600 dark:text-orange-400" />
                  )}
                  {activeGroup.label === 'Initial Picks' && (
                    <Sparkles className="size-4 text-stone-400" />
                  )}
                  <h3 className="font-heading text-lg font-semibold text-stone-900 dark:text-stone-50">
                    {activeGroup.label}
                  </h3>
                </div>
                <p className="text-[11px] text-stone-500">
                  {player.name} · {formatShortTimestamp(activeGroup.timestamp)} ·{' '}
                  {activeGroup.sectionsTouched.map((s) => SECTION_MAP[s].label).join(' → ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSheetGroupId(null)
                  setSheetChainGameId(null)
                }}
                className="rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Mode toggle if drilling into a Game Chain */}
            {activeChain ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setSheetChainGameId(null)}
                  className="mb-2 text-xs font-medium text-orange-700 hover:underline dark:text-orange-400"
                >
                  ← Back to revision group
                </button>
                <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  Full chain · {activeChain.game.slotLabel}
                </p>
                <ol className="mt-2.5 space-y-2 border-l-2 border-orange-300 pl-3.5 dark:border-orange-800">
                  {activeChain.revisions.map((rev, idx) => (
                    <li key={rev.id} className="text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                          #{idx + 1} {rev.teamId}{' '}
                          {rev.invalidatedAt === null && (
                            <span className="ml-1 rounded bg-orange-100 px-1.5 py-0.5 font-sans text-[10px] text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                              Current
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] tabular-nums text-stone-400">
                          {formatShortTimestamp(rev.createdAt)}
                        </span>
                      </div>
                      {rev.invalidatedReason && (
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          Invalidated: {REASON_COPY[rev.invalidatedReason]}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {activeGroup.isCascade && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                    {REASON_COPY.projected_matchup_changed} — all {activeGroup.items.length} slots
                    below were invalidated together at one timestamp.
                  </div>
                )}

                {activeGroup.items.map((item) => (
                  <div
                    key={item.gameId}
                    className="rounded-xl border border-stone-200/80 p-3 dark:border-stone-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {item.game.slotLabel}
                        </p>
                        {item.reason && (
                          <p className="text-[11px] text-stone-500">
                            {REASON_COPY[item.reason]}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        {item.oldPick && (
                          <span className="text-stone-400 line-through">
                            {item.oldPick.teamId}
                          </span>
                        )}
                        {item.oldPick && item.newPick && (
                          <ArrowRight className="size-3 text-stone-400" />
                        )}
                        {item.newPick ? (
                          <span className="rounded bg-stone-900 px-1.5 py-0.5 font-semibold text-white dark:bg-stone-100 dark:text-stone-950">
                            {item.newPick.teamId}
                          </span>
                        ) : (
                          <span className="rounded border border-dashed border-amber-400 px-1.5 py-0.5 font-sans text-[10px] font-medium text-amber-800 dark:border-amber-700 dark:text-amber-300">
                            {item.currentlyAbsent ? 'Absent' : 'Re-picked later'}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.gameChainLength > 1 && (
                      <button
                        type="button"
                        onClick={() => setSheetChainGameId(item.gameId)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-orange-700 hover:underline dark:text-orange-400"
                      >
                        <History className="size-3" />
                        Inspect all {item.gameChainLength} revisions on this game
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function pipColor(label: RevisionGroupLabel): string {
  switch (label) {
    case 'Initial Picks':
      return 'bg-stone-400 dark:bg-stone-500'
    case 'Pick changed':
      return 'bg-orange-600 dark:bg-orange-400'
    case 'Administrator replaced':
      return 'bg-stone-700 dark:bg-stone-300'
    case 'Matchup changed':
      return 'bg-amber-500 dark:bg-amber-400'
  }
}

function summarizeGroup(group: DerivedRevisionGroup): string {
  if (group.label === 'Matchup changed') {
    return `${group.items.length} slots invalidated (${group.items.map((i) => i.oldPick?.teamId).join(', ')})`
  }
  if (group.items.length === 1) {
    const it = group.items[0]
    if (it.oldPick && it.newPick) {
      return `${it.game.slotLabel}: ${it.oldPick.teamId} → ${it.newPick.teamId}`
    }
    return `${it.game.slotLabel}: ${it.newPick?.teamId ?? it.oldPick?.teamId}`
  }
  return `${group.items.length} games · ${group.items.map((i) => i.newPick?.teamId ?? i.oldPick?.teamId).join(' · ')}`
}
