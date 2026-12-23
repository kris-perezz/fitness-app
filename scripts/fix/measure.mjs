// Counts rule failures per screen on the seeded user: node scripts/fix/with-local-db.mjs measure [--now=<iso time>]
// It fails when a count is worse than docs/fix/baseline.json. Add --save to write the lower counts there.
// With --shots=<folder> it measures nothing and only takes a picture of every screen in every theme.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import axe from "axe-core";
import { assertLocalSupabase } from "./local-only.mjs";
import { compare } from "./baseline.mjs";
import { collectViolations } from "./measure/axe.mjs";
import { countCode } from "./measure/code.mjs";
import { collectTexts } from "./measure/contrast.mjs";
import { collectFields, collectFocus, collectShapes, collectStates } from "./measure/marks.mjs";
import { MESSAGES, OVERLAYS } from "./measure/overlays.mjs";
import * as paint from "./measure/paint.mjs";
import { collectResized } from "./measure/resize.mjs";
import { countRules } from "./measure/rules.mjs";
import { collectBoxes } from "./measure/scale.mjs";
import { SCREENS } from "./measure/screens.mjs";
import * as shown from "./measure/shown.mjs";
import { collectTargets } from "./measure/targets.mjs";
import { SEED_TODAY } from "./seed-data.mjs";

// The numbers must come from the seeded user, so not even the production opt-in may let it through.
assertLocalSupabase({ ...process.env, ALLOW_PROD_TEST_USER: undefined });

const root = fileURLToPath(new URL("../../", import.meta.url));
const OUT = new URL("./measure/out/", import.meta.url);
const BASELINE = new URL("../../docs/fix/baseline.json", import.meta.url);
const NEXT ="node_modules/next/dist/bin/next";
const PORT = "3101";
const BASE = `http://localhost:${PORT}`;
const ZONE = "America/Edmonton";
const TABS = 10;
const PHONE = { width: 390, height: 844 };
// The stored name of each theme, which is also its class on <html>.
const THEMES = { dark: "dark", light: "light", strawberry: "strawberry-matcha" };
const OPENED = { ...OVERLAYS, ...MESSAGES };

const { TEST_EMAIL, TEST_PASSWORD } = process.env;
if (!TEST_EMAIL || !TEST_PASSWORD) throw new Error("Run this through with-local-db.mjs");

// Early afternoon in ZONE: lunch is logged and dinner is not, as the seed leaves today.
const otherMoment = process.argv.find((a) => a.startsWith("--now="))?.slice(6);
const now = otherMoment ?? `${SEED_TODAY}T20:00:00.000Z`;
const save = process.argv.includes("--save");
const shots = process.argv.find((a) => a.startsWith("--shots="))?.slice(8);
if (save && otherMoment) throw new Error("--save needs the seed's own moment, so leave out --now");

/** GitHub shows logs only to signed-in people, but anyone can read annotations. */
function annotate(title, lines) {
  if (!process.env.GITHUB_ACTIONS || !lines.length) return;
  const text = lines.join("\n").replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.log(`::error title=${title}::${text}`);
}

/** Fails the run when a count rose, vanished or is not in the baseline yet. Saving never accepts a rise. */
function checkBaseline(counts) {
  const saved = existsSync(BASELINE) ? readFileSync(BASELINE, "utf8") : null;
  const { worse, unsaved, lower } = compare(saved, counts);
  for (const line of lower) console.log(`baseline lower: ${line}`);
  for (const line of worse) console.error(`baseline ${line}`);
  if (!worse.length && save) {
    writeFileSync(BASELINE, counts);
    console.log(`baseline: saved, ${lower.length} lower and ${unsaved.length} new`);
    return;
  }
  for (const key of unsaved) console.error(`baseline not saved yet: ${key}`);
  annotate("Baseline", [...worse, ...unsaved.map((key) => `not saved yet: ${key}`)]);
  if (worse.length || unsaved.length) process.exitCode = 1;
  else console.log(`baseline: ok, ${lower.length} lower${lower.length ? ", keep them with --save" : ""}`);
}

const listFiles = (...paths) =>
  execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z", ...paths], { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter((file) => file && existsSync(root + file));

const readSources = () =>
  Object.fromEntries(
    listFiles("src")
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => [file, readFileSync(root + file, "utf8")]),
  );

