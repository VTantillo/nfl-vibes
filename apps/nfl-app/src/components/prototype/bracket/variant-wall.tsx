// PROTOTYPE (throwaway) — Variant C "Wall": there is only ONE Bracket — the
// League's. Each fixed slot stacks every Player's Current Pick as grouped team
// chips with counts, so consensus and dissent read at a glance. "Me vs field"
// marks the slots where the viewer is against the plurality. Desktop draws
// the four-round wall; phone tabs through rounds. Tapping a slot opens every
// Player's full line for it.
import { useState } from 'react'

import { cn } from '@/lib/utils'

import {
  PLAYERS,
  ROUND_LABELS,
  SLOTS,
  currentOf,
  gradeOf,
  matchupOf,
  slotStatus,
  type PlayerId,
  type Round,
  type Slot,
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
  TeamChip,
} from './shared'

type SlotTally = {
  counts: { team: string; count: number; mine: boolean }[]
  absent: number
  needsRepick: PlayerId[]
}

function tallyOf(scene: VariantProps['scene'], viewer: PlayerId, slotId: string): SlotTally {
  const counts = new Map<string, { count: number; mine: boolean }>()
  let absent = 0
  const needsRepick: PlayerId[] = []
  for (const player of PLAYERS) {
    const current = currentOf(scene.picks[player.id]?.[slotId])
    if (current) {
      const entry = counts.get(current.team) ?? { count: 0, mine: false }
      entry.count += 1
      entry.mine = entry.mine || player.id === viewer
      counts.set(current.team, entry)
    } else if (slotStatus(scene, player.id, slotId).kind === 'needs-repick') {
      needsRepick.push(player.id)
    } else {
      absent += 1
    }
  }
  return {
    counts: [...counts.entries()]
      .map(([team, entry]) => ({ team, count: entry.count, mine: entry.mine }))
      .sort((a, b) => b.count - a.count || a.team.localeCompare(b.team)),
    absent,
    needsRepick,
  }
}

function WallCard({
  scene,
  viewer,
  slot,
  meVsField,
  onOpen,
}: {
  scene: VariantProps['scene']
  viewer: PlayerId
  slot: Slot
  meVsField: boolean
  onOpen: () => void
}) {
  const tally = tallyOf(scene, viewer, slot.id)
  const actual = scene.actual[slot.id]
  const maxCount = tally.counts[0]?.count ?? 0
  const leaders = new Set(tally.counts.filter((c) => c.count === maxCount).map((c) => c.team))
  const mine = currentOf(scene.picks[viewer]?.[slot.id])?.team
  const against = meVsField && mine !== undefined && !leaders.has(mine)

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'w-full rounded-xl border p-2.5 text-left transition-colors hover:bg-foreground/[0.03]',
        against ? 'border-amber-500/60 bg-amber-500/[0.05]' : 'border-border bg-card',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <SlotLabel slot={slot} sub={slot.key} />
        {actual && (
          <span className="bg-foreground/5 text-muted-foreground shrink-0 rounded-full px-1.5 py-px text-[9px] font-medium tracking-wide uppercase">
            actual
          </span>
        )}
      </div>
      <p className="mt-0.5 flex items-center gap-1">
        <TeamChip team={actual?.home ?? matchupOf(scene, viewer, slot.id)[0]} size="sm" />
        <span className="text-[9px]">/</span>
        <TeamChip team={actual?.away ?? matchupOf(scene, viewer, slot.id)[1]} size="sm" />
        {!actual && (
          <span className="text-muted-foreground/60 text-[9px]">
            {slot.round === 'WC' ? 'projected' : 'your projection'}
          </span>
        )}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {tally.counts.map((entry) => (
          <span
            key={entry.team}
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5',
              leaders.has(entry.team) && 'border-foreground/30 bg-foreground/[0.04]',
              entry.mine && 'ring-2 ring-foreground/40',
            )}
          >
            <TeamChip team={entry.team} size="sm" />
            <span className="text-muted-foreground font-mono text-[10px] font-bold">
              ×{entry.count}
            </span>
          </span>
        ))}
        {tally.absent > 0 && (
          <span className="border-foreground/10 text-muted-foreground/70 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px]">
            blank ×{tally.absent}
          </span>
        )}
      </div>
      {tally.needsRepick.length > 0 && (
        <p className="mt-1.5">
          <RepickBadge />
          <span className="text-muted-foreground/70 ml-1 text-[9px]">
            {tally.needsRepick
              .map((id) => PLAYERS.find((player) => player.id === id)?.name)
              .join(', ')}
          </span>
        </p>
      )}
      {against && (
        <p className="mt-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
          you&rsquo;re against the field here
        </p>
      )}
    </button>
  )
}

