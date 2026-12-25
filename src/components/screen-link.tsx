"use client";

// Hand-written: the registry has no link. `Button` with `asChild` only styles one, and `NavigationMenu` is for menus.
import Link from "next/link";
import { stayWhileOffline } from "@/lib/offline";

/** A link to another screen. Offline it keeps the open one; `label` names the page in the message. */
export function ScreenLink({ label, ...props }: Omit<React.ComponentProps<typeof Link>, "onNavigate"> & { label?: string }) {
  return (
    <Link
      {...props}
      onNavigate={(e) => {
        if (stayWhileOffline(label)) e.preventDefault();
      }}
    />
  );
}
