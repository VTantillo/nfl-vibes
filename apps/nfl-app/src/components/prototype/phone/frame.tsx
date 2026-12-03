// PROTOTYPE (throwaway) — phone-sized frame so a desktop judge can evaluate
// phone layouts without browser devtools: a 390×844 "device" on wide
// viewports, roughly full-bleed on a real phone (the app's root nav bar sits
// above, hence the calc). The frame is the positioning context for every
// variant's docked bars, sheets and takeovers — variants use `absolute`, never
// `fixed`, which would escape the frame on desktop.
import type { ReactNode } from "react"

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
