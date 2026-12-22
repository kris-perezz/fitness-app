/** Runs in the page with shown.mjs and paint.mjs. Every visible text in the area, with the colours painted behind it. */
export function collectTexts(area) {
  const describe = (el, words, cs) => {
    const { layers, opacity } = behind(el);
    const [r, g, b, a] = rgba(el instanceof SVGElement && cs.fill !== "none" ? cs.fill : cs.color);
    return {
      text: words.trim().replace(/\s+/g, " ").slice(0, 40),
      color: [r, g, b, a * opacity],
      layers,
      size: parseFloat(cs.fontSize),
      weight: +cs.fontWeight,
      disabled: !!el.closest("[disabled],[aria-disabled=true]"),
      prose: !!el.closest("main p,main li"),
    };
  };
  const texts = [];
  for (const el of within(area, "body *:not(script,style,noscript,template)")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(" ");
    const hint = el.matches("input,textarea") && !el.value ? el.placeholder : "";
    if (!(own.trim() || hint) || !isShown(el)) continue;
    texts.push(hint ? describe(el, hint, getComputedStyle(el, "::placeholder")) : describe(el, own, getComputedStyle(el)));
  }
  return texts;
}

const WHITE = [255, 255, 255, 1];
const over = ([r, g, b, a], below) => [...[r, g, b].map((v, i) => v * a + below[i] * (1 - a)), 1];

function luminance(color) {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio. `layers` runs from the nearest background outwards. */
export function contrastOf({ color, layers }) {
  const background = layers.reduceRight((below, layer) => over(layer, below), WHITE);
  const [a, b] = [luminance(over(color, background)), luminance(background)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const isLarge = ({ size, weight }) => size >= 24 || (size >= 18.66 && weight >= 700);

/** WCAG 1.4.3, which exempts disabled controls. */
export const tooFaint = (texts) => texts.filter((t) => !t.disabled && contrastOf(t) < (isLarge(t) ? 3 : 4.5));
