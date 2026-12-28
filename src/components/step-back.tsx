import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SHEET_BUTTON } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * The way out of a step inside a sheet. It sits against the top of a scrolling box, which clips
 * whatever sticks out, so its focus ring is drawn inside. Children stand at the end of its line.
 */
export function StepBack({ onClick, children }: { onClick: () => void; children?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={onClick}
        className={cn(SHEET_BUTTON, "-ml-2 text-muted-foreground focus-visible:ring-inset")}
      >
        <ChevronLeft className="size-4" /> Back
      </Button>
      {children}
    </div>
  );
}
