import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { config, aiConfigured } from "./config.js";
import { agentsRoute } from "./routes/agents.js";
import { chatRoute } from "./routes/chat.js";
import { tasksRoute, taskActionRoute } from "./routes/tasks.js";
import { eventsRoute } from "./routes/events.js";
import { outputsRoute } from "./routes/outputs.js";
import { routinesRoute } from "./routes/routines.js";
import { startRoutineScheduler } from "./routines/store.js";
import { recoverOrphanTasks } from "./tasks/queue.js";

const app = new Hono();

// Hanya origin Vite dev. Browser bicara same-origin lewat proxy, jadi ini murni
// menutup akses dari situs lain (task/routine bisa dibuat dari halaman arbitrer).
app.use("*", cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));

app.route("/api/agents", agentsRoute);
app.route("/api/chat", chatRoute);
app.route("/api/tasks", tasksRoute);
app.route("/api/tasks", taskActionRoute);
app.route("/api/events", eventsRoute);
app.route("/api/outputs", outputsRoute);
app.route("/api/routines", routinesRoute);

app.get("/api/health", (c) =>
  c.json({ ok: true, aiConfigured: aiConfigured(), port: config.port })
);

// Seatbelt: rejection yang lolos dari jalur fire-and-forget tidak boleh mematikan server
process.on("unhandledRejection", (err) => console.error("[server] unhandledRejection:", err));

function banner(port: number) {
  console.log(`\n🏢 PEPZ7 AI Sprite Town — server`);
  console.log(`   http://localhost:${port}`);
  console.log(
    aiConfigured()
      ? `   ✅ API key terdeteksi (model: ${config.openaiModel}${config.openaiBaseUrl ? `, provider: ${config.openaiBaseUrl}` : ", provider: OpenAI"})`
      : `   ⚠️  OPENAI_API_KEY is not set — chat fallback, tasks rejected.\n      Copy .env.example → .env then fill in your API key.`
  );
  console.log();
}

// Start dengan retry saat EADDRINUSE: saat tsx watch me-restart proses,
// instance lama kadang belum melepas port (Windows lambat membebaskan socket).
let currentServer: ReturnType<typeof serve> | null = null;

function start(attempt = 1) {
  const server = serve({ fetch: app.fetch, port: config.port }, () => {
    banner(config.port);
    currentServer = server;
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE" && attempt <= 15) {
      console.warn(`[server] port ${config.port} masih dipakai, coba lagi (${attempt}/15)...`);
      // Tutup server yang gagal sebelum coba lagi
      server.close(() => {
        setTimeout(() => start(attempt + 1), 1000);
      });
    } else {
      console.error("[server] gagal start:", err);
      process.exit(1);
    }
  });
}

// Graceful shutdown saat tsx watch mengirim sinyal restart.
// Didaftarkan sekali (bukan per retry) dan menutup server yang aktif.
function shutdown() {
  currentServer?.close(() => process.exit(0));
  // Paksa exit jika close lambat (SSE long-lived tidak pernah close sendiri)
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

// Task yang macet karena restart sebelumnya (queue in-memory) ditandai gagal
recoverOrphanTasks();

start();
startRoutineScheduler();
