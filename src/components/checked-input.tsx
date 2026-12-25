"use client";

import { useId, useState, type ComponentProps } from "react";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Ties a field to its message, so a screen reader reads the two together. */
export function refused(id: string, message: string | null | undefined) {
  return message ? { "aria-invalid": true, "aria-describedby": id } : {};
}

type Check = {
  value: string;
  /** What is wrong with what was typed, if anything. */
  fault?: string | null;
  /** What to say when the field may not be blank. */
  required?: string;
};

/**
 * A fault shows while typing, because the button goes off at that moment too. Blank only shows once
 * the field was changed and left, or sent with Enter, so emptying it to type again never flashes one.
 */
export function useChecked({ value, fault, required }: Check) {
  const id = useId();
  const [state, setState] = useState<"untouched" | "changed" | "asked">("untouched");
  const blank = value.trim() === "";
  const message = fault || (required && state === "asked" && blank ? required : null);

  return {
    message,
    aria: refused(id, message),
    error: <FieldError id={id}>{message}</FieldError>,
    typed(next: string) {
      if (state === "untouched" || !blank || next.trim() !== "") setState("changed");
    },
    left() {
      if (state === "changed" && blank) setState("asked");
    },
    sent() {
      if (blank) setState("asked");
    },
    /** For a sheet that stays mounted and opens on something else. Safe to call while rendering. */
    reset() {
      setState("untouched");
    },
  };
}

/** The registry's Input with its message under it. Goes inside a Field. */
export function CheckedInput({
  value,
  fault,
  required,
  onChange,
  onBlur,
  onKeyDown,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "required"> & Check) {
  const check = useChecked({ value, fault, required });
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
    </>
  );
}
