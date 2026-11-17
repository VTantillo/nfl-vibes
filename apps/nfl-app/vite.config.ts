import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import motherload from 'motherload/vite'
import reylo from 'reylo/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    devtools({
      // Inject `data-tsd-source` attributes so the source inspector can open
      // the clicked element in the editor. Both are on by default.
      injectSource: { enabled: true },
      // Pipe browser console output to the terminal and server output to the
      // browser through the dev server event bus. On by default.
      consolePiping: { enabled: true },
      // `removeDevtoolsOnBuild` defaults to true: production builds drop the
      // TanStack Devtools imports and <TanStackDevtools> JSX entirely.
    }),
    tanstackStart(),
    // nitro({ preset: 'bun' }),
    react(),
    reylo(),
    motherload(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
})
