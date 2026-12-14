import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { createDrawerController, DrawerTrigger } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  Lock,
  Trophy,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'

import { AdminReplacedPencil } from '@/components/admin-replaced-pencil'
import { BracketSlotHistoryDrawer } from '@/components/bracket-compare-sheet'
import { readAuthCookie } from '@/lib/auth-cookie'
import {
  loadProjectedBracket,
  saveBracketPick,
  type BracketMeVsFieldStatus,
  type BracketPickOutcomeKind,
  type BracketPlayer,
  type BracketRecordTotals,
  type BracketSideSource,
  type BracketSlotView,
  type BracketTeamSlot,
  type ProjectedBracketResult,
} from '@/lib/bracket'
import { db } from '@/lib/db'
import { cn } from '@/lib/utils'

type BracketCompareMode = 'duel' | 'league'

const bracketSearchSchema = z.object({
  player: z.string().min(1).optional().catch(undefined),
  mode: z.enum(['duel', 'league']).optional().catch(undefined),
  opponent: z.string().min(1).optional().catch(undefined),
})

const loadBracketServerFn = createServerFn({ method: 'GET' })
  .validator((input: { playerId?: string; opponentId?: string }) =>
    z
      .object({
        playerId: z.string().min(1).optional(),
        opponentId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadProjectedBracket(db, {
      authCookie: readAuthCookie(),
      playerId: data.playerId,
      opponentId: data.opponentId,
    })
  })

const saveBracketPickServerFn = createServerFn({ method: 'POST' })
  .validator((input: { gameId: string; teamId: string; expectedCurrentPickId: string | null }) =>
    z
      .object({
        gameId: z.string().min(1),
        teamId: z.string().min(1),
        expectedCurrentPickId: z.string().min(1).nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return saveBracketPick(db, {
      authCookie: readAuthCookie(),
      gameId: data.gameId,
      teamId: data.teamId,
      expectedCurrentPickId: data.expectedCurrentPickId,
    })
  })

export const Route = createFileRoute('/bracket')({
  validateSearch: bracketSearchSchema,
  loaderDeps: ({ search }) => ({ playerId: search.player, opponentId: search.opponent }),
  loader: async ({ deps }) => {
    return loadBracketServerFn({
      data: { playerId: deps.playerId, opponentId: deps.opponentId },
    })
  },
  component: BracketRouteComponent,
})

type ReadyBracketData = Extract<ProjectedBracketResult, { status: 'ready' }>

const ROUND_META = [
  { key: 'WC', label: 'Wild Card' },
  { key: 'DIV', label: 'Divisional' },
  { key: 'CONF', label: 'Conference' },
  { key: 'SB', label: 'Super Bowl' },
] as const

const lockDateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
})

