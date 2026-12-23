import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const FROZEN = "2031-05-06T07:08:09.000Z";

function run(args, env = {}) {
  return spawnSync(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, encoding: "utf8" });
}

function underFrozenClock(expression, now = FROZEN) {
  const code = `console.log(JSON.stringify(${expression}))`;
  return run(["--import", "./scripts/fix/measure/clock.mjs", "-e", code], { FROZEN_NOW: now });
}

test("measuring refuses a hosted Supabase project, even with the production opt-in", () => {
  const { status, stderr } = run(["scripts/fix/measure.mjs"], {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    ALLOW_PROD_TEST_USER: "1",
  });
  assert.notEqual(status, 0);
  assert.match(stderr, /Refusing to run/);
});

test("the server clock freezes the current day but not token expiry times", () => {
  const { stdout, stderr } = underFrozenClock("[new Date(), new Date(0), new Date() instanceof Date, Date.now()]");
  assert.notEqual(stdout, "", stderr);
  const [now, epoch, isDate, real] = JSON.parse(stdout);
  assert.equal(now, FROZEN);
  assert.equal(epoch, "1970-01-01T00:00:00.000Z");
  assert.equal(isDate, true);
  assert.ok(Math.abs(real - Date.now()) < 60_000, "Date.now() must stay real");
});

test("the server clock refuses to start without a valid time", () => {
  const { status, stderr } = underFrozenClock("1", "not a time");
  assert.notEqual(status, 0);
  assert.match(stderr, /FROZEN_NOW/);
});

const NO_FLAWS = {
  marks: { dark: { shapes: [], focus: [], states: [], fields: [] } },
  axe: { dark: [] },
  resized: { before: [], after: [] },
};

test("a target counts as too small when either side is under 44 px, except links inside text", async () => {
  const { tooSmall } = await import("./measure/targets.mjs");
  const target = (w, h, inline = false) => ({ w, h, inline });
  const small = [target(43.9, 44), target(44, 43.9), target(12, 12)];
  const fine = [target(44, 44), target(300, 48), target(40, 16, true)];
  assert.deepEqual(tooSmall([...fine, ...small]), small);
});

test("counts hold every measured screen, zeros included", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const counts = countRules({
    log: { targets: [{ w: 44, h: 44, inline: false }], texts: { dark: [] }, boxes: [], ...NO_FLAWS },
    foods: { targets: [{ w: 340, h: 32, inline: false }], texts: { dark: [] }, boxes: [], ...NO_FLAWS },
  });
  assert.deepEqual(counts["INT-01"], { log: 0, foods: 1 });
});

test("the 14 screens use the review's names", async () => {
  const { SCREENS } = await import("./measure/screens.mjs");
  const map = JSON.parse(readFileSync(new URL("../../docs/fix/row-map.json", import.meta.url), "utf8"));
  const known = new Set([...Object.keys(map.fail), ...Object.keys(map.gap)].map((key) => key.split(" ")[0]));
  assert.equal(Object.keys(SCREENS).length, 14);
  assert.deepEqual(Object.keys(SCREENS).filter((name) => !known.has(name)), []);
});

test("every rule the review failed is counted, or listed as unmeasured with a reason, never both", async () => {
  const { RULES } = await import("./measure/rules.mjs");
  const { countCode } = await import("./measure/code.mjs");
  const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const map = readJson("../../docs/fix/row-map.json");
  const { unmeasured, limits } = readJson("./measure/unmeasured.json");
  const failed = new Set(Object.keys(map.fail).map((key) => key.split(" ")[1]));
  const counted = new Set([...Object.keys(RULES), ...Object.keys(countCode({}))]);
  const listed = new Set(Object.keys(unmeasured));
  assert.deepEqual([...failed.difference(counted.union(listed))], [], "neither counted nor listed");
  assert.deepEqual([...listed.intersection(counted)], [], "both counted and listed");
  assert.deepEqual([...listed.difference(failed)], [], "listed, but the review did not fail it");
  assert.deepEqual(Object.keys(limits).filter((rule) => !counted.has(rule)), [], "a limit of a rule that is not counted");
  const empty = Object.entries({ ...unmeasured, ...limits }).filter(([, reason]) => !/\S+ \S+/.test(reason));
  assert.deepEqual(empty, [], "without a reason");
});

