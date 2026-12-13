import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { AlertTriangle, Check, ChevronDown, Lock, Trophy, X } from 'lucide-react'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'

import { readAuthCookie } from '@/lib/auth-cookie'
import {
  loadProjectedBracket,
  saveBracketPick,
  type BracketSideSource,
  type BracketSlotView,
  type BracketTeamSlot,
  type ProjectedBracketResult,
} from '@/lib/bracket'
import { db } from '@/lib/db'
import { cn } from '@/lib/utils'

const bracketSearchSchema = z.object({
  player: z.string().min(1).optional().catch(undefined),
})

const loadBracketServerFn = createServerFn({ method: 'GET' })
  .validator((input: { playerId?: string }) =>
    z
      .object({
        playerId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadProjectedBracket(db, {
      authCookie: readAuthCookie(),
      playerId: data.playerId,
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
  loaderDeps: ({ search }) => ({ playerId: search.player }),
  loader: async ({ deps }) => {
    return loadBracketServerFn({ data: { playerId: deps.playerId } })
  },
  component: BracketRouteComponent,
})

type ReadyBracketData = Extract<ProjectedBracketResult, { status: 'ready' }>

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

function formatPlayerLabel(player: {
  displayName: string
  isCurrentUser: boolean
  repickCount: number
}): string {
  const base = player.isCurrentUser ? `${player.displayName} (you)` : player.displayName
  return player.repickCount > 0 ? `${base} · ${player.repickCount} to re-pick` : base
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
        className="border-border/70 bg-muted/25 text-muted-foreground flex h-10 items-center justify-between border border-dashed px-2.5 text-xs"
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
        'flex h-10 w-full items-center justify-between gap-2 border px-2.5 text-left text-xs transition-colors',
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
}: {
  slot: BracketSlotView
  isBracketLocked: boolean
}) {
  if (slot.outcomeKind === 'win') {
    return (
      <span
        aria-label="Correct pick"
        className="inline-flex items-center gap-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400"
      >
        <Check className="size-3 shrink-0" aria-hidden="true" />
        {slot.currentPick?.teamId}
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
    return <span className="text-muted-foreground/70 font-mono text-[10px]">– Absent</span>
  }
  if (slot.currentPick) {
    return (
      <span className="text-muted-foreground font-mono text-[10px] font-semibold">
        Pick: {slot.currentPick.teamId}
      </span>
    )
  }
  return <span className="text-muted-foreground/70 font-mono text-[10px]">Unpicked</span>
}

function BracketSlotCard({
  slot,
  canEdit,
  isBracketLocked,
  isSaving,
  playoffTeamsById,
  onPick,
}: {
  slot: BracketSlotView
  canEdit: boolean
  isBracketLocked: boolean
  isSaving: boolean
  playoffTeamsById: Record<string, BracketTeamSlot>
  onPick: (slot: BracketSlotView, teamId: string) => void
}) {
  const hasTbdSide = slot.awayTeam === null || slot.homeTeam === null
  const pickedTeamId = slot.currentPick?.teamId ?? null
  const isOffMatchupPick =
    pickedTeamId !== null &&
    pickedTeamId !== slot.awayTeam?.teamId &&
    pickedTeamId !== slot.homeTeam?.teamId
  const offMatchupTeam = isOffMatchupPick && pickedTeamId ? playoffTeamsById[pickedTeamId] : null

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
        'border-border bg-card text-card-foreground flex flex-col gap-2 border p-3',
        slot.needsRepick && 'border-amber-500/70',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-muted-foreground font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
          {formatShortSlotHeading(slot)}
        </h3>
        <BracketSlotStatusBadge slot={slot} isBracketLocked={isBracketLocked} />
      </div>

      <div className="flex flex-col gap-1.5">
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
    </article>
  )
}

function BracketView({
  data,
  onSelectPlayer,
}: {
  data: ReadyBracketData
  onSelectPlayer: (playerId: string) => void
}) {
  const router = useRouter()
  const [savingGameId, setSavingGameId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'warning' | 'error'
    text: string
  } | null>(null)
  const lockState = useBracketLockCountdown(data.bracketLockAt, data.isBracketLocked)
  const showPostseasonRecord = lockState.isLocked || data.postseasonRecord.attempted > 0
  const displayedAbsent =
    lockState.isLocked && !data.isBracketLocked
      ? data.postseasonRecord.absent +
        data.slots.filter((slot) => slot.outcomeKind === 'unpicked').length
      : data.postseasonRecord.absent

  const playerItems = useMemo(
    () =>
      data.players.map((player) => ({
        value: player.id,
        label: formatPlayerLabel(player),
      })),
    [data.players],
  )

  const slotByKey = useMemo(() => {
    const map = new Map<string, BracketSlotView>()
    for (const slot of data.slots) {
      map.set(`${slot.conference ?? 'SB'}:${slot.slotKey}`, slot)
    }
    return map
  }, [data.slots])

  const getSlot = (key: string) => slotByKey.get(key)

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
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="border-border bg-card text-card-foreground border p-5 sm:p-6">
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

          <Field className="flex flex-row items-center gap-2">
            <FieldLabel className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
              Player
            </FieldLabel>
            <Select
              items={playerItems}
              value={data.targetPlayer.id}
              onValueChange={(next) => {
                if (!next) return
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
        </div>

        <div className="border-border text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs tabular-nums">
          <span className="inline-flex flex-wrap items-center gap-2">
            {showPostseasonRecord ? (
              <span
                aria-label="Postseason Record"
                className="text-foreground font-mono font-semibold"
              >
                {data.postseasonRecord.wins}-{data.postseasonRecord.losses}-{displayedAbsent}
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
            <span>·</span>
            <span>
              {data.targetPlayer.isCurrentUser
                ? 'Your Playoff Projection & Bracket'
                : `Viewing ${data.targetPlayer.displayName}'s Bracket (read-only)`}
            </span>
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
              {data.leagueRepickAlarms.map((alarm) => (
                <button
                  key={alarm.playerId}
                  type="button"
                  onClick={() => onSelectPlayer(alarm.playerId)}
                  className={cn(
                    'border border-amber-600/40 bg-background/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-500/20 dark:text-amber-200',
                    alarm.playerId === data.targetPlayer.id && 'border-amber-600 bg-amber-500/20',
                  )}
                >
                  {alarm.displayName} owes {alarm.repickCount}{' '}
                  {alarm.repickCount === 1 ? 'pick' : 'picks'}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <section aria-label="Four-round Projected Bracket" className="mt-6 overflow-x-auto pb-4">
        <div className="grid min-w-230 grid-cols-4 gap-x-4 gap-y-4">
          {/* Round column headers */}
          <h2 className="text-muted-foreground font-mono text-xs font-bold tracking-[0.16em] uppercase">
            Wild Card
          </h2>
          <h2 className="text-muted-foreground font-mono text-xs font-bold tracking-[0.16em] uppercase">
            Divisional
          </h2>
          <h2 className="text-muted-foreground font-mono text-xs font-bold tracking-[0.16em] uppercase">
            Conference
          </h2>
          <h2 className="text-muted-foreground font-mono text-xs font-bold tracking-[0.16em] uppercase">
            Super Bowl
          </h2>

          {/* Left 3 columns split into aligned AFC (top) and NFC (bottom) bands */}
          <div className="col-span-3 flex flex-col gap-6">
            {/* AFC band */}
            <div className="flex flex-col gap-2.5">
              <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-widest uppercase">
                AFC
              </p>
              <div className="grid grid-cols-3 items-stretch gap-4">
                <div className="flex flex-col justify-between gap-3">
                  {afcWc.map((slot) => (
                    <BracketSlotCard
                      key={slot.gameId}
                      slot={slot}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === slot.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  ))}
                </div>
                <div className="flex flex-col justify-around gap-4">
                  {afcDiv.map((slot) => (
                    <BracketSlotCard
                      key={slot.gameId}
                      slot={slot}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === slot.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  ))}
                </div>
                <div className="flex flex-col justify-center">
                  {afcConf && (
                    <BracketSlotCard
                      slot={afcConf}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === afcConf.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* NFC band */}
            <div className="border-border flex flex-col gap-2.5 border-t pt-6">
              <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-widest uppercase">
                NFC
              </p>
              <div className="grid grid-cols-3 items-stretch gap-4">
                <div className="flex flex-col justify-between gap-3">
                  {nfcWc.map((slot) => (
                    <BracketSlotCard
                      key={slot.gameId}
                      slot={slot}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === slot.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  ))}
                </div>
                <div className="flex flex-col justify-around gap-4">
                  {nfcDiv.map((slot) => (
                    <BracketSlotCard
                      key={slot.gameId}
                      slot={slot}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === slot.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  ))}
                </div>
                <div className="flex flex-col justify-center">
                  {nfcConf && (
                    <BracketSlotCard
                      slot={nfcConf}
                      canEdit={data.canEdit && !lockState.isLocked}
                      isBracketLocked={lockState.isLocked}
                      isSaving={savingGameId === nfcConf.gameId}
                      playoffTeamsById={data.playoffTeamsById}
                      onPick={handlePick}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Column 4: Super Bowl centered vertically across both conferences */}
          <div className="flex flex-col justify-center">
            {superBowl && (
              <BracketSlotCard
                slot={superBowl}
                canEdit={data.canEdit && !lockState.isLocked}
                isBracketLocked={lockState.isLocked}
                isSaving={savingGameId === superBowl.gameId}
                playoffTeamsById={data.playoffTeamsById}
                onPick={handlePick}
              />
            )}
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
              {data.repickCount} {data.repickCount === 1 ? 'Matchup' : 'Matchups'} changed before
              Bracket Lock — re-pick highlighted slots when ready.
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
    </main>
  )
}

function BracketRouteComponent() {
  const data = Route.useLoaderData()
  const navigate = useNavigate({ from: Route.fullPath })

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
      onSelectPlayer={(playerId) => {
        void navigate({ search: { player: playerId } })
      }}
    />
  )
}
