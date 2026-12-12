import { History, Pencil, X } from 'lucide-react'
// PROTOTYPE (throwaway) — shared state + atoms for /prototype/admin-editor.
// One demo state hoisted by the route so flipping variants keeps your writes
// (judge the layout, not re-entry). Nothing here is production code.
import { useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

import {
  type DemoState,
  type Game,
  type League,
  type OutcomeKind,
  type Pick,
  type Player,
  type Standing,
  GAMES,
  LEAGUES,
  participants,
  initialDemoState,
  pickFor,
  standingsFor,
  winnerOf,
} from './data'

// --- Writes ------------------------------------------------------------------

export type Write = {
  id: number
  kind: 'pick' | 'result' | 'sync' | 'schedule'
  text: string
  at: number
}

export type Flash = { key: number; players: string[] } | null

function gameLabel(game: Game, resolved: DemoState['resolved']): string {
  const [away, home] = participants(game, resolved)
  const a = away ?? 'TBD'
  const h = home ?? 'TBD'
  return game.round ? `${game.slot}: ${a} @ ${h}` : `${a} @ ${h}`
}

export function useAdminDemo() {
  const [state, setState] = useState<DemoState>(initialDemoState)
  const [writes, setWrites] = useState<Write[]>([])
  const [flash, setFlash] = useState<Flash>(null)
  const nextId = useRef(1)

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 1800)
    return () => clearTimeout(t)
  }, [flash])

  const log = (kind: Write['kind'], text: string) => {
    const id = nextId.current++
    setWrites((w) => [{ id, kind, text, at: Date.now() }, ...w].slice(0, 12))
  }

  /** Set or replace any Pick, on behalf of a Player, through any Lock. */
  const replacePick = (leagueId: string, player: string, game: Game, team: string) => {
    setState((s) => {
      const picks = [...(s.picks[leagueId] ?? [])]
      const i = picks.findIndex((x) => x.player === player && x.game === game.id)
      if (i >= 0) {
        const prior = picks[i]
        picks[i] = { ...prior, team, replaced: { team: prior.team, by: 'administrator' } }
        log(
          'pick',
          `${leagueLabel(leagueId)} · Replaced ${player}'s Pick, ${gameLabel(game, s.resolved)}: ${picks[i].replaced!.team} → ${team} · writes Pick History (administrator_changed_pick)`,
        )
      } else {
        picks.push({ player, game: game.id, team })
        log(
          'pick',
          `${leagueLabel(leagueId)} · Entered ${team} on ${player}'s behalf, ${gameLabel(game, s.resolved)} · first entry — no marker, counts toward his Record`,
        )
      }
      return { ...s, picks: { ...s.picks, [leagueId]: picks } }
    })
    setFlash({ key: Date.now(), players: [player] })
  }

  /** Enter a missing Game Result, or correct a wrong one in place. */
  const setResult = (game: Game, winner: string | null) => {
    setState((s) => {
      const results = { ...s.results, [game.id]: winner }
      const resolved = { ...s.resolved }
      const correcting = winnerOf(s, game.id) !== undefined
      const prior = correcting ? (s.results[game.id] ?? 'tie') : null
      // The Divisional cascade: NFC 3v6's winner decides both NFC Divisional
      // matchups (No. 1 PHI hosts the lowest remaining seed).
      if (game.id === '2026:POST:NFC:WC:3-6' && winner) {
        if (winner === 'GB') {
          resolved['2026:POST:NFC:DIV:1'] = { away: 'GB' }
          resolved['2026:POST:NFC:DIV:2'] = { away: 'TB' }
        } else {
          resolved['2026:POST:NFC:DIV:1'] = { away: 'TB' }
          resolved['2026:POST:NFC:DIV:2'] = { away: 'SF' }
        }
        log(
          'result',
          `Entered the final, ${gameLabel(game, resolved)}: ${winner} — the Divisional matchups resolved (GB wins: GB @ PHI, TB @ DET; SF wins: TB @ PHI, SF @ DET)`,
        )
      } else if (correcting) {
        log(
          'result',
          `Corrected the result for ${gameLabel(game, resolved)}: ${winner ?? 'tie'} (was ${prior}) — Grades re-derive, silently, in every League`,
        )
      } else {
        log(
          'result',
          `Entered the final for ${gameLabel(game, resolved)}: ${winner ?? 'tie'} — Grades re-derive in every League`,
        )
      }
      const affected: string[] = []
      for (const league of LEAGUES) {
        for (const player of league.players) {
          if (pickFor({ ...s, results }, league.id, player.name, game.id))
            affected.push(player.name)
        }
      }
      setTimeout(() => setFlash({ key: Date.now(), players: affected }), 0)
      return { ...s, results, resolved }
    })
  }

  /** Sync now (ticket 9): walk the current Week's Thu-Wed window, write
   * finals idempotently, advance the Week when every game has a result. */
  const syncNow = () => {
    setState((s) => {
      const week = s.currentWeek
      const results = { ...s.results }
      let written = 0
      // Fake ESPN: the one unsynced final this Week belongs to CLE @ MIA.
      if (week === 12 && results['w12-14'] === undefined) {
        results['w12-14'] = 'CLE'
        written++
      }
      const games = GAMES.filter((x) => x.week === week)
      const complete = games.every((x) => results[x.id] !== undefined)
      const nextWeek = complete ? week + 1 : week
      if (written > 0) {
        log(
          'sync',
          `Sync now — walked Week ${week}'s Thu-Wed window, wrote ${written} final${written === 1 ? '' : 's'} idempotently (CLE @ MIA: CLE). Every game now has a result — current_week → ${nextWeek}, locks_at recomputed. Fails loudly on source outage; writes nothing on failure.`,
        )
      } else if (complete) {
        log(
          'sync',
          `Sync now — walked Week ${week}'s Thu-Wed window: nothing new on the source. Week ${week} is complete; current_week → ${nextWeek}.`,
        )
      } else {
        log(
          'sync',
          `Sync now — walked Week ${week}'s Thu-Wed window: nothing new on the source, ${games.length - games.filter((x) => results[x.id] !== undefined).length} game(s) still unplayed. The Week advance stalls and self-heals.`,
        )
      }
      const affected = complete && written > 0 ? ['Vic', 'Jesse', 'Hector', 'Kane'] : []
      setTimeout(() => setFlash({ key: Date.now(), players: affected }), 0)
      return { ...s, results, currentWeek: nextWeek }
    })
  }

  /** Load/refresh season schedule (ticket 9): whole-Season idempotent walk. */
  const loadSchedule = () => {
    log(
      'schedule',
      'Load/refresh season schedule — walked the whole Season against the source: 272 kickoffs verified, home/away true (WSH ✓), 13 postseason slots present. No changes. Idempotent; fails loudly on outage and writes nothing.',
    )
  }

  const demo: AdminDemo = { state, writes, flash, replacePick, setResult, syncNow, loadSchedule }
  return demo
}

