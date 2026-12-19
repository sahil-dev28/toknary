import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

const CONTROL =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base outline-none transition-colors focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/30 aria-invalid:border-destructive aria-invalid:ring-destructive/20 sm:text-sm";

interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly help: string;
  readonly error?: string;
  readonly className?: string;
}

/** Ids of the texts a screen reader should read after the label. */
function describedBy({ id, error }: Pick<FieldProps, "id" | "error">) {
  return error ? `${id}-error ${id}-help` : `${id}-help`;
}

function Field({
  id,
  label,
  help,
  error,
  className,
  children,
}: FieldProps & { readonly children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <p id={`${id}-help`} className="text-xs leading-5 text-pretty text-muted-foreground">
        {help}
      </p>
    </div>
  );
}

export function NumberField({
  suffix,
  value,
  onValueChange,
  ...field
}: FieldProps & {
  readonly suffix?: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
}) {
  return (
    <Field {...field}>
      <div className="relative">
        <input
          id={field.id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={field.error ? true : undefined}
          aria-describedby={describedBy(field)}
          className={cn(CONTROL, "tabular-nums", suffix && "pr-9")}
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
          >
            {suffix}
          </span>
        )}
      </div>
    </Field>
  );
}

export function SelectField({
  children,
  onValueChange,
  value,
  ...field
}: FieldProps & {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly children: ComponentProps<"select">["children"];
}) {
  return (
    <Field {...field}>
      <div className="relative">
        <select
          id={field.id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-describedby={describedBy(field)}
          className={cn(CONTROL, "appearance-none pr-9")}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
    </Field>
  );
}