test("a new count passes the baseline only when nothing rose, vanished or was never saved", async () => {
  const { compare } = await import("./baseline.mjs");
  const saved = JSON.stringify({ "COL-01": { log: { dark: 2, light: 1 } }, "COD-03": { app: 5 } });
  const same = compare(saved, saved);
  assert.deepEqual({ ...same }, { worse: [], unsaved: [], lower: [] });
  const changed = compare(saved, JSON.stringify({ "COL-01": { log: { dark: 3 } }, "COD-03": { app: 4, registry: 0 } }));
  assert.deepEqual(changed.worse, ["raised: COL-01 log dark from 2 to 3", "removed: COL-01 log light"]);
  assert.deepEqual(changed.unsaved, ["COD-03 registry"]);
  assert.deepEqual(changed.lower, ["COD-03 app from 5 to 4"]);
});

test("without a baseline every count is unsaved", async () => {
  const { compare } = await import("./baseline.mjs");
  assert.deepEqual(compare(null, '{"INT-01":{"log":0}}'), { worse: [], unsaved: ["INT-01 log"], lower: [] });
});

test("the committed baseline holds every counted rule on every screen and overlay", async () => {
  const { RULES } = await import("./measure/rules.mjs");
  const { countCode } = await import("./measure/code.mjs");
  const { MESSAGES, OVERLAYS } = await import("./measure/overlays.mjs");
  const { SCREENS } = await import("./measure/screens.mjs");
  const baseline = JSON.parse(readFileSync(new URL("../../docs/fix/baseline.json", import.meta.url), "utf8"));
  const views = [...Object.keys(SCREENS), ...Object.keys(OVERLAYS), ...Object.keys(MESSAGES)];
  const code = Object.entries(countCode({})).map(([rule, parts]) => [rule, Object.keys(parts)]);
  const expected = Object.fromEntries([...Object.keys(RULES).map((rule) => [rule, views]), ...code]);
  assert.deepEqual(Object.fromEntries(Object.entries(baseline).map(([rule, parts]) => [rule, Object.keys(parts)])), expected);
});

test("the 12 overlays use the review's names, and each opens on a measured screen", async () => {
  const { OVERLAYS } = await import("./measure/overlays.mjs");
  const { SCREENS } = await import("./measure/screens.mjs");
  const map = JSON.parse(readFileSync(new URL("../../docs/fix/row-map.json", import.meta.url), "utf8"));
  const reviewed = new Set([...Object.keys(map.fail), ...Object.keys(map.gap)].map((key) => key.split(" ")[0]));
  const missed = [...reviewed].filter((name) => /^[a-z]+$/.test(name) && !(name in SCREENS) && !(name in OVERLAYS));
  assert.deepEqual(missed, []);
  // The set form opens inside the workout screen, so the review has no name for it.
  assert.deepEqual(Object.keys(OVERLAYS).filter((name) => !reviewed.has(name)), ["setform"]);
  assert.equal(Object.keys(OVERLAYS).length, 13);
  assert.deepEqual(Object.values(OVERLAYS).filter(({ on }) => !(on in SCREENS)), []);
});

test("a measured area holds the area itself and what is inside it, and nothing else", async () => {
  const { within } = await import("./measure/shown.mjs");
  const area = (own) => ({ matches: (s) => s === own, querySelectorAll: (s) => [`${s} inside`] });
  const sheet = area("div");
  assert.deepEqual(within(sheet, "div"), [sheet, "div inside"]);
  assert.deepEqual(within(sheet, "button"), ["button inside"]);
});

const text = (color, layers, more = {}) => ({ color, layers, size: 14, weight: 400, disabled: false, ...more });
const WHITE = [255, 255, 255, 1];

