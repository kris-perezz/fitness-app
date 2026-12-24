"use client";

/**
 * A list with no natural end shows a page and grows on request, so the rest is
 * one tap away and nothing scrolls inside the page (docs rule T2). The
 * registry's `Pagination` was considered: numbered pages replace the list
 * instead of extending it, which loses your place.
 */
import { useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { focusWithin } from "@/lib/return-focus";

export const PAGE_SIZE = 10;

export type Paged<T> = { visible: T[]; hidden: number; more: () => void };

/** Back to one page whenever `resetKey` changes, such as a new search. */
export function usePaged<T>(items: T[], resetKey?: unknown): Paged<T> {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setLimit(PAGE_SIZE);
  }
  return {
    visible: items.slice(0, limit),
    hidden: Math.max(0, items.length - limit),
    more: () => setLimit((n) => n + PAGE_SIZE),
  };
}

/** Goes right after the list it extends. */
export function ShowMore({ paged }: { paged: Paged<unknown> }) {
  if (paged.hidden === 0) return null;
  return (
    <Button
      variant="ghost"
      size="row"
      // Button has a clear border on every side, so colouring them all would draw a box.
      className="h-11 justify-center border-t-border text-muted-foreground"
      onClick={(event) => {
        const button = event.currentTarget;
        const list = button.previousElementSibling;
        // Flushed, because the last press removes the button and the focus with it.
        flushSync(paged.more);
        const row = list?.children[paged.visible.length];
        if (button.isConnected || !(row instanceof HTMLElement)) return;
        if (!focusWithin(row)) {
          row.tabIndex = -1;
          row.focus({ preventScroll: true });
        }
        // Below the screen after a second press without scrolling, or behind the bottom nav.
        const { left, width, bottom } = row.getBoundingClientRect();
        if (!row.contains(document.elementFromPoint(left + width / 2, bottom - 1))) row.scrollIntoView({ block: "center" });
      }}
    >
      Show {Math.min(paged.hidden, PAGE_SIZE)} more
    </Button>
  );
}
