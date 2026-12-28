"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

import { useOffline } from "@/components/offline-notice"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const Toaster = ({ ...props }: ToasterProps) => {
  // Most messages while offline are failures, and must not cover the notice that explains them.
  const offset = useOffline() ? { top: "max(4rem, calc(var(--offline-bar, 0px) + 8px))" } : undefined
  return (
    <Sonner
      offset={offset}
      mobileOffset={offset}
      // Sonner's stylesheet is in no layer, so it wins over any class without the "!".
      className="toaster group font-sans!"
      gap={8}
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      toastOptions={{
        // Its own look has fixed px sizes and ignores the theme, so only its layout and motion stay.
        unstyled: true,
        classNames: {
          // The sides are capped by the screen, as the page's are: large text needs the room for whole words.
          toast:
            "flex w-(--width) items-center gap-2 rounded-lg border border-border bg-popover px-[min(--spacing(4),5vw)] py-4 text-sm text-popover-foreground shadow-md focus-visible:ring-3! focus-visible:ring-ring has-data-button:py-2 has-data-button:pr-2 data-[expanded=false]:data-[front=false]:*:opacity-0",
          icon: "shrink-0",
          content: "min-w-0 flex-1",
          title: "font-medium",
          actionButton: cn(
            buttonVariants(),
            "h-11 min-w-11 bg-popover-foreground text-popover hover:bg-popover-foreground/80"
          ),
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
