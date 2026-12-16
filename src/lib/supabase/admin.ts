import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

/**
 * Bypasses RLS. Only for writing shared Health Canada and Open Food Facts rows,
 * whose numbers this server fetched itself; users cannot write those directly.
 * Built per call so a missing key breaks those writes, not every action.
 */
export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing environment variable: SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}
