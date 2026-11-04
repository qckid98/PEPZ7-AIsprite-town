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
    "Save work results (documents, code, reports) to a file in the output folder. Always use this for the final task deliverable.",
  parameters: {
    type: "object",
    properties: {
      filename: { type: "string", description: "File name, e.g.: research-report.md" },
      content: { type: "string", description: "Full file content" },
    },
    required: ["filename", "content"],
  },
  async execute(args) {
    const filename = path.basename(String(args.filename)); // prevent path traversal
    const content = String(args.content);
    const filePath = path.join(config.outputDir, filename);
    fs.mkdirSync(config.outputDir, { recursive: true });
    fs.writeFileSync(filePath, content, "utf-8");
    return `File saved: output/${filename} (${content.length} characters)`;
  },
};
