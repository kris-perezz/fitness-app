import { defineConfig } from "@playwright/test";
import { assertLocalSupabase } from "./scripts/fix/local-only.mjs";
import { SEED_NOW, SEED_ZONE } from "./scripts/fix/seed-data.mjs";

// Before the env file loads, so a file cannot quietly allow production.
assertLocalSupabase();

// TEST_EMAIL / TEST_PASSWORD for the dedicated test account.
try {
  process.loadEnvFile(".env.test.local");
} catch {}

export default defineConfig({
  testDir: "e2e",
  // One shared account: parallel specs would see each other's data.
  workers: 1,
  fullyParallel: false,
  // GitHub shows logs only to signed-in people, but anyone can read annotations.
  reporter: process.env.GITHUB_ACTIONS ? [["list"], ["github"]] : "list",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // Production build: Next does not prefetch in dev, so tab speed is untestable there.
  webServer: {
    // The test data ends on a fixed day, so the server stays on it; e2e/test.ts does the same for the browser.
    command:
      "npm run build && node --import ./scripts/fix/measure/clock.mjs node_modules/next/dist/bin/next start -p 3100",
    env: { FROZEN_NOW: SEED_NOW },
    url: "http://localhost:3100/login",
    // Never reuse: a server left from an older build 500s on the new chunks.
    reuseExistingServer: false,
    timeout: 300_000,
  },
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    viewport: { width: 390, height: 844 },
    hasTouch: false,
    timezoneId: SEED_ZONE,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "phone",
      testMatch: /.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { storageState: "e2e/.auth/user.json" },
    },
    {
      // Only the layout and paint rules differ by width; the flows are the same.
      name: "desktop",
      testMatch: /(rules|a11y)\.spec\.ts/,
      dependencies: ["setup"],
      use: { storageState: "e2e/.auth/user.json", viewport: { width: 1440, height: 900 } },
    },
  ],
});
