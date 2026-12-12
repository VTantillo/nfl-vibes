import { AlertTriangle, Download, Eye, RefreshCw } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant A "Scorecard" for the Administrator surface:
// the Week as one dense sheet, Games as rows and Players as columns, one
// inline confirm per write. The Game Result control leads each row, so
// results and picks are entered from the same place. League = header
// dropdown; ops (ticket 9) = header buttons; desktop only.
import { useState } from 'react'

import { cn } from '@/lib/utils'

import {
  type Game,
  type Player,
  type WeekView,
  AVAILABLE_WEEKS,
  LEAGUES,
  ROUNDS,
  gamesForWeek,
  outcomeFor,
  participants,
  pickFor,
  recordFor,
  weekLabel,
  weekStatusText,
  winnerOf,
  postseasonGames,
} from './data'
import { AnchoredPopover, PickFlow, ResultFlow } from './flows'
import { AbbrChip, OpsCopy, ReplacedHint, WriteLog, type AdminDemo } from './shared'

export function VariantScorecard({
  demo,
  onOpenPlayerView,
}: {
  demo: AdminDemo
  onOpenPlayerView: (week: number) => void
}) {
  const { state, writes, flash, replacePick, setResult, syncNow, loadSchedule } = demo
  const [leagueId, setLeagueId] = useState('basement')
  const [view, setView] = useState<WeekView>({ kind: 'week', n: 11 })
  const [popover, setPopover] = useState<
    | null
    | { x: number; y: number; kind: 'pick'; game: Game; player: Player }
    | { x: number; y: number; kind: 'result'; game: Game }
    | { x: number; y: number; kind: 'ops'; op: 'sync' | 'schedule' }
  >(null)

  const league = LEAGUES.find((l) => l.id === leagueId)!
  const games = view.kind === 'week' ? gamesForWeek(state, view.n) : null

  return (
    <div className="mx-auto max-w-6xl px-4 pb-32">
      {/* Admin header */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <h1 className="font-heading text-2xl font-bold">Administrator · previous-Weeks editor</h1>
          <select
            value={leagueId}
            onChange={(e) => setLeagueId(e.target.value)}
            className="bg-card rounded-full border px-3 py-1.5 text-sm"
            title="Administrators cross every League (ticket 14)"
          >
            {LEAGUES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) =>
              setPopover({ x: e.clientX - 240, y: e.clientY, kind: 'ops', op: 'sync' })
            }
            className="bg-card hover:border-foreground/40 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
          >
            <RefreshCw className="size-3.5" /> Sync now
          </button>
          <button
            type="button"
            onClick={(e) =>
              setPopover({ x: e.clientX - 240, y: e.clientY, kind: 'ops', op: 'schedule' })
            }
            className="bg-card hover:border-foreground/40 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium"
          >
            <Download className="size-3.5" /> Load / refresh schedule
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
              n === state.currentWeek && view.kind !== 'week' && 'border-primary/60',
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
          <span className="text-foreground font-medium">
            {weekLabel(view)} · {league.name} —{' '}
          </span>
          {weekStatusText(state, view)}
        </p>
      </div>

      {/* The scorecard */}
      {view.kind === 'week' && games && (
        <div className="bg-card overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-muted/40 border-b">
                <th className="px-3 py-2 text-left font-semibold">
                  Game{' '}
                  <span className="text-muted-foreground font-normal">· result leads the row</span>
                </th>
                {league.players.map((p) => (
                  <th key={p.name} className="px-1.5 py-2 text-center font-semibold">
                    {p.name}
                    {p.owner && (
                      <span className="text-muted-foreground ml-1 text-[9px] font-normal">OWN</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {games.map((game) => (
                <GameRow
                  key={game.id}
                  game={game}
                  state={state}
                  league={league}
                  flash={flash}
                  onResult={(e) => setPopover({ x: e.clientX, y: e.clientY, kind: 'result', game })}
                  onPick={(e, player) =>
                    setPopover({ x: e.clientX, y: e.clientY, kind: 'pick', game, player })
                  }
                />
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-muted/40 border-t">
                <td className="px-3 py-2 font-semibold">Week points (re-derived)</td>
                {league.players.map((p) => (
                  <td key={p.name} className="px-1.5 py-2 text-center">
                    <span
                      className={cn(
                        'font-heading text-base font-bold tabular-nums',
                        flash?.players.includes(p.name) && 'animate-pulse text-primary',
                      )}
                    >
                      {recordFor(state, league.id, p.name, games).points}
                    </span>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {view.kind === 'postseason' && (
        <div className="space-y-5">
          {ROUNDS.map((r) => (
            <div key={r.key} className="bg-card overflow-x-auto rounded-xl border">
              <div className="bg-muted/40 flex items-center justify-between border-b px-3 py-2">
                <p className="text-xs font-semibold tracking-wider uppercase">{r.label}</p>
                <p className="text-muted-foreground text-[10px]">{r.blurb}</p>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="px-3 py-1.5 text-left font-semibold">Slot · result</th>
                    {league.players.map((p) => (
                      <th key={p.name} className="px-1.5 py-1.5 text-center font-semibold">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {postseasonGames(r.key).map((game) => (
                    <GameRow
                      key={game.id}
                      game={game}
                      state={state}
                      league={league}
                      flash={flash}
                      onResult={(e) =>
                        setPopover({ x: e.clientX, y: e.clientY, kind: 'result', game })
                      }
                      onPick={(e, player) =>
                        setPopover({ x: e.clientX, y: e.clientY, kind: 'pick', game, player })
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5">
        <WriteLog writes={writes} />
      </div>

      {/* The one anchored popover for every write kind */}
      {popover && (
        <AnchoredPopover x={popover.x} y={popover.y} onClose={() => setPopover(null)}>
          {popover.kind === 'pick' && (
            <PickFlow
              state={state}
              player={popover.player}
              game={popover.game}
              pick={pickFor(state, league.id, popover.player.name, popover.game.id)}
              onApply={(team) => {
                replacePick(league.id, popover.player.name, popover.game, team)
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

function GameRow({
  game,
  state,
  league,
  flash,
  onResult,
  onPick,
}: {
  game: Game
  state: AdminDemo['state']
  league: (typeof LEAGUES)[number]
  flash: AdminDemo['flash']
  onResult: (e: React.MouseEvent) => void
  onPick: (e: React.MouseEvent, player: Player) => void
}) {
  const [away, home] = participants(game, state.resolved)
  const winner = winnerOf(state, game.id)
  const missing = winner === undefined
  return (
    <tr className="hover:bg-muted/20 border-b last:border-b-0">
      <td className="px-3 py-2 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-[10px] tabular-nums">{game.when}</span>
          <span className="font-medium">
            {game.round && (
              <span className="bg-muted text-muted-foreground mr-1.5 rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase">
                {game.slot}
              </span>
            )}
            {away ?? <span className="text-muted-foreground/60">TBD</span>} @{' '}
            {home ?? <span className="text-muted-foreground/60">TBD</span>}
          </span>
          <button
            type="button"
            onClick={onResult}
            title={
              game.note ??
              (missing ? 'No result — enter the final' : 'Correct this result in place')
            }
            className={cn(
              'rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums hover:ring-1 hover:ring-primary',
              winner
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : 'border border-dashed border-amber-500/60 text-amber-700 dark:text-amber-400',
            )}
          >
            {winner ?? '— result'}
          </button>
          {game.note && <AlertTriangle className="size-3 shrink-0 text-amber-600" />}
        </div>
      </td>
      {league.players.map((p) => {
        const pick = pickFor(state, league.id, p.name, game.id)
        const kind = outcomeFor(state, game, pick)
        return (
          <td key={p.name} className="px-1.5 py-1.5 text-center">
            <button
              type="button"
              onClick={(e) => onPick(e, p)}
              className={cn(
                'group relative rounded px-1 py-0.5 hover:ring-1 hover:ring-primary',
                flash?.players.includes(p.name) && 'animate-pulse',
              )}
            >
              <AbbrChip
                team={pick?.team ?? null}
                kind={kind === 'absent' ? 'absent' : kind === 'pending' ? 'pending' : kind}
              />
              {pick?.replaced && <ReplacedHint replaced={pick.replaced} />}
            </button>
          </td>
        )
      })}
    </tr>
  )
}
