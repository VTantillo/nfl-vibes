import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createStore, Provider } from 'jotai'

import { ThemeProvider } from './theme-provider'
import { Toaster } from './ui/toast'
import { TooltipProvider } from './ui/tooltip'

export const store = createStore()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
    },
  },
})
type Props = {
  children: React.ReactNode
}

export function Providers({ children }: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <TooltipProvider>
          <ThemeProvider defaultTheme="dark" storageKey="nfl-ui-theme">
            {children}
            <Toaster />
            <ReactQueryDevtools position={'bottom'} />
          </ThemeProvider>
        </TooltipProvider>
      </Provider>
    </QueryClientProvider>
  )
}
