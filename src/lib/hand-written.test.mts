import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const HAND_WRITTEN = {
  "bottom-nav": ["Tabs", "NavigationMenu", "Sidebar"],
  "calorie-ring": ["Chart"],
  "day-rings": ["Chart"],
};

/** The comments above the first statement, where AGENTS.md asks for the reason. */
function topComments(text: string) {
  const start = /^"use client";/.exec(text)?.[0].length ?? 0;
  const ranges = [
    ...(ts.getLeadingCommentRanges(text, start) ?? []),
    ...(ts.getTrailingCommentRanges(text, start) ?? []),
  ];
  return ranges.map(({ pos, end }) => text.slice(pos, end)).join("\n");
}

for (const [name, considered] of Object.entries(HAND_WRITTEN)) {
  test(`F-026 ${name} says at its top which registry components lost`, () => {
    const comments = topComments(readFileSync(`src/components/${name}.tsx`, "utf8"));
    assert.match(comments, /\bregistry\b/);
    for (const component of considered) assert.ok(comments.includes(`\`${component}\``), component);
  });
}
