import { Check, Lock } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant C "Blocks": the desktop Cards variant gone
// phone-native. Every game is a full-width stacked block (two team buttons
// stacked, "at" between) — no sheets, no stepper; a slim sticky bar carries
// the picked count and save. The review pass is a full-screen final check:
// every unpicked game must be picked or deliberately left blank before the
// single bulk save. Tapping a selected side clears the Pick.
// Leaderboard: each Player a stacked Record-led block with a thin
// points-relative bar; tap expands the per-game compare inline.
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
  type Game,
  type Side,
  type TeamRef,
} from '../weekly/data'
import { useLockCountdown } from '../weekly/hooks'
import { Dot, MiniPick, OutcomeList } from './bits'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
  onClear: (gameId: string) => void
}

export function VariantBlocks({ picks, onPick, onClear }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  const [checking, setChecking] = useState(false)
  const [leftBlank, setLeftBlank] = useState<Record<string, boolean>>({})
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const deliberate = WEEK_12_GAMES.filter((g) => !picks[g.id] && leftBlank[g.id]).length
  const unsettled = WEEK_12_GAMES.length - picked - deliberate

  const pick = (gameId: string, side: Side) => {
    onPick(gameId, side)
    setLeftBlank((b) => ({ ...b, [gameId]: false }))
    setSavedAt(null)
  }
  const clear = (gameId: string) => {
    onClear(gameId)
    setLeftBlank((b) => ({ ...b, [gameId]: false }))
    setSavedAt(null)
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Header screen={screen} onScreen={setScreen} />
        {screen === 'picks' ? (
          <div className="space-y-2.5 px-3 pt-3 pb-28">
            {WEEK_12_GAMES.map((game) => (
              <GameBlock
                key={game.id}
                game={game}
                pick={picks[game.id]}
                onPick={pick}
                onClear={clear}
              />
            ))}
          </div>
        ) : (
          <BlocksBoard />
        )}
      </div>

      {screen === 'picks' && !checking && (
        <div className="bg-card/95 absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t px-4 py-3 backdrop-blur">
          <span className="min-w-0 flex-1 text-sm font-semibold tabular-nums">
            {picked} / {WEEK_12_GAMES.length} picked
            {WEEK_12_GAMES.length - picked > 0 && (
              <span className="text-muted-foreground font-normal">
                {' '}
                · {WEEK_12_GAMES.length - picked} blank
              </span>
            )}
            {savedAt && (
              <span className="text-muted-foreground block text-[10px] font-normal">
                saved{' '}
                {new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} —
                edit until the Lock
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setChecking(true)}
            className={cn(
              'shrink-0 rounded-full px-4 py-2 text-sm font-semibold',
              savedAt
                ? 'border text-foreground'
                : 'bg-primary text-primary-foreground hover:opacity-90',
            )}
          >
            {savedAt ? 'Saved ✓ — final check' : 'Final check →'}
          </button>
        </div>
      )}

      {checking && (
        <div className="bg-background absolute inset-0 z-30 flex flex-col">
          <div className="shrink-0 border-b px-4 py-3">
            <p className="text-muted-foreground text-[10px] font-medium tracking-[0.18em] uppercase">
              Final check
            </p>
            <h2 className="font-heading text-xl font-bold">Nothing slips through</h2>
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
              const p = picks[g.id]
              const blank = leftBlank[g.id]
              return (
                <div
                  key={g.id}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                    !p && !blank
                      ? 'border-amber-500/70 bg-amber-500/5'
                      : blank
                        ? 'bg-muted/40'
                        : 'bg-card',
                  )}
                >
                  <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
                    {g.away.abbr} @ {g.home.abbr}
                  </span>
                  {p ? (
                    <span className="bg-primary text-primary-foreground rounded px-1.5 py-0.5 font-semibold">
                      {p === 'away' ? g.away.abbr : g.home.abbr}
                    </span>
                  ) : blank ? (
                    <span className="text-muted-foreground">left blank · Absent</span>
                  ) : (
                    <>
                      <MiniPick
                        abbr={g.away.abbr}
                        ariaLabel={`Pick ${g.away.name}`}
                        onClick={() => pick(g.id, 'away')}
                      />
                      <MiniPick
                        abbr={g.home.abbr}
                        ariaLabel={`Pick ${g.home.name}`}
                        onClick={() => pick(g.id, 'home')}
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
                  {p && <span className="text-muted-foreground ml-auto text-[10px]">{g.when}</span>}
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
              onClick={() => setChecking(false)}
              className="text-muted-foreground hover:text-foreground mb-2 text-[11px] underline underline-offset-2"
            >
              ← back to the blocks
            </button>
            <button
              type="button"
              disabled={unsettled > 0}
              onClick={() => {
                setSavedAt(Date.now())
                setChecking(false)
              }}
              className={cn(
                'w-full rounded-md py-2.5 text-sm font-semibold',
                unsettled > 0
                  ? 'cursor-not-allowed bg-muted text-muted-foreground'
                  : 'bg-primary text-primary-foreground hover:opacity-90',
              )}
            >
              {unsettled > 0
                ? `${unsettled} still to settle`
                : `Save the Week — ${picked} picks${deliberate > 0 ? ` · ${deliberate} left blank` : ''}`}
            </button>
          </div>
        </div>
      )}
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
          {screen === 'picks' ? 'Make your Picks' : 'League leaderboard'}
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

function GameBlock({
  game,
  pick,
  onPick,
  onClear,
}: {
  game: Game
  pick: Side | undefined
  onPick: (gameId: string, side: Side) => void
  onClear: (gameId: string) => void
}) {
  return (
    <div className="bg-card relative rounded-xl border p-3">
      <span className="bg-muted text-muted-foreground absolute top-2.5 right-3 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
        {game.when}
      </span>
      <TeamRow
        team={game.away}
        selected={pick === 'away'}
        onChoose={() => (pick === 'away' ? onClear(game.id) : onPick(game.id, 'away'))}
      />
      <div className="text-muted-foreground my-2 text-center text-[9px] font-bold tracking-[0.25em] uppercase">
        at
      </div>
      <TeamRow
        team={game.home}
        selected={pick === 'home'}
        onChoose={() => (pick === 'home' ? onClear(game.id) : onPick(game.id, 'home'))}
      />
    </div>
  )
}

function TeamRow({
  team,
  selected,
  onChoose,
}: {
  team: TeamRef
  selected: boolean
  onChoose: () => void
}) {
  return (
    <button
      type="button"
      onClick={onChoose}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'hover:border-foreground/30',
      )}
    >
      <span
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
          selected ? 'bg-primary-foreground/15' : 'bg-muted text-foreground',
        )}
      >
        {selected ? <Check className="size-4" /> : team.abbr}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {team.city} {team.name}
        </span>
      </span>
      <span
        className={cn(
          'shrink-0 text-[11px] tabular-nums',
          selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
        )}
      >
        {team.record}
      </span>
    </button>
  )
}

