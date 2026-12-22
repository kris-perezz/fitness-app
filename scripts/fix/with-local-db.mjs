// Runs one npm script against local Supabase: node scripts/fix/with-local-db.mjs test:e2e [args]
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase } from "./local-only.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const [script, ...args] = process.argv.slice(2);
const { scripts } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
if (!Object.hasOwn(scripts, script ?? "")) throw new Error(`Not an npm script: ${script}`);

const status = spawnSync(
  process.execPath,
  ["node_modules/supabase/dist/supabase.js", "--workdir", "scripts/fix/db", "status", "-o", "json"],
  { cwd: root, encoding: "utf8" },
);
if (status.status !== 0) throw new Error(`Local Supabase is not running:\n${status.stderr}`);
const local = JSON.parse(status.stdout);

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: local.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
  // Next.js would otherwise read the real key from .env.local.
  OPENAI_API_KEY: "disabled-for-tests",
  TEST_EMAIL: "e2e@example.test",
  TEST_EMPTY_EMAIL: "e2e-empty@example.test",
  TEST_PASSWORD: "local-only-password",
};
delete env.ALLOW_PROD_TEST_USER;
assertLocalSupabase(env);

const admin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
for (const email of [env.TEST_EMAIL, env.TEST_EMPTY_EMAIL]) {
  const { error } = await admin.auth.admin.createUser({ email, password: env.TEST_PASSWORD, email_confirm: true });
  if (error && error.code !== "email_exists") throw error;
}

// npm is a .cmd file on Windows, which only starts through a shell.
const command = ["npm", "run", script, "--", ...args.map((a) => JSON.stringify(a))].join(" ");
const run = spawnSync(command, { cwd: root, env, stdio: "inherit", shell: true });
process.exitCode = run.status ?? 1;