export type AdminDemo = {
  state: DemoState
  writes: Write[]
  flash: Flash
  replacePick: (leagueId: string, player: string, game: Game, team: string) => void
  setResult: (game: Game, winner: string | null) => void
  syncNow: () => void
  loadSchedule: () => void
}

function leagueLabel(id: string): string {
  return LEAGUES.find((x) => x.id === id)?.name ?? id
}

// --- Atoms ---------------------------------------------------------------------

export function AbbrChip({
  team,
  kind,
  className,
  title,
}: {
  team: string | null
  kind?: OutcomeKind | 'neutral'
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-grid min-w-9 place-items-center rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
        kind === 'hit' && 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        kind === 'miss' && 'bg-red-500/10 text-red-700 dark:text-red-400',
        kind === 'pending' && 'border border-dashed border-border text-muted-foreground',
        kind === 'absent' && 'text-muted-foreground/60',
        (!kind || kind === 'neutral') && 'bg-muted text-foreground',
        className,
      )}
    >
      {team ?? '—'}
    </span>
  )
}

/** The quiet badge (ticket 14): marks a Current Pick whose earlier revision an
 *  Administrator replaced. Player-replaced Picks and first-entry admin Picks
 *  render with NO badge — only replacements carry a reason. */
export function AdminBadge() {
  return (
    <span
      title="Replaced by the Administrator — the full story is in Pick History"
      aria-label="Replaced by the Administrator — the full story is in Pick History"
    >
      <Pencil className="inline size-3 align-[-1px] text-amber-600 dark:text-amber-400" />
    </span>
  )
}

/** "was WSH" history hint, for admin grids only. */
export function ReplacedHint({ replaced }: { replaced: NonNullable<Pick['replaced']> }) {
  return (
    <span className="text-muted-foreground ml-1 text-[10px] whitespace-nowrap">
      was {replaced.team}
      {replaced.by === 'administrator' && (
        <>
          {' '}
          <AdminBadge />
        </>
      )}
      {replaced.by === 'player' && <span className="opacity-70">(his own edit, pre-Lock)</span>}
    </span>
  )
}

