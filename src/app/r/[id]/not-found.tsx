import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function ReportNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start gap-4 px-4 py-12 sm:px-6 sm:py-16">
      <Link href="/" className="font-semibold text-brand">
        Toknary
      </Link>
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        We can&apos;t find that report
      </h1>
      <p className="max-w-2xl text-muted-foreground">
        Check that the link is complete. You can always make a new report in
        about a minute.
      </p>
      <Link href="/" className={buttonVariants({ size: "lg" })}>
        Check my LLM bill
      </Link>
    </main>
  );
}
