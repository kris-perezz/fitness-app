import { Skeleton } from "@/components/ui/skeleton";
import { PAGE, PAGE_SPLIT } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * Loading screens drawn from the same page containers as the screens they
 * stand in for, with block heights measured off the real screens at phone
 * width, so nothing jumps when the content lands.
 */
export function PageSkeleton({
  back = true,
  button = false,
  split = false,
  lead,
  blocks,
}: {
  /** A back chevron and title, as on every stacked screen. */
  back?: boolean;
  /** The full-width primary button the tab screens open with. */
  button?: boolean;
  split?: boolean;
  /** Height class of a search field or legend that sits close to the first block. */
  lead?: `h-${number}`;
  /** Height classes, top to bottom. Written out in full, or Tailwind does not generate them. */
  blocks: `h-${number}`[];
}) {
  return (
    <main className={split ? PAGE_SPLIT : PAGE} aria-busy="true">
      {back && (
        <div className="mb-2 flex h-13 items-center gap-2 py-1 lg:col-span-2">
          <Skeleton className="size-11 rounded-lg" />
          <Skeleton className="h-4 w-24" />
        </div>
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
    </main>
  );
}
