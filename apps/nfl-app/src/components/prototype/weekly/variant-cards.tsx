import { Check, Lock } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant B "Cards": thumb-first matchup cards with an
// explicit per-game "Skip" affordance — a pass is a deliberate act, recorded as
// an Absent Pick (excluded from the Record), never silence. One bulk "Save
// picks" bar. Leaderboard: ranked Player cards that expand into a per-game
// comparison of each Player's Picks against the actual winners.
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
  type Standing,
  type TeamRef,
} from './data'
import { useLockCountdown } from './hooks'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
}

export function VariantCards({ picks, onPick }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  const { label } = useLockCountdown()
  return (
    <div className="min-h-screen">
      <div className="bg-primary text-primary-foreground sticky top-0 z-10 -mx-4 mb-6 border-b px-4 py-2 text-center">
        <p className="mx-auto max-w-3xl text-sm font-medium">
          <Lock className="mr-1 inline size-3.5 align-[-2px]" />
          {CURRENT_WEEK} · {LEAGUE_NAME} · Locks {LOCK_LABEL}
          <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-xs tabular-nums">
            in {label}
          </span>
        </p>
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-1">
        <h1 className="font-heading text-3xl font-bold">
          {screen === 'picks' ? `Make your Picks — ${CURRENT_WEEK}` : 'League leaderboard'}
        </h1>
        <div className="flex rounded-full border p-1 text-sm">
          {(['picks', 'board'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScreen(s)}
              className={cn(
                'rounded-full px-4 py-1.5',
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

      {screen === 'picks' ? <CardsPicks picks={picks} onPick={onPick} /> : <CardsBoard />}
    </div>
  )
}

function CardsPicks({ picks, onPick }: Props) {
  const [passed, setPassed] = useState<Record<string, boolean>>({})
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const skipped = WEEK_12_GAMES.filter((g) => passed[g.id]).length
  const toGo = WEEK_12_GAMES.length - picked - skipped

  const setSaved = () => setSavedAt(Date.now())

  return (
    <div className="pb-28">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {WEEK_12_GAMES.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            pick={picks[game.id]}
            passed={!!passed[game.id]}
            onPick={(side) => {
              onPick(game.id, side)
              setPassed((p) => ({ ...p, [game.id]: false }))
              setSavedAt(null)
            }}
            onPass={() => {
              setPassed((p) => ({ ...p, [game.id]: true }))
              setSavedAt(null)
            }}
            onUnpass={() => setPassed((p) => ({ ...p, [game.id]: false }))}
          />
        ))}
      </div>

      <div className="fixed bottom-20 left-1/2 z-20 -translate-x-1/2">
        <div className="bg-card flex items-center gap-3 rounded-full border px-4 py-2.5 shadow-xl">
          <span className="text-muted-foreground text-xs tabular-nums">
            <span className="text-foreground font-semibold">{picked}</span> picked ·{' '}
            <span className="text-foreground font-semibold">{skipped}</span> passed ·{' '}
            <span className="text-foreground font-semibold">{toGo}</span> to go
          </span>
          {savedAt ? (
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
              <Check className="size-3.5" /> Saved{' '}
              {new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
          ) : (
            <button
              type="button"
              onClick={setSaved}
              className="bg-primary text-primary-foreground rounded-full px-4 py-1.5 text-sm font-semibold hover:opacity-90"
            >
              Save picks
            </button>
          )}
          {savedAt && (
            <span className="text-muted-foreground text-[11px]">edits open until the Lock</span>
          )}
        </div>
      </div>
    </div>
  )
}

function GameCard({
  game,
  pick,
  passed,
  onPick,
  onPass,
  onUnpass,
}: {
  game: Game
  pick: Side | undefined
  passed: boolean
  onPick: (side: Side) => void
  onPass: () => void
  onUnpass: () => void
}) {
  return (
    <div
      className={cn('relative flex flex-col rounded-xl border bg-card p-4', passed && 'opacity-55')}
    >
      <span className="bg-muted text-muted-foreground absolute top-3 right-3 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
        {game.when}
      </span>
      <TeamBlock team={game.away} selected={pick === 'away'} onClick={() => onPick('away')} />
      <div className="text-muted-foreground my-2 flex items-center justify-center text-[10px] font-bold tracking-[0.25em] uppercase">
        at
      </div>
      <TeamBlock team={game.home} selected={pick === 'home'} onClick={() => onPick('home')} />
      <div className="mt-3 text-center">
        {passed ? (
          <button
            type="button"
            onClick={onUnpass}
            className="text-muted-foreground hover:text-foreground text-[11px] font-medium underline underline-offset-2"
          >
            Passed — excluded from your Record · undo
          </button>
        ) : (
          <button
            type="button"
            onClick={onPass}
            className="text-muted-foreground/80 hover:text-foreground text-[11px] underline underline-offset-2"
          >
            Skip this game (an Absent Pick — not a loss)
          </button>
        )}
      </div>
    </div>
  )
}

function TeamBlock({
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
        'flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-all',
        selected
          ? 'border-primary bg-primary/5 ring-1 ring-primary'
          : 'border-border hover:border-foreground/30',
      )}
    >
      <span
        className={cn(
          'grid size-7 place-items-center rounded-full text-xs font-bold',
          selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        {selected ? <Check className="size-4" /> : team.abbr}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {team.city} {team.name}
        </span>
        <span className="text-muted-foreground block text-[11px] tabular-nums">{team.record}</span>
      </span>
    </button>
  )
}

function CardsBoard() {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
  const [open, setOpen] = useState<string | null>(null)
  const rows = rankedStandings(scope)
  const maxPts = Math.max(
    ...rows.map((s) => (scope === 'weekly' ? s.weekly.points : s.season.points)),
  )

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex rounded-full border p-1 text-sm">
          {(['weekly', 'season'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={cn(
                'rounded-full px-3.5 py-1.5',
                scope === s
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s === 'weekly' ? GRADED_WEEK : 'Season'}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-[11px]">ties share a rank</p>
      </div>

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
              className="flex w-full items-center gap-4 p-4 text-left"
            >
              <span className="font-heading w-9 text-center text-2xl font-bold tabular-nums">
                {s.rank}
              </span>
              <span className="bg-muted grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold">
                {s.player.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {s.player.name}
                  {s.player.isYou && (
                    <span className="text-muted-foreground ml-1.5 text-xs">(you)</span>
                  )}
                </span>
                <span className="text-muted-foreground mt-0.5 block text-xs tabular-nums">
                  {t.correct}-{t.wrong}-{t.absent} · {Math.round(accuracy(t) * 100)}% accuracy
                </span>
                <span className="mt-1.5 flex gap-px">
                  {s.outcomes.map((o) => {
                    const k = outcomeKind(o.pick, o.game.winner)
                    return (
                      <span
                        key={o.game.id}
                        title={`${o.game.away.abbr} @ ${o.game.home.abbr}: ${k}`}
                        className={cn(
                          'h-1.5 w-3.5 rounded-sm',
                          k === 'hit' && 'bg-emerald-500',
                          k === 'miss' && 'bg-red-500',
                          k === 'absent' && 'bg-muted-foreground/25',
                        )}
                      />
                    )
                  })}
                </span>
              </span>
              <span className="text-right">
                <span className="font-heading block text-3xl font-bold tabular-nums">
                  {t.points}
                </span>
                <span className="text-muted-foreground block text-[10px] tracking-wider uppercase">
                  points
                </span>
              </span>
              <span className="w-14 shrink-0 text-right">
                <span
                  className="bg-muted block h-1.5 rounded-full"
                  title="points relative to the leader"
                >
                  <span
                    className="bg-primary/70 block h-full rounded-full"
                    style={{ width: `${(t.points / maxPts) * 100}%` }}
                  />
                </span>
              </span>
            </button>
            {open === s.player.name && <PlayerDetail standing={s} />}
          </div>
        )
      })}
      <p className="text-muted-foreground px-2 text-center text-[11px]">
        Weekly = {GRADED_WEEK}, the latest graded Week. Your Row has only 3 Weeks of history
        (Backfill) — points and accuracy still read fairly because Absent Picks are excluded. Tap a
        card to compare Picks vs winners.
      </p>
    </div>
  )
}

function PlayerDetail({ standing }: { standing: Standing }) {
  return (
    <div className="bg-muted/30 grid gap-1 border-t px-4 py-3 sm:grid-cols-2">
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
