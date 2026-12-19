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

Every call is reported to the spend cap with its real token cost. If a call fails without a usage report, we count the $0.018 upper limit, so the total can be too high but not too low. At $5 a day that allows roughly 3,000 typical requests, or 277 calls that all fail.

**Not enforced yet:**

- The daily cap: `SpendGuard` is called for every request, but today's version allows everything and `LLM_DAILY_SPEND_CAP_USD` isn't read.
- The rate limit is kept in memory, so each server instance counts on its own and the real limit can be higher.

Both sit behind small interfaces in `src/lib/intake/limits.ts`, so shared storage (Upstash) can replace them without changing the route.

### Latency

| Limit | Time |
|---|---|
| Pause before the one retry, only after a 503 | 1 second |
| Everything on our side: both calls and the pause | 15 seconds |
| The host stops the route (`maxDuration`) | 20 seconds |
| The browser gives up | 25 seconds |

Each limit is longer than the one before, so the user gets our own message and not a generic error page. In about 40 real calls on 19 December 2026, good answers took 1 to 2 seconds, with one at 4.6. They ran from one laptop, so this is an impression, not a benchmark.

While the AI is working, the form stays usable. If the AI fails for any reason, the page says why and points to the form; the typed text and existing workloads stay.

## Scaling to 10,000 reports a day

TODO
