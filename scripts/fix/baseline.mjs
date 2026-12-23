// Compares two sets of failure counts, both given as JSON text.

/** Every number in the text by its path, such as "COL-01 log dark". */
function flatCounts(json) {
  const flat = new Map();
  const walk = (value, key) => {
    if (typeof value === "number") flat.set(key, value);
    else if (value && typeof value === "object") for (const k in value) walk(value[k], key ? `${key} ${k}` : k);
  };
  try {
    walk(JSON.parse(json ?? "{}"), "");
  } catch {
    // Unreadable counts as empty, so every key reads as removed.
  }
  return flat;
}

/** R2: every count that rose or vanished, as key -> problem. */
export function raisedOrRemoved(before, after) {
  const found = new Map();
  const now = flatCounts(after);
  for (const [key, was] of flatCounts(before)) {
    if (!now.has(key)) found.set(key, `removed: ${key}`);
    else if (now.get(key) > was) found.set(key, `raised: ${key} from ${was} to ${now.get(key)}`);
  }
  return found;
}

/** R6: every count that rose or is new, as key -> problem. For a list of allowed uses, a new entry is growth too. */
export function raisedOrNew(before, after) {
  const was = flatCounts(before);
  const grown = [...flatCounts(after)].filter(([key, n]) => n > (was.get(key) ?? 0));
  return new Map(grown.map(([key, n]) => [key, `raised: ${key} from ${was.get(key) ?? 0} to ${n}`]));
}

/** What a new measurement changes: `worse` breaks R2, and `unsaved` counts are not guarded until they are saved. */
export function compare(before, after) {
  const was = flatCounts(before);
  const now = [...flatCounts(after)];
  return {
    worse: [...raisedOrRemoved(before, after).values()],
    unsaved: now.filter(([key]) => !was.has(key)).map(([key]) => key),
    lower: now.filter(([key, n]) => n < was.get(key)).map(([key, n]) => `${key} from ${was.get(key)} to ${n}`),
  };
}
