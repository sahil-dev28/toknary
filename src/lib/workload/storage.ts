/**
 * Keeps the form in localStorage so it survives a reload.
 *
 * Storage can be blocked, full, or hold data from an older version. None of
 * that may break the page: loading returns null and saving does nothing.
 */

import { z } from "zod";

import { formLineSchema, type FormLine } from "@/lib/workload/schema";

export const STORAGE_KEY = "toknary:workload:v1";

export type LineStorage = Pick<Storage, "getItem" | "setItem">;

/** A function, because just touching `localStorage` can throw. */
type GetStorage = () => LineStorage;

const browserStorage: GetStorage = () => window.localStorage;

const savedLinesSchema = z
  .array(formLineSchema)
  .min(1)
  .refine((lines) => new Set(lines.map((line) => line.id)).size === lines.length);

export function loadLines(
  getStorage: GetStorage = browserStorage,
): FormLine[] | null {
  try {
    const saved = getStorage().getItem(STORAGE_KEY);
    if (!saved) return null;
    const result = savedLinesSchema.safeParse(JSON.parse(saved));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function saveLines(
  lines: readonly FormLine[],
  getStorage: GetStorage = browserStorage,
): void {
  try {
    getStorage().setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Nothing to do: the form still works, it just won't be remembered.
  }
}
