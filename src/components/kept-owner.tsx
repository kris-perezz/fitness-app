"use client";

import { useLayoutEffect } from "react";
import { keepOnlyFor } from "@/lib/kept";

/** Has to stand before the screens in the layout, so that it runs before a form looks for what was kept. */
export function KeptOwner({ account }: { account: string | null }) {
  useLayoutEffect(() => {
    // Signed out, nobody knows yet who comes next.
    if (account) keepOnlyFor(account);
  }, [account]);

  return null;
}
