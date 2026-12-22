/** Runs in the page, so it can use nothing from this file. Every visible control, with its size in CSS px. */
export function collectTargets() {
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    // Text kept for screen readers only.
    return cs.clip !== "rect(0px, 0px, 0px, 0px)" && cs.clipPath !== "inset(50%)";
  };
  const roles = ["button", "tab", "checkbox", "switch", "menuitem", "link", "option", "radio", "slider", "combobox"];
  const controls = [
    "a[href]", "button", "input:not([type=hidden])", "select", "textarea", "summary",
    ...roles.map((role) => `[role=${role}]`), "[tabindex]:not([tabindex='-1'])",
  ].join();
  const found = [...document.querySelectorAll(controls)].filter(visible);
  // A control inside another control is one target, not two.
  const outer = found.filter(
    (el) => !found.some((o) => o !== el && o.contains(el) && o.matches("a[href],button,label[for],[role=button]")),
  );
  return outer.map((el) => {
    const { width, height } = el.getBoundingClientRect();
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
