// PROTOTYPE (throwaway) — Variant A "Slip": dense keyboard-first rows plus a
// sticky summary rail (the "slip"). No per-game skip control: silence is an
// Absent Pick — it earns no points and is excluded from the Record, not a loss.
// Leaderboard: a dense table with a per-game dot strip that expands to compare
// each Player's Picks against the actual winners.
import { useRef, useState } from 'react'

import { Kbd } from '@/components/ui/kbd'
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
  type Outcome,
  type Side,
  type Standing,
  type TeamRef,
} from './data'
import { useLockCountdown } from './hooks'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
  onClear: (gameId: string) => void
}

export function VariantSlip({ picks, onPick, onClear }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  return (
    <div>
      <SlipHeader screen={screen} onScreen={setScreen} />
      {screen === 'picks' ? (
        <SlipPicks picks={picks} onPick={onPick} onClear={onClear} />
      ) : (
        <SlipBoard />
      )}
    </div>
  )
}

function SlipHeader({
  screen,
  onScreen,
}: {
  screen: 'picks' | 'board'
  onScreen: (s: 'picks' | 'board') => void
}) {
  const { label } = useLockCountdown()
  return (
    <header className="mb-6">
      <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
        {LEAGUE_NAME} · {CURRENT_WEEK}
      </p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold">
          {screen === 'picks' ? 'Make your Picks' : 'League leaderboard'}
        </h1>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground rounded-full border px-3 py-1 text-xs tabular-nums">
            Locks {LOCK_LABEL} · in <span className="text-foreground font-semibold">{label}</span>
          </span>
          <div className="flex rounded-md border p-0.5 text-sm">
            {(['picks', 'board'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onScreen(s)}
                className={cn(
                  'rounded px-3 py-1',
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
      </div>
    </header>
  )
}

function SlipPicks({ picks, onPick, onClear }: Props) {
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [simLocked, setSimLocked] = useState(false)
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])
  const { label } = useLockCountdown()

  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const blanks = WEEK_12_GAMES.filter((g) => !picks[g.id])

  const onRowKey = (e: React.KeyboardEvent, i: number, game: Game) => {
    if (simLocked) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      rowRefs.current[Math.min(i + 1, WEEK_12_GAMES.length - 1)]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      rowRefs.current[Math.max(i - 1, 0)]?.focus()
    } else if (e.key === '1') {
      onPick(game.id, 'away')
      setSavedAt(null)
    } else if (e.key === '2') {
      onPick(game.id, 'home')
      setSavedAt(null)
    } else if (e.key === '0' || e.key === 'Backspace') {
      e.preventDefault()
      onClear(game.id)
      setSavedAt(null)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="space-y-1.5" aria-label={`${CURRENT_WEEK} games`}>
        {WEEK_12_GAMES.map((game, i) => (
          <div
            key={game.id}
            ref={(el) => {
              rowRefs.current[i] = el
            }}
            tabIndex={0}
            onKeyDown={(e) => onRowKey(e, i, game)}
            className={cn(
              'flex items-stretch gap-1 rounded-lg border bg-card p-1',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              simLocked && 'opacity-60',
            )}
          >
            <TeamButton
              team={game.away}
              selected={picks[game.id] === 'away'}
              disabled={simLocked}
              keyHint="1"
              onChoose={() => {
                onPick(game.id, 'away')
                setSavedAt(null)
              }}
            />
            <div className="text-muted-foreground flex w-14 shrink-0 flex-col items-center justify-center text-[10px] leading-tight uppercase">
              <span>{game.when}</span>
              <span className="font-bold">@</span>
            </div>
            <TeamButton
              team={game.home}
              selected={picks[game.id] === 'home'}
              disabled={simLocked}
              keyHint="2"
              onChoose={() => {
                onPick(game.id, 'home')
                setSavedAt(null)
              }}
            />
          </div>
        ))}
      </section>

      <aside className="h-fit lg:sticky lg:top-4">
        <div className="bg-card rounded-lg border p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-semibold">Your slip</h2>
            <span className="text-muted-foreground text-sm tabular-nums">
              <span className="text-foreground font-semibold">{picked}</span> /{' '}
              {WEEK_12_GAMES.length}
            </span>
          </div>

          {simLocked ? (
            <div className="mt-4 space-y-2">
              <p className="text-muted-foreground text-sm">
                {CURRENT_WEEK} is Locked. Picks are read-only; grading starts as Game Results
                arrive.
              </p>
              <button
                type="button"
                onClick={() => setSimLocked(false)}
                className="hover:bg-accent rounded-md border px-3 py-1.5 text-xs"
              >
                ← back to pre-Lock
              </button>
            </div>
          ) : (
            <>
              <div className="bg-muted mt-3 h-1.5 overflow-hidden rounded-full">
                <div
                  className="bg-primary h-full transition-all"
                  style={{ width: `${(picked / WEEK_12_GAMES.length) * 100}%` }}
                />
              </div>
              <p className="text-muted-foreground mt-3 text-xs">
                Locks in <span className="text-foreground font-semibold">{label}</span> —{' '}
                {LOCK_LABEL}.
              </p>
              {blanks.length > 0 && (
                <div className="mt-3">
                  <p className="text-muted-foreground text-xs">
                    {blanks.length} blank — Absent Picks are{' '}
                    <span className="text-foreground">excluded from your Record</span>, not losses:
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {blanks.map((g, i) => (
                      <li key={g.id}>
                        <button
                          type="button"
                          onClick={() => rowRefs.current[WEEK_12_GAMES.indexOf(g)]?.focus()}
                          className="text-muted-foreground hover:border-ring hover:text-foreground w-full rounded border border-dashed px-2 py-1 text-left text-xs tabular-nums"
                        >
                          {g.away.abbr} @ {g.home.abbr}
                          <span className="float-right opacity-60">row {i + 1}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSavedAt(Date.now())}
                className="bg-primary text-primary-foreground mt-4 w-full rounded-md py-2.5 text-sm font-semibold hover:opacity-90"
              >
                {savedAt ? `Save changes (${picked})` : `Save all ${picked} picks`}
              </button>
              {savedAt && (
                <p className="text-muted-foreground mt-2 text-xs">
                  Saved {new Date(savedAt).toLocaleTimeString()} — you can keep editing until the
                  Lock.
                </p>
              )}
              <button
                type="button"
                onClick={() => setSimLocked(true)}
                className="text-muted-foreground hover:bg-accent mt-3 w-full rounded-md border border-dashed px-2 py-1 text-[11px]"
              >
                preview the post-Lock read-only view
              </button>
            </>
          )}
        </div>
        <p className="text-muted-foreground mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> move · <Kbd>1</Kbd> away · <Kbd>2</Kbd> home · <Kbd>0</Kbd> clear
        </p>
      </aside>
    </div>
  )
}

function TeamButton({
  team,
  selected,
  disabled,
  keyHint,
  onChoose,
}: {
  team: TeamRef
  selected: boolean
  disabled?: boolean
  keyHint: string
  onChoose: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        'flex flex-1 items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left transition-colors',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        selected ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
        disabled && 'cursor-not-allowed',
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="w-9 shrink-0 text-xs font-bold">{team.abbr}</span>
        <span className="truncate text-sm font-medium">
          {team.city} {team.name}
        </span>
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center gap-2',
          selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
        )}
      >
        <span className="text-[10px] tabular-nums">{team.record}</span>
        <Kbd className={cn(selected && 'bg-primary-foreground/15 text-primary-foreground')}>
          {keyHint}
        </Kbd>
      </span>
    </button>
  )
}

function SlipBoard() {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
  const [open, setOpen] = useState<string | null>(null)
  const rows = rankedStandings(scope)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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
        <p className="text-muted-foreground text-xs">
          Weekly = {GRADED_WEEK}, the latest graded Week. Ranked by points; ties share a rank.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <div className="bg-muted/50 text-muted-foreground grid grid-cols-[2.5rem_1fr_4.5rem_6.5rem_4rem_112px] items-center gap-2 border-b px-3 py-2 text-[10px] font-semibold tracking-wider uppercase">
          <span>#</span>
          <span>Player</span>
          <span className="text-right">Pts</span>
          <span className="text-right">W-L-A</span>
          <span className="text-right">Acc</span>
          <span className="text-center">{GRADED_WEEK} games</span>
        </div>
        {rows.map((s) => {
          const t = scope === 'weekly' ? s.weekly : s.season
          return (
            <div
              key={s.player.name}
              className={cn('border-b last:border-b-0', s.player.isYou && 'bg-accent/60')}
            >
              <button
                type="button"
                onClick={() => setOpen(open === s.player.name ? null : s.player.name)}
                className="hover:bg-accent/40 grid w-full grid-cols-[2.5rem_1fr_4.5rem_6.5rem_4rem_112px] items-center gap-2 px-3 py-2.5 text-left"
              >
                <span className="font-heading text-lg tabular-nums">{s.rank}</span>
                <span className="flex items-center gap-2 truncate font-medium">
                  {s.player.name}
                  {s.player.isYou && (
                    <span className="bg-primary text-primary-foreground rounded px-1.5 py-px text-[9px] font-bold uppercase">
                      you
                    </span>
                  )}
                </span>
                <span className="text-right font-semibold tabular-nums">{t.points}</span>
                <span className="text-muted-foreground text-right text-xs tabular-nums">
                  {t.correct}-{t.wrong}-{t.absent}
                </span>
                <span className="text-muted-foreground text-right text-xs tabular-nums">
                  {Math.round(accuracy(t) * 100)}%
                </span>
                <span className="flex justify-center gap-px">
                  {s.outcomes.map((o) => (
                    <Dot key={o.game.id} kind={outcomeKind(o.pick, o.game.winner)} />
                  ))}
                </span>
              </button>
              {open === s.player.name && <StandingDetail standing={s} />}
            </div>
          )
        })}
      </div>
      <p className="text-muted-foreground mt-2 text-[11px]">
        Accuracy counts attempted Games only — Absent Picks are excluded, which is why your 3-Week
        history still reads fairly. Click a row to compare Picks against actual winners.
      </p>
    </div>
  )
}

function Dot({ kind }: { kind: 'hit' | 'miss' | 'absent' }) {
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

function StandingDetail({ standing }: { standing: Standing }) {
  return (
    <div className="bg-muted/30 grid gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-2">
      {standing.outcomes.map((o: Outcome) => (
        <p key={o.game.id} className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground w-20 shrink-0 tabular-nums">
            {o.game.away.abbr} @ {o.game.home.abbr}
          </span>
          <span className="tabular-nums">
            {o.pick ? (o.pick === 'away' ? o.game.away.abbr : o.game.home.abbr) : '—'}
          </span>
          <OutcomeMark kind={outcomeKind(o.pick, o.game.winner)} />
          <span className="text-muted-foreground">
            won {o.game.winner === 'away' ? o.game.away.abbr : o.game.home.abbr}
          </span>
        </p>
      ))}
    </div>
  )
}

function OutcomeMark({ kind }: { kind: 'hit' | 'miss' | 'absent' }) {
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
