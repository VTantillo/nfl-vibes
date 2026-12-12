import { Check, ChevronLeft, ChevronRight, Lock } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant B "Deck": the Gauntlet reborn for a thumb.
// Rows collapse entirely: one game per screen with two stacked full-width
// team blocks; a tap picks and auto-advances to the next unsettled game, a
// tap on the picked side clears it. The review pass is the final card of the
// deck: every unpicked game must be picked or deliberately left blank before
// the single bulk save. Leaderboard: ranked rows whose 14-game result strip
// is the hero (the graded Week at a glance), Record secondary; tap expands
// the per-game compare inline.
import { useState } from 'react'

import { cn } from '@/lib/utils'

import {
  accuracy,
  CURRENT_WEEK,
  GRADED_WEEK,
  LEAGUE_NAME,
  LOCK_LABEL,
  outcomeKind,
  rankedStandings,
  WEEK_12_GAMES,
  type Side,
  type TeamRef,
} from '../weekly/data'
import { useLockCountdown } from '../weekly/hooks'
import { MiniPick, OutcomeList } from './bits'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
  onClear: (gameId: string) => void
}

export function VariantDeck({ picks, onPick, onClear }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Header screen={screen} onScreen={setScreen} />
        {screen === 'picks' ? (
          <DeckPicks picks={picks} onPick={onPick} onClear={onClear} />
        ) : (
          <DeckBoard />
        )}
      </div>
    </>
  )
}

