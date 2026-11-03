import type { ToolDef } from "./types.js";

// ============================================================
// Tool: readUrl — ambil konten sebuah URL (teks).
// ============================================================

export const readUrlTool: ToolDef = {
  name: "readUrl",
  description: "Baca isi sebuah halaman web/URL dan kembalikan teksnya.",
  parameters: {
    type: "object",
    properties: {
      url: { type: "string", description: "URL lengkap (https://...)" },
    },
    required: ["url"],
  },
  async execute(args) {
    const url = String(args.url);
    const res = await fetch(url, {
      headers: { "User-Agent": "PEPZ7-Agent/0.1" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return `Error: HTTP ${res.status}`;
    const html = await res.text();
    // Strip tag HTML kasar
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 8000);
  },
};
