const PREFIXES = ["set-draft:", "edits:"] as const;

/** Names what was typed and not saved yet. Its prefix is how signing out finds it. */
export type KeptKey = `${(typeof PREFIXES)[number]}${string}`;

// For a browser that refuses storage: what was typed must still last until the app is closed.
const memory = new Map<string, string>();

/** Whatever was kept last, so its shape is for the caller to check. */
export function readKept(key: KeptKey): unknown {
  try {
    return JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function keep(key: KeptKey, value: unknown) {
  const text = JSON.stringify(value);
  try {
    localStorage.setItem(key, text);
    memory.delete(key);
  } catch {
    memory.set(key, text);
  }
}

// Too large for the browser's storage, so a photo lasts until the page is loaded again.
const photos = new Map<KeptKey, string>();

export const keptPhoto = (key: KeptKey) => photos.get(key) ?? null;

export function keepPhoto(key: KeptKey, photo: string | null) {
  if (photo === null) photos.delete(key);
  else photos.set(key, photo);
}

export function forgetKept(key: KeptKey) {
  photos.delete(key);
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {}
}

/** The first key in the alphabet that starts like this and has something kept. */
export function firstKept(start: KeptKey): KeptKey | null {
  const keys = [...memory.keys()];
  try {
    keys.push(...Object.keys(localStorage));
  } catch {}
  return (keys.filter((key) => key.startsWith(start)).sort()[0] as KeptKey | undefined) ?? null;
}

const OWNER = "kept-by";

/** A login that ran out leaves everything behind, for the same person only. */
export function keepOnlyFor(account: string) {
  try {
    const owner = localStorage.getItem(OWNER);
    if (owner === account) return;
    // Without an owner it was typed before owners were noted, most likely by this person.
    if (owner !== null) forgetAllKept();
    localStorage.setItem(OWNER, account);
  } catch {}
}

/** The next person to use this phone must not find what was typed. */
export function forgetAllKept() {
  photos.clear();
  memory.clear();
  try {
    for (const key of Object.keys(localStorage)) {
      if (PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
    }
  } catch {}
}
