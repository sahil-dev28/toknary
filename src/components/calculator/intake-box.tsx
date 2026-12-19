"use client";

import { Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { MAX_TEXT_LENGTH } from "@/lib/intake/contract";
import { FAILURE_MESSAGES } from "@/lib/intake/messages";
import type { IntakeWorkload } from "@/lib/intake/output";
import { requestIntake } from "@/lib/intake/request";
import { cn } from "@/lib/utils";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

interface Message {
  readonly kind: "success" | "problem";
  readonly text: string;
}

function successText(count: number): string {
  const added = count === 1 ? "1 workload" : `${count} workloads`;
  return `We filled in ${added} below. Check the values marked "Guessed", then press "Show my savings".`;
}

export function IntakeBox({
  onWorkloads,
}: {
  readonly onWorkloads: (workloads: readonly IntakeWorkload[]) => void;
}) {
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const length = text.trim().length;
  const tooLong = length > MAX_TEXT_LENGTH;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading) return;
    if (length === 0 || tooLong) {
      const reason = tooLong ? "too-long" : "bad-request";
      setMessage({ kind: "problem", text: FAILURE_MESSAGES[reason] });
      document.getElementById("intake-text")?.focus();
      return;
    }

    setReading(true);
    setMessage(null);
    const result = await requestIntake(text.trim());
    setReading(false);
    if (result.ok) {
      onWorkloads(result.workloads);
      setMessage({ kind: "success", text: successText(result.workloads.length) });
    } else {
      setMessage({ kind: "problem", text: FAILURE_MESSAGES[result.reason] });
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="intake-title"
      className="rounded-2xl border bg-card p-5 shadow-xs sm:p-6"
    >
      <h2 id="intake-title" className="font-semibold">
        <label htmlFor="intake-text">Describe it in your own words</label>
      </h2>
      <p id="intake-help" className="mt-1 text-sm text-pretty text-muted-foreground">
        AI turns your text into the form below. You check every value before
        anything is calculated.
      </p>
      <textarea
        id="intake-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={4}
        placeholder={EXAMPLE}
        aria-describedby="intake-help intake-privacy"
        aria-invalid={tooLong || undefined}
        className="mt-4 block w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-base leading-6 transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/30 aria-invalid:border-destructive sm:text-sm sm:leading-6"
      />
      <div className="mt-1.5 flex flex-col gap-x-6 gap-y-1 text-xs leading-5 sm:flex-row sm:justify-between">
        <p id="intake-privacy" className="text-pretty text-muted-foreground">
          Your text is sent to Google&apos;s Gemini API (free tier). Google may
          use it to improve its products, and people may review it, so leave out
          names, secrets and confidential details.
        </p>
        <p
          className={cn(
            "shrink-0 tabular-nums",
            tooLong ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {length.toLocaleString("en-US")} /{" "}
          {MAX_TEXT_LENGTH.toLocaleString("en-US")}
          <span className="sr-only"> characters</span>
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* aria-disabled, not disabled: the button must keep keyboard focus. */}
        <Button
          type="submit"
          aria-disabled={reading}
          className="h-11 shrink-0 px-5 aria-disabled:opacity-60"
        >
          <Sparkles aria-hidden="true" />
          {reading ? "Reading your text…" : "Fill in the form"}
        </Button>
        {/* Always on the page, so screen readers announce what appears in it. */}
        <p
          role="status"
          className={cn(
            "text-sm text-pretty",
            message?.kind === "success" ? "text-brand" : "text-amber-900",
          )}
        >
          {message?.text}
        </p>
      </div>
    </form>
  );
}
