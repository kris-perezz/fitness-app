import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const load = () => import("./local-only.mjs");

// --list loads the config but starts no server, browser or test.
function listBrowserTests(url) {
  const env = { ...process.env };
  delete env.ALLOW_PROD_TEST_USER;
  delete env.NEXT_PUBLIC_SUPABASE_URL;
  if (url) env.NEXT_PUBLIC_SUPABASE_URL = url;
  const run = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "--list"], {
    cwd: root,
    env,
    encoding: "utf8",
  });
  return { status: run.status, output: run.stdout + run.stderr };
}

test("browser tests refuse a hosted Supabase project", () => {
  const { status, output } = listBrowserTests("https://example.supabase.co");
  assert.notEqual(status, 0);
  assert.match(output, /Refusing to run/);
});

test("browser tests refuse when the URL is unset, since .env.local would supply it", () => {
  const { status, output } = listBrowserTests();
  assert.notEqual(status, 0);
  assert.match(output, /Refusing to run/);
});

test("browser tests load against local Supabase", () => {
  const { status, output } = listBrowserTests("http://127.0.0.1:54321");
  assert.equal(status, 0, output);
  assert.match(output, /Total: \d+ tests/);
});

test("only loopback hosts count as local", async () => {
  const { assertLocalSupabase } = await load();
  for (const url of ["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321"]) {
    assert.doesNotThrow(() => assertLocalSupabase({ NEXT_PUBLIC_SUPABASE_URL: url }), url);
  }
  for (const url of [
    undefined,
    "",
    "not a url",
    "https://example.supabase.co",
    "http://127.0.0.1.example.com",
    "http://localhost@example.com",
    "https://example.com/?u=http://127.0.0.1",
  ]) {
    assert.throws(() => assertLocalSupabase({ NEXT_PUBLIC_SUPABASE_URL: url }), /Refusing to run/, String(url));
  }
});

test("only the exact value 1 allows a hosted project", async () => {
  const { assertLocalSupabase } = await load();
  const url = "https://example.supabase.co";
  assert.doesNotThrow(() => assertLocalSupabase({ NEXT_PUBLIC_SUPABASE_URL: url, ALLOW_PROD_TEST_USER: "1" }));
  for (const flag of ["", "0", "false"]) {
    assert.throws(() => assertLocalSupabase({ NEXT_PUBLIC_SUPABASE_URL: url, ALLOW_PROD_TEST_USER: flag }));
  }
});
