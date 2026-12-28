"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { amountLabel, scale, show, qtyLabel, basisLabel, type Food } from "@/lib/food";
import { addRecipeIngredient, saveScannedFood } from "@/app/actions";
import { once } from "@/lib/once";
import { reach } from "@/lib/reach";
import { FoodPicker, type PickerStep } from "@/components/food-picker";
import { FoodSourceBadge } from "@/components/food-source-badge";
import { OffNotice } from "@/components/off-notice";
import { StepBack } from "@/components/step-back";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { CheckedInput } from "@/components/checked-input";
import { Field, FieldLabel } from "@/components/ui/field";
import { AMOUNT, numberFault } from "@/lib/faults";
import { liftForKeyboard } from "@/lib/sheet";
import { toast } from "sonner";
import { useSwipe } from "@/lib/swipe";
import { SHEET_FIGURES, SHEET_GROUP, SHEET_PANE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Same snap behaviour as the add sheet, for the same reasons (see add-sheet.tsx). */
const SNAP_POINTS = [0.6, 1] as const;

type Step = PickerStep | { kind: "qty"; food: Food; scanned: boolean };

/**
 * S15. Adding an ingredient is picking a food and saying how much -- which is
 * the add sheet's job minus the meal and the date, so it runs on the same
 * FoodPicker. Scanning a barcode straight into a recipe works for free as a
 * result, which is the whole reason the picker was lifted out.
 */
export function IngredientSheet({
  recipeId,
  foods,
  recent,
  lastUsed,
  open,
  onOpenChange,
  onAdded,
}: {
  recipeId: string;
  foods: Food[];
  recent: Food[];
  /** By food id, the amount in the recipe it was added to last. A portion eaten says little about a pot. */
  lastUsed: Record<string, number>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded?: () => void;
}) {
  const [step, setStep] = useState<Step>({ kind: "search" });
  const [snap, setSnap] = useState<number | string | null>(SNAP_POINTS[0]);
  const [wasOpen, setWasOpen] = useState(open);

  // Reset on each fresh open, adjusted during render for the same reason the
  // add sheet does it: an effect would paint the previous ingredient's step.
  if (open && !wasOpen) {
    setWasOpen(true);
    setStep({ kind: "search" });
    setSnap(SNAP_POINTS[0]);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  function go(next: Step) {
    setStep(next);
    if (next.kind !== "search") setSnap(1);
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[...SNAP_POINTS]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      // A drag down must not discard a typed one-off or a read label.
      dismissible={step.kind !== "label"}
      onStepBack={step.kind === "search" ? undefined : () => go({ kind: "search" })}
    >
      <DrawerContent snapped onFocusCapture={liftForKeyboard(setSnap)}>
        <DrawerHeader className="px-5 pb-2 pt-0">
          <DrawerTitle className="text-base">Add ingredient</DrawerTitle>
          <DrawerDescription className="sr-only">
            Search, scan or photograph a food to add it to this recipe.
          </DrawerDescription>
        </DrawerHeader>

        {open && (
          <FoodPicker
            foods={foods}
            recent={recent}
            step={step.kind === "qty" ? { kind: "search" } : step}
            hidden={step.kind === "qty"}
            onStep={go}
            onPick={(food, scanned) => go({ kind: "qty", food, scanned })}
            // No "Create": a one-off with no catalog row cannot be referenced by
            // recipe_ingredients.food_id, and inventing one silently would put
            // a food in the shared catalog that nobody asked to save.
          />
        )}

        {step.kind === "qty" && (
          <IngredientQtyStep
            recipeId={recipeId}
            food={step.food}
            scanned={step.scanned}
            last={lastUsed[step.food.id]}
            onBack={() => go({ kind: "search" })}
            onDone={() => {
              onAdded?.();
              onOpenChange(false);
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

/**
 * How much of it went in. `qty` is stored in the food's own convention -- a
 * COUNT for per_unit foods, GRAMS for per_100g ones (open decision 3) -- so
 * "2 eggs" reads back as "2 eggs" rather than as 100 g of egg.
 */
function IngredientQtyStep({
  recipeId,
  food,
  scanned,
  last,
  onBack,
  onDone,
}: {
  recipeId: string;
  food: Food;
  scanned: boolean;
  last: number | undefined;
  onBack: () => void;
  onDone: () => void;
}) {
  const [qty, setQty] = useState(() => String(last ?? (food.basis === "per_100g" ? 100 : 1)));
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const n = Number(qty);
  const preview = Number.isFinite(n) && n > 0 ? scale(food, n) : null;
  const fault = numberFault(qty, AMOUNT);

  const presets =
    food.basis === "per_100g"
      ? food.grams_per_unit
        ? [food.grams_per_unit, food.grams_per_unit * 2, 100, 250]
        : [50, 100, 200, 500]
      : [1, 2, 3, 4];

  useEffect(() => {
    const t = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 120);
    return () => clearTimeout(t);
  }, []);

  function save() {
    if (!preview || fault || pending) return;
    startTransition(async () => {
      // The catalog row lands first: recipe_ingredients.food_id is a foreign
      // key, so a never-before-seen scan would otherwise fail it (S3).
      if (scanned) {
        const saved = await reach(saveScannedFood(food));
        if (saved.error) {
          toast.error(saved.error);
          return;
        }
      }

      const res = await once(`ingredient ${recipeId} ${food.id}`, (id) =>
        addRecipeIngredient(recipeId, food.id, n, id),
      );
      if (res.error) {
        toast.error(res.error);
        return;
      }
      onDone();
    });
  }

  const grams = (v: number | undefined) => (v === undefined ? null : `${show(v)} g`);
  const previewRows: [string, string | null][] = [
    ["Calories", preview ? Math.round(preview.kcal).toLocaleString() : null],
    ["Protein", grams(preview?.protein_g)],
    ["Carbs", grams(preview?.carb_g)],
    ["Fat", grams(preview?.fat_g)],
  ];

  // The Back button as a gesture. A sheet step is a stacked screen like any
  // other, and the drawer's own drag is vertical, so the axis is free.
  const back = useSwipe({ onRight: onBack });

  return (
    <div className="flex min-h-0 flex-1 flex-col touch-pan-y" {...back}>
      <div className={cn(SHEET_PANE, "px-5 pb-4")}>
        <StepBack onClick={onBack} />

        <div className="flex flex-wrap items-center gap-2 @min-[20rem]/sheet:flex-nowrap">
          <h3 className="text-base font-semibold leading-tight">{food.name}</h3>
          <FoodSourceBadge source={food.source} />
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {Math.round(food.kcal).toLocaleString()} cal · {show(food.protein_g)} g protein · {show(food.carb_g)} g carbs ·{" "}
          {show(food.fat_g)} g fat per {basisLabel(food)}
        </p>
        <OffNotice foods={[food]} className="mt-1" />

        <Field className="mt-5">
          <FieldLabel
            htmlFor="ingredient_qty"
            className="text-xs font-normal text-muted-foreground"
          >
            {food.basis === "per_100g" ? `Amount (${qtyLabel(food)})` : `Amount (${amountLabel(2, food.unit).slice(2)})`}
          </FieldLabel>
          <CheckedInput
            ref={inputRef}
            id="ingredient_qty"
            fault={fault}
            range={AMOUNT}
            required="Enter an amount"
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => e.key === "Enter" && save()}
            className="h-12 text-base tabular-nums"
          />
        </Field>

        <ButtonGroup className={cn(SHEET_GROUP, "mt-3")}>
          {presets.map((p) => (
            <Button
              key={p}
              variant="outline"
              className="h-11 flex-1 tabular-nums"
              onClick={() => setQty(String(p))}
            >
              {p}
            </Button>
          ))}
        </ButtonGroup>

        {/* Hand-rolled: the registry's only figure-display component is Chart,
            which would pull recharts in to render four numbers. A description
            list is the correct element for label/value pairs anyway. */}
        <dl className={SHEET_FIGURES}>
          {previewRows.map(([label, value]) => (
            <div key={label}>
              <dd className="text-xl tabular-nums">{value ?? "—"}</dd>
              <dt className="mt-0.5 text-xs text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="shrink-0 border-t border-border px-5 pt-3 pb-safe">
        <Button
          className="h-11 w-full text-base"
          onClick={save}
          disabled={preview === null || fault !== null || pending}
        >
          {pending ? "Adding" : "Add ingredient"}
        </Button>
      </div>
    </div>
  );
}
