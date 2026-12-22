import { cpSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const copy = path("./db/supabase/migrations/");

// Cleared first, so a migration renamed or removed at the source cannot linger in the copy.
rmSync(copy, { recursive: true, force: true });
cpSync(path("../../supabase/migrations/"), copy, { recursive: true });
// Data production has but no migration creates.
cpSync(path("./db/local-migrations/"), copy, { recursive: true });
console.log(`Copied ${readdirSync(copy).length} migrations to scripts/fix/db/supabase/migrations`);
