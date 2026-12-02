import { Hono } from "hono";
import { stream } from "hono/streaming";
import { replayAfter, subscribeSSE } from "../sse/stream.js";
import { aiConfigured } from "../config.js";

// GET /api/events — SSE endpoint untuk semua event realtime
export const eventsRoute = new Hono().get("/", (c) => {
  // Header SSE eksplisit — penting agar proxy (Vite) tidak mem-buffer stream
  c.header("Content-Type", "text/event-stream");
  c.header("Cache-Control", "no-cache, no-transform");
  c.header("Connection", "keep-alive");
  c.header("X-Accel-Buffering", "no");

  return stream(c, async (s) => {
    // Komentar pembuka — memaksa header & byte pertama ter-flush ke klien
    await s.write(`: connected\n\n`);

    // Kirim info server segera setelah connect
    await s.write(
      `data: ${JSON.stringify({ type: "server_info", aiConfigured: aiConfigured() })}\n\n`
    );

    // Snapshot replay & subscribe berurutan tanpa await → tidak ada celah (event hilang/duplikat).
    // Tanpa header (klien baru) tidak ada replay — klien ambil state via REST.
    // ?since= dipakai klien yang reconnect dengan EventSource baru (lastEventId tidak diwarisi).
    const since = c.req.header("Last-Event-ID") ?? c.req.query("since");
    const missed = since === undefined ? [] : replayAfter(Number(since));
    const unsubscribe = subscribeSSE((data) => {
      void s.write(data);
    });
    // Event yang terlewat saat putus (EventSource mengirim Last-Event-ID saat reconnect)
    for (const data of missed) await s.write(data);

    // Keep-alive ping tiap 25 detik
    const ping = setInterval(() => {
      void s.write(`: ping\n\n`);
    }, 25000);

    // Tunggu sampai koneksi ditutup
    await new Promise<void>((resolve) => {
      s.onAbort(() => {
        clearInterval(ping);
        unsubscribe();
        resolve();
      });
    });
  });
});
