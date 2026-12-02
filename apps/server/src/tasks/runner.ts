import path from "node:path";
import { AGENT_BY_ID } from "../agents/registry.js";
import { resolveTools } from "../agents/executor.js";
import type { ToolDef } from "../agents/tools/types.js";
import { createOpenAIProvider } from "../llm/openai.js";
import { broadcast } from "../sse/stream.js";
import { aiConfigured } from "../config.js";
import type { Task, TaskStatus } from "@pepz7/shared";

// ============================================================
// Task runner — eksekusi satu task:
// update status → broadcast (agen jalan ke meja) → LLM + tools
// → kumpulkan output → approval (opsional) → selesai.
// ============================================================

interface Deps {
  updateTaskStatus: (
    id: string,
    status: TaskStatus,
    extra?: { result?: string; error?: string; outputFiles?: string[] }
  ) => void;
  getTask: (id: string) => Task | null;
}

const TASK_TIMEOUT_MS = 600_000; // 10 menit maksimal per task (wigolo search ~9 dtk/query)
const BUBBLE_INTERVAL_MS = 500; // bubble live teks: maks 2 update/dtk

/** Cuplikan teks assistant untuk bubble live: baris terakhir, maks 70 karakter dari belakang. */
export function preview(text: string): string {
  const line = text.trimEnd().split("\n").pop() ?? "";
  return `✍️ ${line.length > 70 ? `…${line.slice(-70)}` : line}`;
}

export async function runTask(taskId: string, deps: Deps) {
  const task = deps.getTask(taskId);
  if (!task) return;

  const agent = AGENT_BY_ID.get(task.agentId);
  if (!agent) {
    deps.updateTaskStatus(taskId, "failed", { error: `Unknown agent '${task.agentId}'` });
    return;
  }

  if (!aiConfigured()) {
    deps.updateTaskStatus(taskId, "failed", {
      error: "OPENAI_API_KEY is not configured on the server (.env)",
    });
    return;
  }

  // 1. Tandai running → frontend: agen jalan ke meja & ngetip.
  // result dikosongkan: hasil lama (sebelum revisi) tidak boleh tampil saat re-run.
  deps.updateTaskStatus(taskId, "running", { result: "" });
  broadcast({ type: "agent_status", agentId: agent.id, status: "working", task: task.title });

  const timeoutError = new Error(`Task "${task.title}" timed out after ${TASK_TIMEOUT_MS / 1000} seconds`);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), TASK_TIMEOUT_MS);

  try {
    const llm = createOpenAIProvider();
    // Atribusi file eksak: catat nama file yang benar-benar ditulis task ini.
    // (Snapshot direktori salah begitu beberapa task jalan paralel.)
    const written = new Set<string>();
    const tools = resolveTools(agent.tools).map((t): ToolDef =>
      t.name !== "writeFile"
        ? t
        : {
            ...t,
            execute: async (args, signal) => {
              const res = await t.execute(args, signal);
              if (res.startsWith("File saved")) written.add(path.basename(String(args.filename).trim()));
              return res;
            },
          }
    );

    const approvalNote = task.needsApproval
      ? "\n- The result will be REVIEWED by the user before finalizing — make sure the deliverable is neat & complete."
      : "";

    const system = `${agent.persona}

You are working on a real TASK. Rules:
- Finish it completely, do not ask back.
- Use the available tools when needed (webSearch, readUrl, writeFile).
- You MUST save the final deliverable with the writeFile tool.
- End with a brief summary (max 3 sentences) of what you produced.${approvalNote}`;

    let lastBubble = 0;
    const result = await llm.runWithTools({
      model: agent.model,
      system,
      prompt: `Task title: ${task.title}\n\nInstructions:\n${task.prompt}`,
      tools,
      signal: ac.signal, // timeout menghentikan stream + tool, bukan hanya Promise.race
      onActivity: (label) => broadcast({ type: "agent_activity", agentId: agent.id, label }),
      // Teks yang sedang ditulis agen → bubble live (bukan label statis "Thinking..." selama puluhan detik)
      onText: (text) => {
        const now = Date.now();
        if (now - lastBubble < BUBBLE_INTERVAL_MS) return;
        lastBubble = now;
        broadcast({ type: "agent_activity", agentId: agent.id, label: preview(text) });
      },
    });

    const outputFiles = [...written];

    // 2. Approval: tunggu user setujui dulu
    if (task.needsApproval) {
      deps.updateTaskStatus(taskId, "waiting_approval", { result, outputFiles });
      broadcast({
        type: "agent_status",
        agentId: agent.id,
        status: "chatting",
        task: "Waiting for approval...",
      });
      return; // selesai — approve/reject melanjutkan lewat route
    }

    deps.updateTaskStatus(taskId, "done", { result, outputFiles });
    broadcast({ type: "agent_status", agentId: agent.id, status: "idle", task: null });
  } catch (err) {
    const message = ac.signal.aborted
      ? timeoutError.message
      : err instanceof Error
        ? err.message
        : String(err);
    deps.updateTaskStatus(taskId, "failed", { error: message });
    broadcast({ type: "agent_status", agentId: agent.id, status: "failed", task: null });
  } finally {
    clearTimeout(timer);
  }
}
