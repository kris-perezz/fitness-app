import { contrastOf } from "./contrast.mjs";

/** Runs in the page with isShown and paint.mjs. Every colour a chart or ring is drawn in, once per drawing. */
export function collectShapes() {
  const shapes = [];
  // Grid, axis and cursor lines are scaffolding: the values can be read without them.
  const scaffolding = ".recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-tooltip-cursor,defs,clipPath,mask,pattern,symbol";
  for (const svg of document.querySelectorAll("svg:not(.lucide)")) {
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
export function collectStates() {
  const current = "[data-today=true],[data-selected=true],[data-state=on],[data-state=checked]";
  return [...document.querySelectorAll(current)].filter(isShown).map((el) => {
    const marks = [el, ...el.querySelectorAll("*:not(svg,svg *)")].filter(isShown).flatMap((n) => {
      const [r, g, b, a] = rgba(getComputedStyle(n).backgroundColor);
      const { opacity } = behind(n);
      const fill = { key: "fill", color: [r, g, b, a * opacity], layers: behind(n.parentElement).layers };
      return a > 0 ? [fill, ...ringsOf(n)] : ringsOf(n);
    });
    return { el: el.tagName.toLowerCase(), name: el.innerText.trim().slice(0, 40), marks };
  });
}

/** Runs in the page, after a key press so that the browser shows focus. What appears when each Tab stop takes focus. */
export async function collectFocus() {
  const still = new CSSStyleSheet();
  still.replaceSync("*,*::before,*::after{transition:none!important}");
  document.adoptedStyleSheets.push(still);
  // Some controls draw the ring on a box around them.
  const drawn = (el) => {
    const rings = new Map();
    for (let n = el, depth = 0; n; n = n.parentElement, depth++) {
      for (const ring of ringsOf(n)) rings.set(`${depth} ${ring.key}`, ring);
    }
    return rings;
  };
  const stops = [...document.querySelectorAll("a[href],button,input,select,textarea,summary,[tabindex]")].filter(
    (el) => el.tabIndex >= 0 && !el.matches(":disabled,[type=hidden]") && isShown(el),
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
