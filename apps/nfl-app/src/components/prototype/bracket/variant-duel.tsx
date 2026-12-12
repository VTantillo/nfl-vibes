// PROTOTYPE (throwaway) — Variant A "Duel": your Bracket against one friend's,
// one fixed slot per row, aligned so differing projected Teams stay legible.
// Phone-first (two-up rows), desktop gets the same rows full width. Tapping a
// row opens the full Pick History for both Players on that slot.
import { useState } from 'react'

import { cn } from '@/lib/utils'

import {
  PLAYERS,
  ROUND_LABELS,
  SLOTS,
  currentOf,
  gradeOf,
  historyLabelOf,
  matchupOf,
  recordOf,
  repickCount,
  slotStatus,
  type PlayerId,
  type Round,
  type Slot,
  type SlotId,
  type VariantProps,
} from './data'
import {
  GradeMark,
  PhoneFrame,
  PlayerTag,
  RepickBadge,
  RevisionList,
  SceneBanner,
  SlotLabel,
  StateBadge,
  TeamChip,
} from './shared'

function DuelCell({
  viewerScene,
  playerId,
  slot,
  you,
}: {
  viewerScene: VariantProps['scene']
  playerId: PlayerId
  slot: Slot
  you: boolean
}) {
  const status = slotStatus(viewerScene, playerId, slot.id)
  const grade = gradeOf(viewerScene, playerId, slot.id)
  const [home, away] = matchupOf(viewerScene, playerId, slot.id)
  const current = currentOf(viewerScene.picks[playerId]?.[slot.id])

  return (
    <div
      className={cn(
        'min-w-0 rounded-lg border p-2',
        status.kind === 'needs-repick'
          ? 'border-amber-500/60 bg-amber-500/[0.06]'
          : 'border-border bg-card',
        you && 'border-foreground/25',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        {current ? (
          <span className="inline-flex items-center gap-1.5">
            <TeamChip team={current.team} />
            <GradeMark grade={grade} />
          </span>
        ) : status.kind === 'needs-repick' ? (
          <RepickBadge />
        ) : (
          <StateBadge label="Absent" />
        )}
        {you && (
          <span className="text-muted-foreground/50 text-[9px] font-bold tracking-widest uppercase">
            you
          </span>
        )}
      </div>
      <p className="text-muted-foreground/70 mt-1 flex items-center gap-1">
        <span className="font-mono text-[9px]">projected</span>
        <TeamChip team={home} size="sm" />
        <span className="text-[9px]">/</span>
        <TeamChip team={away} size="sm" />
      </p>
    </div>
  )
}

function DiffMarker({ same }: { same: boolean | null }) {
  return (
    <div className="flex w-8 shrink-0 items-center justify-center">
      <span
        className={cn(
          'size-5 rounded-full border text-center font-mono text-[10px] leading-[18px]',
          same === null
            ? 'border-border text-muted-foreground/40'
            : same
              ? 'border-emerald-600/40 text-emerald-600 dark:text-emerald-400'
              : 'border-amber-600/50 text-amber-700 dark:text-amber-400',
        )}
      >
        {same === null ? '·' : same ? '=' : '≠'}
      </span>
    </div>
  )
}

function SlotSheet({
  scene,
  viewer,
  opponent,
  slot,
  framed,
  onClose,
}: {
  scene: VariantProps['scene']
  viewer: PlayerId
  opponent: PlayerId
  slot: Slot
  framed: boolean
  onClose: () => void
}) {
  const actual = scene.actual[slot.id]
  const sidesOf = (playerId: PlayerId) => matchupOf(scene, playerId, slot.id)
  const block = (playerId: PlayerId) => {
    const player = PLAYERS.find((item) => item.id === playerId)
    const revisions = scene.picks[playerId]?.[slot.id] ?? []
    return (
      <div key={playerId} className="border-border rounded-lg border p-3">
        <div className="flex items-center justify-between gap-2">
          <PlayerTag player={player!} you={playerId === viewer} />
          <span className="inline-flex items-center gap-1.5">
            <TeamChip team={currentOf(revisions)?.team} />
            <GradeMark grade={gradeOf(scene, playerId, slot.id)} />
          </span>
        </div>
        <p className="text-muted-foreground/70 mt-1">
          <span className="font-mono text-[9px]">projected</span>
          <TeamChip team={sidesOf(playerId)[0]} size="sm" />
          <span className="text-[9px]">/</span>
          <TeamChip team={sidesOf(playerId)[1]} size="sm" />
        </p>
        <div className="mt-2">
          <RevisionList revisions={revisions} />
        </div>
        {revisions.length > 0 && historyLabelOf(revisions[revisions.length - 1]) === 'Current' && (
          <p className="text-muted-foreground/50 mt-1 text-[9px]">
            latest revision {revisions[revisions.length - 1].at}
          </p>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'z-40 flex flex-col rounded-t-2xl border-t-2 border-dashed border-amber-300 bg-background shadow-2xl',
        framed
          ? 'absolute inset-x-2 bottom-2 max-h-[70%]'
          : 'fixed bottom-6 left-1/2 max-h-[70%] w-[560px] -translate-x-1/2 rounded-2xl',
      )}
    >
      <div className="border-border flex items-start justify-between gap-3 border-b p-3">
        <div>
          <SlotLabel slot={slot} sub={slot.key} />
          {actual ? (
            <p className="mt-1 flex items-center gap-1">
              <TeamChip team={actual.home} />
              <span className="text-muted-foreground text-[10px]">vs</span>
              <TeamChip team={actual.away} />
              {actual.winner && (
                <span className="text-muted-foreground ml-1 text-[10px]">
                  final {actual.score} · won by <TeamChip team={actual.winner} size="sm" />
                </span>
              )}
            </p>
          ) : (
            <p className="text-muted-foreground/70 mt-1 text-[10px]">
              no actual Teams yet — sides above are each Player&rsquo;s Projected Matchup
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="border-border text-muted-foreground hover:bg-foreground/5 rounded-md border px-2 py-1 text-xs"
        >
          Close
        </button>
      </div>
      <div className="grid gap-2 overflow-y-auto p-3 sm:grid-cols-2">
        {block(viewer)}
        {block(opponent)}
      </div>
    </div>
  )
}

export function VariantDuel({ scene, viewer, viewport }: VariantProps) {
  const others = PLAYERS.filter((player) => player.id !== viewer)
  const [opponent, setOpponent] = useState<PlayerId>(others[0]!.id)
  const [openSlot, setOpenSlot] = useState<SlotId | null>(null)

  const viewerName = PLAYERS.find((player) => player.id === viewer)!.name
  const opponentName = PLAYERS.find((player) => player.id === opponent)!.name
  const disagreements = SLOTS.filter((slot) => {
    const mine = currentOf(scene.picks[viewer]?.[slot.id])?.team
    const theirs = currentOf(scene.picks[opponent]?.[slot.id])?.team
    return mine && theirs && mine !== theirs
  }).length

  const opponentContext =
    scene.key === 'done'
      ? `pts ${recordOf(scene, opponent).pts}`
      : repickCount(scene, opponent) > 0
        ? `owes ${repickCount(scene, opponent)} re-picks`
        : 'Bracket is set'

  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-40">
      <SceneBanner scene={scene} />
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs font-semibold">{viewerName}</span>
        <span className="text-muted-foreground text-[10px]">vs</span>
        <div className="flex gap-1 overflow-x-auto">
          {others.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() => setOpponent(player.id)}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-xs',
                player.id === opponent
                  ? 'border-foreground/40 bg-foreground text-background'
                  : 'border-border text-muted-foreground hover:bg-foreground/5',
              )}
            >
              {player.name}
            </button>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground mt-1.5 text-[11px]">
        {opponentName}: {opponentContext} · you disagree on {disagreements} of 13 slots · every Pick
        is League-visible, Locks only stop editing
      </p>

      {(['WC', 'DIV', 'CONF', 'SB'] as Round[]).map((round) => (
        <section key={round} className="mt-4">
          <div className="grid grid-cols-[1fr_2rem_1fr] items-center gap-1">
            <h3 className="text-muted-foreground/70 text-[10px] font-bold tracking-widest uppercase">
              {ROUND_LABELS[round]}
            </h3>
            <span />
            <h3 className="text-muted-foreground/70 text-right text-[10px] font-bold tracking-widest uppercase">
              {opponentName}
            </h3>
          </div>
          <div className="mt-1 space-y-1.5">
            {SLOTS.filter((slot) => slot.round === round).map((slot) => {
              const mine = currentOf(scene.picks[viewer]?.[slot.id])?.team
              const theirs = currentOf(scene.picks[opponent]?.[slot.id])?.team
              const same = mine && theirs ? mine === theirs : null
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setOpenSlot(openSlot === slot.id ? null : slot.id)}
                  className="w-full text-left"
                >
                  <div className="grid grid-cols-[1fr_2rem_1fr] items-stretch gap-1">
                    <DuelCell viewerScene={scene} playerId={viewer} slot={slot} you />
                    <DiffMarker same={same} />
                    <DuelCell viewerScene={scene} playerId={opponent} slot={slot} you={false} />
                  </div>
                  <div className="mt-0.5 pl-1">
                    <SlotLabel slot={slot} />
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      ))}

      <p className="text-muted-foreground/50 mt-6 text-center text-[10px]">
        tap any slot for both Players&rsquo; full Pick History
      </p>

      {openSlot && (
        <SlotSheet
          scene={scene}
          viewer={viewer}
          opponent={opponent}
          slot={SLOTS.find((slot) => slot.id === openSlot)!}
          framed={viewport === 'phone'}
          onClose={() => setOpenSlot(null)}
        />
      )}
    </div>
  )

  return viewport === 'phone' ? <PhoneFrame>{body}</PhoneFrame> : body
}
