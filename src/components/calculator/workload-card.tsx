import { Trash2 } from "lucide-react";

import { NumberField, SelectField } from "@/components/calculator/field";
import { Button } from "@/components/ui/button";
import { PROVIDER_NAMES } from "@/lib/engine/levers/downgrade";
import { MODELS, PROVIDERS } from "@/lib/pricing/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";
import { REQUIREMENT_LABELS, TASK_LABELS } from "@/lib/workload/labels";
import {
  isExampleLine,
  type FormField,
  type FormLine,
  type LineErrors,
} from "@/lib/workload/schema";

/** Also used to move focus to a field from outside the card. */
export function fieldId(lineId: string, field: FormField): string {
  return `${lineId}-${field}`;
}

export function WorkloadCard({
  line,
  position,
  errors = {},
  onChange,
  onRemove,
}: {
  readonly line: FormLine;
  /** 1 for the first card. */
  readonly position: number;
  readonly errors?: LineErrors;
  readonly onChange: (field: FormField, value: string) => void;
  /** Left out when this is the only line. */
  readonly onRemove?: () => void;
}) {
  const titleId = `${line.id}-title`;
  const bind = (field: FormField) => ({
    id: fieldId(line.id, field),
    value: line[field],
    error: errors[field],
    guessed: line.guessed?.includes(field),
    onValueChange: (value: string) => onChange(field, value),
  });

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="rounded-2xl border bg-card p-5 shadow-xs sm:p-6"
    >
      <div className="mb-5 flex min-h-9 items-center justify-between gap-3">
        <h2 id={titleId} className="font-semibold">
          {isExampleLine(line)
            ? "Example workload: replace with yours"
            : `Workload ${position}`}
        </h2>
        {onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={onRemove}
            aria-label={`Remove workload ${position}`}
          >
            <Trash2 aria-hidden="true" />
            Remove
          </Button>
        )}
      </div>

      {line.note && (
        <p className="mb-5 rounded-lg bg-muted px-4 py-3 text-sm text-pretty break-words">
          <span className="font-medium">How we read this:</span> {line.note}
        </p>
      )}

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 md:grid-cols-6">
        <SelectField
          {...bind("model")}
          label="Model you use today"
          help="Grouped by provider."
          className="sm:col-span-2"
        >
          {PROVIDERS.map((provider) => (
            <optgroup key={provider} label={PROVIDER_NAMES[provider]}>
              {MODELS.filter((model) => model.provider === provider).map(
                (model) => (
                  <option key={model.id} value={model.id}>
                    {model.displayName}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </SelectField>
        <SelectField
          {...bind("task")}
          label="Task"
          help="What the model mostly does here."
          className="md:col-span-2"
        >
          {TASK_TYPES.map((task) => (
            <option key={task} value={task}>
              {TASK_LABELS[task]}
            </option>
          ))}
        </SelectField>
        <SelectField
          {...bind("requirement")}
          label="Quality you need"
          help={REQUIREMENT_LABELS[line.requirement].help}
          className="md:col-span-2"
        >
          {QUALITY_REQUIREMENTS.map((requirement) => (
            <option key={requirement} value={requirement}>
              {REQUIREMENT_LABELS[requirement].label}
            </option>
          ))}
        </SelectField>

        <NumberField
          {...bind("requestsPerMonth")}
          label="Requests per month"
          help="API calls for this workload, all users together."
          className="sm:col-span-2"
        />
        <NumberField
          {...bind("avgInputTokens")}
          label="Input tokens per request"
          help="Average of everything you send. 1,000 tokens is about 750 words."
          className="md:col-span-2"
        />
        <NumberField
          {...bind("avgOutputTokens")}
          label="Output tokens per request"
          help="Average of what the model writes back."
          className="md:col-span-2"
        />

        <NumberField
          {...bind("repeatedPrefixPercent")}
          label="Repeated part of the prompt"
          suffix="%"
          help="The start of the prompt that is the same every time, like instructions. Not sure? Use 0."
          className="md:col-span-3"
        />
        <NumberField
          {...bind("deferrablePercent")}
          label="Requests that can wait 24 hours"
          suffix="%"
          help="Work nobody is waiting on, like nightly jobs. Not sure? Use 0."
          className="md:col-span-3"
        />
      </div>
    </div>
  );
}
