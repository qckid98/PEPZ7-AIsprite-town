import type { ToolDef } from "./types.js";

// ============================================================
// Tool: readUrl — ambil konten sebuah URL (teks).
// URL berasal dari LLM (bisa di-inject lewat hasil webSearch), jadi:
// - hanya http/https, host publik saja (no localhost/LAN/metadata)
// - redirect tidak diikuti (bisa dilewatkan ke alamat privat)
// - hanya resource teks, dibatasi ukurannya
// ============================================================

const MAX_BYTES = 5_000_000;
const FETCH_TIMEOUT_MS = 15_000;

// localhost, private/LAN (10/8, 172.16/12, 192.168/16), link-local & metadata (169.254/16),
// IPv6 loopback/unspecified/v4-mapped (::…), fc00::/7, fe80::/10.
// ponytail: hostname publik yang di-DNS ke IP privat (rebinding) tidak kedeteksi — perlu resolusi DNS bila dipakai di luar lokal.
const PRIVATE_HOST =
  /^(localhost|.*\.localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|::|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:|metadata\.google\.internal)/i;

export function isBlockedHost(host: string): boolean {
  return PRIVATE_HOST.test(host.replace(/^\[|\]$/g, ""));
}

export const readUrlTool: ToolDef = {
  name: "readUrl",
  description: "Read the contents of a web page/URL and return its text.",
  parameters: {
    type: "object",
    properties: {
      url: { type: "string", description: "Full URL (https://...)" },
    },
    required: ["url"],
  },
  async execute(args, signal) {
    if (typeof args.url !== "string" || !args.url.trim()) return "Error: 'url' is required";
    let url: URL;
    try {
      url = new URL(args.url.trim());
    } catch {
      return `Error: invalid URL`;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return "Error: only http/https URLs are allowed";
    if (isBlockedHost(url.hostname)) return "Error: this address is not allowed (local/private network)";

    try {
      const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
      const res = await fetch(url, {
        headers: { "User-Agent": "PEPZ7-Agent/0.1" },
        redirect: "manual",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        return location
          ? `Redirect to ${new URL(location, url).href} — call readUrl again with that URL.`
          : `Error: HTTP ${res.status}`;
      }
      if (!res.ok) return `Error: HTTP ${res.status}`;

      const type = res.headers.get("content-type") ?? "";
      if (type && !/\b(text|json|xml|html|javascript|yaml|csv)\b/i.test(type)) {
        return `Error: not a text resource (content-type: ${type})`;
      }
      if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return "Error: resource too large";

      const html = await res.text();
      if (html.length > MAX_BYTES) return "Error: resource too large";

      // Strip tag HTML kasar
      return html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 8000);
    } catch (err) {
      if (signal?.aborted) throw err;
      return `Error: ${err instanceof Error ? err.message : "fetch failed"}`;
    }
  },
};
