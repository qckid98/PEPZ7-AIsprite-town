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
  description: "Search the internet for current information. Returns a summary of search results.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search keywords" },
    },
    required: ["query"],
  },
  async execute(args) {
    if (!config.tavilyApiKey) {
      return "Web search is unavailable (TAVILY_API_KEY is not configured). Continue with your existing knowledge and mention this limitation.";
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
    if (!res.ok) return `Search error: HTTP ${res.status}`;
    const data = (await res.json()) as {
      results?: Array<{ title: string; url: string; content: string }>;
    };
    return (data.results ?? [])
      .map((r, i) => `${i + 1}. ${r.title}\n${r.url}\n${r.content}`)
      .join("\n\n");
  },
};
