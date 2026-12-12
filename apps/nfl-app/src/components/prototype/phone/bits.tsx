// PROTOTYPE (throwaway) — small shared atoms for the /prototype/phone-screens
// variants: the deliberate-blank controls, result dots/marks, and the
// per-game compare list. Shared atoms are fine; the variants' layouts are
// deliberately NOT shared.
import { cn } from '@/lib/utils'

import { outcomeKind, type Outcome } from '../weekly/data'

export type PickKind = 'hit' | 'miss' | 'absent'

/** Small tap-target team button used inside review rows. */
export function MiniPick({
  abbr,
  onClick,
  ariaLabel,
}: {
  abbr: string
  onClick: () => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className="hover:border-ring hover:bg-accent rounded border px-2 py-1 text-[11px] font-semibold tabular-nums"
    >
      {abbr}
    </button>
  )
}

export function Dot({ kind }: { kind: PickKind }) {
  return (
    <span
      title={kind}
      className={cn(
        'size-2 rounded-[2px]',
        kind === 'hit' && 'bg-emerald-500',
        kind === 'miss' && 'bg-red-500',
        kind === 'absent' && 'bg-muted-foreground/25',
      )}
    />
  )
}

export function OutcomeMark({ kind }: { kind: PickKind }) {
  return (
    <span
      className={cn(
        'w-4 text-center font-bold',
        kind === 'hit' && 'text-emerald-600 dark:text-emerald-400',
        kind === 'miss' && 'text-red-600 dark:text-red-400',
        kind === 'absent' && 'text-muted-foreground',
      )}
    >
      {kind === 'hit' ? '✓' : kind === 'miss' ? '✗' : '·'}
    </span>
  )
}

/** The per-game compare: each Pick against the actual winner, one game per row. */
export function OutcomeList({ outcomes }: { outcomes: Outcome[] }) {
  return (
    <div>
      {outcomes.map((o) => {
        const kind = outcomeKind(o.pick, o.game.winner)
        const pickedAbbr = o.pick ? (o.pick === 'away' ? o.game.away.abbr : o.game.home.abbr) : null
        const wonAbbr = o.game.winner === 'away' ? o.game.away.abbr : o.game.home.abbr
        return (
          <p
            key={o.game.id}
            className="flex items-center gap-2 border-b py-1.5 text-xs last:border-b-0"
          >
            <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
              {o.game.away.abbr} @ {o.game.home.abbr}
            </span>
            <span className="bg-muted w-9 shrink-0 rounded px-1 text-center font-semibold">
              {pickedAbbr ?? '—'}
            </span>
            <OutcomeMark kind={kind} />
            <span className="text-muted-foreground">won {wonAbbr}</span>
          </p>
        )
      })}
    </div>
  )
}
