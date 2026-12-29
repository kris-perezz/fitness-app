import AxeBuilder from "@axe-core/playwright";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Locator, type Page } from "./test";
import { collectTexts, contrastOf, tooFaint } from "../scripts/fix/measure/contrast.mjs";
import * as paint from "../scripts/fix/measure/paint.mjs";
import * as shown from "../scripts/fix/measure/shown.mjs";
import { collectTargets, tooSmall } from "../scripts/fix/measure/targets.mjs";
import { SEED_TODAY } from "../scripts/fix/seed-data.mjs";
import { open } from "./press";
import { shot } from "./shots";

const THEMES = ["dark", "light", "strawberry-matcha"];

type Login = { cookies: Parameters<ReturnType<Page["context"]>["addCookies"]>[0] };
let login: Login;
let db: SupabaseClient;
let user_id: string;

test.use({ isMobile: true, hasTouch: true, storageState: { cookies: [], origins: [] } });

// One sign-in for the whole file, because the local server allows only 30 in five minutes.
test.beforeAll(async ({ browser, baseURL }) => {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMPTY_EMAIL, TEST_PASSWORD } = process.env;
  db = createClient(NEXT_PUBLIC_SUPABASE_URL!, NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: TEST_EMPTY_EMAIL!, password: TEST_PASSWORD! });
  if (error) throw error;
  user_id = data.user.id;

  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(TEST_EMPTY_EMAIL!);
  await page.getByLabel("Password").fill(TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/log");
  login = await context.storageState();
  await context.close();
});

test.beforeEach(async ({ page }) => {
  await page.context().addCookies(login.cookies);
  // The account is shared, so nothing may be stored with it.
  await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
  for (const helper of [...Object.values(shown), ...Object.values(paint)]) {
    await page.addInitScript(`globalThis.${helper.name} = ${helper}`);
  }
});

const button = (name: string | RegExp) => (page: Page) => page.getByRole("button", { name }).first();
const dialog = (page: Page) => page.getByRole("dialog");

type Made = "recipes" | "workouts";
/** What a recipe without ingredients and a session without lifts are made of. */
const EMPTY_ROWS = { recipes: { name: "Test dish", servings: 4 }, workouts: { log_date: SEED_TODAY } };

/** `path` ends in the id of the row that `needs` names. */
type View = { path: string; needs?: Made; press?: ((page: Page) => Locator)[] };
const VIEWS: Record<string, View> = {
  food: { path: "/log" },
  "a past day": { path: "/log?date=2026-12-21" },
  month: { path: "/log/month" },
  "my foods": { path: "/foods" },
  recipes: { path: "/recipes" },
  "a recipe": { path: "/recipes/", needs: "recipes" },
  trends: { path: "/trends" },
  profile: { path: "/goals" },
  progress: { path: "/progress" },
  train: { path: "/train" },
  "a workout": { path: "/train/", needs: "workouts" },
  "a lift": { path: "/exercise/bench_press" },
  "add food": { path: "/log", press: [button(/^Add food to/)] },
  describe: { path: "/log", press: [button(/^Add food to/), button("Describe")] },
  label: { path: "/log", press: [button(/^Add food to/), button("Label")] },
  "save a food": { path: "/foods", press: [button("Add")] },
  "new recipe": { path: "/recipes", press: [button("New recipe")] },
  "add ingredient": { path: "/recipes/", needs: "recipes", press: [button("Add ingredient")] },
  "weigh in": { path: "/progress", press: [button("Weigh in")] },
  "which day": { path: "/train", press: [button("Past day")] },
  "add exercise": { path: "/train/", needs: "workouts", press: [button("Add exercise")] },
};

/** Runs `check` while the account has the one empty row that a view needs, if any. */
async function withRow(table: Made | undefined, check: (id: string) => Promise<void>) {
  if (!table) return check("");
  const { data, error } = await db.from(table).insert({ user_id, ...EMPTY_ROWS[table] }).select("id").single();
  if (error) throw error;
  try {
    await check(data.id);
  } finally {
    const gone = await db.from(table).delete().eq("id", data.id);
    if (gone.error) throw gone.error;
  }
}

async function show(page: Page, { path, press }: View, id: string) {
  await open(page, path + id);
  await page.addStyleTag({ content: "*{transition:none!important}" });
  for (const target of press ?? []) await target(page).click();
  const area = press ? dialog(page) : page.locator("html");
  await area.waitFor();
  // Sheets slide in, and rings are drawn a moment later.
  await page.waitForTimeout(700);
  return area;
}

const wear = (page: Page, theme: string) =>
  page.evaluate(
    ([all, wanted]) => {
      document.documentElement.classList.remove(...all);
      document.documentElement.classList.add(wanted as string);
    },
    [THEMES, theme] as const,
  );

const textSize = (page: Page, percent: number) =>
  page.evaluate((size) => void (document.documentElement.style.fontSize = `${size}%`), percent);

