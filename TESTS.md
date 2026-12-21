# Tests

## How to run

```bash
pnpm test        # all tests, once
pnpm lint
pnpm typecheck
```

On 21 December 2026: 331 tests in 39 files, all passing. The tests need no API key and no network: Gemini's answers, Redis and Supabase are faked. They run in Node with Vitest. There are no automated browser tests; the pages were checked by hand in a real browser.

## Test list

| File | What it covers |
| ---- | -------------- |
| `src/lib/engine/engine.test.ts` | The full report: totals, verdicts, honest messages, bad input |
| `src/lib/engine/prices.test.ts` | Current cost, price periods, long-context prices, number formatting |
| `src/lib/engine/assumptions.test.ts` | The agreed assumption values and their sentences |
| `src/lib/engine/levers/*.test.ts` | Each lever alone: downgrade, routing, caching, batch, committed capacity |
| `src/lib/pricing/models.test.ts` | Price data is complete, positive and sourced |
| `src/lib/pricing/pricing-date.test.ts` | Announced price changes are priced in and described |
| `src/lib/tiers/tiers.test.ts` | Quality tiers, and which models each requirement allows |
| `src/lib/report/*.test.ts` | Chart totals, per-workload summaries, when the Meterline box shows |
| `src/lib/workload/schema.test.ts` | Form input rules, the example, guessed values |
| `src/lib/workload/storage.test.ts` | Saved form state, including broken or blocked storage |
| `src/lib/workload/line.test.ts` | Workloads from outside: limits, unknown values, private fields dropped |
| `src/lib/db/report-id.test.ts` | Report ids are random and well-formed |
| `src/lib/reports/create.test.ts` | The save-report route: only workloads are kept, limits, failures |
| `src/lib/limits/setup.test.ts` | Which rate limit runs where: Upstash, memory in development, none in production without Upstash |
| `src/lib/limits/client-ip.test.ts` | Reading the visitor's IP address |
| `src/lib/reports/view.test.ts` | A shared report is priced as on the day it was made; honest titles |
| `src/lib/reports/preview.test.ts` | What the link preview image says, including small and zero savings |
| `src/lib/leads/create.test.ts` | The lead route: saved before emailing, limits per IP and per address, hidden bot field, failures |
| `src/lib/leads/email.test.ts` | The email text, HTML escaping, sending through Resend and its failures |
| `src/lib/sharing/requests.test.ts` | The browser's side of saving and emailing: answers, error pages, no network |
| `src/lib/reports/exists.test.ts` | The 404 check for report links: impossible ids, remembered reports, database down |
| `src/lib/site-url.test.ts` | The site address used in previews and emails |
| `src/lib/db/stores.test.ts` | Saving and reading reports, saving leads, database errors without personal data |
| `src/lib/intake/output.test.ts` | Checking the AI's answer |
| `src/lib/intake/handler.test.ts` | The intake route: limits, region, retry, time limit, failures, logging |
| `src/lib/intake/setup.test.ts` | The AI is off in production without a key or without Upstash |
| `src/lib/limits/rate-limit.test.ts` | The per-IP rate limit, and that an Upstash timeout never counts as allowed |
| `src/lib/limits/spend-cap.test.ts` | The daily spend cap: parallel calls, unused money given back, midnight, the $5 maximum |
| `src/lib/intake/region.test.ts` | Which countries the AI is switched off in |
| `src/lib/intake/prompt.test.ts` | The prompt lists every option we accept and matches PROMPTS.md |
| `src/lib/intake/request.test.ts` | The browser's side: odd answers, no network, messages |
| `src/lib/intake/lines.test.ts` | Adding the AI's workloads to the form |
| `src/lib/utils.test.ts` | Joining CSS class names |

## Cost engine tests

They check the results against fixed expected amounts, and the rules that keep the report honest:

- The levers add up to exactly the difference between today's cost and the new cost.
- Caching uses the new model's prices, not the old one's.
- Batch and caching are combined only where the provider says they stack.
- "Must stay frontier" never gets a weaker model, and deprecated models are never recommended.
- Small savings are called small, and an efficient setup is called efficient.
- The same input always gives the same report.

## LLM output validation tests

In `src/lib/intake/output.test.ts`:

- **Accepted:** valid JSON becomes form values, and the form accepts them as they are.
- **Rejected, broken answers:** text that isn't JSON, cut-off JSON, the wrong shape, a missing field, a number sent as text.
- **Rejected, bad values:** negative numbers, percentages below 0 or over 100, and any model, task or quality option we don't know.
- **Rejected as a whole:** one bad workload rejects all of them, and so do more than 10.
- **Guessed values:** a number the user never wrote is marked as guessed, even if the AI says it was stated.

The fallback is covered in `handler.test.ts` and `request.test.ts`: no API key, a blocked region, too many requests, the spend cap, limits that can't be checked, a timeout, an API error, an unusable answer and no network each end in a reason the page can show. The manual form keeps working in all of them.
