import { ImageResponse } from "next/og";

import { loadReport } from "@/lib/reports/load";
import { previewText } from "@/lib/reports/preview";
import { viewReport } from "@/lib/reports/view";

export const PREVIEW_SIZE = { width: 1200, height: 630 };
export const PREVIEW_ALT = "The savings from an LLM API cost report made with Toknary";

const GREEN = "#16794a";
const INK = "#111111";
const MUTED = "#5b5b5b";

/** The picture shown when a report link is shared. */
export async function previewImage(id: string): Promise<ImageResponse> {
  const saved = await loadReport(id);
  const text = saved
    ? previewText(viewReport(saved).report)
    : {
        figure: "What could you save?",
        label: "Compare your LLM API bill with official prices from six providers",
        detail: "Free, no sign-up",
      };
  const long = text.figure.length > 12;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#ffffff",
          color: INK,
          borderTop: `16px solid ${GREEN}`,
        }}
      >
        <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: GREEN }}>
          Toknary
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: long ? 96 : 150,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              lineHeight: 1,
              color: saved ? GREEN : INK,
            }}
          >
            {text.figure}
          </div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 44, fontWeight: 600 }}>
            {text.label}
          </div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 32, color: MUTED }}>
            {text.detail}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: MUTED }}>
          Check your own LLM bill free at Toknary
        </div>
      </div>
    ),
    PREVIEW_SIZE,
  );
}
