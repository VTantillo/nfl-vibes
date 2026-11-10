import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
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
    tanstackStart(),
    // nitro({ preset: 'bun' }),
    react(),
    reylo(),
    motherload(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
})
