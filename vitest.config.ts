import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/*.test.ts", "packages/**/*.test.tsx", "apps/**/*.test.ts", "tests/**/*.test.ts", "scripts/render/**/*.test.{ts,tsx}"],
    environment: "node",
    // The catalog suite renders thousands of SVG frames; a single forked worker with a
    // larger heap keeps peak memory bounded so Windows CI never loses a worker mid-run.
    pool: "forks",
    poolOptions: { forks: { singleFork: true, execArgv: ["--max-old-space-size=8192"] } },
  },
});
