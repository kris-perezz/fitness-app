const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * Throws unless the app would talk to a Supabase on this machine.
 * An unset URL is refused too: Next.js would then read .env.local, which points at production.
 * @param {Record<string, string | undefined>} env
 */
export function assertLocalSupabase(env = process.env) {
  if (env.ALLOW_PROD_TEST_USER === "1") return;
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  if (LOCAL_HOSTS.has(host)) return;
  throw new Error(
    `Refusing to run: NEXT_PUBLIC_SUPABASE_URL is ${host ? `on ${host}` : "not set to a valid URL"}, not local Supabase. ` +
      "Set it to http://127.0.0.1:54321 in the process environment.",
  );
}
