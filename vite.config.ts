import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Build output is a single index.html: it opens by double click, no server needed.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
  },
})
