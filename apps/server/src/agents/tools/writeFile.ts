import fs from "node:fs";
import path from "node:path";
import type { ToolDef } from "./types.js";
import { config } from "../../config.js";

// ============================================================
// Tool: writeFile — simpan hasil kerja agen ke output/.
// Path dibatasi di dalam folder output/ (keamanan).
// ============================================================

export const writeFileTool: ToolDef = {
  name: "writeFile",
  description:
    "Simpan hasil kerja (dokumen, kode, laporan) ke file di folder output. Selalu gunakan ini untuk deliverable akhir task.",
  parameters: {
    type: "object",
    properties: {
      filename: { type: "string", description: "Nama file, mis: laporan-riset.md" },
      content: { type: "string", description: "Isi file lengkap" },
    },
    required: ["filename", "content"],
  },
  async execute(args) {
    const filename = path.basename(String(args.filename)); // cegah path traversal
    const content = String(args.content);
    const filePath = path.join(config.outputDir, filename);
    fs.mkdirSync(config.outputDir, { recursive: true });
    fs.writeFileSync(filePath, content, "utf-8");
    return `File tersimpan: output/${filename} (${content.length} karakter)`;
  },
};
