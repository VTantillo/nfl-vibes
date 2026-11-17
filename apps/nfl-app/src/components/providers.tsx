'use client'

import { createStore, Provider } from 'jotai'

import { Devtools } from '@/components/devtools/tanstack-devtools'

import { ThemeProvider } from './theme-provider'
import { Toaster } from './ui/toast'
import { TooltipProvider } from './ui/tooltip'

export const store = createStore()

type Props = {
  children: React.ReactNode
}

export function Providers({ children }: Props) {
  return (
    <Provider store={store}>
      <TooltipProvider>
        <ThemeProvider defaultTheme="dark" storageKey="nfl-ui-theme">
          {children}
          <Toaster />
          <Devtools />
        </ThemeProvider>
      </TooltipProvider>
    </Provider>
  )
}
