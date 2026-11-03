import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { config, aiConfigured } from "./config.js";
import { agentsRoute } from "./routes/agents.js";
import { chatRoute } from "./routes/chat.js";
import { tasksRoute } from "./routes/tasks.js";
import { eventsRoute } from "./routes/events.js";

const app = new Hono();

app.use("*", cors());

app.route("/api/agents", agentsRoute);
app.route("/api/chat", chatRoute);
app.route("/api/tasks", tasksRoute);
app.route("/api/events", eventsRoute);

app.get("/api/health", (c) =>
  c.json({ ok: true, aiConfigured: aiConfigured(), port: config.port })
);

function banner(port: number) {
  console.log(`\n🏢 PEPZ7 AI Sprite Town — server`);
  console.log(`   http://localhost:${port}`);
  console.log(
    aiConfigured()
      ? `   ✅ API key terdeteksi (model: ${config.openaiModel}${config.openaiBaseUrl ? `, provider: ${config.openaiBaseUrl}` : ", provider: OpenAI"})`
      : `   ⚠️  OPENAI_API_KEY belum diisi — chat fallback, task ditolak.\n      Salin .env.example → .env lalu isi API key-mu.`
  );
  console.log();
}

// Start dengan retry saat EADDRINUSE: saat tsx watch me-restart proses,
// instance lama kadang belum melepas port (Windows lambat membebaskan socket).
function start(attempt = 1) {
  const server = serve({ fetch: app.fetch, port: config.port }, () => banner(config.port));

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE" && attempt <= 15) {
      console.warn(`[server] port ${config.port} masih dipakai, coba lagi (${attempt}/15)...`);
      setTimeout(() => start(attempt + 1), 1000);
    } else {
      console.error("[server] gagal start:", err);
      process.exit(1);
    }
  });

  // Graceful shutdown saat tsx watch mengirim sinyal restart
  const shutdown = () => server.close(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start();
