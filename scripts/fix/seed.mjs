// Resets both test users to fixed data: node scripts/fix/with-local-db.mjs seed
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertLocalSupabase } from "./local-only.mjs";

// It holds the service role key, so not even the production opt-in may let it through.
assertLocalSupabase({ ...process.env, ALLOW_PROD_TEST_USER: undefined });

const { buildSeed, CATALOG_EXERCISES, CATALOG_FOODS, newAccountSettings } = await import("./seed-data.mjs");

const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  TEST_EMAIL,
  TEST_EMPTY_EMAIL,
  TEST_PASSWORD,
} = process.env;
if (!TEST_EMAIL || !TEST_EMPTY_EMAIL || !TEST_PASSWORD) throw new Error("Run this through with-local-db.mjs");

const connect = (key) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = connect(serviceKey);

const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

// Deleting these takes recipe ingredients, workout slots and sets with them.
const OWNER = {
  intake_entries: "user_id",
  recipes: "user_id",
  workouts: "user_id",
  weigh_ins: "user_id",
  day_goals: "user_id",
  pinned_exercises: "user_id",
  daily_steps: "user_id",
  health_samples: "user_id",
  exercises: "created_by",
  foods: "created_by",
};

/** Signed in as the user, so row-level security also keeps every write to their own rows. */
async function signIn(email) {
  const db = connect(anonKey);
  const { user } = must(await db.auth.signInWithPassword({ email, password: TEST_PASSWORD }), `sign in ${email}`);
  console.log(`${email} is ${user.id}`);
  return { db, id: user.id };
}

async function clear({ db, id }) {
  for (const [table, owner] of Object.entries(OWNER)) {
    // Users may not delete exercises or Open Food Facts rows, and the refusal is silent.
    const client = owner === "created_by" ? admin : db;
    must(await client.from(table).delete().eq(owner, id), `clear ${table}`);
  }
}

async function catalog(db, table, ids) {
  const rows = must(await db.from(table).select("*").in("id", ids), `read ${table}`);
  const missing = ids.filter((id) => !rows.some((r) => r.id === id));
  if (missing.length > 0) throw new Error(`Not in ${table}: ${missing.join(", ")}`);
  return rows;
}

/** Reads one table back in full; the API caps a single response at 1000 rows. */
async function readBack(db, table, rows) {
  const owner = "user_id" in rows[0] ? "user_id" : "created_by" in rows[0] ? "created_by" : null;
  const order = ["id", "measured_at"].find((key) => key in rows[0]) ?? ("log_date" in rows[0] ? "log_date" : Object.keys(rows[0])[1]);
  const stored = [];
  for (let from = 0; ; from += 500) {
    let query = db.from(table).select("*").order(order).range(from, from + 499);
    if (owner) query = query.eq(owner, rows[0][owner]);
    const page = must(await query, `read back ${table}`);
    stored.push(...page);
    if (page.length < 500) return stored;
  }
}

const seeded = await signIn(TEST_EMAIL);
const empty = await signIn(TEST_EMPTY_EMAIL);
await clear(seeded);
await clear(empty);
must(await empty.db.from("nutrition_settings").upsert(newAccountSettings(empty.id)), "reset empty settings");

const seed = buildSeed(seeded.id, {
  foods: await catalog(seeded.db, "foods", CATALOG_FOODS),
  exercises: await catalog(seeded.db, "exercises", CATALOG_EXERCISES),
});

const hash = createHash("sha256");
for (const [table, rows] of Object.entries(seed)) {
  if (table === "nutrition_settings") must(await seeded.db.from(table).upsert(rows), table);
  else must(await (table === "foods" ? admin : seeded.db).from(table).insert(rows), `insert ${table}`);

  const stored = await readBack(seeded.db, table, rows);
  if (stored.length !== rows.length) throw new Error(`${table}: wrote ${rows.length}, found ${stored.length}`);
  // The user id differs between databases; everything else must not.
  hash.update(JSON.stringify(stored).replaceAll(seeded.id, "user"));
  console.log(`${table}: ${rows.length}`);
}
console.log(`fingerprint ${hash.digest("hex").slice(0, 16)}`);
