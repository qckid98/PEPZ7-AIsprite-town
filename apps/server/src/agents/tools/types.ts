// ---- Definisi tool yang tersedia untuk agen ----

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
  /** signal = abort task (timeout); tool yang melakukan I/O jaringan harus menghormatinya */
  execute: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<string>;
}