function WallSheet({
  scene,
  viewer,
  slot,
  framed,
  onClose,
}: {
  scene: VariantProps['scene']
  viewer: PlayerId
  slot: Slot
  framed: boolean
  onClose: () => void
}) {
  const actual = scene.actual[slot.id]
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
          <p className="mt-1 flex items-center gap-1">
            <TeamChip team={actual?.home} />
            <span className="text-muted-foreground text-[10px]">vs</span>
            <TeamChip team={actual?.away} />
            {actual?.winner && (
              <span className="text-muted-foreground ml-1 text-[10px]">
                final {actual.score} · won by <TeamChip team={actual.winner} size="sm" />
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="border-border text-muted-foreground hover:bg-foreground/5 rounded-md border px-2 py-1 text-xs"
        >
          Close
        </button>
      </div>
      <div className="space-y-1.5 overflow-y-auto p-3">
        {PLAYERS.map((player) => {
          const revisions = scene.picks[player.id]?.[slot.id] ?? []
          const current = currentOf(revisions)
          const [home, away] = matchupOf(scene, player.id, slot.id)
          return (
            <div
              key={player.id}
              className={cn(
                'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border p-2',
                player.id === viewer
                  ? 'border-foreground/25 bg-foreground/[0.03]'
                  : 'border-border',
              )}
            >
              <PlayerTag player={player} you={player.id === viewer} />
              <span className="inline-flex items-center gap-1.5">
                <TeamChip team={current?.team} />
                <GradeMark grade={gradeOf(scene, player.id, slot.id)} />
              </span>
              <span className="text-muted-foreground/60 flex items-center gap-1">
                <TeamChip team={home} size="sm" />
                <span className="text-[9px]">/</span>
                <TeamChip team={away} size="sm" />
              </span>
              <span className="ml-auto">
                <RevisionList revisions={revisions} />
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function VariantWall({ scene, viewer, viewport }: VariantProps) {
  const [meVsField, setMeVsField] = useState(false)
  const [phoneRound, setPhoneRound] = useState<Round>('WC')
  const [openSlot, setOpenSlot] = useState<Slot | null>(null)

  const rounds: Round[] = ['WC', 'DIV', 'CONF', 'SB']
  const columnRounds = viewport === 'phone' ? [phoneRound] : rounds

  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-40">
      <SceneBanner scene={scene} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">The League&rsquo;s Bracket</h3>
        <button
          type="button"
          onClick={() => setMeVsField(!meVsField)}
          className={cn(
            'rounded-full border px-2.5 py-1 text-xs',
            meVsField
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-400'
              : 'border-border text-muted-foreground hover:bg-foreground/5',
          )}
        >
          me vs field {meVsField ? 'on' : 'off'}
        </button>
        <span className="text-muted-foreground/60 text-[10px]">
          ring = your Pick · bold border = plurality
        </span>
      </div>

      {viewport === 'phone' && (
        <div className="mt-3 flex gap-1">
          {rounds.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setPhoneRound(option)}
              className={cn(
                'flex-1 rounded-full border px-2 py-1 text-xs',
                phoneRound === option
                  ? 'border-foreground/40 bg-foreground text-background'
                  : 'border-border text-muted-foreground',
              )}
            >
              {ROUND_LABELS[option]}
            </button>
          ))}
        </div>
      )}

      <div
        className={cn(
          viewport === 'phone'
            ? 'mt-3 space-y-2'
            : 'mt-3 grid grid-cols-[1fr_1fr_1fr_0.9fr] items-start gap-3',
        )}
      >
        {columnRounds.map((round) => (
          <div key={round} className="space-y-2">
            <h4 className="text-muted-foreground/70 text-[10px] font-bold tracking-widest uppercase">
              {ROUND_LABELS[round]}
            </h4>
            {SLOTS.filter((slot) => slot.round === round).map((slot) => (
              <WallCard
                key={slot.id}
                scene={scene}
                viewer={viewer}
                slot={slot}
                meVsField={meVsField}
                onOpen={() => setOpenSlot(openSlot?.id === slot.id ? null : slot)}
              />
            ))}
          </div>
        ))}
      </div>

      <p className="text-muted-foreground/50 mt-6 text-center text-[10px]">
        tap a slot for every Player&rsquo;s Pick and History on it
      </p>

      {openSlot && (
        <WallSheet
          scene={scene}
          viewer={viewer}
          slot={openSlot}
          framed={viewport === 'phone'}
          onClose={() => setOpenSlot(null)}
        />
      )}
    </div>
  )

  return viewport === 'phone' ? <PhoneFrame>{body}</PhoneFrame> : body
}
