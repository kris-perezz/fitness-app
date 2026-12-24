"use client";

import { useEffect } from "react";

/** Lets the app answer with a page of its own when it is opened without a connection. */
export function OfflineWorker() {
  useEffect(() => {
    // A worker outlives the dev server, and would then answer for whatever runs on that port next.
    if (process.env.NODE_ENV !== "production") return;
    // Private windows and old browsers refuse; they keep the browser's own error page.
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
