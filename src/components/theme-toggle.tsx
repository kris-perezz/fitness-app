"use client";

import { useTheme } from "next-themes";
import { Cherry, ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "strawberry-matcha", label: "Strawberry matcha", icon: Cherry },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  function choose(next: string) {
    // Lets globals.css hold back the strawberry field, which a page that loads in this theme shows at once.
    document.documentElement.dataset.themeChosen = "";
    setTheme(next);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* A list row, not a bordered control. It sits inside a card with the
            sign-out row under it, and a second bordered box inside a box is the
            shape that made this screen read as a stack of unrelated widgets. */}
        <Button
          variant="ghost"
          size="row"
          className="text-base font-normal"
        >
          {/* Both icons render; CSS picks one, so nothing depends on the
              resolved theme being known before hydration. */}
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
          Appearance
          {/* Only an ornament, so it gives way where large text needs the whole row. */}
          <ChevronDown className="ml-auto hidden size-4 text-muted-foreground @min-[11rem]:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="md:w-auto">
        <DropdownMenuRadioGroup value={theme} onValueChange={choose}>
          {OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon className="size-4" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
