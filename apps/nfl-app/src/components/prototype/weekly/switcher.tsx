// PROTOTYPE (throwaway) — floating variant switcher for /prototype/weekly-screens.
// Cycles A/B/C, writes the choice to the ?variant= search param so it is
// shareable and reload-stable. Dev-only. Global ←/→ keys cycle variants;
// variant-local navigation avoids those two keys on purpose.
import { useEffect } from 'react'

import { cn } from '@/lib/utils'

export type VariantKey = 'A' | 'B' | 'C'

export const VARIANTS: { key: VariantKey; name: string; blurb: string }[] = [
  { key: 'A', name: 'Slip', blurb: 'keyboard rows + summary rail, silence = Absent' },
  { key: 'B', name: 'Cards', blurb: 'tap-first matchup cards, explicit skip' },
  { key: 'C', name: 'Gauntlet', blurb: 'one matchup at a time, review-then-confirm' },
]

export function cycleVariant(current: VariantKey, dir: 1 | -1): VariantKey {
  const i = VARIANTS.findIndex((v) => v.key === current)
  return VARIANTS[(i + dir + VARIANTS.length) % VARIANTS.length].key
}

export function PrototypeSwitcher({
  current,
  onSelect,
}: {
  current: VariantKey
  onSelect: (next: VariantKey) => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
        return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onSelect(cycleVariant(current, -1))
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        onSelect(cycleVariant(current, 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, onSelect])

  if (!import.meta.env.DEV) return null

  const v = VARIANTS.find((x) => x.key === current) ?? VARIANTS[0]
  return (
    <div className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2">
      <div className="flex items-center gap-1 rounded-full border border-dashed border-white/30 bg-black/85 px-2 py-1.5 text-sm font-medium text-white shadow-2xl backdrop-blur dark:border-black/30 dark:bg-white/90 dark:text-black">
        <button
          type="button"
          aria-label="Previous variant"
          onClick={() => onSelect(cycleVariant(current, -1))}
          className="rounded-full px-2.5 py-1 hover:bg-white/15 dark:hover:bg-black/10"
        >
          ◀
        </button>
        <span className="min-w-56 text-center leading-tight">
          <span className="font-semibold">{v.key}</span> — {v.name}
          <span className="hidden opacity-70 sm:inline"> · {v.blurb}</span>
        </span>
        <button
          type="button"
          aria-label="Next variant"
          onClick={() => onSelect(cycleVariant(current, 1))}
          className="rounded-full px-2.5 py-1 hover:bg-white/15 dark:hover:bg-black/10"
        >
          ▶
        </button>
      </div>
      <p className={cn('mt-1 text-center text-[10px] text-muted-foreground')}>
        prototype switcher · ← / → flip variants
      </p>
    </div>
  )
}
