import test from "node:test";
import assert from "node:assert/strict";

import * as chart from "./chart.ts";

type Pen = Record<"moveTo" | "lineTo", (x: number, y: number) => void>;
type Curve = { lineStart(): void; lineEnd(): void; point(x: number, y: number): void };
const { joins, lineWithBreaks } = chart as unknown as {
  joins: (dates: string[], longest: number) => boolean;
  lineWithBreaks: (dates: string[], longest: number, alone?: number) => (pen: Pen) => Curve;
};

/** What a curve draws for points 10 px apart, in the words of an SVG path. */
function drawn(curve: (pen: Pen) => Curve, points: number) {
  const path: string[] = [];
  const line = curve({
    moveTo: (x, y) => void path.push(`M${x},${y}`),
    lineTo: (x, y) => void path.push(`L${x},${y}`),
  });
  line.lineStart();
  for (let n = 0; n < points; n += 1) line.point(n * 10, n);
  line.lineEnd();
  return path.join(" ");
}

test("F-107 a line joins days up to the longest gap and breaks after it", () => {
  const days = ["2026-01-01", "2026-02-12", "2026-03-27", "2026-04-01"];
  assert.equal(drawn(lineWithBreaks(days, 42), 4), "M0,0 L10,1 M20,2 L30,3");
  assert.equal(joins(days, 42), true);
});

test("F-107 a day alone between two breaks gets a short mark where asked", () => {
  const days = ["2026-01-01", "2026-03-01", "2026-05-01", "2026-05-02"];
  assert.equal(drawn(lineWithBreaks(days, 42, 3), 4), "M-3,0 L3,0 M7,1 L13,1 M20,2 L30,3");
  assert.equal(drawn(lineWithBreaks(days, 42), 4), "M0,0 M10,1 M20,2 L30,3");
  assert.equal(joins(days.slice(0, 3), 42), false);
  assert.equal(joins(days.slice(0, 1), 42), false);
});
