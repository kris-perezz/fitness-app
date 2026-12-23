import { sourceLabel, type FoodSource } from "@/lib/food";
import { Badge } from "@/components/ui/badge";

// One look for every source: the label says where the numbers came from, and a
// colour here would read as a macro or a warning.
export function FoodSourceBadge({
  source,
  className,
}: {
  source: FoodSource;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={className}>
      {sourceLabel(source)}
    </Badge>
  );
}
