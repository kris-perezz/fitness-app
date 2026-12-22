// Loaded into every measured page, where the collectors call these by name.

/** Text kept for screen readers only is not shown. */
export function isShown(el) {
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  return cs.clip !== "rect(0px, 0px, 0px, 0px)" && cs.clipPath !== "inset(50%)";
}

/** What matches in the measured area, counting the area itself: a sheet has its own padding and corners. */
export function within(area, selector) {
  return [...(area.matches(selector) ? [area] : []), ...area.querySelectorAll(selector)];
}