test("contrast blends see-through text and backgrounds before comparing them", async () => {
  const { contrastOf } = await import("./measure/contrast.mjs");
  const ratio = (color, layers) => +contrastOf(text(color, layers)).toFixed(2);
  assert.equal(ratio([0, 0, 0, 1], [WHITE]), 21);
  assert.equal(ratio([102, 102, 102, 1], [[23, 23, 23, 1]]), 3.12);
  // Nearest layer first: half black over white is mid grey, and so is half black text on white.
  assert.equal(ratio([255, 255, 255, 1], [[0, 0, 0, 0.5], WHITE]), 3.98);
  assert.equal(ratio([0, 0, 0, 0.5], [WHITE]), 3.98);
  assert.equal(ratio([0, 0, 0, 1], []), 21);
});

test("text is too faint under 4.5:1, or under 3:1 when large, unless it is disabled", async () => {
  const { tooFaint } = await import("./measure/contrast.mjs");
  // 3.98:1 on white.
  const grey = (more) => text([127.5, 127.5, 127.5, 1], [WHITE], more);
  const faint = [grey(), grey({ size: 23.9 }), grey({ size: 18.66, weight: 600 }), text([200, 200, 200, 1], [WHITE], { size: 40 })];
  const fine = [grey({ size: 24 }), grey({ size: 18.66, weight: 700 }), grey({ disabled: true }), text([0, 0, 0, 1], [WHITE])];
  assert.deepEqual(tooFaint([...fine, ...faint]), faint);
});

test("faint text is counted per theme, so one theme cannot hide another getting worse", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const faint = text([200, 200, 200, 1], [WHITE]);
  const page = { targets: [], texts: { dark: [], light: [faint], strawberry: [faint, faint] }, boxes: [], ...NO_FLAWS };
  const counts = countRules({ log: page });
  assert.deepEqual(counts["COL-01"], { log: { dark: 0, light: 1, strawberry: 2 } });
});

test("every padding, margin or gap that is not a multiple of 4 px counts, except hairlines", async () => {
  const { offGrid } = await import("./measure/scale.mjs");
  const box = (...spacing) => ({ el: "div", spacing, radii: [] });
  assert.deepEqual(offGrid([box(4, 8, 20, 32), box(1, 2, -1), box(-8, 15.99)]), []);
  const broken = offGrid([box(10, 10, 16), box(-6), box(3)]);
  assert.deepEqual(broken.map((b) => b.px), [10, 10, -6, 3]);
});

test("a box counts once when any corner is off the radius scale, while pills and circles pass", async () => {
  const { offRadius } = await import("./measure/scale.mjs");
  const box = (...radii) => ({ el: "div", spacing: [], radii });
  const fine = [box(), box("8px"), box("12px", "0px"), box("16px"), box("50%"), box("3.35544e+07px")];
  const off = [box("14px"), box("16px", "11.2px"), box("36.4px"), box("8px 10px")];
  assert.deepEqual(offRadius([...fine, ...off]), off);
});

test("a text counts when its size is off the type scale", async () => {
  const { offType } = await import("./measure/scale.mjs");
  const sized = (size) => ({ size });
  const off = [11, 12.8, 15, 18, 36].map(sized);
  assert.deepEqual(offType([...[12, 14, 16, 20, 24, 40].map(sized), ...off]), off);
});

test("a text is too small under 12 px, and running text on a reading page under 16 px", async () => {
  const { tooTiny } = await import("./measure/scale.mjs");
  const tiny = { size: 11, prose: false };
  const caption = { size: 14, prose: true };
  const texts = [tiny, caption, { size: 12, prose: false }, { size: 16, prose: true }];
  assert.deepEqual(tooTiny(texts, "progress"), [tiny]);
  assert.deepEqual(tooTiny(texts, "privacy"), [tiny, caption]);
  assert.deepEqual(tooTiny(texts, "terms"), [tiny, caption]);
});

test("spacing, radius and type are counted per screen from the dark theme", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const dark = [text([0, 0, 0, 1], [WHITE], { size: 14, prose: true }), text([0, 0, 0, 1], [WHITE], { size: 11 })];
  const page = { targets: [], texts: { dark }, boxes: [{ el: "div", spacing: [6, 6, 8], radii: ["14px"] }], ...NO_FLAWS };
  const counts = countRules({ log: page, terms: page });
  assert.deepEqual(counts["LAY-01"], { log: 2, terms: 2 });
  assert.deepEqual(counts["SHP-01"], { log: 1, terms: 1 });
  assert.deepEqual(counts["TYP-01"], { log: 1, terms: 1 });
  assert.deepEqual(counts["TYP-02"], { log: 1, terms: 2 });
});

