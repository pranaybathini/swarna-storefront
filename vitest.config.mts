import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@seed": path.resolve(import.meta.dirname, "seed"),
      // `server-only` throws outside a React Server environment; tests are server-side by definition.
      "server-only": path.resolve(import.meta.dirname, "tests/support/empty.ts"),
    },
  },
  test: {
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/core/**"],
      exclude: ["**/*.test.ts"],
      // A ratchet at today's level (lines 83.7%, functions 81.6%, branches 62.7%): raise these as tests are added, never lower them.
      thresholds: { lines: 83, functions: 80, branches: 62 },
    },
  },
});
