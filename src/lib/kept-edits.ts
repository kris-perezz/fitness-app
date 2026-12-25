"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { forgetKept, keep, readKept, type KeptKey } from "@/lib/kept";

/** The same fields with the same kinds of values. An older version of the app may have kept others. */
const shapeOf = (value: unknown) =>
  JSON.stringify(value, (_, part) => (typeof part === "object" ? part : typeof part));

/**
 * Keeps the unsaved edits of a form in this browser, and shows them again when the form is next opened.
 * `base` is what the server holds: once that is another, old edits are dropped and cannot be saved over it.
 * Returns what discards edits that came back, until they are saved or discarded.
 */
export function useKeptEdits<T extends object>(
  key: KeptKey,
  {
    base,
    edits,
    dirty,
    show,
    inSheet = false,
  }: {
    base: string;
    edits: T;
    dirty: boolean;
    show: (edits: T) => void;
    /** A message cannot be used behind a sheet, so a sheet says it in a `KeptNotice` of its own. */
    inSheet?: boolean;
  },
): (() => void) | null {
  const text = JSON.stringify(edits);
  const wasDirty = useRef(false);
  const [discard, setDiscard] = useState<(() => void) | null>(null);

  // Before the first paint, so the stored values do not flash by. The server cannot know what this browser kept.
  useLayoutEffect(() => {
    const kept = readKept(key) as { base?: string; edits?: T } | null;
    if (!kept) return;
    if (kept.base !== base || !kept.edits || shapeOf(kept.edits) !== shapeOf(edits) || JSON.stringify(kept.edits) === text) {
      forgetKept(key);
      return;
    }
    show(kept.edits);
    // `show` renders again before the first paint anyway.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDiscard(() => () => show(edits));
    if (inSheet) return;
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
      setDiscard(null);
    }
    wasDirty.current = dirty;
  }, [key, base, text, dirty]);

  return dirty ? discard : null;
}

/** Outside the forms, because a sheet that is closed and opened again gets a new form. */
const sending = new Set<KeptKey>();
const watchers = new Set<() => void>();
const onScreen = new Map<KeptKey, (saved: unknown) => void>();

function watch(changed: () => void) {
  watchers.add(changed);
  return () => void watchers.delete(changed);
}

/**
 * Sends a form once, also when its sheet is closed and opened again before the answer. `onSaved` empties
 * or leaves the form that is there by then, if any. What must happen in any case belongs in `request`.
 */
export function useKeptSave<T>(key: KeptKey, onSaved: (saved: T, sentHere: boolean) => void) {
  const saving = useSyncExternalStore(watch, () => sending.has(key), () => false);
  const [, startTransition] = useTransition();
  const latest = useRef(onSaved);
  const sentHere = useRef(false);

  useEffect(() => {
    latest.current = onSaved;
  });

  useEffect(() => {
    const take = (saved: unknown) => latest.current(saved as T, sentHere.current);
    onScreen.set(key, take);
    return () => {
      if (onScreen.get(key) === take) onScreen.delete(key);
    };
  }, [key]);

  /** `request` says itself what went wrong, and then returns null. `onGone` runs when no form is left. */
  function send(request: () => Promise<T | null>, onGone?: (saved: T) => void) {
    if (sending.has(key)) return;
    const mark = (on: boolean) => {
      sentHere.current = on;
      if (on) sending.add(key);
      else sending.delete(key);
      watchers.forEach((changed) => changed());
    };
    mark(true);
    startTransition(async () => {
      try {
        const saved = await request();
        if (saved === null) return;
        forgetKept(key);
        (onScreen.get(key) ?? onGone)?.(saved);
      } finally {
        mark(false);
      }
    });
  }

  return [saving, send] as const;
}
