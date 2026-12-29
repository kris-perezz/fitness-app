import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

const UNDO_MS = 5000;
/** A screen may open with rows that were read shortly before the delete arrived. */
const READ_BEFORE_MS = 10_000;

/** By row, how to send its delete now, and when that was done: never, while it waits or is on its way. */
type Delete = { send: () => void; doneAt: number };

// Kept outside the screens, because a delete goes on waiting after its screen was left.
let deletes: ReadonlyMap<string, Delete> = new Map();
const NONE: typeof deletes = new Map();
const watchers = new Set<() => void>();

function put(key: string, entry: Delete | null) {
  const next = new Map(deletes);
  if (entry) next.set(key, entry);
  else next.delete(key);
  deletes = next;
  watchers.forEach((notify) => notify());
}

function watch(notify: () => void) {
  watchers.add(notify);
  return () => void watchers.delete(notify);
}

/** Says of a row whether it was deleted, so that a screen can leave it out of what the server sent. */
export function useDeleted(): (key: string) => boolean {
  const all = useSyncExternalStore(watch, () => deletes, () => NONE);
  const [openedAt] = useState(() => performance.now());
  // A screen opened later has rows from after the delete, and a day can have been weighed again on another device.
  return (key) => {
    const found = all.get(key);
    return found !== undefined && found.doneAt + READ_BEFORE_MS > openedAt;
  };
}

/** For a caller about to write the same row again: a delete that lands after the rewrite would remove the new one. */
export function sendDelete(key: string) {
  deletes.get(key)?.send();
}

/** For a row that was written again under the key of a deleted one. */
export function writtenAgain(key: string) {
  if (deletes.has(key)) put(key, null);
}

/**
 * Remove now, delete later. The row leaves every screen that asks `useDeleted`
 * at once and the server delete waits behind an Undo toast, so a mistaken swipe
 * costs one tap rather than a dialog on every intended one. Leaving the app
 * commits straight away: a delete parked in a backgrounded tab may never run.
 */
export function deleteWithUndo({
  key,
  message,
  commit,
}: {
  key: string;
  message: string;
  commit: () => Promise<{ error: string | null }>;
}) {
  let settled = false;

  function finish() {
    if (settled) return;
    settled = true;
    document.removeEventListener("visibilitychange", onHidden);
    void commit().then((res) => {
      if (!res.error) return put(key, { send, doneAt: performance.now() });
      put(key, null);
      toast.error(res.error);
    });
  }
  function send() {
    finish();
    // The message stops counting down while nobody looks, and Undo can no longer take the delete back.
    toast.dismiss(id);
  }
  function onHidden() {
    if (document.visibilityState === "hidden") send();
  }
  put(key, { send, doneAt: Infinity });
  document.addEventListener("visibilitychange", onHidden);

  const id = toast(message, {
    duration: UNDO_MS,
    action: {
      label: "Undo",
      onClick: () => {
        // Still there to press while the message fades out.
        if (settled) return;
        settled = true;
        document.removeEventListener("visibilitychange", onHidden);
        put(key, null);
      },
    },
    onAutoClose: finish,
    onDismiss: finish,
  });
}
