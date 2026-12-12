import { Lock, X } from 'lucide-react'
// PROTOTYPE (throwaway) — Variant A "Dock": the desktop Slip synthesis
// translated for a thumb. Dense two-up rows survive the small screen (abbr +
// name + record per half); the sticky slip collapses into a docked bottom bar
// that opens a bottom sheet, and the review pass — every unpicked game picked
// or deliberately left blank — is the sheet's confirm step before one bulk
// save. Tapping a selected side clears the Pick (the phone's replacement for
// the desktop's 0/Backspace). Leaderboard: condensed Record-led ranked rows;
// the per-game compare opens as the same bottom sheet.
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
} from '../weekly/data'
import { useLockCountdown } from '../weekly/hooks'
import { Dot, MiniPick, OutcomeList } from './bits'

type Picks = Record<string, Side | undefined>

type Props = {
  picks: Picks
  onPick: (gameId: string, side: Side) => void
  onClear: (gameId: string) => void
}

export function VariantDock({ picks, onPick, onClear }: Props) {
  const [screen, setScreen] = useState<'picks' | 'board'>('picks')
  const [slipOpen, setSlipOpen] = useState(false)
  const [compare, setCompare] = useState<Standing | null>(null)
  const [leftBlank, setLeftBlank] = useState<Record<string, boolean>>({})
  const [savedAt, setSavedAt] = useState<number | null>(null)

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
          <div className="space-y-1.5 px-3 pt-3 pb-24">
            {WEEK_12_GAMES.map((game) => (
              <Row key={game.id} game={game} pick={picks[game.id]} onPick={pick} onClear={clear} />
            ))}
          </div>
        ) : (
          <DockBoard onCompare={setCompare} />
        )}
      </div>

      {screen === 'picks' && !slipOpen && (
        <DockBar
          picked={WEEK_12_GAMES.filter((g) => picks[g.id]).length}
          total={WEEK_12_GAMES.length}
          savedAt={savedAt}
          onOpen={() => setSlipOpen(true)}
        />
      )}

      {slipOpen && (
        <>
          <button
            type="button"
            aria-label="Close sheet"
            onClick={() => setSlipOpen(false)}
            className="absolute inset-0 z-20 bg-black/40"
          />
          <SlipSheet
            picks={picks}
            leftBlank={leftBlank}
            onPick={pick}
            onLeaveBlank={(id) => setLeftBlank((b) => ({ ...b, [id]: true }))}
            onUndoBlank={(id) => setLeftBlank((b) => ({ ...b, [id]: false }))}
            savedAt={savedAt}
            onSave={() => setSavedAt(Date.now())}
            onClose={() => setSlipOpen(false)}
          />
        </>
      )}

      {compare && (
        <>
          <button
            type="button"
            aria-label="Close sheet"
            onClick={() => setCompare(null)}
            className="absolute inset-0 z-20 bg-black/40"
          />
          <CompareSheet standing={compare} onClose={() => setCompare(null)} />
        </>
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

function Row({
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
    <div className="bg-card flex items-stretch gap-1 rounded-lg border p-1">
      <Half
        team={game.away}
        selected={pick === 'away'}
        onChoose={() => (pick === 'away' ? onClear(game.id) : onPick(game.id, 'away'))}
      />
      <div className="text-muted-foreground flex w-11 shrink-0 flex-col items-center justify-center text-[9px] leading-tight uppercase">
        <span className="tabular-nums">{game.when}</span>
        <span className="text-[10px] font-bold">@</span>
      </div>
      <Half
        team={game.home}
        selected={pick === 'home'}
        onChoose={() => (pick === 'home' ? onClear(game.id) : onPick(game.id, 'home'))}
      />
    </div>
  )
}

function Half({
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
        'flex min-w-0 flex-1 items-center justify-between gap-1.5 rounded-md px-2 py-2.5 transition-colors',
        selected ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
      )}
    >
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="text-[13px] font-bold">{team.abbr}</span>
        <span className="truncate text-xs font-medium">{team.name}</span>
      </span>
      <span
        className={cn(
          'shrink-0 text-[10px] tabular-nums',
          selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
        )}
      >
        {team.record}
      </span>
    </button>
  )
}

