import { isFromOff, type Food } from "@/lib/food";
import { OFF_LICENCE_URL, OFF_URL } from "@/lib/off";
import { cn } from "@/lib/utils";

const LINK =
  "whitespace-nowrap underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-foreground";

/**
 * The credit the Open Database License asks for wherever its data is shown, in
 * the licence's own example wording (section 4.3), so it is not copy to reword.
 *
 * A plain paragraph: the registry's `Alert` would box a routine credit as if it
 * were a warning.
 */
export function OffNotice({
  foods,
  className,
}: {
  /** What is on screen. Omit it where everything shown is Open Food Facts data. */
  foods?: Food[];
  className?: string;
}) {
  if (foods && !foods.some(isFromOff)) return null;
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Contains information from{" "}
      <a href={OFF_URL} target="_blank" rel="noreferrer" className={LINK}>
        Open Food Facts
      </a>
      , which is made available here under the{" "}
      <a href={OFF_LICENCE_URL} target="_blank" rel="noreferrer" className={LINK}>
        Open Database License
      </a>{" "}
      (ODbL).
    </p>
  );
}
