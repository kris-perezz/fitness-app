"use client";

import { useState, type ComponentProps } from "react";

/** How a held button looks: off, but with a focus outline that is still easy to see. */
export const HELD =
  "data-held:pointer-events-none data-held:opacity-60 data-held:focus-visible:border-transparent data-held:focus-visible:ring-0 data-held:focus-visible:outline-3 data-held:focus-visible:outline-offset-1 data-held:focus-visible:outline-foreground data-held:focus-visible:outline-solid";

type Handled = Pick<ComponentProps<"button">, "disabled" | "onClick" | "onFocus" | "onBlur">;

/** The props of a button that keeps the keyboard focus while it is off. */
export function useHeld({ disabled, onClick, onFocus, onBlur }: Handled) {
  const [focused, setFocused] = useState(false);
  // The browser drops the focus of a button that is switched off, often by its own press.
  // So it only says that it is off, and ignores presses, until the focus has moved on.
  const held = Boolean(disabled) && focused;

  return {
    "data-held": held || undefined,
    "aria-disabled": held || undefined,
    disabled: disabled && !held,
    onClick: (event) => {
      if (held) event.preventDefault();
      else onClick?.(event);
    },
    onFocus: (event) => {
      setFocused(true);
      onFocus?.(event);
    },
    onBlur: (event) => {
      // Leaving the window blurs the button too, but the focus comes back to it.
      if (document.activeElement !== event.currentTarget) setFocused(false);
      onBlur?.(event);
    },
  } satisfies ComponentProps<"button"> & { "data-held"?: boolean };
}
