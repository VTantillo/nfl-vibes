import { ChevronDown, ChevronUp } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant C "Gauntlet": console-style one-matchup-at-a-time
// picking (1 / 2 keys, auto-advance to the next blank) ending in a review pass
// where every unpicked Game must be deliberately "left blank" (an Absent Pick,
// excluded from the Record) before one bulk confirm. Leaderboard: horizontal
// points "race" bars with per-game strips that expand to compare Picks.
import { useEffect, useState } from 'react'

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
  type Standing,
  type TeamRef,
} from './data'
import { useLockCountdown } from './hooks'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
}

export function VariantGauntlet({ picks, onPick }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
            {LEAGUE_NAME} · {CURRENT_WEEK}
          </p>
          <h1 className="font-heading text-3xl font-bold">
            {screen === 'picks' ? 'Run the Week' : 'League leaderboard'}
          </h1>
        </div>
        <div className="flex rounded-lg border p-0.5 text-sm">
          {(['picks', 'board'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScreen(s)}
              className={cn(
                'rounded px-4 py-1.5',
                screen === s
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s === 'picks' ? 'Picks' : 'Leaderboard'}
            </button>
          ))}
        </div>
      </div>
      {screen === 'picks' ? <GauntletPicks picks={picks} onPick={onPick} /> : <GauntletBoard />}
    </div>
  )
}

