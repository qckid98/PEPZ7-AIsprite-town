import { AGENT_BY_ID } from "../agents/registry.js";
import { resolveTools } from "../agents/executor.js";
import { createOpenAIProvider } from "../llm/openai.js";
import { broadcast } from "../sse/stream.js";
import { aiConfigured } from "../config.js";
import type { Task, TaskStatus } from "@pepz7/shared";

// ============================================================
// Task runner — eksekusi satu task:
// update status → broadcast (agen jalan ke meja) → LLM + tools
// → simpan hasil → broadcast selesai (agen berhenti).
// ============================================================

interface Deps {
  updateTaskStatus: (id: string, status: TaskStatus, extra?: { result?: string; error?: string }) => void;
  getTask: (id: string) => Task | null;
}

const TASK_TIMEOUT_MS = 300_000; // 5 menit maksimal per task

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout setelah ${ms / 1000} detik`)), ms)
    ),
  ]);
}

export async function runTask(taskId: string, deps: Deps) {
  const task = deps.getTask(taskId);
  if (!task) return;

  const agent = AGENT_BY_ID.get(task.agentId);
  if (!agent) {
    deps.updateTaskStatus(taskId, "failed", { error: `Agen '${task.agentId}' tidak dikenal` });
    return;
  }

  if (!aiConfigured()) {
    deps.updateTaskStatus(taskId, "failed", {
      error: "OPENAI_API_KEY belum dikonfigurasi di server (.env)",
    });
    return;
  }

  // 1. Tandai running → frontend: agen jalan ke meja & ngetik
  deps.updateTaskStatus(taskId, "running");
  broadcast({ type: "agent_status", agentId: agent.id, status: "working", task: task.title });

  try {
    const llm = createOpenAIProvider();
    const tools = resolveTools(agent.tools);

    const system = `${agent.persona}

Kamu sedang mengerjakan sebuah TASK nyata. Aturan:
- Kerjakan sampai tuntas, jangan bertanya balik.
- Gunakan tool yang tersedia bila perlu (webSearch, readUrl, writeFile).
- WAJIB simpan deliverable akhir dengan tool writeFile.
- Akhiri dengan ringkasan singkat (maks 3 kalimat) tentang apa yang kamu hasilkan.`;

    const result = await withTimeout(
      llm.runWithTools({
        model: agent.model,
        system,
        prompt: `Judul task: ${task.title}\n\nInstruksi:\n${task.prompt}`,
        tools,
      }),
      TASK_TIMEOUT_MS,
      `Task "${task.title}"`
    );

    deps.updateTaskStatus(taskId, "done", { result });
    broadcast({ type: "agent_status", agentId: agent.id, status: "idle", task: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    deps.updateTaskStatus(taskId, "failed", { error: message });
    broadcast({ type: "agent_status", agentId: agent.id, status: "failed", task: null });
  }
}
