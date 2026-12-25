"use client";

import { useEffect } from "react";

/** The longest pause between the two presses of a double click. */
export const DOUBLE_CLICK_MS = 500;

/** A finger lands a little beside its first tap; half a button is still the same place. */
const SAME_PLACE_PX = 22;

const POP_UP = "[role=dialog], [role=alertdialog], [data-slot=drawer-overlay]";
/** What a press can close, which uncovers the page behind it. */
const CLOSABLE = `${POP_UP}, [role=menu], [role=listbox]`;
const CONTROL = "button, a, input, textarea, select, label, [role=button]";

type Press = {
  at: number;
  x: number;
  y: number;
  control: Element;
  says: string | null;
  /** Whether something that a press can close was open. */
  covered: boolean;
};

/**
 * Drops the second press of a double click when the first one put another control under the pointer,
 * by opening, changing or closing a sheet or menu, so that it cannot press what nobody has looked at.
 * A control that stayed takes every press.
 */
export function SecondPress() {
  useEffect(() => {
    let pressed: Press | null = null;
    let clicked: Press | null = null;
    let dropping = false;

    function onPointerDown(event: PointerEvent) {
      dropping = false;
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest(CONTROL) ?? event.target;
      // React may turn one button into the next, so its words count as well.
      const press = {
        at: event.timeStamp,
        x: event.clientX,
        y: event.clientY,
        control,
        says: control.textContent,
        covered: document.querySelector(CLOSABLE) !== null,
      };
      const second =
        clicked !== null &&
        press.at - clicked.at <= DOUBLE_CLICK_MS &&
        Math.hypot(press.x - clicked.x, press.y - clicked.y) <= SAME_PLACE_PX;
      const changed = second && (control !== clicked!.control || press.says !== clicked!.says);
      if (changed && (clicked!.covered || control.closest(POP_UP))) {
        dropping = true;
        // Still measured against the first control, or a third press would get through.
        clicked!.at = press.at;
        event.stopPropagation();
        return;
      }
      pressed = press;
      // A press beside a sheet closes it before the button is let go, and then no click may follow.
      if (press.covered && !control.closest(CONTROL)) clicked = press;
    }

    function onMouseDown(event: MouseEvent) {
      if (!dropping) return;
      // The browser would take the focus from the field of the new step.
      event.preventDefault();
      event.stopPropagation();
    }

    function onClick(event: MouseEvent) {
      // A key or a script makes a click without a press.
      if (event.detail === 0) return;
      if (dropping) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        // Only now, because a press that scrolls a list never becomes a click.
        clicked = pressed;
      }
    }

    /** Whoever types between two presses has seen what the first one did. */
    function onTyped() {
      clicked = null;
    }

    // On the window, so that it comes before the listeners of React and of the sheets.
    const capture = { capture: true };
    window.addEventListener("pointerdown", onPointerDown, capture);
    window.addEventListener("mousedown", onMouseDown, capture);
    window.addEventListener("click", onClick, capture);
    window.addEventListener("keydown", onTyped, capture);
    window.addEventListener("input", onTyped, capture);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, capture);
      window.removeEventListener("mousedown", onMouseDown, capture);
      window.removeEventListener("click", onClick, capture);
      window.removeEventListener("keydown", onTyped, capture);
      window.removeEventListener("input", onTyped, capture);
    };
  }, []);

  return null;
}
