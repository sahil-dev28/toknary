import { Calculator } from "@/components/calculator/calculator";
import { aiIsSetUp } from "@/lib/intake/setup";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <p className="font-semibold text-brand">Toknary</p>
        <h1 className="max-w-2xl font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          See how much you could save on your LLM API bill
        </h1>
        <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
          Describe what you run today. We compare it with official prices from
          six providers and show you what to change, and when not to.
        </p>
      </header>
      <Calculator aiEnabled={aiIsSetUp(process.env)} />
    </main>
  );
}
