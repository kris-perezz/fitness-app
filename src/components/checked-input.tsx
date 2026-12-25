"use client";

import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { afterPress } from "@/lib/after-press";
import { canBecomeRight, type Range } from "@/lib/faults";

/** Ties a field to its message, so a screen reader reads the two together. */
export function refused(id: string, message: string | null | undefined) {
  return message ? { "aria-invalid": true, "aria-describedby": id } : {};
}

type Check = {
  value: string;
  /** What is wrong with what was typed, if anything. */
  fault?: string | null;
  /** The limits of a number, which tell an unfinished one from a wrong one. */
  range?: Range;
  /** What to say when the field may not be blank. */
  required?: string;
};

/** Longer than the gap between two keys, short enough to explain a button that is off. */
const PAUSE_MS = 700;

function afterPause(run: () => void) {
  let cancel = () => {};
  const pause = setTimeout(() => (cancel = afterPress(run)), PAUSE_MS);
  return () => {
    clearTimeout(pause);
    cancel();
  };
}

/**
 * A fault shows while typing, because the button goes off at that moment too, but a number that more
 * digits can repair gets a pause first. Blank only shows once the field was changed and left, or sent
 * with Enter, so emptying it to type again never flashes one.
 */
export function useChecked({ value, fault, range, required }: Check) {
  const id = useId();
  const [state, setState] = useState<"untouched" | "changed" | "asked">("untouched");
  const [named, setNamed] = useState(false);
  const blank = value.trim() === "";
  const unfinished = Boolean(fault && range && canBecomeRight(value, range));
  const message = fault ? (unfinished && !named ? null : fault) : required && state === "asked" && blank ? required : null;

  // Once named, a fault stays until it is repaired, so the page does not move with every key.
  if (named !== Boolean(fault && (named || !unfinished))) setNamed(!named);

  useEffect(() => {
    if (!unfinished || named) return;
    return afterPause(() => setNamed(true));
  }, [value, unfinished, named]);

  return {
    message,
    aria: refused(id, message),
    error: <FieldError id={id}>{message}</FieldError>,
    typed(next: string) {
      if (state === "untouched" || !blank || next.trim() !== "") setState("changed");
    },
    left() {
      afterPress(() => {
        if (blank) setState((now) => (now === "changed" ? "asked" : now));
        if (fault) setNamed(true);
      });
    },
    sent() {
      if (blank) setState("asked");
      if (fault) setNamed(true);
    },
    /** For a sheet that stays mounted and opens on something else. Safe to call while rendering. */
    reset() {
      setState("untouched");
      setNamed(false);
    },
  };
}

// Advice about half a number would be wrong, so it waits for a pause; the setter is for values not typed.
export function useRested(value: string) {
  const [rested, setRested] = useState(value);
  useEffect(() => afterPause(() => setRested(value)), [value]);
  return [rested, setRested] as const;
}

/** The registry's Input with its message under it. Goes inside a Field. */
export function CheckedInput({
  value,
  fault,
  range,
  required,
  hint,
  onChange,
  onBlur,
  onKeyDown,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "required"> &
  Check & {
    /** Stands under the field until a message takes its place. */
    hint?: ReactNode;
  }) {
  const check = useChecked({ value, fault, range, required });
  return (
    <>
      <Input
        {...props}
        {...check.aria}
        value={value}
        onChange={(e) => {
          check.typed(e.target.value);
          onChange?.(e);
        }}
        onBlur={(e) => {
          check.left();
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") check.sent();
          onKeyDown?.(e);
        }}
      />
      {check.error}
      {!check.message && hint}
    </>
  );
}