/** Everything the build reads, including the Supabase address it writes into the browser code. */
function sourceHash() {
  const configs = ["package-lock.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs"];
  const hash = createHash("sha256");
  for (const name of Object.keys(process.env).filter((k) => k.startsWith("NEXT_PUBLIC_")).sort()) {
    hash.update(`${name}=${process.env[name]}\0`);
  }
  for (const file of new Set(listFiles("src", "public", ...configs))) {
    hash.update(`${file}\0`);
    hash.update(readFileSync(root + file));
  }
  return hash.digest("hex");
}

/** Reuses .next only if this script made it from the same source: any other build may point at production. */
function buildApp() {
  const stampFile = new URL("build.txt", OUT);
  const stamp = () => `${readFileSync(new URL("../../.next/BUILD_ID", import.meta.url), "utf8")} ${source}`;
  const source = sourceHash();
  try {
    if (readFileSync(stampFile, "utf8") === stamp()) return;
  } catch {}
  const build = spawnSync(process.execPath, [NEXT, "build"], { cwd: root, stdio: "inherit" });
  if (build.status !== 0) throw new Error("The build failed");
  mkdirSync(OUT, { recursive: true });
  writeFileSync(stampFile, stamp());
}

async function startServer() {
  const answers = () => fetch(`${BASE}/login`).then((r) => r.ok, () => false);
  if (await answers()) throw new Error(`Port ${PORT} is already in use`);
  buildApp();

  const server = spawn(process.execPath, ["--import", "./scripts/fix/measure/clock.mjs", NEXT, "start", "-p", PORT], {
    cwd: root,
    env: { ...process.env, FROZEN_NOW: now },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) break;
    if (await answers()) return server;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  server.kill();
  throw new Error("The app server did not start");
}

async function signIn(browser) {
  const context = await browser.newContext({ timezoneId: ZONE });
  const page = await context.newPage();
  // Filled before hydration, the form submits natively and reloads empty.
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(TEST_EMAIL);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/log");
  await page.waitForLoadState("networkidle");
  const state = await context.storageState();
  await context.close();
  return state;
}

/** One phone context, as the review used: 390 px wide and touch, with strawberry on a light system. */
async function phone(browser, storageState, theme) {
  const context = await browser.newContext({
    storageState, timezoneId: ZONE, colorScheme: theme === "dark" ? "dark" : "light",
    viewport: PHONE,deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  await context.addInitScript((name) => localStorage.setItem("theme", name), THEMES[theme]);
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await context.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
  await context.clock.setFixedTime(now);
  // Read only: a write would change what the next screen shows.
  await context.route("**/*", (route) =>
    ["GET", "HEAD", "OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort(),
  );
  return context;
}

/** Presses what opens the overlay and returns the area that opened. */
async function openOverlay(page, name) {
  const { press, area } = OPENED[name];
  for (const target of press) await target(page).click();
  const opened = area(page);
  await opened.waitFor().catch(() => {
    throw new Error(`${name}: it did not open`);
  });
  // A sheet starts its slide a moment after it appears, and on a busy computer a fade can start late too.
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const moving = document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime !== Infinity);
    return Promise.allSettled(moving.map((a) => a.finished)).then(() => {});
  });
  return opened;
}

/** Opens a whole screen, or one overlay on its screen, and hands over the page and the area to measure. */
async function onView(context, theme, name, measure) {
  const path = SCREENS[OPENED[name]?.on ?? name];
  const page = await context.newPage();
  const crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  const response = await page.goto(BASE + path, { waitUntil: "networkidle" });
  const expected = name === "notfound" ? 404 : 200;
  const landed = new URL(page.url()).pathname;
  if (response.status() !== expected || landed !== path) throw new Error(`${name}: ${response.status()} at ${landed}`);
  // The skeleton is a busy main; the page itself is not.
  await page.locator("main:not([aria-busy])").waitFor();
  if (await page.getByText("Couldn't load this page").isVisible()) throw new Error(`${name}: error screen`);
  // Charts and rings animate in. An overlay covers them and waits for itself.
  if (!(name in OPENED)) await page.waitForTimeout(1800);
  const themed = await page.evaluate((c) => document.documentElement.classList.contains(c), THEMES[theme]);
  if (!themed) throw new Error(`${name}: the ${theme} theme did not render`);
  const view = name in OPENED ? await openOverlay(page, name) : page.locator("html");
  // One handle for all, because an overlay's name can change while it is measured.
  const area = await view.elementHandle();
  const measured = await measure(page, area);
  await OPENED[name]?.undo?.(page).click();
  if (crashes.length) throw new Error(`${name}: ${crashes.join("; ")}`);
  await page.close();
  return measured;
}

const measureLook = (context, theme, name) => onView(context, theme, name, async (page, area) => {
  const texts = await page.evaluate(collectTexts, area);
  // An overlay that closed too early would count as a clean one.
  if (!texts.length) throw new Error(`${name}: nothing to measure`);
  // Sizes, spacing and corners do not depend on the theme.
  const targets = theme === "dark" ? await page.evaluate(collectTargets, area) : null;
  const boxes = theme === "dark" ? await page.evaluate(collectBoxes, area) : null;
  const shapes = await page.evaluate(collectShapes, area);
  const states = await page.evaluate(collectStates, area);
  // Sent as a script of the debugger's own, which the app's content policy does not block.
  await page.evaluate(axe.source);
  const violations = await page.evaluate(collectViolations, area);
  const fields = await page.evaluate(collectFields, area);
  // Last, because it moves the focus. The key press makes the browser show focus as it does for a keyboard.
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(collectFocus, area);
  const missed = focus.filter((stop) => !stop.focused).map((stop) => `${stop.el} "${stop.name}"`);
  if (missed.length) throw new Error(`${name}: no focus on ${missed.join(", ")}`);
  return { texts, targets, boxes, violations, marks: { shapes, focus, states, fields } };
});

/** On a page of its own, because it leaves the text at 200%. */
const measureResized = (context, theme, name) => onView(context, theme, name, async (page, area) => {
  const resized = await area.evaluate(collectResized, PHONE.width);
  if (!resized.after.length) throw new Error(`${name}: nothing left at 200% text`);
  return resized;
});

/** The repo is public, so the contact address on the legal pages is painted over. */
const takePicture = (context, theme, name) => onView(context, theme, name, (page) =>
  page.screenshot({
    path: `${root}${shots}/${name}-${theme}.png`,
    fullPage: true,
    mask: [page.locator("a[href^='mailto:']")],
    maskColor: "#888888",
  }),
);

function report(pages) {
  const counts = `${JSON.stringify({ ...countRules(pages), ...countCode(readSources()) }, null, 2)}\n`;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL("counts.json", OUT), counts);
  writeFileSync(new URL("pages.json", OUT), `${JSON.stringify(pages, null, 2)}\n`);
  console.log(counts);
  // Another moment shows other data, so its counts say nothing about the baseline.
  if (!otherMoment) checkBaseline(counts);
}

