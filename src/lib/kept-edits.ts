"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { toast } from "sonner";
import { forgetKept, keep, readKept, type KeptKey } from "@/lib/kept";

/** The same fields with the same kinds of values. An older version of the app may have kept others. */
const shapeOf = (value: unknown) =>
  JSON.stringify(value, (_, part) => (typeof part === "object" ? part : typeof part));

/**
 * Keeps the unsaved edits of a form in this browser, and shows them again when the form is next opened.
 * `base` is what the server holds: once that is another, old edits are dropped and cannot be saved over it.
 */
export function useKeptEdits<T extends object>(
  key: KeptKey,
  { base, edits, dirty, show }: { base: string; edits: T; dirty: boolean; show: (edits: T) => void },
) {
  const text = JSON.stringify(edits);
  const wasDirty = useRef(false);

  // Before the first paint, so the stored values do not flash by. The server cannot know what this browser kept.
  useLayoutEffect(() => {
    const kept = readKept(key) as { base?: string; edits?: T } | null;
    if (!kept) return;
    if (kept.base !== base || !kept.edits || shapeOf(kept.edits) !== shapeOf(edits) || JSON.stringify(kept.edits) === text) {
      forgetKept(key);
      return;
    }
    show(kept.edits);
    toast("Your unsaved changes are back", { id: key, action: { label: "Discard", onClick: () => show(edits) } });
    return () => void toast.dismiss(key);
    // Only when the form opens: `edits` is then still what the server sent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (dirty) keep(key, { base, edits: JSON.parse(text) });
    else if (wasDirty.current) {
      forgetKept(key);
      // Its Discard would bring back what was stored before the save.
      toast.dismiss(key);
    }
    wasDirty.current = dirty;
  }, [key, base, text, dirty]);
}
