"use client";

import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBack } from "@/lib/back";
import { BAR_ROOM, PAGE_MARGIN } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** The privacy and terms pages. No swipe back as on other screens: dragging a mouse over the text to select it would count as one. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  // Opened directly by somebody who is signed out, Profile asks them to sign in first.
  const goBack = useBack("/goals");

  return (
    <main className={cn(PAGE_MARGIN, BAR_ROOM, "mx-auto w-full max-w-md space-y-3 pt-1 text-base leading-relaxed wrap-anywhere md:max-w-2xl md:pt-8")}>
      <header className="flex items-center gap-1 py-1">
        {/* Names no screen, because it can return to Profile, to signing in or to the other legal page. */}
        <Button size="icon-xl" variant="ghost" aria-label="Back" onClick={goBack}>
          <ChevronLeft className="size-5" />
        </Button>
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight">{title}</h1>
      </header>
      {children}
    </main>
  );
}
