import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SHEET_BUTTON } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * The way out of a step inside a sheet. It sits against the top of a scrolling box, which clips
 * whatever sticks out, so its focus ring is drawn inside.
 */
export function StepBack({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn(SHEET_BUTTON, "-ml-2 mb-2 text-muted-foreground focus-visible:ring-inset")}
    >
      <ChevronLeft className="size-4" /> Back
    </Button>
  );
}