function GauntletPicks({ picks, onPick }: Props) {
  const [mode, setMode] = useState<'pick' | 'review'>('pick')
  const [idx, setIdx] = useState(() =>
    Math.max(
      0,
      WEEK_12_GAMES.findIndex((g) => !picks[g.id]),
    ),
  )
  const [confirmedBlanks, setConfirmedBlanks] = useState<Record<string, boolean>>({})
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const { label } = useLockCountdown()

  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const settled = WEEK_12_GAMES.filter((g) => picks[g.id] || confirmedBlanks[g.id]).length
  const game = WEEK_12_GAMES[idx]

  const choose = (side: Side) => {
    onPick(game.id, side)
    setConfirmedBlanks((b) => ({ ...b, [game.id]: false }))
    setSavedAt(null)
    const next = WEEK_12_GAMES.findIndex((g, i) => i > idx && !picks[g.id] && g.id !== game.id)
    if (next !== -1) setIdx(next)
  }

  const move = (dir: 1 | -1) =>
    setIdx((i) => (i + dir + WEEK_12_GAMES.length) % WEEK_12_GAMES.length)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode !== 'pick') return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))
        return
      if (e.key === '1' || e.key === 'j') {
        e.preventDefault()
        choose('away')
      } else if (e.key === '2' || e.key === 'k') {
        e.preventDefault()
        choose('home')
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        move(-1)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        move(1)
      } else if (e.key === 'r') {
        e.preventDefault()
        setMode('review')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, idx, picks])

  return (
    <div>
      <div className="mb-4">
        <div className="text-muted-foreground flex items-center justify-between text-xs tabular-nums">
          <span>
            <span className="text-foreground font-semibold">{picked}</span> / {WEEK_12_GAMES.length}{' '}
            picked
          </span>
          <span>
            Locks {LOCK_LABEL} · in <span className="text-foreground font-semibold">{label}</span>
          </span>
        </div>
        <div className="bg-muted mt-1 h-2 overflow-hidden rounded-full">
          <div
            className="bg-primary h-full transition-all"
            style={{ width: `${(settled / WEEK_12_GAMES.length) * 100}%` }}
          />
        </div>
        <p className="text-muted-foreground mt-1 text-[10px]">
          progress counts picked + deliberately blank (an Absent Pick is excluded from your Record,
          not a loss)
        </p>
      </div>

      {mode === 'pick' ? (
        <div>
          <div className="flex flex-col gap-2">
            <GauntletTeam
              game={game}
              side="away"
              pick={picks[game.id]}
              keyHint="1"
              onChoose={() => choose('away')}
            />
            <div className="text-muted-foreground flex items-center justify-between px-2 text-[10px] font-bold tracking-[0.2em] uppercase">
              <span>{game.when}</span>
              <span>
                game {idx + 1} of {WEEK_12_GAMES.length}
              </span>
              <span>
                {picks[game.id] ? 'picked' : confirmedBlanks[game.id] ? 'left blank' : 'blank'}
              </span>
            </div>
            <GauntletTeam
              game={game}
              side="home"
              pick={picks[game.id]}
              keyHint="2"
              onChoose={() => choose('home')}
            />
          </div>

          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => move(-1)}
              className="hover:bg-accent rounded-lg border px-3 py-2 text-sm"
              aria-label="Previous game"
            >
              <ChevronUp className="inline size-4" /> prev
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              className="hover:bg-accent rounded-lg border px-3 py-2 text-sm"
              aria-label="Next game"
            >
              next <ChevronDown className="inline size-4" />
            </button>
            <button
              type="button"
              onClick={() => setMode('review')}
              className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
            >
              Review picks →
            </button>
          </div>
          <p className="text-muted-foreground mt-4 text-center text-[11px] tabular-nums">
            <span className="font-semibold">↑ ↓</span> move ·{' '}
            <span className="font-semibold">1 / 2</span> pick away / home ·{' '}
            <span className="font-semibold">R</span> review
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-xl">
          <h2 className="font-heading mb-1 text-xl font-semibold">
            Review — nothing slips through
          </h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Pick anything you skipped, or leave it blank on purpose. One confirm saves the whole
            Week.
          </p>
          <ul className="space-y-1.5">
            {WEEK_12_GAMES.map((g, i) => {
              const pick = picks[g.id]
              const blankConfirmed = confirmedBlanks[g.id]
              return (
                <li
                  key={g.id}
                  className={cn(
                    'flex items-center gap-3 rounded-lg border px-3 py-2 text-sm',
                    !pick && !blankConfirmed && 'border-amber-500/70 bg-amber-500/5',
                  )}
                >
                  <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
                    {g.away.abbr} @ {g.home.abbr}
                  </span>
                  {pick ? (
                    <span className="flex-1 font-medium">
                      <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 font-semibold">
                        {pick === 'away' ? g.away.abbr : g.home.abbr}
                      </span>
                      <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400">
                        ✓ picked
                      </span>
                    </span>
                  ) : blankConfirmed ? (
                    <span className="text-muted-foreground flex-1">
                      Blank — excluded from your Record
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedBlanks((b) => ({ ...b, [g.id]: false }))
                          setSavedAt(null)
                        }}
                        className="hover:text-foreground ml-2 text-xs underline underline-offset-2"
                      >
                        pick instead
                      </button>
                    </span>
                  ) : (
                    <span className="flex flex-1 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIdx(i)
                          setMode('pick')
                        }}
                        className="bg-primary text-primary-foreground rounded-md px-2.5 py-1 text-xs font-semibold hover:opacity-90"
                      >
                        Pick this game
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedBlanks((b) => ({ ...b, [g.id]: true }))
                          setSavedAt(null)
                        }}
                        className="text-muted-foreground hover:bg-accent rounded-md border border-dashed px-2.5 py-1 text-xs"
                      >
                        Leave blank (Absent Pick)
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="mt-6 text-center">
            {savedAt ? (
              <div className="inline-flex flex-col items-center gap-1">
                <p className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">
                  ✓ Confirmed{' '}
                  {new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{' '}
                  — edits open until {LOCK_LABEL}
                </p>
                <button
                  type="button"
                  onClick={() => setSavedAt(null)}
                  className="text-muted-foreground text-xs underline underline-offset-2"
                >
                  make a change
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={settled < WEEK_12_GAMES.length}
                onClick={() => setSavedAt(Date.now())}
                className={cn(
                  'rounded-lg px-6 py-3 text-base font-semibold',
                  settled === WEEK_12_GAMES.length
                    ? 'bg-primary text-primary-foreground hover:opacity-90'
                    : 'cursor-not-allowed bg-muted text-muted-foreground',
                )}
              >
                {settled === WEEK_12_GAMES.length
                  ? `Confirm all ${WEEK_12_GAMES.length} picks`
                  : `${WEEK_12_GAMES.length - settled} game${WEEK_12_GAMES.length - settled === 1 ? '' : 's'} left — pick or leave blank first`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function GauntletTeam({
  game,
  side,
  pick,
  keyHint,
  onChoose,
}: {
  game: Game
  side: Side
  pick: Side | undefined
  keyHint: string
  onChoose: () => void
}) {
  const team: TeamRef = side === 'away' ? game.away : game.home
  const selected = pick === side
  return (
    <button
      type="button"
      onClick={onChoose}
      className={cn(
        'flex h-32 w-full items-center justify-between rounded-xl border px-6 text-left transition-colors md:h-40',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card hover:border-foreground/30',
      )}
    >
      <span>
        <span className="font-heading block text-2xl font-bold md:text-3xl">
          {team.city} {team.name}
        </span>
        <span
          className={cn(
            'block text-sm tabular-nums',
            selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
          )}
        >
          {team.abbr} · {team.record} · {side === 'away' ? 'away' : 'home'}
        </span>
      </span>
      <span
        className={cn(
          'rounded px-2 py-1 text-lg font-bold',
          selected
            ? 'bg-primary-foreground/15 text-primary-foreground'
            : 'bg-muted text-muted-foreground',
        )}
      >
        {keyHint}
      </span>
    </button>
  )
}

function GauntletBoard() {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
  const [open, setOpen] = useState<string | null>(null)
  const rows = rankedStandings(scope)
  const maxPts = Math.max(
    ...rows.map((s) => (scope === 'weekly' ? s.weekly.points : s.season.points)),
  )

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex rounded-md border p-0.5 text-sm">
          {(['weekly', 'season'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={cn(
                'rounded px-3 py-1',
                scope === s
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s === 'weekly' ? GRADED_WEEK : 'Season'}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-[11px]">ranked by points · ties share a rank</p>
      </div>

      <div className="space-y-2">
        {rows.map((s) => {
          const t = scope === 'weekly' ? s.weekly : s.season
          return (
            <div
              key={s.player.name}
              className={cn(
                'overflow-hidden rounded-xl border bg-card',
                s.player.isYou && 'bg-accent/40',
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(open === s.player.name ? null : s.player.name)}
                className="flex w-full items-center gap-3 p-3 text-left"
              >
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold',
                    s.rank === 1
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {s.rank}
                </span>
                <span className="w-24 shrink-0 truncate font-medium sm:w-28">
                  {s.player.name}
                  {s.player.isYou && (
                    <span className="text-muted-foreground block text-[10px]">3 Wks history</span>
                  )}
                </span>
                <span className="bg-muted h-5 min-w-0 flex-1 overflow-hidden rounded-full">
                  <span
                    className="bg-primary/75 block h-full rounded-full"
                    style={{ width: `${(t.points / maxPts) * 100}%` }}
                  />
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums">{t.points} pts</span>
                  <span className="text-muted-foreground block text-[10px] tabular-nums">
                    {Math.round(accuracy(t) * 100)}% · {t.correct}-{t.wrong}-{t.absent}
                  </span>
                </span>
                <span className="hidden shrink-0 gap-px sm:flex">
                  {s.outcomes.map((o) => {
                    const k = outcomeKind(o.pick, o.game.winner)
                    return (
                      <span
                        key={o.game.id}
                        title={`${o.game.away.abbr} @ ${o.game.home.abbr}: ${k}`}
                        className={cn(
                          'size-2 rounded-sm',
                          k === 'hit' && 'bg-emerald-500',
                          k === 'miss' && 'bg-red-500',
                          k === 'absent' && 'bg-muted-foreground/25',
                        )}
                      />
                    )
                  })}
                </span>
              </button>
              {open === s.player.name && <RaceDetail standing={s} />}
            </div>
          )
        })}
      </div>
      <p className="text-muted-foreground mt-3 text-center text-[11px]">
        Weekly = {GRADED_WEEK}, the latest graded Week. Bars are points relative to the leader.
        Click a row for the per-game comparison.
      </p>
    </div>
  )
}

function RaceDetail({ standing }: { standing: Standing }) {
  return (
    <div className="bg-muted/30 grid gap-x-4 gap-y-1 border-t px-4 py-3 sm:grid-cols-2">
      {standing.outcomes.map((o) => {
        const k = outcomeKind(o.pick, o.game.winner)
        const pickedAbbr = o.pick ? (o.pick === 'away' ? o.game.away.abbr : o.game.home.abbr) : null
        const wonAbbr = o.game.winner === 'away' ? o.game.away.abbr : o.game.home.abbr
        return (
          <p key={o.game.id} className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
              {o.game.away.abbr} @ {o.game.home.abbr}
            </span>
            <span className="bg-muted w-9 shrink-0 rounded px-1 text-center font-semibold">
              {pickedAbbr ?? '—'}
            </span>
            <span
              className={cn(
                'w-4 text-center font-bold',
                k === 'hit' && 'text-emerald-600 dark:text-emerald-400',
                k === 'miss' && 'text-red-600 dark:text-red-400',
                k === 'absent' && 'text-muted-foreground',
              )}
            >
              {k === 'hit' ? '✓' : k === 'miss' ? '✗' : '·'}
            </span>
            <span className="text-muted-foreground">won {wonAbbr}</span>
          </p>
        )
      })}
    </div>
  )
}
