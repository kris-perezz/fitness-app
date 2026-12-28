/**
 * Shape shared by every surface in the app.
 *
 * The four tabs and the screens under them draw the same pane -- a card with
 * one border and one shadow. It lives here because it was
 * written out at a dozen call sites, and a surface that differs by a class in
 * one of them is exactly the inconsistency it is meant to prevent.
 *
 * `ring-0` and `py-0` undo what Card brings: the registry's ring would double
 * the border, and every caller sets its own padding.
 */
export const SURFACE =
  "gap-0 border border-border/60 py-0 shadow-sm ring-0";

/** Capped by the screen's width, so larger text does not also lose room to wider margins. */
export const PAGE_MARGIN = "px-[min(--spacing(4),5vw)] md:px-6";

/** Lets the end of a page scroll clear of the bottom bar. */
export const BAR_ROOM = "pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10";

/**
 * The gutter, the rhythm between surfaces and the room the nav bar needs.
 *
 * `max-w-md` is the phone column every screen was designed at. From `md` up
 * the bottom bar is gone (BottomNav becomes a side rail there) so the bottom
 * clearance is dead weight, and the column widens to `max-w-3xl` -- wide
 * enough for the two-column screens (`PAGE_SPLIT`) to actually split, narrow
 * enough that a single-column screen is not a sentence stretched across a
 * monitor.
 *
 * The title bar sits closer than the blocks do to each other: it belongs to
 * what follows it.
 */
export const PAGE =
  `${PAGE_MARGIN} ${BAR_ROOM} mx-auto w-full max-w-md flex-1 space-y-3 pt-1 [&>header]:mb-2 md:max-w-3xl md:pt-8`;

/** `PAGE` for a screen that is one long list: as wide as `PAGE_SPLIT`, for the rows of `ROW_PAIRS`. */
export const PAGE_WIDE = `${PAGE} lg:max-w-6xl`;

/**
 * On the list of a `PAGE_WIDE` screen. Rows fill pair by pair, so the order stays the order of Tab.
 * `divide-y` only knows the last row, so the one beside it has to lose its line here.
 */
export const ROW_PAIRS =
  "lg:grid lg:grid-cols-2 lg:[&>li:nth-last-child(2):nth-child(odd)]:border-b-0";

/**
 * `PAGE`, but as a two-column grid from `lg` up: a wide chart or calendar on
 * the left, the list it summarizes on the right, instead of the phone's
 * stacked order stretched to the same width. Below `lg` it is `PAGE`, except
 * that its header holds the main button and so is a block of its own --
 * `space-y-3` still runs the phone's single column, `grid` only takes over
 * once there is room for two.
 *
 * Wider than `PAGE` at `lg`. The calendar column stops at 22rem, so every
 * pixel added here goes to the chart beside it, which is the half that gets
 * better with room. Its share of the page is capped too, or larger text would
 * leave the chart next to none.
 *
 * `content-start` alongside `items-start`, and they are not the same rule.
 * `flex-1` makes this element as tall as the viewport, and a grid with room
 * to spare stretches its ROWS to fill it -- so a full-width action in row one
 * grows to a couple of hundred pixels of nothing, with `items-start` dutifully
 * pinning the button to the top of it. `items-start` places an item inside its
 * row; `content-start` is what stops the rows being handed the slack.
 */
export const PAGE_SPLIT =
  `${PAGE_MARGIN} ${BAR_ROOM} mx-auto w-full max-w-md flex-1 space-y-3 pt-1 md:max-w-3xl md:pt-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_min(22rem,45%)] lg:content-start lg:items-start lg:gap-3 lg:space-y-0`;

/**
 * `PAGE_SPLIT` for a screen that opens with its title. The title belongs to what follows it, as on
 * `PAGE`, so the negative margin takes back part of the grid's gap.
 */
export const PAGE_SPLIT_STACKED =
  `${PAGE_SPLIT} [&>header]:mb-2 lg:[&>header]:-mb-1 lg:[&>header]:col-span-2`;