const FAINT = { color: [200, 200, 200, 1], layers: [WHITE] };
const CLEAR = { color: [0, 0, 0, 1], layers: [WHITE] };

test("a chart mark is too faint under 3:1", async () => {
  const { faintMarks } = await import("./measure/marks.mjs");
  // 3.98:1 and 2.85:1 on white.
  const enough = { color: [127.5, 127.5, 127.5, 1], layers: [WHITE] };
  const tooLittle = { color: [153, 153, 153, 1], layers: [WHITE] };
  assert.deepEqual(faintMarks([CLEAR, FAINT, enough, tooLittle]), [FAINT, tooLittle]);
});

test("a state is unseen when nothing marks it or its clearest mark is under 3:1", async () => {
  const { unseen } = await import("./measure/marks.mjs");
  const bare = { name: "bare", marks: [] };
  const weak = { name: "weak", marks: [FAINT, FAINT] };
  const good = { name: "good", marks: [FAINT, CLEAR] };
  assert.deepEqual(unseen([bare, weak, good]), [bare, weak]);
});

test("marks and focus count in every theme, and states only in dark", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const lost = { name: "lost", marks: [] };
  const marks = {
    dark: { shapes: [FAINT, CLEAR], focus: [lost], states: [lost, lost], fields: [] },
    light: { shapes: [FAINT], focus: [lost, lost], states: [lost], fields: [] },
  };
  const off = (color) => text(color, [WHITE], { disabled: true });
  const texts = { dark: [off([200, 200, 200, 1]), off([0, 0, 0, 1]), text([200, 200, 200, 1], [WHITE])], light: [] };
  const counts = countRules({ log: { ...NO_FLAWS, targets: [], boxes: [], texts, marks } });
  assert.deepEqual(counts["COL-02"], { log: { dark: 2, light: 3 } });
  // One focus, two states and one disabled text.
  assert.deepEqual(counts["COL-07"], { log: 4 });
});

test("states and disabled texts count in the other themes too, apart from dark", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const lost = { name: "lost", marks: [] };
  const look = (focus, states) => ({ shapes: [], focus, states, fields: [] });
  const marks = { dark: look([lost], []), light: look([], []), strawberry: look([lost], [lost]) };
  const off = text([200, 200, 200, 1], [WHITE], { disabled: true });
  const texts = { dark: [], light: [off], strawberry: [off, off] };
  const counts = countRules({ log: { ...NO_FLAWS, targets: [], boxes: [], texts, marks } });
  assert.deepEqual(counts["COL-07"], { log: 1 });
  assert.deepEqual(counts["COL-07 other themes"], { log: { light: 1, strawberry: 4 } });
});

test("a field counts in every theme when neither its border nor its fill is seen", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const look = (...fields) => ({ shapes: [], focus: [], states: [], fields });
  const faint = { name: "faint", marks: [FAINT, FAINT] };
  const edged = { name: "edged", marks: [FAINT, CLEAR] };
  const marks = { dark: look(faint, edged), light: look(faint, faint) };
  const counts = countRules({ log: { ...NO_FLAWS, targets: [], boxes: [], texts: { dark: [] }, marks } });
  assert.deepEqual(counts["COL-02"], { log: { dark: 1, light: 2 } });
  assert.deepEqual(counts["COL-07"], { log: 0 });
});

// Boxes are [left, top, right, bottom]. The region is where the item can be seen or scrolled to.
const item = (id, box, more = {}) => ({
  id, el: "p", name: `item ${id}`, text: true, size: 14, large: 28,
  lines: [box], region: [0, -1e6, 390, 1e6], rest: [0, 0], holder: null, inside: [], layer: 0, ...more,
});

/** What is wrong with the items at 200% when each was fine at 100%. */
async function flawsOf(after, before = after.map(({ id }) => item(id, [0, id * 50, 100, id * 50 + 20]))) {
  const { lostWhenLarge } = await import("./measure/resize.mjs");
  return lostWhenLarge({ before, after }).map(({ id, why }) => `${id} ${why}`);
}