export function WriteLog({ writes }: { writes: Write[] }) {
  return (
    <div className="bg-card rounded-xl border">
      <div className="text-muted-foreground flex items-center gap-2 border-b px-4 py-2 text-xs font-semibold tracking-wider uppercase">
        <History className="size-3.5" /> Writes this session
      </div>
      {writes.length === 0 ? (
        <p className="text-muted-foreground px-4 py-3 text-xs">
          Nothing written yet. Every Pick or Result write lands here as one sentence — the whole
          admin surface touches Picks and Game Results only.
        </p>
      ) : (
        <ul className="max-h-56 space-y-2 overflow-y-auto px-4 py-3">
          {writes.map((w) => (
            <li key={w.id} className="flex items-start gap-2 text-xs">
              <span
                className={cn(
                  'mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                  w.kind === 'pick' && 'bg-primary/10 text-primary',
                  w.kind === 'result' && 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
                  w.kind === 'sync' && 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
                  w.kind === 'schedule' && 'bg-muted text-muted-foreground',
                )}
              >
                {w.kind}
              </span>
              <span className="text-muted-foreground">{w.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// --- The player-facing weekly view (shared reference artifact) ------------------
// Renders exactly what Players see (ticket 14: player-facing screens render
// identically for admins and everyone else). This is where the badge question
// lives: admin-replaced Picks get the quiet badge; first-entry admin Picks and
// player-replaced Picks render indistinguishable from ordinary Picks.

export function PlayerView({
  state,
  league,
  week,
  onClose,
}: {
  state: DemoState
  league: League
  week: number
  onClose: () => void
}) {
  const games = GAMES.filter((x) => x.week === week)
  const rows = standingsFor(state, league, games)
  return (
    <div className="bg-background/95 fixed inset-0 z-40 overflow-y-auto backdrop-blur">
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
              Preview — what Players see
            </p>
            <h2 className="font-heading text-2xl font-bold">
              {league.name} · Week {week}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="hover:bg-muted flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm"
          >
            <X className="size-3.5" /> Close
          </button>
        </div>

        <div className="space-y-3">
          {rows.map((s) => (
            <PlayerRow key={s.player.name} standing={s} state={state} />
          ))}
        </div>

        <p className="text-muted-foreground mt-5 px-2 text-center text-[11px] leading-relaxed">
          No admin chrome ever appears here. Vic's PHI Pick carries the quiet <AdminBadge /> badge
          because an Administrator replaced it (was WSH) — the full story stays in Pick History.
          Jesse's CAR Pick was his own pre-Lock edit: no badge. First-entry admin Picks (Ale's
          straggler entries) stay invisible by design.
        </p>
      </div>
    </div>
  )
}

function PlayerRow({ standing, state }: { standing: Standing; state: DemoState }) {
  const [open, setOpen] = useState(false)
  const { player, rec } = standing
  const attempted = rec.hit + rec.miss
  const acc = attempted === 0 ? 0 : Math.round((rec.hit / attempted) * 100)
  return (
    <div
      className={cn('overflow-hidden rounded-xl border bg-card', player.owner && 'bg-accent/40')}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-4 p-4 text-left"
      >
        <span className="font-heading w-9 text-center text-2xl font-bold tabular-nums">
          {standing.rank}
        </span>
        <span className="bg-muted grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold">
          {player.name.slice(0, 2).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {player.name}
            {player.owner && <span className="text-muted-foreground ml-1.5 text-xs">Owner</span>}
          </span>
          <span className="text-muted-foreground mt-0.5 block text-xs tabular-nums">
            {rec.hit}-{rec.miss}-{rec.absent}
            {rec.pending > 0 && (
              <span className="text-muted-foreground/70"> · {rec.pending} pending</span>
            )}{' '}
            · {acc}% accuracy
          </span>
          <span className="mt-1.5 flex gap-px">
            {standing.outcomes.map((o) => (
              <span
                key={o.game.id}
                title={`${o.game.away ?? 'TBD'} @ ${o.game.home ?? 'TBD'}: ${o.kind}`}
                className={cn(
                  'h-1.5 w-3.5 rounded-sm',
                  o.kind === 'hit' && 'bg-emerald-500',
                  o.kind === 'miss' && 'bg-red-500',
                  o.kind === 'absent' && 'bg-muted-foreground/25',
                  o.kind === 'pending' &&
                    'border border-dashed border-muted-foreground/50 bg-transparent',
                )}
              />
            ))}
          </span>
        </span>
        <span className="text-right">
          <span className="font-heading block text-3xl font-bold tabular-nums">{rec.points}</span>
          <span className="text-muted-foreground block text-[10px] tracking-wider uppercase">
            points
          </span>
        </span>
      </button>
      {open && (
        <div className="bg-muted/30 grid gap-1 border-t px-4 py-3 sm:grid-cols-2">
          {standing.outcomes.map((o) => (
            <PlayerGameLine
              key={o.game.id}
              game={o.game}
              pick={o.pick}
              kind={o.kind}
              state={state}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function PlayerGameLine({
  game,
  pick,
  kind,
  state,
}: {
  game: Game
  pick: Pick | undefined
  kind: OutcomeKind
  state: DemoState
}) {
  const winner = winnerOf(state, game.id)
  const wonAbbr = winner === null ? 'tie' : (winner ?? 'pending')
  return (
    <p className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground w-[4.5rem] shrink-0 tabular-nums">
        {game.away ?? 'TBD'} @ {game.home ?? 'TBD'}
      </span>
      <AbbrChip team={pick?.team ?? null} kind={kind === 'pending' ? 'pending' : kind} />
      {pick?.replaced?.by === 'administrator' && (
        <span className="whitespace-nowrap">
          <AdminBadge />
          <span className="text-muted-foreground ml-1 text-[10px]">was {pick.replaced.team}</span>
        </span>
      )}
      <span
        className={cn(
          'w-4 text-center font-bold',
          kind === 'hit' && 'text-emerald-600 dark:text-emerald-400',
          kind === 'miss' && 'text-red-600 dark:text-red-400',
          (kind === 'absent' || kind === 'pending') && 'text-muted-foreground',
        )}
      >
        {kind === 'hit' ? '✓' : kind === 'miss' ? '✗' : '·'}
      </span>
      <span className="text-muted-foreground">
        {winner === undefined ? 'no result yet' : `won ${wonAbbr}`}
      </span>
    </p>
  )
}

// --- Shared copy strings ---------------------------------------------------------

export function pickActionCopy(
  state: DemoState,
  player: Player,
  game: Game,
  pick: Pick | undefined,
  target: string,
): { title: string; body: string; cta: string } {
  const [away, home] = participants(game, state.resolved)
  const vs = `${away ?? 'TBD'} @ ${home ?? 'TBD'}`
  if (!pick) {
    return {
      title: `Enter ${target} on ${player.name}'s behalf`,
      body: `${player.name} left ${vs} blank — an Absent Pick. Entering ${target} makes it his Current Pick: it counts toward his Record, and a first-entry admin Pick carries no marker (it looks like any Pick he made himself).`,
      cta: `Enter ${target}`,
    }
  }
  if (pick.team === target)
    return { title: 'No change', body: "That's already the Current Pick.", cta: '' }
  const who =
    pick.replaced?.by === 'administrator'
      ? 'an Administrator'
      : pick.replaced
        ? player.name
        : player.name
  return {
    title: `Replace ${player.name}'s Pick with ${target}?`,
    body: `${player.name} picked ${pick.team} for ${vs}${pick.replaced ? ` (current revision already replaced ${who === 'an Administrator' ? 'an earlier' : 'his earlier'} Pick, was ${pick.replaced.team})` : ''}. Replacing it writes Pick History — the old revision is invalidated as administrator_changed_pick and the new Pick is Current. Grades re-derive on read (ADR 0002). Picks are never removed.`,
    cta: `Replace ${pick.team} → ${target}`,
  }
}

export function resultActionCopy(
  state: DemoState,
  game: Game,
  target: string | null,
): { title: string; body: string; cta: string } {
  const existing = winnerOf(state, game.id)
  const [away, home] = participants(game, state.resolved)
  const vs = `${away ?? 'TBD'} @ ${home ?? 'TBD'}`
  if (existing === undefined) {
    const cascade = game.id === '2026:POST:NFC:WC:3-6'
    return {
      title: `Enter the final: ${target ?? 'tie'}`,
      body: `No result for ${vs} yet. ${cascade ? 'This is the Wild Card Game both NFC Divisional matchups wait on — entering it resolves their TBD sides. ' : ''}The final lands on the game_result row; Grades re-derive in every League (results are league-independent). ${game.note ?? ''}`,
      cta: `Enter final · ${target ?? 'tie'}`,
    }
  }
  return {
    title: `Correct the result: ${target ?? 'tie'}?`,
    body: `${vs} is currently recorded as ${existing === null ? 'a tie' : existing}. Correcting lands in place on the same row — no result history, no corrected_at, silent. Points and standings move in every League the moment this is read back.`,
    cta: `Correct ${existing} → ${target ?? 'tie'}`,
  }
}

export const OpsCopy = {
  syncTitle: 'Sync now',
  syncBody:
    "Walks the current Week's Thu–Wed window on ESPN and writes finals idempotently. The Week advances only when every Game has a result — stragglers stall and self-heal. Fails loudly on source outage and writes nothing.",
  scheduleTitle: 'Load / refresh season schedule',
  scheduleBody:
    'Walks the whole Season once: kickoff times filled, home/away trued up against the seed, the thirteen postseason slots created with Teams null. Idempotent. Fails loudly on source outage and writes nothing.',
}
