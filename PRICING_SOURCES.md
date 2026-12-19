# Pricing Sources

Every price used by the cost engine, with its official source and the date it was checked. All prices are USD per 1M tokens, standard (pay-as-you-go) tier, unless noted.

## OpenAI

- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (gpt-6.3-astra): write $10.00 (30m) / $20.00 (12h) / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Batch (gpt-6.3-astra): input $4.00 / output $20.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (gpt-6.2-sol): write $2.50 (30m) / $5.00 (12h) / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Batch (gpt-6.2-sol): input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- gpt-6.1-terra: input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (gpt-6.1-terra): write $1.25 (30m) / $2.50 (12h) / read $0.05 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Batch (gpt-6.1-terra): input $0.50 / output $2.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Prompt caching (gpt-6-luna): write $0.125 (30m) / $0.25 (12h) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
- Batch (gpt-6-luna): input $0.05 / output $0.25 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16

Notes:
- https://platform.openai.com/docs/pricing now redirects (301) to the developers.openai.com URL above.
- Prices above are "Short context" (up to 272,000 input tokens). Above that, "Long context" rates apply to the entire request: astra $16.00 / $60.00, sol $4.00 / $15.00, terra $2.00 / $7.50, luna $0.20 / $0.75.
- Tiers: astra = flagship, sol = high, terra = mid, luna = small (our labels; the page groups them under "Flagship models").
- Regional processing (data residency) adds 10% for models released on or after March 5, 2026.

## Anthropic

- Claude Fable 5.2: input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Fable 5.2): write $10 (5m) / $16 (1h) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch (Claude Fable 5.2): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Opus 5.5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Opus 5.5): write $5 (5m) / $8 (1h) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch (Claude Opus 5.5): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Sonnet 5.5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Sonnet 5.5): write $2.50 (5m) / $4 (1h) / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch (Claude Sonnet 5.5): input $1 / output $5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Haiku 5.5: input $0.10 / output $0.50 per 1M tokens (prompts up to 100,000 tokens) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Prompt caching (Claude Haiku 5.5): write $0.125 (5m) / $0.20 (1h) / read $0.01 per 1M tokens (prompts up to 100,000 tokens) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Batch (Claude Haiku 5.5): input $0.05 / output $0.25 per 1M tokens (prompts up to 100,000 tokens) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16

Notes:
- Tiers: Fable 5.2 = flagship, Opus 5.5 = high, Sonnet 5.5 = mid, Haiku 5.5 = small.
- Batch is a 50% discount on input and output ("The Batch API allows asynchronous processing of large volumes of requests with a 50 percent discount on both input and output tokens.").
- Batch stacks with prompt caching ("Cache multipliers stack with other pricing modifiers, including the Batch API discount and data residency.") — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19. Cache hits inside a batch are "best-effort", typically 30% to 98% — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-19
- Cache writes cost more than base input: 5-minute write = 1.25x base input, 1-hour write = 2x base input.
- Cache read multipliers differ by model: 0.025x for Fable 5.2, 0.05x for Opus 5.5 and Sonnet 5.5, 0.1x for Haiku 5.5. Don't assume "cache read = 10% of input".
- Haiku 5.5 is priced by prompt length. Prompts over 100,000 tokens (cache reads and writes count) pay input $0.50 / output $2.50, cache write $0.625 (5m) / $1 (1h), cache read $0.05, batch $0.25 / $1.25.
- Other models listed here have the full 1M context at standard pricing (no long-context surcharge).
- `inference_geo: "us"` applies a 1.1x multiplier to all token prices.

## Google (Gemini)

- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (gemini-4-carbon): read $0.20 per 1M tokens (implicit caching only; no explicit cache write or storage price listed) — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Batch (gemini-4-carbon): input $2.00 / output $10.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- gemini-3.8-flash: input $0.75 / output $3.75 per 1M tokens (through 2026-12-31) — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- gemini-3.8-flash: input $1.50 / output $7.50 per 1M tokens (from 2027-01-01) — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (gemini-3.8-flash): read $0.075, storage $0.50 per 1M tokens per hour (through 2026-12-31); read $0.15, storage $1.00 per 1M tokens per hour (from 2027-01-01) — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Batch (gemini-3.8-flash): input $0.375 / output $1.875 per 1M tokens (through 2026-12-31); input $0.75 / output $3.75 (from 2027-01-01) — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Prompt caching (gemini-3.5-flash-lite): read $0.03, storage $1.00 per 1M tokens per hour — https://aistudio.google.com/docs/pricing — checked 2026-12-16
- Batch (gemini-3.5-flash-lite): input $0.15 / output $1.25 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-16

