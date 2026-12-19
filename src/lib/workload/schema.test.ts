import { describe, expect, it } from "vitest";

import { analyse, type WorkloadLine } from "@/lib/engine";
import {
  createLine,
  editLine,
  exampleLine,
  isExampleLine,
  parseWorkload,
  type FormLine,
} from "@/lib/workload/schema";

function errorsFor(overrides: Partial<FormLine>) {
  const line = { ...exampleLine(), ...overrides };
  const result = parseWorkload([line]);
  return result.ok ? {} : result.errors[line.id];
}

describe("parseWorkload", () => {
  it("turns the example into an engine line", () => {
    const result = parseWorkload([exampleLine()]);
    expect(result).toEqual({
      ok: true,
      lines: [
        {
          provider: "anthropic",
          model: "claude-sonnet-5-5",
          requestsPerMonth: 10_000,
          avgInputTokens: 2000,
          avgOutputTokens: 500,
          task: "chat",
          requirement: "good-enough",
          repeatedPrefixShare: 0.4,
          deferrableShare: 0.2,
        },
      ],
    });
  });

  it("takes the provider from the model", () => {
    const result = parseWorkload([
      { ...exampleLine(), model: "openai/gpt-oss-20b" },
    ]);
    expect(result.ok && result.lines[0].provider).toBe("groq");
  });

  it("accepts thousands separators and spaces around a number", () => {
    const result = parseWorkload([
      { ...exampleLine(), requestsPerMonth: " 1,250,000 " },
    ]);
    expect(result.ok && result.lines[0].requestsPerMonth).toBe(1_250_000);
  });

  it("asks for a number when a field is empty or not a plain number", () => {
    for (const bad of ["", "  ", "lots", "1,5", "1e3", "0x10", "12k"]) {
      expect(errorsFor({ requestsPerMonth: bad }), bad).toEqual({
        requestsPerMonth: "Enter a number, like 10,000.",
      });
    }
  });

  it("explains out-of-range numbers", () => {
    expect(errorsFor({ avgInputTokens: "-1" })).toEqual({
      avgInputTokens: "Must be 0 or more.",
    });
    expect(errorsFor({ repeatedPrefixPercent: "101" })).toEqual({
      repeatedPrefixPercent: "Must be between 0 and 100.",
    });
    expect(errorsFor({ deferrablePercent: "-5" })).toEqual({
      deferrablePercent: "Must be between 0 and 100.",
    });
  });

  it("reports every bad field, on the right line", () => {
    const good = exampleLine();
    const bad: FormLine = {
      ...createLine([good]),
      requestsPerMonth: "",
      avgOutputTokens: "-2",
    };
    const result = parseWorkload([good, bad]);
    expect(result).toEqual({
      ok: false,
      errors: {
        [bad.id]: {
          requestsPerMonth: "Enter a number, like 10,000.",
          avgOutputTokens: "Must be 0 or more.",
        },
      },
    });
  });

  it("accepts and rejects the same numbers as the engine", () => {
    const fields = [
      ["requestsPerMonth", "requestsPerMonth", 1],
      ["avgInputTokens", "avgInputTokens", 1],
      ["avgOutputTokens", "avgOutputTokens", 1],
      ["repeatedPrefixPercent", "repeatedPrefixShare", 100],
      ["deferrablePercent", "deferrableShare", 100],
    ] as const;
    const base = parseWorkload([exampleLine()]);
    if (!base.ok) throw new Error("example must be valid");

    for (const [formField, engineField, scale] of fields) {
      for (const value of ["-1", "-0.5", "0", "0.5", "100", "100.5", "9".repeat(400)]) {
        const form = parseWorkload([{ ...exampleLine(), [formField]: value }]);
        const line: WorkloadLine = {
          ...base.lines[0],
          [engineField]: Number(value) / scale,
        };
        let engineAccepts = true;
        try {
          analyse([line], { asOf: "2026-12-19" });
        } catch {
          engineAccepts = false;
        }
        expect(form.ok, `${formField} ${value.slice(0, 8)}`).toBe(engineAccepts);
      }
    }
  });
});

describe("form lines", () => {
  it("gives a new line an id no other line has", () => {
    const first = exampleLine();
    const second = createLine([first]);
    const third = createLine([first, second]);
    expect(new Set([first.id, second.id, third.id]).size).toBe(3);
    // Removing a line in the middle must not bring back a used id.
    expect(createLine([first, third]).id).not.toBe(third.id);
  });

  it("knows the example until it is edited", () => {
    expect(isExampleLine(exampleLine())).toBe(true);
    expect(isExampleLine({ ...exampleLine(), id: "line-7" })).toBe(true);
    expect(isExampleLine({ ...exampleLine(), avgInputTokens: "1" })).toBe(false);
  });
});

describe("guessed values", () => {
  const guessedLine: FormLine = {
    ...exampleLine(),
    guessed: ["model", "avgInputTokens"],
    note: "GPT-4-class read as GPT-6.2 Sol.",
  };

  it("stop being guessed once the user edits them", () => {
    const edited = editLine(guessedLine, "avgInputTokens", "3,000");
    expect(edited.avgInputTokens).toBe("3,000");
    expect(edited.guessed).toEqual(["model"]);
    expect(edited.note).toBe(guessedLine.note);
  });

  it("take the note with them when the last one is edited", () => {
    const edited = editLine(
      editLine(guessedLine, "avgInputTokens", "3,000"),
      "model",
      "gpt-6-luna",
    );
    expect(edited.guessed).toBeUndefined();
    expect(edited.note).toBeUndefined();
  });

  it("stay as they are when a stated value is edited", () => {
    const edited = editLine(guessedLine, "requestsPerMonth", "5");
    expect(edited.guessed).toEqual(guessedLine.guessed);
  });

  it("don't change the numbers sent to the engine", () => {
    expect(parseWorkload([guessedLine])).toEqual(parseWorkload([exampleLine()]));
  });

  it("are never shown as the example", () => {
    expect(isExampleLine(guessedLine)).toBe(false);
  });
});
