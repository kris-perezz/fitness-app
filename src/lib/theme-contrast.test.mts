import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { contrastOf } from "../../scripts/fix/measure/contrast.mjs";

const CSS = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const THEMES = { light: ":root", dark: ".dark", strawberry: ".strawberry-matcha" };

type Color = [lightness: number, chroma: number, hue: number];

function tokensOf(selector: string) {
  const start = CSS.indexOf(`\n${selector} {`);
  assert.notEqual(start, -1, `${selector} is in the stylesheet`);
  const block = CSS.slice(start, CSS.indexOf("\n}", start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

function toRgb([lightness, chroma, hue]: Color) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => {
    const c = Math.min(1, Math.max(0, v));
    return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  });
}

/** `card`, `primary/90` for a see-through one, or `secondary+foreground/5` for one mixed into another. */
function paint(tokens: Record<string, string>, name: string): number[] {
  const parse = (token: string): Color | number[] => {
    const value = tokens[token];
    assert.ok(value, `--${token} is set`);
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    if (alias) return parse(alias[1]);
    const hex = /^#([\da-f]{6})$/i.exec(value);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(255);
    const parts = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ [\d.]+%)?\)$/.exec(value);
    assert.ok(parts, `--${token} is a colour this test can read: ${value}`);
    return [+parts[1], +parts[2], +parts[3]];
  };
  const strength = (token: string) => +(/ \/ ([\d.]+)%\)$/.exec(tokens[token])?.[1] ?? 100) / 100;
  const rgb = (color: Color | number[]) => (color.length === 4 ? color.slice(0, 3) : toRgb(color as Color));

  const [base, mixed] = name.split("+");
  const [token, percent] = (mixed ?? base).split("/");
  if (!mixed) return [...rgb(parse(token)), strength(token) * (percent ? +percent / 100 : 1)];
  assert.equal(strength(base) * strength(token), 1, `${name} mixes solid colours`);
  const share = +percent / 100;
  const [below, above] = [parse(base), parse(token)];
  return [...toRgb([0, 1, 2].map((i) => (i === 2 ? below[2] : below[i] * (1 - share) + above[i] * share)) as Color), 1];
}

const TEXT = 4.5;
// Icons and focus rings.
const MARK = 3;

type Pair = [color: string, grounds: string[], needed: number, themes?: (keyof typeof THEMES)[]];

function faintOf(pairs: Pair[]) {
  const faint: string[] = [];
  for (const [theme, selector] of Object.entries(THEMES)) {
    const tokens = tokensOf(selector);
    for (const [color, grounds, needed, themes] of pairs) {
      if (themes && !themes.includes(theme as keyof typeof THEMES)) continue;
      for (const ground of grounds) {
        // Behind a see-through outermost ground, contrastOf would assume white.
        const [token] = ground.split(" ").at(-1)!.split(/[+/]/);
        const value = tokens[token];
        const parts = /^(#[\da-f]{6}|var\(.+\)|oklch\([^/]+\))$/i.exec(value);
        assert.ok(parts, `--${token} is a solid colour: ${value}`);
        const layers = ground.split(" ").map((layer) => paint(tokens, layer));
        const ratio = contrastOf({ color: paint(tokens, color), layers });
        if (ratio < needed) faint.push(`${theme}: ${color} on ${ground} ${ratio.toFixed(2)}, needs ${needed}`);
      }
    }
  }
  return faint;
}

// The pairs the app draws. Charts and macro rings are measured on screen instead.
test("F-023 green text and text on a main button can be read in every theme", () => {
  const pairs: Pair[] = [
    ["primary", ["card", "popover"], TEXT],
    ["success", ["card"], TEXT],
    ["primary-foreground", ["primary", "primary/90 card", "primary/90 background"], TEXT],
  ];
  assert.deepEqual(faintOf(pairs), []);
});

test("F-193 amber text can be read in every theme", () => {
  assert.deepEqual(faintOf([["warning", ["card", "popover"], TEXT]]), []);
});

test("F-194 red text can be read in every theme, on the page too", () => {
  const pairs: Pair[] = [
    ["destructive", ["background", "card", "popover"], TEXT],
    ["destructive", ["destructive/10 card", "destructive/20 card", "destructive/20 background"], MARK],
    ["destructive", ["destructive/30 card", "destructive/30 background"], MARK, ["dark"]],
  ];
  assert.deepEqual(faintOf(pairs), []);
});

test("F-195 text on a secondary button can be read at rest and under a mouse", () => {
  assert.deepEqual(faintOf([["secondary-foreground", ["secondary", "secondary+foreground/5"], TEXT]]), []);
});

test("F-196 the edge of a field and a switch that is off stand out in every theme", () => {
  const pairs: Pair[] = [
    ["input", ["background", "card", "popover"], MARK],
    // The switch's thumb on its track.
    ["background", ["input card"], MARK, ["light", "strawberry"]],
    ["foreground", ["input card"], MARK, ["dark"]],
  ];
  assert.deepEqual(faintOf(pairs), []);
});

test("F-196 the edge of a field stands out from the strongest pink behind the strawberry page", () => {
  const tokens = tokensOf(THEMES.strawberry);
  // Moving and unevenly soft, so only full strength with all three overlapping is a safe bound.
  const orbs = ["orb-c", "orb-b", "orb-a"];
  for (const name of orbs) tokens[name] = tokensOf(`.${name}`).orb;
  const layers = [...orbs, "background"].map((name) => paint(tokens, name));
  assert.deepEqual(orbs.map((name, i) => [name, layers[i][3] > 0 && layers[i][3] < 1]), orbs.map((name) => [name, true]));
  const ratio = contrastOf({ color: paint(tokens, "input"), layers });
  assert.ok(ratio >= MARK, `input on the pink ${ratio.toFixed(2)}, needs ${MARK}`);
});

test("ordinary and muted text and the focus ring stand out in every theme", () => {
  const pairs: Pair[] = [
    ["foreground", ["background", "card", "popover", "muted", "accent"], TEXT],
    ["card-foreground", ["card"], TEXT],
    ["popover-foreground", ["popover"], TEXT],
    ["popover", ["popover-foreground", "popover-foreground/80 popover"], TEXT],
    ["accent-foreground", ["accent"], TEXT],
    ["muted-foreground", ["background", "card", "popover", "muted", "accent"], TEXT],
    ["ring", ["background", "card", "popover"], MARK],
  ];
  assert.deepEqual(faintOf(pairs), []);
});
