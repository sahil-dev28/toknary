"use client";

import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";

import { WorkloadCard, fieldId } from "@/components/calculator/workload-card";
import { Button } from "@/components/ui/button";
import type { WorkloadLine } from "@/lib/engine";
import {
  createLine,
  editLine,
  parseWorkload,
  type FormField,
  type FormLine,
  type LineErrors,
} from "@/lib/workload/schema";
import { saveLines } from "@/lib/workload/storage";

export function WorkloadForm({
  id,
  initialLines,
  onEdit,
  onSubmit,
}: {
  /** Lets a button outside the form submit it. */
  readonly id: string;
  readonly initialLines: readonly FormLine[];
  readonly onEdit: () => void;
  readonly onSubmit: (lines: WorkloadLine[]) => void;
}) {
  const [lines, setLines] = useState(initialLines);
  const [errors, setErrors] = useState<Record<string, LineErrors>>({});
  const addButton = useRef<HTMLButtonElement>(null);

  const errorCount = Object.values(errors).reduce(
    (count, lineErrors) => count + Object.keys(lineErrors).length,
    0,
  );

  function update(next: readonly FormLine[]) {
    setLines(next);
    saveLines(next);
    onEdit();
  }

  function changeField(id: string, field: FormField, value: string) {
    update(
      lines.map((line) =>
        line.id === id ? editLine(line, field, value) : line,
      ),
    );
    if (errors[id]?.[field]) {
      const rest = { ...errors[id] };
      delete rest[field];
      setErrors({ ...errors, [id]: rest });
    }
  }

  // flushSync: the new card or message must be on the page before focus moves.
  function addLine() {
    const line = createLine(lines);
    flushSync(() => update([...lines, line]));
    document.getElementById(fieldId(line.id, "model"))?.focus();
  }

  function removeLine(id: string) {
    const restErrors = { ...errors };
    delete restErrors[id];
    flushSync(() => {
      update(lines.filter((line) => line.id !== id));
      setErrors(restErrors);
    });
    addButton.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = parseWorkload(lines);
    if (result.ok) {
      setErrors({});
      onSubmit(result.lines);
      return;
    }
    flushSync(() => setErrors(result.errors));
    const [lineId, lineErrors] = Object.entries(result.errors)[0];
    const [field] = Object.keys(lineErrors) as FormField[];
    document.getElementById(fieldId(lineId, field))?.focus();
  }

  return (
    <form
      id={id}
      noValidate
      onSubmit={submit}
      aria-label="Your LLM workloads"
      className="flex flex-col gap-5"
    >
      {lines.map((line, index) => (
        <WorkloadCard
          key={line.id}
          line={line}
          position={index + 1}
          errors={errors[line.id]}
          onChange={(field, value) => changeField(line.id, field, value)}
          onRemove={lines.length > 1 ? () => removeLine(line.id) : undefined}
        />
      ))}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          ref={addButton}
          type="button"
          variant="outline"
          onClick={addLine}
          className="h-11 px-4"
        >
          <Plus aria-hidden="true" />
          Add another workload
        </Button>
        <Button type="submit" className="h-11 px-6 sm:ml-auto">
          Show my savings
        </Button>
      </div>
      {errorCount > 0 && (
        <p className="text-sm font-medium text-destructive sm:text-right">
          {errorCount === 1
            ? "1 field needs fixing."
            : `${errorCount} fields need fixing.`}
        </p>
      )}
    </form>
  );
}
