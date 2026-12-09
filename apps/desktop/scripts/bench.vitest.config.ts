import { defineConfig } from "vitest/config";

/** Timing checks (spec 021 T027): run only by `pnpm bench:items`, never by `pnpm test`. */
export default defineConfig({
  define: { __SHOPOS_ALLOWS_DEBUG_SWITCHES__: "false" },
  test: {
    globals: true,
    include: ["scripts/**/*.timing.ts"],
    testTimeout: 600_000,
  },
});
