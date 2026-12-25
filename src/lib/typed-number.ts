/** A thousand never starts with 0, so 0,125 stays an eighth. */
const THOUSANDS = /^\s*-?[1-9]\d{0,2}(,\d{3})+(\.\d*)?\s*$/;

/**
 * Rewrites the commas of a typed number so that Number() can read it. The app writes 2,200 itself,
 * and other regions write 72,5, so only exactly three digits behind a comma make it a thousand.
 */
export function readCommas(typed: string): string {
  return typed.replaceAll(",", THOUSANDS.test(typed) ? "" : ".");
}
