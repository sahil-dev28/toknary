import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ReportSharingProvider } from "@/components/calculator/report-sharing";
import { Results } from "@/components/calculator/results";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/pricing/pricing-date";
import { loadReport } from "@/lib/reports/load";
import { reportTitle, viewReport } from "@/lib/reports/view";

/**
 * Report ids only exist at runtime. With Cache Components the route needs one
 * sample to check at build time; it is never a real id, so it shows "not found".
 */
export async function generateStaticParams() {
  return [{ id: "sample" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/r/[id]">): Promise<Metadata> {
  const saved = await loadReport((await params).id);
  if (!saved) return { title: "Report not found · Toknary" };
  const { report } = viewReport(saved);
  const title = reportTitle(report);
  return {
    title: `${title} · Toknary`,
    description: report.headline,
    // Shared links only: reports stay out of search results.
    robots: { index: false, follow: false },
    openGraph: { title, description: report.headline, type: "article" },
    twitter: { card: "summary_large_image", title, description: report.headline },
  };
}

export default async function ReportPage({ params }: PageProps<"/r/[id]">) {
  const saved = await loadReport((await params).id);
  if (!saved) notFound();
  const { report, priceChanges } = viewReport(saved);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <Link href="/" className="w-fit font-semibold text-brand">
          Toknary
        </Link>
        <h1 className="max-w-2xl font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          LLM API cost report
        </h1>
        <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
          Made on {formatDate(saved.madeOn)} with official prices from six
          providers. It shows workloads and costs only, never who made it.
        </p>
      </header>
      <ReportSharingProvider savedId={(await params).id}>
        <Results report={report} priceChanges={priceChanges} />
      </ReportSharingProvider>
      <aside
        aria-labelledby="own-bill-title"
        className="flex flex-col items-start gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-8"
      >
        <h2 id="own-bill-title" className="text-xl font-semibold tracking-tight">
          What about your own bill?
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Describe what you run in a sentence or fill in a short form. It takes
          about a minute and needs no sign-up.
        </p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Check my LLM bill
        </Link>
      </aside>
    </main>
  );
}
