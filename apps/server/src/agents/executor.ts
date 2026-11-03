import type { ToolDef } from "./tools/types.js";
import { webSearchTool } from "./tools/webSearch.js";
import { readUrlTool } from "./tools/readUrl.js";
import { writeFileTool } from "./tools/writeFile.js";
import type { ToolName } from "./registry.js";

const ALL_TOOLS: Record<ToolName, ToolDef> = {
  webSearch: webSearchTool,
  readUrl: readUrlTool,
  writeFile: writeFileTool,
};

export function resolveTools(names: ToolName[]): ToolDef[] {
  return names.map((n) => ALL_TOOLS[n]).filter(Boolean);
}
