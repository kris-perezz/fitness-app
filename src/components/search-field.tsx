"use client";

import { useId, type ComponentProps } from "react";
import { Search } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

/** The registry's Field and InputGroup, put together once so that no search relies on its placeholder for a name. */
export function SearchField({
  label,
  ...props
}: Omit<ComponentProps<typeof InputGroupInput>, "id" | "className"> & { label: string }) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </FieldLabel>
      <InputGroup className="h-11">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput id={id} autoComplete="off" enterKeyHint="search" className="text-base" {...props} />
      </InputGroup>
    </Field>
  );
}
