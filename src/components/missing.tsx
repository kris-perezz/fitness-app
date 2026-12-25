import { ScreenLink } from "@/components/screen-link";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { PAGE } from "@/lib/ui";

/** The whole screen of an address that leads nowhere. */
export function Missing({
  what,
  why,
  href,
  to,
}: {
  /** As in "Recipe not found". */
  what: string;
  why: string;
  href: string;
  /** As in "Go to Recipes". */
  to: string;
}) {
  return (
    <main className={PAGE}>
      <Empty className="min-h-80">
        <EmptyHeader>
          <EmptyTitle>{what} not found</EmptyTitle>
          <EmptyDescription>{why}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button className="h-11" asChild>
            <ScreenLink href={href}>Go to {to}</ScreenLink>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}

/** A deleted item and an id with a typing mistake look the same from here, so the words name both. */
export const GONE = "It may have been deleted, or the link may be mistyped.";
