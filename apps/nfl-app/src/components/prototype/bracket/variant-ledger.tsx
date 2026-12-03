// PROTOTYPE (throwaway) — Variant B "Ledger": the 13 fixed postseason slots
// as rows, every Player as a column. Desktop-first (the surface reads like a
// scorecard); the first column stays pinned so the fixed slot identity — the
// structural key — is always visible while projected Teams differ per cell.
// Tapping a row expands the whole League's Pick History for that slot.
import { Fragment, useState } from 'react'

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
  type SlotId,
  type VariantProps,
} from './data'
import {
  GradeMark,
  PhoneFrame,
  PlayerTag,
  RecordChip,
  RevisionList,
  SceneBanner,
  StateBadge,
  TeamChip,
} from './shared'

type RoundFilter = Round | 'ALL'

function LedgerCell({
  scene,
  playerId,
  slotId,
  you,
}: {
  scene: VariantProps['scene']
  playerId: PlayerId
  slotId: SlotId
  you: boolean
}) {
  const status = slotStatus(scene, playerId, slotId)
  const current = currentOf(scene.picks[playerId]?.[slotId])
  const grade = gradeOf(scene, playerId, slotId)

  return (
    <td
      className={cn(
        'border-l border-border px-2 py-1.5 align-top',
        status.kind === 'needs-repick' && 'bg-amber-500/[0.07]',
        status.kind === 'absent' && 'bg-foreground/[0.02]',
        you && 'bg-foreground/[0.04]',
      )}
    >
      <div className="flex items-center gap-1.5">
        {current ? (
          <TeamChip team={current.team} />
        ) : status.kind === 'needs-repick' ? (
          <StateBadge label="Matchup changed" />
        ) : (
          <span className="font-mono text-[11px] text-muted-foreground/40">–</span>
        )}
        <GradeMark grade={grade} />
      </div>
      {status.kind === 'needs-repick' && (
        <p className="text-[9px] text-amber-700/80 dark:text-amber-400/80">pick again</p>
      )}
    </td>
  )
}

export function VariantLedger({ scene, viewer, viewport }: VariantProps) {
  const [round, setRound] = useState<RoundFilter>('ALL')
  const [openSlot, setOpenSlot] = useState<SlotId | null>(null)

  // Viewer's column first, then the League's display order.
  const columns = [
    ...PLAYERS.filter((player) => player.id === viewer),
    ...PLAYERS.filter((player) => player.id !== viewer),
  ]

  const scramblers = PLAYERS.filter((player) => repickCount(scene, player.id) > 0)
  const visibleSlots = SLOTS.filter((slot) => round === 'ALL' || slot.round === round)

  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-40">
      <SceneBanner scene={scene} />

      {scramblers.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2">
          <p className="text-xs text-amber-800 dark:text-amber-300">
            {scramblers.map((player) => (
              <span key={player.id}>
                <strong>{player.name}</strong> owes {repickCount(scene, player.id)} re-picks before
                the Bracket Lock ·{' '}
              </span>
            ))}
            invalid Picks left blank are Absent, not losses
          </p>
        </div>
      )}

      <div className="mt-3 flex items-center gap-1">
        {(['ALL', 'WC', 'DIV', 'CONF', 'SB'] as RoundFilter[]).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setRound(option)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs',
              round === option
                ? 'border-foreground/40 bg-foreground text-background'
                : 'border-border text-muted-foreground hover:bg-foreground/5',
            )}
          >
            {option === 'ALL' ? 'All rounds' : ROUND_LABELS[option]}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-muted-foreground/60">
          fixed slot keys never change · Teams inside them do
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-[150px] bg-background p-2 text-left text-[10px] font-bold tracking-widest text-muted-foreground/70 uppercase">
                Slot
              </th>
              {columns.map((player) => {
                const record = recordOf(scene, player.id)
                const owes = repickCount(scene, player.id)
                return (
                  <th
                    key={player.id}
                    className={cn(
                      'border-l border-border p-2 text-left align-top',
                      player.id === viewer && 'bg-foreground/[0.04]',
                    )}
                  >
                    <PlayerTag player={player} you={player.id === viewer} />
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      {scene.key === 'done' ? (
                        <>
                          <span className="font-mono text-[11px] font-bold">
                            {record.pts} pts
                          </span>
                          <RecordChip record={record} />
                        </>
                      ) : owes > 0 ? (
                        <StateBadge label="Matchup changed" />
                      ) : (
                        <span className="text-[10px] text-muted-foreground/60">set</span>
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visibleSlots.map((slot) => {
              const actual = scene.actual[slot.id]
              const open = openSlot === slot.id
              return (
                <Fragment key={slot.id}>
                  <tr
                    className={cn('border-t border-border', open && 'bg-foreground/[0.03]')}
                  >
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-t border-border bg-background p-2 text-left align-top font-normal"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenSlot(open ? null : slot.id)}
                        className="text-left"
                      >
                        <span className="block truncate text-xs font-medium">{slot.label}</span>
                        <span className="block font-mono text-[9px] text-muted-foreground/50">
                          {slot.key}
                        </span>
                        {actual ? (
                          <span className="mt-0.5 flex items-center gap-1">
                            <TeamChip team={actual.home} size="sm" />
                            <span className="text-[9px]">/</span>
                            <TeamChip team={actual.away} size="sm" />
                            <span className="text-[9px] text-muted-foreground/60">actual</span>
                          </span>
                        ) : (
                          <span className="text-[9px] text-muted-foreground/50">
                            sides projected per Player
                          </span>
                        )}
                      </button>
                    </th>
                    {columns.map((player) => (
                      <LedgerCell
                        key={player.id}
                        scene={scene}
                        playerId={player.id}
                        slotId={slot.id}
                        you={player.id === viewer}
                      />
                    ))}
                  </tr>
                  {open && (
                    <tr key={`${slot.id}-detail`} className="bg-foreground/[0.02]">
                      <td colSpan={columns.length + 1} className="border-t border-dashed border-amber-300/50 p-3">
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {columns.map((player) => {
                            const revisions = scene.picks[player.id]?.[slot.id] ?? []
                            const [home, away] = matchupOf(scene, player.id, slot.id)
                            return (
                              <div
                                key={player.id}
                                className="rounded-lg border border-border bg-background p-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <PlayerTag player={player} you={player.id === viewer} />
                                  <GradeMark grade={gradeOf(scene, player.id, slot.id)} />
                                </div>
                                <p className="mt-1 flex items-center gap-1 text-muted-foreground/70">
                                  <TeamChip team={home} size="sm" />
                                  <span className="text-[9px]">/</span>
                                  <TeamChip team={away} size="sm" />
                                </p>
                                <div className="mt-1.5">
                                  {revisions.length ? (
                                    <RevisionList revisions={revisions} />
                                  ) : (
                                    <p className="text-xs text-muted-foreground/60">
                                      Absent — no Pick, not counted
                                    </p>
                                  )}
                                  {revisions.length > 0 &&
                                    historyLabelOf(revisions[revisions.length - 1]) ===
                                      'Current' &&
                                    revisions.length === 1 && (
                                      <p className="mt-0.5 text-[9px] text-muted-foreground/50">
                                        Initial Picks — never changed
                                      </p>
                                    )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-center text-[10px] text-muted-foreground/50">
        tap a slot row to expand the League&rsquo;s full Pick History on it
      </p>
    </div>
  )

  return viewport === 'phone' ? <PhoneFrame>{body}</PhoneFrame> : body
}