test("a text that does not grow with the text size counts", async () => {
  const { lostWhenLarge } = await import("./measure/resize.mjs");
  const at = (id, size, large, text = true) => item(id, [0, id * 50, 100, id * 50 + 20], { size, large, text });
  const before = [at(1, 14, 28), at(2, 11, 11), at(3, 14, 20.9), at(4, 14, 21), at(5, 14, 14, false)];
  assert.deepEqual(lostWhenLarge({ before, after: [] }).map(({ id, why }) => `${id} ${why}`), ["2 fixed", "3 fixed"]);
});

test("large text counts when it is cut by a card, by the screen or by its own box", async () => {
  const fine = item(1, [16, 0, 391, 40]);
  const pastScreen = item(2, [300, 100, 392, 140]);
  const pastCard = item(3, [16, 200, 100, 240], { region: [20, -1e6, 370, 1e6] });
  const shortened = item(4, [16, 300, 100, 340], { rest: [20, 0] });
  const clamped = item(5, [16, 400, 100, 440], { rest: [0, 32] });
  const tightLine = item(6, [16, 500, 100, 540], { rest: [0, 3] });
  assert.deepEqual(await flawsOf([fine, pastScreen, pastCard, shortened, clamped, tightLine]), ["2 cut", "3 cut", "4 cut", "5 cut"]);
});

test("large text counts when it runs out of its button", async () => {
  const button = item(1, [100, 0, 200, 60], { text: false });
  const label = item(2, [90, 10, 210, 50], { inside: [1], holder: [100, 0, 200, 60] });
  const snug = item(3, [100, 10, 200, 50], { inside: [1], holder: [100, 0, 200, 60] });
  assert.deepEqual(await flawsOf([button, label]), ["2 spills"]);
  assert.deepEqual(await flawsOf([button, snug]), []);
});

test("large text counts when it is drawn over other text or a field", async () => {
  const name = item(1, [16, 0, 200, 40]);
  const field = item(2, [150, 0, 300, 60], { text: false });
  const touching = item(3, [16, 36, 140, 76]);
  const inNav = item(4, [16, 0, 200, 40], { layer: 1 });
  // The part a card hides cannot cover anything.
  const hidden = item(5, [16, 100, 350, 140], { region: [0, -1e6, 300, 1e6] });
  const beside = item(6, [310, 100, 380, 140]);
  assert.deepEqual(await flawsOf([name, field, touching, inNav, hidden, beside]), ["2 covered", "5 cut"]);
});

test("a button and its label count once when both are cut", async () => {
  const button = item(1, [350, 0, 551, 60], { text: false });
  const label = item(2, [400, 10, 500, 50], { inside: [1], holder: [350, 0, 551, 60] });
  assert.deepEqual(await flawsOf([button, label]), ["1 cut"]);
});

test("what is already lost at the normal size does not count, even when a chart draws it again", async () => {
  const cut = item(1, [380, 0, 420, 20]);
  assert.deepEqual(await flawsOf([item(1, [380, 0, 460, 40])], [cut]), []);
  assert.deepEqual(await flawsOf([item(9, [380, 0, 460, 40], { name: cut.name })], [cut]), []);
  assert.deepEqual(await flawsOf([item(9, [380, 0, 460, 40])], [cut]), ["9 cut"]);
});

test("accessibility violations behind an overlay do not count, except what the overlay hides", async () => {
  const { violationsIn } = await import("./measure/axe.mjs");
  const node = (rule, inside) => ({ rule, impact: "serious", target: "a", inside });
  const own = node("aria-dialog-name", true);
  const caused = node("aria-hidden-focus", false);
  assert.deepEqual(violationsIn([own, node("color-contrast", false), caused]), [own, caused]);
});

test("violations are counted per theme, and losses at 200% once per screen", async () => {
  const { countRules } = await import("./measure/rules.mjs");
  const broken = { rule: "label", impact: "serious", target: "input", inside: true };
  const fixed = item(1, [0, 0, 100, 20], { large: 14 });
  const page = {
    ...NO_FLAWS, targets: [], texts: { dark: [] }, boxes: [],
    axe: { dark: [broken], light: [broken, broken] }, resized: { before: [fixed], after: [fixed] },
  };
  const counts = countRules({ log: page });
  assert.deepEqual(counts["A11Y-01"], { log: { dark: 1, light: 2 } });
  assert.deepEqual(counts["A11Y-06"], { log: 1 });
});

