import type { IntakeWorkload } from "@/lib/intake/output";
import { createLine, isExampleLine, type FormLine } from "@/lib/workload/schema";

/** Adds what the AI found. Only the untouched example is replaced. */
export function addWorkloads(
  existing: readonly FormLine[],
  workloads: readonly IntakeWorkload[],
): FormLine[] {
  const lines = existing.filter((line) => !isExampleLine(line));
  for (const { values, guessed, note } of workloads) {
    const { id } = createLine(lines);
    lines.push({
      id,
      ...values,
      ...(guessed.length > 0 && { guessed, note: note || undefined }),
    });
  }
  return lines;
}
