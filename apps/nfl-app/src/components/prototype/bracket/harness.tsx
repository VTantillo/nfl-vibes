import { cn } from '@/lib/utils'

// PROTOTYPE (throwaway) — fixture/harness controls, not part of any variant
// design. Scenes are authored fixture states, viewer identity is switchable
// (every Player's Bracket is League-visible at all times, per #6), and the
// viewport toggle frames phone-first layouts for a desktop judge.
import { PLAYERS, SCENES, type PlayerId, type SceneKey } from './data'

export function BracketHarness({
  scene,
  viewer,
  viewport,
  onScene,
  onViewer,
  onViewport,
}: {
  scene: SceneKey
  viewer: PlayerId
  viewport: 'phone' | 'desk'
  onScene: (scene: SceneKey) => void
  onViewer: (viewer: PlayerId) => void
  onViewport: (viewport: 'phone' | 'desk') => void
}) {
  return (
    <div className="relative z-[70] border-b-2 border-dashed border-amber-300 bg-zinc-950 px-3 py-2 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
        <span className="font-mono font-bold tracking-[0.16em] text-amber-300 uppercase">
          Prototype
        </span>
        <label className="flex items-center gap-2">
          <span className="text-zinc-400">Scene</span>
          <select
            value={scene}
            onChange={(event) => onScene(event.target.value as SceneKey)}
            className="max-w-64 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white"
          >
            {(Object.keys(SCENES) as SceneKey[]).map((key) => (
              <option key={key} value={key}>
                {SCENES[key].label} — {SCENES[key].blurb}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-zinc-400">Judging as</span>
          <select
            value={viewer}
            onChange={(event) => onViewer(event.target.value as PlayerId)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white"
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
                'rounded px-2 py-1',
                viewport === option ? 'bg-amber-300 text-zinc-950' : 'text-zinc-300',
              )}
            >
              {option === 'phone' ? 'Phone frame' : 'Desktop'}
            </button>
          ))}
        </div>
        <p className="text-zinc-500">
          Picks are read-only fixtures — grades, records and states derive on read
        </p>
      </div>
    </div>
  )
}