function DockBar({
  picked,
  total,
  savedAt,
  onOpen,
}: {
  picked: number
  total: number
  savedAt: number | null
  onOpen: () => void
}) {
  const blanks = total - picked
  return (
    <button
      type="button"
      onClick={onOpen}
      className="bg-card/95 absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t px-4 py-3 text-left backdrop-blur"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold tabular-nums">
          {picked} / {total} picked
          {blanks > 0 && (
            <span className="text-muted-foreground font-normal"> · {blanks} blank</span>
          )}
        </span>
        <span className="text-muted-foreground block text-[10px]">
          {savedAt
            ? `saved ${new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} — edit until the Lock`
            : 'tap to review & save'}
        </span>
      </span>
      <span
        className={cn(
          'shrink-0 rounded-full px-4 py-2 text-sm font-semibold',
          savedAt ? 'border text-foreground' : 'bg-primary text-primary-foreground',
        )}
      >
        {savedAt ? 'Saved ✓' : 'Review & save'}
      </span>
    </button>
  )
}

function SlipSheet({
  picks,
  leftBlank,
  onPick,
  onLeaveBlank,
  onUndoBlank,
  savedAt,
  onSave,
  onClose,
}: {
  picks: Picks
  leftBlank: Record<string, boolean>
  onPick: (gameId: string, side: Side) => void
  onLeaveBlank: (gameId: string) => void
  onUndoBlank: (gameId: string) => void
  savedAt: number | null
  onSave: () => void
  onClose: () => void
}) {
  const { label } = useLockCountdown()
  const picked = WEEK_12_GAMES.filter((g) => picks[g.id]).length
  const deliberate = WEEK_12_GAMES.filter((g) => !picks[g.id] && leftBlank[g.id]).length
  const unsettled = WEEK_12_GAMES.length - picked - deliberate
  const canSave = unsettled === 0

  return (
    <div className="bg-card absolute inset-x-0 bottom-0 z-30 flex max-h-[85%] flex-col rounded-t-2xl border-t shadow-2xl">
      <div className="bg-muted-foreground/30 mx-auto mt-2 h-1 w-10 shrink-0 rounded-full" />
      <div className="flex items-center justify-between px-4 pt-2">
        <h2 className="font-heading text-lg font-semibold">Your slip</h2>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs tabular-nums">
            <span className="text-foreground font-semibold">{picked}</span> / {WEEK_12_GAMES.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-muted-foreground hover:bg-accent rounded-full p-1"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <p className="text-muted-foreground px-4 pt-1 text-[11px] tabular-nums">
        <Lock className="mr-1 inline size-3 align-[-2px]" /> Locks {LOCK_LABEL} · in{' '}
        <span className="text-foreground font-semibold">{label}</span>
      </p>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-3">
        {unsettled + deliberate > 0 ? (
          <>
            <p className="text-muted-foreground text-[11px]">
              {unsettled + deliberate} blank — pick each one, or leave it blank on purpose. A blank
              is an{' '}
              <span className="text-foreground">
                Absent Pick: excluded from your Record, never a loss
              </span>
              .
            </p>
            <ul className="mt-2 space-y-1.5">
              {WEEK_12_GAMES.filter((g) => !picks[g.id]).map((g) => (
                <li
                  key={g.id}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2',
                    leftBlank[g.id]
                      ? 'border bg-muted/40'
                      : 'border border-dashed border-amber-500/60 bg-amber-500/5',
                  )}
                >
                  <span className="text-muted-foreground w-[4.5rem] shrink-0 text-xs tabular-nums">
                    {g.away.abbr} @ {g.home.abbr}
                  </span>
                  {leftBlank[g.id] ? (
                    <>
                      <span className="text-muted-foreground text-[11px]">left blank · Absent</span>
                      <button
                        type="button"
                        onClick={() => onUndoBlank(g.id)}
                        className="text-muted-foreground hover:text-foreground ml-auto text-[10px] underline underline-offset-2"
                      >
                        undo
                      </button>
                    </>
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
                        onClick={() => onLeaveBlank(g.id)}
                        className="text-muted-foreground hover:text-foreground ml-auto text-[11px] font-medium underline underline-offset-2"
                      >
                        Leave blank
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-muted-foreground py-2 text-[11px]">
            All {WEEK_12_GAMES.length} games picked — nothing left blank.
          </p>
        )}
      </div>

      <div className="shrink-0 border-t px-4 py-3">
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className={cn(
            'w-full rounded-md py-2.5 text-sm font-semibold',
            canSave
              ? 'bg-primary text-primary-foreground hover:opacity-90'
              : 'cursor-not-allowed bg-muted text-muted-foreground',
          )}
        >
          {canSave
            ? `Save ${picked} picks${deliberate > 0 ? ` · ${deliberate} left blank` : ''}`
            : `${unsettled} still to settle`}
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

function DockBoard({ onCompare }: { onCompare: (s: Standing) => void }) {
  const [scope, setScope] = useState<'weekly' | 'season'>('weekly')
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

      <div className="border-t">
        {rows.map((s) => {
          const t = scope === 'weekly' ? s.weekly : s.season
          return (
            <button
              key={s.player.name}
              type="button"
              onClick={() => onCompare(s)}
              className={cn(
                'flex w-full items-center gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-accent/40',
                s.player.isYou && 'bg-accent/50',
              )}
            >
              <span className="font-heading w-6 shrink-0 text-center text-lg font-bold tabular-nums">
                {s.rank}
              </span>
              <span className="bg-muted grid size-9 shrink-0 place-items-center rounded-full text-[11px] font-semibold">
                {s.player.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">
                    {s.player.name}
                    {s.player.isYou && (
                      <span className="text-muted-foreground ml-1 text-[10px]">(you)</span>
                    )}
                  </span>
                  <span className="font-heading shrink-0 text-base font-bold tabular-nums">
                    {t.correct}-{t.wrong}-{t.absent}
                  </span>
                </span>
                <span className="mt-1 flex items-center justify-between gap-2">
                  <span className="flex gap-px">
                    {s.outcomes.map((o) => (
                      <Dot key={o.game.id} kind={outcomeKind(o.pick, o.game.winner)} />
                    ))}
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[10px] tabular-nums">
                    {Math.round(accuracy(t) * 100)}% acc · {t.points} pts
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-muted-foreground px-4 pt-2 text-[10px]">
        Weekly = {GRADED_WEEK}, the latest graded Week. Record leads, points implied. Tap a row to
        compare Picks vs winners.
      </p>
    </div>
  )
}

function CompareSheet({ standing, onClose }: { standing: Standing; onClose: () => void }) {
  const week = standing.weekly
  return (
    <div className="bg-card absolute inset-x-0 bottom-0 z-30 flex max-h-[80%] flex-col rounded-t-2xl border-t shadow-2xl">
      <div className="bg-muted-foreground/30 mx-auto mt-2 h-1 w-10 shrink-0 rounded-full" />
      <div className="flex items-center justify-between px-4 pt-2">
        <div>
          <h2 className="font-heading text-lg font-semibold">{standing.player.name}</h2>
          <p className="text-muted-foreground text-[10px] tabular-nums">
            rank {standing.rank} · {week.correct}-{week.wrong}-{week.absent} ·{' '}
            {Math.round(accuracy(week) * 100)}% acc · {week.points} pts
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="text-muted-foreground hover:bg-accent rounded-full p-1"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
        <OutcomeList outcomes={standing.outcomes} />
      </div>
    </div>
  )
}
