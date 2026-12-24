import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import type { Stretch } from "@/lib/stretch";

/** Stands where days would be that this screen does not hold, so they are not taken for empty ones. */
export function NotLoaded({
  what,
  stretch,
  className,
}: {
  /** As in "Couldn't load this day". */
  what: string;
  stretch: Stretch;
  className?: string;
}) {
  const { error, retry, retrying } = stretch;
  return (
    <Empty className={className}>
      <EmptyHeader role="status">
        <EmptyMedia variant="icon">{error ? <WifiOff /> : <Spinner role="presentation" />}</EmptyMedia>
        <EmptyTitle>{error ? `Couldn't load ${what}` : `Loading ${what}`}</EmptyTitle>
        {error && <EmptyDescription>{error}</EmptyDescription>}
      </EmptyHeader>
      {error && (
        <EmptyContent>
          <Button variant="outline" className="h-11" disabled={retrying} onClick={retry}>
            {retrying ? "Trying" : "Try again"}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}
