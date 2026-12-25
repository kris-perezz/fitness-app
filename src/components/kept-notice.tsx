import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent } from "@/components/ui/item";
import { changeAndHandOn } from "@/lib/return-focus";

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
