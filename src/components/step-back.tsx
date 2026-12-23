import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";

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
      className="-ml-2 mb-4 text-muted-foreground focus-visible:ring-inset"
    >
      <ChevronLeft className="size-4" /> Back
    </Button>
  );
}
