import { randomBytes } from "node:crypto";

/** 128 random bits: anyone with the link can open a report, nobody can guess it. */
export function newReportId(): string {
  return randomBytes(16).toString("base64url");
}

export function isReportId(text: string): boolean {
  return /^[A-Za-z0-9_-]{22}$/.test(text);
}
