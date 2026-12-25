"use client"

import * as React from "react"

import { readCommas } from "@/lib/typed-number"
import { cn } from "@/lib/utils"

function Input({ className, type, inputMode, value, onChange, onBlur, ...props }: React.ComponentProps<"input">) {
  // What a comma means shows only once the digits behind it are there, so the text stays as typed
  // until the field is left, while the form is given the number it stands for.
  const [typed, setTyped] = React.useState<string | null>(null)
  const decimal = inputMode === "decimal"

  function change(e: React.ChangeEvent<HTMLInputElement>) {
    const text = e.target.value
    setTyped(text)
    // Writing to the field itself would move the cursor to its end.
    onChange?.(text.includes(",") ? Object.create(e, { target: { value: { value: readCommas(text) } } }) : e)
  }

  // Invalid changes only the border: a red ring would outrank the focus ring, and be too faint to see.
  return (
    <input
      type={type}
      inputMode={inputMode}
      value={typed !== null && readCommas(typed) === value ? typed : value}
      onChange={decimal ? change : onChange}
      onBlur={(e) => {
        setTyped(null)
        onBlur?.(e)
      }}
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
