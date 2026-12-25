/** Rewrites the commas of a typed number so that Number() can read it. */
export function readCommas(typed: string): string {
  return typed.replaceAll(",", ".");
}
