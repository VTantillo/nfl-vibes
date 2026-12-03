// PROTOTYPE (throwaway) — shared atoms for the Bracket comparison variants.
// Deliberately tiny: variants must disagree about layout, not typography.
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

import {
  TEAMS,
  historyLabelOf,
  type Player,
  type Revision,
  type Scene,
  type Slot,
} from './data'

export function TeamChip({
  team,
  state = 'current',
  size = 'md',
}: {
  team: string | undefined
  state?: 'current' | 'invalidated' | 'frame'
  size?: 'sm' | 'md'
}) {
  if (!team) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-muted-foreground/70',
          size === 'sm' ? 'text-[10px]' : 'text-xs',
        )}
      >
        TBD
      </span>
    )
  }
  const known = TEAMS[team]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono font-semibold',
        size === 'sm' ? 'text-[10px]' : 'text-xs',
        state === 'invalidated' && 'opacity-45 line-through',
      )}
      style={known ? { color: known.color } : undefined}
    >
      <span
        aria-hidden="true"
        className="inline-block size-2 rounded-full"
        style={{ background: known?.color ?? '#888' }}
      />
      {team}
    </span>
  )
}

export function Sides({
  home,
  away,
  actual,
}: {
  home: string | undefined
  away: string | undefined
  actual: boolean
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <TeamChip team={home} state={actual ? 'frame' : 'current'} size="sm" />
      <span className="text-muted-foreground/50">/</span>
      <TeamChip team={away} state={actual ? 'frame' : 'current'} size="sm" />
      {actual && (
        <span className="rounded-full bg-foreground/5 px-1.5 py-px text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
          actual
        </span>
      )}
    </span>
  )
}

export function GradeMark({ grade }: { grade: 1 | 0 | null }) {
  if (grade === null) {
    return (
      <span className="font-mono text-[11px] text-muted-foreground/50" title="Absent — not counted">
        –
      </span>
    )
  }
  return (
    <span
      className={cn(
        'font-mono text-[11px] font-bold',
        grade === 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
      )}
      title={grade === 1 ? '1 point' : '0 — counts as an attempt'}
    >
      {grade === 1 ? '✓' : '✗'}
    </span>
  )
}

export function StateBadge({ label }: { label: string }) {
  const tone =
    label === 'Matchup changed'
      ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400'
      : label === 'Administrator replaced'
        ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400'
        : label === 'Pick changed'
          ? 'border-foreground/15 bg-foreground/5 text-muted-foreground'
          : label === 'Absent'
            ? 'border-foreground/10 bg-foreground/[0.03] text-muted-foreground/70'
            : 'border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
  return (
    <span className={cn('rounded-full border px-1.5 py-px text-[9px] font-medium tracking-wide', tone)}>
      {label === 'Administrator replaced' ? '✎ ' : ''}
      {label}
    </span>
  )
}

export function RepickBadge() {
  return (
    <span className="rounded-full border border-amber-500/60 bg-amber-500/15 px-1.5 py-px text-[9px] font-semibold tracking-wide text-amber-700 dark:text-amber-400">
      Matchup changed — pick again
    </span>
  )
}

export function RevisionList({ revisions }: { revisions: Revision[] }) {
  if (!revisions.length) {
    return <p className="text-xs text-muted-foreground/70">No Pick — Absent.</p>
  }
  return (
    <ol className="space-y-1">
      {revisions.map((revision, index) => (
        <li key={index} className="flex flex-wrap items-center gap-1.5 text-xs">
          <TeamChip team={revision.team} state={revision.out ? 'invalidated' : 'current'} />
          <StateBadge label={historyLabelOf(revision)} />
          <span className="font-mono text-[10px] text-muted-foreground/60">{revision.at}</span>
        </li>
      ))}
    </ol>
  )
}

export function PlayerTag({
  player,
  you,
  blurb,
}: {
  player: Player
  you: boolean
  blurb?: boolean
}) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-sm font-semibold">
        {player.name}
        {you && <span className="ml-1 text-[10px] font-medium text-muted-foreground">(you)</span>}
      </span>
      {blurb && <span className="text-[10px] text-muted-foreground/70">{player.blurb}</span>}
    </span>
  )
}

export function RecordChip({ record }: { record: { w: number; l: number; a: number } }) {
  return (
    <span className="font-mono text-[11px] text-muted-foreground">
      {record.w}-{record.l}-{record.a}
    </span>
  )
}

export function SlotLabel({ slot, sub }: { slot: Slot; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-xs font-medium">{slot.label}</p>
      {sub && <p className="truncate font-mono text-[9px] text-muted-foreground/60">{sub}</p>}
    </div>
  )
}

// Phone-sized frame so a desktop judge can evaluate phone layouts without
// devtools — same trick as the phone-pass prototype (prototype/phone-screens).
// The frame is the positioning context for sheets; use absolute, not fixed.
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[430px]">
      <div className="relative mx-auto flex h-[calc(100dvh-2.75rem)] w-full flex-col overflow-hidden bg-background sm:h-[844px] sm:max-h-[calc(100dvh-7rem)] sm:w-[390px] sm:rounded-[2.5rem] sm:border-[6px] sm:border-neutral-200 sm:shadow-2xl dark:sm:border-neutral-800">
        {children}
      </div>
      <p className="mt-3 hidden text-center text-[10px] text-muted-foreground sm:block">
        390 × 844 frame — full-bleed on a real phone
      </p>
    </div>
  )
}

export function SceneBanner({ scene }: { scene: Scene }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="text-sm font-semibold">{scene.label}</h2>
      <p className="text-xs text-muted-foreground">{scene.blurb}</p>
      <p className="ml-auto rounded-full border border-foreground/10 bg-foreground/[0.03] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
        {scene.lockNote}
      </p>
    </div>
  )
}
