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

// Cache sederhana: query yang sama dalam 10 menit tidak perlu hit daemon lagi
const searchCache = new Map<string, { at: number; text: string }>();
const CACHE_TTL_MS = 10 * 60_000;

export const webSearchTool: ToolDef = {
  name: "webSearch",
  description:
    "Search the internet for current information. Returns a summary of search results. Use AT MOST 2-3 searches per task; do not repeat similar queries — work with the results you get.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search keywords" },
    },
    required: ["query"],
  },
  async execute(args) {
    if (typeof args.query !== "string" || !args.query.trim()) {
      return "Error: 'query' is required";
    }
    const query = args.query.trim().toLowerCase();
    const cached = searchCache.get(query);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return `${cached.text}\n\n(cached result — do not repeat this query)`;
    }
    try {
      const res = await fetch(`${config.wigoloBaseUrl}/v1/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, max_results: 5 }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return `Search error: HTTP ${res.status}`;
      const data = (await res.json()) as { results?: WigoloResult[] };
      const results = data.results ?? [];
      const text =
        results.length === 0
          ? "No results found. Do NOT retry the same query — continue with your existing knowledge."
          : results
              .map(
                (r, i) =>
                  `${i + 1}. ${r.title ?? "(untitled)"}\n${r.url ?? ""}\n${r.snippet ?? r.excerpt ?? r.content ?? ""}`
              )
              .join("\n\n");
      searchCache.set(query, { at: Date.now(), text });
      return text;
    } catch {
      return "Web search is unavailable (wigolo daemon is not running). Start it with `npx wigolo init` then `wigolo serve`. Continue with your existing knowledge and mention this limitation.";
    }
  },
};
