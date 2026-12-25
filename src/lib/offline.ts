"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/**
 * Offline, a page that cannot be fetched replaces the whole app, and Back cannot undo that.
 * Some pages were fetched ahead, but nothing tells which of those copies are complete and still fresh.
 */
export function stayWhileOffline(page = "That page"): boolean {
  if (navigator.onLine) return false;
  toast.error(`${page} can't load while you're offline.`, { id: "page-offline" });
  return true;
}

/** `useRouter` for leaving a screen. `back` is not held back: the page it returns to is still in memory. */
export function useScreenRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      push: (href: string) => {
        if (!stayWhileOffline()) router.push(href);
      },
      replace: (href: string) => {
        if (!stayWhileOffline()) router.replace(href);
      },
      back: () => router.back(),
      refresh: () => router.refresh(),
    }),
    [router],
  );
}
