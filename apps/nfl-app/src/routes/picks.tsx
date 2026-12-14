import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion'
import { Button } from '@ui-sdk/react/button'
import {
  createDrawerController,
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { Check, ChevronDown, Lock, RefreshCw, Users, X } from 'lucide-react'
import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'

import { AdminReplacedPencil } from '@/components/admin-replaced-pencil'
import { Kbd } from '@/components/ui/kbd'
import { readAuthCookie } from '@/lib/auth-cookie'
import { db } from '@/lib/db'
import {
  acknowledgeBlank,
  buildBulkSavePayload,
  clearDraftPick,
  createPicksDraft,
  selectDraftPick,
  summarizeDraft,
  togglePhoneDraftPick,
  undoAcknowledgeBlank,
  type DraftSummary,
  type PicksDraftState,
} from '@/lib/picks-draft'
import { cn } from '@/lib/utils'
import {
  loadWeeklyPicks,
  saveWeeklyPicks,
  type LeaguePlayerWeekPicks,
  type WeeklyPickGame,
  type WeeklyPickTeam,
  type WeeklyPickWeekSummary,
  type WeeklyPicksResult,
} from '@/lib/weekly-picks'

const picksSearchSchema = z.object({
  week: z.coerce.number().int().positive().optional().catch(undefined),
})

const loadPicksServerFn = createServerFn({ method: 'GET' })
  .validator((input: { week?: number }) =>
    z
      .object({
        week: z.number().int().positive().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    return loadWeeklyPicks(db, {
      authCookie: readAuthCookie(),
      week: data.week,
    })
  })

const savePicksServerFn = createServerFn({ method: 'POST' })
  .validator(
    (input: {
      week: number
      picks: Array<{
        gameId: string
        teamId: string | null
        expectedCurrentPickId: string | null
      }>
    }) =>
      z
        .object({
          week: z.number().int().positive(),
          picks: z.array(
            z.object({
              gameId: z.string().min(1),
              teamId: z.string().min(1).nullable(),
              expectedCurrentPickId: z.string().min(1).nullable(),
            }),
          ),
        })
        .parse(input),
  )
  .handler(async ({ data }) => {
    return saveWeeklyPicks(db, {
      authCookie: readAuthCookie(),
      week: data.week,
      picks: data.picks,
    })
  })

export const Route = createFileRoute('/picks')({
  validateSearch: picksSearchSchema,
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: async ({ deps }) => {
    return loadPicksServerFn({ data: { week: deps.week } })
  },
  component: WeeklyPicksRouteComponent,
})

type ReadyWeeklyPicksData = Extract<WeeklyPicksResult, { status: 'ready' }>

function formatCountdown(ms: number): string {
  if (ms <= 0) return 'Locked'
  const totalSeconds = Math.floor(ms / 1000)
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`
  return `${minutes}m ${seconds}s`
}

function subscribeClock(onTick: () => void): () => void {
  const id = setInterval(onTick, 1000)
  return () => clearInterval(id)
}

function getClientClockSecond(): number {
  return Math.floor(Date.now() / 1000) * 1000
}

function getServerClockSecond(): null {
  return null
}

function useLockCountdown(lockAt: number | null) {
  const nowMs = useSyncExternalStore(subscribeClock, getClientClockSecond, getServerClockSecond)

  if (lockAt === null || !Number.isFinite(lockAt)) {
    return { countdown: null, lockPassed: false, formattedLock: 'Schedule TBD' }
  }

  const lockMs = lockAt * 1000

  const formattedLock = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(lockMs))

  if (nowMs === null) {
    return { countdown: '—', lockPassed: false, formattedLock }
  }

  const remaining = lockMs - nowMs
  return {
    countdown: formatCountdown(remaining),
    lockPassed: remaining <= 0,
    formattedLock,
  }
}

function formatKickoff(kickoffAt: number | null): string {
  if (kickoffAt === null || !Number.isFinite(kickoffAt)) return 'TBD'
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(kickoffAt * 1000))
}

function formatSavedTime(epochSeconds: number | null): string | null {
  if (epochSeconds === null) return null
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(epochSeconds * 1000))
}

function weekOptionHint(summary: WeeklyPickWeekSummary): string {
  if (!summary.isEditable) {
    if (summary.editabilityReason === 'all_resulted') return 'Final'
    return 'Locked'
  }
  return `${summary.pickedCount}/${summary.totalGames} picked`
}

function DesktopTeamButton({
  team,
  selected,
  disabled,
  keyHint,
  isAdminReplaced = false,
  onChoose,
}: {
  team: WeeklyPickTeam
  selected: boolean
  disabled: boolean
  keyHint: string
  isAdminReplaced?: boolean
  onChoose: () => void
}) {
  return (
    <Button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onChoose}
      className={cn(
        'flex h-auto min-w-0 w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors',
        selected
          ? 'bg-primary text-primary-foreground'
          : 'bg-transparent text-foreground hover:bg-accent',
        disabled && 'cursor-not-allowed opacity-75',
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="w-9 shrink-0 font-mono text-xs font-bold">{team.id}</span>
        <span className="truncate text-sm font-medium">{team.shortName}</span>
        {isAdminReplaced && <AdminReplacedPencil />}
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center gap-2',
          selected ? 'text-primary-foreground/75' : 'text-muted-foreground',
        )}
      >
        <span className="font-mono text-[11px] tabular-nums">{team.record}</span>
        {!disabled && (
          <Kbd className={cn(selected && 'bg-primary-foreground/15 text-primary-foreground')}>
            {keyHint}
          </Kbd>
        )}
      </span>
    </Button>
  )
}

function PhoneTeamButton({
  team,
  selected,
  disabled,
  isAdminReplaced = false,
  onChoose,
}: {
  team: WeeklyPickTeam
  selected: boolean
  disabled: boolean
  isAdminReplaced?: boolean
  onChoose: () => void
}) {
  return (
    <Button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      onClick={onChoose}
      className={cn(
        'flex h-auto min-w-0 w-full items-center justify-between gap-1.5 px-2.5 py-2.5 text-left transition-colors',
        selected
          ? 'bg-primary text-primary-foreground'
          : 'bg-transparent text-foreground hover:bg-accent',
        disabled && 'cursor-not-allowed opacity-75',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="font-mono text-xs font-bold">{team.id}</span>
        <span className="truncate text-xs font-medium">{team.shortName}</span>
        {isAdminReplaced && <AdminReplacedPencil />}
      </span>
      <span
        className={cn(
          'shrink-0 font-mono text-[10px] tabular-nums',
          selected ? 'text-primary-foreground/75' : 'text-muted-foreground',
        )}
      >
        {team.record}
      </span>
    </Button>
  )
}

function SlipReviewBody({
  week,
  games,
  draft,
  summary,
  isEditable,
  countdown,
  formattedLock,
  lastSavedAt,
  isSaving,
  errorMessage,
  onPick,
  onLeaveBlank,
  onUndoBlank,
  onSave,
  onRefresh,
  onJumpToGame,
}: {
  week: number
  games: ReadonlyArray<WeeklyPickGame>
  draft: PicksDraftState
  summary: DraftSummary
  isEditable: boolean
  countdown: string | null
  formattedLock: string
  lastSavedAt: number | null
  isSaving: boolean
  errorMessage: string | null
  onPick: (gameId: string, teamId: string) => void
  onLeaveBlank: (gameId: string) => void
  onUndoBlank: (gameId: string) => void
  onSave: () => void
  onRefresh: () => void
  onJumpToGame?: (gameIndex: number) => void
}) {
  const totalGames = games.length
  const savedLabel = formatSavedTime(lastSavedAt)

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
            Week {week} slip
          </span>
          <span className="text-muted-foreground text-sm tabular-nums">
            <span className="text-foreground font-semibold">{summary.pickedCount}</span> /{' '}
            {totalGames}
            {summary.blankGames.length > 0 && ` · ${summary.blankGames.length} blank`}
          </span>
        </div>

        <progress
          aria-label={`Week ${week} picks progress`}
          value={summary.pickedCount}
          max={Math.max(totalGames, 1)}
          className="accent-primary mt-2.5 block h-1.5 w-full"
        />

        <p className="text-muted-foreground mt-2.5 flex items-center gap-1.5 text-xs tabular-nums">
          <Lock className="size-3.5 shrink-0" aria-hidden="true" />
          {isEditable ? (
            countdown ? (
              <span>
                Locks {formattedLock} · in{' '}
                <span className="text-foreground font-semibold">{countdown}</span>
              </span>
            ) : (
              <span>{formattedLock}</span>
            )
          ) : (
            <span>Locked ({formattedLock}) · Read-only</span>
          )}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="border-destructive/50 bg-destructive/10 text-destructive space-y-2 border p-3 text-xs"
        >
          <p>{errorMessage}</p>
          <Button
            type="button"
            onClick={onRefresh}
            className="border-destructive/40 bg-background text-foreground hover:bg-accent inline-flex h-auto items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Refresh Week {week}
          </Button>
        </div>
      )}

      {!isEditable ? (
        <p className="text-muted-foreground text-xs leading-relaxed">
          Week {week} is locked. Picks are read-only; blanks count as Absent Picks and are excluded
          from your accuracy denominator.
        </p>
      ) : (
        <>
          {summary.blankGames.length > 0 ? (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs leading-relaxed">
                {summary.blankGames.length} blank — pick each Game or leave it blank on purpose. An{' '}
                <span className="text-foreground font-medium">Absent Pick</span> earns no points and
                is excluded from your Record.
              </p>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
                {summary.blankGames.map((game) => {
                  const isAcknowledged = Boolean(draft.acknowledgedBlanks[game.gameId])
                  const gameIndex = games.findIndex((g) => g.gameId === game.gameId)
                  return (
                    <li
                      key={game.gameId}
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 border px-2.5 py-2 text-xs',
                        isAcknowledged
                          ? 'border-border bg-muted/40'
                          : 'border-dashed border-amber-500/70 bg-amber-500/5',
                      )}
                    >
                      {onJumpToGame ? (
                        <button
                          type="button"
                          onClick={() => onJumpToGame(gameIndex)}
                          className="text-muted-foreground hover:text-foreground w-20 shrink-0 text-left font-mono font-semibold tabular-nums"
                        >
                          {game.awayTeam.id} @ {game.homeTeam.id}
                        </button>
                      ) : (
                        <span className="text-muted-foreground w-20 shrink-0 font-mono font-semibold tabular-nums">
                          {game.awayTeam.id} @ {game.homeTeam.id}
                        </span>
                      )}

                      {isAcknowledged ? (
                        <>
                          <span className="text-muted-foreground text-[11px]">
                            Left blank · Absent
                          </span>
                          <Button
                            type="button"
                            onClick={() => onUndoBlank(game.gameId)}
                            className="text-muted-foreground hover:text-foreground ml-auto h-auto bg-transparent p-0 text-[11px] underline underline-offset-2"
                          >
                            Undo
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            aria-label={`Pick ${game.awayTeam.fullName}`}
                            onClick={() => onPick(game.gameId, game.awayTeam.id)}
                            className="border-border bg-background text-foreground hover:bg-accent h-auto border px-2 py-0.5 font-mono text-[11px] font-semibold"
                          >
                            {game.awayTeam.id}
                          </Button>
                          <Button
                            type="button"
                            aria-label={`Pick ${game.homeTeam.fullName}`}
                            onClick={() => onPick(game.gameId, game.homeTeam.id)}
                            className="border-border bg-background text-foreground hover:bg-accent h-auto border px-2 py-0.5 font-mono text-[11px] font-semibold"
                          >
                            {game.homeTeam.id}
                          </Button>
                          <Button
                            type="button"
                            onClick={() => onLeaveBlank(game.gameId)}
                            className="text-muted-foreground hover:text-foreground ml-auto h-auto bg-transparent p-0 text-[11px] font-medium underline underline-offset-2"
                          >
                            Leave blank
                          </Button>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">
              All {totalGames} Games picked — nothing left blank.
            </p>
          )}

          <div className="border-border border-t pt-3">
            <Button
              type="button"
              disabled={!summary.canSave || isSaving}
              onClick={onSave}
              className={cn(
                'h-auto w-full py-2.5 text-sm font-semibold tracking-wide uppercase transition-colors',
                summary.canSave && !isSaving
                  ? 'bg-primary text-primary-foreground hover:opacity-90'
                  : 'bg-muted text-muted-foreground cursor-not-allowed',
              )}
            >
              {isSaving
                ? 'Saving Picks…'
                : !summary.hasUnsavedChanges
                  ? 'All changes saved'
                  : summary.unsettledBlankGames.length > 0
                    ? `${summary.unsettledBlankGames.length} blank${summary.unsettledBlankGames.length === 1 ? '' : 's'} to review`
                    : `Save ${summary.changedCount} ${summary.changedCount === 1 ? 'Pick' : 'Picks'}${
                        summary.acknowledgedBlankCount > 0
                          ? ` · ${summary.acknowledgedBlankCount} blank`
                          : ''
                      }`}
            </Button>

            <p className="text-muted-foreground mt-2 text-center text-[11px]">
              {summary.hasUnsavedChanges
                ? `${summary.changedCount} unsaved change${summary.changedCount === 1 ? '' : 's'} in draft`
                : savedLabel
                  ? `Saved at ${savedLabel} — revise anytime before Lock.`
                  : 'Select winners to build your Week slip.'}
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function LeaguePicksSection({
  week,
  games,
  leaguePicks,
}: {
  week: number
  games: ReadonlyArray<WeeklyPickGame>
  leaguePicks: ReadonlyArray<LeaguePlayerWeekPicks>
}) {
  return (
    <section aria-label={`League Picks for Week ${week}`} className="mt-8">
      <Accordion aria-label="League Player Picks" className="w-full max-w-none">
        <AccordionItem
          value="league-picks"
          className="border-border bg-card text-card-foreground border"
        >
          <AccordionHeader className="m-0">
            <AccordionTrigger className="hover:bg-accent/40 flex h-auto w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors">
              <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] uppercase">
                <Users className="size-4 shrink-0" aria-hidden="true" />
                League Picks · Week {week} ({leaguePicks.length} Players)
              </span>
              <ChevronDown
                className="text-muted-foreground size-4 shrink-0 transition-transform duration-150 in-data-open:rotate-180"
                aria-hidden="true"
              />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="border-border border-t px-4 py-3.5">
            <p className="text-muted-foreground mb-3 text-xs">
              Picks are visible to the whole League before and after the Lock.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-border border-b text-left">
                    <th className="text-muted-foreground py-1.5 pr-3 font-mono font-semibold uppercase">
                      Matchup
                    </th>
                    {leaguePicks.map((player) => (
                      <th
                        key={player.playerId}
                        className="text-muted-foreground px-2 py-1.5 text-center font-mono font-semibold uppercase"
                      >
                        {player.displayName}
                        {player.isCurrentUser ? ' (you)' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-border/60 divide-y">
                  {games.map((game) => (
                    <tr key={game.gameId}>
                      <td className="text-muted-foreground py-1.5 pr-3 font-mono whitespace-nowrap tabular-nums">
                        {game.awayTeam.id} @ {game.homeTeam.id}
                      </td>
                      {leaguePicks.map((player) => {
                        const teamId = player.picksByGameId[game.gameId]
                        const isAdminReplaced = player.adminReplacedGameIds.includes(game.gameId)
                        return (
                          <td
                            key={player.playerId}
                            className="px-2 py-1.5 text-center font-mono font-semibold tabular-nums"
                          >
                            {teamId ? (
                              <span className="bg-muted text-foreground inline-flex min-w-11 items-center justify-center gap-1 px-1.5 py-0.5">
                                {teamId}
                                {isAdminReplaced && <AdminReplacedPencil />}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </section>
  )
}

function buildRevisionSignature(data: ReadyWeeklyPicksData): string {
  const revisions = data.games
    .map((g) => `${g.gameId}:${g.currentPick?.pickId ?? ''}:${g.currentPick?.teamId ?? ''}`)
    .join('|')
  return `${data.selectedWeek ?? ''}|${revisions}`
}

function WeeklyPicksView({
  data,
  onSelectWeek,
}: {
  data: ReadyWeeklyPicksData
  onSelectWeek: (week: number) => void
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<PicksDraftState>(() => createPicksDraft(data.games))
  const [lastSignature, setLastSignature] = useState(() => buildRevisionSignature(data))
  const [pendingWeek, setPendingWeek] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [slipDrawer] = useState(() => createDrawerController())
  const rowRefs = useRef<Array<HTMLDivElement | null>>([])

  const signature = buildRevisionSignature(data)
  if (signature !== lastSignature) {
    setLastSignature(signature)
    setDraft(createPicksDraft(data.games))
    setPendingWeek(null)
    setErrorMessage(null)
  }

  const { countdown, lockPassed, formattedLock } = useLockCountdown(data.lockAt)
  const isEditable = data.isEditable && !lockPassed

  const summary = useMemo(() => summarizeDraft(draft, data.games), [draft, data.games])

  const weekItems = useMemo(
    () =>
      data.weeks.map((w) => ({
        value: String(w.week),
        label: `Week ${w.week}`,
      })),
    [data.weeks],
  )

  const activeWeekValue =
    pendingWeek !== null && data.weeks.some((w) => String(w.week) === pendingWeek)
      ? pendingWeek
      : data.selectedWeek !== null
        ? String(data.selectedWeek)
        : null

  const handleSelectPick = (gameId: string, teamId: string) => {
    if (!isEditable) return
    setErrorMessage(null)
    setDraft((prev) => selectDraftPick(prev, gameId, teamId))
  }

  const handleClearPick = (gameId: string) => {
    if (!isEditable) return
    setErrorMessage(null)
    setDraft((prev) => clearDraftPick(prev, gameId))
  }

  const handlePhoneToggle = (gameId: string, teamId: string) => {
    if (!isEditable) return
    setErrorMessage(null)
    setDraft((prev) => togglePhoneDraftPick(prev, gameId, teamId))
  }

  const handleRowKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    index: number,
    game: WeeklyPickGame,
  ) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      rowRefs.current[Math.min(index + 1, data.games.length - 1)]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      rowRefs.current[Math.max(index - 1, 0)]?.focus()
    } else if (isEditable && event.key === '1') {
      event.preventDefault()
      handleSelectPick(game.gameId, game.awayTeam.id)
    } else if (isEditable && event.key === '2') {
      event.preventDefault()
      handleSelectPick(game.gameId, game.homeTeam.id)
    } else if (isEditable && (event.key === '0' || event.key === 'Backspace')) {
      event.preventDefault()
      handleClearPick(game.gameId)
    }
  }

  const handleSave = async () => {
    if (!isEditable || data.selectedWeek === null || !summary.canSave || isSaving) return
    const payload = buildBulkSavePayload(draft, data.games)
    if (payload.length === 0) return

    setIsSaving(true)
    setErrorMessage(null)
    try {
      const result = await savePicksServerFn({
        data: {
          week: data.selectedWeek,
          picks: payload,
        },
      })

      if (result.status === 'saved') {
        slipDrawer.close()
        await router.invalidate()
      } else if (result.status === 'conflict') {
        setErrorMessage(result.message)
      } else if (result.status === 'locked') {
        setErrorMessage(result.message)
        await router.invalidate()
      } else if (result.status === 'invalid') {
        setErrorMessage(result.message)
      } else {
        setErrorMessage('You must be signed in to save Picks.')
      }
    } catch {
      setErrorMessage('Could not save Picks. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRefresh = () => {
    setErrorMessage(null)
    void router.invalidate()
  }

  const selectedWeek = data.selectedWeek ?? 1

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:pb-10">
      <header className="border-border bg-card text-card-foreground border p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.16em] uppercase">
              {data.season ? `${data.season} Season` : 'League'} · {data.leagueName}
            </p>
            <h1 className="text-foreground mt-1 text-2xl font-black tracking-tight uppercase sm:text-3xl">
              Week {selectedWeek} Picks
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {data.weeks.length > 0 && (
              <Field className="flex flex-row items-center gap-2">
                <FieldLabel className="text-muted-foreground font-mono text-xs font-semibold tracking-[0.12em] uppercase">
                  Week
                </FieldLabel>
                <Select
                  items={weekItems}
                  value={activeWeekValue}
                  onValueChange={(next) => {
                    if (!next) return
                    const parsed = Number(next)
                    if (Number.isInteger(parsed)) {
                      setPendingWeek(next)
                      onSelectWeek(parsed)
                    }
                  }}
                >
                  <SelectTrigger className="border-input bg-background text-foreground inline-flex h-9 min-w-36 items-center justify-between gap-2 border px-3 text-xs font-semibold">
                    <SelectValue />
                    <ChevronDown
                      className="text-muted-foreground size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </SelectTrigger>
                  <SelectContent className="border-border bg-popover text-popover-foreground z-50 max-h-72 overflow-y-auto border p-1 shadow-md">
                    {data.weeks.map((w) => (
                      <SelectItem
                        key={w.week}
                        value={String(w.week)}
                        label={`Week ${w.week}`}
                        className="data-highlighted:bg-accent data-highlighted:text-accent-foreground flex cursor-default items-center justify-between gap-3 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-medium">
                          Week {w.week}
                          {w.week === data.currentWeek ? ' (Current)' : ''}
                        </span>
                        <span className="text-muted-foreground flex items-center gap-1.5 text-[11px] tabular-nums">
                          <span>{weekOptionHint(w)}</span>
                          <SelectItemIndicator>
                            <Check className="size-3.5" aria-hidden="true" />
                          </SelectItemIndicator>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          </div>
        </div>

        <div className="border-border text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs tabular-nums">
          <span className="flex items-center gap-1.5">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            {isEditable ? (
              countdown ? (
                <>
                  Locks {formattedLock} · in{' '}
                  <span className="text-foreground font-semibold">{countdown}</span>
                </>
              ) : (
                formattedLock
              )
            ) : (
              <span>Locked · Read-only ({formattedLock})</span>
            )}
          </span>
          <span>
            <span className="text-foreground font-semibold">{summary.pickedCount}</span> /{' '}
            {data.games.length} picked
            {summary.blankGames.length > 0 ? ` · ${summary.blankGames.length} blank` : ''}
          </span>
        </div>
      </header>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section aria-label={`Week ${selectedWeek} Games`}>
          {data.games.length === 0 ? (
            <p className="border-border bg-card text-muted-foreground border p-6 text-sm">
              No Games scheduled for Week {selectedWeek}.
            </p>
          ) : (
            <>
              <div className="hidden space-y-1.5 lg:block">
                {data.games.map((game, index) => {
                  const chosen = draft.choices[game.gameId]
                  const persisted = draft.persisted[game.gameId]
                  const rowStatus = chosen
                    ? persisted && persisted.teamId === chosen
                      ? 'saved'
                      : 'draft'
                    : null
                  return (
                    <div
                      key={game.gameId}
                      ref={(el) => {
                        rowRefs.current[index] = el
                      }}
                      tabIndex={0}
                      onKeyDown={(e) => handleRowKeyDown(e, index, game)}
                      aria-label={`${game.awayTeam.fullName} at ${game.homeTeam.fullName}`}
                      className={cn(
                        'border-border bg-card focus-visible:outline-ring grid grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)] items-stretch gap-1 border p-1 focus-visible:outline-2 focus-visible:outline-offset-2',
                        !isEditable && 'opacity-80',
                      )}
                    >
                      <DesktopTeamButton
                        team={game.awayTeam}
                        selected={chosen === game.awayTeam.id}
                        disabled={!isEditable}
                        keyHint="1"
                        isAdminReplaced={
                          chosen === game.awayTeam.id &&
                          game.currentPick?.teamId === game.awayTeam.id &&
                          game.currentPick.isAdminReplaced
                        }
                        onChoose={() => handleSelectPick(game.gameId, game.awayTeam.id)}
                      />
                      <div className="text-muted-foreground flex flex-col items-center justify-center px-1 text-center font-mono text-[10px] leading-tight uppercase tabular-nums">
                        {game.result ? (
                          <span className="text-foreground font-semibold">
                            {game.result.awayScore}–{game.result.homeScore}
                          </span>
                        ) : (
                          <span>{formatKickoff(game.kickoffAt)}</span>
                        )}
                        <span className="font-bold">@</span>
                        {rowStatus && (
                          <span className="text-[9px] tracking-wider opacity-75">{rowStatus}</span>
                        )}
                      </div>
                      <DesktopTeamButton
                        team={game.homeTeam}
                        selected={chosen === game.homeTeam.id}
                        disabled={!isEditable}
                        keyHint="2"
                        isAdminReplaced={
                          chosen === game.homeTeam.id &&
                          game.currentPick?.teamId === game.homeTeam.id &&
                          game.currentPick.isAdminReplaced
                        }
                        onChoose={() => handleSelectPick(game.gameId, game.homeTeam.id)}
                      />
                    </div>
                  )
                })}
              </div>

              <div className="space-y-1.5 lg:hidden">
                {data.games.map((game) => {
                  const chosen = draft.choices[game.gameId]
                  const persisted = draft.persisted[game.gameId]
                  const rowStatus = chosen
                    ? persisted && persisted.teamId === chosen
                      ? 'saved'
                      : 'draft'
                    : null
                  return (
                    <div
                      key={game.gameId}
                      className={cn(
                        'border-border bg-card grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)] items-stretch gap-1 border p-1',
                        !isEditable && 'opacity-80',
                      )}
                    >
                      <PhoneTeamButton
                        team={game.awayTeam}
                        selected={chosen === game.awayTeam.id}
                        disabled={!isEditable}
                        isAdminReplaced={
                          chosen === game.awayTeam.id &&
                          game.currentPick?.teamId === game.awayTeam.id &&
                          game.currentPick.isAdminReplaced
                        }
                        onChoose={() => handlePhoneToggle(game.gameId, game.awayTeam.id)}
                      />
                      <div className="text-muted-foreground flex flex-col items-center justify-center text-center font-mono text-[9px] leading-tight uppercase tabular-nums">
                        {game.result ? (
                          <span className="text-foreground font-semibold">
                            {game.result.awayScore}–{game.result.homeScore}
                          </span>
                        ) : (
                          <span>{formatKickoff(game.kickoffAt)}</span>
                        )}
                        <span className="font-bold">@</span>
                        {rowStatus && (
                          <span className="text-[8px] tracking-wider opacity-75">{rowStatus}</span>
                        )}
                      </div>
                      <PhoneTeamButton
                        team={game.homeTeam}
                        selected={chosen === game.homeTeam.id}
                        disabled={!isEditable}
                        isAdminReplaced={
                          chosen === game.homeTeam.id &&
                          game.currentPick?.teamId === game.homeTeam.id &&
                          game.currentPick.isAdminReplaced
                        }
                        onChoose={() => handlePhoneToggle(game.gameId, game.homeTeam.id)}
                      />
                    </div>
                  )
                })}
              </div>
            </>
          )}

          <LeaguePicksSection
            week={selectedWeek}
            games={data.games}
            leaguePicks={data.leaguePicks}
          />
        </section>

        <aside className="hidden h-fit lg:sticky lg:top-4 lg:block">
          <div className="border-border bg-card text-card-foreground border p-4">
            <SlipReviewBody
              week={selectedWeek}
              games={data.games}
              draft={draft}
              summary={summary}
              isEditable={isEditable}
              countdown={countdown}
              formattedLock={formattedLock}
              lastSavedAt={data.lastSavedAt}
              isSaving={isSaving}
              errorMessage={errorMessage}
              onPick={handleSelectPick}
              onLeaveBlank={(id) => setDraft((prev) => acknowledgeBlank(prev, id))}
              onUndoBlank={(id) => setDraft((prev) => undoAcknowledgeBlank(prev, id))}
              onSave={() => void handleSave()}
              onRefresh={handleRefresh}
              onJumpToGame={(gameIndex) => rowRefs.current[gameIndex]?.focus()}
            />
          </div>

          {isEditable && (
            <p className="text-muted-foreground mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> move · <Kbd>1</Kbd> away · <Kbd>2</Kbd> home · <Kbd>0</Kbd> clear unsaved
            </p>
          )}
        </aside>
      </div>

      <div className="lg:hidden">
        <div className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-20 border-t px-4 py-3 backdrop-blur">
          <DrawerTrigger
            controller={slipDrawer}
            className="flex h-auto w-full items-center justify-between gap-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="text-foreground block text-sm font-semibold tabular-nums">
                {summary.pickedCount} / {data.games.length} picked
                {summary.blankGames.length > 0 && (
                  <span className="text-muted-foreground font-normal">
                    {' '}
                    · {summary.blankGames.length} blank
                  </span>
                )}
              </span>
              <span className="text-muted-foreground block text-[11px]">
                {!isEditable
                  ? `Week ${selectedWeek} locked · read-only`
                  : summary.hasUnsavedChanges
                    ? `${summary.changedCount} unsaved — tap to review & save`
                    : 'Tap to inspect slip'}
              </span>
            </span>
            <span
              className={cn(
                'shrink-0 px-4 py-2 text-xs font-semibold tracking-wide uppercase',
                isEditable && summary.hasUnsavedChanges
                  ? 'bg-primary text-primary-foreground'
                  : 'border-border text-foreground border',
              )}
            >
              {!isEditable ? 'Locked' : summary.hasUnsavedChanges ? 'Review & save' : 'Slip'}
            </span>
          </DrawerTrigger>
        </div>

        <Drawer controller={slipDrawer} side="bottom">
          <DrawerBackdrop className="bg-black/45" />
          <DrawerContent
            keepMounted
            initialFocus="content"
            className="border-border bg-card text-card-foreground flex max-h-[85dvh] w-full flex-col border-t shadow-2xl"
          >
            <div
              className="bg-muted-foreground/30 mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full"
              aria-hidden="true"
            />
            <div className="border-border flex items-start justify-between gap-3 border-b px-4 pt-3 pb-3">
              <div className="min-w-0">
                <DrawerTitle className="font-heading text-lg font-bold">
                  Week {selectedWeek} slip
                </DrawerTitle>
                <DrawerDescription className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                  {summary.pickedCount} / {data.games.length} picked ·{' '}
                  {isEditable ? `Locks ${formattedLock}` : 'Locked · Read-only'}
                </DrawerDescription>
              </div>
              <DrawerClose
                aria-label="Close slip"
                className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 shrink-0 place-items-center"
              >
                <X className="size-4" aria-hidden="true" />
              </DrawerClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
              <SlipReviewBody
                week={selectedWeek}
                games={data.games}
                draft={draft}
                summary={summary}
                isEditable={isEditable}
                countdown={countdown}
                formattedLock={formattedLock}
                lastSavedAt={data.lastSavedAt}
                isSaving={isSaving}
                errorMessage={errorMessage}
                onPick={handleSelectPick}
                onLeaveBlank={(id) => setDraft((prev) => acknowledgeBlank(prev, id))}
                onUndoBlank={(id) => setDraft((prev) => undoAcknowledgeBlank(prev, id))}
                onSave={() => void handleSave()}
                onRefresh={handleRefresh}
              />
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </main>
  )
}

function WeeklyPicksRouteComponent() {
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
            Open your personal Invite Link from your League&apos;s Owner to make Picks on this
            browser.
          </p>
        </section>
      </main>
    )
  }

  return (
    <WeeklyPicksView
      data={data}
      onSelectWeek={(week) => {
        void navigate({ search: { week } })
      }}
    />
  )
}
