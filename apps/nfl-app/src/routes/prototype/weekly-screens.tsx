import { createFileRoute, useNavigate } from '@tanstack/react-router'
// PROTOTYPE (throwaway) — /prototype/weekly-screens
// Three variants of the two every-week screens (weekly Pick entry + League
// leaderboard), switchable via ?variant=, for ticket
// "Prototype pick submission and leaderboard UX". None of this is production
// code; the full set of variants lands on a throwaway branch once judged.
import { useState } from 'react'

import { INITIAL_PICKS, type Side } from '@/components/prototype/weekly/data'
import {
  PrototypeSwitcher,
  VARIANTS,
  type VariantKey,
} from '@/components/prototype/weekly/switcher'
import { VariantCards } from '@/components/prototype/weekly/variant-cards'
import { VariantGauntlet } from '@/components/prototype/weekly/variant-gauntlet'
import { VariantSlip } from '@/components/prototype/weekly/variant-slip'

export const Route = createFileRoute('/prototype/weekly-screens')({
  validateSearch: (search: Record<string, unknown>): { variant: VariantKey } => {
    const v = search.variant
    return { variant: VARIANTS.some((x) => x.key === v) ? (v as VariantKey) : 'A' }
  },
  component: WeeklyScreensPrototype,
})

type Picks = Record<string, Side | undefined>

function WeeklyScreensPrototype() {
  const { variant } = Route.useSearch()
  const navigate = useNavigate()

  // One shared Pick state so flipping variants keeps the same Picks: judge the
  // layout, not re-entry. In-memory only — saving inside a variant is fake.
  const [picks, setPicks] = useState<Picks>(INITIAL_PICKS)

  const onPick = (gameId: string, side: Side) => setPicks((p) => ({ ...p, [gameId]: side }))
  const onClear = (gameId: string) =>
    setPicks((p) => {
      const next = { ...p }
      delete next[gameId]
      return next
    })

  const selectVariant = (next: VariantKey) =>
    navigate({ to: '/prototype/weekly-screens', search: { variant: next }, replace: true })

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32">
      {variant === 'A' && <VariantSlip picks={picks} onPick={onPick} onClear={onClear} />}
      {variant === 'B' && <VariantCards picks={picks} onPick={onPick} />}
      {variant === 'C' && <VariantGauntlet picks={picks} onPick={onPick} />}
      <PrototypeSwitcher current={variant} onSelect={selectVariant} />
    </div>
  )
}
