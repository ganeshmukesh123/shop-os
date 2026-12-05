// Start the dev app on the demo shop (shopos-demo.sqlite, filled at first start). Sets
// SHOPOS_DEMO_DATA here rather than in package.json so it works the same on Windows and Mac.
// Usage: node scripts/dev-demo.mjs   (walkthrough: docs/onboarding/demo-walkthrough.md)
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const electronViteFolder = path.dirname(require.resolve("electron-vite/package.json"));
const electronViteCli = path.join(electronViteFolder, "bin", "electron-vite.js");

const run = spawnSync(process.execPath, [electronViteCli, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, SHOPOS_DEMO_DATA: "1" },
});
process.exit(run.status ?? 1);
