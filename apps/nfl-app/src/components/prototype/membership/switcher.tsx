import { ChevronLeft, ChevronRight } from 'lucide-react'
// PROTOTYPE (throwaway) — floating variant switcher. Dev-only; ←/→ cycle
// variants except while editing text. The choice stays in ?variant=.
import { useEffect } from 'react'

import type { VariantKey } from './data'

export const VARIANTS: { key: VariantKey; name: string; blurb: string }[] = [
  { key: 'D', name: 'Synthesis', blurb: 'A layout · C styling · light/dark' },
  { key: 'A', name: 'Guided', blurb: 'focused forms + sectioned settings' },
  { key: 'B', name: 'Workflow', blurb: 'stepped entry + roster detail pane' },
  { key: 'C', name: 'Utility', blurb: 'compact type + dense operations' },
]

export function cycleVariant(current: VariantKey, direction: 1 | -1): VariantKey {
  const index = VARIANTS.findIndex((variant) => variant.key === current)
  return VARIANTS[(index + direction + VARIANTS.length) % VARIANTS.length].key
}

export function PrototypeSwitcher({
  current,
  onSelect,
}: {
  current: VariantKey
  onSelect: (next: VariantKey) => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null
      if (
        element &&
        (element.tagName === 'INPUT' ||
          element.tagName === 'TEXTAREA' ||
          element.tagName === 'SELECT' ||
          element.isContentEditable)
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onSelect(cycleVariant(current, -1))
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        onSelect(cycleVariant(current, 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, onSelect])

  if (!import.meta.env.DEV) return null

  const variant = VARIANTS.find((item) => item.key === current) ?? VARIANTS[0]
  return (
    <div className="fixed bottom-3 left-1/2 z-[90] -translate-x-1/2">
      <div className="flex items-center gap-1 rounded-full border border-dashed border-white/30 bg-black/90 px-2 py-1.5 text-sm font-medium text-white shadow-2xl backdrop-blur">
        <button
          type="button"
          aria-label="Previous variant"
          onClick={() => onSelect(cycleVariant(current, -1))}
          className="rounded-full p-1.5 hover:bg-white/15"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="min-w-48 text-center leading-tight sm:min-w-80">
          <span className="font-semibold">{variant.key}</span> — {variant.name}
          <span className="hidden opacity-70 sm:inline"> · {variant.blurb}</span>
        </span>
        <button
          type="button"
          aria-label="Next variant"
          onClick={() => onSelect(cycleVariant(current, 1))}
          className="rounded-full p-1.5 hover:bg-white/15"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <p className="mt-1 text-center text-[10px] text-zinc-500">
        prototype switcher · ← / → flip variants
      </p>
    </div>
  )
}
