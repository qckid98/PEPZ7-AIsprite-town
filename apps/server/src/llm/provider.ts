// ============================================================
// Interface provider LLM — implementasi: OpenAI.
// Tambah provider lain (Anthropic, Gemini) dengan mengikuti
// interface ini lalu daftarkan di orchestrator.
// ============================================================

import type { ChatMessage } from "@pepz7/shared";

export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface LLMResponse {
  text: string;
  toolCalls: ToolCall[];
}

export interface LLMProvider {
  /** Chat dengan streaming token (ke callback), kembalikan teks penuh. */
  streamChat(opts: {
    model: string;
    system: string;
    messages: ChatMessage[];
    onToken: (token: string) => void;
  }): Promise<string>;

  /** Chat dengan tool use (function calling) untuk eksekusi task. */
  runWithTools(opts: {
    model: string;
    system: string;
    prompt: string;
    tools: Array<{
      name: string;
      description: string;
      parameters: Record<string, unknown>;
      execute: (args: Record<string, unknown>) => Promise<string>;
    }>;
    maxIterations?: number;
    /** Dipanggil saat agen mulai berpikir / memakai tool (untuk label aktivitas live). */
    onActivity?: (label: string) => void;
  }): Promise<string>;

  /** Pilih agen paling tepat untuk sebuah task (auto-routing). */
  routeTask(opts: {
    title: string;
    prompt: string;
    agents: Array<{ id: string; name: string; role: string }>;
  }): Promise<{ agentId: string; reason: string }>;
}
