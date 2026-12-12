import { AlertTriangle, Eye, X } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant C "Staged desk" for the Administrator
// surface: the grid is read-only truth; every Pick or Result write first
// queues as a sentence in a pending tray, and one "Commit" applies them all
// with Grades visibly re-deriving — the admin twin of #7's one bulk save.
// Maximum review, maximum friction. Left rail: Leagues, Weeks, Operations.
// Desktop only.
import { useState } from 'react'

import { cn } from '@/lib/utils'

import {
  type Game,
  type WeekView,
  AVAILABLE_WEEKS,
  LEAGUES,
  ROUNDS,
  gamesForWeek,
  participants,
  pickFor,
  standingsFor,
  weekLabel,
  weekStatusText,
  winnerOf,
  postseasonGames,
} from './data'
import { AnchoredPopover } from './flows'
import { AbbrChip, OpsCopy, WriteLog, type AdminDemo } from './shared'

type Pending =
  | {
      id: number
      kind: 'pick'
      leagueId: string
      player: string
      game: Game
      team: string
      text: string
    }
  | { id: number; kind: 'result'; game: Game; winner: string | null; text: string }
  | { id: number; kind: 'sync'; text: string }
  | { id: number; kind: 'schedule'; text: string }

export function VariantDesk({
  demo,
  onOpenPlayerView,
}: {
  demo: AdminDemo
  onOpenPlayerView: (week: number) => void
}) {
  const { state, writes, replacePick, setResult, syncNow, loadSchedule } = demo
  const [leagueId, setLeagueId] = useState('basement')
  const [view, setView] = useState<WeekView>({ kind: 'week', n: 11 })
  const [pending, setPending] = useState<Pending[]>([])
  const [trayOpen, setTrayOpen] = useState(false)
  const [chooser, setChooser] = useState<
    | null
    | { x: number; y: number; kind: 'pick'; game: Game; player: string }
    | { x: number; y: number; kind: 'result'; game: Game }
  >(null)

  const league = LEAGUES.find((l) => l.id === leagueId)!
  const games = view.kind === 'week' ? gamesForWeek(state, view.n) : null

  const queuePick = (player: string, game: Game, team: string) => {
    const existing = pickFor(state, league.id, player, game.id)
    const [away, home] = participants(game, state.resolved)
    const vs = `${away ?? 'TBD'} @ ${home ?? 'TBD'}`
    const text = existing
      ? `Replace ${player}'s Pick, ${vs}: ${existing.team} → ${team} · writes Pick History (administrator_changed_pick)`
      : `Enter ${team} on ${player}'s behalf, ${vs} · first entry, no marker — counts toward his Record`
    setPending((p) => [
      ...p,
      { id: Date.now() + Math.random(), kind: 'pick', leagueId, player, game, team, text },
    ])
  }

  const queueResult = (game: Game, winner: string | null) => {
    const existing = winnerOf(state, game.id)
    const [away, home] = participants(game, state.resolved)
    const vs = `${away ?? 'TBD'} @ ${home ?? 'TBD'}`
    const text =
      existing === undefined
        ? `Enter the final for ${vs}: ${winner ?? 'tie'} · Grades re-derive in every League${game.id === '2026:POST:NFC:WC:3-6' ? ' · both NFC Divisional matchups resolve' : ''}`
        : `Correct the result for ${vs}: ${existing} → ${winner ?? 'tie'} · silent, in place, every League re-grades`
    setPending((p) => [
      ...p,
      { id: Date.now() + Math.random(), kind: 'result', game, winner, text },
    ])
  }

  const commit = () => {
    for (const w of pending) {
      if (w.kind === 'pick') replacePick(w.leagueId, w.player, w.game, w.team)
      if (w.kind === 'result') setResult(w.game, w.winner)
      if (w.kind === 'sync') syncNow()
      if (w.kind === 'schedule') loadSchedule()
    }
    setPending([])
    setTrayOpen(false)
  }

  return (
    <div className="mx-auto flex max-w-[1500px] gap-0 px-4 pt-6 pb-40">
      {/* Rail */}
      <aside className="w-56 shrink-0 border-r pr-4">
        <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          Administrator
        </p>
        <h1 className="font-heading mb-4 text-xl font-bold">The desk</h1>

        <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wider uppercase">
          Leagues
        </p>
        <div className="mb-4 space-y-1">
          {LEAGUES.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLeagueId(l.id)}
              className={cn(
                'block w-full rounded-lg px-2.5 py-1.5 text-left text-sm',
                l.id === leagueId ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted',
              )}
            >
              {l.name}
            </button>
          ))}
        </div>

        <p className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-wider uppercase">
          Weeks
        </p>
        <div className="mb-1 space-y-0.5">
          {AVAILABLE_WEEKS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setView({ kind: 'week', n })}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm',
                view.kind === 'week' && view.n === n
                  ? 'bg-primary/10 font-semibold text-primary'
                  : 'hover:bg-muted',
              )}
            >
              <span>Week {n}</span>
              {n === state.currentWeek && (
                <span className="text-muted-foreground text-[9px] tracking-wide uppercase">
                  current
                </span>
              )}
              {n > state.currentWeek && (
                <span className="text-muted-foreground text-[9px] tracking-wide uppercase">
                  open
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setView({ kind: 'postseason' })}
            className={cn(
              'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm',
              view.kind === 'postseason'
                ? 'bg-primary/10 font-semibold text-primary'
                : 'hover:bg-muted',
            )}
          >
            Postseason
          </button>
        </div>

        <p className="text-muted-foreground mt-5 mb-1.5 text-[10px] font-semibold tracking-wider uppercase">
          Operations
        </p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() =>
              setPending((p) => [
                ...p,
                {
                  id: Date.now(),
                  kind: 'sync',
                  text: "Sync now — walk the current Week's Thu–Wed window on ESPN, write finals idempotently, advance the Week when every game has a result",
                },
              ])
            }
            className="bg-card hover:border-foreground/40 block w-full rounded-lg border px-2.5 py-2 text-left text-xs"
          >
            <span className="font-semibold">Sync now</span>
            <span className="text-muted-foreground mt-0.5 block text-[10px] leading-snug">
              {OpsCopy.syncBody}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              setPending((p) => [
                ...p,
                {
                  id: Date.now(),
                  kind: 'schedule',
                  text: 'Load / refresh season schedule — whole-Season idempotent walk; fills kickoffs, trues up home/away, creates the 13 postseason slots',
                },
              ])
            }
            className="bg-card hover:border-foreground/40 block w-full rounded-lg border px-2.5 py-2 text-left text-xs"
          >
            <span className="font-semibold">Load / refresh schedule</span>
            <span className="text-muted-foreground mt-0.5 block text-[10px] leading-snug">
              {OpsCopy.scheduleBody}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenPlayerView(view.kind === 'week' ? view.n : 11)}
          className="bg-primary text-primary-foreground mt-4 flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold hover:opacity-90"
        >
          <Eye className="size-3.5" /> Player view
        </button>
      </aside>

      {/* Main */}
      <main className="min-w-0 flex-1 pl-6">
        <div className="bg-card mb-4 flex items-start gap-2 rounded-xl border px-4 py-2.5 text-sm">
          <AlertTriangle className="text-muted-foreground mt-0.5 size-4 shrink-0" />
          <p className="text-muted-foreground">
            <span className="text-foreground font-medium">
              {weekLabel(view)} · {league.name} —
            </span>{' '}
            {weekStatusText(state, view)}{' '}
            <span className="text-foreground">
              Click anything to queue a write; nothing lands until you commit the tray.
            </span>
          </p>
        </div>

        {view.kind === 'week' && games && (
          <DeskGrid
            demo={demo}
            leagueId={leagueId}
            games={games}
            onPick={(e, game, player) =>
              setChooser({ x: e.clientX, y: e.clientY, kind: 'pick', game, player })
            }
            onResult={(e, game) => setChooser({ x: e.clientX, y: e.clientY, kind: 'result', game })}
          />
        )}

        {view.kind === 'postseason' && (
          <div className="space-y-6">
            {ROUNDS.map((r) => (
              <div key={r.key}>
                <div className="mb-2 flex items-baseline gap-2">
                  <h2 className="font-heading text-lg font-bold">{r.label}</h2>
                  <p className="text-muted-foreground text-[11px]">{r.blurb}</p>
                </div>
                <DeskGrid
                  demo={demo}
                  leagueId={leagueId}
                  games={postseasonGames(r.key)}
                  onPick={(e, game, player) =>
                    setChooser({ x: e.clientX, y: e.clientY, kind: 'pick', game, player })
                  }
                  onResult={(e, game) =>
                    setChooser({ x: e.clientX, y: e.clientY, kind: 'result', game })
                  }
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-5">
          <WriteLog writes={writes} />
        </div>
      </main>

      {/* The chooser: no inline confirm — the tray is the confirm */}
      {chooser && (
        <AnchoredPopover x={chooser.x} y={chooser.y} onClose={() => setChooser(null)}>
          {chooser.kind === 'pick' ? (
            <PickChooser
              state={state}
              league={league}
              game={chooser.game}
              player={chooser.player}
              onQueue={(team) => {
                queuePick(chooser.player, chooser.game, team)
                setChooser(null)
              }}
            />
          ) : (
            <ResultChooser
              state={state}
              game={chooser.game}
              onQueue={(winner) => {
                queueResult(chooser.game, winner)
                setChooser(null)
              }}
            />
          )}
        </AnchoredPopover>
      )}

      {/* The tray */}
      <div className="fixed bottom-16 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 px-4">
        {pending.length > 0 && (
          <div className="bg-card rounded-2xl border p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                {pending.length} pending write{pending.length === 1 ? '' : 's'}
                <span className="text-muted-foreground ml-2 text-xs font-normal">
                  nothing is written until you commit
                </span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTrayOpen(!trayOpen)}
                  className="hover:bg-muted rounded-full border px-3 py-1.5 text-xs"
                >
                  {trayOpen ? 'Hide' : 'Review'}
                </button>
                <button
                  type="button"
                  onClick={() => setPending([])}
                  className="hover:bg-muted rounded-full border px-3 py-1.5 text-xs"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={commit}
                  className="bg-primary text-primary-foreground rounded-full px-4 py-1.5 text-xs font-semibold hover:opacity-90"
                >
                  Commit {pending.length} write{pending.length === 1 ? '' : 's'}
                </button>
              </div>
            </div>
            {trayOpen && (
              <ul className="mt-3 space-y-1.5 border-t pt-3">
                {pending.map((w) => (
                  <li key={w.id} className="flex items-start gap-2 text-xs">
                    <span
                      className={cn(
                        'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                        w.kind === 'pick' && 'bg-primary/10 text-primary',
                        w.kind === 'result' && 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
                        (w.kind === 'sync' || w.kind === 'schedule') &&
                          'bg-sky-500/15 text-sky-700 dark:text-sky-400',
                      )}
                    >
                      {w.kind}
                    </span>
                    <span className="text-muted-foreground flex-1">{w.text}</span>
                    <button
                      type="button"
                      aria-label="Remove"
                      onClick={() => setPending((p) => p.filter((x) => x.id !== w.id))}
                      className="text-muted-foreground hover:text-foreground shrink-0"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function PickChooser({
  state,
  league,
  game,
  player,
  onQueue,
}: {
  state: AdminDemo['state']
  league: (typeof LEAGUES)[number]
  game: Game
  player: string
  onQueue: (team: string) => void
}) {
  const [away, home] = participants(game, state.resolved)
  const pick = pickFor(state, league.id, player, game.id)
  const options = [away, home].filter((t): t is string => t !== null)
  return (
    <div>
      <p className="font-heading mb-1 text-base font-bold">
        {player} · {away ?? 'TBD'} @ {home ?? 'TBD'}
      </p>
      <p className="text-muted-foreground mb-3 text-xs">
        {pick ? (
          <>
            Current Pick <AbbrChip team={pick.team} /> — queue a replacement (never a removal):
          </>
        ) : (
          <>No Pick — Absent. Queue an on-behalf entry:</>
        )}
      </p>
      <div className="flex gap-2">
        {options.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            Actual Teams aren't set yet — nothing to pick against.
          </p>
        ) : (
          options.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onQueue(t)}
              className="hover:border-foreground/40 flex-1 rounded-lg border px-3 py-2 font-bold"
            >
              {t}
            </button>
          ))
        )}
      </div>
      <p className="text-muted-foreground mt-2 text-[10px]">
        Queued, not written — review it in the tray, then commit.
      </p>
    </div>
  )
}

function ResultChooser({
  state,
  game,
  onQueue,
}: {
  state: AdminDemo['state']
  game: Game
  onQueue: (winner: string | null) => void
}) {
  const [away, home] = participants(game, state.resolved)
  const existing = winnerOf(state, game.id)
  const options = [away, home].filter((t): t is string => t !== null)
  return (
    <div>
      <p className="font-heading mb-1 text-base font-bold">
        {existing === undefined ? 'No result — queue the final' : 'Queue a correction'}
        <span className="text-muted-foreground ml-2 font-mono text-xs font-normal">
          {away ?? 'TBD'} @ {home ?? 'TBD'} · {game.when}
        </span>
      </p>
      {game.note && (
        <p className="text-muted-foreground mb-2 flex items-start gap-1.5 text-[10px] leading-relaxed">
          <AlertTriangle className="mt-px size-3 shrink-0 text-amber-600" />
          {game.note}
        </p>
      )}
      <div className="flex gap-2">
        {options.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onQueue(t)}
            className="hover:border-foreground/40 flex-1 rounded-lg border px-3 py-2 font-bold"
          >
            {t}
          </button>
        ))}
        {!game.round && (
          <button
            type="button"
            onClick={() => onQueue(null)}
            className="hover:border-foreground/40 rounded-lg border px-3 py-2 text-xs"
            title="A tied Game has no winning team"
          >
            Tie
          </button>
        )}
      </div>
      <p className="text-muted-foreground mt-2 text-[10px]">
        Queued, not written — Grades re-derive for every Player in every League on commit.
      </p>
    </div>
  )
}

function DeskGrid({
  demo,
  leagueId,
  games,
  onPick,
  onResult,
}: {
  demo: AdminDemo
  leagueId: string
  games: Game[]
  onPick: (e: React.MouseEvent, game: Game, player: string) => void
  onResult: (e: React.MouseEvent, game: Game) => void
}) {
  const { state, flash } = demo
  const league = LEAGUES.find((l) => l.id === leagueId)!
  const rows = standingsFor(state, league, games)
  return (
    <div className="bg-card overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-muted/40 border-b">
            <th className="px-3 py-2 text-left font-semibold">#</th>
            <th className="px-3 py-2 text-left font-semibold">Player</th>
            {games.map((g) => {
              const [away, home] = participants(g, state.resolved)
              const winner = winnerOf(state, g.id)
              return (
                <th key={g.id} className="px-1 py-2 text-center font-medium">
                  <button
                    type="button"
                    onClick={(e) => onResult(e, g)}
                    className={cn('w-full rounded px-1 py-0.5 hover:ring-1 hover:ring-primary')}
                    title="Queue a result write"
                  >
                    <span className="text-muted-foreground block text-[10px] tabular-nums">
                      {away ?? '?'} @ {home ?? '?'}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 inline-block rounded px-1.5 text-[10px] font-bold',
                        winner === undefined
                          ? 'border border-dashed border-amber-500/60 text-amber-700 dark:text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
                      )}
                    >
                      {winner ?? '— result'}
                    </span>
                  </button>
                </th>
              )
            })}
            <th className="px-3 py-2 text-right font-semibold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.player.name}
              className={cn('border-b last:border-b-0', s.player.owner && 'bg-accent/30')}
            >
              <td className="font-heading px-3 py-2 text-base font-bold tabular-nums">{s.rank}</td>
              <td className="px-3 py-2 font-medium whitespace-nowrap">{s.player.name}</td>
              {s.outcomes.map((o) => (
                <td key={o.game.id} className="px-1 py-1.5 text-center">
                  <button
                    type="button"
                    onClick={(e) => onPick(e, o.game, s.player.name)}
                    className={cn(
                      'rounded hover:ring-1 hover:ring-primary',
                      flash?.players.includes(s.player.name) && 'animate-pulse',
                    )}
                  >
                    <AbbrChip
                      team={o.pick?.team ?? null}
                      kind={
                        o.kind === 'absent' ? 'absent' : o.kind === 'pending' ? 'pending' : o.kind
                      }
                      title={
                        o.pick
                          ? `${s.player.name} picked ${o.pick.team}${o.pick.replaced ? ` (was ${o.pick.replaced.team})` : ''}`
                          : `${s.player.name} — Absent`
                      }
                    />
                  </button>
                </td>
              ))}
              <td
                className={cn(
                  'px-3 py-2 text-right font-heading text-lg font-bold tabular-nums',
                  flash?.players.includes(s.player.name) && 'animate-pulse text-primary',
                )}
              >
                {s.rec.points}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