async function scan(source, path = "src/components/a.tsx") {
  const { scanCode } = await import("./measure/code.mjs");
  const found = scanCode({ [path]: source });
  return Object.fromEntries(Object.entries(found).map(([rule, hits]) => [rule, hits.map((hit) => hit.what)]));
}

test("colours written into the code count, while tokens and comments do not", async () => {
  const found = await scan(`
    // Was #fff, then rgb(0 0 0), then bg-black.
    const shadow = "drop-shadow(0 0 1px rgb(0 0 0 / 0.5))";
    const a = <p className="bg-card text-muted-foreground hover:bg-black/10 dark:text-red-500 border-(--color-border)" />;
    const b = <p className={\`stroke-[#ccc] \${shadow} fill-white\`} />;
  `);
  assert.deepEqual(found["COD-01"], ["rgb(", "bg-black", "text-red-500", "#ccc", "fill-white"]);
});

test("colours are allowed where the theme cannot reach", async () => {
  assert.deepEqual((await scan('const a = "#0a0a0a";', "src/app/icon.tsx"))["COD-01"], []);
  const viewport = 'export const viewport = { themeColor: [{ color: "#f5f5f5" }], other: "#eeeeee" };';
  assert.deepEqual((await scan(viewport, "src/app/layout.tsx"))["COD-01"], ["#eeeeee"]);
});

test("a fixed size counts unless a comment beside it gives the number", async () => {
  const found = await scan(`
    const a = "h-[68px] w-full data-[size=sm]:w-[24px] ml-[-0.3rem] max-h-[85dvh] w-[calc(100%-2rem)] ring-[3px]";
    /** About 180px on a phone. */
    const b = "h-[180px]";
    // Tall enough for five rows.
    const c = "h-[300px]";
  `);
  assert.deepEqual(found["COD-02"], ["h-[68px]", "w-[24px]", "ml-[-0.3rem]", "h-[300px]"]);
});

test("font sizes, corners and shadows count when written as arbitrary classes", async () => {
  const found = await scan(`
    const a = "text-[11px] text-sm md:text-[0.8rem] text-[color:red] rounded-xl rounded-(--cell-radius)";
    const b = "rounded-[2px] data-[size=sm]:rounded-t-[min(var(--radius-md),10px)] shadow-[var(--shadow-card)] shadow-sm";
    const c = "transition-[color,box-shadow]";
  `);
  assert.deepEqual(found["COD-03"], ["text-[11px]", "text-[0.8rem]"]);
  assert.deepEqual(found["COD-06"], ["rounded-[2px]", "rounded-t-[min(var(--radius-md),10px)]", "shadow-[var(--shadow-card)]"]);
});

test("an inline style counts once when any of its values never changes", async () => {
  const found = await scan(`
    const a = <p style={{ width: RING_SIZE, height: RING_SIZE }} />;
    const b = <p style={{ opacity: offset / 2, marginTop: 4 }} />;
    const c = <p style={{ transform: \`translateX(\${offset}px)\`, background: item.color }} />;
    const d = <p style={{ "--gap": 4 } as React.CSSProperties} />;
    const e = <p style={{ lineHeight: \`\${LINE_PX}px\` }} />;
  `);
  assert.deepEqual(found["COD-09"], ["width, height", "marginTop", "lineHeight"]);
});

test("code is counted apart for the app and the registry components, zeros included", async () => {
  const { countCode } = await import("./measure/code.mjs");
  const counts = countCode({
    "src/components/ui/button.tsx": 'const a = "text-[0.8rem]";',
    "src/components/nav.tsx": 'const a = "text-[11px]"; const b = "text-[11px] bg-white";',
  });
  assert.deepEqual(counts["COD-03"], { app: 2, registry: 1 });
  assert.deepEqual(counts["COD-01"], { app: 1, registry: 0 });
  assert.deepEqual(counts["COD-09"], { app: 0, registry: 0 });
});
