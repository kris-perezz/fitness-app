import test from "node:test";
import assert from "node:assert/strict";

import { readCommas } from "./typed-number.ts";

test("F-242 a comma is a thousand only in front of exactly three digits", () => {
  const cases: [string, string][] = [
    ["2,200", "2200"],
    ["12,500", "12500"],
    ["100,000", "100000"],
    ["1,234,567", "1234567"],
    ["1,250.5", "1250.5"],
    ["1,250.", "1250."],
    [" 2,200 ", " 2200 "],
    ["-2,200", "-2200"],
  ];
  for (const [typed, read] of cases) assert.equal(readCommas(typed), read, `"${typed}"`);
});

test("F-242 any other comma is a decimal point", () => {
  const cases: [string, string][] = [
    ["72,5", "72.5"],
    ["2,", "2."],
    ["2,20", "2.20"],
    ["1,2500", "1.2500"],
    ["0,125", "0.125"],
    [",125", ".125"],
    ["2200", "2200"],
    ["72.5", "72.5"],
    ["", ""],
    ["abc", "abc"],
  ];
  for (const [typed, read] of cases) assert.equal(readCommas(typed), read, `"${typed}"`);
});

test("F-242 commas that fit neither reading leave no number", () => {
  for (const typed of ["1,234,5", "1.250,5", "1,25.5", "2,,200", "1234,567,890"]) {
    assert.ok(Number.isNaN(Number(readCommas(typed))), `"${typed}"`);
  }
});
