"use client";

import { useEffect, useState, useTransition } from "react";
import { ChevronLeft, CookingPot, Plus } from "lucide-react";
import { createRecipe, deleteRecipe } from "@/app/actions";
import { ScreenLink } from "@/components/screen-link";
import { NAME_LENGTH, lengthFault } from "@/lib/faults";
import { useScreenRouter } from "@/lib/offline";
import { arrived, once } from "@/lib/once";
import { reach } from "@/lib/reach";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ShowMore, usePaged } from "@/components/show-more";
import { CheckedInput } from "@/components/checked-input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import { PrivateBadge } from "@/components/private-badge";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { useSwipe } from "@/lib/swipe";
import { useBack } from "@/lib/back";
import { cn } from "@/lib/utils";
import { PAGE_WIDE, ROW_PAIRS, SURFACE } from "@/lib/ui";
import { leaveSheet } from "@/lib/sheet-back";

export type RecipeSummary = {
  id: string;
  name: string;
  servings: number;
  ingredientCount: number;
  kcalPerServing: number;
};

export function RecipeList({ recipes }: { recipes: RecipeSummary[] }) {
  const [naming, setNaming] = useState(false);
  const page = usePaged(recipes);
  useEffect(() => arrived(recipes.map((r) => r.id)), [recipes]);

  // The back arrow in the header, as a gesture. Installed to a home screen
  // there is no browser edge-swipe to fall back on, so a stacked screen that
  // cannot be swiped back can only be left by aiming at the corner.
  const goBack = useBack("/log");
  const back = useSwipe({ onRight: goBack });

  return (
    <>
      <main className={cn(PAGE_WIDE, "touch-pan-y")} {...back}>
        <header className="flex items-center gap-1 py-1">
          <Button size="icon-xl" variant="ghost" aria-label="Back to the log" onClick={goBack}>
            <ChevronLeft className="size-5" />
          </Button>
          <h1 className="flex-1 text-sm font-medium">Recipes</h1>
          <Button size="sm" variant="ghost" className="h-11" aria-label="New recipe" onClick={() => setNaming(true)}>
            <Plus className="size-4" /> New
          </Button>
        </header>

        {recipes.length === 0 && (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CookingPot />
              </EmptyMedia>
              <EmptyTitle>No recipes yet</EmptyTitle>
              <EmptyDescription>
                A recipe is a dish made of several foods — a pot of adobo, a tray of
                overnight oats. Say what went in and how many servings it made, and a portion
                logs as one item.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {recipes.length > 0 && (
          <Card className={SURFACE}>
            <ul className={ROW_PAIRS}>
              {page.visible.map((r) => (
                <RecipeLine key={r.id} recipe={r} />
              ))}
            </ul>
            <ShowMore paged={page} />
          </Card>
        )}
      </main>

      <NewRecipeSheet open={naming} onOpenChange={setNaming} />
    </>
  );
}

/** One recipe. Each row knows for itself that it is being deleted, so the others stay on. */
function RecipeLine({ recipe }: { recipe: RecipeSummary }) {
  const [deleting, startDelete] = useTransition();

  // The editor is still where a recipe is deleted deliberately, with its own
  // button and the same warning. This is the shortcut for the dish you opened
  // by accident and never filled in.
  function remove() {
    // The question is still there while it fades out, and takes a second press.
    if (deleting) return;
    startDelete(async () => {
      const res = await reach(deleteRecipe(recipe.id));
      if (res.error) toast.error(res.error);
    });
  }

  return (
    <li>
      <SwipeToDelete
        title={`Delete ${recipe.name}?`}
        description="The recipe and its ingredients go. Days you already logged a portion on are not touched."
        onConfirm={remove}
        disabled={deleting}
      >
        <Item asChild size="sm" className="rounded-none px-4 py-3 active:bg-accent">
          <ScreenLink
            href={`/recipes/${recipe.id}`}
            aria-disabled={deleting || undefined}
            onClick={(e) => deleting && e.preventDefault()}
          >
            {/* A width in rem, so with large text the calories move below the name. */}
            <ItemContent className="min-w-0 basis-32">
              <ItemTitle className="font-normal">{recipe.name}</ItemTitle>
              <ItemDescription className="text-xs">
                {recipe.ingredientCount === 0
                  ? "No ingredients yet"
                  : `${recipe.ingredientCount} ingredient${recipe.ingredientCount === 1 ? "" : "s"} · ${recipe.servings} serving${recipe.servings === 1 ? "" : "s"}`}
              </ItemDescription>
            </ItemContent>
            <ItemActions className="shrink-0 text-sm tabular-nums text-muted-foreground">
              {deleting ? (
                <>
                  <Spinner /> Deleting
                </>
              ) : (
                recipe.ingredientCount > 0 && `${recipe.kcalPerServing.toLocaleString()} cal / serving`
              )}
            </ItemActions>
          </ScreenLink>
        </Item>
      </SwipeToDelete>
    </li>
  );
}

/**
 * Asks for the name before creating the row. Creating first and naming later
 * would be one tap shorter and would litter the list with "Untitled recipe"
 * every time somebody opened this by accident.
 */
function NewRecipeSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useScreenRouter();
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();
  const fault = lengthFault(name, "Name", NAME_LENGTH);

  function create() {
    if (pending || fault || name.trim() === "") return;
    startTransition(async () => {
      // Servings defaults to 1 -- a real number, correctable on the next
      // screen, and never zero, which the schema rejects outright.
      const res = await once(`recipe ${name.trim()}`, (id) =>
        createRecipe({ name, servings: 1, cooked_weight_g: null }, id),
      );
      if (res.error || !res.id) {
        toast.error(res.error ?? "Could not create that recipe");
        return;
      }
      leaveSheet(router, `/recipes/${res.id}`);
    });
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="px-5 pb-2 pt-0">
          <DrawerTitle className="text-base">New recipe</DrawerTitle>
          <DrawerDescription className="sr-only">Name the dish.</DrawerDescription>
        </DrawerHeader>

        <div className="px-5 pb-4">
          <Field>
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <FieldLabel htmlFor="new_recipe_name" className="text-xs font-normal text-muted-foreground">
                What is the dish called?
              </FieldLabel>
              <PrivateBadge />
            </div>
            <CheckedInput
              id="new_recipe_name"
              fault={fault}
              required="Enter a name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && create()}
              placeholder="Chicken adobo"
              enterKeyHint="go"
              className="h-11 text-base"
              autoFocus
            />
          </Field>
        </div>

        <div className="shrink-0 border-t border-border px-5 pt-3 pb-safe">
          <Button
            className="h-11 w-full text-base"
            onClick={create}
            disabled={pending || fault !== null || name.trim() === ""}
          >
            {pending ? "Creating" : "Create"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
