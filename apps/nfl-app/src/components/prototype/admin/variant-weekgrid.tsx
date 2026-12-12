import { AlertTriangle, ArrowLeft, Eye } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant B "Player rows" for the Administrator
// surface: the #7 weekly-review layout (players as ranked rows, games as
// columns) turned into its writable form. The Game Results strip is its own
// band above the grid — results are league-independent, so they get their own
// lane. Entry is the decided flow: League picker → per-Week editor. Inline
// one-click confirm, same as A. Desktop only.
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
import { AnchoredPopover, PickFlow, ResultFlow } from './flows'
import { AbbrChip, OpsCopy, WriteLog, type AdminDemo } from './shared'

export function VariantWeekGrid({
  demo,
  onOpenPlayerView,
}: {
  demo: AdminDemo
  onOpenPlayerView: (week: number) => void
}) {
  const { state, writes, replacePick, setResult, syncNow, loadSchedule } = demo
  const [leagueId, setLeagueId] = useState<string | null>(null)
  const [view, setView] = useState<WeekView>({ kind: 'week', n: 11 })
  const [popover, setPopover] = useState<
    | null
    | { x: number; y: number; kind: 'pick'; game: Game; player: string }
    | { x: number; y: number; kind: 'result'; game: Game }
    | { x: number; y: number; kind: 'ops'; op: 'sync' | 'schedule' }
  >(null)

  // -- Entry: the League picker (all Leagues, ticket 14) --
  if (!leagueId) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-32">
        <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          Administrator · every League, every Week
        </p>
        <h1 className="font-heading mb-1 text-3xl font-bold">Pick a League to edit</h1>
        <p className="text-muted-foreground mb-6 text-sm">
          Picks are per-League; Game Results are not — a corrected result re-grades every League at
          once.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {LEAGUES.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLeagueId(l.id)}
              className="bg-card hover:border-foreground/40 rounded-xl border p-4 text-left"
            >
              <p className="font-heading text-lg font-bold">{l.name}</p>
              <p className="text-muted-foreground mt-0.5 text-xs">{l.blurb}</p>
              <p className="text-primary mt-3 text-[11px] font-medium">Open editor →</p>
            </button>
          ))}
        </div>
        <div className="mt-6">
          <WriteLog writes={writes} />
        </div>
      </div>
    )
  }

  const league = LEAGUES.find((l) => l.id === leagueId)!

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-32">
      {/* Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLeagueId(null)}
            className="bg-card hover:border-foreground/40 flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
          >
            <ArrowLeft className="size-3" /> Leagues
          </button>
          <h1 className="font-heading text-2xl font-bold">
            {league.name}
            <span className="text-muted-foreground ml-2 text-sm font-normal">per-Week editor</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <p className="text-muted-foreground text-[11px] tracking-wider uppercase">Operations</p>
          <button
            type="button"
            onClick={(e) =>
              setPopover({ x: e.clientX - 220, y: e.clientY, kind: 'ops', op: 'sync' })
            }
            className="text-primary text-xs font-medium underline underline-offset-2"
          >
            Sync now
          </button>
          <button
            type="button"
            onClick={(e) =>
              setPopover({ x: e.clientX - 220, y: e.clientY, kind: 'ops', op: 'schedule' })
            }
            className="text-primary text-xs font-medium underline underline-offset-2"
          >
            Load / refresh schedule
          </button>
          <button
            type="button"
            onClick={() => onOpenPlayerView(view.kind === 'week' ? view.n : 11)}
            className="bg-primary text-primary-foreground flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            <Eye className="size-3.5" /> Player view
          </button>
        </div>
      </div>

      {/* Week tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {AVAILABLE_WEEKS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setView({ kind: 'week', n })}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm',
              view.kind === 'week' && view.n === n
                ? 'bg-primary text-primary-foreground'
                : 'bg-card hover:border-foreground/40',
            )}
          >
            Week {n}
            {n === state.currentWeek && (
              <span className="ml-1.5 text-[10px] opacity-70">current</span>
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setView({ kind: 'postseason' })}
          className={cn(
            'rounded-full border px-3.5 py-1.5 text-sm',
            view.kind === 'postseason'
              ? 'bg-primary text-primary-foreground'
              : 'bg-card hover:border-foreground/40',
          )}
        >
          Postseason
        </button>
      </div>

      <div className="bg-card mb-4 flex items-start gap-2 rounded-xl border px-4 py-2.5 text-sm">
        <AlertTriangle className="text-muted-foreground mt-0.5 size-4 shrink-0" />
        <p className="text-muted-foreground">
          <span className="text-foreground font-medium">{weekLabel(view)} — </span>
          {weekStatusText(state, view)}
        </p>
      </div>

      {view.kind === 'week' && (
        <WeekEditor demo={demo} leagueId={leagueId} week={view.n} setPopover={setPopover} />
      )}

      {view.kind === 'postseason' && (
        <div className="space-y-6">
          {ROUNDS.map((r) => (
            <div key={r.key}>
              <div className="mb-2 flex items-baseline gap-2">
                <h2 className="font-heading text-lg font-bold">{r.label}</h2>
                <p className="text-muted-foreground text-[11px]">{r.blurb}</p>
              </div>
              <RoundEditor demo={demo} leagueId={leagueId} round={r.key} setPopover={setPopover} />
            </div>
          ))}
        </div>
      )}

      <div className="mt-5">
        <WriteLog writes={writes} />
      </div>

      {popover && (
        <AnchoredPopover x={popover.x} y={popover.y} onClose={() => setPopover(null)}>
          {popover.kind === 'pick' && (
            <PickFlow
              state={state}
              player={league.players.find((p) => p.name === popover.player)!}
              game={popover.game}
              pick={pickFor(state, league.id, popover.player, popover.game.id)}
              onApply={(team) => {
                replacePick(league.id, popover.player, popover.game, team)
                setPopover(null)
              }}
              onClose={() => setPopover(null)}
            />
          )}
          {popover.kind === 'result' && (
            <ResultFlow
              state={state}
              game={popover.game}
              onApply={(winner) => {
                setResult(popover.game, winner)
                setPopover(null)
              }}
              onClose={() => setPopover(null)}
            />
          )}
          {popover.kind === 'ops' && (
            <div>
              <p className="font-heading mb-2 text-base font-bold">
                {popover.op === 'sync' ? OpsCopy.syncTitle : OpsCopy.scheduleTitle}
              </p>
              <p className="text-muted-foreground mb-3 text-xs leading-relaxed">
                {popover.op === 'sync' ? OpsCopy.syncBody : OpsCopy.scheduleBody}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPopover(null)}
                  className="hover:bg-muted rounded-full border px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (popover.op === 'sync') syncNow()
                    else loadSchedule()
                    setPopover(null)
                  }}
                  className="bg-primary text-primary-foreground rounded-full px-3.5 py-1.5 text-xs font-semibold hover:opacity-90"
                >
                  {popover.op === 'sync' ? 'Run sync' : 'Run schedule load'}
                </button>
              </div>
            </div>
          )}
        </AnchoredPopover>
      )}
    </div>
  )
}

// --- The results strip + player grid ---------------------------------------------

type Popover =
  | null
  | { x: number; y: number; kind: 'pick'; game: Game; player: string }
  | { x: number; y: number; kind: 'result'; game: Game }
  | { x: number; y: number; kind: 'ops'; op: 'sync' | 'schedule' }

function ResultsStrip({
  state,
  games,
  onResult,
}: {
  state: AdminDemo['state']
  games: Game[]
  onResult: (e: React.MouseEvent, game: Game) => void
}) {
  return (
    <div className="bg-card mb-4 rounded-xl border">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <p className="text-xs font-semibold tracking-wider uppercase">Game Results</p>
        <p className="text-muted-foreground text-[10px]">
          league-independent — one correction re-grades every League · enter a missing final, or
          correct a wrong one
        </p>
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 py-2.5">
        {games.map((game) => {
          const winner = winnerOf(state, game.id)
          const [away, home] = participants(game, state.resolved)
          return (
            <button
              key={game.id}
              type="button"
              onClick={(e) => onResult(e, game)}
              title={game.note ?? 'Enter or correct this result'}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] hover:border-foreground/40',
                winner === undefined
                  ? 'border-dashed border-amber-500/60 bg-amber-500/5'
                  : 'bg-muted/40',
              )}
            >
              <span className="text-muted-foreground tabular-nums">
                {away ?? 'TBD'} @ {home ?? 'TBD'}
              </span>
              {winner === undefined ? (
                <span className="flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="size-3" /> no result
                </span>
              ) : (
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {winner ?? 'TIE'}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PlayerGrid({
  demo,
  leagueId,
  games,
  setPopover,
}: {
  demo: AdminDemo
  leagueId: string
  games: Game[]
  setPopover: (p: Popover) => void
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
              return (
                <th
                  key={g.id}
                  className="text-muted-foreground px-1 py-2 text-center font-medium"
                  title={`${away ?? 'TBD'} @ ${home ?? 'TBD'} · ${g.when}`}
                >
                  <span className="block text-[10px] tabular-nums">{away ?? '?'}</span>
                  <span className="block text-[9px] tabular-nums">{home ?? '?'}</span>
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
              <td className="px-3 py-2 whitespace-nowrap">
                <span className="font-medium">{s.player.name}</span>
                {s.player.owner && (
                  <span className="text-muted-foreground ml-1 text-[9px]">OWN</span>
                )}
              </td>
              {s.outcomes.map((o) => (
                <td key={o.game.id} className="px-1 py-1.5 text-center">
                  <button
                    type="button"
                    onClick={(e) =>
                      setPopover({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'pick',
                        game: o.game,
                        player: s.player.name,
                      })
                    }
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
                          ? `${s.player.name} picked ${o.pick.team}`
                          : `${s.player.name} — Absent`
                      }
                    />
                    {o.pick?.replaced && (
                      <span className="text-muted-foreground block text-center text-[9px] leading-tight whitespace-nowrap">
                        was {o.pick.replaced.team}
                        {o.pick.replaced.by === 'administrator' && (
                          <span className="text-amber-600"> ✎</span>
                        )}
                      </span>
                    )}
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

function WeekEditor({
  demo,
  leagueId,
  week,
  setPopover,
}: {
  demo: AdminDemo
  leagueId: string
  week: number
  setPopover: (p: Popover) => void
}) {
  const games = gamesForWeek(demo.state, week)
  return (
    <div>
      <ResultsStrip
        state={demo.state}
        games={games}
        onResult={(e, game) => setPopover({ x: e.clientX, y: e.clientY, kind: 'result', game })}
      />
      <PlayerGrid demo={demo} leagueId={leagueId} games={games} setPopover={setPopover} />
    </div>
  )
}

function RoundEditor({
  demo,
  leagueId,
  round,
  setPopover,
}: {
  demo: AdminDemo
  leagueId: string
  round: import('./data').Round
  setPopover: (p: Popover) => void
}) {
  const games = postseasonGames(round)
  return (
    <div>
      <ResultsStrip
        state={demo.state}
        games={games}
        onResult={(e, game) => setPopover({ x: e.clientX, y: e.clientY, kind: 'result', game })}
      />
      <PlayerGrid demo={demo} leagueId={leagueId} games={games} setPopover={setPopover} />
    </div>
  )
}
