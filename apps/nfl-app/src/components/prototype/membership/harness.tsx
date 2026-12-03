// PROTOTYPE (throwaway) — screen/state controls, not part of any design variant.
import { Moon, Sun, X } from 'lucide-react'

import { useTheme } from '@/components/theme-provider'
import { cn } from '@/lib/utils'

import { SCREENS, type Screen } from './data'

export function MembershipHarness({
  currentScreen,
  rosterPreview,
  onScreen,
  onRosterPreview,
  onReset,
  toast,
  onDismissToast,
}: {
  currentScreen: Screen
  rosterPreview: 'launch' | 'mixed'
  onScreen: (screen: Screen) => void
  onRosterPreview: (preview: 'launch' | 'mixed') => void
  onReset: () => void
  toast: string | null
  onDismissToast: () => void
}) {
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <>
      <div className="relative z-[70] border-b-2 border-dashed border-amber-300 bg-zinc-950 px-3 py-2 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs">
          <span className="font-mono font-bold tracking-[0.16em] text-amber-300 uppercase">
            Prototype
          </span>
          <label className="flex items-center gap-2">
            <span className="text-zinc-400">Screen</span>
            <select
              value={currentScreen}
              onChange={(event) => onScreen(event.target.value as Screen)}
              className="max-w-56 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white"
            >
              {SCREENS.map((screen) => (
                <option key={screen.key} value={screen.key}>
                  {screen.label}
                </option>
              ))}
            </select>
          </label>
          {currentScreen === 'settings' && (
            <div className="flex items-center gap-1 rounded-md border border-zinc-700 p-0.5">
              <span className="px-1 text-zinc-400">Roster</span>
              {(['launch', 'mixed'] as const).map((preview) => (
                <button
                  key={preview}
                  type="button"
                  onClick={() => onRosterPreview(preview)}
                  className={cn(
                    'rounded px-2 py-1',
                    rosterPreview === preview ? 'bg-amber-300 text-zinc-950' : 'text-zinc-300',
                  )}
                >
                  {preview === 'launch' ? '4 awaiting' : '2 entered'}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onReset}
            className="rounded-md px-2 py-1 text-zinc-300 underline decoration-zinc-600 underline-offset-4 hover:text-white"
          >
            Reset demo
          </button>
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="flex items-center gap-1.5 rounded-md border border-zinc-700 px-2 py-1 text-zinc-300 hover:text-white"
          >
            {isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            {isDark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </div>
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-[80] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-xl border-2 border-dashed border-amber-300 bg-zinc-950 px-4 py-3 text-sm text-white shadow-2xl">
          <div className="flex items-start gap-3">
            <div>
              <span className="mr-2 font-mono text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                Prototype state
              </span>
              <p className="mt-1 leading-relaxed">{toast}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss prototype state"
              onClick={onDismissToast}
              className="ml-auto rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
