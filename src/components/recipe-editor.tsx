"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronLeft, Copy, Plus, Trash2, TriangleAlert } from "lucide-react";
import { unitLabel, type Food } from "@/lib/food";
import {
  totalMacros,
  perServingMacros,
  rawInputWeight,
  yieldCheck,
  type RecipeLine,
} from "@/lib/recipe";
import {
  deleteRecipe,
  duplicateRecipe,
  removeRecipeIngredient,
  saveRecipe,
  updateRecipe,
  updateRecipeIngredient,
  type RecipeRow,
} from "@/app/actions";
import { AMOUNT, NAME_LENGTH, lengthFault, numberFault } from "@/lib/faults";
import { forgetKept } from "@/lib/kept";
import { useKeptEdits } from "@/lib/kept-edits";
import { arrived, once } from "@/lib/once";
import { reach } from "@/lib/reach";
import { CheckedInput, useChecked, useRested } from "@/components/checked-input";
import { IngredientSheet } from "@/components/ingredient-sheet";
import { DiscardChanges } from "@/components/kept-notice";
import { ConfirmAction } from "@/components/confirm-action";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { useSwipe } from "@/lib/swipe";
import { useBack } from "@/lib/back";
import { useScreenRouter } from "@/lib/offline";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { COLUMN, NARROW_FIRST, PAGE_SPLIT_STACKED, SURFACE, SURFACE_PAD } from "@/lib/ui";

/** An ingredient row joined to its food, which is what the maths needs. */
export type EditorLine = RecipeLine & { id: string };

const round = (v: number) => Math.round(v);

const SERVINGS = { name: "Servings", above: 0 };
const COOKED = { name: "Cooked weight", above: 0 };

/**
 * S15-S17 and S21 on one screen.
 *
 * Totals recompute locally on every keystroke because they are the feedback
 * that makes the form worth filling in -- a server round trip per character
 * would make the running total useless. Nothing here is trusted, though: on
 * save the server recomputes the published food from its own read of the
 * ingredients (see saveRecipe), so what the browser shows can only ever be
 * wrong on screen, never wrong in the database.
 */
