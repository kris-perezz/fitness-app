"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Drawer as DrawerPrimitive } from "vaul"

import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/lib/media-query"
import { ReturnFocusContext, useReturnFocus } from "@/lib/return-focus"
import { useSheetBack } from "@/lib/sheet-back"

/**
 * Set when the drawer renders as a centered modal. Title, Description, Close and
 * Trigger are plain Radix Dialog parts in vaul too, so only Root and Content
 * have to switch.
 */
const ModalContext = React.createContext<{ dismissible: boolean } | null>(null)

/**
 * A bottom sheet on a phone, a floating modal from `md` up. Without a keyboard
 * to lift it, a sheet stays at the bottom of a desktop screen, far from the eye.
 * The registry Dialog was considered: its padded grid and close button would
 * fight the layout every drawer body already has, so the Radix primitive is
 * used directly with the drawer's own surface.
 */
function Drawer({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  useSheetBack((props.open ?? false) && props.dismissible !== false, () => props.onOpenChange?.(false))
  const returnFocus = useReturnFocus(props.open)
  // `md`, where the bottom nav becomes the side rail.
  const desktop = useMediaQuery("(min-width: 48rem)")
  if (desktop) {
    return (
      <ReturnFocusContext value={returnFocus}>
        <ModalContext value={{ dismissible: props.dismissible !== false }}>
          <DialogPrimitive.Root
            data-slot="drawer"
            open={props.open}
            defaultOpen={props.defaultOpen}
            onOpenChange={props.onOpenChange}
          >
            {props.children}
          </DialogPrimitive.Root>
        </ModalContext>
      </ReturnFocusContext>
    )
  }
  return (
    <ReturnFocusContext value={returnFocus}>
      <DrawerPrimitive.Root data-slot="drawer" {...props} />
    </ReturnFocusContext>
  )
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

/**
 * Never faded: fading a backdrop blur re-blurs the whole screen every frame,
 * while a still one is drawn once. `!` beats the fade vaul injects itself.
 */
const OVERLAY =
  "fixed inset-0 z-50 bg-backdrop supports-backdrop-filter:backdrop-blur-xs animate-none! transition-none!"

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        OVERLAY,
        className
      )}
      {...props}
    />
  )
}

/** Scrolls as one where the sheet is short for its text, because the title, search and buttons
 * would leave a list no room. The lists inside use `SHEET_PANE`, so that they stop scrolling then. */
function SnappedBody({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col [container:sheet/size]">
      <div
        data-slot="drawer-body"
        className="flex min-h-0 flex-1 flex-col short-sheet:block short-sheet:overflow-y-auto short-sheet:overscroll-contain"
      >
        {children}
      </div>
    </div>
  )
}

/** Scrolls as one when large text makes the content taller than the sheet may be. A sheet with a
 * `min-h-0` box of its own, such as a list above pinned buttons, shrinks that instead. */
function FittedBody({ children }: { children: React.ReactNode }) {
  return (
    <div data-slot="drawer-body" className="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
      {children}
    </div>
  )
}

/** Radix takes Tab from the last control round to the first without scrolling to it.
 * Not `scrollIntoView`, which may move the page as well while the sheet slides in. */
function showFocused(event: React.FocusEvent<HTMLElement>) {
  const sheet = event.currentTarget
  const target = event.target
  // A sheet that opens has its own place to start, such as the picked day.
  if (!sheet.contains(event.relatedTarget)) return
  // A pointer is already on what it presses, which must not move from under it.
  if (target === sheet || !sheet.contains(target) || !target.matches(":focus-visible")) return
  let box = target.parentElement
  while (box && box !== sheet && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    box = box.parentElement
  }
  if (!box || box === sheet) return
  // Room for the focus ring, and for a button pinned over the end of the box.
  const ring = 4
  const pinned = parseFloat(getComputedStyle(box).scrollPaddingBottom) || 0
  const view = box.getBoundingClientRect()
  const at = target.getBoundingClientRect()
  const above = view.top + ring - at.top
  const below = at.bottom - (view.bottom - pinned - ring)
  if (above > 0) box.scrollTop -= above
  else if (below > 0) box.scrollTop += Math.min(below, -above)
}

