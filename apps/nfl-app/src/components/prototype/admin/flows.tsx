// PROTOTYPE (throwaway) — the two write flows shared by the inline-confirm
// variants (A Scorecard, B Player rows): click a cell/result → choose the
// team → one explicit confirm whose copy spells out the history consequence.
// Variant C (Staged desk) does NOT use these: it queues writes in a tray.
import { useState } from "react"

import { cn } from "@/lib/utils"
import { AlertTriangle, Check } from "lucide-react"

import {
  type DemoState,
  type Game,
  type Player,
  type Pick,
  participants,
  winnerOf,
} from "./data"
import { AbbrChip, pickActionCopy, resultActionCopy } from "./shared"

export function AnchoredPopover({
  x,
  y,
  onClose,
  children,
}: {
  x: number
  y: number
  onClose: () => void
  children: React.ReactNode
}) {
  // Clamp so the card stays on screen.
  const left = Math.min(Math.max(x - 150, 12), (typeof window !== "undefined" ? window.innerWidth : 1200) - 324)
  const top = Math.min(y + 12, (typeof window !== "undefined" ? window.innerHeight : 800) - 240)
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 w-80 rounded-xl border bg-card p-4 text-sm shadow-2xl"
        style={{ left, top: Math.max(top, 12) }}
      >
        {children}
      </div>
    </>
  )
}

function PopoverTitle({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 font-heading text-base font-bold">{children}</p>
}

function PopoverBody({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{children}</p>
}

// --- Pick flow ------------------------------------------------------------------

export function PickFlow({
  state,
  player,
  game,
  pick,
  onApply,
  onClose,
}: {
  state: DemoState
  player: Player
  game: Game
  pick: Pick | undefined
  onApply: (team: string) => void
  onClose: () => void
}) {
  const [target, setTarget] = useState<string | null>(null)
  const [away, home] = participants(game, state.resolved)

  if (away === null && home === null) {
    return (
      <>
        <PopoverTitle>Nothing to pick yet</PopoverTitle>
        <PopoverBody>
          This slot's actual Teams aren't set — Picks here were made pre-Lock against Projected Matchups, and the
          replacement target has to be an actual participant once the teams are known.
        </PopoverBody>
        <button type="button" onClick={onClose} className="rounded-full border px-3 py-1.5 text-xs hover:bg-muted">
          Close
        </button>
      </>
    )
  }

  if (!target) {
    const options = [away, home].filter((t): t is string => t !== null)
    return (
      <>
        <PopoverTitle>
          {player.name} · {away ?? "TBD"} @ {home ?? "TBD"}
        </PopoverTitle>
        <PopoverBody>
          {pick ? (
            <>
              Current Pick: <AbbrChip team={pick.team} kind="neutral" />
              {pick.replaced && <span className="ml-1 text-[10px]">(revision history: was {pick.replaced.team})</span>}
            </>
          ) : (
            <>No Pick — the Game is Absent for {player.name}.</>
          )}{" "}
          Choose the winning team to write:
        </PopoverBody>
        <div className="flex gap-2">
          {options.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTarget(t)}
              className={cn(
                "flex-1 rounded-lg border px-3 py-2 text-center font-bold hover:border-foreground/40",
                pick?.team === t && "opacity-40",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        {pick && <p className="mt-2 text-center text-[10px] text-muted-foreground">Picks are set or replaced, never removed.</p>}
      </>
    )
  }

  const copy = pickActionCopy(state, player, game, pick, target)
  return (
    <>
      <PopoverTitle>{copy.title}</PopoverTitle>
      <PopoverBody>{copy.body}</PopoverBody>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-full border px-3 py-1.5 text-xs hover:bg-muted">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onApply(target)}
          className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          {copy.cta}
        </button>
      </div>
    </>
  )
}

// --- Result flow ----------------------------------------------------------------

export function ResultFlow({
  state,
  game,
  onApply,
  onClose,
}: {
  state: DemoState
  game: Game
  onApply: (winner: string | null) => void
  onClose: () => void
}) {
  const [chosen, setChosen] = useState<string | "tie" | null>(null)
  const [away, home] = participants(game, state.resolved)
  const existing = winnerOf(state, game.id)
  const isPostseason = game.round !== undefined

  if (!chosen) {
    const options = [away, home].filter((t): t is string => t !== null)
    return (
      <>
        <PopoverTitle>
          {existing === undefined ? "No result — enter the final" : "Correct the result"}
          <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
            {away ?? "TBD"} @ {home ?? "TBD"} · {game.when}
          </span>
        </PopoverTitle>
        <PopoverBody>
          {existing === undefined
            ? "The winning team lands on the game_result row; Grades re-derive on read, in every League."
            : "Corrections land in place on the same row — silent, no result history. Points and standings just move."}
        </PopoverBody>
        <div className="flex gap-2">
          {options.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setChosen(t)}
              className={cn(
                "flex-1 rounded-lg border px-3 py-2 text-center font-bold hover:border-foreground/40",
                existing === t && "opacity-40",
              )}
            >
              {t}
            </button>
          ))}
          {!isPostseason && (
            <button
              type="button"
              onClick={() => setChosen("tie")}
              className={cn("rounded-lg border px-3 py-2 text-center text-xs hover:border-foreground/40", existing === null && "opacity-40")}
              title="A tied Game has no winning team: every Pick of it scores 0 and still counts"
            >
              Tie
            </button>
          )}
        </div>
        {game.note && (
          <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <AlertTriangle className="mt-px size-3 shrink-0 text-amber-600" />
            {game.note}
          </p>
        )}
      </>
    )
  }

  const targetWinner = chosen === "tie" ? null : chosen
  const copy = resultActionCopy(state, game, targetWinner)
  return (
    <>
      <PopoverTitle>{copy.title}</PopoverTitle>
      <PopoverBody>{copy.body}</PopoverBody>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-full border px-3 py-1.5 text-xs hover:bg-muted">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onApply(targetWinner)}
          className="flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Check className="size-3.5" />
          {copy.cta}
        </button>
      </div>
      <button type="button" onClick={() => setChosen(null)} className="mt-2 w-full text-center text-[10px] text-muted-foreground underline underline-offset-2">
        back
      </button>
    </>
  )
}
