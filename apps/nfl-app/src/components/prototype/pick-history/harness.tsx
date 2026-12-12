import { cn } from '@/lib/utils'

// PROTOTYPE (throwaway) — fixture/harness bar, not part of any variant design.
// Viewer identity sets who the timeline opens on (all Pick History is League-visible per #6).
import { PLAYERS, type PlayerId, type Viewport } from './data'

export function PickHistoryHarness({
  viewer,
  viewport,
  onViewer,
  onViewport,
}: {
  viewer: PlayerId
  viewport: Viewport
  onViewer: (viewer: PlayerId) => void
  onViewport: (viewport: Viewport) => void
}) {
  return (
    <div className="relative z-[70] border-b-2 border-dashed border-amber-300 bg-zinc-950 px-3 py-2 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
        <span className="font-mono font-bold tracking-[0.16em] text-amber-300 uppercase">
          Prototype · #23
        </span>
        <label className="flex items-center gap-2">
          <span className="text-zinc-400">Judging as</span>
          <select
            value={viewer}
            onChange={(event) => onViewer(event.target.value as PlayerId)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-white"
          >
            {PLAYERS.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1 rounded-md border border-zinc-700 p-0.5">
          <span className="px-1 text-zinc-400">Viewport</span>
          {(['phone', 'desk'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onViewport(option)}
              className={cn(
                'rounded px-2 py-1 transition-colors',
                viewport === option
                  ? 'bg-amber-300 font-medium text-zinc-950'
                  : 'text-zinc-300 hover:text-white',
              )}
            >
              {option === 'phone' ? 'Phone (390px)' : 'Desktop'}
            </button>
          ))}
        </div>
        <p className="text-zinc-400">
          Groups derived live from <code className="text-amber-200">created_at</code> /{' '}
          <code className="text-amber-200">invalidated_at</code> · no result markers · no past
          Projections
        </p>
      </div>
    </div>
  )
}