export function RecipeEditor({
  recipe,
  lines,
  foods,
  recent,
  lastUsed,
}: {
  recipe: RecipeRow;
  lines: EditorLine[];
  foods: Food[];
  /** Logged last, without the ones this recipe already has. */
  recent: Food[];
  lastUsed: Record<string, number>;
}) {
  const router = useScreenRouter();
  const [name, setName] = useState(recipe.name);
  const [servings, setServings] = useState(String(recipe.servings));
  const [cooked, setCooked] = useState(
    recipe.cooked_weight_g === null ? "" : String(recipe.cooked_weight_g),
  );
  const [restedCooked, setRestedCooked] = useRested(cooked);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  useEffect(() => arrived(lines.map((line) => line.id)), [lines]);

  const servingCount = Number(servings);
  const cookedWeight = cooked.trim() === "" ? null : Number(cooked);

  const servingsFault = numberFault(servings, SERVINGS);
  const cookedFault = numberFault(cooked, COOKED);
  const nameFault = lengthFault(name, "Name", NAME_LENGTH);
  const ready =
    name.trim() !== "" && servings.trim() !== "" && !nameFault && !servingsFault && !cookedFault;

  const total = totalMacros(lines);
  const per = perServingMacros(lines, servingCount);
  const raw = rawInputWeight(lines);

  // S21. Only computable with both a cooked weight and a raw weight, and the
  // two ways it can be missing are different problems with different fixes --
  // hence rawInputWeight's discriminated result rather than a nullable number.
  const weighed = Number(restedCooked);
  const check = weighed > 0 && raw.known ? yieldCheck(weighed, raw.grams) : null;

  // What the server last accepted, so leaving or copying can save the rest.
  const [saved, setSaved] = useState({ name, servings, cooked });
  const dirty = name !== saved.name || servings !== saved.servings || cooked !== saved.cooked;

  const keptKey = `edits:recipe:${recipe.id}` as const;
  const discardKept = useKeptEdits(keptKey, {
    base: JSON.stringify([recipe.name, recipe.servings, recipe.cooked_weight_g]),
    edits: { name, servings, cooked },
    dirty,
    show: (edits) => {
      setName(edits.name);
      setServings(edits.servings);
      setCooked(edits.cooked);
      setRestedCooked(edits.cooked);
    },
  });

  /**
   * True when nothing is left unsaved. `discard` puts a way out on the error,
   * so a draft the server rejects cannot trap you on the screen.
   */
  async function persist(discard?: () => void): Promise<boolean> {
    if (!dirty) return true;
    const details = { name, servings: servingCount, cooked_weight_g: cookedWeight };
    // An empty pot has nothing to publish yet, but its name still keeps.
    const res = await reach(
      lines.length > 0 ? saveRecipe(recipe.id, details) : updateRecipe(recipe.id, details),
    );
    if (res.error) {
      toast.error(res.error, discard && { action: { label: "Discard edits", onClick: discard } });
      return false;
    }
    setSaved({ name, servings, cooked });
    return true;
  }

  function save() {
    startTransition(async () => {
      if (await persist()) toast.success("Saved recipe");
    });
  }

  // The copy opens straight away: a variation is started in order to change
  // something, so leaving the user on the original would cost a tap and invite
  // editing the wrong one.
  function duplicate() {
    startTransition(async () => {
      if (!(await persist())) return;
      const res = await once(`copy ${recipe.id}`, (id) => duplicateRecipe(recipe.id, id));
      if (res.error || !res.id) {
        toast.error(res.error ?? "Could not copy that recipe");
        return;
      }
      router.push(`/recipes/${res.id}`);
    });
  }

  function remove() {
    startTransition(async () => {
      const res = await reach(deleteRecipe(recipe.id));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      forgetKept(keptKey);
      router.replace("/recipes");
    });
  }

  // The back arrow in the header, as a gesture. Installed to a home screen
  // there is no browser edge-swipe to fall back on, so a stacked screen that
  // cannot be swiped back can only be left by aiming at the corner.
  const leave = useBack("/recipes");
  const discard = () => {
    forgetKept(keptKey);
    leave();
  };
  const goBack = () =>
    startTransition(async () => {
      if (await persist(discard)) leave();
    });
  const back = useSwipe({ onRight: goBack });

  return (
    <>
      <main className={cn(PAGE_SPLIT_STACKED, NARROW_FIRST, "touch-pan-y")} {...back}>
        <header className="flex items-center gap-1 py-1">
          <Button size="icon-xl" variant="ghost" aria-label="All recipes" onClick={goBack}>
            <ChevronLeft className="size-5" />
          </Button>
          <h1 className="min-w-0 wrap-break-word text-sm font-medium">{name || "Untitled recipe"}</h1>
        </header>

        <div className={COLUMN}>
        <Card className={cn(SURFACE, SURFACE_PAD)}>
          <Field>
            <FieldLabel htmlFor="recipe_name" className="text-xs font-normal text-muted-foreground">
              Name
            </FieldLabel>
            <CheckedInput
              id="recipe_name"
              fault={nameFault}
              required="Enter a name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Chicken adobo"
              className="h-11 text-base"
            />
          </Field>

          <div className="@container mt-4">
            {/* The container is measured in rem, so large text puts the fields below each other. */}
            <div className="grid gap-3 @3xs:grid-cols-2">
              <Field>
                <FieldLabel
                  htmlFor="recipe_servings"
                  className="text-xs font-normal text-muted-foreground"
                >
                  Servings
                </FieldLabel>
                <CheckedInput
                  id="recipe_servings"
                  fault={servingsFault}
                  range={SERVINGS}
                  required="Enter the servings"
                  type="text"
                  inputMode="decimal"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  className="h-11 text-base tabular-nums"
                />
              </Field>

              <Field>
                <FieldLabel
                  htmlFor="recipe_cooked"
                  className="text-xs font-normal text-muted-foreground"
                >
                  Cooked weight (g)
                </FieldLabel>
                <CheckedInput
                  id="recipe_cooked"
                  fault={cookedFault}
                  range={COOKED}
                  type="text"
                  inputMode="decimal"
                  value={cooked}
                  onChange={(e) => setCooked(e.target.value)}
                  // S17 is explicitly optional, so the placeholder says so rather
                  // than showing a 0 that would read as a weighed answer.
                  placeholder="Optional"
                  className="h-11 text-base tabular-nums"
                />
              </Field>
            </div>
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            Add a cooked weight to log portions by grams.
          </p>
        </Card>

        <Card className={cn(SURFACE, SURFACE_PAD)}>
          {/* Hand-rolled: Chart is the only registry option for a figure and it
              would pull recharts in to render four numbers. */}
          <div className="@container">
            {/* The container is measured in rem, so large text gets two columns too. */}
            <div className="grid grid-cols-2 gap-2 text-center @2xs:grid-cols-4">
              {[
                ["Calories", per.kcal.toLocaleString()],
                ["Protein", `${round(per.protein_g)} g`],
                ["Carbs", `${round(per.carb_g)} g`],
                ["Fat", `${round(per.fat_g)} g`],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-xl tabular-nums">{value}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Per serving
            {cookedWeight !== null && cookedWeight > 0 && servingCount > 0
              ? ` (about ${round(cookedWeight / servingCount)} g)`
              : ""}
            {" "}· fibre {round(per.fiber_g)} g · sodium {per.sodium_mg.toLocaleString()} mg
          </p>
          <p className="mt-0.5 text-center text-xs text-muted-foreground">
            Whole dish {round(total.kcal).toLocaleString()} cal
            {/* The raw weight is only ever read against the cooked one, so
                without a cooked weight it is a number with nothing to say. */}
            {check && raw.known ? ` · ${round(raw.grams)} g raw` : ""}
          </p>
        </Card>

        {check && check.verdict !== "plausible" && (
          // S21 is advisory and never blocks a save -- real cooks do reduce a
          // stew hard. It is a prompt to look, so it says what to look at.
          // Alert brings its own surface, so it takes the page directly.
          <Alert>
            <TriangleAlert />
            <AlertTitle>
              {check.verdict === "low"
                ? `Only ${Math.round(check.ratio * 100)}% of what went in came out`
                : `The dish weighs ${Math.round(check.ratio * 100)}% of what went in`}
            </AlertTitle>
            <AlertDescription>
              {check.verdict === "low"
                ? "More loss than simmering explains. Check for an amount typed too high."
                : "Normal when rice, pasta or beans soak up water. Otherwise, check for a missing ingredient."}
            </AlertDescription>
          </Alert>
        )}

        {weighed > 0 && !raw.known && (
          <Alert>
            <TriangleAlert />
            <AlertTitle>Cannot check the yield</AlertTitle>
            <AlertDescription>
              No weight is recorded for {raw.missing.join(", ")}, so what went in cannot be
              totalled. Fill in the serving weight on those foods to enable the check.
            </AlertDescription>
          </Alert>
        )}
        </div>

        <div className={COLUMN}>
        <Card className={SURFACE}>
          <div className="flex items-center justify-between px-4 pb-2 pt-3">
            <h2 className="text-sm font-semibold">Ingredients</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{lines.length}</span>
          </div>

          {lines.length === 0 && (
            <Empty className="py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Plus />
                </EmptyMedia>
                <EmptyTitle>Nothing in the pot yet</EmptyTitle>
                <EmptyDescription>
                  Add ingredients by search, barcode or label — the same way you add food to a
                  day.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}

          {lines.length > 0 && (
            // A real <ul>, not ItemGroup: ItemGroup is a div with role="list"
            // that spaces children with a gap, and these rows are flush.
            <ul>
              {lines.map((line) => (
                <IngredientRow key={line.id} line={line} />
              ))}
            </ul>
          )}

          <div className="px-4 pb-4 pt-1">
            <Button variant="outline" className="h-11 w-full" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> Add ingredient
            </Button>
          </div>
        </Card>

        <div>
          <ButtonGroup className="w-full">
            <Button
              className="h-11 flex-1 text-base"
              onClick={save}
              disabled={pending || !dirty || !ready}
            >
              {pending ? "Saving" : dirty ? "Save changes" : "Saved"}
            </Button>
            <Button
              size="icon-xl"
              variant="outline"
              aria-label="Duplicate recipe"
              disabled={pending}
              onClick={duplicate}
            >
              <Copy className="size-4" />
            </Button>
          </ButtonGroup>
          {/* Below the row, so that no other button moves under a second press once this one has gone. */}
          {discardKept && <DiscardChanges onDiscard={discardKept} disabled={pending} className="mt-2 w-full" />}
          <p className="mt-2 text-xs text-muted-foreground">
            This dish is logged like any food. Portions already logged keep their numbers.
          </p>
          {/* Far enough down that it does not slide under a second press once Discard has gone. */}
          <Button
            variant="ghost"
            tone="destructive"
            className="mt-8 h-11 w-full"
            disabled={pending}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" /> Delete recipe
          </Button>
        </div>
        </div>
      </main>

      <IngredientSheet
        recipeId={recipe.id}
        foods={foods}
        recent={recent}
        lastUsed={lastUsed}
        open={adding}
        onOpenChange={setAdding}
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {recipe.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The recipe and its ingredients go. Days you already logged a portion on are not
              touched, and the dish stays in your food list so those entries keep their name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * One ingredient. The quantity is editable in place: correcting "500" to "50"
 * is the commonest edit there is, and sending it through a sheet for one number
 * would be slower than re-adding the food.
 */
function IngredientRow({ line }: { line: EditorLine }) {
  const [qty, setQty] = useState(String(line.qty));
  const [removing, startRemoving] = useTransition();
  const [, startSaving] = useTransition();
  // The field stays on while it saves, so a second amount can be typed before the first is answered.
  const sent = useRef(line.qty);
  const stored = useRef(line.qty);
  const fault = numberFault(qty, AMOUNT);
  const check = useChecked({ value: qty, fault, range: AMOUNT, required: "Enter an amount" });

  const macros = totalMacros([line]);
  // Reads the same either way: a per_100g food's unit IS g or ml, and a
  // per_unit food's is the thing being counted (open decision 3).
  const unit = unitLabel(fault || qty.trim() === "" ? line.qty : Number(qty), line.food.unit);
  // There is no room for the size in "servings (3/4 cup)", so only screen readers get it.
  const [counted, size] = unit.split(/ (?=\()/);

  function commit(refuse: () => void) {
    const n = Number(qty);
    // A wrong amount stays on screen with its reason, and the stored one keeps counting.
    if (fault || qty.trim() === "") {
      refuse();
      return;
    }
    if (n === sent.current) return;

    sent.current = n;
    startSaving(async () => {
      const res = await reach(updateRecipeIngredient(line.id, n));
      if (!res.error) {
        stored.current = n;
        return;
      }
      toast.error(res.error);
      // A newer amount is on its way and brings its own answer.
      if (sent.current !== n) return;
      sent.current = stored.current;
      // Whatever has been typed since then stays.
      setQty((now) => (now === qty ? String(stored.current) : now));
    });
  }

  function remove() {
    startRemoving(async () => {
      const res = await reach(removeRecipeIngredient(line.id));
      if (res.error) {
        toast.error(res.error);
        return;
      }
    });
  }

  return (
    <li>
      {/* The Trash button on the right stays exactly where it was; this is the
          gesture path to the same question. */}
      <SwipeToDelete
        title={`Remove ${line.food.name}?`}
        description="It comes out of the recipe's totals. Portions already logged keep the numbers they were logged with."
        confirmLabel="Remove"
        onConfirm={remove}
        disabled={removing}
      >
        <Item size="sm" className="rounded-none px-4 py-2">
          {/* A width in rem, so with large text the amount moves below the name. */}
          <ItemContent className="min-w-0 basis-32">
            <ItemTitle className="line-clamp-none font-normal whitespace-normal">{line.food.name}</ItemTitle>
            <ItemDescription className="text-xs">
              {round(macros.kcal).toLocaleString()} cal · {round(macros.protein_g)} g protein
            </ItemDescription>
          </ItemContent>
          <ItemActions className="shrink-0 gap-1">
            <Input
              type="text"
              inputMode="decimal"
              aria-label={`Amount of ${line.food.name}`}
              value={qty}
              disabled={removing}
              onChange={(e) => {
                check.typed(e.target.value);
                setQty(e.target.value);
              }}
              onBlur={() => commit(check.left)}
              onKeyDown={(e) => e.key === "Enter" && commit(check.sent)}
              onFocus={(e) => e.currentTarget.select()}
              {...check.aria}
              className="h-11 w-16 text-base tabular-nums"
            />
            <span className="max-w-12 shrink-0 truncate text-xs text-muted-foreground">
              {counted}
              {size && <span className="sr-only"> {size}</span>}
            </span>
            <ConfirmAction
              title={`Remove ${line.food.name}?`}
              description="It comes out of the recipe's totals. Portions already logged keep the numbers they were logged with."
              confirmLabel="Remove"
              onConfirm={remove}
              trigger={
                <Button
                  size="icon-xl"
                  variant="ghost"
                  tone="destructive"
                  aria-label={`Remove ${line.food.name}`}
                  disabled={removing}
                >
                  <Trash2 className="size-4" />
                </Button>
              }
            />
          </ItemActions>
          {check.message && <div className="basis-full">{check.error}</div>}
        </Item>
      </SwipeToDelete>
    </li>
  );
}
