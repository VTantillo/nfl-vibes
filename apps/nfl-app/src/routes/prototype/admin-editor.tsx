// PROTOTYPE (throwaway) — /prototype/admin-editor
// Three variants of the Administrator surface (ticket "Prototype the
// previous-Weeks editor"): a dedicated, desktop-first, admin-gated editor —
// League picker → per-Week Players × Games grid, on-behalf Pick entry and
// replacement, a Game Results strip, the ticket-9 operations, postseason
// rounds grouped by round, and a preview of the player-facing weekly view
// with the admin-replacement badge. One shared in-memory demo state so
// flipping variants keeps your writes — judge the layout, not re-entry.
// None of this is production code; the full set of variants lands on a
// throwaway branch once judged. Plain Tailwind, matching the #7 weekly
// prototype this editor's layout reuses.
import { useState } from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"

import { PrototypeSwitcher, VARIANTS, type VariantKey } from "@/components/prototype/admin/switcher"
import { PlayerView, useAdminDemo } from "@/components/prototype/admin/shared"
import { VariantScorecard } from "@/components/prototype/admin/variant-scorecard"
import { VariantWeekGrid } from "@/components/prototype/admin/variant-weekgrid"
import { VariantDesk } from "@/components/prototype/admin/variant-desk"
import { LEAGUES } from "@/components/prototype/admin/data"

export const Route = createFileRoute("/prototype/admin-editor")({
  validateSearch: (search: Record<string, unknown>): { variant: VariantKey } => {
    const v = search.variant
    return { variant: VARIANTS.some((x) => x.key === v) ? (v as VariantKey) : "A" }
  },
  component: AdminEditorPrototype,
})

function AdminEditorPrototype() {
  const { variant } = Route.useSearch()
  const navigate = useNavigate()

  const demo = useAdminDemo()
  const [playerViewWeek, setPlayerViewWeek] = useState<number | null>(null)

  const selectVariant = (next: VariantKey) =>
    navigate({ to: "/prototype/admin-editor", search: { variant: next }, replace: true })

  // Variants own their League/week navigation; the route owns the shared
  // state and the player-view overlay (the badge reference artifact).
  return (
    <div className="min-h-screen">
      {variant === "A" && <VariantScorecard demo={demo} onOpenPlayerView={setPlayerViewWeek} />}
      {variant === "B" && <VariantWeekGrid demo={demo} onOpenPlayerView={setPlayerViewWeek} />}
      {variant === "C" && <VariantDesk demo={demo} onOpenPlayerView={setPlayerViewWeek} />}
      {playerViewWeek !== null && (
        <PlayerView
          state={demo.state}
          league={LEAGUES[0]}
          week={playerViewWeek}
          onClose={() => setPlayerViewWeek(null)}
        />
      )}
      <PrototypeSwitcher current={variant} onSelect={selectVariant} />
    </div>
  )
}
