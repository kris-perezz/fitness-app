// Counts rule failures per screen on the seeded user: node scripts/fix/with-local-db.mjs measure [--now=<iso time>]
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { assertLocalSupabase } from "./local-only.mjs";
import { countRules } from "./measure/rules.mjs";
import { SCREENS } from "./measure/screens.mjs";
import { collectTargets } from "./measure/targets.mjs";
import { SEED_TODAY } from "./seed-data.mjs";

// The numbers must come from the seeded user, so not even the production opt-in may let it through.
assertLocalSupabase({ ...process.env, ALLOW_PROD_TEST_USER: undefined });

const root = fileURLToPath(new URL("../../", import.meta.url));
const OUT = new URL("./measure/out/", import.meta.url);
const NEXT = "node_modules/next/dist/bin/next";
const PORT = "3101";
const BASE = `http://localhost:${PORT}`;
const ZONE = "America/Edmonton";
const TABS = 4;

const { TEST_EMAIL, TEST_PASSWORD } = process.env;
if (!TEST_EMAIL || !TEST_PASSWORD) throw new Error("Run this through with-local-db.mjs");

// Early afternoon in ZONE: lunch is logged and dinner is not, as the seed leaves today.
const now = process.argv.find((a) => a.startsWith("--now="))?.slice(6) ?? `${SEED_TODAY}T20:00:00.000Z`;

/** Everything the build reads, including the Supabase address it writes into the browser code. */
function sourceHash() {
  const configs = ["package-lock.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs"];
  const list = ["ls-files", "-co", "--exclude-standard", "-z", "src", "public", ...configs];
  const files = execFileSync("git", list, { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
  const hash = createHash("sha256");
  for (const name of Object.keys(process.env).filter((k) => k.startsWith("NEXT_PUBLIC_")).sort()) {
    hash.update(`${name}=${process.env[name]}\0`);
  }
  for (const file of new Set(files)) {
    hash.update(`${file}\0`);
    if (existsSync(root + file)) hash.update(readFileSync(root + file));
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

/** One phone context, as the review used: 390 px wide, touch, dark. */
async function phone(browser, storageState) {
  const context = await browser.newContext({
    storageState, timezoneId: ZONE, colorScheme: "dark",
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  });
  await context.addInitScript(() => localStorage.setItem("theme", "dark"));
  await context.clock.setFixedTime(now);
  // Read only: a write would change what the next screen shows.
  await context.route("**/*", (route) =>
    ["GET", "HEAD", "OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort(),
  );
  return context;
}

async function measureScreen(context, name, path) {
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
  // Charts and rings animate in.
  await page.waitForTimeout(1800);
  const targets = await page.evaluate(collectTargets);
  if (crashes.length) throw new Error(`${name}: ${crashes.join("; ")}`);
  await page.close();
  return { path, targets };
}

const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const context = await phone(browser, await signIn(browser));
  const queue = Object.entries(SCREENS);
  // Listed up front, so the output keeps the screens in one order whichever finishes first.
  const pages = Object.fromEntries(queue.map(([name]) => [name, null]));
  const worker = async () => {
    for (let next; (next = queue.shift()); ) pages[next[0]] = await measureScreen(context, ...next);
  };
  await Promise.all(Array.from({ length: TABS }, worker));

  const counts = countRules(pages);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL("counts.json", OUT), `${JSON.stringify(counts, null, 2)}\n`);
  writeFileSync(new URL("pages.json", OUT), `${JSON.stringify(pages, null, 2)}\n`);
  console.log(JSON.stringify(counts, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
