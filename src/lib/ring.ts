/**
 * The calorie ring's geometry, and the one thing about it that is not fixed:
 * how big the figure in the middle is allowed to be.
 *
 * EVERYTHING HERE IS PIXELS AT THE DEFAULT TEXT SIZE. The component draws the
 * ring and its text in `rem`, so the circle grows together with the figure in
 * it and what fits here fits at every text size.
 */

/**
 * The geometry for the Nth (0-indexed, outermost first) of `ringCount`
 * concentric rings drawn in a `size`-px box, each `strokeWidth` thick with
 * `gap` clear between one ring's edge and the next's.
 *
 * ONE FORMULA FOR EVERY RING THIS APP DRAWS (S89). The calorie ring below is
 * the `ringCount = 1` case -- index 0, where `gap` drops out of the arithmetic
 * because there is no second ring to leave room for -- and the month
 * calendar's four-ring day mark is `ringCount = 4`. A second, hand-rolled
 * geometry for the day mark would drift from this one's conventions the first
 * time either changed; this is why there is only one.
 */
export function ringGeometry(
  size: number,
  ringIndex: number,
  ringCount: number,
  strokeWidth: number,
  gap = 1,
): { radius: number; circumference: number } {
  const radius = (size - strokeWidth) / 2 - ringIndex * (strokeWidth + gap);
  return { radius, circumference: 2 * Math.PI * radius };
}

/**
 * The floor the fill of any value above zero is clamped to, so a small one
 * still draws a visible sliver. A true zero draws no arc at all. Shared by
 * every ring this app draws -- the calorie ring and the day mark's four.
 */
export const RING_MIN_FRACTION = 0.006;

/** `size-41` in the component. Any smaller and four digits do not fit at 40px. */
export const RING_SIZE = 164;
export const RING_STROKE = 14;
/** The empty part. Thinner, because its colour alone is too close to some of the fills. */
export const RING_TRACK = 4;
const { radius: SINGLE_RADIUS, circumference: SINGLE_CIRCUMFERENCE } = ringGeometry(
  RING_SIZE,
  0,
  1,
  RING_STROKE,
);
export const RING_RADIUS = SINGLE_RADIUS;
export const RING_CIRCUMFERENCE = SINGLE_CIRCUMFERENCE;

/** The figure at its largest, and the floor it may never shrink past. */
export const RING_FIGURE_PX = 40;
const MIN_FIGURE_PX = 18;

/** The caption under the figure, `mt-1 text-xs`: its line, and the gap above it. */
const RING_CAPTION_LINE_PX = 16;
const CAPTION_GAP_PX = 4;

/** Clear space inside the arc, from one inner edge to the other. */
const INNER_RADIUS = RING_RADIUS - RING_STROKE / 2;

/**
 * The figure sits ABOVE the centre, because its caption is under it -- so the
 * room it has is a chord rather than the diameter, and the chord is narrowest
 * at the figure's top line.
 *
 * Measured there, at full size, and then held: a figure that shrinks only ever
 * gains room, and a rule that gave one number more space than another would be
 * a layout you cannot reason about from the numbers alone.
 */
const TOP_OFFSET = (RING_FIGURE_PX + CAPTION_GAP_PX + RING_CAPTION_LINE_PX) / 2;
const CHORD = 2 * Math.sqrt(INNER_RADIUS ** 2 - TOP_OFFSET ** 2);

/** Breathing room on each side. Touching the arc is the thing being fixed. */
const SIDE_PADDING = 6;
const AVAILABLE = CHORD - 2 * SIDE_PADDING;

/**
 * Advance width in ems. Tabular figures make every digit the same width, which
 * is what makes this arithmetic rather than a measurement; a thousands
 * separator is much narrower and is the only other thing a formatted calorie
 * count contains.
 */
const DIGIT_EM = 0.6;
const SEPARATOR_EM = 0.28;

function widthEm(label: string): number {
  let em = 0;
  for (const char of label) em += /\d/.test(char) ? DIGIT_EM : SEPARATOR_EM;
  return em;
}

/**
 * The largest size the ring's figure fits at, in pixels.
 *
 * Sized from the STRING, after formatting, because the separator is what makes
 * a five-figure count wider than its digits alone -- and because a locale that
 * groups differently changes the answer.
 */
export function ringFontSize(label: string): number {
  const em = widthEm(label);
  if (em <= 0) return RING_FIGURE_PX;
  // Down to a tenth of a pixel: rounding to whole pixels throws away room the
  // widest labels need, and subpixel type is what browsers render anyway.
  const fitted = Math.floor((AVAILABLE / em) * 10) / 10;
  return Math.max(MIN_FIGURE_PX, Math.min(RING_FIGURE_PX, fitted));
}

/** The step of the type scale the figure is set at: 40px, or 24px where that does not fit. */
export function ringFigureClass(label: string): "text-4xl" | "text-2xl" {
  return ringFontSize(label) >= RING_FIGURE_PX ? "text-4xl" : "text-2xl";
}

/** What `ringFontSize` believes it is fitting into. Exported for its test. */
export const RING_AVAILABLE_PX = AVAILABLE;

/** The rendered width of a label at a size, by the same estimate. */
export function ringLabelWidth(label: string, fontPx: number): number {
  return widthEm(label) * fontPx;
}