function Header({
  screen,
  onScreen,
}: {
  screen: 'picks' | 'board'
  onScreen: (s: 'picks' | 'board') => void
}) {
  const { label } = useLockCountdown()
  return (
    <div className="px-4 pt-3 pb-1">
      <p className="text-muted-foreground text-[10px] font-medium tracking-[0.18em] uppercase">
        {LEAGUE_NAME} · {screen === 'picks' ? CURRENT_WEEK : GRADED_WEEK}
      </p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <h1 className="font-heading text-xl font-bold">
          {screen === 'picks' ? 'Run the Week' : 'League leaderboard'}
        </h1>
        <div className="flex rounded-full border p-0.5 text-[11px]">
          {(['picks', 'board'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onScreen(s)}
              className={cn(
                'rounded-full px-3 py-1',
                screen === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {s === 'picks' ? 'Picks' : 'Board'}
            </button>
          ))}
        </div>
      </div>
      {screen === 'picks' && (
        <p className="text-muted-foreground mt-1.5 flex items-center gap-1 text-[11px] tabular-nums">
          <Lock className="size-3" />
          Locks {LOCK_LABEL} · in <span className="text-foreground font-semibold">{label}</span>
        </p>
      )}
    </div>
  )
}

function DeckPicks({ picks, onPick, onClear }: Props) {
  const [idx, setIdx] = useState(() =>
    Math.max(
      0,
      WEEK_12_GAMES.findIndex((g) => !picks[g.id]),
    ),
  )
  const [leftBlank, setLeftBlank] = useState<Record<string, boolean>>({})
  const [reviewing, setReviewing] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const { label } = useLockCountdown()

  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const deliberate = WEEK_12_GAMES.filter((g) => !picks[g.id] && leftBlank[g.id]).length
  const settled = picked + deliberate
  const unsettled = WEEK_12_GAMES.length - settled
  const game = WEEK_12_GAMES[idx]

  const choose = (side: Side) => {
    onPick(game.id, side)
    setLeftBlank((b) => ({ ...b, [game.id]: false }))
    setSavedAt(null)
    const next = WEEK_12_GAMES.findIndex((g, i) => i > idx && !picks[g.id] && g.id !== game.id)
    if (next !== -1) setIdx(next)
  }
  const tap = (side: Side) => {
    if (picks[game.id] === side) onClear(game.id)
    else choose(side)
  }
  const move = (dir: 1 | -1) =>
    setIdx((i) => (i + dir + WEEK_12_GAMES.length) % WEEK_12_GAMES.length)

  if (reviewing) {
    return (
      <div className="bg-background absolute inset-0 z-30 flex flex-col">
        <div className="shrink-0 border-b px-4 py-3">
          <p className="text-muted-foreground text-[10px] font-medium tracking-[0.18em] uppercase">
            Final card
          </p>
          <h2 className="font-heading text-xl font-bold">Review — nothing slips through</h2>
          <p className="text-muted-foreground mt-0.5 text-[11px]">
            Pick anything you skipped, or leave it blank on purpose — a blank is an{' '}
            <span className="text-foreground">
              Absent Pick, excluded from your Record, never a loss
            </span>
            .
          </p>
        </div>
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-3">
          {WEEK_12_GAMES.map((g) => {
            const pick = picks[g.id]
            const blank = leftBlank[g.id]
            return (
              <div
                key={g.id}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                  !pick && !blank
                    ? 'border-amber-500/70 bg-amber-500/5'
                    : blank
                      ? 'bg-muted/40'
                      : 'bg-card',
                )}
              >
                <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
                  {g.away.abbr} @ {g.home.abbr}
                </span>
                {pick ? (
                  <span className="bg-primary text-primary-foreground rounded px-1.5 py-0.5 font-semibold">
                    {pick === 'away' ? g.away.abbr : g.home.abbr}
                  </span>
                ) : blank ? (
                  <span className="text-muted-foreground">left blank · Absent</span>
                ) : (
                  <>
                    <MiniPick
                      abbr={g.away.abbr}
                      ariaLabel={`Pick ${g.away.name}`}
                      onClick={() => onPick(g.id, 'away')}
                    />
                    <MiniPick
                      abbr={g.home.abbr}
                      ariaLabel={`Pick ${g.home.name}`}
                      onClick={() => onPick(g.id, 'home')}
                    />
                    <button
                      type="button"
                      onClick={() => setLeftBlank((b) => ({ ...b, [g.id]: true }))}
                      className="text-muted-foreground hover:text-foreground ml-auto text-[11px] font-medium underline underline-offset-2"
                    >
                      Leave blank
                    </button>
                  </>
                )}
                {pick && (
                  <span className="text-muted-foreground ml-auto text-[10px]">{g.when}</span>
                )}
                {blank && (
                  <button
                    type="button"
                    onClick={() => setLeftBlank((b) => ({ ...b, [g.id]: false }))}
                    className="text-muted-foreground hover:text-foreground ml-auto text-[10px] underline underline-offset-2"
                  >
                    undo
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <div className="bg-card shrink-0 border-t px-4 py-3">
          <button
            type="button"
            onClick={() => setReviewing(false)}
            className="text-muted-foreground hover:text-foreground mb-2 text-[11px] underline underline-offset-2"
          >
            ← back to the deck
          </button>
          <button
            type="button"
            disabled={unsettled > 0}
            onClick={() => setSavedAt(Date.now())}
            className={cn(
              'w-full rounded-md py-2.5 text-sm font-semibold',
              unsettled > 0
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : 'bg-primary text-primary-foreground hover:opacity-90',
            )}
          >
            {unsettled > 0
              ? `${unsettled} still to settle`
              : `Save ${picked} picks${deliberate > 0 ? ` · ${deliberate} left blank` : ''}`}
          </button>
          {savedAt && (
            <p className="text-muted-foreground mt-2 text-center text-[11px]">
              Saved {new Date(savedAt).toLocaleTimeString()} — you can keep editing until the Lock.
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="px-4 pt-2 pb-40">
        <div className="text-muted-foreground flex items-center justify-between text-[11px] tabular-nums">
          <span>
            <span className="text-foreground font-semibold">{settled}</span> /{' '}
            {WEEK_12_GAMES.length} settled
          </span>
          <span>
            Locks in <span className="text-foreground font-semibold">{label}</span>
          </span>
        </div>
        <div className="mt-1.5 flex gap-1">
          {WEEK_12_GAMES.map((g, i) => (
            <button
              key={g.id}
              type="button"
              aria-label={`Game ${i + 1}`}
              onClick={() => setIdx(i)}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                picks[g.id]
                  ? 'bg-primary'
                  : leftBlank[g.id]
                    ? 'bg-muted-foreground/40'
                    : i === idx
                      ? 'bg-foreground/50'
                      : 'bg-muted',
              )}
            />
          ))}
        </div>
        <p className="text-muted-foreground mt-1 text-[10px]">
          settled = picked + deliberately blank · tap a slot to jump
        </p>

        <div className="mt-5">
          <p className="text-muted-foreground text-center text-[10px] font-bold tracking-[0.2em] uppercase">
            game {idx + 1} of {WEEK_12_GAMES.length} · {game.when}
          </p>
          <div className="mt-2 space-y-2">
            <BigBlock
              team={game.away}
              selected={picks[game.id] === 'away'}
              onClick={() => tap('away')}
            />
            <div className="text-muted-foreground flex items-center justify-between px-2 text-[10px] font-bold tracking-[0.2em] uppercase">
              <span>
                {game.away.abbr} at {game.home.abbr}
              </span>
              <span>
                {picks[game.id]
                  ? 'tap again to clear'
                  : leftBlank[game.id]
                    ? 'left blank'
                    : 'unpicked'}
              </span>
            </div>
            <BigBlock
              team={game.home}
              selected={picks[game.id] === 'home'}
              onClick={() => tap('home')}
            />
          </div>
        </div>
      </div>

      <div className="bg-card/95 absolute inset-x-0 bottom-0 z-10 border-t px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Previous game"
            className="hover:bg-accent grid size-11 shrink-0 place-items-center rounded-lg border"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setReviewing(true)}
            className="bg-primary text-primary-foreground flex-1 rounded-lg py-2.5 text-sm font-semibold hover:opacity-90"
          >
            {savedAt ? 'Saved ✓ — Review picks' : 'Review picks →'}
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            aria-label="Next game"
            className="hover:bg-accent grid size-11 shrink-0 place-items-center rounded-lg border"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
        {savedAt && (
          <p className="text-muted-foreground mt-1.5 text-center text-[10px] tabular-nums">
            saved {new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
            — edit until the Lock
          </p>
        )}
      </div>
    </>
  )
}

function BigBlock({
  team,
  selected,
  onClick,
}: {
  team: TeamRef
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'bg-card hover:border-foreground/30',
      )}
    >
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold',
          selected ? 'bg-primary-foreground/15' : 'bg-muted text-foreground',
        )}
      >
        {selected ? <Check className="size-5" /> : team.abbr}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">
          {team.city} {team.name}
        </span>
        <span
          className={cn(
            'block text-xs tabular-nums',
            selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
          )}
        >
          {team.record} · {team.abbr}
        </span>
      </span>
    </button>
  )
}

function DeckBoard() {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
  const [open, setOpen] = useState<string | null>(null)
  const rows = rankedStandings(scope)

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between px-4 pb-2">
        <div className="flex rounded-full border p-0.5 text-[11px]">
          {(['weekly', 'season'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={cn(
                'rounded-full px-3 py-1',
                scope === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              {s === 'weekly' ? GRADED_WEEK : 'Season'}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-[10px]">ties share a rank</p>
      </div>

      <div className="space-y-1.5 px-3">
        {rows.map((s) => {
          const t = scope === 'weekly' ? s.weekly : s.season
          return (
            <div
              key={s.player.name}
              className={cn(
                'overflow-hidden rounded-lg border bg-card',
                s.rank === 1 && 'border-primary/60 ring-1 ring-primary/40',
                s.player.isYou && 'bg-accent/40',
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(open === s.player.name ? null : s.player.name)}
                className="w-full px-3 py-2.5 text-left"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">
                    <span className="font-heading font-bold tabular-nums">{s.rank}</span>{' '}
                    {s.player.name}
                    {s.player.isYou && (
                      <span className="text-muted-foreground ml-1 text-[10px]">(you)</span>
                    )}
                  </span>
                  <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                    {t.correct}-{t.wrong}-{t.absent} · {Math.round(accuracy(t) * 100)}%
                  </span>
                </span>
                <span className="mt-1.5 flex gap-[3px]">
                  {s.outcomes.map((o) => {
                    const k = outcomeKind(o.pick, o.game.winner)
                    return (
                      <span
                        key={o.game.id}
                        title={`${o.game.away.abbr} @ ${o.game.home.abbr}: ${k}`}
                        className={cn(
                          'h-3.5 flex-1 rounded-[3px]',
                          k === 'hit' && 'bg-emerald-500',
                          k === 'miss' && 'bg-red-500',
                          k === 'absent' && 'bg-muted-foreground/25',
                        )}
                      />
                    )
                  })}
                </span>
                <span className="text-muted-foreground mt-1 flex justify-between text-[10px] tabular-nums">
                  <span>{t.points} pts</span>
                  <span>{open === s.player.name ? 'hide the Week' : 'the Week, game by game'}</span>
                </span>
              </button>
              {open === s.player.name && (
                <div className="bg-muted/30 border-t px-3 py-2">
                  <OutcomeList outcomes={s.outcomes} />
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="text-muted-foreground px-4 pt-2 text-[10px]">
        Weekly = {GRADED_WEEK}, the latest graded Week, game by game: green ✓ hit, red ✗ miss, grey
        · Absent. Record leads, points implied.
      </p>
    </div>
  )
}
