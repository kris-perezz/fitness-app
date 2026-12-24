"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-60 data-held:pointer-events-none data-held:opacity-60 data-held:focus-visible:border-transparent data-held:focus-visible:ring-0 data-held:focus-visible:outline-3 data-held:focus-visible:outline-offset-1 data-held:focus-visible:outline-foreground data-held:focus-visible:outline-solid aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-foreground/15 dark:bg-foreground/5 dark:hover:bg-foreground/8",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30",
        link: "text-primary underline-offset-4 hover:underline",
      },
      // Laid over a quiet variant whose hover colour would replace the red. The red deepens
      // instead, because the plain one is too faint on the hover fill.
      tone: {
        destructive:
          "text-destructive hover:text-[color-mix(in_oklab,var(--destructive),var(--foreground)_15%)] aria-expanded:text-[color-mix(in_oklab,var(--destructive),var(--foreground)_15%)]",
      },
      size: {
        default:
          "h-8 gap-2 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-3 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-2 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-xl": "size-11",
        "icon-lg": "size-9",
        // Fills a card from edge to edge. The card clips whatever sticks out, so the focus ring
        // is drawn inside, with corners that clear the card's own.
        row: "h-12 w-full justify-start gap-2 rounded-none px-4 focus-visible:rounded-lg focus-visible:ring-inset data-held:focus-visible:-outline-offset-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  tone,
  size = "default",
  asChild = false,
  disabled,
  onClick,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const [focused, setFocused] = React.useState(false)
  const look = {
    "data-slot": "button",
    "data-variant": variant,
    "data-size": size,
    className: cn(buttonVariants({ variant, tone, size, className })),
  }

  if (asChild) {
    return <Slot.Root {...look} {...{ disabled, onClick, onFocus, onBlur }} {...props} />
  }

  // The browser drops the focus of a button that is switched off, often by its own press.
  // So it only says that it is off, and ignores presses, until the focus has moved on.
  const held = Boolean(disabled) && focused

  return (
    <button
      {...look}
      data-held={held || undefined}
      aria-disabled={held || undefined}
      {...props}
      disabled={disabled && !held}
      onClick={(event) => {
        if (held) event.preventDefault()
        else onClick?.(event)
      }}
      onFocus={(event) => {
        setFocused(true)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        // Leaving the window blurs the button too, but the focus comes back to it.
        if (document.activeElement !== event.currentTarget) setFocused(false)
        onBlur?.(event)
      }}
    />
  )
}

export { Button, buttonVariants }
