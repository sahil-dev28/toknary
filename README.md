# Toknary

See how much you could save on your LLM API bill.

Toknary is a free calculator for engineers and founders who pay for LLM APIs. Describe your workloads in a sentence or a short form, and it shows what you spend today, which cheaper models meet your quality needs, and how much prompt caching, batch pricing and routing would save, with every price traced to the provider's official page. When there is little to save, it says so.

**Live app:** https://toknary.vercel.app

**Lighthouse (PageSpeed Insights, 21 Dec 2026):** mobile scores Performance 100, Accessibility 100, Best Practices 100, SEO 100. [See the report](https://pagespeed.web.dev/analysis/https-toknary-vercel-app/95hwfvb3a1wfx5t8h5ph2?form_factor=mobile).

| | First Contentful Paint | Largest Contentful Paint | Total Blocking Time | Cumulative Layout Shift |
|---|---|---|---|---|
| Mobile | 0.9 s | 0.9 s | 90 ms | 0 |
| Desktop | 0.2 s | 0.2 s | 10 ms | 0 |

## Screenshots

<!-- TODO: add at least 3 screenshots. -->

## Demo video

<!-- TODO: demo video link. -->

## Quick start

### Install

You need Node.js 20 or later and pnpm 10.

```bash
git clone https://github.com/sahil-dev28/toknary.git
cd toknary
pnpm install
cp .env.example .env.local
```

### Run locally

```bash
pnpm dev
```

Open http://localhost:3000. The calculator works with an empty `.env.local`. During development, rate limits and the spend cap are kept in memory when Upstash isn't set up. The AI box needs `LLM_API_KEY`; saving and sharing need Supabase.

To set up the database, create a Supabase project and run `supabase/schema.sql` once in its SQL editor.

### Deploy

1. Import the GitHub repository in Vercel. It detects Next.js; no build settings are needed.
2. Add the environment variables below in the Vercel project settings.
3. Deploy. In production, the AI intake stays off unless Upstash is set up, so the spend cap is always enforced.

### Environment variables

All of them are server-only. None starts with `NEXT_PUBLIC_`, so none reaches the browser.

| Variable | What it's for | Without it |
|---|---|---|
| `LLM_API_KEY` | Gemini API key for the plain-English intake | The AI box is hidden; the form works |
| `LLM_DAILY_SPEND_CAP_USD` | Daily AI budget in USD. Can lower $5, never raise it | $5 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Shared rate limits and the daily spend cap | In production: AI, saving and leads are off. In development: counted in memory |
| `SUPABASE_URL` | Full project URL, like `https://<project>.supabase.co` | Saving, sharing and leads are off |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (`sb_secret_...`) | Same as above |
| `RESEND_API_KEY` | Sends the report link by email | Leads are saved; the page shows the link instead |
| `SITE_URL` | Public address for links in emails and previews | Vercel's production domain, or localhost |

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the development server |
| `pnpm build` | Builds for production |
| `pnpm start` | Runs the production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | Generates Next.js route types, then runs `tsc` |
| `pnpm test` | All tests, once (Vitest). See [TESTS.md](./TESTS.md) |

## Decisions

1. **The AI intake is switched off in the EEA, Switzerland and the UK.** It runs on Gemini's free tier, and [Google's terms](https://aistudio.google.com/docs/terms) allow only the paid tier for users there. Turning it off for everyone would hide the feature, and a paid key would need billing for a demo. So the server checks the visitor's country (Vercel's `x-vercel-ip-country` header) before calling Gemini, and those visitors are pointed to the manual form. If the country is unknown, as on localhost, the AI stays on. The list is the EU and EEA countries [as listed by GOV.UK](https://www.gov.uk/eu-eea), Switzerland and the UK. It also includes seven EU territories with their own country codes (GF, GP, MQ, YT, RE, MF, AX), added conservatively from general knowledge, not from a checked source. The trade-off: location by IP address isn't exact, and a VPN gets around it. With a paid key, this check can be removed.
2. **Report emails come from Resend's test sender, so most visitors won't get them.** There is no verified domain, and without one Resend delivers only to the address the account was opened with. Buying a domain for a demo seemed wrong, so the page never depends on the email: after saving, it always shows the report link, and if the email can't be sent it says "We couldn't email you, but here's your link". The lead is saved either way. A verified domain would remove this limit without code changes, apart from the sender address in `src/lib/leads/email.ts`.
3. **Reports store inputs and a date, and are priced again when viewed.** A report row holds the workloads and the day it was made, not the results. That is simpler, keeps totals out of the browser's hands (nobody can save a made-up saving), and a corrected price also fixes old reports. The cost: a price correction can change the numbers in a report someone already shared. Pages are cached, so this happens only after a new deploy.
4. **AI only turns text into form values; all math is plain code in the browser.** The LLM never calculates a cost or picks a model. Its answer is checked against a schema, any number the visitor didn't write is marked as guessed, and the visitor reviews every card before anything is calculated. The engine is deterministic and tested, so the same input always gives the same report, it costs nothing per visitor, and it works when the AI is down. The trade-off: the AI can't help with questions the form doesn't ask, and visitors still have to check its guesses.
5. **Limits fail closed, and the spend cap reserves money before each call.** Checking the total and then counting afterwards would let parallel requests pass the $5 cap together. So each AI call first reserves its worst-case cost ($0.018) in one atomic Redis script, and settles to the real cost afterwards. If Upstash can't be reached, the AI, saving and the lead form turn off instead of running unchecked; Upstash's own library would let requests through on a timeout, so the code treats that as an error. The trade-off: an Upstash outage switches those features off, and calls that fail without a usage report count at the worst-case cost, so the cap can be reached a little early. The calculator itself never depends on any of it.

### Cost engine assumptions

The cost engine (`src/lib/engine/`) is plain TypeScript: no AI, and it never reads the clock (the date is passed in). It applies the levers in a fixed order (downgrade → routing → caching → batch), each on the result of the one before, so savings are never counted twice. Every guess lives in `src/lib/engine/assumptions.ts`:

| Constant | Value | Why |
|---|---|---|
| `ROUTING_EASY_SHARE` | 0.3 | Share of requests treated as easy and sent to the provider's small model. We can't see the prompts, so we guess low on purpose. Never applied to "must stay frontier" workloads. |
| `CACHE_HIT_RATE` | 0.9 | Share of requests that find the repeated prefix in the cache; the rest pay to write it. It is flat: with very low traffic, short cache lifetimes (e.g. 5 minutes) mean real hit rates are lower. |
| `HOURS_PER_MONTH` | 730 | For cache storage fees billed per hour (one copy of the prefix kept all month). |
| `COMMITTED_DISCOUNT` | 0.2 | Meterline committed capacity: an assumed 20% off what's left after the other levers. An assumption, not a quote, and shown separately. |
| `COMMITTED_MIN_MONTHLY` | 1000 | Committed capacity is only offered at $1,000+/month left, because real commitments need volume. |
| `MIN_WORTHWHILE_SAVINGS` | 50 | Under $50/month of savings (self-serve levers only), the report says the change may not be worth the work. |
| `MIN_NOTICEABLE_SAVINGS` | 1 | Under $1/month of savings, the report says the setup is already efficient. |
| `MIN_LEVER_SAVING` | 0.01 | A lever that saves less than a cent a month counts as not applied. |

Other simplifications:

- **Announced price changes** within the next 12 months are priced in from the start, for current and recommended models alike, so the yearly figure holds. The page names each change. (`src/lib/pricing/pricing-date.ts`)
- **Current cost** uses list prices and assumes no caching or batch today. The report carries a flag for this so the results page can say so.
- **Downgrade** compares models on list price for the line's token mix only. Caching and batch don't influence which model is picked, so in rare cases a pricier model with better caching could be cheaper overall.
- **Batch and caching** are combined only where the provider says they stack. [Anthropic does](https://platform.claude.com/docs/en/build-with-claude/batch-processing), so its batched cache reads and writes also get the batch discount. Anthropic calls cache hits in a batch "best-effort", typically 30% to 98%, so our flat 90% is on the optimistic side there. Groq says they don't stack, so the engine keeps whichever is cheaper. For the others, cached tokens keep their cache price, which may understate savings.

### Plain-English intake and privacy

The "describe it in your own words" box sends your text to Google's Gemini API, which turns it into form values. Please don't type secrets or personal details into it. The calculator itself runs in your browser and works without the AI.

This demo uses Gemini's **free tier**:

- Google may use the text and the answers to improve its products and models, and people may review them ([terms](https://aistudio.google.com/docs/terms)).
- Google's terms require the paid tier for users in the European Economic Area, Switzerland and the UK, so the AI is switched off there: the server never sends their text to Google. The manual form works everywhere.

A production version would use a paid key, where Google's terms say your text isn't used to improve its products.

## License

See [LICENSE](./LICENSE).
