"use client";

import { Check, Copy, Link2 } from "lucide-react";
import {
  createContext,
  use,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { CONTROL } from "@/components/calculator/field";
import { Button } from "@/components/ui/button";
import { SPEND_BANDS, type LeadKind, type SpendBand } from "@/lib/leads/fields";
import type { WorkloadLine } from "@/lib/engine";
import {
  requestLead,
  requestReport,
  type Failure,
  type SavedReportLink,
} from "@/lib/sharing/requests";
import { cn } from "@/lib/utils";

type SaveResult = SavedReportLink | Failure;

/** Saves the report on first use and hands everyone the same link after. */
const ReportLinkContext = createContext<(() => Promise<SaveResult>) | null>(null);

export function ReportSharingProvider({
  lines,
  savedId,
  children,
}: {
  /** The workloads behind the report on screen, before it is saved. */
  readonly lines?: readonly WorkloadLine[];
  /** Set when the report is already saved, as on a shared page. */
  readonly savedId?: string;
  readonly children: ReactNode;
}) {
  const saving = useRef<Promise<SaveResult> | null>(
    savedId ? Promise.resolve({ ok: true, id: savedId, path: `/r/${savedId}` }) : null,
  );
  const getLink = () => {
    saving.current ??= lines
      ? requestReport(lines)
      : Promise.resolve({ ok: false, message: "Nothing to save." });
    const result = saving.current;
    // A failure may be temporary: try again next time.
    void result.then((done) => {
      if (!done.ok && saving.current === result) saving.current = null;
    });
    return result;
  };
  return <ReportLinkContext value={getLink}>{children}</ReportLinkContext>;
}

const absolute = (path: string) => new URL(path, window.location.origin).href;

function Status({
  children,
  tone,
  id,
}: {
  readonly children: ReactNode;
  readonly tone?: "error";
  readonly id?: string;
}) {
  return (
    <p
      id={id}
      className={cn(
        "text-sm leading-6 text-pretty",
        tone === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}

function LinkLine({
  path,
  describedBy,
}: {
  readonly path: string;
  /** The message about it, read out when focus lands on the link. */
  readonly describedBy?: string;
}) {
  const [copied, setCopied] = useState(false);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const link = absolute(path);
  // It replaces the button that was just pressed: keep focus here, not lost.
  useEffect(() => input.current?.focus(), []);
  return (
    <div className="flex w-full flex-col gap-2 sm:flex-row">
      <label htmlFor={id} className="sr-only">
        Link to this report
      </label>
      <input
        ref={input}
        id={id}
        aria-describedby={describedBy}
        readOnly
        value={link}
        onFocus={(event) => event.currentTarget.select()}
        className={cn(CONTROL, "font-mono")}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11 shrink-0 px-4"
        onClick={() =>
          navigator.clipboard?.writeText(link).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

/** "Share this report" and "Email me this report", under the results. */
export function SaveAndShare() {
  const getLink = use(ReportLinkContext);
  const [share, setShare] = useState<SaveResult | "busy" | null>(null);
  if (!getLink) return null;

  return (
    <section
      aria-labelledby="save-share-title"
      className="grid gap-8 rounded-2xl border bg-card p-5 shadow-xs sm:p-8 lg:grid-cols-2"
    >
      <div className="flex flex-col items-start gap-3">
        <h2 id="save-share-title" className="text-xl font-semibold tracking-tight">
          Share this report
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Anyone with the link sees the workloads and savings. Your email and
          company are never on it.
        </p>
        {share !== null && share !== "busy" && share.ok ? (
          <LinkLine path={share.path} />
        ) : (
          <Button
            type="button"
            size="lg"
            className="h-11 px-5"
            aria-disabled={share === "busy"}
            onClick={async () => {
              if (share === "busy") return;
              setShare("busy");
              setShare(await getLink());
            }}
          >
            <Link2 aria-hidden />
            {share === "busy" ? "Making a link…" : "Get a link to share"}
          </Button>
        )}
        <div role="status" className="w-full">
          {share !== null && share !== "busy" && !share.ok && (
            <Status tone="error">{share.message}</Status>
          )}
        </div>
      </div>
      <LeadForm
        kind="report"
        title="Email me this report"
        intro="We send you the link, so you can come back to it later."
        submitLabel="Email me this report"
      />
    </section>
  );
}

const SPEND_LABELS: Readonly<Record<SpendBand, string>> = {
  "under-1k": "Under $1,000 a month",
  "1k-10k": "$1,000 to $10,000 a month",
  "10k-50k": "$10,000 to $50,000 a month",
  "over-50k": "Over $50,000 a month",
};

type LeadState =
  | { readonly step: "idle" | "busy" }
  | { readonly step: "done"; readonly emailed: boolean; readonly path: string }
  | { readonly step: "error"; readonly message: string };

/** An email form for a report: "send me this" or "tell me when prices drop". */
export function LeadForm({
  kind,
  title,
  intro,
  submitLabel,
  wantsCall = false,
}: {
  readonly kind: LeadKind;
  readonly title: string;
  readonly intro: string;
  readonly submitLabel: string;
  /** Asks Meterline for a call, with the report attached. */
  readonly wantsCall?: boolean;
}) {
  const getLink = use(ReportLinkContext);
  const [state, setState] = useState<LeadState>({ step: "idle" });
  // Two forms of the same kind can share a page.
  const id = useId();
  if (!getLink) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.step === "busy" || !getLink) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setState({ step: "busy" });
    const link = await getLink();
    if (!link.ok) return setState({ step: "error", message: link.message });
    const band = text("spendBand");
    const saved = await requestLead({
      reportId: link.id,
      kind,
      email: text("email"),
      company: text("company"),
      role: text("role"),
      spendBand: (SPEND_BANDS as readonly string[]).includes(band) ? (band as SpendBand) : null,
      website: text("website"),
      wantsCall,
    });
    setState(
      saved.ok
        ? { step: "done", emailed: saved.emailed, path: saved.path }
        : { step: "error", message: saved.message },
    );
  }

  return (
    <form
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
      className="flex flex-col items-start gap-3"
    >
      <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="text-sm leading-6 text-muted-foreground">{intro}</p>
      {state.step === "done" ? (
        <div role="status" className="flex w-full flex-col gap-3">
          <Status id={`${id}-done`}>
            {wantsCall
              ? `Thanks. We've passed your request to Meterline.${state.emailed ? " The report link is in your inbox and here:" : " We couldn't email you the report, but here's your link:"}`
              : state.emailed
                ? "Sent. Check your inbox. The link is here too:"
                : "We couldn't email you, but here's your link:"}
          </Status>
          <LinkLine path={state.path} describedBy={`${id}-done`} />
        </div>
      ) : (
        <>
          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor={`${id}-email`} className="text-sm font-medium">
              Email
            </label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              className={CONTROL}
            />
          </div>
          {kind === "report" && !wantsCall && (
            <details className="w-full text-sm">
              <summary className="w-fit cursor-pointer rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-brand/30">
                Tell us a bit more (optional)
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TextField id={`${id}-company`} name="company" label="Company" autoComplete="organization" />
                <TextField id={`${id}-role`} name="role" label="Role" autoComplete="organization-title" />
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor={`${id}-spend`} className="font-medium">
                    Monthly LLM API spend
                  </label>
                  <select id={`${id}-spend`} name="spendBand" defaultValue="" className={CONTROL}>
                    <option value="">Rather not say</option>
                    {SPEND_BANDS.map((band) => (
                      <option key={band} value={band}>
                        {SPEND_LABELS[band]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </details>
          )}
          {/* Hidden from people and screen readers. Bots fill it in. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor={`${id}-website`}>Website</label>
            <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <Button
            type="submit"
            size="lg"
            className="h-11 px-5 whitespace-normal"
            aria-disabled={state.step === "busy"}
          >
            {state.step === "busy" ? "Sending…" : submitLabel}
          </Button>
          <div role="status" className="w-full">
            {state.step === "error" && <Status tone="error">{state.message}</Status>}
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            We only use your email for this. No newsletter.
          </p>
        </>
      )}
    </form>
  );
}

function TextField({
  id,
  name,
  label,
  autoComplete,
}: {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly autoComplete: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input id={id} name={name} type="text" maxLength={100} autoComplete={autoComplete} className={CONTROL} />
    </div>
  );
}