/**
 * Added to a split page whose short block comes first in reading order: the narrow column moves to
 * the left, so the order on screen stays the order of Tab and of a screen reader.
 */
export const NARROW_FIRST = "lg:grid-cols-[min(22rem,45%)_minmax(0,1fr)]";

/**
 * Added to a split page that is a list of equal cards. They fill row by row, so the order stays the
 * order of Tab, and a card that grows moves only the rows under it.
 */
export const EVEN_COLUMNS = "lg:grid-cols-2";

/** One column of a split page. Its blocks share a cell, so a tall neighbour cannot push them apart. */
export const COLUMN = "min-w-0 space-y-3";

/**
 * The clipped border keeps marked days in a row from fusing into what reads as a selected range.
 * Outside the month only the fill is lighter: a digit has to stay readable. A full-strength edge
 * keeps that light fill apart from the card.
 *
 * Today's ring is grey, which is lost on a fill, so on a marked day it takes the digit's colour and
 * sits a step inside the edge.
 *
 * Under a mouse the day's button would lay grey over the fill and recolour the digit, so the fill
 * answers instead and the button stays clear.
 */
export const DAY_MARK =
  // The button reaches over the border, which would otherwise take 4 px off the touch target. Moved
  // by a fixed 2 px, because the border does not grow with the text.
  "[&_button]:-top-[2px] [&_button]:-left-[2px] [&_button]:size-(--cell-size) hover:bg-primary/90! data-[outside=true]:hover:bg-primary/30! [&_button]:bg-transparent! [&_button]:text-inherit! border-2 border-transparent bg-primary! bg-clip-padding font-medium text-primary-foreground! inset-ring-primary data-[outside=true]:inset-ring data-[outside=true]:bg-primary/40! data-[outside=true]:text-foreground! data-[today=true]:inset-ring-2 data-[today=true]:ring-4 data-[today=true]:ring-primary-foreground data-[outside=true]:data-[today=true]:ring-foreground";

/** What scrolls between a sheet's title and its buttons. A short sheet scrolls as a whole instead,
 * and a second scrolling box inside it would catch the finger. */
export const SHEET_PANE = "min-h-0 flex-1 overflow-y-auto overscroll-contain short-sheet:overflow-visible";

/** Grows with the text only as far as a phone on its side has room for the content above it. */
export const SHEET_BUTTON = "h-[min(--spacing(11),14dvh)]";

/**
 * On a `ButtonGroup` in a snapped sheet, or under a `@container/sheet`. Large text leaves no room side by
 * side, so the group comes apart into whole buttons that wrap. Important, because it squares its corners
 * with a stronger selector.
 */
export const SHEET_GROUP =
  "w-full @max-[20rem]/sheet:flex-wrap @max-[20rem]/sheet:gap-2 @max-[20rem]/sheet:*:rounded-lg! @max-[20rem]/sheet:*:border-l!";

/** The four figures of an amount in a snapped sheet: two by two where large text would push them together. */
export const SHEET_FIGURES =
  "mt-6 grid grid-cols-4 gap-2 border-t border-border pt-4 text-center @max-[20rem]/sheet:grid-cols-2";

/** Padding inside a surface that holds a block of content rather than a list. */
export const SURFACE_PAD = "p-4";

/** The top of a chart's card: its title, and the control or note that belongs to it below, or beside where there is room. */
export const CHART_HEAD =
  "flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3";

/**
 * `SURFACE_PAD` for a month grid: seven full touch targets and the card's border come first,
 * and the sides share what a narrow phone has left. A container, for `CALENDAR_GRID`.
 */
export const CALENDAR_PAD = "@container px-[min(--spacing(4),(100%_-_--spacing(77.5))/2)] py-4";

/**
 * A full touch target per day, or a seventh of the room where seven do not fit, so no weekday is
 * cut off. Needs a `@container` around it: without one, `cqw` measures the whole screen.
 */
export const CALENDAR_GRID = "bg-transparent p-0 [--cell-size:min(--spacing(11),100cqw/7)]";
