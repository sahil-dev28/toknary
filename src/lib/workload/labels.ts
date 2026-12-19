import type { QualityRequirement, TaskType } from "@/lib/tiers/tiers";

export const TASK_LABELS: Readonly<Record<TaskType, string>> = {
  chat: "Chat",
  "classification-extraction": "Classification and extraction",
  summarisation: "Summarisation",
  "code-generation": "Code generation",
  "rag-qa": "RAG and Q&A",
  agentic: "Agentic work",
};

export const REQUIREMENT_LABELS: Readonly<
  Record<QualityRequirement, { readonly label: string; readonly help: string }>
> = {
  "must-stay-frontier": {
    label: "Must stay frontier",
    help: "Only top-tier models for this task.",
  },
  "good-enough": {
    label: "Good enough is fine",
    help: "Strong models, not only the very best.",
  },
  "cheapest-that-works": {
    label: "Cheapest that works",
    help: "Any model, including basic ones.",
  },
};
