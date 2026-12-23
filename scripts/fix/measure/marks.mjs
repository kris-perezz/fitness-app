import { contrastOf } from "./contrast.mjs";

/** Runs in the page with shown.mjs and paint.mjs. Every colour a chart or ring is drawn in, once per drawing. */
export function collectShapes(area) {
  const shapes = [];
  // Grid, axis and cursor lines are scaffolding: the values can be read without them.
  const scaffolding = ".recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-tooltip-cursor,defs,clipPath,mask,pattern,symbol";
  for (const svg of within(area, "svg:not(.lucide)")) {
    if (!isShown(svg)) continue;
    const { layers } = behind(svg);
    const seen = new Set();
    for (const shape of svg.querySelectorAll("rect,path,circle,line,polyline,polygon")) {
      const cs = getComputedStyle(shape);
      if (shape.closest(scaffolding) || cs.display === "none" || cs.visibility === "hidden") continue;
      const { opacity } = behind(shape);
      for (const paint of ["fill", "stroke"]) {
        if (cs[paint] === "none" || cs[paint].startsWith("url")) continue;
        const [r, g, b, a] = rgba(cs[paint]);
        const alpha = a * opacity * +cs[`${paint}Opacity`];
        const key = `${paint} ${[r, g, b, alpha]}`;
        if (!alpha || seen.has(key)) continue;
        seen.add(key);
        shapes.push({
          el: shape.tagName,
          name: `${paint} ${shape.getAttribute("class") ?? ""}`.slice(0, 60),
          color: [r, g, b, alpha],
          layers,
        });
      }
    }
  }
  return shapes;
}

/** Runs in the page. What marks each calendar day or toggle that is today or selected. */
export function collectStates(area) {
  const current = "[data-today=true],[data-selected=true],[data-state=on],[data-state=checked]:not([role^=menuitem] *)";
  // A menu marks the chosen item with a check, drawn in the text colour.
  const checks = (el) =>
    [...el.querySelectorAll("[data-state=checked] svg")].filter(isShown).map((svg) => {
      const [r, g, b, a] = rgba(getComputedStyle(svg).color);
      const { layers, opacity } = behind(svg);
      return { key: "check", color: [r, g, b, a * opacity], layers };
    });
  return within(area, current).filter(isShown).map((el) => {
    const parts = [el, ...el.querySelectorAll("*:not(svg,svg *)")].filter(isShown);
    const marks = parts.flatMap((n) => [...fillOf(n), ...ringsOf(n)]);
    if (el.matches("[role^=menuitem]")) marks.push(...checks(el));
    return { el: el.tagName.toLowerCase(), name: el.innerText.trim().slice(0, 40), marks };
  });
}

/** Runs in the page. What shows where each field or slider track that is not in use begins: its border and its fill, against what is around it. */
export function collectFields(area) {
  const still = new CSSStyleSheet();
  still.replaceSync("*,*::before,*::after{transition:none!important}");
  document.adoptedStyleSheets.push(still);
  // A sheet may open with the cursor in a field, and the focus ring would then hide a faint edge.
  document.activeElement?.blur();
  const fields = within(area, "input,textarea,select,[role=combobox],[role=switch],[data-slot=slider-track]").filter(
    (el) => !el.matches(":disabled,[data-disabled],[type=hidden],[aria-hidden=true]") && isShown(el),
  );
  return fields.map((field) => {
    // Some fields share one border with an icon or a unit beside them.
    const el = field.closest("[data-slot=input-group]") ?? field;
    const cs = getComputedStyle(el);
    const marks = fillOf(el);
    if (cs.borderBottomStyle !== "none" && parseFloat(cs.borderBottomWidth) > 0) {
      const [r, g, b, a] = rgba(cs.borderBottomColor);
      marks.push({ key: "border", color: [r, g, b, a * behind(el).opacity], layers: behind(el.parentElement).layers });
    }
    // A slider's name is on its thumb, not on the track that is measured.
    const named = field.closest("[data-slot=slider]")?.querySelector("[role=slider]") ?? field;
    const name = named.getAttribute("aria-label") || field.labels?.[0]?.textContent || field.placeholder || "";
    return { el: field.tagName.toLowerCase(), name: name.trim().slice(0, 40), marks };
  });
}

/** Runs in the page, after a key press so that the browser shows focus. What appears when each Tab stop takes focus. */
export async function collectFocus(area) {
  const still = new CSSStyleSheet();
  still.replaceSync("*,*::before,*::after{transition:none!important}");
  document.adoptedStyleSheets.push(still);
  const isMenuItem = (el) => el.matches("[role^=menuitem],[role=option]");
  // Some controls draw the ring on a box around them, and a menu fills the item the arrow keys are on.
  const drawn = (el) => {
    const rings = new Map(isMenuItem(el) ? fillOf(el).map((fill) => [fill.key, fill]) : []);
    for (let n = el, depth = 0; n; n = n.parentElement, depth++) {
      for (const ring of ringsOf(n)) rings.set(`${depth} ${ring.key}`, ring);
    }
    return rings;
  };
  const stops = within(area, "a[href],button,input,select,textarea,summary,[tabindex]").filter(
    (el) =>
      (el.tabIndex >= 0 || isMenuItem(el)) &&
      !el.matches(":disabled,[data-disabled],[type=hidden],[role=menu]") &&
      isShown(el),
  );
  // A calendar day gets its ring from React, one step later.
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  document.activeElement?.blur();
  const found = new Map();
  for (const stop of stops) {
    stop.focus({ preventScroll: true });
    await settle();
    // A toggle group hands focus on to its selected button.
    const el = stop.contains(document.activeElement) ? document.activeElement : stop;
    const focused = el.matches(":focus-visible");
    const during = drawn(el);
    el.blur();
    await settle();
    const after = drawn(el);
    const name = el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "";
    found.set(el, {
      el: el.tagName.toLowerCase(),
      name: name.trim().replace(/\s+/g, " ").slice(0, 40),
      focused,
      marks: [...during].filter(([key]) => !after.has(key)).map(([, ring]) => ring),
    });
  }
  return [...found.values()];
}

/** WCAG 1.4.11. */
const isFaint = (mark) => contrastOf(mark) < 3;

export const faintMarks = (marks) => marks.filter(isFaint);

export const unseen = (states) => states.filter((state) => state.marks.every(isFaint));
