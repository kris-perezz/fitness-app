"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteFood, updateFood } from "@/app/actions";
import { ENTRY, NAME_LENGTH, lengthFault, numberFault, type Nutrient } from "@/lib/faults";
import { forgetKept } from "@/lib/kept";
import { useKeptEdits } from "@/lib/kept-edits";
import { reach } from "@/lib/reach";
import { KeptNotice } from "@/components/kept-notice";
import { basisLabel, countLabel, measureLabel, show, sourceHint, type Food } from "@/lib/food";
import { FoodSourceBadge } from "@/components/food-source-badge";
import { OffNotice } from "@/components/off-notice";
import { ConfirmAction } from "@/components/confirm-action";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { CheckedInput } from "@/components/checked-input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "sonner";

/**
 * S7. Correct a food once and every future log of it is right.
 *
 * The fields are quoted on the food's OWN basis -- per 100 g for a scanned
 * product, per unit for a countable one -- because that is what the stored
 * numbers are, and showing anything else would mean converting the user's
 * typing back and forth for no gain. The label step converts (there the point
 * is checking against a printed panel); here the point is fixing a stored row.
 */
const FIELDS: [Nutrient, string][] = [
  ["kcal", "Calories"],
  ["protein_g", "Protein (g)"],
  ["carb_g", "Carbs (g)"],
  ["fat_g", "Fat (g)"],
  ["fiber_g", "Fibre (g)"],
  ["sodium_mg", "Sodium (mg)"],
];

/** The field's label is too long to start the message with. */
const SERVING = { name: "This", above: 0 };