function BlocksBoard() {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
  const [open, setOpen] = useState<string | null>(null)
  const rows = rankedStandings(scope)
  const maxPts = Math.max(
    ...rows.map((s) => (scope === 'weekly' ? s.weekly.points : s.season.points)),
  )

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

      <div className="space-y-2.5 px-3">
        {rows.map((s) => {
          const t = scope === 'weekly' ? s.weekly : s.season
          return (
            <div
              key={s.player.name}
              className={cn(
                'overflow-hidden rounded-xl border bg-card',
                s.rank === 1 && 'border-primary/60 ring-1 ring-primary/40',
                s.player.isYou && 'bg-accent/40',
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(open === s.player.name ? null : s.player.name)}
                className="w-full p-3 text-left"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="font-heading text-xl font-bold tabular-nums">{s.rank}</span>
                    <span className="bg-muted grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold">
                      {s.player.initials}
                    </span>
                    <span className="truncate text-sm font-medium">
                      {s.player.name}
                      {s.player.isYou && (
                        <span className="text-muted-foreground ml-1 text-[10px]">(you)</span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="font-heading block text-lg leading-tight font-bold tabular-nums">
                      {t.correct}-{t.wrong}-{t.absent}
                    </span>
                    <span className="text-muted-foreground block text-[9px] tracking-wider uppercase">
                      record
                    </span>
                  </span>
                </span>
                <span className="mt-2 flex items-center gap-2">
                  <span className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                    <span
                      className="bg-primary/70 block h-full rounded-full"
                      style={{ width: `${(t.points / maxPts) * 100}%` }}
                      title="points relative to the leader"
                    />
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[10px] tabular-nums">
                    {Math.round(accuracy(t) * 100)}% acc · {t.points} pts
                  </span>
                </span>
                <span className="mt-1.5 flex gap-px">
                  {s.outcomes.map((o) => (
                    <Dot key={o.game.id} kind={outcomeKind(o.pick, o.game.winner)} />
                  ))}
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
        Weekly = {GRADED_WEEK}, the latest graded Week. Record leads, points implied (bar is points
        relative to the leader). Tap a block to compare Picks vs winners.
      </p>
    </div>
  )
}
