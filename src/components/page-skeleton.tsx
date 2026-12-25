import { Skeleton } from "@/components/ui/skeleton";
import { EVEN_COLUMNS, NARROW_FIRST, PAGE, PAGE_SPLIT, PAGE_SPLIT_STACKED, PAGE_WIDE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * Loading screens drawn from the same page containers as the screens they
 * stand in for, with block heights measured off the real screens at phone
 * width, so nothing jumps when the content lands.
 */
export function PageSkeleton({
  back = true,
  title = false,
  button = false,
  split = false,
  lead,
  blocks,
  aside,
  narrowFirst = false,
  even = false,
  wide = false,
}: {
  /** A back chevron and title, as on every stacked screen. */
  back?: boolean;
  /** A title with a small line under it, as on a tab screen that has no main button. */
  title?: boolean;
  /** The full-width primary button the tab screens open with. */
  button?: boolean;
  split?: boolean;
  /** Height class of a search field or legend that sits close to the first block. */
  lead?: `h-${number}`;
  /** Height classes, top to bottom. Written out in full, or Tailwind does not generate them. */
  blocks: `h-${number}`[];
  /** The right column of a stacked screen, beside at most two blocks and below them on a phone. */
  aside?: `h-${number}`;
  /** The left column is the narrow one. */
  narrowFirst?: boolean;
  /** The blocks stand two in a row, as on a stacked screen that is a list of cards. */
  even?: boolean;
  /** One column at the full width, as on a screen that is one long list. */
  wide?: boolean;
}) {
  return (
    <main
      className={cn(
        aside || even ? PAGE_SPLIT_STACKED : split ? PAGE_SPLIT : wide ? PAGE_WIDE : PAGE,
        // The last row takes what the right column is taller, or the blocks on the left drift apart.
        aside && "lg:grid-rows-[auto_auto_auto_1fr]",
        narrowFirst && NARROW_FIRST,
        even && EVEN_COLUMNS,
      )}
      aria-busy="true"
    >
      {back && (
        <header className="flex h-13 items-center gap-2 py-1">
          <Skeleton className="size-11 rounded-lg" />
          <Skeleton className="h-4 w-24" />
        </header>
      )}
      {title && (
        <header className="pt-1">
          <div className="flex h-6 items-center">
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="flex h-4 items-center">
            <Skeleton className="h-3 w-36" />
          </div>
        </header>
      )}
      {button && (
        <div className="pt-1 lg:col-span-2">
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      )}
      {lead && <Skeleton className={cn("mb-2 w-full rounded-xl", lead)} />}
      {blocks.map((height, i) => (
        <Skeleton key={i} className={cn("w-full rounded-xl", height)} />
      ))}
      {aside && <Skeleton className={cn("w-full rounded-xl lg:col-start-2 lg:row-span-3 lg:row-start-2", aside)} />}
    </main>
  );
}
