// PROTOTYPE (throwaway) — live countdown to the whole-Week Lock.
import { useEffect, useState } from "react"

import { formatCountdown, LOCK_LABEL, nextLockInstant } from "./data"

export function useLockCountdown() {
  // Render "—" until mounted so SSR and client agree on the first paint.
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const instant = nextLockInstant(new Date(now ?? 0))
  const label = now === null ? "—" : formatCountdown(instant.getTime() - now)
  return { label, lockLabel: LOCK_LABEL }
}