const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const login = await signIn(browser);
  const themes = Object.keys(THEMES);
  // Listed up front, so the output keeps one order whichever page finishes first.
  const perTheme = () => Object.fromEntries(themes.map((theme) => [theme, null]));
  const empty = () => ({ targets: null, boxes: null, resized: null, texts: perTheme(), marks: perTheme(), axe: perTheme() });
  const views = [...Object.keys(SCREENS), ...Object.keys(OPENED)];
  const pages = Object.fromEntries(views.map((name) => [name, empty()]));
  const queue = [];
  for (const theme of themes) {
    const context = await phone(browser, login, theme);
    for (const name of views) {
      if (shots) {
        if (name in SCREENS) queue.push(() => takePicture(context, theme, name));
        continue;
      }
      queue.push(async () => {
        const { texts, targets, boxes, violations, marks } = await measureLook(context, theme, name);
        pages[name].texts[theme] = texts;
        pages[name].marks[theme] = marks;
        pages[name].axe[theme] = violations;
        pages[name].targets ??= targets;
        pages[name].boxes ??= boxes;
      });
      if (theme === "dark") {
        queue.push(async () => {
          pages[name].resized = await measureResized(context, theme, name);
        });
      }
    }
  }
  const worker = async () => {
    for (let next; (next = queue.shift()); ) await next();
  };
  await Promise.all(Array.from({ length: TABS }, worker));

  if (!shots) report(pages);
} catch (error) {
  annotate("Measuring failed", [error.message]);
  throw error;
} finally {
  await browser?.close();
  server.kill();
}
