import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent } from "@/components/ui/item";
import { changeAndHandOn } from "@/lib/return-focus";
import { cn } from "@/lib/utils";

/** For a whole screen, beside its Save button: the message that offers Discard there closes after a few seconds. */
export function DiscardChanges({ onDiscard, className, ...props }: { onDiscard: () => void } & ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn("h-auto min-h-11 max-w-full text-base whitespace-normal", className)}
      onClick={(e) => changeAndHandOn(e.currentTarget, onDiscard)}
      {...props}
    >
      Discard changes
    </Button>
  );
}

/**
 * Says inside a sheet that what was typed before is back. Not a toast, as on a whole screen: that is
 * outside the sheet, where a press closes the sheet or does nothing.
 */
export function KeptNotice({ onDiscard, children }: { onDiscard: () => void; children: ReactNode }) {
  return (
    <Item size="xs" variant="muted" className="mt-3">
      {/* A width in rem, so with large text the button moves below the words. */}
      <ItemContent role="status" className="min-w-0 basis-32 text-xs">
        {children}
      </ItemContent>
      <ItemActions>
        <Button
          variant="outline"
          className="h-11"
          onClick={(e) => changeAndHandOn(e.currentTarget, onDiscard)}
        >
          Discard
        </Button>
      </ItemActions>
    </Item>
  );
}
