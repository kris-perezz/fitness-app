"use client";

import { createContext, useCallback, useEffect, useLayoutEffect, useRef, type MouseEvent, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Hands the close handler from an overlay's root to its content. */
export const ReturnFocusContext = createContext<((event: Event) => void) | undefined>(undefined);

const FOCUSABLE = "a[href], button:enabled";

/** An element, its neighbours and everything around it, nearest first, up to the page or the sheet it is in. */
function pathFrom(start: Element | null): Element[] {
  const path: Element[] = [];
  for (let el = start; el && el !== document.body; el = el.parentElement) {
    path.push(el);
    if (el.matches("main, [role=dialog]")) break;
    // Once an element is removed, nothing tells what was next to it.
    for (const beside of [el.nextElementSibling, el.previousElementSibling]) if (beside) path.push(beside);
  }
  return path;
}

/** Focuses the element or the first link or button in it, and says whether anything took the focus. */
export function focusWithin(el: Element): boolean {
  for (const target of [el, ...el.querySelectorAll(FOCUSABLE)]) {
    (target as HTMLElement).focus({ preventScroll: true });
    if (document.activeElement === target) return true;
  }
  return false;
}

function focusNearest(path: Element[]) {
  // Something else took the focus in the meantime.
  if (document.activeElement !== document.body) return;
  path.some((el) => el.isConnected && focusWithin(el));
}

// Radix gives the focus back only to its own Trigger, and most overlays here are opened by state.
// The whole path is kept because the opener itself may be gone by then, as after a delete.
export function useReturnFocus(open: boolean | undefined): (event: Event) => void {
  const path = useRef<Element[]>([]);

  // The portal mounts its content one commit later. In a plain effect, a field
  // with autoFocus would already have the focus.
  useLayoutEffect(() => {
    if (open) path.current = pathFrom(document.activeElement);
  }, [open]);

  return useCallback((event) => {
    if (path.current.length === 0) return;
    event.preventDefault();
    focusNearest(path.current);
  }, []);
}

/**
 * The same for a form that opens within the page. The handler goes on the buttons that open it.
 * `openerId` is the id of the open form's button, or null while no form is open.
 */
export function useReturnFocusInline(openerId: string | null): (event: MouseEvent) => void {
  const path = useRef<Element[]>([]);

  useEffect(() => {
    if (openerId === null) return;
    // A form that reopens by itself after a reload had nobody press its button.
    if (path.current.length === 0) path.current = pathFrom(document.getElementById(openerId));
    // Later, because Radix's Collapsible keeps the closing form, and the focus in it, for one more render.
    return () => void setTimeout(() => focusNearest(path.current), 0);
  }, [openerId]);

  // The form's autoFocus runs before any effect could still see the opener focused.
  return useCallback((event) => {
    path.current = pathFrom(event.currentTarget);
  }, []);
}

/** Runs the change a button makes when that change removes the button, and focuses `to`, or else what was nearest to it. */
export function changeAndHandOn(button: Element, change: () => void, to: Element | null = null) {
  const path = [...(to ? [to] : []), ...pathFrom(button)];
  flushSync(change);
  focusNearest(path);
}

/** Runs a change that removes the pressed button, and moves a keyboard user on to a field that came with it. */
export function changeAndGoTo(field: RefObject<HTMLInputElement | null>, change: () => void) {
  // After a tap, focusing a field would bring up the phone's keyboard over what has just arrived.
  const byKeyboard = document.activeElement?.matches(":focus-visible");
  flushSync(change);
  if (byKeyboard && document.activeElement === document.body) field.current?.focus();
}

/** Goes on what replaces a pressed button: it, or its first link or button, takes the focus the button had. */
export function useAnswerFocus<T extends HTMLElement = HTMLUListElement & HTMLParagraphElement>(answered: boolean) {
  // Both types by default, because the answer to a search is a list or a line of text.
  const answer = useRef<T>(null);
  // In a layout effect, because Radix gives a lost focus to the whole sheet right after it.
  useLayoutEffect(() => {
    if (!answered || !answer.current || document.activeElement !== document.body) return;
    focusWithin(answer.current);
    // A pointer is still where the button was, so only the keyboard moves the list.
    if (document.activeElement?.matches(":focus-visible")) document.activeElement.scrollIntoView({ block: "nearest" });
  }, [answered]);
  return answer;
}

/** Shows the top of a new step, and moves the focus to the sheet when the step hides the control that had it. */
export function useStepFocus(step: string) {
  // Radix does this only for a control that is removed, not for one that is hidden.
  useLayoutEffect(() => {
    // A short sheet scrolls as one box, which would keep the place of the step before.
    document.querySelector("[data-slot=drawer-body]")?.scrollTo(0, 0);
    const active = document.activeElement;
    if (active?.getClientRects().length !== 0) return;
    active.closest<HTMLElement>("[role=dialog]")?.focus({ preventScroll: true });
  }, [step]);
}
