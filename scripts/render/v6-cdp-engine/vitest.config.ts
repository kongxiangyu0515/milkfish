import { defineConfig } from 'vitest/config'
// Optional focused suite for renderer development.
export default defineConfig({
  test: { environment: 'node', include: ['scripts/render/*.test.tsx', 'scripts/render/v6-*.test.ts'] },
})
