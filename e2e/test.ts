import { test as base } from "@playwright/test";
import { freezeDate } from "../scripts/fix/measure/freeze.mjs";
import { SEED_NOW } from "../scripts/fix/seed-data.mjs";

export { expect } from "@playwright/test";
export type { BrowserContext, Locator, Page } from "@playwright/test";

/** Every spec takes `test` from here, so the browser is on the same day as the server and the test data. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    // Not page.clock: it replaces the timers and animation frames that the frame-time tests measure.
    await context.addInitScript(freezeDate, Date.parse(SEED_NOW));
    await provide(context);
  },
});
