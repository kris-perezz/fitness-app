"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** `true` is certain. `false` is not: a phone on a dead network still counts itself as connected. */
export function useOffline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );
}

/**
 * Every sheet draws its own, because it blurs the page behind it and hides that from screen readers.
 * The outer element is always there: a screen reader announces only what changes inside a region it knows.
 */
export function OfflineNotice({ className, bar = false }: { className?: string; bar?: boolean }) {
  const offline = useOffline();
  const region = useRef<HTMLDivElement>(null);

  // The page scrolls under the bar, and the browser would bring a control reached by keyboard only to the screen's edge.
  useEffect(() => {
    const shown = region.current;
    if (!bar || !offline || !shown) return;
    const page = document.documentElement;
    const focusRing = 4;
    // Watched, because the text breaks over more lines when it is large.
    const resized = new ResizeObserver(() => {
      page.style.scrollPaddingTop = `${shown.offsetHeight + focusRing}px`;
      page.style.setProperty("--offline-bar", `${shown.offsetHeight}px`);
    });
    resized.observe(shown);
    return () => {
      resized.disconnect();
      page.style.scrollPaddingTop = "";
      page.style.removeProperty("--offline-bar");
    };
  }, [bar, offline]);

  return (
    // Out of the flow while empty, so that it takes no gap of its own in a grid.
    <div ref={region} role="status"className={cn("shrink-0 empty:absolute", className)}>
      {offline && (
        <Alert
          // An alert interrupts, and the region around it already announces this.
          role="none"
          className={cn("bg-muted", bar && "justify-center rounded-none border-x-0 border-t-0 has-[>svg]:grid-cols-[auto_auto]")}
        >
          <WifiOff aria-hidden />
          <AlertTitle>You&apos;re offline. Changes won&apos;t save.</AlertTitle>
        </Alert>
      )}
    </div>
  );
}
