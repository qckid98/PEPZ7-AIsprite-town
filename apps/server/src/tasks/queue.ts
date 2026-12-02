import { db, reopenDb } from "../db/client.js";
import { config } from "../config.js";
import type { Task, TaskStatus } from "@pepz7/shared";
import { broadcast } from "../sse/stream.js";
import { runTask } from "./runner.js";
import { pickNextIndex } from "./scheduling.js";

// ============================================================
// Task queue — antrian in-memory + persist ke SQLite.
// Paralel antar agen (maks config.maxConcurrentTasks); agen yang sama serial.
// Dukung approval workflow: hasil bisa menunggu persetujuan user.
// ============================================================

let queue: string[] = [];
const active = new Set<string>(); // agentId yang sedang mengerjakan task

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

  const task = getTask(id)!;
  broadcast({ type: "task_update", task }); // task antre tampil di UI sejak dibuat (juga chain & routine)
  queue.push(id);
  pump();

  return task;
}

/** Saat boot: task yang macet karena restart (queue in-memory hilang) ditandai gagal.
 *  Sengaja tidak di-enqueue ulang — biaya LLM tak boleh jalan tanpa disengaja. */
export function recoverOrphanTasks() {
  const res = withDbRetry(() =>
    db.prepare(
      "UPDATE tasks SET status = 'failed', error = 'Server restarted before this task finished', finished_at = datetime('now') WHERE status IN ('queued', 'running')"
    ).run()
  );
  if (Number(res.changes) > 0) {
    console.warn(`[tasks] ${Number(res.changes)} task ditandai failed (terhenti oleh restart)`);
  }
}

/** Buat rantai task (agent team): agen 1 selesai → hasil diteruskan ke agen 2, dst.
 *  "Must be approved" hanya berlaku di hop TERAKHIR (deliverable akhir);
 *  hasil hop antara sudah terlihat di Task History. */
export function createTaskChain(
  agentIds: string[],
  title: string,
  prompt: string,
  needsApproval = false
): Task {
  const [first, ...rest] = agentIds;
  const task = createTask(first, title, prompt, false);
  chainPending.set(task.id, { remaining: rest, title, prompt, needsApproval });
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
    broadcast({ type: "agent_activity", agentId: finished.agentId, label: "👥 Team chain stopped — this step failed" });
    return;
  }
  const [next, ...rest] = chain.remaining;
  const files = finished.outputFiles ?? [];
  // Nama file disertakan agar agen berikutnya tahu deliverable sebelumnya (belum ada tool readFile)
  const filesNote = files.length
    ? `\n\n--- Files written by the previous agent (folder output/) ---\n${files.join("\n")}`
    : "";
  const handoffPrompt = `${chain.prompt}

--- Result from the previous agent ---
${finished.result}${filesNote}

--- Your turn ---
Continue this team task based on the result above. Add your expertise, then save the final deliverable with writeFile.`;
  const nextTask = createTask(next, chain.title, handoffPrompt, rest.length === 0 && chain.needsApproval);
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
      .prepare("SELECT * FROM tasks ORDER BY created_at DESC, rowid DESC LIMIT ?")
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
  // Masukkan kembali ke antrian dengan prompt yang diperbarui
  const revisedPrompt = `${task.prompt}\n\n--- Revision from user ---\n${feedback}`;
  withDbRetry(() =>
    db.prepare(
      "UPDATE tasks SET feedback = ?, status = 'queued', finished_at = NULL, prompt = ? WHERE id = ?"
    ).run(feedback, revisedPrompt, id)
  );
  const updated = getTask(id)!;
  broadcast({ type: "task_update", task: updated }); // UI lepas tombol Approve segera
  queue.push(id);
  pump();
  return updated;
}

/** Isi slot paralel: task antre pertama yang agennya sedang tidak sibuk. Sinkron, aman dipanggil dari mana saja. */
function pump() {
  while (active.size < config.maxConcurrentTasks) {
    const i = pickNextIndex(queue, (id) => getTask(id)?.agentId ?? null, active);
    if (i === -1) return;
    const [id] = queue.splice(i, 1);
    const agentId = getTask(id)!.agentId;
    active.add(agentId);
    void runOne(id, agentId);
  }
}

async function runOne(id: string, agentId: string) {
  try {
    await runTask(id, { updateTaskStatus, getTask });
  } catch (err) {
    // Jalur fire-and-forget (void runOne) — rejection tidak boleh lolos ke process
    console.error(`[tasks] task ${id} crashed:`, err);
  } finally {
    active.delete(agentId);
    pump();
  }
}
