// PROTOTYPE (throwaway) — Variant B: "Ledger"
// Game-centric layout: instead of a chronological event stream, pick a Week or
// Postseason Round to see every Game's complete revision chain inline
// (Initial -> Replaced -> Current, or Invalidated -> Absent). Clicking a
// timestamp group in the companion Revision Groups inspector highlights the
// exact Games written or cascaded in that transaction.

import { AlertTriangle, ArrowRight, Pencil, Sparkles } from 'lucide-react'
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
  type PlayerId,
  type SectionKey,
  type Viewport,
} from './data'
import { cn } from '@/lib/utils'

export function VariantLedger({
  viewer,
  viewport,
}: {
  viewer: PlayerId
  viewport: Viewport
}) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerId>(viewer)
  const [selectedSection, setSelectedSection] = useState<SectionKey>('W12')
  const [highlightedGroupId, setHighlightedGroupId] = useState<string | null>(null)

  useEffect(() => {
    setSelectedPlayer(viewer)
    setHighlightedGroupId(null)
  }, [viewer])

  const groups = useMemo(
    () => deriveRevisionGroups(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )
  const chains = useMemo(
    () => deriveGameChains(RAW_PICKS, selectedPlayer),
    [selectedPlayer],
  )

  const availableSections = useMemo(() => {
    const keys = new Set<SectionKey>()
    for (const chain of chains.values()) keys.add(chain.game.section)
    return SECTIONS.filter((s) => keys.has(s.key))
  }, [chains])

  // Ensure selectedSection is valid when switching Players
  const activeSection: SectionKey = availableSections.some((s) => s.key === selectedSection)
    ? selectedSection
    : (availableSections[availableSections.length - 1]?.key ?? 'W12')

  const sectionChains = useMemo(
    () => [...chains.values()].filter((c) => c.game.section === activeSection),
    [chains, activeSection],
  )

  // Groups that touched this section (including cross-round cascades!)
  const sectionGroups = useMemo(
    () =>
      groups
        .filter((g) => g.sectionsTouched.includes(activeSection))
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [groups, activeSection],
  )

  const highlightedGameIds = useMemo(() => {
    if (!highlightedGroupId) return new Set<string>()
    const g = sectionGroups.find((grp) => grp.id === highlightedGroupId)
    return new Set(g ? g.items.map((i) => i.gameId) : [])
  }, [highlightedGroupId, sectionGroups])

  const isPhone = viewport === 'phone'
  const player = PLAYERS.find((p) => p.id === selectedPlayer) ?? PLAYERS[0]

  return (
    <div
      className={cn(
        'mx-auto w-full pb-28 pt-5 transition-all',
        isPhone
          ? 'max-w-[390px] border-x border-stone-200/80 bg-stone-50/70 px-3.5 dark:border-stone-800 dark:bg-stone-950'
          : 'max-w-5xl px-6',
      )}
    >
      {/* Top header + Player selector */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200 pb-4 dark:border-stone-800">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-orange-700 uppercase dark:text-orange-400">
            Pick History · Game Ledger
          </p>
          <h1 className="font-heading text-2xl font-semibold text-stone-900 dark:text-stone-50">
            {player.name} — {SECTION_MAP[activeSection].label}
          </h1>
        </div>

        {/* Player dropdown */}
        <label className="flex items-center gap-2 text-xs">
          <span className="text-stone-500">Player</span>
          <select
            value={selectedPlayer}
            onChange={(e) => {
              setSelectedPlayer(e.target.value as PlayerId)
              setHighlightedGroupId(null)
            }}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          >
            {PLAYERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.id === viewer ? '(You)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Section segmented jump: Regular Weeks + Postseason Rounds */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-200/60 p-1 dark:bg-stone-900">
          {availableSections
            .filter((s) => s.phase === 'regular')
            .map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setSelectedSection(s.key)
                  setHighlightedGroupId(null)
                }}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  activeSection === s.key
                    ? 'bg-white text-stone-950 shadow-xs dark:bg-stone-800 dark:text-white'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200',
                )}
              >
                {s.shortLabel}
              </button>
            ))}
        </div>

        {availableSections.some((s) => s.phase === 'postseason') && (
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-amber-100/70 p-1 dark:bg-amber-950/50">
            {availableSections
              .filter((s) => s.phase === 'postseason')
              .map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setSelectedSection(s.key)
                    setHighlightedGroupId(null)
                  }}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    activeSection === s.key
                      ? 'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-stone-950'
                      : 'text-amber-900/80 hover:text-amber-950 dark:text-amber-300',
                  )}
                >
                  {s.shortLabel}
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Two-column split on desktop; stacked on phone */}
      <div className={cn('mt-5 grid gap-5', isPhone ? 'grid-cols-1' : 'grid-cols-[1.4fr_1fr]')}>
        {/* Left: Game-first revision threads */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Games &amp; revision chains ({sectionChains.length})
            </h2>
            {highlightedGroupId && (
              <button
                type="button"
                onClick={() => setHighlightedGroupId(null)}
                className="text-[11px] font-medium text-orange-700 hover:underline dark:text-orange-400"
              >
                Clear highlight
              </button>
            )}
          </div>

          {sectionChains.map((chain) => {
            const isHighlighted = highlightedGameIds.has(chain.gameId)
            const hasAdmin = chain.revisions.some(
              (r) => r.invalidatedReason === 'administrator_changed_pick',
            )
            return (
              <div
                key={chain.gameId}
                className={cn(
                  'rounded-xl border bg-white p-3.5 transition-all dark:bg-stone-900',
                  isHighlighted
                    ? 'border-orange-500 ring-2 ring-orange-500/20 dark:border-orange-400'
                    : 'border-stone-200/90 dark:border-stone-800',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {chain.game.slotLabel}
                      </span>
                      {hasAdmin && (
                        <span
                          title="Administrator replaced a Pick on this Game"
                          className="inline-flex items-center gap-0.5 rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                        >
                          <Pencil className="size-2.5" /> Admin
                        </span>
                      )}
                    </div>
                    {chain.game.projectedMatchup && (
                      <p className="text-[11px] text-stone-500">
                        Projected: {chain.game.projectedMatchup}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-stone-400">
                    {chain.revisions.length}{' '}
                    {chain.revisions.length === 1 ? 'rev' : 'revs'}
                  </span>
                </div>

                {/* Inline horizontal replacement chain */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {chain.revisions.map((rev, i) => {
                    const isCurrent = rev.invalidatedAt === null
                    return (
                      <div key={rev.id} className="flex items-center gap-1.5">
                        <div
                          className={cn(
                            'rounded-md border px-2 py-1 text-xs',
                            isCurrent
                              ? 'border-orange-600 bg-orange-50 font-semibold text-orange-950 dark:border-orange-500 dark:bg-orange-950/60 dark:text-orange-200'
                              : 'border-stone-200 bg-stone-50 text-stone-500 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400',
                          )}
                        >
                          <span className={cn('font-mono', !isCurrent && 'line-through')}>
                            {rev.teamId}
                          </span>
                          <span className="ml-1.5 text-[10px] opacity-75">
                            {formatShortTimestamp(rev.createdAt)}
                          </span>
                        </div>
                        {i < chain.revisions.length - 1 && (
                          <ArrowRight className="size-3.5 text-stone-400" />
                        )}
                      </div>
                    )
                  })}

                  {chain.isAbsentAfterInvalidation && (
                    <>
                      <ArrowRight className="size-3.5 text-amber-500" />
                      <span className="rounded-md border border-dashed border-amber-400 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                        Absent (re-pick needed)
                      </span>
                    </>
                  )}
                </div>

                {/* Reason trail if more than 1 rev or invalidated */}
                {(chain.revisions.length > 1 || chain.isAbsentAfterInvalidation) && (
                  <p className="mt-2 text-[11px] text-stone-500">
                    {chain.revisions
                      .filter((r) => r.invalidatedReason)
                      .map((r) => REASON_COPY[r.invalidatedReason!])
                      .join(' · ')}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {/* Right: Timestamped Revision Groups inspector */}
        <aside className="space-y-2.5">
          <h2 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
            Revision groups · tap to highlight
          </h2>

          {sectionGroups.map((group) => {
            const active = highlightedGroupId === group.id
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setHighlightedGroupId(active ? null : group.id)}
                className={cn(
                  'w-full rounded-xl border p-3 text-left transition-all',
                  active
                    ? 'border-orange-500 bg-orange-50/70 dark:border-orange-400 dark:bg-orange-950/40'
                    : group.label === 'Matchup changed'
                      ? 'border-amber-300/80 bg-amber-50/50 hover:border-amber-400 dark:border-amber-800/70 dark:bg-amber-950/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {group.label === 'Matchup changed' && (
                      <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                    )}
                    {group.label === 'Administrator replaced' && (
                      <Pencil className="size-3.5 text-stone-600 dark:text-stone-300" />
                    )}
                    {group.label === 'Initial Picks' && (
                      <Sparkles className="size-3.5 text-stone-400" />
                    )}
                    {group.label}
                  </span>
                  <span className="text-[10px] tabular-nums text-stone-500">
                    {formatShortTimestamp(group.timestamp)}
                  </span>
                </div>

                <p className="mt-1 text-[11px] text-stone-600 dark:text-stone-400">
                  {group.isCascade
                    ? `Cascaded ${group.items.length} slots (${group.sectionsTouched.map((s) => SECTION_MAP[s].shortLabel).join(' · ')})`
                    : `${group.items.length} ${group.items.length === 1 ? 'game' : 'games'} · ${group.items
                        .map((i) => i.newPick?.teamId ?? i.oldPick?.teamId)
                        .join(', ')}`}
                </p>
              </button>
            )
          })}
        </aside>
      </div>
    </div>
  )
}
