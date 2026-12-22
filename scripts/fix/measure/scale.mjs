/** Runs in the page, so it can use only isShown from outside. Every visible box with spacing or rounded corners. */
export function collectBoxes() {
  const sides = ["top", "right", "bottom", "left"];
  const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
  const boxes = [];
  for (const el of document.querySelectorAll("body, body *:not(script,style,noscript,template)")) {
    if (el.parentElement?.closest("svg") || !isShown(el)) continue;
    const cs = getComputedStyle(el);
    const chosen = el.computedStyleMap();
    const spacing = sides.map((side) => cs.getPropertyValue(`padding-${side}`));
    // An auto margin is whatever space was left over, not a value anyone picked.
    for (const side of sides) {
      if (chosen.get(`margin-${side}`).toString() !== "auto") spacing.push(cs.getPropertyValue(`margin-${side}`));
    }
    if (/flex|grid/.test(cs.display)) {
      spacing.push(cs.rowGap);
      if (cs.columnGap !== cs.rowGap) spacing.push(cs.columnGap);
    }
    const px = spacing.map(parseFloat).filter(Boolean);
    const radii = corners.map((corner) => cs[`border${corner}Radius`]).filter((r) => r !== "0px");
    if (!px.length && !radii.length) continue;
    boxes.push({
      el: el.tagName.toLowerCase(),
      name: (el.getAttribute("class") ?? "").slice(0, 60),
      spacing: px,
      radii: [...new Set(radii)],
    });
  }
  return boxes;
}

const RADII = [0, 8, 12, 16];
const SIZES = [12, 14, 16, 20, 24, 40];
// The two screens that are only there to be read, where 14 px is too small for the running text.
const READING = ["privacy", "terms"];

const onGrid = (px) => Math.abs(px) <= 2 || Math.abs(px - Math.round(px / 4) * 4) < 0.05;

/** One entry per value, so a box with two wrong sides counts twice. Up to 2 px is a hairline. */
export const offGrid = (boxes) =>
  boxes.flatMap(({ spacing, ...box }) => spacing.filter((px) => !onGrid(px)).map((px) => ({ el: box.el, name: box.name, px })));

/** A full pill is a percentage or Tailwind's huge number. */
const isStep = (radius) =>
  radius.split(" ").every((r) => r.endsWith("%") || parseFloat(r) >= 999 || RADII.includes(parseFloat(r)));

export const offRadius = (boxes) => boxes.filter((box) => !box.radii.every(isStep));

export const offType = (texts) => texts.filter((t) => !SIZES.includes(t.size));

export const tooTiny = (texts, screen) =>
  texts.filter((t) => t.size < 12 || (t.prose && t.size < 16 && READING.includes(screen)));
