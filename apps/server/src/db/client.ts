import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../config.js";

// ============================================================
// DB client — SQLite bawaan Node.js (node:sqlite).
// Retry saat database locked (umum saat restart cepat).
// ============================================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.outputDir, { recursive: true });

function openDb(): DatabaseSync {
  const db = new DatabaseSync(config.dbPath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA busy_timeout = 5000"); // tunggu 5 dtk jika locked
  return db;
}

export let db: DatabaseSync = openDb();

// Re-open jika locked (dipakai saat error "database is locked")
export function reopenDb() {
  try {
    db.close();
  } catch {
    /* abaikan */
  }
  db = openDb();
}

// Jalankan skema
const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf-8");
db.exec(schema);

// Migrasi ringan: tambah kolom baru jika DB lama belum punya
function ensureColumn(table: string, column: string, ddl: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}
ensureColumn("tasks", "needs_approval", "needs_approval INTEGER NOT NULL DEFAULT 0");
ensureColumn("tasks", "feedback", "feedback TEXT");
ensureColumn("tasks", "output_files", "output_files TEXT");

// ---- Messages ----

export function saveMessage(agentId: string, role: "user" | "assistant", content: string) {
  db.prepare("INSERT INTO messages (agent_id, role, content) VALUES (?, ?, ?)").run(
    agentId,
    role,
    content
  );
  // Simpan maksimal 50 pesan per agen (context LLM hanya pakai 20 terakhir)
  db.prepare(
    "DELETE FROM messages WHERE agent_id = ? AND id NOT IN (SELECT id FROM messages WHERE agent_id = ? ORDER BY id DESC LIMIT 50)"
  ).run(agentId, agentId);
}

export function getHistory(agentId: string, limit = 20) {
  const rows = db
    .prepare("SELECT role, content FROM messages WHERE agent_id = ? ORDER BY id DESC LIMIT ?")
    .all(agentId, limit) as unknown as Array<{ role: "user" | "assistant"; content: string }>;
  return rows.reverse();
}
