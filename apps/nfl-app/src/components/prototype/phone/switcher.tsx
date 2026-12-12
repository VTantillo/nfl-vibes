// PROTOTYPE (throwaway) — floating variant switcher for /prototype/phone-screens.
// Cycles A/B/C, writes the choice to the ?variant= search param so it is
// shareable and reload-stable. Dev-only. Global ←/→ keys cycle variants; the
// variants themselves deliberately claim no keys (this is the thumb pass).
import { useEffect } from 'react'

import { cn } from '@/lib/utils'

export type VariantKey = 'A' | 'B' | 'C'

export const VARIANTS: { key: VariantKey; name: string; blurb: string }[] = [
  {
    key: 'A',
    name: 'Dock',
    blurb: 'two-up rows survive; the slip docks + opens as a bottom sheet',
  },
  { key: 'B', name: 'Deck', blurb: 'one game per screen; the review pass is the final card' },
  { key: 'C', name: 'Blocks', blurb: 'stacked full-width blocks; full-screen final check' },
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

  // Parked top-right, over the app's root nav strip: a bottom-centre pill
  // covers the variants' docked bars and eats their clicks, and this whole
  // prototype is about those bottom bars.
  const v = VARIANTS.find((x) => x.key === current) ?? VARIANTS[0]
  return (
    <div className="fixed top-2 right-3 z-50">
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