/** Radix takes Shift+Tab from the first control round to the last, but not from the sheet itself or
 * from a button in a leading ToggleGroup, whose group counts as the first. The focus would stay put. */
function goRoundBackwards(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab" || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
  const sheet = event.currentTarget
  const target = event.target as HTMLElement
  // React also passes on keys from a menu or confirmation opened from the sheet.
  if (!sheet.contains(target)) return
  const stops = [...sheet.querySelectorAll<HTMLElement>("*")].filter(
    (el) => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length > 0
  )
  const inFirstGroup = stops[0]?.matches("[data-slot=toggle-group]") && stops[0].contains(target)
  if (stops.length === 0 || (target !== sheet && !inFirstGroup)) return
  event.preventDefault()
  stops[stops.length - 1].focus({ preventScroll: true })
}

/**
 * `snapped` is set by callers that pass `snapPoints` to <Drawer>. Vaul then
 * controls the height, so the fixed max-height has to come off or the sheet
 * cannot be dragged past it -- which is what makes an unsnapped drawer feel
 * like a modal with rounded corners.
 */
function DrawerContent({
  className,
  children,
  snapped = false,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content> & { snapped?: boolean }) {
  const modal = React.useContext(ModalContext)
  const returnFocus = React.useContext(ReturnFocusContext)
  if (modal) {
    const block = (event: Event) => !modal.dismissible && event.preventDefault()
    return (
      <DialogPrimitive.Portal data-slot="drawer-portal">
        {/* vaul's Overlay reads vaul's context, which a Dialog root lacks. */}
        <DialogPrimitive.Overlay data-slot="drawer-overlay" className={OVERLAY} />
        <DialogPrimitive.Content
          data-slot="drawer-content"
          className={cn(
            "group/drawer-content fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border bg-popover pt-6 text-sm text-popover-foreground shadow-lg duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            // A snapped body is laid out to fill its sheet, so it needs a height to fill.
            snapped && "h-[85dvh]",
            className
          )}
          onFocus={showFocused}
          onKeyDown={goRoundBackwards}
          onCloseAutoFocus={returnFocus}
          {...props}
          onInteractOutside={(event) => {
            block(event)
            props.onInteractOutside?.(event)
          }}
          onEscapeKeyDown={(event) => {
            block(event)
            props.onEscapeKeyDown?.(event)
          }}
        >
          {snapped ? <SnappedBody>{children}</SnappedBody> : <FittedBody>{children}</FittedBody>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    )
  }
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "group/drawer-content fixed z-50 flex h-auto flex-col bg-popover text-sm text-popover-foreground shadow-lg outline-none data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80dvh] data-[vaul-drawer-direction=bottom]:rounded-t-xl data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:rounded-r-xl data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:rounded-l-xl data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80dvh] data-[vaul-drawer-direction=top]:rounded-b-xl data-[vaul-drawer-direction=top]:border-b data-[vaul-drawer-direction=left]:sm:max-w-sm data-[vaul-drawer-direction=right]:sm:max-w-sm data-[vaul-drawer-direction=bottom]:sm:mx-auto data-[vaul-drawer-direction=bottom]:sm:max-w-lg",
          snapped && "h-full data-[vaul-drawer-direction=bottom]:max-h-full",
          className
        )}
        // The sheet itself, not its first field: vaul leaves the focus outside
        // so that no keyboard pops up, which also leaves Tab on the page behind.
        onOpenAutoFocus={(event) => (event.currentTarget as HTMLElement).focus({ preventScroll: true })}
        onFocus={showFocused}
        onKeyDown={goRoundBackwards}
        onCloseAutoFocus={returnFocus}
        {...props}
      >
        {/* vaul's own stylesheet outranks plain utilities, so size, colour and opacity have to be important. */}
        <DrawerPrimitive.Handle className="mx-auto mt-4 mb-2 hidden h-1! w-8! shrink-0 cursor-grab rounded-full bg-muted-foreground! opacity-100! group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {snapped ? <SnappedBody>{children}</SnappedBody> : <FittedBody>{children}</FittedBody>}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-0.5 md:text-left",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
