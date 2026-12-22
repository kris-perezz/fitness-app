/**
 * Runs in the page with shown.mjs and leaves the text at 200%, so nothing else may be measured on it afterwards.
 * Every visible text and control in the area, at the normal text size and at twice that.
 */
export async function collectResized(area, phoneWidth) {
  const controls = "a[href],button,input:not([type=hidden]),select,textarea,[role=slider],[role=switch],[role=button]";
  const FAR = 1e6;
  const ids = new WeakMap();
  let nextId = 0;
  const idOf = (el) => ids.get(el) ?? (ids.set(el, ++nextId), nextId);
  const round = (box) => box.map((v) => +v.toFixed(1));
  const boxOf = (r) => [r.left, r.top, r.right, r.bottom];
  const sizeOf = (el) => parseFloat(getComputedStyle(el).fontSize);
  const hides = (overflow) => overflow === "hidden" || overflow === "clip";
  const scrolls = (overflow) => overflow === "auto" || overflow === "scroll";

  /** Where something in `el` can be seen or scrolled to. A page wider than the phone is not somewhere. */
  const regionOf = (el) => {
    const region = [0, -FAR, phoneWidth, FAR];
    const done = [false, false];
    const limit = (axis, from, to) => {
      region[axis] = Math.max(region[axis], from);
      region[axis + 2] = Math.min(region[axis + 2], to);
    };
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display !== "inline") {
        const r = n.getBoundingClientRect();
        const left = r.left + parseFloat(cs.borderLeftWidth);
        const top = r.top + parseFloat(cs.borderTopWidth);
        const right = r.right - parseFloat(cs.borderRightWidth);
        const bottom = r.bottom - parseFloat(cs.borderBottomWidth);
        if (!done[0] && hides(cs.overflowX)) limit(0, left, right);
        if (!done[1] && hides(cs.overflowY)) limit(1, top, bottom);
        done[0] ||= scrolls(cs.overflowX);
        done[1] ||= scrolls(cs.overflowY);
      }
      if (cs.position === "fixed") {
        // The page cannot scroll to the rest of it.
        if (!done[1]) limit(1, 0, innerHeight);
        break;
      }
    }
    return region;
  };
  const layerOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      if (["fixed", "sticky"].includes(getComputedStyle(n).position)) return idOf(n);
    }
    return 0;
  };
  const insideOf = (el) => {
    const around = [];
    for (let n = el; (n = n?.closest(controls)); n = n.parentElement) around.push(`control ${idOf(n)}`);
    return around;
  };
  const describe = (el, more) => {
    const cs = getComputedStyle(el);
    const clips = el.matches("input") || (cs.display !== "inline" && (hides(cs.overflowX) || hides(cs.overflowY)));
    return {
      el: el.tagName.toLowerCase(),
      size: sizeOf(el),
      region: round(regionOf(more.text === "own" ? el : el.parentElement)),
      rest: clips ? [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight] : [0, 0],
      layer: layerOf(el),
      ...more,
      text: !!more.text,
    };
  };
  const nameOf = (words) => words.trim().replace(/\s+/g, " ").slice(0, 40);

  const collect = () => {
    const items = [];
    const nodes = [];
    for (const el of within(area, "body *:not(script,style,noscript,template)")) {
      if (!isShown(el)) continue;
      const box = el.getBoundingClientRect();
      // Charts keep a copy of their labels far off the page to measure them.
      if (box.right <= -1000 || box.bottom <= -1000) continue;
      if (el.matches(controls)) {
        const shows = el.matches("input,textarea,select") ? el.value || el.placeholder : "";
        items.push(describe(el, {
          id: `control ${idOf(el)}`,
          name: nameOf(el.getAttribute("aria-label") || shows || el.textContent || ""),
          text: !!shows,
          lines: [round(boxOf(box))],
          holder: null,
          inside: insideOf(el.parentElement),
        }));
        nodes.push(el);
      }
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (!own.length) continue;
      const lines = own.flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].map((r) => round(boxOf(r)));
      });
      const holder = el.closest(controls);
      items.push(describe(el, {
        id: `text ${idOf(el)}`,
        name: nameOf(own.map((n) => n.textContent).join(" ")),
        text: "own",
        lines,
        holder: holder && round(boxOf(holder.getBoundingClientRect())),
        inside: insideOf(el),
      }));
      nodes.push(el);
    }
    return { items, nodes };
  };

  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*,*::before,*::after{transition:none!important}");
  document.adoptedStyleSheets.push(sheet);
  const { items: before, nodes } = collect();
  sheet.insertRule("html{font-size:200%!important}");
  // Read at once: a chart draws new labels as soon as it learns its new size.
  before.forEach((item, i) => (item.large = sizeOf(nodes[i])));
  // A chart animates again at its new size and only then writes its values.
  await new Promise((resolve) => setTimeout(resolve, 1800));
  return { before, after: collect().items };
}

const overlap = (a, b, axis) => Math.min(a[axis + 2], b[axis + 2]) - Math.max(a[axis], b[axis]);

/** A line box is taller than its letters, so up and down a quarter of the text size may be lost. */
const past = ([left, top, right, bottom], box, size) =>
  Math.max(box[0] - left, right - box[2]) > 1 || Math.max(box[1] - top, bottom - box[3]) > size / 4;

const isCut = ({ lines, region, rest, size }) =>
  rest[0] > 1 || rest[1] > size / 4 || lines.some((line) => past(line, region, size));

const visible = ({ lines, region }) =>
  lines
    .map((line) => [0, 1, 2, 3].map((i) => (i < 2 ? Math.max : Math.min)(line[i], region[i])))
    .filter(([left, top, right, bottom]) => right > left && bottom > top);

const spills = (item) => !!item.holder && visible(item).some((line) => past(line, item.holder, item.size));

const meet = (a, b) =>
  overlap(a, b, 0) > 1 && overlap(a, b, 1) > Math.min(a[3] - a[1], b[3] - b[1]) / 4;

/** The ids of the items that share space with an earlier one. */
function covered(items) {
  const shown = items.map(visible);
  return items.filter((item, i) =>
    items.slice(0, i).some(
      (other, j) =>
        other.layer === item.layer &&
        !item.inside.includes(other.id) &&
        !other.inside.includes(item.id) &&
        shown[i].some((line) => shown[j].some((under) => meet(line, under))),
    ),
  );
}

const flawsIn = (items) => ({
  cut: items.filter(isCut),
  spills: items.filter(spills),
  covered: covered(items),
});

/** WCAG 1.4.4: what does not grow, and what is cut off or drawn over at 200% but not at 100%. */
export function lostWhenLarge({ before, after }) {
  const known = new Set(before.map(({ id }) => id));
  const [old, large] = [flawsIn(before), flawsIn(after)];
  const fixed = before.filter((item) => item.text && item.large < item.size * 1.5);
  const lost = Object.entries(large).flatMap(([why, items]) => {
    const isOld = (item) => old[why].some((o) => o.id === item.id || (!known.has(item.id) && o.name === item.name));
    const found = items.filter((item) => !isOld(item));
    const ids = new Set(found.map(({ id }) => id));
    return found.filter((item) => !item.inside.some((id) => ids.has(id))).map((item) => ({ item, why }));
  });
  const order = after.map(({ id }) => id);
  lost.sort((a, b) => order.indexOf(a.item.id) - order.indexOf(b.item.id));
  return [...fixed.map((item) => ({ item, why: "fixed" })), ...lost].map(({ item, why }) => ({
    id: item.id, el: item.el, name: item.name, why,
  }));
}
