'use client'

import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createStore, Provider } from 'jotai'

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
          <ReactQueryDevtools position={'bottom'} />
        </ThemeProvider>
      </TooltipProvider>
    </Provider>
  )
}
