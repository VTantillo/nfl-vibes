import { RouterProvider, createRouter } from '@tanstack/react-router'
import { StrictMode } from 'react'

import './index.css'
import { createRoot } from 'react-dom/client'

import { Providers } from './components/providers'
// Import the generated route tree
import { routeTree } from './routeTree.gen'

// Create a new router instance
const router = createRouter({ routeTree })

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
)
