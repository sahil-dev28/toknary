"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { IntakeBox } from "@/components/calculator/intake-box";
import { ReportSharingProvider } from "@/components/calculator/report-sharing";
import { Results } from "@/components/calculator/results";
import { WorkloadForm } from "@/components/calculator/workload-form";
import { analyse, type Report, type WorkloadLine } from "@/lib/engine";
import { addWorkloads } from "@/lib/intake/lines";
import {
  announcedChanges,
  pricingDate,
  type PriceChange,
} from "@/lib/pricing/pricing-date";
import { exampleLine, type FormLine } from "@/lib/workload/schema";
import { loadLines, saveLines } from "@/lib/workload/storage";

const FORM_ID = "workload-form";

const subscribeToNothing = () => () => {};

/** False in the server's HTML and while hydrating, true right after. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

export function Calculator({
  aiEnabled,
}: {
  /** False when the server has no API key: the form then works on its own. */
  readonly aiEnabled: boolean;
}) {
  const hydrated = useHydrated();
  // The server can't see saved state, so it renders the example. The key
  // remounts the calculator once the browser can read what was saved.
  return (
    <CalculatorBody
      key={String(hydrated)}
      canReadSaved={hydrated}
      aiEnabled={aiEnabled}
    />
  );
}

function CalculatorBody({
  canReadSaved,
  aiEnabled,
}: {
  readonly canReadSaved: boolean;
  readonly aiEnabled: boolean;
}) {
  const [lines, setLines] = useState<readonly FormLine[]>(
    () => (canReadSaved ? loadLines() : null) ?? [exampleLine()],
  );
  // The AI answers later, when `lines` from that render may be out of date.
  const latestLines = useRef(lines);
  const [report, setReport] = useState<Report | null>(null);
  /** What the report on screen was made from, and a key for each new run. */
  const [shown, setShown] = useState<{ lines: WorkloadLine[]; key: number } | null>(null);
  const [priceChanges, setPriceChanges] = useState<PriceChange[]>([]);
  const [outOfDate, setOutOfDate] = useState(false);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  function changeLines(next: readonly FormLine[]) {
    latestLines.current = next;
    setLines(next);
    saveLines(next);
    setOutOfDate(true);
  }

  function run(lines: WorkloadLine[]) {
    // Read the date here, not while rendering: the page is prerendered.
    const today = new Date().toISOString().slice(0, 10);
    // flushSync: the results must be on the page before focus moves there.
    flushSync(() => {
      setReport(analyse(lines, { asOf: pricingDate(today) }));
      setShown((previous) => ({ lines, key: (previous?.key ?? 0) + 1 }));
      setPriceChanges(announcedChanges(today));
      setOutOfDate(false);
    });
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start" });
  }

  return (
    // Until the browser has read saved workloads, the example only holds the
    // space: showing it would flash it before the visitor's own workloads.
    <div
      className={canReadSaved ? "flex flex-col gap-8" : "invisible flex flex-col gap-8"}
      inert={!canReadSaved}
    >
      {aiEnabled && (
        <IntakeBox
          onWorkloads={(workloads) =>
            changeLines(addWorkloads(latestLines.current, workloads))
          }
        />
      )}
      <WorkloadForm
        id={FORM_ID}
        lines={lines}
        onChange={changeLines}
        onSubmit={run}
      />
      {report && shown && (
        // A new key per run: a new report gets its own link.
        <ReportSharingProvider key={shown.key} lines={shown.lines}>
          <Results
            report={report}
            priceChanges={priceChanges}
            outOfDate={outOfDate}
            formId={FORM_ID}
            headingRef={resultsHeading}
          />
        </ReportSharingProvider>
      )}
    </div>
  );
}
