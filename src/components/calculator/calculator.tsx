"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

import { Results } from "@/components/calculator/results";
import { WorkloadForm } from "@/components/calculator/workload-form";
import { analyse, type Report, type WorkloadLine } from "@/lib/engine";
import {
  announcedChanges,
  pricingDate,
  type PriceChange,
} from "@/lib/pricing/pricing-date";
import { exampleLine } from "@/lib/workload/schema";
import { loadLines } from "@/lib/workload/storage";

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

export function Calculator() {
  const hydrated = useHydrated();
  // The server can't see saved state, so it renders the example. The key
  // remounts the calculator once the browser can read what was saved.
  return <CalculatorBody key={String(hydrated)} canReadSaved={hydrated} />;
}

function CalculatorBody({ canReadSaved }: { readonly canReadSaved: boolean }) {
  const [initialLines] = useState(
    () => (canReadSaved ? loadLines() : null) ?? [exampleLine()],
  );
  const [report, setReport] = useState<Report | null>(null);
  const [priceChanges, setPriceChanges] = useState<PriceChange[]>([]);
  const [outOfDate, setOutOfDate] = useState(false);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  function run(lines: WorkloadLine[]) {
    // Read the date here, not while rendering: the page is prerendered.
    const today = new Date().toISOString().slice(0, 10);
    // flushSync: the results must be on the page before focus moves there.
    flushSync(() => {
      setReport(analyse(lines, { asOf: pricingDate(today) }));
      setPriceChanges(announcedChanges(today));
      setOutOfDate(false);
    });
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="flex flex-col gap-8">
      <WorkloadForm
        id={FORM_ID}
        initialLines={initialLines}
        onEdit={() => setOutOfDate(true)}
        onSubmit={run}
      />
      {report && (
        <Results
          report={report}
          priceChanges={priceChanges}
          outOfDate={outOfDate}
          formId={FORM_ID}
          headingRef={resultsHeading}
        />
      )}
    </div>
  );
}
