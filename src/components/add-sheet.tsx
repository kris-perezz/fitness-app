"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Camera, ChevronDown, ImageUp, Sparkles, X } from "lucide-react";
import {
  MEALS,
  amountLabel,
  scale,
  show,
  basisLabel,
  canMeasure,
  countLabel,
  countToMeasure,
  lastPortion,
  measureLabel,
  measureToCount,
  qtyFromCount,
  qtyFromMeasure,
  scaledMicros,
  scaledSugar,
  sourceHint,
  type Food,
  type IntakeEntry,
  type Meal,
} from "@/lib/food";
import { addEntry, saveScannedFood } from "@/app/actions";
import type { DescribeResult } from "@/lib/describe";
import { keepPhoto, keptPhoto } from "@/lib/kept";
import { useKeptEdits, useKeptSave } from "@/lib/kept-edits";
import { once } from "@/lib/once";
import { post, reach } from "@/lib/reach";
import { shortDate } from "@/lib/training";
import { KeptNotice } from "@/components/kept-notice";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CheckedInput, refused, useChecked } from "@/components/checked-input";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import {
  AMOUNT,
  DESCRIPTION_LENGTH,
  ENTRY,
  NAME_LENGTH,
  lengthFault,
  numberFault,
  tooMuch,
} from "@/lib/faults";
import { MACROS, rowsFrom, scaleOf, totals, type Row } from "@/lib/portion";
import { changeAndHandOn } from "@/lib/return-focus";
import { liftForKeyboard } from "@/lib/sheet";
import { useSwipe } from "@/lib/swipe";
import { SHEET_FIGURES, SHEET_GROUP, SHEET_PANE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { downscaleToDataUrl } from "@/lib/image";
import { toast } from "sonner";

/**
 * Opens at 60% -- enough for the search field and the first results without
 * burying the day behind it -- and drags or taps to full height from there.
 * Defining snap points also turns on vaul's input repositioning, which is what
 * keeps a focused field above the keyboard.
 */
const SNAP_POINTS = [0.6, 1] as const;

/**
 * The picker's own steps plus the two this sheet adds: confirming a quantity,
 * and typing a one-off that never becomes a catalog row at all.
 */
type Step =
  | PickerStep
  // `scanned` foods may not exist in `foods` yet -- a fresh Open Food Facts
  // result is assembled in memory and has never been written. Since
  // intake_entries.food_id is a foreign key, the catalog row has to land
  // before the entry does (S3).
  | { kind: "qty"; food: Food; scanned: boolean }
  | { kind: "custom" };

export function AddSheet({
  meal: openedFor,
  onOpenChange,
  foods,
  recent,
  logged,
  date,
  dayLabel,
  onAdded,
}: {
  meal: Meal | null;
  onOpenChange: (open: boolean) => void;
  foods: Food[];
  recent: Food[];
  /** Newest first, for the amount a food starts from. */
  logged: IntakeEntry[];
  /** Named in the title when it is not today, so a back-dated add is never a surprise. */
  dayLabel: string | null;
  date: string;
  /** The stored row, so the log can show it without going back to the server. */
  onAdded: (entry: IntakeEntry) => void;
}) {
  const [step, setStep] = useState<Step>({ kind: "search" });
  const [picked, setPicked] = useState<Meal | null>(null);
  const meal = openedFor && (picked ?? openedFor);
  const [wasOpen, setWasOpen] = useState(openedFor !== null);
  const [snap, setSnap] = useState<number | string | null>(SNAP_POINTS[0]);
  // Once a one-off is started it stays mounted until the sheet closes, so
  // stepping back to search does not throw away a description or an estimate.
  const [drafting, setDrafting] = useState(false);
  // Bumped after each add, so the next food starts from a clean search.
  const [round, setRound] = useState(0);

  // Reset on every OPEN, not merely when a different meal opens the sheet.
  // Keying on the meal meant adding a second food to the same meal reopened on
  // the previous food's quantity step -- the sheet had never been told the
  // difference between "still open" and "opened again".
  //
  // Adjusted during render rather than in an effect: an effect would paint the
  // stale step for a frame first, and React re-runs this before committing.
  // Reset on open rather than on close so the exit animation keeps its content.
  if (openedFor !== null && !wasOpen) {
    setWasOpen(true);
    setPicked(null);
    setStep({ kind: "search" });
    setSnap(SNAP_POINTS[0]);
    setDrafting(false);
  } else if (openedFor === null && wasOpen) {
    setWasOpen(false);
  }

  /**
   * Steps that need the whole screen take it, rather than making the user drag
   * first: the camera wants the height, and the two forms would otherwise open
   * with their inputs against the fold.
   */
  // The sheet stays open after an add: a meal is usually more than one food,
  // and reopening it and searching again for each was most of the work.
  function added(entry: IntakeEntry) {
    onAdded(entry);
    toast.success(`Added ${entry.name}`);
  }

  function next() {
    setRound((r) => r + 1);
    setDrafting(false);
    setStep({ kind: "search" });
    setSnap(SNAP_POINTS[0]);
  }

  function go(next: Step) {
    setStep(next);
    if (next.kind === "custom") setDrafting(true);
    if (next.kind !== "search") setSnap(1);
  }

  return (
    <Drawer
      open={openedFor !== null}
      onOpenChange={onOpenChange}
      snapPoints={[...SNAP_POINTS]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      // A drag down must not discard a typed one-off or a read label.
      dismissible={step.kind !== "custom" && step.kind !== "label"}
      onStepBack={step.kind === "search" ? undefined : () => go({ kind: "search" })}
    >
      <DrawerContent snapped onFocusCapture={liftForKeyboard(setSnap)}>
        <DrawerHeader className="flex-row items-center justify-between gap-2 px-5 pb-2 pt-0 @max-[11rem]/sheet:gap-0">
          <DrawerTitle className="min-w-0 text-left text-base">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="-ml-2 h-auto min-h-11 max-w-[calc(100%+--spacing(2))] px-2 text-left text-base font-semibold whitespace-normal @max-[11rem]/sheet:gap-0 @max-[11rem]/sheet:pr-0"
                >
                  Add to {meal}
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup
                  value={meal ?? undefined}
                  onValueChange={(next) => setPicked(next as Meal)}
                >
                  {MEALS.map((m) => (
                    <DropdownMenuRadioItem key={m} value={m}>
                      {m}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {dayLabel && (
              <>
                {" "}
                {/* One block, so that the dot never ends the line above the day. */}
                <span className="inline-block font-normal text-muted-foreground">· {dayLabel}</span>
              </>
            )}
          </DrawerTitle>
          <Button
            size="icon-xl"
            variant="ghost"
            aria-label="Close"
            className="-mr-4 text-muted-foreground"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
          <DrawerDescription className="sr-only">
            Search foods or enter one manually.
          </DrawerDescription>
        </DrawerHeader>

        {meal && (
          <FoodPicker
            key={round}
            foods={foods}
            recent={recent}
            step={step.kind === "qty" || step.kind === "custom" ? { kind: "search" } : step}
            hidden={step.kind === "qty" || step.kind === "custom"}
            onStep={go}
            onPick={(food, scanned) => go({ kind: "qty", food, scanned })}
            onCustom={() => go({ kind: "custom" })}
          />
        )}

        {meal && step.kind === "qty" && (
          <QtyStep
            food={step.food}
            scanned={step.scanned}
            last={lastPortion(step.food, logged)}
            date={date}
            meal={meal}
            onBack={() => go({ kind: "search" })}
            onDone={(entry) => {
              added(entry);
              next();
            }}
          />
        )}

        {meal && drafting && (
          <div className={step.kind === "custom" ? "contents" : "hidden"}>
            <CustomStep
              date={date}
              meal={meal}
              onBack={() => go({ kind: "search" })}
              onAdded={added}
              onDone={next}
            />
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** Something that summons the software keyboard, as opposed to a button or the
 * drawer's own focus trap. */
function isField(el: EventTarget | null): boolean {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

/** "servings" from "serving (1/3 cup)": the noun alone, pluralised. */
function countNoun(food: Food): string {
  return amountLabel(2, countLabel(food, 2).split(" (")[0]).slice(2);
}

/** "Servings · 1/3 cup each", "Cups", "Slices" -- the counting noun as a field label. */
function countFieldLabel(food: Food): string {
  const noun = countNoun(food);
  const size = /\(([^)]+)\)/.exec(countLabel(food, 1))?.[1];
  return `${noun.charAt(0).toUpperCase()}${noun.slice(1)}${size ? ` · ${size} each` : ""}`;
}

function QtyStep({
  food,
  scanned,
  last,
  date,
  meal,
  onBack,
  onDone,
}: {
  food: Food;
  scanned: boolean;
  last: ReturnType<typeof lastPortion>;
  date: string;
  meal: Meal;
  onBack: () => void;
  onDone: (entry: IntakeEntry) => void;
}) {
  // S5 and S40. A food that knows what one of it weighs can be logged either
  // way: "1 cup" is what you pour, "150 ml" is what you actually poured. The
  // gate asks only whether that weight is known -- NOT how the food arrived,
  // which is what used to confine this to scanned per_100g products and left
  // milk countable in whole cups only. Inventing a serving size for a food that
  // has none would make "1 serving" mean nothing, so that case stays counted.
  const switchable = canMeasure(food);
  const [mode, setMode] = useState<"count" | "measure">(
    // Counting is the default wherever there is something to count: "1 bottle"
    // and "1 cup" are how people describe what they had. A per_100g food with
    // no serving size has nothing countable, so it opens on grams.
    last?.mode ?? (switchable || food.basis === "per_unit" ? "count" : "measure"),
  );

  const [qty, setQty] = useState(() => String(last?.qty ?? (mode === "count" ? 1 : 100)));
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  /** Carry the amount across the switch, so toggling never silently changes it. */
  function switchMode(next: "count" | "measure") {
    const current = Number(qty);
    if (Number.isFinite(current) && current > 0) {
      setQty(
        next === "measure"
          ? String(Math.round(countToMeasure(food, current)))
          : String(Math.round(measureToCount(food, current) * 100) / 100),
      );
    }
    setMode(next);
  }

  // Whole and half of the countable thing when counting. When measuring:
  // multiples of one of it where that is known, and round hundreds only when
  // nothing better is available.
  const presets =
    mode === "count"
      ? [0.5, 1, 2, 3]
      : food.grams_per_unit
        ? [
            Math.round(food.grams_per_unit / 2),
            food.grams_per_unit,
            Math.round(food.grams_per_unit * 1.5),
            food.grams_per_unit * 2,
          ]
        : [100, 150, 200, 300];
  const n = Number(qty);

  /**
   * `scale()` takes grams for a per_100g food and a count for a per_unit one.
   * Both input modes land back on that convention here and nowhere else.
   */
  const scaleQty = mode === "count" ? qtyFromCount(food, n) : qtyFromMeasure(food, n);

  /** How the entry reads back in the log. Entries denormalise qty and unit for
   * display only -- the macros are stored separately -- so "1 cup" is an
   * honest label for a portion that was poured as one. */
  const entryUnit = mode === "count" ? countLabel(food, n) : measureLabel(food);
  // Null, never undefined: a half-typed quantity has no preview, and the
  // difference between "not yet known" and "zero" has to survive into the UI.
  const preview = Number.isFinite(n) && n > 0 ? scale(food, scaleQty) : null;
  const fault = numberFault(qty, AMOUNT) ?? (preview && tooMuch(preview));

  const grams = (v: number | undefined) => (v === undefined ? null : `${show(v)} g`);
  const previewRows: { label: string; value: string | null }[] = [
    { label: "Calories", value: preview ? Math.round(preview.kcal).toLocaleString() : null },
    { label: "Protein", value: grams(preview?.protein_g) },
    { label: "Carbs", value: grams(preview?.carb_g) },
    { label: "Fat", value: grams(preview?.fat_g) },
  ];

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
      // Write the catalog row first: the entry's food_id references it, so a
      // never-before-seen scan would otherwise fail the foreign key. Saving is
      // idempotent -- a barcode already in the catalog is somebody's confirmed
      // food and is left exactly as it is (S3).
      if (scanned) {
        const saved = await reach(saveScannedFood(food));
        if (saved.error) {
          toast.error(saved.error);
          return;
        }
      }

      const res = await once(`entry ${date} ${meal} ${food.id}`, (id) => addEntry({
        log_date: date,
        meal,
        food_id: food.id,
        name: food.name,
        // A catalog food is logged by quantity, not described -- there is
        // nothing here for the estimator to have said.
        description: null,
        qty: n,
        unit: entryUnit,
        estimate: false,
        // S38. Scaled by the same factor as the macros beside them and stored
        // on the row, so a correction to the food tomorrow cannot rewrite what
        // this entry contained.
        micros: scaledMicros(food, scaleQty),
        sugar_g: scaledSugar(food, scaleQty),
        ...preview,
      }, id));
      if (res.error || !res.entry) {
        toast.error(res.error ?? "Could not add that.");
        return;
      }
      toast.success(`Added to ${meal}`);
      onDone(res.entry);
    });
  }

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
        {/* The scanned path is the one that lands here with numbers nobody has
            checked, so the hierarchy gets a full sentence rather than a badge
            at the moment it matters -- just before the entry is written. */}
        {/* `cnf` joins `off` here, and for a second reason on top of the first:
            the Open Government Licence requires the acknowledgement to travel
            with the information, and this is the last screen before a CNF
            number becomes an entry. */}
        {(food.source === "off" || food.source === "cnf" || food.derived_from === "cnf") && (
          <p className="mt-1 text-xs text-muted-foreground">{sourceHint(food.source, food.derived_from)}</p>
        )}
        <OffNotice foods={[food]} className="mt-1" />
        <p className="mt-1 text-xs text-muted-foreground">
          {Math.round(food.kcal).toLocaleString()} cal · {show(food.protein_g)} g protein · {show(food.carb_g)} g carbs ·{" "}
          {show(food.fat_g)} g fat per {basisLabel(food)}
          {food.grams_per_unit
            ? ` · 1 ${countLabel(food, 1)} = ${food.grams_per_unit} ${food.weight_unit}`
            : ""}
        </p>

        <Field className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <FieldLabel htmlFor="qty" className="text-xs font-normal text-muted-foreground">
              {mode === "count" ? countFieldLabel(food) : `Amount (${measureLabel(food)})`}
            </FieldLabel>
            {switchable && (
              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                value={mode}
                // A single ToggleGroup deselects when its active item is pressed
                // again, which would leave no mode at all; ignore the empty value.
                onValueChange={(next) => next && switchMode(next as "count" | "measure")}
                className="flex-wrap"
              >
                <ToggleGroupItem value="count" className="h-11 min-w-11 px-3 text-xs @max-[11rem]/sheet:px-2">
                  {countNoun(food)}
                </ToggleGroupItem>
                <ToggleGroupItem value="measure" className="h-11 min-w-11 px-3 text-xs @max-[11rem]/sheet:px-2">
                  {food.weight_unit}
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>
          <CheckedInput
            ref={inputRef}
            id="qty"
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
              variant={Number(qty) === p ? "secondary" : "outline"}
              aria-pressed={Number(qty) === p}
              className="h-11 flex-1 tabular-nums"
              onClick={() => setQty(String(p))}
            >
              {mode === "count" ? (p === 0.5 ? "½" : p) : `${p} ${food.weight_unit}`}
            </Button>
          ))}
        </ButtonGroup>

        {/* Hand-rolled: see ingredient-sheet.tsx -- Chart is the only registry
            option and it would pull recharts in to render four numbers. */}
        <dl className={SHEET_FIGURES}>
          {previewRows.map((row) => (
            <div key={row.label}>
              <dd className="text-xl tabular-nums">{row.value ?? "—"}</dd>
              <dt className="mt-0.5 text-xs text-muted-foreground">{row.label}</dt>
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
          {pending ? "Adding" : "Add"}
        </Button>
      </div>
    </div>
  );
}

const GRAMS = { name: "Weight" };
const gramsFault = (row: Row) => (row.base.grams === null ? null : numberFault(row.grams, GRAMS));

function EstimatedItem({ row, onGrams }: { row: Row; onGrams: (grams: string) => void }) {
  const check = useChecked({ value: row.grams, fault: gramsFault(row), range: GRAMS });
  return (
    <Item size="xs" variant="muted">
      {/* A width in rem, so with large text the weight moves below the name. */}
      <ItemContent className="min-w-0 basis-32">
        <ItemTitle className="line-clamp-none wrap-anywhere">{row.base.item}</ItemTitle>
        <ItemDescription className="tabular-nums">
          {Math.round(row.base.kcal * scaleOf(row))} kcal
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {row.base.grams === null ? (
          /* No mass was guessed, so there is nothing to correct --
             an egg is an egg. Said plainly rather than shown as an
             empty box the user would try to type into. */
          <span className="text-xs text-muted-foreground">as served</span>
        ) : (
          <InputGroup className="h-11 w-24">
            <InputGroupInput
              type="text"
              inputMode="numeric"
              value={row.grams}
              onChange={(e) => {
                check.typed(e.target.value);
                onGrams(e.target.value);
              }}
              onBlur={check.left}
              onKeyDown={(e) => e.key === "Enter" && check.sent()}
              // Selected on focus so the first digit replaces the
              // guess, matching the weight field on progress.
              onFocus={(e) => e.currentTarget.select()}
              aria-label={`Grams of ${row.base.item}`}
              className="tabular-nums"
              {...check.aria}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>g</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        )}
      </ItemActions>
      {check.message && <div className="basis-full">{check.error}</div>}
    </Item>
  );
}

/** One for all days and meals: whichever meal is opened next, the words are found again. */
const DESCRIBED = "edits:describe";

function CustomStep({
  date,
  meal,
  onBack,
  onAdded,
  onDone,
}: {
  date: string;
  meal: Meal;
  onBack: () => void;
  /** Also called when the sheet was closed before the answer came. */
  onAdded: (entry: IntakeEntry) => void;
  onDone: () => void;
}) {
  const [f, setF] = useState({
    name: "",
    kcal: "",
    protein_g: "",
    carb_g: "",
    fat_g: "",
    fiber_g: "",
    sodium_mg: "",
  });
  /**
   * S100. What was typed or photographed, kept apart from `f.name` so the log
   * list can show a dish and not a sentence. This is what gets sent to the
   * estimator and what is saved to `intake_entries.description`; `f.name` is
   * the short title the estimate suggests, and stays editable either way.
   */
  const [description, setDescription] = useState("");
  /**
   * TWO FLAGS, BECAUSE THERE ARE TWO ACTIONS.
   *
   * One shared `pending` meant the footer button read "Adding" for the whole of
   * an estimate, announcing a write that was not happening. A pending flag is
   * about one action, and estimating is not saving.
   */
  const [saving, send] = useKeptSave<IntakeEntry>(DESCRIBED, onDone);
  const [estimating, setEstimating] = useState(false);
  /** Whether a field on this step holds focus, which is what the keyboard is
   * up for. Drives the footer below. */
  const [typing, setTyping] = useState(false);
  /**
   * Which estimate is current. A result whose id is stale is dropped rather
   * than written into the form -- that is what makes Stop actually stop, and it
   * is also what keeps an answer for the old photo from landing on the new one
   * now that the photo buttons stay live during a call.
   */
  const attempt = useRef(0);
  /** Aborts the request in flight, so Stop ends the model call as well. */
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);
  /**
   * S101. The downscaled data URL and a label for the row that says one is
   * attached. Held here rather than sent immediately: the photo is half the
   * question and the description is the other half, so nothing goes anywhere
   * until the user taps estimate.
   */
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Two inputs, not one: `capture` is a hint the browser cannot be asked to
  // drop per click, so a single input either always opens the camera or never
  // does. The same reasoning as LabelStep, and the same reason -- a meal is as
  // often photographed a minute ago as it is right now.
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  /** S102. The itemised plate behind the six numbers. See lib/portion.ts. */
  const [rows, setRows] = useState<Row[]>([]);
  /**
   * What the last estimate assumed, shown apart from the description so the
   * user's own words are never rewritten, and joined onto them only on save.
   */
  const [assumptions, setAssumptions] = useState<string | null>(null);
  /**
   * Macro boxes the user has retyped since the estimate landed. A re-derived
   * total must not overwrite a figure somebody corrected on purpose -- they
   * know the plate and the model does not.
   */
  const [corrected, setCorrected] = useState<string[]>([]);
  const num = (v: string) => (v === "" ? 0 : Number(v));

  /** The day the words were typed for. They can come back on a later one, and would be added to that. */
  const [typedFor, setTypedFor] = useState(date);
  const [photoLost, setPhotoLost] = useState(false);
  /** What came back when the step was opened, for the notice. */
  const [cameBack, setCameBack] = useState({ words: false, photo: false });
  /** Which photo is being read. One that is read too late must not turn up in a form that moved on. */
  const reading = useRef(0);
  useEffect(() => () => void (reading.current += 1), []);

  const hasWords = (from: { f: typeof f; description: string }, items: Row[]) =>
    from.description !== "" || items.length > 0 || Object.values(from.f).some((text) => text !== "");
  const typed = hasWords({ f, description }, rows);

  function changePhoto(next: string | null) {
    reading.current += 1;
    setPhoto(next);
    keepPhoto(DESCRIBED, next);
    setPhotoLost(false);
    setCameBack((prev) => ({ ...prev, photo: false }));
    // Nothing is left of the day that was kept.
    if (!typed) setTypedFor(date);
  }

  const discard = useKeptEdits(DESCRIBED, {
    // Nothing on the server to compare with, so only the shape of what is kept. Raise it when that changes.
    base: "1",
    edits: {
      f,
      description,
      typedFor,
      // Only that there was one: `keepPhoto` has the photo itself, until the page is loaded again.
      photo: photo !== null || photoLost,
      // As text, because lists of another length would count as another shape.
      estimate: JSON.stringify({ rows, assumptions, corrected }),
    },
    dirty: typed || photo !== null || photoLost,
    show: (kept) => {
      const estimated = JSON.parse(kept.estimate) as {
        rows: Row[];
        assumptions: string | null;
        corrected: string[];
      };
      const words = hasWords(kept, estimated.rows);
      const here = kept.photo ? keptPhoto(DESCRIBED) : null;
      reading.current += 1;
      setF(kept.f);
      setDescription(kept.description);
      // With only a lost photo there is nothing that belongs to that day.
      setTypedFor(words || here ? kept.typedFor : date);
      setPhoto(here);
      setPhotoLost(kept.photo && !here);
      setCameBack({ words, photo: here !== null });
      setRows(estimated.rows);
      setAssumptions(estimated.assumptions);
      setCorrected(estimated.corrected);
    },
    inSheet: true,
  });

  function keptNotice() {
    const lost = photoLost ? "The photo you added was not kept." : null;
    if (!cameBack.words && !cameBack.photo) return lost;
    const today = typedFor === date;
    const on = today ? "" : ` on ${shortDate(typedFor)}`;
    const what = cameBack.words ? `What you typed${on}` : today ? "Your photo" : `The photo you added${on}`;
    return [
      `${what} is back${cameBack.words && cameBack.photo ? ", with the photo" : ""}.`,
      !today && "Check the day before you add it.",
      photoLost && "The photo was not kept.",
    ]
      .filter(Boolean)
      .join(" ");
  }
  const notice = keptNotice();

  /** Why the last estimate gave no numbers. Vague is about the words typed, so it marks their field. */
  const [noEstimate, setNoEstimate] = useState<{ message: string; vague: boolean } | null>(null);
  const messageId = useId();

  const stored = [description.trim(), assumptions].filter(Boolean).join(" — ");
  const nameFault = lengthFault(f.name, "Name", NAME_LENGTH);
  const descriptionFault = lengthFault(stored, "Description", DESCRIPTION_LENGTH);
  const ready =
    f.name.trim() !== "" &&
    f.kcal.trim() !== "" &&
    !nameFault &&
    !descriptionFault &&
    MACROS.every((key) => !numberFault(f[key], ENTRY[key])) &&
    !rows.some(gramsFault);

  const fields: [(typeof MACROS)[number], string][] = [
    ["kcal", "Calories"],
    ["protein_g", "Protein (g)"],
    ["carb_g", "Carbs (g)"],
    ["fat_g", "Fat (g)"],
    ["fiber_g", "Fibre (g)"],
    ["sodium_mg", "Sodium (mg)"],
  ];

  /**
   * S100. Estimating OVERWRITES, and asking again is one tap.
   *
   * The first design let an estimate land only on a blank form, so a second
   * opinion cost clearing six boxes by hand -- and missing one of them left the
   * button dead with nothing on screen saying which. The guard protected typed
   * numbers from a machine that was asked to replace them, which is not a
   * danger: pressing estimate IS the request to replace them.
   */

  /** One decimal, matching what every other macro field in the app shows. */
  const round1 = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;

  /**
   * A new photo is a new question, so any answer to the old one is void. Also
   * what Stop does: the request is aborted, and the spinner stops the moment
   * it is asked to.
   */
  function discardInFlight() {
    attempt.current += 1;
    inFlight.current?.abort();
    inFlight.current = null;
    setEstimating(false);
  }

  async function attach(file: File) {
    setPhotoError(null);
    setNoEstimate(null);
    discardInFlight();
    const id = (reading.current += 1);
    try {
      const next = await downscaleToDataUrl(file);
      if (reading.current === id) changePhoto(next);
    } catch {
      if (reading.current !== id) return;
      // Reached most often by an upload rather than a capture: Android pickers
      // hand back HEICs and PDFs the canvas cannot decode.
      setPhotoError("That file could not be opened as a photo.");
    }
  }

  /**
   * The six boxes as strings, from a set of rows. Whole numbers for calories and
   * sodium and one decimal for the rest, matching what the form shows already.
   */
  function boxesFrom(next: Row[], except: string[]) {
    const sums = totals(next);
    return Object.fromEntries(
      MACROS.filter((field) => !except.includes(field)).map((field) => [
        field,
        String(field === "kcal" || field === "sodium_mg" ? Math.round(sums[field]) : round1(sums[field])),
      ]),
    ) as Partial<Record<(typeof MACROS)[number], string>>;
  }

  /** A corrected mass re-derives the totals, with no second API call. */
  function reweigh(index: number, grams: string) {
    const next = rows.map((row, n) => (n === index ? { ...row, grams } : row));
    setRows(next);
    setF((prev) => ({ ...prev, ...boxesFrom(next, corrected) }));
  }

  function estimate() {
    const id = (attempt.current += 1);
    setEstimating(true);
    setNoEstimate(null);
    // The name stands in when nothing has been described yet: somebody who
    // types "korean army stew" into the title and asks for an estimate has
    // said enough, and the estimate writes the sentence back into description.
    const described = description.trim() === "" ? f.name : description;
    const controller = new AbortController();
    inFlight.current = controller;
    void (async () => {
      const res = await post<DescribeResult>(
        "/api/estimate",
        { description: described, image: photo },
        controller.signal,
      );

      // Stopped, or the photo changed while this was in the air. Nothing is
      // reset here -- whatever superseded this call already did that.
      if (res === null || attempt.current !== id) return;
      inFlight.current = null;
      setEstimating(false);
      if (res.status !== "ok") {
        setNoEstimate({ message: res.message, vague: res.status === "vague" });
        return;
      }

      const e = res.estimate;
      const next = rowsFrom(e.components);
      // A fresh estimate is a fresh set of numbers, so nothing is being
      // protected from it any more.
      setCorrected([]);
      setRows(next);
      setAssumptions(e.assumptions || null);
      setF((prev) => ({
        ...prev,
        // Estimating overwrites the title exactly as it overwrites the
        // macros (S100). Falls back to the typed description only if the
        // model returned nothing nameable, so the field is never left blank
        // after a successful estimate.
        name: e.title || described.trim(),
        // Re-summed locally rather than read off `e`, even though nothing has
        // been corrected yet and the two agree to the digit. One path means a
        // first estimate and a re-weighed one cannot round differently.
        ...boxesFrom(next, []),
      }));
    })();
  }

  function save() {
    send(async () => {
      const res = await once(`entry ${date} ${meal} described ${f.name}`, (id) => addEntry({
        log_date: date,
        meal,
        food_id: null,
        name: f.name,
        description: stored || null,
        qty: 1,
        unit: "serving",
        estimate: true,
        kcal: num(f.kcal),
        protein_g: num(f.protein_g),
        fat_g: num(f.fat_g),
        carb_g: num(f.carb_g),
        fiber_g: num(f.fiber_g),
        sodium_mg: num(f.sodium_mg),
        // A typed one-off carries no micronutrients, and empty is the honest
        // answer rather than a set of zeroes -- nobody typed them (S36's rule,
        // applied to the path where the data never existed).
        micros: {},
        sugar_g: null,
      }, id));
      if (res.error || !res.entry) {
        toast.error(res.error ?? "Could not add that.");
        return null;
      }
      toast.success(`Added to ${meal}`);
      onAdded(res.entry);
      return res.entry;
    });
  }

  // The Back button as a gesture. A sheet step is a stacked screen like any
  // other, and the drawer's own drag is vertical, so the axis is free.
  const back = useSwipe({ onRight: onBack });

  return (
    <div
      className="flex min-h-0 flex-1 flex-col touch-pan-y"
      {...back}
      onFocusCapture={(e) => {
        if (isField(e.target)) setTyping(true);
      }}
      // Field to field keeps the footer away rather than flashing it between
      // the two.
      onBlurCapture={(e) => {
        if (!isField(e.relatedTarget)) setTyping(false);
      }}
    >
      <div className={cn(SHEET_PANE, "px-5 pb-4")}>
        <StepBack onClick={onBack} />

        <h3 className="text-base font-semibold leading-tight">Describe a food</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Type it, photograph it, or both. An AI estimates the numbers and can be wrong, so check them.
        </p>
        {discard && notice && !saving && (
          <KeptNotice
            onDiscard={() => {
              discardInFlight();
              discard();
            }}
          >
            {notice}
          </KeptNotice>
        )}

        {/* S100. The name is the short title the log list will show; the
            description below is the fuller sentence the estimate reads --
            "korean army stew, 3 bowls x ~1.5 cups contents". Estimating fills
            the name in from the description and never the other way round. */}
        <Field className="mt-4">
          <FieldLabel htmlFor="entry_name" className="text-xs font-normal text-muted-foreground">
            Name
          </FieldLabel>
          <CheckedInput
            id="entry_name"
            placeholder="Chicken adobo"
            fault={nameFault}
            required="Enter a name"
            value={f.name}
            onChange={(e) => {
              setNoEstimate(null);
              setF({ ...f, name: e.target.value });
            }}
            className="h-11 text-base"
          />
        </Field>

        <Field className="mt-3">
          <FieldLabel
            htmlFor="entry_description"
            className="text-xs font-normal text-muted-foreground"
          >
            Description
          </FieldLabel>
          <CheckedInput
            id="entry_description"
            placeholder="What you ate, and roughly how much"
            {...refused(`${messageId}-estimate`, noEstimate?.vague ? noEstimate.message : null)}
            fault={descriptionFault}
            value={description}
            onChange={(e) => {
              setNoEstimate(null);
              setDescription(e.target.value);
            }}
            className="h-11 text-base"
          />
        </Field>

        {/* Cleared on change so picking the same file twice fires it twice. */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void attach(file);
          }}
        />
        <input
          ref={uploadRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void attach(file);
          }}
        />

        {/* S101. The photo says what is on the plate and how much; the line
            above says what it cannot show -- the oil, the milk, the sauce, a
            weight off a scale. Neither is the whole question, which is why both
            go in the same request and why this sits directly under the text. */}
        <ButtonGroup className={cn(SHEET_GROUP, "mt-2")}>
          <Button
            variant="outline"
            className="h-11 flex-1 gap-1 px-2"
            onClick={() => cameraRef.current?.click()}
            disabled={saving}
          >
            <Camera className="size-4" /> {photo ? "Retake" : "Photo"}
          </Button>
          <Button
            variant="outline"
            className="h-11 flex-1 gap-1 px-2"
            onClick={() => uploadRef.current?.click()}
            disabled={saving}
          >
            <ImageUp className="size-4" /> Upload
          </Button>
          {photo && (
            <Button
              variant="outline"
              className="h-11 flex-1 gap-1 px-2"
              onClick={(e) =>
                changeAndHandOn(e.currentTarget, () => {
                  discardInFlight();
                  changePhoto(null);
                })
              }
              disabled={saving}
            >
              <X className="size-4" /> Remove
            </Button>
          )}
        </ButtonGroup>

        {photoError && <p className="mt-2 text-xs text-destructive">{photoError}</p>}

        {photo && (
          /* A data URL has no remote host for next/image to optimise and no
             intrinsic width to reason about, and lib/image.ts has already cut
             it to 1600px on the long edge before it ever reaches here. */
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={photo}
            alt="The meal being estimated"
            className="mt-2 h-40 w-full rounded-md object-cover"
          />
        )}

        {/* Dead only when there is nothing to estimate FROM -- no description
            and no photo. Whatever is already in the boxes is not a reason to
            refuse: a second answer to the same plate is the common request, and
            it costs one tap.

            WHILE A CALL IS IN FLIGHT THIS BECOMES STOP, rather than a disabled
            spinner. A disabled control cannot be focused, so disabling the one
            the user just pressed drops keyboard and screen-reader focus to the
            top of the sheet; and a request that can run to a 30s timeout is
            well past the 10s mark where people stop waiting and want a way out.
            Turning the trigger into its own escape hatch solves both without
            adding a control that is dead most of the time. */}
        <Button
          variant="outline"
          className="mt-2 h-auto min-h-11 w-full whitespace-normal"
          onClick={estimating ? discardInFlight : estimate}
          disabled={
            !estimating && description.trim() === "" && f.name.trim() === "" && photo === null
          }
        >
          {estimating ? <Spinner /> : <Sparkles className="size-4" />}
          {estimating ? "Stop" : rows.length > 0 ? "Estimate again" : "Estimate"}
        </Button>
        <FieldError id={`${messageId}-estimate`} className="mt-2">
          {noEstimate?.message}
        </FieldError>

        {/* Announced rather than only drawn, so the state of a call that can
            last ten seconds is not carried by a spinner alone. */}
        <span role="status" aria-live="polite" className="sr-only">
          {estimating ? "Estimating" : ""}
        </span>

        {assumptions && (
          <p className="mt-3 text-xs text-muted-foreground">Assumed: {assumptions}</p>
        )}

        {/* S102. The masses the estimate ran on, where the person who saw the
            plate can overrule them. This is the whole point of itemising: a
            measured plate came back 35-45% high because ONE assumed weight was
            too big, and a single prose sentence left no way to say so short of
            rejecting all six numbers.

            Shown for as long as there is an estimate behind the numbers. It
            goes when the next one replaces it, and there is no state where the
            list belongs to numbers that are no longer on screen. */}
        {rows.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground">
              What it weighed. Fix one and the numbers follow.
            </p>
            <ItemGroup className="mt-1 gap-1">
              {rows.map((row, index) => (
                <EstimatedItem
                  key={`${row.base.item}-${index}`}
                  row={row}
                  onGrams={(grams) => reweigh(index, grams)}
                />
              ))}
            </ItemGroup>
          </div>
        )}

        <FieldGroup className="mt-4 grid grid-cols-2 gap-3 @max-[11rem]/sheet:grid-cols-1">
          {fields.map(([key, label]) => (
            <Field key={key}>
              <FieldLabel htmlFor={key} className="text-xs font-normal text-muted-foreground">
                {label}
              </FieldLabel>
              <CheckedInput
                id={key}
                fault={numberFault(f[key], ENTRY[key])}
                range={ENTRY[key]}
                required={key === "kcal" ? "Enter the calories" : undefined}
                type="text"
                inputMode="decimal"
                value={f[key]}
                onChange={(e) => {
                  setCorrected((prev) => (prev.includes(key) ? prev : [...prev, key]));
                  setF({ ...f, [key]: e.target.value });
                }}
                className="h-11 text-base tabular-nums"
                placeholder="0"
              />
            </Field>
          ))}
        </FieldGroup>
      </div>

      {/* Gone while a field is focused. Vaul pins the drawer's bottom edge to
          the top of the keyboard, so this bar takes the bottom band of an
          already-short sheet and buries the estimate trigger under it. Add is
          not what anyone reaches for mid-sentence, and it comes back the moment
          the keyboard does. */}
      {!typing && (
        <div className="shrink-0 border-t border-border px-5 pt-3 pb-safe">
          <Button
            className="h-11 w-full text-base"
            onClick={save}
            disabled={saving || !ready}
          >
            {saving ? "Adding" : "Add"}
          </Button>
        </div>
      )}
    </div>
  );
}
