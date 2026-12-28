import { reach } from "@/lib/reach";

/** By what was being saved, the id of each new row whose answer never came. */
const unanswered = new Map<string, string>();

/**
 * Saves a new row under an id chosen here. A lost answer does not say whether the row was stored, so
 * saving the same thing again uses the same id, and the server writes over that row instead of adding one.
 */
export async function once<T>(what: string, send: (id: string) => Promise<T>): Promise<T> {
  const id = unanswered.get(what) ?? crypto.randomUUID();
  let answered = true;
  const result = await reach(
    send(id).catch((error: unknown) => {
      answered = false;
      throw error;
    }),
  );
  if (answered) unanswered.delete(what);
  else unanswered.set(what, id);
  return result;
}

/** A row that is on the screen is known to be stored, so saving the same thing again means another one. */
export function arrived(ids: string[]) {
  for (const [what, id] of unanswered) if (ids.includes(id)) unanswered.delete(what);
}
