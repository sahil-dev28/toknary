# Model Tiers

Quality tiers per task type, with a source for each placement.

All scores were checked on 2026-12-16. Tier windows were changed on 2026-12-17 after review (see "Where judgment was used").

## How to read this

**Tiers**

- **Frontier**: top results on that task's benchmark, among our 18 models.
- **Good**: clearly capable, not top.
- **Basic**: works for simple versions of the task.

**Quality requirement → allowed tiers**

| Requirement | Allowed tiers |
|---|---|
| "must stay frontier" | frontier |
| "good enough is fine" | frontier, good |
| "cheapest that works" | frontier, good, basic |

A model the provider has marked deprecated is never recommended, whatever its tier.

**Cut rule.** On each task's main source, a model is compared with the best of our 18 models on that source, not with the whole leaderboard.

| Task type | Frontier | Good |
|---|---|---|
| Chat (LMArena Elo) | within 25 Elo | within 60 Elo |
| Classification / extraction, summarisation | within 10 points | within 25 points |
| Everything else | within 3 points | within 15 points |

Everything below the good window is basic. Boundaries are inclusive: a model exactly on the line gets the higher tier.

**Basis.** A placement is either **benchmark** (the model's own score on the task's main source) or **judgment** (no usable score, so placed another way; the reason is written next to it). When a model has no score, the fallback order is: a related Artificial Analysis score, then its family siblings, then its size. Size or family is used only when the model has no weak scores elsewhere. If its scores are weak, it is capped at basic.

**Model names.** `deepseek-flash` is DeepSeek V4.1 Flash, and `mistral-small-2603` is Mistral Small 4. Near names were not used: LMArena's "DeepSeek-V4-Flash" is the older V4, and Vectara's "gpt-6-sol", "gpt-6-astra" and "gemini-4-argon" are different models.

## Sources

