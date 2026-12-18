# Build Log

## Day 1 — 2026-12-16

**Hours worked:** 4

**Shipped today:** Named the app Toknary. Set up Next.js, TypeScript, Tailwind, shadcn/ui, Vitest and a GitHub Actions CI workflow (lint, typecheck, test), plus all required docs files, the license, .env.example and a placeholder page on Vercel. Collected official prices for 18 models across 6 providers into PRICING_SOURCES.md, and added typed pricing data with tests.

**Learned:** Providers price caching very differently (write + read, read + storage per hour, or a flat discount), so each style got its own type. CI needs next typegen before tsc, because next-env.d.ts is gitignored.

**Stuck on:** Finding an open-weight hosted model with clear prices. Groq's Llama prices say "Contact Sales" and Together's Qwen Plus is proprietary, so I used Groq gpt-oss.

**Tomorrow:** Research model quality tiers per task type and start the cost engine.

## Day 2 — 2026-12-17

**Hours worked:** 2

**Shipped today:** Pushed `feat: add deprecated flag to pricing data`: an optional `deprecated` field on the pricing data, with a test that any deprecated model cites an official source. No model is flagged. Artificial Analysis said Gemini 3.8 Flash was deprecated, but Google's own deprecations page and changelog list it as stable, so I didn't flag it and recorded why in PRICING_SOURCES.md. Reviewed a draft tier table (frontier/good/basic) for 18 models across 6 task types, built with Claude from LMArena, Artificial Analysis (Intelligence Index, FrontierCode, Terminal-Bench, AutomationBench, AA-LCR) and Vectara's hallucination board, and decided the changes before it gets written up.

**Learned:** Several benchmark sites load their tables with JavaScript, so their scores couldn't be fetched. A strict general-intelligence cut made cheap models "basic" even for easy extraction work, which would hide the biggest savings, so I widened the windows for easy tasks (extraction, summarisation) and for chat, where 1 Elo gaps are noise. Check surprising third-party claims against the provider's own page before putting them in data.

**Stuck on:** Extraction has no benchmark that covers enough of our models, so I approved using the general Intelligence Index plus a documented judgment.

**Tomorrow:** Write MODEL_TIERS.md and the typed tier data with tests, then build the cost engine.
