"use client";

import { createContext, useCallback, useLayoutEffect, useRef } from "react";

/** Hands the close handler from an overlay's root to its content. */
export const ReturnFocusContext = createContext<((event: Event) => void) | undefined>(undefined);

const FOCUSABLE = "a[href], button:enabled";

/** What has the focus and everything around it, up to the page or the sheet it is in. */
function focusPath(): Element[] {
  const path: Element[] = [];
  for (let el = document.activeElement; el && el !== document.body; el = el.parentElement) {
    path.push(el);
    if (el.matches("main, [role=dialog]")) break;
  }
  return path;
}

// Radix gives the focus back only to its own Trigger, and most overlays here are opened by state.
// The whole path is kept because the opener itself may be gone by then, as after a delete.
export function useReturnFocus(open: boolean | undefined): (event: Event) => void {
  const path = useRef<Element[]>([]);

  // The portal mounts its content one commit later. In a plain effect, a field
  // with autoFocus would already have the focus.
  useLayoutEffect(() => {
    if (open) path.current = focusPath();
  }, [open]);

  return useCallback((event) => {
    if (path.current.length === 0) return;
    event.preventDefault();
    // Something else took the focus while the overlay was closing.
    if (document.activeElement !== document.body) return;
    for (const el of path.current) {
      if (!el.isConnected) continue;
      for (const target of [el, ...el.querySelectorAll(FOCUSABLE)]) {
        (target as HTMLElement).focus({ preventScroll: true });
        if (document.activeElement === target) return;
      }
    }
  }, []);
}
