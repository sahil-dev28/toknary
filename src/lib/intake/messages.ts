import { MAX_TEXT_LENGTH, type IntakeFailure } from "@/lib/intake/contract";

/** What the user reads when the AI can't fill in the form. */
export const FAILURE_MESSAGES: Readonly<Record<IntakeFailure, string>> = {
  "bad-request": "Write a sentence or two about what you run first.",
  "too-long": `That text is too long. Please keep it under ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters.`,
  off: "The AI is turned off right now. Please fill in the form below.",
  region:
    "The AI isn't available in your region. Please fill in the form below; the rest of the tool works as usual.",
  "rate-limited":
    "That's a lot of tries in a short time. Wait a few minutes, or fill in the form below.",
  "spend-cap":
    "The AI has reached its limit for today. Please fill in the form below.",
  timeout: "The AI took too long to answer. Try again, or fill in the form below.",
  failed: "The AI isn't responding. Try again in a minute, or fill in the form below.",
  invalid: "We couldn't make sense of the AI's answer. Try again, or fill in the form below.",
  "nothing-found":
    "We couldn't find any LLM usage in that text. Say which model you use, for what and how often, or fill in the form below.",
};
