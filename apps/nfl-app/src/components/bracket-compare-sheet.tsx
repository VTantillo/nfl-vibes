import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  type DrawerController,
} from '@ui-sdk/react/drawer'
import { ArrowRight, Check, History, Pencil, X } from 'lucide-react'

import type {
  BracketPickOutcomeKind,
  BracketPlayer,
  BracketSlotRepickNotice,
  BracketSlotView,
  BracketTeamSlot,
  PickRevisionEntry,
} from '@/lib/bracket'
import { formatPickHistoryTimestamp } from '@/lib/pick-history'
import { cn } from '@/lib/utils'

function GradeGlyph({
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
        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400"
      >
        <Check className="size-3.5 shrink-0" aria-hidden="true" />
      </span>
    )
  }
  if (outcomeKind === 'loss') {
    return (
      <span
        aria-label="Missed pick"
        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-rose-700 dark:text-rose-400"
      >
        <X className="size-3.5 shrink-0" aria-hidden="true" />
      </span>
    )
  }
  if (outcomeKind === 'absent' || (isBracketLocked && outcomeKind === 'unpicked')) {
    return (
      <span aria-label="Absent pick" className="text-muted-foreground font-mono text-xs">
        –
      </span>
    )
  }
  return null
}

function RevisionBadge({
  label,
  isAdministratorAction,
}: {
  label: PickRevisionEntry['label']
  isAdministratorAction: boolean
}) {
  const tone =
    label === 'Current'
      ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
      : label === 'Matchup changed'
        ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300'
        : label === 'Administrator replaced'
          ? 'border-foreground/30 bg-muted text-foreground'
          : 'border-border bg-muted/60 text-muted-foreground'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 border px-1.5 py-px font-mono text-[9px] font-semibold tracking-wider uppercase',
        tone,
      )}
    >
      {isAdministratorAction && <Pencil className="size-2.5 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  )
}