export function EditFoodSheet({
  food,
  onOpenChange,
  onSaved,
  onDeleted,
}: {
  food: Food | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (food: Food) => void;
  onDeleted?: (food: Food) => void;
}) {
  return (
    <Drawer open={food !== null} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="sr-only">
          <DrawerTitle>Edit {food?.name ?? "food"}</DrawerTitle>
          <DrawerDescription>Correct this food&rsquo;s stored numbers.</DrawerDescription>
        </DrawerHeader>
        {/* Keyed so reopening on a different food starts from that food's
            values rather than the last one's half-edited form. */}
        {food && (
          <EditForm
            key={food.id}
            food={food}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function EditForm({
  food,
  onOpenChange,
  onSaved,
  onDeleted,
}: {
  food: Food;
  onOpenChange: (open: boolean) => void;
  onSaved?: (food: Food) => void;
  onDeleted?: (food: Food) => void;
}) {
  const [name, setName] = useState(food.name);
  const [serving, setServing] = useState(
    food.grams_per_unit === null ? "" : String(food.grams_per_unit),
  );
  const [weightUnit, setWeightUnit] = useState<"g" | "ml">(food.weight_unit);
  const [initial] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      FIELDS.map(([key]) => [key, key === "sodium_mg" && food.sodium_mg === null
        ? ""
        : String(show(food[key as keyof Food] as number | null))]),
    ),
  );
  const [form, setForm] = useState(initial);
  const [pending, startTransition] = useTransition();

  const edits = { name, serving, weightUnit, form };
  const [untouched] = useState(() => JSON.stringify(edits));
  const keptKey = `edits:food:${food.id}` as const;
  const discard = useKeptEdits(keptKey, {
    base: JSON.stringify([
      food.name,
      food.grams_per_unit,
      food.weight_unit,
      FIELDS.map(([key]) => food[key as keyof Food]),
    ]),
    edits,
    dirty: JSON.stringify(edits) !== untouched,
    show: (kept) => {
      setName(kept.name);
      setServing(kept.serving);
      setWeightUnit(kept.weightUnit);
      setForm(kept.form);
    },
    inSheet: true,
  });

  // A per_100g food's serving size is optional and genuinely unknown when
  // absent (lib/off.ts); a per_unit food's is how much one of whatever it is
  // counted in comes to. Blank means unknown in both cases, never zero.
  //
  // This is the number S40 turns on: fill it in and the food can be logged by
  // volume or weight as well as by the count.
  const servingLabel =
    food.basis === "per_100g"
      ? "One serving"
      : `How much one ${countLabel(food, 1)} is`;

  const servingFault = numberFault(serving, SERVING);
  const nameFault = lengthFault(name, "Name", NAME_LENGTH);
  const ready =
    name.trim() !== "" &&
    !nameFault &&
    !servingFault &&
    FIELDS.every(([key]) => !numberFault(form[key], { name: ENTRY[key].name }));

  // An untouched field sends the stored value, not the rounded one it shows,
  // so renaming a food never rounds its macros.
  const stored = (key: string) => {
    const value = food[key as keyof Food];
    return value == null ? null : Number(value);
  };
  const num = (key: string) =>
    form[key] === initial[key] ? (stored(key) ?? 0) : form[key].trim() === "" ? 0 : Number(form[key]);
  const orNull = (key: string) =>
    form[key] === initial[key] ? stored(key) : form[key].trim() === "" ? null : Number(form[key]);

  function save() {
    startTransition(async () => {
      const res = await reach(updateFood(food.id, {
        name,
        grams_per_unit: serving.trim() === "" ? null : Number(serving),
        weight_unit: weightUnit,
        kcal: num("kcal"),
        protein_g: num("protein_g"),
        carb_g: num("carb_g"),
        fat_g: num("fat_g"),
        fiber_g: num("fiber_g"),
        sodium_mg: orNull("sodium_mg"),
      }));
      if (res.error || !res.food) {
        toast.error(res.error ?? "Could not save that food");
        return;
      }
      forgetKept(keptKey);
      toast.success(`Saved ${name.trim()}`);
      onSaved?.(res.food);
      onOpenChange(false);
    });
  }

  function remove() {
    startTransition(async () => {
      const res = await reach(deleteFood(food.id));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      forgetKept(keptKey);
      toast.success(`Deleted ${food.name}`);
      onDeleted?.(food);
      onOpenChange(false);
    });
  }

  return (
    // Rounded where the sheet is a modal, or the buttons' background would square its corners.
    <div className="sheet-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain md:rounded-b-xl">
      <div className="px-5 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold leading-tight">{food.name}</h2>
          <FoodSourceBadge source={food.source} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{sourceHint(food.source, food.derived_from)}</p>
        <OffNotice foods={[food]} className="mt-1" />
        {discard && <KeptNotice onDiscard={discard}>Your unsaved changes are back.</KeptNotice>}

        <p className="mt-3 text-xs text-muted-foreground">
          Everything below is per {basisLabel(food)}. Changing it fixes every future log of
          this food; portions already logged keep the numbers they were logged with.
        </p>

        <Field className="mt-4">
          <FieldLabel htmlFor="edit_name" className="text-xs font-normal text-muted-foreground">
            Name
          </FieldLabel>
          <CheckedInput
            id="edit_name"
            fault={nameFault}
            required="Enter a name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 text-base"
          />
        </Field>

        <Field className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <FieldLabel
              htmlFor="edit_serving"
              className="text-xs font-normal text-muted-foreground"
            >
              {servingLabel}
            </FieldLabel>
            {/* Grams or millilitres. Offered only where it is a real question:
                a per_100g food answers it in `unit` already, and letting the
                two disagree is exactly what 0008 exists to prevent. */}
            {food.basis !== "per_100g" && (
              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                value={weightUnit}
                onValueChange={(next) => next && setWeightUnit(next as "g" | "ml")}
              >
                <ToggleGroupItem value="g" className="h-11 min-w-11 px-3 text-xs">
                  g
                </ToggleGroupItem>
                <ToggleGroupItem value="ml" className="h-11 min-w-11 px-3 text-xs">
                  ml
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>
          <CheckedInput
            id="edit_serving"
            fault={servingFault}
            range={SERVING}
            type="text"
            inputMode="decimal"
            value={serving}
            onChange={(e) => setServing(e.target.value)}
            className="h-11 text-base tabular-nums"
            placeholder="Unknown"
            hint={
              <p className="text-xs text-muted-foreground">
                {serving.trim() === ""
                  ? `Fill this in to log ${food.name} by ${measureLabel(food)} as well as by the ${countLabel(food, 1)}.`
                  : `One ${countLabel(food, 1)} is ${serving} ${weightUnit}.`}
              </p>
            }
          />
        </Field>

        <FieldGroup className="mt-4 grid grid-cols-2 gap-3">
          {FIELDS.map(([key, label]) => (
            <Field key={key}>
              <FieldLabel
                htmlFor={`edit_${key}`}
                className="text-xs font-normal text-muted-foreground"
              >
                {label}
              </FieldLabel>
              <CheckedInput
                id={`edit_${key}`}
                fault={numberFault(form[key], { name: ENTRY[key].name })}
                range={{ name: ENTRY[key].name }}
                type="text"
                inputMode="decimal"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="h-11 text-base tabular-nums"
                placeholder="0"
              />
            </Field>
          ))}
        </FieldGroup>
      </div>

      <div className="sheet-actions border-t border-border bg-popover px-5 pt-3 pb-safe">
        <Button
          className="h-11 w-full text-base"
          onClick={save}
          disabled={pending || !ready}
        >
          {pending ? "Saving" : "Save changes"}
        </Button>
        <ConfirmAction
          trigger={
            <Button variant="ghost" tone="destructive" className="mt-3 h-11 w-full" disabled={pending}>
              <Trash2 className="size-4" /> Delete food
            </Button>
          }
          title={`Delete ${food.name}?`}
          description="It leaves your shelf and future searches. Portions already logged keep their numbers."
          onConfirm={remove}
        />
      </div>
    </div>
  );
}
