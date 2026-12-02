import { Hono } from "hono";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import type { OutputFile } from "@pepz7/shared";

// .html sengaja tidak disajikan sebagai text/html: file ini ditulis LLM (bisa dipengaruhi
// prompt injection) dan origin :8787 punya akses ke API. UI membacanya via fetch sebagai teks.
const MIME: Record<string, string> = {
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".csv": "text/csv; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".js": "text/plain; charset=utf-8",
};

export const outputsRoute = new Hono()
  // GET /api/outputs — daftar file hasil kerja agen
  .get("/", (c) => {
    try {
      const files: OutputFile[] = fs
        .readdirSync(config.outputDir)
        .filter((f) => f !== ".gitkeep")
        .map((name) => {
          const stat = fs.statSync(path.join(config.outputDir, name));
          return {
            name,
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
          };
        })
        .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
      return c.json(files);
    } catch {
      return c.json([]);
    }
  })

  // GET /api/outputs/:name — baca isi file (teks)
  .get("/:name", (c) => {
    const name = path.basename(c.req.param("name")); // cegah path traversal
    const filePath = path.join(config.outputDir, name);
    if (!fs.existsSync(filePath)) {
      return c.json({ error: "File not found" }, 404);
    }
    const ext = path.extname(name).toLowerCase();
    const mime = MIME[ext] ?? "application/octet-stream";
    const content = fs.readFileSync(filePath);
    return new Response(content, {
      headers: { "Content-Type": mime, "X-Content-Type-Options": "nosniff" },
    });
  });