function PickRevisionTimeline({
  revisions,
  playoffTeamsById,
  isBracketLocked,
}: {
  revisions: ReadonlyArray<PickRevisionEntry>
  playoffTeamsById: Record<string, BracketTeamSlot>
  isBracketLocked: boolean
}) {
  if (revisions.length === 0) {
    return (
      <p className="text-muted-foreground font-mono text-[11px]">
        {isBracketLocked ? 'No Pick recorded — Absent.' : 'No Pick recorded yet.'}
      </p>
    )
  }

  return (
    <ol className="space-y-1.5" aria-label="Pick History revisions">
      {revisions.map((rev) => {
        const teamMeta = playoffTeamsById[rev.teamId]
        return (
          <li
            key={rev.pickId}
            className="border-border/70 bg-background/60 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border px-2 py-1.5 text-xs"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'font-mono font-bold',
                  rev.isCurrent ? 'text-foreground' : 'text-muted-foreground line-through',
                )}
              >
                {rev.teamId}
              </span>
              {teamMeta && (
                <span
                  className={cn(
                    'text-[11px]',
                    rev.isCurrent ? 'text-muted-foreground' : 'text-muted-foreground/70',
                  )}
                >
                  {teamMeta.shortName}
                </span>
              )}
              {rev.replacedByTeamId && (
                <span className="text-muted-foreground inline-flex items-center gap-0.5 font-mono text-[10px]">
                  <ArrowRight className="size-3" aria-hidden="true" />
                  {rev.replacedByTeamId}
                </span>
              )}
              <RevisionBadge label={rev.label} isAdministratorAction={rev.isAdministratorAction} />
            </div>
            <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
              {formatPickHistoryTimestamp(rev.invalidatedAt ?? rev.createdAt)}
            </span>
            {rev.friendlyReason && (
              <p className="text-muted-foreground basis-full text-[11px]">{rev.friendlyReason}</p>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function PlayerHistoryCard({
  displayName,
  isViewer,
  currentTeamId,
  outcomeKind,
  needsRepick,
  pickHistory,
  playoffTeamsById,
  isBracketLocked,
}: {
  displayName: string
  isViewer: boolean
  currentTeamId: string | null
  outcomeKind: BracketPickOutcomeKind
  needsRepick: BracketSlotRepickNotice | null
  pickHistory: ReadonlyArray<PickRevisionEntry>
  playoffTeamsById: Record<string, BracketTeamSlot>
  isBracketLocked: boolean
}) {
  const currentMeta = currentTeamId ? playoffTeamsById[currentTeamId] : null

  return (
    <section
      aria-label={`${displayName} Pick History`}
      className={cn(
        'border-border bg-card flex flex-col gap-2.5 border p-3',
        isViewer && 'border-foreground/30',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <h3 className="text-foreground truncate text-sm font-bold">{displayName}</h3>
          {isViewer && (
            <span className="border-border bg-muted text-muted-foreground border px-1 py-px font-mono text-[9px] font-semibold uppercase">
              You
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {currentTeamId ? (
            <span className="text-foreground font-mono text-xs font-bold">
              {currentTeamId}
              {currentMeta ? ` ${currentMeta.shortName}` : ''}
            </span>
          ) : needsRepick && !isBracketLocked ? (
            <span className="border border-amber-500/50 bg-amber-500/10 px-1.5 py-px font-mono text-[9px] font-bold text-amber-800 uppercase dark:text-amber-300">
              Re-pick
            </span>
          ) : (
            <span className="text-muted-foreground font-mono text-[11px]">
              {isBracketLocked ? 'Absent' : 'Unpicked'}
            </span>
          )}
          <GradeGlyph outcomeKind={outcomeKind} isBracketLocked={isBracketLocked} />
        </div>
      </div>

      <PickRevisionTimeline
        revisions={pickHistory}
        playoffTeamsById={playoffTeamsById}
        isBracketLocked={isBracketLocked}
      />
    </section>
  )
}

export function BracketSlotHistoryDrawer({
  controller,
  mode,
  slotsByGameId,
  targetPlayer,
  opponentPlayer,
  playoffTeamsById,
  isBracketLocked,
}: {
  controller: DrawerController<string>
  mode: 'duel' | 'league'
  slotsByGameId: Map<string, BracketSlotView>
  targetPlayer: BracketPlayer
  opponentPlayer: BracketPlayer | null
  playoffTeamsById: Record<string, BracketTeamSlot>
  isBracketLocked: boolean
}) {
  return (
    <Drawer controller={controller} side="bottom">
      <DrawerBackdrop className="bg-black/45" />
      <DrawerContent<string>
        keepMounted
        initialFocus="content"
        className="border-border bg-card text-card-foreground mx-auto flex max-h-[82dvh] w-full max-w-3xl flex-col border-t shadow-2xl sm:border-x"
      >
        {(state) => {
          const slot = state.payload ? slotsByGameId.get(state.payload) : undefined
          const awayLabel = slot?.awayTeam
            ? `${slot.awayTeam.seed > 0 ? `#${slot.awayTeam.seed} ` : ''}${slot.awayTeam.teamId}`
            : 'TBD'
          const homeLabel = slot?.homeTeam
            ? `${slot.homeTeam.seed > 0 ? `#${slot.homeTeam.seed} ` : ''}${slot.homeTeam.teamId}`
            : 'TBD'

          return (
            <>
              <div
                className="bg-muted-foreground/30 mx-auto mt-2.5 h-1 w-10 shrink-0"
                aria-hidden="true"
              />
              <div className="border-border flex items-start justify-between gap-3 border-b px-4 pt-3 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <History
                      className="text-muted-foreground size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <DrawerTitle className="truncate font-mono text-sm font-bold tracking-wide uppercase">
                      {slot ? slot.label : 'Slot Pick History'}
                    </DrawerTitle>
                  </div>
                  <DrawerDescription className="text-muted-foreground mt-1 text-xs">
                    {slot ? (
                      slot.result ? (
                        <>
                          Final: {awayLabel} {slot.result.awayScore} – {slot.result.homeScore}{' '}
                          {homeLabel}
                          {slot.result.winningTeamId
                            ? ` · Winner: ${slot.result.winningTeamId}`
                            : ' · Tie'}
                        </>
                      ) : (
                        <>
                          {targetPlayer.isCurrentUser
                            ? 'Your rail'
                            : `${targetPlayer.displayName}'s rail`}
                          : {awayLabel} {slot.isNeutralSite ? 'vs' : '@'} {homeLabel}
                          {slot.awayTeamSource === 'actual' && slot.homeTeamSource === 'actual'
                            ? ' (actual matchup)'
                            : ' (projected path)'}
                        </>
                      )
                    ) : (
                      'Inspect Current and Invalidated Pick History for this postseason slot.'
                    )}
                  </DrawerDescription>
                </div>
                <DrawerClose
                  aria-label="Close slot Pick History"
                  className="border-border text-muted-foreground hover:bg-accent hover:text-foreground grid size-8 shrink-0 place-items-center border"
                >
                  <X className="size-4" aria-hidden="true" />
                </DrawerClose>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {state.open && slot && (
                  <>
                    {mode === 'duel' ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <PlayerHistoryCard
                          displayName={targetPlayer.displayName}
                          isViewer={targetPlayer.isCurrentUser}
                          currentTeamId={slot.currentPick?.teamId ?? null}
                          outcomeKind={slot.outcomeKind}
                          needsRepick={slot.needsRepick}
                          pickHistory={slot.pickHistory}
                          playoffTeamsById={playoffTeamsById}
                          isBracketLocked={isBracketLocked}
                        />
                        {opponentPlayer && slot.duelOpponent && (
                          <PlayerHistoryCard
                            displayName={opponentPlayer.displayName}
                            isViewer={opponentPlayer.isCurrentUser}
                            currentTeamId={slot.duelOpponent.currentPick?.teamId ?? null}
                            outcomeKind={slot.duelOpponent.outcomeKind}
                            needsRepick={slot.duelOpponent.needsRepick}
                            pickHistory={slot.duelOpponent.pickHistory}
                            playoffTeamsById={playoffTeamsById}
                            isBracketLocked={isBracketLocked}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-xs">
                          <span className="text-muted-foreground font-mono text-[10px] font-semibold tracking-wider uppercase">
                            League breakdown ({slot.leagueBreakdown.pickedPlayerCount}/
                            {slot.leagueBreakdown.playerPicks.length} picked)
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {slot.leagueBreakdown.teamCounts.map((tc) => (
                              <span
                                key={tc.teamId}
                                className={cn(
                                  'border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                                  tc.isPlurality
                                    ? 'border-primary/60 bg-primary/10 text-foreground'
                                    : 'border-border bg-background text-muted-foreground',
                                )}
                              >
                                {tc.teamId} {tc.count}
                                {tc.isPlurality
                                  ? slot.leagueBreakdown.hasPluralityTie
                                    ? ' · Tied'
                                    : ' · Plurality'
                                  : ''}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          {slot.leagueBreakdown.playerPicks.map((entry) => (
                            <PlayerHistoryCard
                              key={entry.playerId}
                              displayName={entry.displayName}
                              isViewer={entry.isCurrentUser}
                              currentTeamId={entry.currentPick?.teamId ?? null}
                              outcomeKind={entry.outcomeKind}
                              needsRepick={entry.needsRepick}
                              pickHistory={entry.pickHistory}
                              playoffTeamsById={playoffTeamsById}
                              isBracketLocked={isBracketLocked}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )
        }}
      </DrawerContent>
    </Drawer>
  )
}
