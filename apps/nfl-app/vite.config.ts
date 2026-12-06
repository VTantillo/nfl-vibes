import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import motherload from 'motherload/vite'
// import { nitro } from 'nitro/vite'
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
    tanstackStart(),
    devtools({
      injectSource: { enabled: true },
      consolePiping: { enabled: true },
    }),
    // nitro(),
    react(),
    reylo(),
    motherload(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
})
