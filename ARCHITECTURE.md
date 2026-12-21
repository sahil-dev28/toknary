# Architecture

## System diagram

TODO: Mermaid or ASCII diagram.

## Data flow

TODO: from plain-English input to final report.

## Stack choice

TODO: why this stack.

## Bounding LLM cost and latency

Only the plain-English intake calls an LLM. The savings report is plain TypeScript in the browser, so it costs nothing per visitor and works when the AI is down.

### Cost

These checks run in order before any money is spent:

1. **Size:** at most 2,000 characters.
2. **Key:** without `LLM_API_KEY` the AI is off.
3. **Region:** off in the EEA, Switzerland and the UK (see README, Decisions).
4. **Rate limit:** 5 requests per IP address every 10 minutes.
5. **Spend cap:** asked before every call to Gemini, the retry included.

Each call is then limited too: answers stop at 6,000 tokens, and there are at most two calls per request.

| | Cost at paid prices |
|---|---|
| Typical request (measured) | $0.001 to $0.002 |
| Text with no LLM usage in it (measured) | about $0.0005 |
| Upper limit we count for one call | $0.018 |
| Upper limit for one request, retry included | $0.036 |

The cap is $5 a day (UTC). `LLM_DAILY_SPEND_CAP_USD` can lower it, but never raise it. Checking the total first and counting afterwards would let parallel requests slip past the cap together, so each call works like a hotel deposit:

1. **Reserve:** before the call, $0.018 is added to today's total, but only if the total stays within the cap. This is one atomic Redis script, so no other request can get in between.
2. **Settle:** after the call, the reservation is replaced by the real token cost. If there is no usage report, or settling fails, the full $0.018 stays counted. The total can be too high, but not too low.

At $5 a day that allows roughly 3,000 typical requests, or 277 calls that all fail.

**When the cap is hit**, the page says the AI has reached its limit for today and points to the form. Everything else keeps working, and the AI is back at midnight UTC.

**Where the counts live:** in Upstash Redis, shared by all server instances. If Upstash can't be reached within 1.5 seconds, or isn't set up in production, the AI turns off and doesn't run unchecked. Upstash's rate limit library lets requests through on a timeout by default; we treat that as an error. During development without Upstash, the counts are kept in memory. The code is in `src/lib/limits/`.

### Latency

| Limit | Time |
|---|---|
| Pause before the one retry, only after a 503 | 1 second |
| Everything on our side: both calls and the pause | 15 seconds |
| The host stops the route (`maxDuration`) | 20 seconds |
| The browser gives up | 25 seconds |

Each limit is longer than the one before, so the user gets our own message and not a generic error page. In about 40 real calls on 19 December 2026, good answers took 1 to 2 seconds, with one at 4.6. They ran from one laptop, so this is an impression, not a benchmark.

While the AI is working, the form stays usable. If the AI fails for any reason, the page says why and points to the form; the typed text and existing workloads stay.

## Lead form limits

`POST /api/leads` saves an email for a report, then emails the report link.

- **Per IP:** 5 requests an hour. **Per email address:** 3 a day, counted under a hash so addresses never sit in Redis. The second limit stops anyone flooding someone else's inbox from many IPs.
- **Size:** 4 KB body, email up to 254 characters, company and role up to 100.
- **Bots:** a hidden field people don't see. If it is filled in, the answer looks normal and nothing is saved or sent.
- **Email can't be abused for spam:** it contains only our headline and our link, never text the visitor typed. Links use our own address, never the request's `Host` header.
- **Email is best effort:** the lead is saved first. If Resend fails, the page still shows the link.
- If the database or the rate limit is unavailable, the form says so and the calculator keeps working.

## Stored data

Two Supabase tables, defined in `supabase/schema.sql`:

| Table | Holds | Who can read it |
|---|---|---|
| `reports` | The workloads and the day the report was made | Anyone with the link, through our server |
| `leads` | Email, company, role, spend band, call request, and which report it belongs to | Only the project owner, in the Supabase dashboard |

- **Personal data is kept apart.** A public report never has to be stripped of an email, because the email was never in it.
- **The browser never talks to Supabase.** Row level security is on with no policies, and the browser roles have no rights on either table.
- **The server can add leads but not read them.** A bug in the app can't leak an email address.
- **Report links can't be guessed:** each id is 128 random bits.
- **Only inputs are stored, not results.** Unknown fields, such as the AI's note about a workload, are dropped before saving.
- **`POST /api/reports` accepts workloads only, never totals,** so nobody can share a savings figure they made up. The server sets the date. Limits: 10 reports per IP every 10 minutes, at most 20 workloads, a 32 KB body. Without Supabase, or without a working rate limit, saving is off and the calculator still works.
- **The public page `/r/<id>`** reads the report once and caches it, because a saved report never changes. It is priced as of the day it was made, so it shows the numbers the visitor saw. It is kept out of search results (`noindex`). A link with an unknown id shows a "not found" page, but with status 200: the page starts streaming before the lookup finishes.

## Scaling to 10,000 reports a day

TODO
