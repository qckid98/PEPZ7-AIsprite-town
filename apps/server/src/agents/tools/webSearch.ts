import type { ToolDef } from "./types.js";
import { config } from "../../config.js";

// ============================================================
// Tool: webSearch — pencarian web via Tavily API.
// Kalau TAVILY_API_KEY kosong, tool tetap ada tapi memberi
// pesan bahwa pencarian tidak tersedia (model akan lanjut
// tanpa data web).
// ============================================================

export const webSearchTool: ToolDef = {
  name: "webSearch",
  description: "Cari informasi terkini di internet. Kembalikan ringkasan hasil pencarian.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Kata kunci pencarian" },
    },
    required: ["query"],
  },
  async execute(args) {
    if (!config.tavilyApiKey) {
      return "Pencarian web tidak tersedia (TAVILY_API_KEY belum dikonfigurasi). Lanjutkan dengan pengetahuan yang ada dan sebutkan keterbatasan ini.";
    }
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: config.tavilyApiKey,
        query: String(args.query),
        max_results: 5,
      }),
    });
    if (!res.ok) return `Error pencarian: HTTP ${res.status}`;
    const data = (await res.json()) as {
      results?: Array<{ title: string; url: string; content: string }>;
    };
    return (data.results ?? [])
      .map((r, i) => `${i + 1}. ${r.title}\n${r.url}\n${r.content}`)
      .join("\n\n");
  },
};
