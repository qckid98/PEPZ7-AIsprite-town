import { db, reopenDb } from "../db/client.js";
import type { Task, TaskStatus } from "@pepz7/shared";
import { broadcast } from "../sse/stream.js";
import { runTask } from "./runner.js";

// ============================================================
// Task queue — antrian in-memory + persist ke SQLite.
// Satu task dieksekusi dalam satu waktu (single player).
// Dukung approval workflow: hasil bisa menunggu persetujuan user.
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
  needs_approval: number;
  feedback: string | null;
  output_files: string | null;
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
    needsApproval: r.needs_approval === 1,
    feedback: r.feedback,
    outputFiles: r.output_files ? (JSON.parse(r.output_files) as string[]) : [],
    createdAt: r.created_at,
    finishedAt: r.finished_at,
  };
}

export function createTask(
  agentId: string,
  title: string,
  prompt: string,
  needsApproval = false
): Task {
  const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  withDbRetry(() =>
    db.prepare(
      "INSERT INTO tasks (id, agent_id, title, prompt, status, needs_approval) VALUES (?, ?, ?, ?, 'queued', ?)"
    ).run(id, agentId, title, prompt, needsApproval ? 1 : 0)
  );

  queue.push(id);
  void pump();

  return getTask(id)!;
}

/** Buat rantai task (agent team): agen 1 selesai → hasil diteruskan ke agen 2, dst. */
export function createTaskChain(
  agentIds: string[],
  title: string,
  prompt: string,
  needsApproval = false
): Task {
  const [first, ...rest] = agentIds;
  const task = createTask(first, title, prompt, needsApproval);
  if (rest.length > 0) {
    chainPending.set(task.id, { remaining: rest, title, prompt, needsApproval });
  }
  return task;
}

// Antrian chain: taskId -> sisa agen
const chainPending = new Map<
  string,
  { remaining: string[]; title: string; prompt: string; needsApproval: boolean }
>();

/** Dipanggil saat task selesai — lanjutkan ke agen berikutnya bila ada chain. */
function continueChain(finished: Task) {
  const chain = chainPending.get(finished.id);
  if (!chain) return;
  if (finished.status !== "done" || !finished.result) {
    chainPending.delete(finished.id);
    return;
  }
  const [next, ...rest] = chain.remaining;
  const handoffPrompt = `${chain.prompt}

--- Result from the previous agent ---
${finished.result}

--- Your turn ---
Continue this team task based on the result above. Add your expertise, then save the final deliverable with writeFile.`;
  const nextTask = createTask(next, chain.title, handoffPrompt, chain.needsApproval);
  chainPending.delete(finished.id);
  if (rest.length > 0) chainPending.set(nextTask.id, { ...chain, remaining: rest });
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
  extra?: { result?: string; error?: string; outputFiles?: string[] }
) {
  const finished = status === "done" || status === "failed";
  withDbRetry(() =>
    db.prepare(
      `UPDATE tasks SET status = ?, result = COALESCE(?, result), error = COALESCE(?, error),
       output_files = COALESCE(?, output_files),
       finished_at = CASE WHEN ? THEN datetime('now') ELSE finished_at END
       WHERE id = ?`
    ).run(
      status,
      extra?.result ?? null,
      extra?.error ?? null,
      extra?.outputFiles ? JSON.stringify(extra.outputFiles) : null,
      finished ? 1 : 0,
      id
    )
  );

  const task = getTask(id);
  if (task) {
    broadcast({ type: "task_update", task });
    if (status === "done" || status === "failed") continueChain(task);
  }
}

// ---- Approval workflow ----

export function approveTask(id: string): Task | null {
  const task = getTask(id);
  if (!task || task.status !== "waiting_approval") return null;
  updateTaskStatus(id, "done");
  return getTask(id);
}

export function rejectTask(id: string, feedback: string): Task | null {
  const task = getTask(id);
  if (!task || task.status !== "waiting_approval") return null;
  withDbRetry(() =>
    db.prepare("UPDATE tasks SET feedback = ?, status = 'queued', finished_at = NULL WHERE id = ?").run(
      feedback,
      id
    )
  );
  // Masukkan kembali ke antrian dengan prompt yang diperbarui
  const updated = getTask(id)!;
  const revisedPrompt = `${updated.prompt}\n\n--- Revision from user ---\n${feedback}`;
  withDbRetry(() => db.prepare("UPDATE tasks SET prompt = ? WHERE id = ?").run(revisedPrompt, id));
  queue.push(id);
  void pump();
  return getTask(id);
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