Notes:
- https://ai.google.dev/gemini-api/docs/pricing now redirects (301) to the aistudio.google.com URL above.
- Prices are the Paid tier, Standard. Batch is described as "Batch API (50% cost reduction)".
- Output prices include thinking tokens.
- Gemini caching is billed as cached-token reads plus hourly storage, not as a separate write price.
- Starting 2027-01-12, cache writes on all Gemini 4 models cost 1.25x the base input rate, so $5.00 per 1M tokens for gemini-4-carbon, with a 5-minute cache lifetime. Reads stay at $0.20 — https://aistudio.google.com/docs/pricing and https://aistudio.google.com/docs/caching — checked 2026-12-19
- Batch requests on Gemini 4 keep free cache writes "for now", and the Batch table lists cached input at $0.10 for gemini-4-carbon (not modeled: we charge batched requests the standard cache prices) — same pages, checked 2026-12-19
- Tiers: gemini-4-carbon = flagship, gemini-3.8-flash = mid, gemini-3.5-flash-lite = small.
- Artificial Analysis lists Gemini 3.8 Flash as deprecated, but Google's deprecations page (https://aistudio.google.com/docs/deprecations, checked 2026-12-17) shows it as stable with no shutdown date, so it is not flagged.

## Mistral

- Mistral Large 4 (mistral-large-4-0): input $0.7 / output $2.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Prompt caching (Mistral Large 4): read $0.07 per 1M tokens (cached input; no separate write price) — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Mistral Small 4 (mistral-small-2603): input $0.15 / output $0.6 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Ministral 3 3B (ministral-3b-2512): input $0.1 / output $0.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
- Batch (all models): 50% discount ("at a 50% discount") — https://docs.mistral.ai/capabilities/batch/ — checked 2026-12-16

Notes:
- Prompt caching: no cached-input price is listed for Mistral Small 4 or Ministral 3 3B.
- Per-model batch prices were NOT FOUND; only the 50% discount is stated.
- Conflict: the FAQ on https://mistral.ai/pricing says "Mistral Large costs $0.5 /M tokens in and $1.5 /M tokens out". We use the docs pricing table ($0.7 / $2.1 for Mistral Large 4), which is also what the Mistral Large 4 model card shows.
- Ministral 3 3B API id comes from its model card, https://docs.mistral.ai/models/ministral-3-3b-25-12 (ids shown: ministral-3-3b-25-12, ministral-3b-2512, ministral-3b-latest).
- Mistral Medium 3.5 is deprecated, so Mistral Small 4 is our mid tier.
- Tiers: Large 4 = flagship, Small 4 = mid, Ministral 3 3B = small.

## DeepSeek

- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens (cache miss, peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Prompt caching (deepseek-v4-pro): read $0.044 per 1M tokens (cache hit, peak; no separate write price) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- deepseek-flash: input $0.3 / output $1.2 per 1M tokens (cache miss, peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Prompt caching (deepseek-flash): read $0.006 per 1M tokens (cache hit, peak; no separate write price) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

Notes:
- Exception: DeepSeek lists only 2 priced models, so it has a flagship (deepseek-v4-pro) and a small (deepseek-flash) but no mid tier.
- We store peak prices. Off-peak rates are half of peak. Peak is 01:00–04:00 and 06:00–10:00 UTC, Monday to Friday, excluding Chinese public holidays; all other hours are off-peak.
- deepseek-flash serves DeepSeek-V4.1-Flash-1214; deepseek-v4-pro serves DeepSeek-V4-Pro-0813.
- Batch pricing: NOT FOUND (not offered on the pricing page).

## Open-weight model on a hosted provider (Groq)

- openai/gpt-oss-120b: input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-16
- openai/gpt-oss-20b: input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-16
- Prompt caching (both): no extra cost to write / read at a 50% discount on cached input tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-16
- Batch (both): 50% discount; does not stack with the prompt caching discount — https://console.groq.com/docs/batch — checked 2026-12-16

Notes:
- Groq has only 2 priced open-weight models usable here, so it has a flagship (gpt-oss-120b) and a small (gpt-oss-20b) but no mid tier.
- https://groq.com/pricing shows no model prices; prices come from the models page above.
- Groq's Llama models (llama-3.3-70b-versatile, llama-3.1-8b-instant) show "Contact Sales" instead of a price, and no Llama 4 model is listed.
- Together AI was considered and rejected: its pricing page lists no Llama models, and its Qwen trio is not all open-weight. Together's model card calls Qwen3.7-Plus "Proprietary" (https://www.together.ai/models/qwen37-plus), and no Qwen4 Max weights were found on https://huggingface.co/Qwen.
