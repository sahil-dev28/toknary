import { describe, expect, it } from "vitest";

import { createLine, exampleLine, type FormLine } from "@/lib/workload/schema";
import {
  STORAGE_KEY,
  loadLines,
  saveLines,
  type LineStorage,
} from "@/lib/workload/storage";

function memoryStorage(initial?: string): LineStorage {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(STORAGE_KEY, initial);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("saved form state", () => {
  it("gives back what was saved, including half-typed numbers", () => {
    const storage = memoryStorage();
    const first = { ...exampleLine(), requestsPerMonth: "" };
    const lines = [first, createLine([first])];
    saveLines(lines, () => storage);
    expect(loadLines(() => storage)).toEqual(lines);
  });

  it("remembers which values were guessed, and the note", () => {
    const storage = memoryStorage();
    const lines: FormLine[] = [
      { ...exampleLine(), guessed: ["model"], note: "Read as GPT-6.2 Sol." },
    ];
    saveLines(lines, () => storage);
    expect(loadLines(() => storage)).toEqual(lines);
  });

  it("returns nothing when there is no usable saved state", () => {
    const line = exampleLine();
    for (const saved of [
      undefined,
      "",
      "not json",
      "null",
      "{}",
      "[]",
      JSON.stringify([{ ...line, model: "gpt-2" }]),
      JSON.stringify([{ ...line, task: "poetry" }]),
      JSON.stringify([{ ...line, requestsPerMonth: 5 }]),
      JSON.stringify([{ ...line, guessed: ["price"] }]),
      JSON.stringify([line, line]), // same id twice
    ]) {
      expect(loadLines(() => memoryStorage(saved)), saved).toBeNull();
    }
  });

  it("never throws when storage is blocked or full", () => {
    const blocked = (): LineStorage => {
      throw new Error("SecurityError");
    };
    const full: LineStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(loadLines(blocked)).toBeNull();
    expect(() => saveLines([exampleLine()], blocked)).not.toThrow();
    expect(() => saveLines([exampleLine()], () => full)).not.toThrow();
  });
});
