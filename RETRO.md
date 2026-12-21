# Retro

## 1. The hardest bug you hit, and how you found it

Shared report links for reports that didn't exist answered with status 200 instead of 404.

The page looked right. A visitor opening a broken link saw "We can't find that report", so in the browser nothing seemed wrong. I only noticed with `curl` while checking the production build: the status line said 200. For a public link that matters. Crawlers and link previews treat a 200 as a real page, and a typo'd link would look valid.

My first suspicion was that `notFound()` wasn't being called, or that the cached loader swallowed the missing row. I checked both: the loader returned `null` for the unknown id, and `notFound()` ran, because the not-found page rendered. So the logic was right and the status was still wrong.

The cause was timing. This project uses Next.js 16 with Cache Components, so pages stream. The server sends the first bytes, including the status line, before the part of the page that looks the report up has finished. By the time `notFound()` runs, the 200 has already gone out, and Next can only swap the content. I confirmed this in the Next.js docs that ship in `node_modules`, rather than guessing.

What worked was moving the check earlier. `src/proxy.ts` runs before the page starts. It rejects ids that can't be real (wrong length or characters) without touching the database, asks Supabase whether a real-looking id exists, and rewrites missing ones to a 404. Ids that exist are remembered, since reports are never deleted, so a popular link costs one lookup. If the database can't answer, the proxy lets the page run as before: a wrong 404 on a real report would be worse than a 200 on a missing one. Later, a review pointed out that the preview image routes skipped the proxy, so I extended its matcher to cover them.

The lesson: check what the server actually sends, not only what the page shows.

## 2. A decision you reversed during the week, and what changed your mind

Committed-use pricing. The brief lists five levers, and my first version treated committed capacity like the others: a flat 20% discount on every bill, added to the savings.

Once the engine ran, almost no workload could ever be "already efficient". A tiny team spending $40 a month got told to sign a committed-use contract to save $8. That clashed with the brief's honesty rule, which says the tool must say so when there is little to save. It also isn't true in practice: providers only offer committed or reserved capacity to customers spending real money, and nobody negotiates a contract over $8.

So I reversed it on Day 3. Committed capacity now applies only above $1,000 a month, and it is shown apart from the four self-serve levers (cheaper model, routing, caching, batch). "Already efficient" is judged on the self-serve levers alone. The $1,000 line is also where the Meterline box appears, because committed deals are what Meterline actually sells, so the number has a reason rather than being arbitrary.

What changed my mind was running real-looking examples through my own engine and reading the output as a user would. The math was correct, but the advice was useless for small teams, and it made the honesty requirement impossible to meet.

A smaller reversal came on Day 4: I planned to use Claude Haiku for the plain-English intake, then switched to Gemini 3.5 Flash-Lite because Anthropic's API has no free tier and I wanted the public demo to cost $0. The trade-off is that Gemini's free tier can't serve EU and UK users, so the AI box is turned off for those visitors and the manual form still works.

## 3. How your intake prompt evolved

The input that broke an early version was a description like "we run a support chatbot, about 10k chats a month, and we just want whatever's cheapest for those."

The model read "whatever's cheapest" as the visitor's current model, and filled in Claude Haiku as what they use today. That is backwards: it's what they want, not what they run. Because the current model sets today's bill, the report understated their spend and with it the savings.

My first fix was an abstract rule in the prompt: "a wish is a requirement, not a model." It changed nothing; 3 of 3 runs were still wrong. Then I replaced the rule with a worked example showing exactly that kind of sentence, with the current model left as a guess and "cheapest that works" put in the quality field. That fixed it in all 4 of the next runs, including one with different wording. The lesson I took: for this model, a concrete example beats a written rule.

Two other changes came from real calls. In one run the AI marked 6,000,000 requests as "stated", although it had calculated that number itself from "200k a night". I stopped trusting the label and moved the check into code: any number the visitor didn't write is marked "Guessed" and gets a badge in the form. And for models without our prices, like Llama 3.1 70B, the AI kept the mapping but dropped the sentence saying the model isn't in our price list. Telling it to start the note with that full sentence fixed it in 3 of 3 runs.

The prompt is also protected against injection by design: the answer can only be form values that pass the same checks as the form, plus a short note shown as plain text. Two injection attempts against the real model both failed, and PROMPTS.md has the details.

## 4. How you used AI coding tools

I used Claude Code all week, in the terminal, with Context7 for current library docs.

What I used it for:
- **Research drafts.** A first tier table for 18 models across 6 task types, from benchmark sites. I reviewed it and changed the rules before anything was written up.
- **Code.** Most of the engine, the UI and the backend were written with it, in small commits, test first where it made sense.
- **Reviews.** After building the engine, and again on the last day, I had fresh AI reviewers read the code without my conclusions. They found real problems: visitor IPs could reach the logs through Upstash error messages, fake report ids could use up someone's daily email quota, and copy promised a Meterline call that nothing triggered. I decided which findings to fix.

What I didn't trust it with:
- **Prices.** Every price was checked by hand on the provider's official page and cited with a date in PRICING_SOURCES.md.
- **Third-party claims.** Artificial Analysis listed Gemini 3.8 Flash as deprecated. Google's own pages say it's stable, so I didn't flag it.
- **Commits and secrets.** I approved commits, and secret values were never printed or sent anywhere.

One time it was wrong and I caught it: when shared links for missing reports returned status 200, Claude documented it as a known limit, with the reasoning that streaming pages can't change their status. I didn't accept that for a public link and asked for a real 404. The fix existed (a check in the proxy, before the page starts). Another time, it wrote test expectations for the preview image using numbers from a different example ($40,048 instead of $31,050); the failing test caught it, and the right numbers came from the engine itself.

## 5. Self-rating from 1 to 10 on discipline, code quality, design sense, problem-solving, and product thinking

- **Discipline: 7.** I committed on all six days in small Conventional Commits, kept CI green, and logged every day. I lose points for the gaps: Day 2 was only 2 hours, Day 3's log was written the next morning, and the customer conversations and business docs were left too late.
- **Code quality: 8.** Strict TypeScript, Zod at every boundary, a deterministic engine with 331 tests, and limits that fail closed. It isn't higher because the last-day review still found real bugs, and one test (no double counting) checks something that is true by construction, so it can't fail.
- **Design sense: 7.** The UI is clean, accessible, and fast: Lighthouse mobile scored 100 in all four categories. It is a careful shadcn layout more than a distinctive visual identity.
- **Problem-solving: 8.** The spend cap reserves before each call, so parallel requests can't pass $5. The 404 moved into the proxy once I understood streaming. Real API runs drove the prompt changes instead of guesses.
- **Product thinking: 7.** The tool says plainly when there is little to save, marks AI guesses, and only offers Meterline where it makes sense (over $1,000 a month). But I didn't talk to customers early enough, and that would have shaped the product more than any of the engineering.