/** What a sum or an average of nothing turns into when nobody looks after it. */
const BROKEN = /\b(NaN|undefined|null|Infinity|Invalid)\b/;

/** Texts and controls that leave the screen, and buttons that are smaller than their words. */
function pastTheEdge(area: Element) {
  const width = document.documentElement.clientWidth;
  return [...area.querySelectorAll("h1, h2, p, button, a[href], input, [data-slot=empty]")].flatMap((el) => {
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || el.closest(".sr-only")) return [];
    const name = el.getAttribute("aria-label") ?? (el.textContent!.trim().slice(0, 40) || el.id);
    const range = document.createRange();
    range.selectNodeContents(el);
    const spills = [...range.getClientRects()].some(
      (line) =>
        line.width > 0 &&
        (line.left < box.left - 1 || line.right > box.right + 1 || line.top < box.top - 1 || line.bottom > box.bottom + 1),
    );
    return [
      ...(box.left < -1 || box.right > width + 1 ? [`${name} is past the screen`] : []),
      ...(spills && el.matches("button, a[href]") ? [`${name} is larger than its button`] : []),
    ];
  });
}

type Text = { text: string; color: number[]; layers: number[][] };
type Target = { name: string; w: number; h: number };

for (const [name, view] of Object.entries(VIEWS)) {
  test(`F-184 ${name} of an account without data can be read and used`, async ({ page }) => {
    const crashes: string[] = [];
    page.on("pageerror", (e) => crashes.push(e.message));
    const picture = name.replaceAll(" ", "-");

    await withRow(view.needs, async (id) => {
      for (const [width, percent] of [[390, 100], [1440, 100], [390, 200]]) {
        const at = `${percent}% text at ${width} px`;
        await page.setViewportSize({ width, height: 844 });
        const area = await show(page, view, id);
        if (percent !== 100) {
          await textSize(page, percent);
          await page.waitForTimeout(700);
        }
        expect.soft(await page.evaluate(() => innerWidth), `${at}: width of the page`).toBe(width);
        expect.soft(await area.innerText(), at).not.toMatch(BROKEN);
        expect.soft(await area.evaluate(pastTheEdge), at).toEqual([]);
        if (width !== 390 || percent !== 100) {
          await shot(page, `${picture}-${percent}-${width}`);
          continue;
        }

        const small = tooSmall(await page.evaluate(collectTargets, await area.elementHandle())) as Target[];
        expect.soft(small.map((t) => `${t.name} ${t.w} × ${t.h}`), `${at}: small targets`).toEqual([]);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        expect.soft(violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(" ")}`)), at).toEqual([]);
        for (const theme of THEMES) {
          await wear(page, theme);
          await shot(page, `${picture}-${theme}`);
          const texts: Text[] = await page.evaluate(collectTexts, await area.elementHandle());
          expect.soft(texts.length, `${theme}: texts`).toBeGreaterThan(0);
          const faint = tooFaint(texts) as Text[];
          expect.soft(faint.map((t) => `${t.text} ${contrastOf(t).toFixed(2)}`), `${theme}: faint`).toEqual([]);
        }
      }
    });
    expect.soft(crashes, "errors in the browser").toEqual([]);
  });
}

for (const name of ["add food", "save a food", "add ingredient"]) {
  test(`F-281 ${name} does not count foods as saved for an account that saved none`, async ({ page }) => {
    const view = VIEWS[name];
    await withRow(view.needs, async (id) => {
      const sheet = await show(page, view, id);
      await expect(sheet.getByText("Search your foods")).toBeVisible();
      await shot(page, name.replaceAll(" ", "-"));
      expect.soft(await sheet.innerText()).not.toMatch(/\d+ saved/);
    });
  });
}

test("F-184 Set targets on Food stays on screen with all its words at large text", async ({ page }) => {
  await open(page, "/log");
  const link = page.getByRole("link", { name: "Set targets" });
  const card = page.locator("[data-slot=card]", { has: link });
  for (const [width, percent] of [[390, 100], [360, 100], [320, 100], [390, 200], [360, 200], [320, 200]]) {
    const at = `${percent}% text at ${width} px`;
    await page.setViewportSize({ width, height: 844 });
    await textSize(page, percent);
    await page.waitForTimeout(300);
    await shot(page, `set-targets-${percent}-${width}`);
    expect.soft(await card.evaluate(pastTheEdge), at).toEqual([]);
    const [outer, inner] = [(await card.boundingBox())!, (await link.boundingBox())!];
    expect.soft(inner.x + inner.width, `${at}: end of the button`).toBeLessThanOrEqual(outer.x + outer.width - 15);
    if (percent === 100) {
      const words = (await card.locator("p").first().boundingBox())!;
      expect.soft(inner.x, `${at}: the button stands beside the words`).toBeGreaterThan(words.x + words.width);
    }
  }
});