function formatLockInstant(epochSec: number | null): string {
  if (epochSec === null) return 'Wild Card kickoffs TBD'
  return lockDateFormatter.format(new Date(epochSec * 1000))
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return 'Locked'
  const totalSeconds = Math.floor(ms / 1000)
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

let cachedClientClockMs = Math.floor(Date.now() / 30_000) * 30_000

function subscribeClock(onTick: () => void): () => void {
  const id = setInterval(() => {
    cachedClientClockMs = Math.floor(Date.now() / 30_000) * 30_000
    onTick()
  }, 30_000)
  return () => clearInterval(id)
}

function getClientClockMs(): number {
  return cachedClientClockMs
}

function getServerClockMs(): null {
  return null
}

function useBracketLockCountdown(lockAt: number | null, serverIsLocked: boolean) {
  const nowMs = useSyncExternalStore(subscribeClock, getClientClockMs, getServerClockMs)
  if (lockAt === null || !Number.isFinite(lockAt)) {
    return {
      isLocked: serverIsLocked,
      countdown: null as string | null,
      formatted: formatLockInstant(lockAt),
    }
  }
  const remainingMs = nowMs === null ? null : lockAt * 1000 - nowMs
  const isLocked = serverIsLocked || (remainingMs !== null && remainingMs <= 0)
  return {
    isLocked,
    countdown: !isLocked && remainingMs !== null ? formatCountdown(remainingMs) : null,
    formatted: formatLockInstant(lockAt),
  }
}

function formatPlayerLabel(player: { displayName: string; isCurrentUser: boolean }): string {
  return player.isCurrentUser ? `${player.displayName} (you)` : player.displayName
}

function formatRecordWla(record: BracketRecordTotals, absentOverride?: number): string {
  const absent = absentOverride ?? record.absent
  return `${record.wins}-${record.losses}-${absent}`
}

function formatAccuracy(accuracy: number | null): string {
  if (accuracy === null) return '—'
  return `${Math.round(accuracy * 100)}%`
}

function formatShortSlotHeading(slot: BracketSlotView): string {
  switch (slot.slotKey) {
    case 'WC:2-7':
      return 'Wild Card · 2 vs 7'
    case 'WC:3-6':
      return 'Wild Card · 3 vs 6'
    case 'WC:4-5':
      return 'Wild Card · 4 vs 5'
    case 'DIV:1':
      return 'Divisional · #1 Host'
    case 'DIV:2':
      return 'Divisional · Reseeded'
    case 'CONF':
      return `${slot.conference} Championship`
    case 'SB':
      return 'Super Bowl'
  }
}

function formatMeVsFieldLabel(status: BracketMeVsFieldStatus): {
  text: string
  tone: string
} {
  switch (status) {
    case 'with_field':
      return {
        text: 'With field',
        tone: 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300',
      }
    case 'against_field':
      return {
        text: 'Against field',
        tone: 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      }
    case 'tied_lead':
      return {
        text: 'Tied lead',
        tone: 'border-border bg-muted/60 text-foreground',
      }
    case 'unpicked':
      return {
        text: 'Unpicked',
        tone: 'border-border/70 bg-muted/30 text-muted-foreground',
      }
  }
}

function CompactGradeMark({
  outcomeKind,
  isBracketLocked,
}: {
  outcomeKind: BracketPickOutcomeKind
  isBracketLocked: boolean
}) {
  if (outcomeKind === 'win') {
    return (
      <span
        aria-label="Correct pick"
        className="inline-flex items-center font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
      >
        <Check className="size-3 shrink-0" aria-hidden="true" />
      </span>
    )
  }
  if (outcomeKind === 'loss') {
    return (
      <span
        aria-label="Missed pick"
        className="inline-flex items-center font-mono text-[10px] font-bold text-rose-700 dark:text-rose-400"
      >
        <X className="size-3 shrink-0" aria-hidden="true" />
      </span>
    )
  }
  if (outcomeKind === 'absent' || (isBracketLocked && outcomeKind === 'unpicked')) {
    return (
      <span aria-label="Absent pick" className="text-muted-foreground font-mono text-[10px]">
        –
      </span>
    )
  }
  return null
}

function BracketTeamButton({
  slot,
  team,
  source,
  roleLabel,
  score,
  isActualWinner,
  isSelected,
  canEdit,
  isSaving,
  onPick,
}: {
  slot: BracketSlotView
  team: BracketTeamSlot | null
  source: BracketSideSource | null
  roleLabel: string
  score: number | null
  isActualWinner: boolean
  isSelected: boolean
  canEdit: boolean
  isSaving: boolean
  onPick: (slot: BracketSlotView, teamId: string) => void
}) {
  if (team === null) {
    return (
      <div
        aria-label={`${slot.label} ${roleLabel}: TBD`}
        className="border-border/70 bg-muted/25 text-muted-foreground flex h-9 items-center justify-between border border-dashed px-2.5 text-xs"
      >
        <span className="font-mono text-[11px] font-semibold tracking-wider uppercase">TBD</span>
        <span className="font-mono text-[10px] uppercase">{roleLabel}</span>
      </div>
    )
  }

  return (
    <button
      type="button"
      disabled={!canEdit || isSaving}
      aria-pressed={isSelected}
      aria-label={`Pick ${team.teamId} (${team.shortName}) to win ${slot.label}`}
      onClick={() => onPick(slot, team.teamId)}
      className={cn(
        'flex h-9 w-full items-center justify-between gap-2 border px-2.5 text-left text-xs transition-colors',
        isSelected
          ? 'border-primary bg-primary text-primary-foreground font-semibold'
          : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
        (!canEdit || isSaving) && 'cursor-default opacity-90 hover:bg-background',
        isSelected && (!canEdit || isSaving) && 'hover:bg-primary',
        isActualWinner && !isSelected && 'border-emerald-600/50 dark:border-emerald-400/50',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {team.seed > 0 && (
          <span
            className={cn(
              'font-mono text-[10px] tabular-nums',
              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
            )}
          >
            #{team.seed}
          </span>
        )}
        <span className="font-mono font-bold">{team.teamId}</span>
        <span
          className={cn(
            'truncate',
            isSelected ? 'text-primary-foreground/90' : 'text-muted-foreground',
          )}
        >
          {team.shortName}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-1.5">
        {source === 'actual' && score === null && (
          <span
            className={cn(
              'border px-1 py-px font-mono text-[8px] font-semibold tracking-wider uppercase',
              isSelected
                ? 'border-primary-foreground/40 text-primary-foreground/90'
                : 'border-border bg-muted/60 text-muted-foreground',
            )}
          >
            Actual
          </span>
        )}
        {score !== null ? (
          <span
            className={cn(
              'font-mono text-xs tabular-nums',
              isActualWinner && 'font-bold',
              isSelected ? 'text-primary-foreground' : 'text-foreground',
            )}
          >
            {score}
          </span>
        ) : (
          <span
            className={cn(
              'font-mono text-[9px] uppercase',
              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
            )}
          >
            {roleLabel}
          </span>
        )}
        {isSelected && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
      </span>
    </button>
  )
}

function BracketSlotStatusBadge({
  slot,
  isBracketLocked,
  targetPlayerLabel,
}: {
  slot: BracketSlotView
  isBracketLocked: boolean
  targetPlayerLabel: string
}) {
  if (slot.outcomeKind === 'win') {
    return (
      <span
        aria-label="Correct pick"
        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
      >
        <Check className="size-3 shrink-0" aria-hidden="true" />
        {slot.currentPick?.teamId}
        {slot.currentPick?.isAdminReplaced && <AdminReplacedPencil />}
      </span>
    )
  }
  if (slot.outcomeKind === 'loss') {
    return (
      <span
        aria-label="Missed pick"
        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-rose-700 dark:text-rose-400"
      >
        <X className="size-3 shrink-0" aria-hidden="true" />
        {slot.currentPick?.teamId}
        {slot.currentPick?.isAdminReplaced && <AdminReplacedPencil />}
      </span>
    )
  }
  if (!isBracketLocked && slot.needsRepick) {
    return (
      <span className="border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wide text-amber-800 uppercase dark:text-amber-300">
        Re-pick
      </span>
    )
  }
  if (slot.outcomeKind === 'absent' || (isBracketLocked && slot.outcomeKind === 'unpicked')) {
    return <span className="text-muted-foreground/80 font-mono text-[10px]">– Absent</span>
  }
  if (slot.currentPick) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1 font-mono text-[10px] font-semibold">
        {targetPlayerLabel}: {slot.currentPick.teamId}
        {slot.currentPick.isAdminReplaced && <AdminReplacedPencil />}
      </span>
    )
  }
  return <span className="text-muted-foreground/80 font-mono text-[10px]">Unpicked</span>
}

function SlotDuelFooter({
  slot,
  isBracketLocked,
}: {
  slot: BracketSlotView
  isBracketLocked: boolean
}) {
  const opp = slot.duelOpponent
  if (!opp) return null

  const relationPill =
    opp.relation === 'agree'
      ? {
          symbol: '=',
          label: 'Same pick',
          tone: 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300',
        }
      : opp.relation === 'disagree'
        ? {
            symbol: '≠',
            label: 'Disagree',
            tone: 'border-amber-500/60 bg-amber-500/15 text-amber-900 dark:text-amber-200',
          }
        : {
            symbol: '·',
            label: 'Open',
            tone: 'border-border bg-muted/40 text-muted-foreground',
          }

  return (
    <div className="border-border/80 bg-muted/25 flex items-center justify-between gap-2 border px-2 py-1.5 text-[11px]">
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="text-muted-foreground truncate font-mono text-[10px]">
          {opp.displayName}:
        </span>
        {opp.currentPick ? (
          <span className="text-foreground inline-flex items-center gap-1 font-mono text-[11px] font-bold">
            {opp.currentPick.teamId}
            {opp.currentPick.isAdminReplaced && <AdminReplacedPencil />}
          </span>
        ) : opp.needsRepick && !isBracketLocked ? (
          <span className="font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
            Re-pick
          </span>
        ) : (
          <span className="text-muted-foreground font-mono text-[10px]">
            {isBracketLocked ? 'Absent' : '—'}
          </span>
        )}
        <CompactGradeMark outcomeKind={opp.outcomeKind} isBracketLocked={isBracketLocked} />
      </span>

      <span
        aria-label={relationPill.label}
        title={relationPill.label}
        className={cn(
          'shrink-0 border px-1.5 py-px font-mono text-[10px] font-bold',
          relationPill.tone,
        )}
      >
        {relationPill.symbol}
      </span>
    </div>
  )
}

function SlotLeagueFooter({
  slot,
  isBracketLocked,
  targetPlayerLabel,
}: {
  slot: BracketSlotView
  isBracketLocked: boolean
  targetPlayerLabel: string
}) {
  const breakdown = slot.leagueBreakdown
  const totalPlayers = breakdown.playerPicks.length
  const meVsFieldBadge = formatMeVsFieldLabel(breakdown.meVsField.status)

  return (
    <div className="border-border/80 bg-muted/25 space-y-1.5 border px-2 py-1.5 text-[11px]">
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={cn(
            'border px-1.5 py-px font-mono text-[9px] font-semibold tracking-wider uppercase',
            meVsFieldBadge.tone,
          )}
        >
          {meVsFieldBadge.text}
        </span>
        <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
          {breakdown.pickedPlayerCount}/{totalPlayers} picked
        </span>
      </div>

      {breakdown.teamCounts.length > 0 ? (
        <ul className="space-y-1" aria-label={`League picks for ${slot.label}`}>
          {breakdown.teamCounts.map((tc) => {
            const widthPct = totalPlayers > 0 ? Math.round((tc.count / totalPlayers) * 100) : 0
            return (
              <li key={tc.teamId} className="space-y-0.5">
                <div className="flex items-center justify-between gap-1.5 font-mono text-[10px]">
                  <span className="flex items-center gap-1">
                    <span
                      className={cn(
                        'font-bold',
                        tc.includesViewer ? 'text-primary' : 'text-foreground',
                      )}
                    >
                      {tc.teamId}
                    </span>
                    {tc.isPlurality && (
                      <span
                        className="border-primary/50 bg-primary/10 text-foreground border px-1 py-0 text-[8px] font-semibold uppercase"
                        title={
                          breakdown.hasPluralityTie
                            ? 'Tied for League plurality'
                            : 'League plurality'
                        }
                      >
                        {breakdown.hasPluralityTie ? 'Tied' : 'Lead'}
                      </span>
                    )}
                    {tc.includesViewer && (
                      <span className="text-primary text-[9px] font-semibold">
                        {targetPlayerLabel}
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{tc.count}</span>
                </div>
                <div className="bg-border/60 h-1 w-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full',
                      tc.includesViewer
                        ? 'bg-primary'
                        : tc.isPlurality
                          ? 'bg-foreground/70'
                          : 'bg-muted-foreground/50',
                    )}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground font-mono text-[10px]">
          {isBracketLocked ? 'All Absent' : 'No League picks yet'}
        </p>
      )}

      {breakdown.unpickedCount > 0 && breakdown.teamCounts.length > 0 && (
        <p className="text-muted-foreground font-mono text-[9px] tabular-nums">
          {breakdown.unpickedCount} {isBracketLocked ? 'Absent' : 'unpicked'}
        </p>
      )}
    </div>
  )
}

function BracketSlotCard({
  slot,
  mode,
  canEdit,
  isBracketLocked,
  isSaving,
  targetPlayerLabel,
  playoffTeamsById,
  historyDrawer,
  onPick,
}: {
  slot: BracketSlotView
  mode: BracketCompareMode
  canEdit: boolean
  isBracketLocked: boolean
  isSaving: boolean
  targetPlayerLabel: string
  playoffTeamsById: Record<string, BracketTeamSlot>
  historyDrawer: ReturnType<typeof createDrawerController<string>>
  onPick: (slot: BracketSlotView, teamId: string) => void
}) {
  const hasTbdSide = slot.awayTeam === null || slot.homeTeam === null
  const pickedTeamId = slot.currentPick?.teamId ?? null
  const isOffMatchupPick =
    pickedTeamId !== null &&
    pickedTeamId !== slot.awayTeam?.teamId &&
    pickedTeamId !== slot.homeTeam?.teamId
  const offMatchupTeam = isOffMatchupPick && pickedTeamId ? playoffTeamsById[pickedTeamId] : null

  const revisionCount =
    mode === 'duel'
      ? slot.pickHistory.length + (slot.duelOpponent?.pickHistory.length ?? 0)
      : slot.leagueBreakdown.playerPicks.reduce((sum, p) => sum + p.pickHistory.length, 0)

  const blindPickItems = useMemo(
    () =>
      slot.eligibleTeamIds.map((teamId) => {
        const meta = playoffTeamsById[teamId]
        return {
          value: teamId,
          label: meta
            ? `${meta.conference} #${meta.seed} ${meta.teamId} ${meta.shortName}`
            : teamId,
        }
      }),
    [slot.eligibleTeamIds, playoffTeamsById],
  )

  return (
    <article
      aria-label={slot.label}
      className={cn(
        'border-border bg-card text-card-foreground flex flex-col gap-2 border p-2.5',
        slot.needsRepick && 'border-amber-500/70',
        mode === 'duel' && slot.duelOpponent?.relation === 'disagree' && 'border-amber-500/60',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-muted-foreground font-mono text-[10px] font-semibold tracking-[0.11em] uppercase">
          {formatShortSlotHeading(slot)}
        </h3>
        <BracketSlotStatusBadge
          slot={slot}
          isBracketLocked={isBracketLocked}
          targetPlayerLabel={targetPlayerLabel}
        />
      </div>

      <div className="flex flex-col gap-1">
        <BracketTeamButton
          slot={slot}
          team={slot.awayTeam}
          source={slot.awayTeamSource}
          roleLabel={slot.isNeutralSite ? 'AFC' : 'Away'}
          score={slot.result ? slot.result.awayScore : null}
          isActualWinner={
            slot.result?.winningTeamId !== null &&
            slot.result?.winningTeamId === slot.awayTeam?.teamId
          }
          isSelected={pickedTeamId !== null && pickedTeamId === slot.awayTeam?.teamId}
          canEdit={canEdit}
          isSaving={isSaving}
          onPick={onPick}
        />
        <BracketTeamButton
          slot={slot}
          team={slot.homeTeam}
          source={slot.homeTeamSource}
          roleLabel={slot.isNeutralSite ? 'NFC' : 'Home'}
          score={slot.result ? slot.result.homeScore : null}
          isActualWinner={
            slot.result?.winningTeamId !== null &&
            slot.result?.winningTeamId === slot.homeTeam?.teamId
          }
          isSelected={pickedTeamId !== null && pickedTeamId === slot.homeTeam?.teamId}
          canEdit={canEdit}
          isSaving={isSaving}
          onPick={onPick}
        />
      </div>

      {isOffMatchupPick && pickedTeamId && (
        <p className="border-primary/40 bg-primary/10 text-foreground border px-2 py-1 font-mono text-[10px]">
          {isBracketLocked ? 'Locked pick: ' : 'Blind pick: '}
          {offMatchupTeam && offMatchupTeam.seed > 0 ? `#${offMatchupTeam.seed} ` : ''}
          {pickedTeamId}
          {offMatchupTeam ? ` ${offMatchupTeam.shortName}` : ''}
        </p>
      )}

      {slot.needsRepick && (
        <p className="text-[11px] leading-snug text-amber-800 dark:text-amber-300">
          Matchup changed (was {slot.needsRepick.previousTeamId}) — pick again.
        </p>
      )}

      {hasTbdSide && canEdit && blindPickItems.length > 0 && (
        <Field className="mt-0.5 flex flex-col gap-1">
          <FieldLabel className="text-muted-foreground font-mono text-[10px] uppercase">
            Pick on TBD path
          </FieldLabel>
          <Select
            items={blindPickItems}
            value={pickedTeamId}
            disabled={isSaving}
            onValueChange={(nextTeamId) => {
              if (!nextTeamId) return
              onPick(slot, nextTeamId)
            }}
          >
            <SelectTrigger
              aria-label={`Select blind pick for ${slot.label}`}
              className="border-input bg-background text-foreground inline-flex h-8 w-full items-center justify-between gap-2 border px-2 text-[11px] font-medium"
            >
              <SelectValue placeholder="Choose eligible Team..." />
              <ChevronDown className="text-muted-foreground size-3 shrink-0" aria-hidden="true" />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-popover-foreground z-50 max-h-60 overflow-y-auto border p-1 shadow-md">
              {blindPickItems.map((item) => (
                <SelectItem
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  className="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-default items-center justify-between gap-2 px-2 py-1 text-xs"
                >
                  <span>{item.label}</span>
                  <SelectItemIndicator>
                    <Check className="size-3" aria-hidden="true" />
                  </SelectItemIndicator>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      {mode === 'duel' ? (
        <SlotDuelFooter slot={slot} isBracketLocked={isBracketLocked} />
      ) : (
        <SlotLeagueFooter
          slot={slot}
          isBracketLocked={isBracketLocked}
          targetPlayerLabel={targetPlayerLabel}
        />
      )}

      <DrawerTrigger
        controller={historyDrawer}
        payload={slot.gameId}
        aria-label={`Inspect Pick History for ${slot.label}`}
        className="border-border/80 bg-background text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-7 w-full items-center justify-between gap-1.5 border px-2 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors"
      >
        <span className="inline-flex items-center gap-1">
          <History className="size-3 shrink-0" aria-hidden="true" />
          Pick History
        </span>
        <span className="tabular-nums">{revisionCount}</span>
      </DrawerTrigger>
    </article>
  )
}

function BracketConnectorWcToDiv() {
  return (
    <div aria-hidden="true" className="relative h-full w-6 shrink-0">
      <div className="border-border/80 absolute top-[16.6%] right-1/2 bottom-[16.6%] left-0 border-y border-r" />
      <div className="border-border/80 absolute top-1/2 right-1/2 left-0 border-t" />
      <div className="border-border/80 absolute top-[25%] right-0 left-1/2 border-t" />
      <div className="border-border/80 absolute right-0 bottom-[25%] left-1/2 border-t" />
    </div>
  )
}

function BracketConnectorFork() {
  return (
    <div aria-hidden="true" className="relative h-full w-6 shrink-0">
      <div className="border-border/80 absolute top-[25%] right-1/2 bottom-[25%] left-0 border-y border-r" />
      <div className="border-border/80 absolute top-1/2 right-0 left-1/2 border-t" />
    </div>
  )
}

function BracketView({
  data,
  mode,
  onChangeMode,
  onSelectPlayer,
  onSelectOpponent,
}: {
  data: ReadyBracketData
  mode: BracketCompareMode
  onChangeMode: (nextMode: BracketCompareMode) => void
  onSelectPlayer: (playerId: string) => void
  onSelectOpponent: (opponentId: string) => void
}) {
  const router = useRouter()
  const [savingGameId, setSavingGameId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'warning' | 'error'
    text: string
  } | null>(null)
  const [historyDrawer] = useState(() => createDrawerController<string>())
  const [activeRoundIndex, setActiveRoundIndex] = useState(0)

  const currentPlayerId = data.targetPlayer.id
  const [pendingPlayerId, setPendingPlayerId] = useState<string | null>(null)
  const [lastPropPlayerId, setLastPropPlayerId] = useState(currentPlayerId)
  if (currentPlayerId !== lastPropPlayerId) {
    setLastPropPlayerId(currentPlayerId)
    setPendingPlayerId(null)
  }

  const playerItems = useMemo(
    () =>
      data.players.map((player) => ({
        value: player.id,
        label: formatPlayerLabel(player),
      })),
    [data.players],
  )

  const activePlayerValue =
    pendingPlayerId !== null && playerItems.some((item) => item.value === pendingPlayerId)
      ? pendingPlayerId
      : currentPlayerId

  const isViewingSelf = data.targetPlayer.id === data.viewerPlayer.id
  const targetPlayerLabel = isViewingSelf ? 'You' : data.targetPlayer.displayName

  const bracketScrollRef = useRef<HTMLDivElement>(null)
  const roundHeaderRefs = useRef<Array<HTMLHeadingElement | null>>([null, null, null, null])

  const lockState = useBracketLockCountdown(data.bracketLockAt, data.isBracketLocked)
  const showPostseasonRecord = lockState.isLocked || data.postseasonRecord.attempted > 0
  const displayedAbsentByPlayerId = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of data.players) {
      if (lockState.isLocked && !data.isBracketLocked) {
        const extraUnpicked = data.slots.filter((slot) => {
          const entry = slot.leagueBreakdown.playerPicks.find((pp) => pp.playerId === p.id)
          return entry?.outcomeKind === 'unpicked'
        }).length
        map.set(p.id, p.postseasonRecord.absent + extraUnpicked)
      } else {
        map.set(p.id, p.postseasonRecord.absent)
      }
    }
    return map
  }, [data.players, data.slots, data.isBracketLocked, lockState.isLocked])
  const displayedAbsent =
    displayedAbsentByPlayerId.get(data.targetPlayer.id) ?? data.postseasonRecord.absent

  const resolvedOpponentId = data.opponentPlayer?.id ?? null
  const [prevResolvedOpponentId, setPrevResolvedOpponentId] = useState<string | null>(
    resolvedOpponentId,
  )
  const [selectedOpponentId, setSelectedOpponentId] = useState<string | null>(resolvedOpponentId)
  if (prevResolvedOpponentId !== resolvedOpponentId) {
    setPrevResolvedOpponentId(resolvedOpponentId)
    setSelectedOpponentId(resolvedOpponentId)
  }

  const otherPlayers = useMemo(
    () => data.players.filter((p) => p.id !== data.targetPlayer.id),
    [data.players, data.targetPlayer.id],
  )

  const slotsByGameId = useMemo(
    () => new Map(data.slots.map((slot) => [slot.gameId, slot])),
    [data.slots],
  )

  const slotByKey = useMemo(() => {
    const map = new Map<string, BracketSlotView>()
    for (const slot of data.slots) {
      map.set(`${slot.conference ?? 'SB'}:${slot.slotKey}`, slot)
    }
    return map
  }, [data.slots])

  const leagueSummaryCounts = useMemo(() => {
    let withField = 0
    let againstField = 0
    let tiedLead = 0
    let unpicked = 0
    for (const slot of data.slots) {
      switch (slot.leagueBreakdown.meVsField.status) {
        case 'with_field':
          withField++
          break
        case 'against_field':
          againstField++
          break
        case 'tied_lead':
          tiedLead++
          break
        case 'unpicked':
          unpicked++
          break
      }
    }
    return { withField, againstField, tiedLead, unpicked }
  }, [data.slots])

  const getSlot = (key: string) => slotByKey.get(key)

  useEffect(() => {
    const scroller = bracketScrollRef.current
    if (!scroller) return
    const handleScroll = () => {
      const scrollLeft = scroller.scrollLeft
      let closest = 0
      let minDist = Number.POSITIVE_INFINITY
      roundHeaderRefs.current.forEach((el, idx) => {
        if (!el) return
        const dist = Math.abs(el.offsetLeft - scrollLeft)
        if (dist < minDist) {
          minDist = dist
          closest = idx
        }
      })
      setActiveRoundIndex(closest)
    }
    scroller.addEventListener('scroll', handleScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', handleScroll)
  }, [])

  function scrollToRound(index: number) {
    const clamped = Math.max(0, Math.min(ROUND_META.length - 1, index))
    setActiveRoundIndex(clamped)
    const scroller = bracketScrollRef.current
    const target = roundHeaderRefs.current[clamped]
    if (!scroller || !target) return
    scroller.scrollTo({
      left: Math.max(0, target.offsetLeft - 8),
      behavior: 'smooth',
    })
  }

  async function handlePick(slot: BracketSlotView, teamId: string) {
    if (!data.canEdit || savingGameId !== null) return
    setSavingGameId(slot.gameId)
    try {
      const result = await saveBracketPickServerFn({
        data: {
          gameId: slot.gameId,
          teamId,
          expectedCurrentPickId: slot.currentPick?.pickId ?? null,
        },
      })

      if (result.status === 'saved') {
        if (result.invalidatedGameIds.length > 0) {
          setStatusMessage({
            tone: 'warning',
            text: `Saved ${teamId} for ${slot.label}. ${result.invalidatedGameIds.length} downstream ${result.invalidatedGameIds.length === 1 ? 'slot' : 'slots'} invalidated by Matchup change — re-pick when ready.`,
          })
        } else {
          setStatusMessage({
            tone: 'info',
            text: `Saved ${teamId} for ${slot.label}.`,
          })
        }
        await router.invalidate()
      } else if (
        result.status === 'locked' ||
        result.status === 'conflict' ||
        result.status === 'invalid'
      ) {
        setStatusMessage({ tone: 'error', text: result.message })
        await router.invalidate()
      } else {
        setStatusMessage({ tone: 'error', text: 'You must be signed in to save Bracket Picks.' })
      }
    } finally {
      setSavingGameId(null)
    }
  }

  const afcWc = [getSlot('AFC:WC:2-7'), getSlot('AFC:WC:3-6'), getSlot('AFC:WC:4-5')].filter(
    (s): s is BracketSlotView => s !== undefined,
  )
  const afcDiv = [getSlot('AFC:DIV:1'), getSlot('AFC:DIV:2')].filter(
    (s): s is BracketSlotView => s !== undefined,
  )
  const afcConf = getSlot('AFC:CONF')

  const nfcWc = [getSlot('NFC:WC:2-7'), getSlot('NFC:WC:3-6'), getSlot('NFC:WC:4-5')].filter(
    (s): s is BracketSlotView => s !== undefined,
  )
  const nfcDiv = [getSlot('NFC:DIV:1'), getSlot('NFC:DIV:2')].filter(
    (s): s is BracketSlotView => s !== undefined,
  )
  const nfcConf = getSlot('NFC:CONF')
  const superBowl = getSlot('SB:SB')

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-border bg-card text-card-foreground border p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center">
              <Trophy className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
                {data.season ? `${data.season} Postseason` : 'Postseason'} · {data.leagueName}
              </p>
              <h1 className="text-foreground truncate text-2xl font-black tracking-tight uppercase sm:text-3xl">
                Projected Bracket
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Field className="flex flex-row items-center gap-2">
              <FieldLabel className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
                View
              </FieldLabel>
              <Select
                items={playerItems}
                value={activePlayerValue}
                onValueChange={(next) => {
                  if (!next) return
                  setPendingPlayerId(next)
                  onSelectPlayer(next)
                }}
              >
                <SelectTrigger className="border-input bg-background text-foreground inline-flex h-9 min-w-44 items-center justify-between gap-2 border px-3 text-xs font-semibold">
                  <SelectValue />
                  <ChevronDown
                    className="text-muted-foreground size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </SelectTrigger>
                <SelectContent className="border-border bg-popover text-popover-foreground z-50 max-h-72 overflow-y-auto border p-1 shadow-md">
                  {playerItems.map((item) => (
                    <SelectItem
                      key={item.value}
                      value={item.value}
                      label={item.label}
                      className="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-default items-center justify-between gap-3 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium">{item.label}</span>
                      <SelectItemIndicator>
                        <Check className="size-3.5" aria-hidden="true" />
                      </SelectItemIndicator>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <SegmentedControl
              aria-label="Bracket comparison mode"
              value={mode}
              onValueChange={(next) => {
                if (next === 'duel' || next === 'league') {
                  onChangeMode(next)
                }
              }}
              className="border-border bg-muted/40 relative isolate inline-flex border p-0.5"
            >
              <SegmentedControlIndicator className="bg-primary pointer-events-none absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) -z-10 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) transition-[left,width] duration-150 not-data-visible:opacity-0" />
              <SegmentedControlItem
                value="duel"
                className="text-muted-foreground data-checked:text-primary-foreground cursor-pointer px-3 py-1.5 font-mono text-xs font-bold tracking-wider uppercase transition-colors"
              >
                Duel
              </SegmentedControlItem>
              <SegmentedControlItem
                value="league"
                className="text-muted-foreground data-checked:text-primary-foreground cursor-pointer px-3 py-1.5 font-mono text-xs font-bold tracking-wider uppercase transition-colors"
              >
                League
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>

        {mode === 'duel' ? (
          <div className="border-border mt-4 space-y-2.5 border-t pt-3">
            {otherPlayers.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground font-mono text-[10px] font-bold tracking-widest uppercase">
                    {data.targetPlayer.displayName} vs
                  </span>
                  <SegmentedControl
                    aria-label="Select friend for Duel comparison"
                    value={selectedOpponentId}
                    onValueChange={(nextOpponentId) => {
                      if (!nextOpponentId) return
                      setSelectedOpponentId(nextOpponentId)
                      onSelectOpponent(nextOpponentId)
                    }}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {otherPlayers.map((friend) => (
                      <SegmentedControlItem
                        key={friend.id}
                        value={friend.id}
                        className="border-border bg-background text-foreground hover:bg-accent data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-xs font-semibold transition-colors"
                      >
                        <span>{friend.displayName}</span>
                        {showPostseasonRecord && (
                          <span className="text-[10px] tabular-nums opacity-80">
                            {formatRecordWla(
                              friend.postseasonRecord,
                              displayedAbsentByPlayerId.get(friend.id),
                            )}
                          </span>
                        )}
                        {!lockState.isLocked && friend.repickCount > 0 && (
                          <span className="bg-amber-500/20 px-1 py-0 text-[9px] font-bold text-amber-800 tabular-nums dark:text-amber-300">
                            {friend.repickCount}
                          </span>
                        )}
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </div>

                {data.opponentPlayer && (
                  <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
                    <span className="text-foreground font-mono font-bold">
                      {data.duelDisagreementCount}{' '}
                      {data.duelDisagreementCount === 1 ? 'disagreement' : 'disagreements'}
                    </span>
                    <span>·</span>
                    <span>{data.duelAgreementCount} agreed</span>
                    <span>·</span>
                    <span>
                      {isViewingSelf ? 'Your' : `${data.targetPlayer.displayName}'s`} projected path
                      supplies the bracket rails; {data.opponentPlayer.displayName}
                      &apos;s Picks appear inside each slot.
                    </span>
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground text-xs">
                Invite friends to your League to compare Brackets in Duel mode.
              </p>
            )}
          </div>
        ) : (
          <div className="border-border mt-4 space-y-2.5 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="border border-emerald-600/40 bg-emerald-600/10 px-2 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  With field: {leagueSummaryCounts.withField}
                </span>
                <span className="border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                  Against field: {leagueSummaryCounts.againstField}
                </span>
                {leagueSummaryCounts.tiedLead > 0 && (
                  <span className="border-border bg-muted/60 text-foreground border px-2 py-0.5 font-semibold">
                    Tied lead: {leagueSummaryCounts.tiedLead}
                  </span>
                )}
              </div>
              <span className="text-muted-foreground">
                {isViewingSelf ? 'Your' : `${data.targetPlayer.displayName}'s`} projected path
                supplies the rails; counts show the full League per slot.
              </span>
            </div>

            {showPostseasonRecord && (
              <div
                aria-label="League postseason W-L-A Records"
                className="flex flex-wrap items-center gap-1.5"
              >
                {data.players.map((p: BracketPlayer) => (
                  <span
                    key={p.id}
                    className={cn(
                      'border-border bg-background inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] tabular-nums',
                      p.id === data.targetPlayer.id && 'border-foreground/40 font-semibold',
                    )}
                  >
                    <span>
                      {p.displayName}
                      {p.isCurrentUser ? ' (you)' : ''}
                    </span>
                    <span className="text-muted-foreground">
                      {formatRecordWla(p.postseasonRecord, displayedAbsentByPlayerId.get(p.id))}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="border-border text-muted-foreground mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs tabular-nums">
          <span className="inline-flex flex-wrap items-center gap-2">
            {showPostseasonRecord ? (
              <span
                aria-label="Postseason Record"
                className="text-foreground font-mono font-semibold"
              >
                W-L-A {formatRecordWla(data.postseasonRecord, displayedAbsent)}
                {data.postseasonRecord.attempted > 0 && (
                  <span className="text-muted-foreground ml-1.5 font-normal">
                    ({formatAccuracy(data.postseasonRecord.accuracy)})
                  </span>
                )}
              </span>
            ) : (
              <span className="text-foreground font-mono font-semibold">
                {data.pickedCount} / {data.slots.length} picked
              </span>
            )}
            {!lockState.isLocked && data.repickCount > 0 && (
              <span className="inline-flex items-center gap-1 border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />
                {data.repickCount} to re-pick
              </span>
            )}
          </span>

          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold',
              lockState.isLocked ? 'text-rose-700 dark:text-rose-400' : 'text-foreground',
            )}
          >
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            {lockState.isLocked
              ? `Bracket locked (${lockState.formatted})`
              : lockState.countdown
                ? `Locks in ${lockState.countdown} · ${lockState.formatted}`
                : `Bracket Lock: ${lockState.formatted}`}
          </span>
        </div>

        {!lockState.isLocked && data.leagueRepickAlarms.length > 0 && (
          <div
            role="status"
            aria-label="League re-pick alarms"
            className="mt-3 flex flex-wrap items-center gap-2 border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase">
              League re-picks
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {data.leagueRepickAlarms.map((alarm) => {
                const isSelf = alarm.playerId === data.viewerPlayer.id
                const isTarget = alarm.playerId === data.targetPlayer.id
                return isTarget ? (
                  <span
                    key={alarm.playerId}
                    className="border border-amber-600/50 bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900 dark:text-amber-200"
                  >
                    {isSelf ? 'You owe' : `${alarm.displayName} owes`} {alarm.repickCount}{' '}
                    {alarm.repickCount === 1 ? 'pick' : 'picks'}
                  </span>
                ) : (
                  <button
                    key={alarm.playerId}
                    type="button"
                    onClick={() => {
                      onChangeMode('duel')
                      onSelectOpponent(alarm.playerId)
                    }}
                    className={cn(
                      'border border-amber-600/40 bg-background/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-500/20 dark:text-amber-200',
                      mode === 'duel' &&
                        alarm.playerId === data.opponentPlayer?.id &&
                        'border-amber-600 bg-amber-500/20',
                    )}
                  >
                    {isSelf ? 'You owe' : `${alarm.displayName} owes`} {alarm.repickCount}{' '}
                    {alarm.repickCount === 1 ? 'pick' : 'picks'}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </header>

      <nav
        aria-label="Bracket round navigation"
        className="border-border bg-card mt-4 flex items-center justify-between gap-2 border px-2 py-1.5 lg:hidden"
      >
        <button
          type="button"
          aria-label="Scroll to previous round"
          disabled={activeRoundIndex <= 0}
          onClick={() => scrollToRound(activeRoundIndex - 1)}
          className="border-border text-foreground hover:bg-accent grid size-7 shrink-0 place-items-center border disabled:opacity-40"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          {ROUND_META.map((round, index) => (
            <button
              key={round.key}
              type="button"
              aria-current={activeRoundIndex === index ? 'step' : undefined}
              onClick={() => scrollToRound(index)}
              className={cn(
                'shrink-0 border px-2 py-1 font-mono text-[10px] font-bold tracking-wider uppercase transition-colors',
                activeRoundIndex === index
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {round.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-label="Scroll to next round"
          disabled={activeRoundIndex >= ROUND_META.length - 1}
          onClick={() => scrollToRound(activeRoundIndex + 1)}
          className="border-border text-foreground hover:bg-accent grid size-7 shrink-0 place-items-center border disabled:opacity-40"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </nav>

      <section
        ref={bracketScrollRef}
        aria-label="Four-round Projected Bracket"
        className="mt-4 overflow-x-auto pb-4 lg:mt-6"
      >
        <div className="min-w-265">
          <div className="grid grid-cols-[minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)] items-center pb-3">
            {ROUND_META.map((round, idx) => (
              <div
                key={round.key}
                className={cn(idx > 0 && 'col-start-auto')}
                style={{ gridColumn: idx * 2 + 1 }}
              >
                <h2
                  ref={(el) => {
                    roundHeaderRefs.current[idx] = el
                  }}
                  className="text-muted-foreground font-mono text-xs font-bold tracking-[0.16em] uppercase"
                >
                  {round.label}
                </h2>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-[minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)] items-stretch">
            <div className="col-span-5 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-widest uppercase">
                  AFC
                </p>
                <div className="grid grid-cols-[minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)] items-stretch">
                  <div className="flex flex-col justify-between gap-3">
                    {afcWc.map((slot) => (
                      <BracketSlotCard
                        key={slot.gameId}
                        slot={slot}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === slot.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    ))}
                  </div>
                  <BracketConnectorWcToDiv />
                  <div className="flex flex-col justify-around gap-4">
                    {afcDiv.map((slot) => (
                      <BracketSlotCard
                        key={slot.gameId}
                        slot={slot}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === slot.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    ))}
                  </div>
                  <BracketConnectorFork />
                  <div className="flex flex-col justify-center">
                    {afcConf && (
                      <BracketSlotCard
                        slot={afcConf}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === afcConf.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="border-border flex flex-col gap-2 border-t pt-6">
                <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-widest uppercase">
                  NFC
                </p>
                <div className="grid grid-cols-[minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)_1.5rem_minmax(15rem,1fr)] items-stretch">
                  <div className="flex flex-col justify-between gap-3">
                    {nfcWc.map((slot) => (
                      <BracketSlotCard
                        key={slot.gameId}
                        slot={slot}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === slot.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    ))}
                  </div>
                  <BracketConnectorWcToDiv />
                  <div className="flex flex-col justify-around gap-4">
                    {nfcDiv.map((slot) => (
                      <BracketSlotCard
                        key={slot.gameId}
                        slot={slot}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === slot.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    ))}
                  </div>
                  <BracketConnectorFork />
                  <div className="flex flex-col justify-center">
                    {nfcConf && (
                      <BracketSlotCard
                        slot={nfcConf}
                        mode={mode}
                        canEdit={data.canEdit && !lockState.isLocked}
                        isBracketLocked={lockState.isLocked}
                        isSaving={savingGameId === nfcConf.gameId}
                        targetPlayerLabel={targetPlayerLabel}
                        playoffTeamsById={data.playoffTeamsById}
                        historyDrawer={historyDrawer}
                        onPick={handlePick}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <BracketConnectorFork />

            <div className="flex flex-col justify-center">
              {superBowl && (
                <BracketSlotCard
                  slot={superBowl}
                  mode={mode}
                  canEdit={data.canEdit && !lockState.isLocked}
                  isBracketLocked={lockState.isLocked}
                  isSaving={savingGameId === superBowl.gameId}
                  targetPlayerLabel={targetPlayerLabel}
                  playoffTeamsById={data.playoffTeamsById}
                  historyDrawer={historyDrawer}
                  onPick={handlePick}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-2 min-h-10 space-y-2">
        {data.repickCount > 0 && (
          <aside
            role="status"
            className="flex items-center gap-2.5 border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {isViewingSelf
                ? `${data.repickCount} ${data.repickCount === 1 ? 'Matchup' : 'Matchups'} changed before Bracket Lock — re-pick highlighted slots when ready.`
                : `${data.targetPlayer.displayName} has ${data.repickCount} ${data.repickCount === 1 ? 'Matchup' : 'Matchups'} that changed before Bracket Lock.`}
            </span>
          </aside>
        )}

        {statusMessage && (
          <aside
            role="status"
            className={cn(
              'border px-4 py-2.5 text-xs',
              statusMessage.tone === 'error'
                ? 'border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                : statusMessage.tone === 'warning'
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                  : 'border-border bg-muted/40 text-foreground',
            )}
          >
            {statusMessage.text}
          </aside>
        )}
      </div>

      <BracketSlotHistoryDrawer
        controller={historyDrawer}
        mode={mode}
        slotsByGameId={slotsByGameId}
        targetPlayer={data.targetPlayer}
        opponentPlayer={data.opponentPlayer}
        playoffTeamsById={data.playoffTeamsById}
        isBracketLocked={lockState.isLocked}
      />
    </main>
  )
}

function BracketRouteComponent() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const urlMode: BracketCompareMode = search.mode === 'league' ? 'league' : 'duel'
  const [prevUrlMode, setPrevUrlMode] = useState<BracketCompareMode>(urlMode)
  const [mode, setMode] = useState<BracketCompareMode>(urlMode)

  if (prevUrlMode !== urlMode) {
    setPrevUrlMode(urlMode)
    setMode(urlMode)
  }

  if (data.status === 'unauthorized') {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col px-5 py-8 sm:justify-center">
        <section className="border-border bg-card text-card-foreground border p-6 text-center sm:p-8">
          <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
            Private League
          </p>
          <h1 className="text-foreground mt-2 text-2xl font-black tracking-tight uppercase">
            Invite Link required
          </h1>
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
            Open your personal Invite Link from your League&apos;s Owner to enter this League on
            this browser.
          </p>
        </section>
      </main>
    )
  }

  return (
    <BracketView
      data={data}
      mode={mode}
      onChangeMode={(nextMode) => {
        setMode(nextMode)
        void navigate({
          search: (prev) => ({ ...prev, mode: nextMode }),
          replace: true,
        })
      }}
      onSelectPlayer={(playerId) => {
        void navigate({
          search: (prev) => ({
            ...prev,
            player: playerId,
            opponent: prev.opponent === playerId ? undefined : prev.opponent,
          }),
          replace: true,
        })
      }}
      onSelectOpponent={(opponentId) => {
        void navigate({
          search: (prev) => ({ ...prev, mode: 'duel', opponent: opponentId }),
          replace: true,
        })
      }}
    />
  )
}
