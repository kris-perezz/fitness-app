"use client";

import { Fragment, useState, useTransition } from "react";
import { deleteMyAccount, exportMyData, saveGoals, signOut } from "@/app/actions";
import { ConfirmAction } from "@/components/confirm-action";
import { DiscardChanges } from "@/components/kept-notice";
import { ScreenLink } from "@/components/screen-link";
import { forgetAllKept } from "@/lib/kept";
import { useKeptEdits } from "@/lib/kept-edits";
import { reach } from "@/lib/reach";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { CheckedInput, useChecked } from "@/components/checked-input";
import { GOAL, GOAL_WEIGHT_LB, numberFault } from "@/lib/faults";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Download, Info, LogOut, Trash2 } from "lucide-react";
import {
  MACRO_KEYS,
  balance,
  balanceAround,
  caloriesOf,
  isBalanced,
  type MacroGoals,
  type MacroKey,
} from "@/lib/goals";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { calorieTarget, CONFIDENT_AFTER_DAYS, rateLb, type Expenditure } from "@/lib/expenditure";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ThemeToggle } from "@/components/theme-toggle";
import { fromDisplay, toDisplay, type DisplayUnit } from "@/lib/weight";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { COLUMN, PAGE_SPLIT_STACKED, SURFACE, SURFACE_PAD } from "@/lib/ui";

type Goals =
  | ({
      user_id: string;
      calorie_goal: number;
      goal_weight_lb: number | null;
      goal_rate_pct: number | null;
      display_weight_unit?: DisplayUnit | null;
      strict_mode?: boolean | null;
      expenditure_enabled?: boolean | null;
    } & MacroGoals)
  | null;

type FieldName = "calorie_goal" | MacroKey;

/** A stored pound goal as the string the field starts with, or "" for no goal. */
function showGoal(lb: number | null | undefined, unit: DisplayUnit): string {
  if (lb == null) return "";
  return String(Math.round(toDisplay(lb, unit) * 10) / 10);
}

/**
 * The explanation for a field, behind a tap rather than under it.
 *
 * A goals screen accumulates prose: every field here had a paragraph beneath it
 * explaining a rule, and four paragraphs of grey text is what a settings screen
 * looks like when nobody has decided what matters. The rules still matter --
 * they are just answers to a question, and an answer only has to be there when
 * the question is asked.
 *
 * POPOVER, NOT TOOLTIP, and the registry has both. A Radix tooltip opens on
 * hover and focus; this app is a phone app, where there is no hover and the
 * only way in is a tap. Popover is the same disclosure with a trigger that
 * exists on touch, and it takes the keyboard and the screen reader with it.
 */
