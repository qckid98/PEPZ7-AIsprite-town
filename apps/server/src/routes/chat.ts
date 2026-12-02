import { Hono } from "hono";
import { chatWithAgent } from "../agents/orchestrator.js";
import type { ChatRequest } from "@pepz7/shared";

// POST /api/chat — terima pesan, respons streaming via SSE
export const chatRoute = new Hono().post("/", async (c) => {
  const body = await c.req.json<ChatRequest>();
  // Tipe divalidasi: tipe dari c.req.json() hanya asumsi TypeScript,
  // `message` non-string akan ditolak node:sqlite di saveMessage
  if (typeof body.agentId !== "string" || typeof body.message !== "string" || !body.message.trim()) {
    return c.json({ error: "agentId and message are required" }, 400);
  }
  // Jalankan async — respons dikirim via SSE. chatWithAgent menangani error-nya sendiri (chat_error).
  void chatWithAgent(body.agentId, body.message);
  return c.json({ ok: true });
});
