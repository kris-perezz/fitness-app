// Loaded into every measured page, where the collectors call these by name. Each may use only the others.

/** The theme uses oklch; a painted pixel gives the sRGB value on screen. */
export function rgba(css) {
  rgba.canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  rgba.seen ??= new Map();
  if (!rgba.seen.has(css)) {
    rgba.canvas.clearRect(0, 0, 1, 1);
    rgba.canvas.fillStyle = css;
    rgba.canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = rgba.canvas.getImageData(0, 0, 1, 1).data;
    rgba.seen.set(css, [r, g, b, a / 255]);
  }
  return rgba.seen.get(css);
}

/** The backgrounds painted from `el` outwards, up to the first solid one, and how see-through `el` is. */
export function behind(el) {
  const layers = [];
  let opacity = 1;
  for (let n = el; n; n = n.parentElement) {
    const cs = getComputedStyle(n);
    opacity *= +cs.opacity;
    const layer = rgba(cs.backgroundColor);
    if (layer[3] > 0 && layers.at(-1)?.[3] !== 1) layers.push(layer);
  }
  return { layers, opacity };
}

/** The background of `el` itself as a mark, against what is behind it. Empty when it paints none. */
export function fillOf(el) {
  const css = getComputedStyle(el).backgroundColor;
  const [r, g, b, a] = rgba(css);
  if (!a) return [];
  return [{ key: `fill ${css}`, color: [r, g, b, a * behind(el).opacity], layers: behind(el.parentElement).layers }];
}

/** Whether a parent that clips cuts into what `el` draws up to `reach` px outside its box. */
export function isCut(el, reach) {
  const own = el.getBoundingClientRect();
  let xs = [own.left - reach, own.right + reach];
  let ys = [own.top - reach, own.bottom + reach];
  // Where scrolling a box brings something, if it was out of sight there.
  const scrolledInto = ([from, to], overflow, start, size) => {
    if (overflow === "visible" || overflow === "hidden" || overflow === "clip") return [from, to];
    const move = from < start ? start - from : Math.min(0, Math.max(start + size - to, start - from));
    return [from + move, to + move];
  };
  let { position } = getComputedStyle(el);
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    if (position === "fixed") return false;
    const cs = getComputedStyle(n);
    // An absolute box is clipped only from its containing block outwards.
    if (position === "absolute" && cs.position === "static") continue;
    position = cs.position;
    const box = n.getBoundingClientRect();
    // What lies further down a scrolling box can be scrolled to, so its whole content counts.
    const sides = (overflow, start, border, size, scrolled, content) => {
      if (overflow === "visible") return null;
      const from = start + border - (overflow === "hidden" || overflow === "clip" ? 0 : scrolled);
      return [from, from + (overflow === "hidden" || overflow === "clip" ? size : content)];
    };
    const x = sides(cs.overflowX, box.left, n.clientLeft, n.clientWidth, n.scrollLeft, n.scrollWidth);
    const y = sides(cs.overflowY, box.top, n.clientTop, n.clientHeight, n.scrollTop, n.scrollHeight);
    // Half a pixel more, because layout rounds.
    if (x && (xs[0] < x[0] - 0.5 || xs[1] > x[1] + 0.5)) return true;
    if (y && (ys[0] < y[0] - 0.5 || ys[1] > y[1] + 0.5)) return true;
    xs = scrolledInto(xs, cs.overflowX, box.left + n.clientLeft, n.clientWidth);
    ys = scrolledInto(ys, cs.overflowY, box.top + n.clientTop, n.clientHeight);
  }
  return false;
}

/** The outline and hard-edged shadow rings drawn whole on `el`, each with what it is drawn against. */
export function ringsOf(el) {
  const cs = getComputedStyle(el);
  const { opacity } = behind(el);
  const rings = [];
  // A fill that ends where `el` ends lies under `el` only, so a ring around `el` is drawn on what is further out.
  const covers = (n) => {
    const ns = getComputedStyle(n);
    const [outer, own] = [n.getBoundingClientRect(), el.getBoundingClientRect()];
    // Half a pixel more, because layout rounds.
    const slack = (side) => 0.5 + (ns.backgroundClip === "padding-box" ? parseFloat(ns[`border${side}Width`]) : 0);
    return (
      own.left <= outer.left + slack("Left") &&
      own.top <= outer.top + slack("Top") &&
      own.right >= outer.right - slack("Right") &&
      own.bottom >= outer.bottom - slack("Bottom")
    );
  };
  const add = (key, css, inside, reach) => {
    if (isCut(el, reach)) return;
    const [r, g, b, a] = rgba(css);
    let around = inside || !el.parentElement ? el : el.parentElement;
    while (!inside && around.parentElement && covers(around)) around = around.parentElement;
    if (a > 0) rings.push({ key, color: [r, g, b, a * opacity], layers: behind(around).layers });
  };
  if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) {
    const reach = Math.max(0, parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth));
    add(`outline ${cs.outlineWidth} ${cs.outlineColor}`, cs.outlineColor, false, reach);
  }
  for (const shadow of cs.boxShadow === "none" ? [] : cs.boxShadow.split(/,\s*(?![^(]*\))/)) {
    const [x, y, blur, spread] = [...shadow.matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
    if (x || y || blur || !(spread > 0)) continue;
    const inside = shadow.includes("inset");
    add(shadow, shadow.replace(/\s*(-?[\d.]+px|inset)/g, "").trim(), inside, inside ? 0 : spread);
  }
  return rings;
}
