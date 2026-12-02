import { db } from "../db/client.js";
import type { Routine, CreateRoutineRequest, UpdateRoutineRequest } from "@pepz7/shared";
import { broadcast } from "../sse/stream.js";
import { createTask } from "../tasks/queue.js";
import { routeAgent } from "../llm/router.js";
import { AGENT_BY_ID } from "../agents/registry.js";
import { aiConfigured } from "../config.js";

// ============================================================
// Routines — task terjadwal per agen.
// Scheduler cek tiap 30 detik; routine yang due dijadwalkan
// sebagai task biasa lewat queue.
// ============================================================

interface RoutineRow {
  id: string;
  agent_id: string;
  title: string;
  prompt: string;
  interval_minutes: number;
  enabled: number;
  last_run_at: string | null;
  created_at: string;
}

function rowToRoutine(r: RoutineRow): Routine {
  return {
    id: r.id,
    agentId: r.agent_id,
    title: r.title,
    prompt: r.prompt,
    intervalMinutes: r.interval_minutes,
    enabled: r.enabled === 1,
    lastRunAt: r.last_run_at,
    createdAt: r.created_at,
  };
}

export function listRoutines(): Routine[] {
  const rows = db.prepare("SELECT * FROM routines ORDER BY created_at DESC").all() as unknown as RoutineRow[];
  return rows.map(rowToRoutine);
}

export function createRoutine(body: CreateRoutineRequest): Routine {
  const id = `routine_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(
    "INSERT INTO routines (id, agent_id, title, prompt, interval_minutes) VALUES (?, ?, ?, ?, ?)"
  ).run(id, body.agentId, body.title, body.prompt, body.intervalMinutes);
  const routine = getRoutine(id)!;
  broadcast({ type: "routine_update", routine });
  return routine;
}

export function getRoutine(id: string): Routine | null {
  const row = db.prepare("SELECT * FROM routines WHERE id = ?").get(id) as RoutineRow | undefined;
  return row ? rowToRoutine(row) : null;
}

export function updateRoutine(id: string, patch: UpdateRoutineRequest): Routine | null {
  const existing = getRoutine(id);
  if (!existing) return null;
  db.prepare("UPDATE routines SET enabled = ?, interval_minutes = ? WHERE id = ?").run(
    patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : existing.enabled ? 1 : 0,
    patch.intervalMinutes ?? existing.intervalMinutes,
    id
  );
  const updated = getRoutine(id)!;
  broadcast({ type: "routine_update", routine: updated });
  return updated;
}

export function deleteRoutine(id: string): boolean {
  const res = db.prepare("DELETE FROM routines WHERE id = ?").run(id);
  if (res.changes > 0) broadcast({ type: "routine_deleted", id });
  return res.changes > 0;
}

// ---- Scheduler ----

const TICK_MS = 30_000;
let timer: ReturnType<typeof setInterval> | null = null;

export function startRoutineScheduler() {
  if (timer) return;
  // .catch: tick berjalan tanpa await (setInterval) — error DB/routing tidak boleh jadi unhandled rejection
  timer = setInterval(
    () => void tick().catch((err) => console.error("[routines] tick gagal:", err)),
    TICK_MS
  );
  console.log("[routines] scheduler aktif (tick 30s)");
}

async function tick() {
  if (!aiConfigured()) return;
  const rows = db
    .prepare("SELECT * FROM routines WHERE enabled = 1")
    .all() as unknown as RoutineRow[];

  const now = Date.now();
  const busy = db.prepare("SELECT 1 FROM tasks WHERE title = ? AND status IN ('queued', 'running') LIMIT 1");
  const due = rows.filter((row) => {
    const last = row.last_run_at ? new Date(row.last_run_at + "Z").getTime() : 0;
    return now - last >= row.interval_minutes * 60_000;
  });

  // Routine berbeda di-route paralel; satu routine gagal tidak memblok yang lain
  await Promise.allSettled(
    due.map(async (row) => {
      const title = `⏰ ${row.title}`;
      // Run sebelumnya masih antre/jalan → lewati (last_run_at belum diubah, dicoba lagi tick berikutnya)
      if (busy.get(title)) return;

      // Tandai dulu agar tidak double-run saat tick berikutnya
      db.prepare("UPDATE routines SET last_run_at = datetime('now') WHERE id = ?").run(row.id);

      try {
        const agentId =
          row.agent_id === "auto" || !AGENT_BY_ID.has(row.agent_id)
            ? await routeAgent(row.title, row.prompt)
            : row.agent_id;
        createTask(agentId, title, row.prompt);
        console.log(`[routines] ${row.id} → task untuk ${agentId}`);
      } catch (err) {
        console.error(`[routines] gagal menjalankan ${row.id}:`, err);
      }
    })
  );
}