| Code | Source | What it measures |
|---|---|---|
| LMArena | [LMArena text leaderboard](https://arena.ai/leaderboard/text), dated 2026-12-15 | People vote between two chat answers; Elo score |
| AA | Artificial Analysis model pages, `https://artificialanalysis.ai/models/<slug>` | Intelligence Index v5.0.2 (II), FrontierCode-AA 2.0 (FC), Terminal-Bench 4.1 (TB), AutomationBench-AA (AB), AA-LCR v1.1 (LCR) |
| Vectara | [Vectara hallucination leaderboard](https://github.com/vectara/hallucination-leaderboard), updated 2026-11-30 | How often a summary adds facts not in the source (lower is better) |

AA slugs used: `gpt-6-3-astra`, `gpt-6-2-sol`, `gpt-6-1-terra`, `gpt-6-luna`, `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `gemini-4-carbon`, `gemini-3-8-flash`, `gemini-3-5-flash-lite`, `mistral-large-4`, `mistral-small-4`, `ministral-3-3b`, `deepseek-v4-pro`, `deepseek-v4-1-flash`, `gpt-oss-120b`, `gpt-oss-20b`.

Size placements cite the provider's model page: [Ministral 3 3B](https://docs.mistral.ai/models/ministral-3-3b-25-12), [Groq models](https://console.groq.com/docs/models) for gpt-oss-20b.

Not usable: SWE-bench, BFCL, the Terminal-Bench site, FACTS and Fiction.LiveBench load their tables with JavaScript, so no scores could be read. Aider's board stops at 2025. tau-bench only shows its banking board, without our models' exact names. LMArena WebDev was read but only as a cross-check.

## Chat

Main source: LMArena text (our best: GPT-6.3 Astra, 1549). Frontier ≥ 1524, good ≥ 1489. Models not on LMArena are placed by AA II with the default 3 / 15 point windows (our best: 65), as judgment.

**Frontier**

- GPT-6.3 Astra: LMArena 1549
- Gemini 4 Carbon: LMArena 1528

**Good**

- Claude Fable 5.2: LMArena 1507
- Claude Opus 5.5: LMArena 1504
- Gemini 3.8 Flash: LMArena 1496
- GPT-6.2 Sol: AA II 57 (judgment: not on LMArena, placed by II)
- Claude Sonnet 5.5: AA II 55 (judgment: not on LMArena, placed by II)
- GPT-6.1 Terra: AA II 51 (judgment: not on LMArena, placed by II)

**Basic**

- DeepSeek V4 Pro: LMArena 1458
- DeepSeek V4.1 Flash: AA II 41 (judgment: not on LMArena, placed by II)
- Claude Haiku 5.5: AA II 37 (judgment: not on LMArena, placed by II)
- GPT-6 Luna: AA II 28 (judgment: not on LMArena, placed by II)
- Mistral Large 4: AA II 26 (judgment: not on LMArena, placed by II)
- Gemini 3.5 Flash-Lite: AA II 12 (judgment: not on LMArena, placed by II)
- Mistral Small 4: AA II 4 (judgment: not on LMArena, placed by II)
- gpt-oss-120b: AA II 4 (judgment: not on LMArena, placed by II)
- Ministral 3 3B: provider page (judgment: no LMArena or II score; small model, placed by size)
- gpt-oss-20b: provider page (judgment: no LMArena or II score; small model, placed by size)

## Classification / extraction

Main source: AA Intelligence Index, as a proxy (our best: Claude Fable 5.2, 65). Frontier ≥ 55, good ≥ 40. Every placement here is judgment: no extraction benchmark covers enough of our models (IFBench scores only 4 small ones).

**Frontier**

- Claude Fable 5.2: AA II 65
- GPT-6.3 Astra: AA II 64
- Gemini 4 Carbon: AA II 60
- Claude Opus 5.5: AA II 59
- GPT-6.2 Sol: AA II 57
- Claude Sonnet 5.5: AA II 55 (exactly on the frontier line)

**Good**

- GPT-6.1 Terra: AA II 51
- DeepSeek V4.1 Flash: AA II 41 (1 point above the good line)

**Basic**

- Claude Haiku 5.5: AA II 37
- Gemini 3.8 Flash: AA II 31
- GPT-6 Luna: AA II 28
- Mistral Large 4: AA II 26
- DeepSeek V4 Pro: AA II 23
- Gemini 3.5 Flash-Lite: AA II 12
- Mistral Small 4: AA II 4
- gpt-oss-120b: AA II 4
- Ministral 3 3B: provider page (no II score; small model, placed by size)
- gpt-oss-20b: provider page (no II score; small model, placed by size)

## Summarisation

Main source: Vectara hallucination rate (our best: DeepSeek V4.1 Flash, 4.2%). Frontier ≤ 14.2%, good ≤ 29.2%. Models not on Vectara fall back to AA-LCR, long-document understanding (our best: Claude Opus 5.5, 84.7; frontier ≥ 74.7, good ≥ 59.7), as judgment.

**Frontier**

- DeepSeek V4.1 Flash: Vectara 4.2%
- DeepSeek V4 Pro: Vectara 8.6%
- Mistral Small 4: Vectara 9.5%
- Claude Opus 5.5: Vectara 9.9%
- gpt-oss-120b: Vectara 14.2% (exactly on the frontier line)
- GPT-6 Luna: AA LCR 83.3 (judgment: not on Vectara, placed by LCR)
- Claude Fable 5.2: AA LCR 83.3 (judgment: not on Vectara, placed by LCR)
- GPT-6.1 Terra: AA LCR 82.7 (judgment: not on Vectara, placed by LCR)
- Claude Sonnet 5.5: AA LCR 82.7 (judgment: not on Vectara, placed by LCR)
- Claude Haiku 5.5: AA LCR 82.7 (judgment: not on Vectara, placed by LCR)
- Gemini 3.8 Flash: AA LCR 81.3 (judgment: not on Vectara, placed by LCR)
- Gemini 3.5 Flash-Lite: AA LCR 76.0 (judgment: not on Vectara, placed by LCR)
- GPT-6.3 Astra: AA page (judgment: no Vectara or LCR score; siblings Terra and Luna are frontier on LCR)
- GPT-6.2 Sol: AA page (judgment: no Vectara or LCR score; siblings Terra and Luna are frontier on LCR)
- Gemini 4 Carbon: AA page (judgment: no Vectara or LCR score; siblings 3.8 Flash and 3.5 Flash-Lite are frontier on LCR)

**Good**

- Ministral 3 3B: Vectara 24.2%

**Basic**

- gpt-oss-20b: AA LCR 34.7 (judgment: not on Vectara, placed by LCR)
- Mistral Large 4: AA page (judgment: no Vectara or LCR score; capped at basic because its other scores are weak, II 26 and FC 15.0)

## Code generation

Main source: AA FrontierCode-AA 2.0 (our best: Claude Fable 5.2, 48.8). Frontier ≥ 45.8, good ≥ 33.8. LMArena WebDev was a cross-check only.

**Frontier**

- Claude Fable 5.2: AA FC 48.8
- GPT-6.3 Astra: AA FC 48.1 ("Persistent" setting)
- Claude Opus 5.5: AA FC 46.9

**Good**

- GPT-6.2 Sol: AA FC 44.4
- GPT-6.1 Terra: AA FC 42.1
- Claude Sonnet 5.5: AA FC 41.9
- Gemini 4 Carbon: AA FC 40.6
- Claude Haiku 5.5: AA FC 34.9

**Basic**

- DeepSeek V4.1 Flash: AA FC 28.4
- GPT-6 Luna: AA FC 25.2
- Gemini 3.8 Flash: AA FC 18.7
- DeepSeek V4 Pro: AA FC 17.1
- Mistral Large 4: AA FC 15.0
- Gemini 3.5 Flash-Lite: AA FC 6.0
- gpt-oss-120b: AA FC 0.0
- Mistral Small 4: AA page (judgment: no FC score; II 4, placed by size)
- Ministral 3 3B: provider page (judgment: no FC score; small model, placed by size)
- gpt-oss-20b: provider page (judgment: no FC score; small model, placed by size)

## RAG / Q&A

Main source: AA-LCR v1.1 (our best: Claude Opus 5.5, 84.7). Frontier ≥ 81.7, good ≥ 69.7.

**Frontier**

- Claude Opus 5.5: AA LCR 84.7
- GPT-6 Luna: AA LCR 83.3
- Claude Fable 5.2: AA LCR 83.3
- GPT-6.1 Terra: AA LCR 82.7
- Claude Sonnet 5.5: AA LCR 82.7
- Claude Haiku 5.5: AA LCR 82.7
- GPT-6.3 Astra: AA page (judgment: no LCR score; siblings Terra and Luna are frontier)
- GPT-6.2 Sol: AA page (judgment: no LCR score; siblings Terra and Luna are frontier)

**Good**

- Gemini 3.8 Flash: AA LCR 81.3 (0.4 below the frontier line)
- DeepSeek V4 Pro: AA LCR 80.3
- Gemini 3.5 Flash-Lite: AA LCR 76.0
- Gemini 4 Carbon: AA page (judgment: no LCR score; siblings 3.8 Flash and 3.5 Flash-Lite are good)

**Basic**

- gpt-oss-120b: AA LCR 52.0
- Mistral Small 4: AA LCR 49.7
- gpt-oss-20b: AA LCR 34.7
- Ministral 3 3B: AA LCR 17.0
- DeepSeek V4.1 Flash: AA page (judgment: no LCR score; small model, placed by size)
- Mistral Large 4: AA page (judgment: no LCR score; capped at basic because its other scores are weak, II 26 and FC 15.0)

## Agentic / multi-step

Two sources: AA Terminal-Bench 4.1 (our best: Gemini 4 Carbon, 66.2; frontier ≥ 63.2, good ≥ 51.2) and AA AutomationBench-AA (our best: Gemini 4 Carbon, 77.8; frontier ≥ 74.8, good ≥ 62.8). When they disagree, the model gets the lower tier.

**Frontier**

- Gemini 4 Carbon: TB 66.2, AB 77.8
- GPT-6.3 Astra: TB 63.6, AB 74.8 ("Persistent" setting; AB exactly on the frontier line)

**Good**

- Claude Fable 5.2: TB 61.6 (good), AB 76.4 (frontier)
- Claude Sonnet 5.5: TB 65.2 (frontier), AB 71.8 (good)
- GPT-6.2 Sol: TB 60.1, AB 71.3
- Claude Opus 5.5: TB 59.1, AB 69.5
- DeepSeek V4.1 Flash: TB 53.0, AB 73.4

**Basic**

- GPT-6.1 Terra: TB 56.6 (good), AB 60.2 (basic)
- Gemini 3.8 Flash: TB 18.2, AB 59.9
- Mistral Large 4: TB 24.7, AB 57.8
- DeepSeek V4 Pro: TB 14.1, AB 56.7
- GPT-6 Luna: TB 12.6, AB 53.2
- Claude Haiku 5.5: TB 33.3, AB 35.4
- Gemini 3.5 Flash-Lite: TB 1.0, AB 25.0
- Mistral Small 4: TB 0 (no AB score)
- Ministral 3 3B: TB 0, AB 0.7
- gpt-oss-120b: TB 0, AB 0.2
- gpt-oss-20b: TB 0, AB 0.2

## Where judgment was used

1. **Wider windows for easy tasks (changed 2026-12-17).** The default 3 / 15 point windows made cheap models basic even for extraction and summarisation, which hides the biggest savings. Those two tasks use 10 / 25 points.
2. **Chat frontier is 25 Elo (changed 2026-12-17).** With 20 Elo, Gemini 4 Carbon missed frontier by 1 Elo, which is noise on LMArena.
3. **Extraction has no real benchmark.** IFBench scores only 4 small models and would make gpt-oss-120b frontier. A source only sets tiers if it covers at least 6 of our models, including a strong one. So the whole extraction column uses the general Intelligence Index.
4. **Chat:** 12 of our models are not on LMArena, so they are placed by the Intelligence Index.
5. **Summarisation uses Vectara, which measures faithfulness** (not adding false facts), not overall summary quality. That is why Mistral Small 4 and gpt-oss-120b are frontier here while weak elsewhere. Models not on Vectara fall back to AA-LCR, then family.
6. **Code:** LMArena WebDev is a cross-check only. Astra leads the next model by 131 Elo there, which would make Opus basic.
7. **Agentic takes the lower of two tiers.** That is why Fable and Sonnet are good, not frontier, and Terra is basic.
8. **Family placements:** Astra and Sol are frontier on RAG and summarisation because their siblings Terra and Luna are frontier on AA-LCR. Carbon follows its siblings 3.8 Flash and 3.5 Flash-Lite (frontier on summarisation, good on RAG).
9. **Size placements, with a cap (changed 2026-12-17).** Size is used only when a model has no weak scores elsewhere. Mistral Large 4 is a flagship by size, but its II (26) and FC (15.0) are weak, so it is capped at basic everywhere. DeepSeek V4.1 Flash on RAG, and Ministral 3 3B, gpt-oss-20b and Mistral Small 4 where unscored, are basic by size.
10. **GPT-6.3 Astra settings.** Its code, agentic and AA-LCR numbers come from the "Persistent" setting; its Intelligence Index is the "Max" setting.

**Close to a line** (within about 1 point, or exactly on it):

- Summarisation: gpt-oss-120b at 14.2% is exactly on the frontier line.
- Extraction: Claude Sonnet 5.5 (II 55) is exactly on the frontier line; DeepSeek V4.1 Flash (II 41) is 1 point above the good line.
- RAG: Gemini 3.8 Flash (81.3) is 0.4 below the frontier line.
- Agentic: GPT-6.3 Astra's AB (74.8) is exactly on the frontier line, and its TB (63.6) is 0.4 above it.
