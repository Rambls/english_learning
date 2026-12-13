import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Build output is a single index.html: it opens by double click, no server needed.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  // shadcn components import from "@/..."
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
  },
})
