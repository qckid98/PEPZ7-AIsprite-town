import { Hono } from "hono";
import { chatWithAgent } from "../agents/orchestrator.js";
import type { ChatRequest } from "@pepz7/shared";

// POST /api/chat — terima pesan, respons streaming via SSE
export const chatRoute = new Hono().post("/", async (c) => {
  const body = await c.req.json<ChatRequest>();
  if (!body.agentId || !body.message) {
    return c.json({ error: "agentId and message are required" }, 400);
  }
  // Jalankan async — respons dikirim via SSE
  void chatWithAgent(body.agentId, body.message);
  return c.json({ ok: true });
});
