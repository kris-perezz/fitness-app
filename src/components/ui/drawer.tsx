"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Drawer as DrawerPrimitive } from "vaul"

import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/lib/media-query"
import { ReturnFocusContext, useReturnFocus } from "@/lib/return-focus"
import { useSheetBack } from "@/lib/sheet-back"
import { showFocused } from "@/lib/show-focused"
import { OfflineNotice } from "@/components/offline-notice"
import { DOUBLE_CLICK_MS } from "@/components/second-press"

/**
 * Set when the drawer renders as a centered modal. Title, Description, Close and
 * Trigger are plain Radix Dialog parts in vaul too, so only Root and Content
 * have to switch.
 */
const ModalContext = React.createContext<{ dismissible: boolean } | null>(null)

/** Whether to draw the modal. Changing that rebuilds the content, which would lose what was typed, so a
 * phone turned on its side changes it only at the next opening. */
function useShapeSinceOpened(open: boolean) {
  // `md`, where the bottom nav becomes the side rail.
  const wide = useMediaQuery("(min-width: 48rem)")
  const [wasOpen, setWasOpen] = React.useState(false)
  const [kept, setKept] = React.useState<boolean | null>(null)
  if (open !== wasOpen) {
    setWasOpen(open)
    // Not on closing, or the sheet would vanish instead of sliding away.
    if (open) setKept(wide)
  }
  return kept ?? wide
}

/**
 * A bottom sheet on a phone, a floating modal from `md` up. Without a keyboard
 * to lift it, a sheet stays at the bottom of a desktop screen, far from the eye.
 * The registry Dialog was considered: its padded grid and close button would
 * fight the layout every drawer body already has, so the Radix primitive is
 * used directly with the drawer's own surface.
 *
 * `onStepBack` is set while the drawer shows a step after its first one. The
 * phone's Back then goes a step back; without it, Back closes the drawer.
 */
function Drawer({
  onStepBack,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root> & { onStepBack?: () => void }) {
  const isOpen = props.open ?? false
  useSheetBack(isOpen, () => props.onOpenChange?.(false))
  useSheetBack(isOpen && onStepBack !== undefined, () => onStepBack?.())
  const returnFocus = useReturnFocus(props.open)
  const modal = useShapeSinceOpened(props.open ?? false)
  if (modal) {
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

/** vaul takes 500 ms, which is a wait. Important, because it writes the time into the element as well, and
 * only with motion allowed, because this would also beat the rule for reduced motion in globals.css. */
const SLIDE = "motion-safe:duration-300! motion-safe:[animation-duration:300ms]!"

/** Scrolls as one where the sheet is short for its text, because the title, search and buttons
 * would leave a list no room. The lists inside use `SHEET_PANE`, so that they stop scrolling then. */
function SnappedBody({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-slot="drawer-body"
      className="flex min-h-0 flex-1 flex-col short-sheet:block short-sheet:overflow-y-auto short-sheet:overscroll-contain"
    >
      <OfflineNotice className="mx-4 mb-2" />
      {children}
    </div>
  )
}

/** The room a snapped modal may take, which `short-sheet` measures: the modal itself is as tall as its
 * content. It hangs from the top, so that a search field stays put as its results change. */
function ModalRoom({ ref, children }: { ref?: React.Ref<HTMLDivElement>; children: React.ReactNode }) {
  return (
    <div
      ref={ref}
      // `pb-6` leaves out the modal's own padding at the top, so that only the room of its body counts.
      // Radix removes this box at once unless it has an animation of its own while the modal fades.
      className="pointer-events-none fixed inset-x-0 top-[7.5dvh] z-50 h-[85dvh] pb-6 duration-150 [container:sheet/size] has-[>[data-state=closed]]:animate-out"
    >
      {children}
    </div>
  )
}

/** Scrolls as one when large text makes the content taller than the sheet may be. A sheet with a
 * `min-h-0` box of its own, such as a list above pinned buttons, shrinks that instead. */
function FittedBody({ children }: { children: React.ReactNode }) {
  return (
    <div data-slot="drawer-body" className="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
      <OfflineNotice className="mx-4 mb-2" />
      {children}
    </div>
  )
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

/** Tells the second press of a double click from one meant to close the modal. The first may open a
 * shorter step, and the second then lands where the modal was a moment ago. */
function useSecondPress() {
  const last = React.useRef<{ at: number; box: DOMRect } | null>(null)
  return {
    pressedInside: (event: React.PointerEvent<HTMLElement>) => {
      last.current = { at: event.timeStamp, box: event.currentTarget.getBoundingClientRect() }
    },
    isSecondPress: ({ timeStamp, clientX, clientY }: { timeStamp: number; clientX: number; clientY: number }) => {
      if (!last.current || timeStamp - last.current.at > DOUBLE_CLICK_MS) return false
      const { left, right, top, bottom } = last.current.box
      return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
    },
  }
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
  const { pressedInside, isSecondPress } = useSecondPress()
  if (modal) {
    const block = (event: Event) => !modal.dismissible && event.preventDefault()
    const content = (
      <DialogPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "group/drawer-content left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col rounded-xl border bg-popover pt-6 text-sm text-popover-foreground shadow-lg duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          snapped ? "pointer-events-auto absolute top-0 max-h-full" : "fixed top-1/2 max-h-[85dvh] -translate-y-1/2",
          className
        )}
        onFocus={showFocused}
        onKeyDown={goRoundBackwards}
        onCloseAutoFocus={returnFocus}
        {...props}
        onPointerDownCapture={(event) => {
          pressedInside(event)
          props.onPointerDownCapture?.(event)
        }}
        onInteractOutside={(event) => {
          block(event)
          const { originalEvent } = event.detail
          if (originalEvent instanceof PointerEvent && isSecondPress(originalEvent)) event.preventDefault()
          props.onInteractOutside?.(event)
        }}
        onEscapeKeyDown={(event) => {
          block(event)
          props.onEscapeKeyDown?.(event)
        }}
      >
        {snapped ? <SnappedBody>{children}</SnappedBody> : <FittedBody>{children}</FittedBody>}
      </DialogPrimitive.Content>
    )
    return (
      <DialogPrimitive.Portal data-slot="drawer-portal">
        {/* vaul's Overlay reads vaul's context, which a Dialog root lacks. */}
        <DialogPrimitive.Overlay
          data-slot="drawer-overlay"
          className={OVERLAY}
          // The browser would take the focus from the field of the new step.
          onMouseDown={(event) => isSecondPress(event) && event.preventDefault()}
        />
        {snapped ? <ModalRoom>{content}</ModalRoom> : content}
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
          SLIDE,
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
        {snapped ? (
          <div className="flex min-h-0 flex-1 flex-col [container:sheet/size]">
            <SnappedBody>{children}</SnappedBody>
          </div>
        ) : (
          <FittedBody>{children}</FittedBody>
        )}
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
