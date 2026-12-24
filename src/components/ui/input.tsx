import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, inputMode, onChange, ...props }: React.ComponentProps<"input">) {
  // Number fields are type="text" with a decimal keypad, so a comma-decimal
  // region's "72,5" arrives intact. It is normalised here, once, for every
  // field, so each one parses "72.5" the same way.
  const normalise =
    inputMode === "decimal" && onChange
      ? (e: React.ChangeEvent<HTMLInputElement>) => {
          if (e.target.value.includes(",")) e.target.value = e.target.value.replace(/,/g, ".")
          onChange(e)
        }
      : onChange

  // Invalid changes only the border: a red ring would outrank the focus ring, and be too faint to see.
  return (
    <input
      type={type}
      inputMode={inputMode}
      onChange={normalise}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive md:text-sm dark:bg-foreground/5 dark:disabled:bg-muted",
        className
      )}
      {...props}
    />
  )
}

export { Input }
