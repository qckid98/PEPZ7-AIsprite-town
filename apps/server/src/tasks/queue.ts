import { db, reopenDb } from "../db/client.js";
import type { Task, TaskStatus } from "@pepz7/shared";
import { broadcast } from "../sse/stream.js";
import { runTask } from "./runner.js";

// ============================================================
// Task queue — antrian in-memory + persist ke SQLite.
// Satu task dieksekusi dalam satu waktu (single player).
// ============================================================

let queue: string[] = [];
let running = false;

// Retry operasi DB saat SQLite locked (umum saat restart cepat)
function withDbRetry<T>(fn: () => T, attempt = 1): T {
  try {
    return fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("locked") && attempt <= 5) {
      reopenDb();
      return withDbRetry(fn, attempt + 1);
    }
    throw err;
  }
}

interface TaskRow {
  id: string;
  agent_id: string;
  title: string;
  prompt: string;
  status: string;
  result: string | null;
  error: string | null;
  created_at: string;
  finished_at: string | null;
}

function rowToTask(r: TaskRow): Task {
  return {
    id: r.id,
    agentId: r.agent_id,
    title: r.title,
    prompt: r.prompt,
    status: r.status as TaskStatus,
    result: r.result,
    error: r.error,
    createdAt: r.created_at,
    finishedAt: r.finished_at,
  };
}

export function createTask(agentId: string, title: string, prompt: string): Task {
  const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  withDbRetry(() =>
    db.prepare(
      "INSERT INTO tasks (id, agent_id, title, prompt, status) VALUES (?, ?, ?, ?, 'queued')"
    ).run(id, agentId, title, prompt)
  );

  queue.push(id);
  void pump();

  return getTask(id)!;
}

export function getTask(id: string): Task | null {
  return withDbRetry(() => {
    const row = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as TaskRow | undefined;
    return row ? rowToTask(row) : null;
  });
}

export function listTasks(limit = 50): Task[] {
  return withDbRetry(() => {
    const rows = db
      .prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT ?")
      .all(limit) as unknown as TaskRow[];
    return rows.map(rowToTask);
  });
}

export function updateTaskStatus(
  id: string,
  status: TaskStatus,
  extra?: { result?: string; error?: string }
) {
  const finished = status === "done" || status === "failed";
  withDbRetry(() =>
    db.prepare(
      `UPDATE tasks SET status = ?, result = COALESCE(?, result), error = COALESCE(?, error),
       finished_at = CASE WHEN ? THEN datetime('now') ELSE finished_at END
       WHERE id = ?`
    ).run(status, extra?.result ?? null, extra?.error ?? null, finished ? 1 : 0, id)
  );

  const task = getTask(id);
  if (task) broadcast({ type: "task_update", task });
}

async function pump() {
  if (running) return;
  const nextId = queue.shift();
  if (!nextId) return;

  running = true;
  try {
    await runTask(nextId, { updateTaskStatus, getTask });
  } finally {
    running = false;
    if (queue.length > 0) void pump();
  }
}
