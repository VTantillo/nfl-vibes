// PROTOTYPE (throwaway) — /prototype/phone-screens
// Phone pass for the two every-week screens (weekly Pick entry + League
// leaderboard), for ticket "Prototype the phone pass for picks and
// leaderboard". The desktop synthesis from issue #7 is fixed content — Slip
// rows + sticky slip + review pass on picks, Record-led ranked cards on the
// leaderboard — so these three variants disagree only about the small-screen
// mechanics:
//   A "Dock"   — slim two-up rows survive; the slip docks as a bottom bar that
//                opens a bottom sheet; the review pass is the sheet's confirm.
//   B "Deck"   — rows collapse to one game per screen; the review pass is the
//                final card of the deck.
//   C "Blocks" — rows become full-width stacked blocks with an inline sticky
//                save bar; the review pass is a full-screen final check.
// Judged inside a 390×844 frame on desktop; full-bleed on a real phone.
// Shares fake data and live Pick state with /prototype/weekly-screens so
// flipping variants (and routes) keeps the same Picks. Never merged.
import { useState } from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"

import { PrototypeSwitcher, VARIANTS, type VariantKey } from "@/components/prototype/phone/switcher"
import { PhoneFrame } from "@/components/prototype/phone/frame"
import { VariantBlocks } from "@/components/prototype/phone/variant-blocks"
import { VariantDeck } from "@/components/prototype/phone/variant-deck"
import { VariantDock } from "@/components/prototype/phone/variant-dock"
import { INITIAL_PICKS, type Side } from "@/components/prototype/weekly/data"

export const Route = createFileRoute("/prototype/phone-screens")({
  validateSearch: (search: Record<string, unknown>): { variant: VariantKey } => {
    const v = search.variant
    return { variant: VARIANTS.some((x) => x.key === v) ? (v as VariantKey) : "A" }
  },
  component: PhoneScreensPrototype,
})

type Picks = Record<string, Side | undefined>

function PhoneScreensPrototype() {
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
    navigate({ to: "/prototype/phone-screens", search: { variant: next }, replace: true })

  return (
    <div className="sm:py-6">
      <PhoneFrame>
        {variant === "A" && <VariantDock picks={picks} onPick={onPick} onClear={onClear} />}
        {variant === "B" && <VariantDeck picks={picks} onPick={onPick} onClear={onClear} />}
        {variant === "C" && <VariantBlocks picks={picks} onPick={onPick} onClear={onClear} />}
      </PhoneFrame>
      <PrototypeSwitcher current={variant} onSelect={selectVariant} />
    </div>
  )
}
