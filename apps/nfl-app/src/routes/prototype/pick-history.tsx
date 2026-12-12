import { createFileRoute, useNavigate } from '@tanstack/react-router'

// PROTOTYPE (throwaway) — /prototype/pick-history
// Three structurally different variants (Chronicle / Ledger / Chapters) of the
// Pick History timeline surface, switchable via ?variant=, answering "how should
// a Player explore Pick History on a timeline?" (issue #23; state model #6 & #18).
// In-memory only, never merged.
import {
  PLAYERS,
  type PlayerId,
  type VariantKey,
  type Viewport,
} from '@/components/prototype/pick-history/data'
import { PickHistoryHarness } from '@/components/prototype/pick-history/harness'
import { PrototypeSwitcher, VARIANTS } from '@/components/prototype/pick-history/switcher'
import { VariantChapters } from '@/components/prototype/pick-history/variant-chapters'
import { VariantChronicle } from '@/components/prototype/pick-history/variant-chronicle'
import { VariantLedger } from '@/components/prototype/pick-history/variant-ledger'

type Search = {
  variant: VariantKey
  viewer: PlayerId
  vp?: Viewport
}

export const Route = createFileRoute('/prototype/pick-history')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const variant = VARIANTS.some((item) => item.key === search.variant)
      ? (search.variant as VariantKey)
      : 'A'
    const viewer = PLAYERS.some((player) => player.id === search.viewer)
      ? (search.viewer as PlayerId)
      : 'vic'
    const vp = search.vp === 'phone' || search.vp === 'desk' ? (search.vp as Viewport) : undefined
    return { variant, viewer, vp }
  },
  component: PickHistoryPrototype,
})

function PickHistoryPrototype() {
  const { variant, viewer, vp } = Route.useSearch() as Search
  const navigate = useNavigate()
  // Phone-first for A & C, desktop default for B (2-col ledger); ?vp= always wins.
  const viewport: Viewport = vp ?? (variant === 'B' ? 'desk' : 'phone')

  const go = (patch: Partial<Search>) =>
    navigate({
      to: '/prototype/pick-history',
      search: { variant, viewer, vp, ...patch },
      replace: true,
    })

  return (
    <div className="bg-background text-foreground min-h-screen">
      <PickHistoryHarness
        viewer={viewer}
        viewport={viewport}
        onViewer={(next) => go({ viewer: next })}
        onViewport={(next) => go({ vp: next })}
      />
      <div className="flex min-h-[calc(100dvh-2.75rem)] flex-col">
        {variant === 'A' && <VariantChronicle viewer={viewer} viewport={viewport} />}
        {variant === 'B' && <VariantLedger viewer={viewer} viewport={viewport} />}
        {variant === 'C' && <VariantChapters viewer={viewer} viewport={viewport} />}
      </div>
      <PrototypeSwitcher current={variant} onSelect={(next) => go({ variant: next })} />
    </div>
  )
}
