import { createFileRoute, useNavigate } from '@tanstack/react-router'

// PROTOTYPE (throwaway) — /prototype/bracket-compare
// Three variants (Duel / Ledger / Wall) of the Bracket comparison surface,
// switchable via ?variant=, answering "how should a Player compare their
// Bracket and Pick History with their friends' Brackets?" (issue #19).
// Three fixture scenes (?scene=) model the postseason lifecycle; ?viewer=
// judges as any Player (every Pick is League-visible per #6); ?vp= overrides
// the per-variant default viewport. In-memory only, never merged.
import {
  PLAYERS,
  SCENES,
  type PlayerId,
  type SceneKey,
  type VariantKey,
  type Viewport,
} from '@/components/prototype/bracket/data'
import { BracketHarness } from '@/components/prototype/bracket/harness'
import { PrototypeSwitcher, VARIANTS } from '@/components/prototype/bracket/switcher'
import { VariantDuel } from '@/components/prototype/bracket/variant-duel'
import { VariantLedger } from '@/components/prototype/bracket/variant-ledger'
import { VariantWall } from '@/components/prototype/bracket/variant-wall'

type Search = {
  variant: VariantKey
  scene: SceneKey
  viewer: PlayerId
  vp?: Viewport
}

export const Route = createFileRoute('/prototype/bracket-compare')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const variant = VARIANTS.some((item) => item.key === search.variant)
      ? (search.variant as VariantKey)
      : 'A'
    const scene = (Object.keys(SCENES) as SceneKey[]).includes(search.scene as SceneKey)
      ? (search.scene as SceneKey)
      : 'fieldset'
    const viewer = PLAYERS.some((player) => player.id === search.viewer)
      ? (search.viewer as PlayerId)
      : 'vic'
    const vp = search.vp === 'phone' || search.vp === 'desk' ? (search.vp as Viewport) : undefined
    return { variant, scene, viewer, vp }
  },
  component: BracketComparePrototype,
})

function BracketComparePrototype() {
  const { variant, scene: sceneKey, viewer, vp } = Route.useSearch() as Search
  const navigate = useNavigate()
  const scene = SCENES[sceneKey]
  // The Ledger reads as a desktop scorecard; the others are player-facing
  // phone-first. An explicit ?vp= from the harness always wins.
  const viewport: Viewport = vp ?? (variant === 'B' ? 'desk' : 'phone')

  const go = (patch: Partial<Search>) =>
    navigate({
      to: '/prototype/bracket-compare',
      search: { variant, scene: sceneKey, viewer, vp, ...patch },
      replace: true,
    })

  const variantProps = { scene, viewer, viewport }

  return (
    <div className="bg-background text-foreground min-h-screen">
      <BracketHarness
        scene={sceneKey}
        viewer={viewer}
        viewport={viewport}
        onScene={(next) => go({ scene: next })}
        onViewer={(next) => go({ viewer: next })}
        onViewport={(next) => go({ vp: next })}
      />
      <div className="flex min-h-[calc(100dvh-2.75rem)] flex-col">
        {variant === 'A' && <VariantDuel {...variantProps} />}
        {variant === 'B' && <VariantLedger {...variantProps} />}
        {variant === 'C' && <VariantWall {...variantProps} />}
      </div>
      <PrototypeSwitcher current={variant} onSelect={(next) => go({ variant: next })} />
    </div>
  )
}
