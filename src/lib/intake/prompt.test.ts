import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { SYSTEM_PROMPT } from "@/lib/intake/prompt";
import { MODELS } from "@/lib/pricing/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";

describe("SYSTEM_PROMPT", () => {
  it("lists every model, task type and quality requirement we accept", () => {
    const ids = [...MODELS.map(({ id }) => id), ...TASK_TYPES, ...QUALITY_REQUIREMENTS];
    for (const id of ids) expect(SYSTEM_PROMPT).toContain(`- ${id}: `);
  });

  it("is the prompt shown in PROMPTS.md", () => {
    expect(readFileSync("PROMPTS.md", "utf8")).toContain(SYSTEM_PROMPT);
  });
});
