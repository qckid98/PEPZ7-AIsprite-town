import type { ToolDef } from "./types.js";
import { config } from "../../config.js";

// ============================================================
// Tool: webSearch — pencarian web via wigolo (local-first, tanpa API key).
// Butuh daemon lokal: `npx wigolo init` lalu `wigolo serve`.
// Kalau daemon tidak jalan, kembalikan pesan agar model lanjut
// dengan pengetahuan yang ada.
// ============================================================

interface WigoloResult {
  title?: string;
  url?: string;
  snippet?: string;
  excerpt?: string;
  content?: string;
}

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
    try {
      const res = await fetch(`${config.wigoloBaseUrl}/v1/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: String(args.query), max_results: 5 }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return `Search error: HTTP ${res.status}`;
      const data = (await res.json()) as { results?: WigoloResult[] };
      const results = data.results ?? [];
      if (results.length === 0) return "No results found.";
      return results
        .map((r, i) => `${i + 1}. ${r.title ?? "(untitled)"}\n${r.url ?? ""}\n${r.snippet ?? r.excerpt ?? r.content ?? ""}`)
        .join("\n\n");
    } catch {
      return "Web search is unavailable (wigolo daemon is not running). Start it with `npx wigolo init` then `wigolo serve`. Continue with your existing knowledge and mention this limitation.";
    }
  },
};
