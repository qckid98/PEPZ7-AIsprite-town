// ============================================================
// Interface provider LLM — implementasi: OpenAI.
// Tambah provider lain (Anthropic, Gemini) dengan mengikuti
// interface ini lalu daftarkan di orchestrator.
// ============================================================

import type { ChatMessage } from "@pepz7/shared";

export interface LLMProvider {
  /** Chat dengan streaming token (ke callback), kembalikan teks penuh. */
  streamChat(opts: {
    model: string;
    system: string;
    messages: ChatMessage[];
    onToken: (token: string) => void;
    /** Abort → request/stream dihentikan di sisi provider (dipakai saat timeout). */
    signal?: AbortSignal;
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
      execute: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<string>;
    }>;
    maxIterations?: number;
    signal?: AbortSignal;
    /** Dipanggil saat agen mulai berpikir / memakai tool (untuk label aktivitas live). */
    onActivity?: (label: string) => void;
    /** Teks parsial assistant sejauh ini (throttle ada di caller). */
    onText?: (text: string) => void;
  }): Promise<string>;

  /** Pilih agen paling tepat untuk sebuah task (auto-routing). */
  routeTask(opts: {
    title: string;
    prompt: string;
    agents: Array<{ id: string; name: string; role: string }>;
    /** Abort = batas waktu routing. */
    signal?: AbortSignal;
  }): Promise<{ agentId: string; reason: string }>;
}