function FieldHint({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xl"
          // Small mark, full-size target: the icon reads as 14px and the button
          // still answers to a thumb. `-my-2` pulls the extra height back out of
          // the row's layout; the hit box keeps it.
          className="-my-2 text-muted-foreground"
          aria-label={label}
        >
          <Info className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={label}>
        <PopoverDescription className="text-xs">{children}</PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}

const FOOT_LINK = "inline-flex min-h-11 min-w-11 items-center justify-center underline-offset-4 hover:underline";

/** An account action, free to take a second line when larger text needs it. */
const ACTION_ROW = "h-auto min-h-12 py-2 text-left text-base font-normal whitespace-normal";

const MACRO_LABELS: Record<MacroKey, string> = {
  protein_goal_g: "Protein (g)",
  carb_goal_g: "Carbs (g)",
  fat_goal_g: "Fat (g)",
};

export function GoalsForm({
  goals,
  email,
  expenditure,
}: {
  goals: Goals;
  email: string | null;
  expenditure: { enabled: boolean; estimate: Expenditure | null };
}) {
  /**
   * S69. The unit every weight on screen is shown in. Storage is always pounds,
   * so this converts at the edges -- here, and on the progress tab.
   *
   * It lives on THIS screen because it is a preference, and it sits with the
   * weight goals because those are the fields it changes under you.
   */
  const [unit, setUnit] = useState<DisplayUnit>(
    goals?.display_weight_unit === "kg" ? "kg" : "lb",
  );

  /**
   * S75. OFF for every account and turned on only here (tone decision 3). The
   * app never suggests it, prompts for it or upsells it -- a calm default is
   * only a default if nothing nags you out of it.
   */
  const [strict, setStrict] = useState(goals?.strict_mode === true);
  const [burn, setBurn] = useState(goals?.expenditure_enabled === true);
  // The sign of the rate, chosen rather than typed: the iPhone decimal keypad
  // has no minus key. Empty is no goal on file.
  const storedRate = goals?.goal_rate_pct == null ? null : Number(goals.goal_rate_pct);
  const [direction, setDirection] = useState<"" | "lose" | "maintain" | "gain">(
    storedRate === null ? "" : storedRate < 0 ? "lose" : storedRate > 0 ? "gain" : "maintain",
  );
  /** Percent of body weight a week, without the sign the toggle carries. */
  const [pct, setPct] = useState(storedRate ? Math.abs(storedRate) : 0.5);
  const signedPct = direction === "" ? null : direction === "maintain" ? 0 : (direction === "lose" ? -1 : 1) * pct;
  // Goals saved before the split was reconciled -- or edited straight in the
  // database -- arrive out of balance, so correct them on the way in rather
  // than waiting for the user to touch a field.
  const [form, setForm] = useState(() => {
    const startUnit: DisplayUnit = goals?.display_weight_unit === "kg" ? "kg" : "lb";
    const stored = {
      calorie_goal: goals?.calorie_goal ?? 2000,
      protein_goal_g: goals?.protein_goal_g ?? 150,
      carb_goal_g: goals?.carb_goal_g ?? 200,
      fat_goal_g: goals?.fat_goal_g ?? 65,
    };
    const macros = isBalanced(stored.calorie_goal, stored)
      ? stored
      : balance(stored.calorie_goal, stored);

    return {
      calorie_goal: String(Math.round(stored.calorie_goal)),
      protein_goal_g: String(macros.protein_goal_g),
      carb_goal_g: String(macros.carb_goal_g),
      fat_goal_g: String(macros.fat_goal_g),
      // Empty string is the absent goal, and it round-trips as null. `?? ""`
      // rather than `|| ""` so a goal rate of 0 -- maintain, a real answer --
      // survives instead of reading as no goal at all (S60).
      // Held in the DISPLAY unit while being edited, and converted back to
      // pounds on save. The alternative -- holding pounds and converting on
      // every render -- makes the field fight the user's keystrokes.
      goal_weight_lb: showGoal(goals?.goal_weight_lb, startUnit),
    };
  });
  const [savedForm, setSavedForm] = useState(form);
  const [pending, startTransition] = useTransition();
  const [accountPending, startAccount] = useTransition();

  function exportData() {
    startAccount(async () => {
      const res = await reach(exportMyData());
      if (res.error || !res.data) {
        toast.error(res.error ?? "Export failed");
        return;
      }
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jacked-af-export-${new Date().toLocaleDateString("en-CA")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function endSession() {
    // Before the answer: whoever hands the phone on may not wait for it.
    forgetAllKept();
    startAccount(async () => {
      const res = await reach<{ error: string } | void>(signOut());
      if (res?.error) toast.error(res.error);
    });
  }

  function deleteAccount() {
    startAccount(async () => {
      const res = await reach(deleteMyAccount()).catch((redirected: unknown) => {
        forgetAllKept();
        throw redirected;
      });
      if (res?.error) toast.error(res.error);
    });
  }

  const numbers = (from = form) => ({
    calorie_goal: Number(from.calorie_goal) || 0,
    protein_goal_g: Number(from.protein_goal_g) || 0,
    carb_goal_g: Number(from.carb_goal_g) || 0,
    fat_goal_g: Number(from.fat_goal_g) || 0,
  });

  /**
   * S60. Blank means no goal; anything else is parsed. Separate from `numbers`
   * because the weight goals take no part in the calorie reconciliation -- they
   * are a target for the body, not a share of the day's energy, and running
   * them through `balance` would be a category error.
   */
  const weightGoals = () => {
    // An untouched field keeps the stored pounds exactly. Converting its rounded
    // display back would turn -1.0 lb/week into -1.1 after a kg round trip.
    const weightLb = (() => {
      const storedLb = goals?.goal_weight_lb ?? null;
      if (form.goal_weight_lb === showGoal(storedLb, unit)) return storedLb == null ? null : Number(storedLb);
      const n = parseGoal(form.goal_weight_lb);
      return n === null ? null : fromDisplay(n, unit);
    })();
    const burnOn = strict && burn;
    return {
      goal_weight_lb: weightLb,
      goal_rate_pct: signedPct,
      display_weight_unit: unit,
      strict_mode: strict,
      // Omitted when unchanged: the column only exists once its migration has run.
      ...(burnOn === (goals?.expenditure_enabled === true) ? {} : { expenditure_enabled: burnOn }),
    };
  };

  // Save is offered only when something would change.
  const snapshot = (values = numbers()) => {
    const g = weightGoals();
    return JSON.stringify([values, g.goal_weight_lb, g.goal_rate_pct, g.display_weight_unit, g.strict_mode, strict && burn]);
  };
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = snapshot() !== savedSnapshot;

  const discard = useKeptEdits("edits:goals", {
    // With the user's id, so that edits left behind by a login that ran out never reach another account.
    base: JSON.stringify([
      goals?.user_id,
      goals?.calorie_goal,
      MACRO_KEYS.map((key) => goals?.[key]),
      goals?.goal_weight_lb,
      goals?.goal_rate_pct,
      goals?.display_weight_unit,
      goals?.strict_mode,
      goals?.expenditure_enabled,
    ]),
    edits: { form, savedForm, unit, strict, burn, direction, pct },
    dirty,
    show: (edits) => {
      setForm(edits.form);
      setSavedForm(edits.savedForm);
      setUnit(edits.unit);
      setStrict(edits.strict);
      setBurn(edits.burn);
      setDirection(edits.direction);
      setPct(edits.pct);
    },
  });

  /**
   * Switching the unit REWRITES THE FIELDS rather than relabelling them.
   * Leaving "180" in the box and changing the suffix to kg would silently
   * restate the goal as 397 lb the next time it was saved.
   */
  function switchUnit(next: DisplayUnit) {
    if (next === unit) return;
    const convert = <T extends { goal_weight_lb: string }>(values: T): T => {
      const n = parseGoal(values.goal_weight_lb);
      if (n === null) return values;
      return { ...values, goal_weight_lb: String(Math.round(toDisplay(fromDisplay(n, unit), next) * 10) / 10) };
    };
    setForm(convert(form));
    setSavedForm(convert(savedForm));
    setUnit(next);
  }

  const current = numbers();

  // Rounded inwards, so the limits named in kg are themselves accepted.
  const weightRange = {
    name: "Goal weight",
    min: Math.ceil(toDisplay(GOAL_WEIGHT_LB.min, unit)),
    max: Math.floor(toDisplay(GOAL_WEIGHT_LB.max, unit)),
    unit: ` ${unit}`,
  };
  const rangeOf = (key: keyof typeof form) => (key === "goal_weight_lb" ? weightRange : GOAL[key]);
  const faultIn = (key: keyof typeof form) => numberFault(form[key], rangeOf(key));
  const fields = Object.keys(form) as (keyof typeof form)[];
  // Only the goal weight may be left out.
  const unusable = (key: keyof typeof form) =>
    faultIn(key) !== null || (key !== "goal_weight_lb" && form[key].trim() === "");
  const checkOf = (key: MacroKey, required: string) => ({
    value: form[key],
    fault: faultIn(key),
    range: rangeOf(key),
    required,
  });
  const macroChecks = {
    protein_goal_g: useChecked(checkOf("protein_goal_g", "Enter the protein")),
    carb_goal_g: useChecked(checkOf("carb_goal_g", "Enter the carbs")),
    fat_goal_g: useChecked(checkOf("fat_goal_g", "Enter the fat")),
  };

  /** Turned off, the goals are hidden, and one that cannot be saved would leave Save off with no reason in sight. */
  function switchStrict(on: boolean) {
    setStrict(on);
    if (!on) {
      setForm((now) => {
        const wrong = fields.filter(unusable);
        return { ...now, ...Object.fromEntries(wrong.map((key) => [key, savedForm[key]])) };
      });
    }
  }

  const weightLb = expenditure.estimate?.weightLb ?? null;
  const burnBlock = (() => {
    const kcal = expenditure.estimate?.kcal ?? null;
    if (kcal === null) {
      return (
        <p className="text-xs text-muted-foreground">
          Log food and weigh in for two weeks to see this.
        </p>
      );
    }
    const target =
      signedPct === null || weightLb === null
        ? null
        : Math.round(calorieTarget(kcal, rateLb(signedPct, weightLb)) / 10) * 10;
    return (
      <div className="space-y-1 text-sm">
        <p>You burn about {kcal.toLocaleString()} cal a day</p>
        {!expenditure.estimate?.confident && (
          <p className="text-xs text-muted-foreground">
            Still learning · {expenditure.estimate?.updates} of {CONFIDENT_AFTER_DAYS} days
          </p>
        )}
        {target !== null && (
          <>
            <p className="text-xs text-muted-foreground">
              Suggested target {target.toLocaleString()} cal
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full whitespace-normal"
              onClick={() => {
                // A blank or wrong goal has no share to keep, so the saved split decides.
                const fixed = balance(target, numbers(MACRO_KEYS.some(unusable) ? savedForm : form));
                setForm({
                  ...form,
                  calorie_goal: String(target),
                  protein_goal_g: String(fixed.protein_goal_g),
                  carb_goal_g: String(fixed.carb_goal_g),
                  fat_goal_g: String(fixed.fat_goal_g),
                });
              }}
            >
              Use {target.toLocaleString()} cal
            </Button>
          </>
        )}
      </div>
    );
  })();

  const rateBlock = (
    <div className="space-y-3 pt-2">
      <ToggleGroup
        type="single"
        variant="outline"
        className="w-full flex-wrap"
        value={direction}
        onValueChange={(next) => setDirection(next as typeof direction)}
        aria-label="Weight goal direction"
      >
        <ToggleGroupItem value="lose" className="h-11 min-w-fit flex-1 px-1">Lose</ToggleGroupItem>
        <ToggleGroupItem value="maintain" className="h-11 min-w-fit flex-1 px-1">Maintain</ToggleGroupItem>
        <ToggleGroupItem value="gain" className="h-11 min-w-fit flex-1 px-1">Gain</ToggleGroupItem>
      </ToggleGroup>
      {(direction === "lose" || direction === "gain") && (
        <Field>
          <div className="flex items-baseline justify-between">
            {/* A slider is not a form element, so a label's `for` cannot reach it. */}
            <FieldTitle className="text-xs font-normal text-muted-foreground">Rate</FieldTitle>
            <span className="text-sm tabular-nums">
              {pct.toFixed(2)}% a week
              {weightLb !== null && (
                <span className="text-muted-foreground">
                  {" · "}
                  {(Math.round(toDisplay(rateLb(pct, weightLb), unit) * 10) / 10).toFixed(1)} {unit}
                </span>
              )}
            </span>
          </div>
          <Slider
            min={0.25}
            max={1}
            step={0.05}
            value={[pct]}
            onValueChange={([next]) => setPct(next)}
            aria-label="Rate, percent of body weight a week"
          />
          {direction === "gain" && pct > 0.5 && (
            <FieldDescription>Faster gain is mostly fat unless you&apos;re new to lifting.</FieldDescription>
          )}
        </Field>
      )}
      {direction !== "" && (
        <FieldDescription>Changes show on the scale in 3-4 weeks.</FieldDescription>
      )}
    </div>
  );

  /**
   * Calories are the anchor, so every edit ends with the macros sitting on the
   * calorie goal: changing calories rescales the whole split, changing one
   * macro keeps that number and moves the other two. Runs on blur rather than
   * on each keystroke so the fields never rewrite themselves mid-type.
   */
  function reconcile(edited: FieldName) {
    const values = numbers();
    // A blank or wrong goal would count as 0 and drag the others along with it.
    if (unusable("calorie_goal") || MACRO_KEYS.some(unusable)) return values;
    const fixed =
      edited === "calorie_goal"
        ? balance(values.calorie_goal, values)
        : balanceAround(values.calorie_goal, values, edited);

    setForm((prev) => ({
      ...prev,
      calorie_goal: String(Math.max(0, Math.round(values.calorie_goal))),
      protein_goal_g: String(fixed.protein_goal_g),
      carb_goal_g: String(fixed.carb_goal_g),
      fat_goal_g: String(fixed.fat_goal_g),
    }));
    return { calorie_goal: Math.max(0, Math.round(values.calorie_goal)), ...fixed };
  }

  function save() {
    // Blur usually reconciles first; a commit on an unbalanced form should not
    // slip a mismatched split into the database.
    const values = isBalanced(current.calorie_goal, current) ? current : reconcile("calorie_goal");

    startTransition(async () => {
      const res = await reach(saveGoals({ ...values, ...weightGoals() }));
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setSavedSnapshot(snapshot(values));
      setSavedForm({
        calorie_goal: String(values.calorie_goal),
        protein_goal_g: String(values.protein_goal_g),
        carb_goal_g: String(values.carb_goal_g),
        fat_goal_g: String(values.fat_goal_g),
        goal_weight_lb: form.goal_weight_lb,
      });
      toast.success("Goals saved");
    });
  }

  return (
    <main className={PAGE_SPLIT_STACKED}>
      <header className="pt-1">
        <h1 className="text-base font-semibold tracking-[-0.01em]">Profile</h1>
        {email && <p className="text-xs wrap-anywhere text-muted-foreground">{email}</p>}
      </header>
      <Card className={cn(SURFACE, SURFACE_PAD, "space-y-5")}>
        {/* S75/S79. FIRST ON THE SCREEN, because it now decides what the rest
            of the screen is for: with it off there are no macro targets to set,
            so a form full of them would be asking for numbers nothing reads.

            A Field with a real description under it, not a bare switch in a row
            of switches -- the registry's own field-switch pattern. The
            disclaimer is shown HERE, where the decision is made, rather than in
            a help page nobody opens. */}
        <FieldGroup className="gap-2">
          {/* Label and hint WRAPPED, like every other hinted row on this
              screen. `orientation="horizontal"` puts `flex-auto` on a direct
              child label, which stretches it and strands the hint against the
              switch -- the one row where the mark sat on the right. */}
          <Field orientation="horizontal" className="justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-2">
              <FieldLabel htmlFor="strict_mode">Strict mode</FieldLabel>
              <FieldHint label="What strict mode does">
                Shows your macro targets on the log and trends tabs, and paints them red when you
                go past. With it off the app logs the same food and shows the same totals, without
                scoring them against anything. If a red number would sour an ordinary day, leave
                this off.
              </FieldHint>
            </div>
            <Switch id="strict_mode" checked={strict} onCheckedChange={switchStrict} />
          </Field>
          <FieldDescription>Shows targets and marks days over or short.</FieldDescription>
          {strict && (
            <>
              <Field orientation="horizontal" className="justify-between pt-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <FieldLabel htmlFor="expenditure_enabled">Adaptive expenditure</FieldLabel>
                  <Badge variant="secondary">Experimental</Badge>
                </div>
                <Switch id="expenditure_enabled" checked={burn} onCheckedChange={setBurn} />
              </Field>
              <FieldDescription>Estimates your daily burn from your log and weight.</FieldDescription>
              {burn && rateBlock}
            </>
          )}
        </FieldGroup>

        {/* S79. EVERY TARGET ON THIS SCREEN IS A STRICT-MODE IDEA, so in calm
            none of them are here to set. A form of numbers that nothing on any
            other tab will show you reads as a target you are held to somewhere
            off screen, which is the thing we were removing.

            Hidden, not cleared. The values stay in state and stay reconciled,
            so turning strict back on finds the split exactly as it was rather
            than a form full of defaults. */}
        {strict && (
          <>
            <Field>
              <FieldLabel
                htmlFor="calorie_goal"
                className="text-xs font-normal text-muted-foreground"
              >
                Daily calories
              </FieldLabel>
              <CheckedInput
                id="calorie_goal"
                fault={faultIn("calorie_goal")}
                range={rangeOf("calorie_goal")}
                required="Enter the daily calories"
                type="text"
                inputMode="decimal"
                value={form.calorie_goal}
                onChange={(e) => setForm({ ...form, calorie_goal: e.target.value })}
                onBlur={() => reconcile("calorie_goal")}
                className="h-12 max-w-32 text-base tabular-nums"
              />
              {expenditure.enabled && burn && burnBlock}
            </Field>

            {/* The three fields had no group label at all -- the paragraph
                underneath was doing that job as well as explaining the rule.
                With the prose behind the hint, the group needs a name of its
                own, and the running total rides on it: it describes the macros
                as a whole, which is why it sits here and not on any one field.

                The total is not a FieldError. A split that disagrees with the calorie
                goal is a transient state mid-type that `reconcile` fixes on
                blur, not something the user has to correct. */}
            <FieldGroup className="gap-2">
              <div className="mb-1 flex flex-wrap items-center gap-x-1 gap-y-2">
                <FieldLabel className="text-xs font-normal text-muted-foreground">
                  Macros
                </FieldLabel>
                <FieldHint label="How the macro split works">
                  These add up to the calorie goal above. Change any field and the rest follow, so
                  the split always spends exactly the calories you set.
                </FieldHint>
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                  {caloriesOf(current).toLocaleString()} cal
                </span>
              </div>
              {/* The group is measured in rem, so large text puts the fields below each other. */}
              <div className="grid gap-2 @min-[15rem]/field-group:grid-cols-3">
                {MACRO_KEYS.map((key) => (
                  <Field key={key}>
                    <FieldLabel htmlFor={key} className="text-xs font-normal text-muted-foreground">
                      {MACRO_LABELS[key]}
                    </FieldLabel>
                    <Input
                      id={key}
                      type="text"
                      inputMode="decimal"
                      value={form[key]}
                      onChange={(e) => {
                        macroChecks[key].typed(e.target.value);
                        setForm({ ...form, [key]: e.target.value });
                      }}
                      onBlur={() => {
                        macroChecks[key].left();
                        reconcile(key);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") macroChecks[key].sent();
                      }}
                      className="h-12 px-2 text-base tabular-nums"
                      {...macroChecks[key].aria}
                    />
                  </Field>
                ))}
              </div>
              {/* Below them all, because a sentence does not fit under a field in a row of three. */}
              {MACRO_KEYS.map((key) => (
                <Fragment key={key}>{macroChecks[key].error}</Fragment>
              ))}
            </FieldGroup>
          </>
        )}

        {/* S60. On the goals tab with the rest of the prescription, and read on
            the progress tab: one screen holds what you decided, the other holds
            what happened. No goal is a legitimate state -- with none on
            file the progress tab simply states the rate and nothing sits beside
            it. Nothing else degrades. */}
        <FieldGroup className="gap-2">
          {/* S79. The goal weight goes with the rest of the targets; the unit
              toggle below it does NOT. It is not a goal -- it changes how
              every weight in the app reads, including the weigh-in sheet and
              the progress chart, and both of those work identically in calm. */}
          {strict && (
            <Field>
              <FieldLabel
                htmlFor="goal_weight_lb"
                className="text-xs font-normal text-muted-foreground"
              >
                Goal weight ({unit})
              </FieldLabel>
              <CheckedInput
                id="goal_weight_lb"
                fault={faultIn("goal_weight_lb")}
                range={rangeOf("goal_weight_lb")}
                type="text"
                inputMode="decimal"
                value={form.goal_weight_lb}
                onChange={(e) => setForm({ ...form, goal_weight_lb: e.target.value })}
                placeholder="None"
                className="h-12 max-w-32 text-base tabular-nums"
              />
            </Field>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-2">
            <div className="flex items-center gap-1">
              <FieldLabel className="text-xs font-normal text-muted-foreground">
                Show weight in
              </FieldLabel>
              {/* The storage rule belongs to the TOGGLE, not to the goal
                  fields above it -- it answers "did switching this change my
                  numbers", and it is the one hint that has to survive into
                  calm, where the goal fields are gone and this row is not. */}
              <FieldHint label="How the weight unit works">
                Weight is always stored in pounds; the unit only changes what you read.
              </FieldHint>
            </div>
            {/* Registry ToggleGroup, the same control the chart window and the
                by-amount switch use -- two states with no default that is right
                for everybody is a toggle, not a dropdown. */}
            <ToggleGroup
              type="single"
              size="sm"
              className="gap-0 bg-muted/60 p-0.5"
              value={unit}
              onValueChange={(next) => next && switchUnit(next as DisplayUnit)}
              aria-label="Weight unit"
            >
              <ToggleGroupItem
                value="lb"
                className="h-11 min-w-11 border-0 px-3 text-xs"
              >
                lb
              </ToggleGroupItem>
              <ToggleGroupItem
                value="kg"
                className="h-11 min-w-11 border-0 px-3 text-xs"
              >
                kg
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </FieldGroup>

        {/* Discard comes first, so that once it has gone, Save and not the card below lies under a second press. */}
        <div className="flex flex-wrap gap-2">
          {discard && <DiscardChanges onDiscard={discard} disabled={pending} className="flex-auto" />}
          <Button
            className="h-11 flex-auto text-base"
            onClick={save}
            disabled={pending || !dirty || fields.some(unusable)}
          >
            {pending ? "Saving" : "Save"}
          </Button>
        </div>
      </Card>

      <div className={COLUMN}>
        <Card className={cn(SURFACE, "@container")}>
          <ThemeToggle />
        </Card>

        {/* Its own card, because ending the session is not a preference. Not red:
            signing out loses nothing, and red is kept for deleting and errors. */}
        <Card className={SURFACE}>
          <Button
            type="button"
            variant="ghost"
            size="row"
            className={ACTION_ROW}
            onClick={endSession}
            disabled={accountPending}
          >
            <LogOut className="size-4" /> Sign out
          </Button>
        </Card>

        <Card className={SURFACE}>
          <Button
            type="button"
            variant="ghost"
            size="row"
            className={ACTION_ROW}
            onClick={exportData}
            disabled={accountPending}
          >
            <Download className="size-4" /> Export my data
          </Button>
        </Card>

        {/* Its own card, so a finger that aims at the export cannot land on it. */}
        <Card className={SURFACE}>
          <ConfirmAction
            trigger={
              <Button
                type="button"
                variant="ghost"
                tone="destructive"
                size="row"
                className={ACTION_ROW}
                disabled={accountPending}
              >
                <Trash2 className="size-4" /> Delete my account
              </Button>
            }
            title="Delete your account?"
            description="This erases your account and all your data. It cannot be undone."
            confirmLabel="Delete account"
            onConfirm={deleteAccount}
          />
        </Card>

        <p className="flex justify-center gap-4 text-xs text-muted-foreground">
          <ScreenLink href="/privacy" className={FOOT_LINK}>Privacy</ScreenLink>
          <ScreenLink href="/terms" className={FOOT_LINK}>Terms</ScreenLink>
        </p>
      </div>
    </main>
  );
}

/**
 * A goal field's string to the number it means. Blank is null -- no goal on
 * file -- and "0" is zero, which for a rate means maintain. `Number("")` is 0,
 * so the empty check has to come first or every cleared field would silently
 * become a commitment to hold weight (S60).
 */
function parseGoal(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
