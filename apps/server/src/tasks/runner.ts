import fs from "node:fs";
import path from "node:path";
import { AGENT_BY_ID } from "../agents/registry.js";
import { resolveTools } from "../agents/executor.js";
import { createOpenAIProvider } from "../llm/openai.js";
import { broadcast } from "../sse/stream.js";
import { aiConfigured, config } from "../config.js";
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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000} seconds`)), ms)
    ),
  ]);
}

// Daftar file output SEBELUM task jalan (untuk deteksi file baru)
function snapshotOutputDir(): Set<string> {
  try {
    return new Set(fs.readdirSync(config.outputDir));
  } catch {
    return new Set();
  }
}

function diffOutputFiles(before: Set<string>): string[] {
  try {
    return fs.readdirSync(config.outputDir).filter((f) => !before.has(f) && f !== ".gitkeep");
  } catch {
    return [];
  }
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

  // 1. Tandai running → frontend: agen jalan ke meja & ngetik
  deps.updateTaskStatus(taskId, "running");
  broadcast({ type: "agent_status", agentId: agent.id, status: "working", task: task.title });

  const beforeFiles = snapshotOutputDir();

  try {
    const llm = createOpenAIProvider();
    const tools = resolveTools(agent.tools);

    const approvalNote = task.needsApproval
      ? "\n- The result will be REVIEWED by the user before finalizing — make sure the deliverable is neat & complete."
      : "";

    const system = `${agent.persona}

You are working on a real TASK. Rules:
- Finish it completely, do not ask back.
- Use the available tools when needed (webSearch, readUrl, writeFile).
- You MUST save the final deliverable with the writeFile tool.
- End with a brief summary (max 3 sentences) of what you produced.${approvalNote}`;

    const result = await withTimeout(
      llm.runWithTools({
        model: agent.model,
        system,
        prompt: `Task title: ${task.title}\n\nInstructions:\n${task.prompt}`,
        tools,
        onActivity: (label) => broadcast({ type: "agent_activity", agentId: agent.id, label }),
      }),
      TASK_TIMEOUT_MS,
      `Task "${task.title}"`
    );

    const outputFiles = diffOutputFiles(beforeFiles);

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
    const message = err instanceof Error ? err.message : String(err);
    deps.updateTaskStatus(taskId, "failed", { error: message });
    broadcast({ type: "agent_status", agentId: agent.id, status: "failed", task: null });
  }
}
