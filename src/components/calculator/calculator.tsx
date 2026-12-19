"use client";

import { useState, useSyncExternalStore } from "react";

import { WorkloadForm } from "@/components/calculator/workload-form";
import { analyse, type Report, type WorkloadLine } from "@/lib/engine";
import { exampleLine } from "@/lib/workload/schema";
import { loadLines } from "@/lib/workload/storage";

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

  function run(lines: WorkloadLine[]) {
    // Read the date here, not while rendering: the page is prerendered.
    const today = new Date().toISOString().slice(0, 10);
    setReport(analyse(lines, { asOf: today }));
  }

  return (
    <div className="flex flex-col gap-8">
      <WorkloadForm
        initialLines={initialLines}
        onEdit={() => setReport(null)}
        onSubmit={run}
      />
      <p role="status" className="text-center text-lg font-medium">
        {report?.message}
      </p>
    </div>
  );
}
