/**
 * A same-site path to go to after signing in, or the default. Resolved the way
 * a browser would, because the URL parser drops tabs and newlines: "/\t/host"
 * passes a string check and still lands on another origin.
 */
export function safeNext(next: string | null | undefined, fallback = "/log"): string {
  if (!next?.startsWith("/")) return fallback;
  const base = "http://same.invalid";
  const url = new URL(next, base);
  return url.origin === base ? url.pathname + url.search + url.hash : fallback;
}
