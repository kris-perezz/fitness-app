import type { FocusEvent } from "react";

/** Radix takes Tab from the last control round to the first without scrolling to it.
 * Not `scrollIntoView`, which may move the page as well while a sheet slides in. */
export function showFocused(event: FocusEvent<HTMLElement>) {
  const overlay = event.currentTarget;
  const target = event.target;
  // An overlay that opens has its own place to start, such as the picked day.
  if (!overlay.contains(event.relatedTarget)) return;
  // A pointer is already on what it presses, which must not move from under it.
  if (target === overlay || !overlay.contains(target) || !target.matches(":focus-visible")) return;
  let box = target.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    box = box === overlay ? null : box.parentElement;
  }
  if (!box) return;
  // Room for the focus ring, and for a button pinned over the end of the box.
  const ring = 4;
  const pinned = parseFloat(getComputedStyle(box).scrollPaddingBottom) || 0;
  const view = box.getBoundingClientRect();
  const at = target.getBoundingClientRect();
  const above = view.top + ring - at.top;
  const below = at.bottom - (view.bottom - pinned - ring);
  if (above > 0) box.scrollTop -= above;
  else if (below > 0) box.scrollTop += Math.min(below, -above);
}
