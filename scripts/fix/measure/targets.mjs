/** Runs in the page with shown.mjs. Every visible control in the area, with its size in CSS px. */
export function collectTargets(area) {
  const roles = [
    "button", "tab", "checkbox", "switch", "menuitem", "menuitemradio", "menuitemcheckbox", "link", "option", "radio",
    "slider", "combobox",
  ];
  const controls = [
    "a[href]", "button", "input:not([type=hidden])", "select", "textarea", "summary",
    ...roles.map((role) => `[role=${role}]`), "[tabindex]:not([tabindex='-1'])",
  ].join();
  const found = within(area, controls).filter(isShown);
  // A control inside another control is one target, not two.
  const outer = found.filter(
    (el) => !found.some((o) => o !== el && o.contains(el) && o.matches("a[href],button,label[for],[role=button]")),
  );
  // What answers to a press can be larger than what is drawn.
  const sizeOf = (el) => {
    const track = el.matches("[role=slider]") && el.closest("[data-slot=slider]");
    const { width, height } = (track || el).getBoundingClientRect();
    const more = getComputedStyle(el, "::after");
    const answers = !["none", "normal"].includes(more.content) && more.position === "absolute" && more.pointerEvents !== "none";
    if (!answers) return { width, height };
    return { width: Math.max(width, parseFloat(more.width)), height: Math.max(height, parseFloat(more.height)) };
  };
  return outer.map((el) => {
    const { width, height } = sizeOf(el);
    const name = el.getAttribute("aria-label") || el.innerText || el.getAttribute("placeholder") || "";
    return {
      el: el.tagName.toLowerCase(),
      name: name.trim().replace(/\s+/g, " ").slice(0, 40),
      w: +width.toFixed(1),
      h: +height.toFixed(1),
      inline: el.tagName === "A" && getComputedStyle(el).display === "inline" && !!el.closest("p,li"),
    };
  });
}

/** Links inside running text are exempt, as in WCAG 2.5.8. */
export const tooSmall = (targets) => targets.filter((t) => !t.inline && (t.w < 44 || t.h < 44));
