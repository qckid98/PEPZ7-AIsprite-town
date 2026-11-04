import { Hono } from "hono";
import { createOpenAIProvider } from "../llm/openai.js";
import { AGENTS } from "../agents/registry.js";
import { aiConfigured } from "../config.js";
import type { RouteRequest, RouteResponse } from "@pepz7/shared";

// POST /api/route — LLM memilih agen paling tepat untuk sebuah task
export const routeRoute = new Hono().post("/", async (c) => {
  if (!aiConfigured()) {
    return c.json({ error: "OPENAI_API_KEY belum dikonfigurasi" }, 503);
  }

  const body = await c.req.json<RouteRequest>();
  if (!body.title || !body.prompt) {
    return c.json({ error: "title dan prompt wajib diisi" }, 400);
  }

  try {
    const llm = createOpenAIProvider();
    const result = await llm.routeTask({
      title: body.title,
      prompt: body.prompt,
      agents: AGENTS.map((a) => ({ id: a.id, name: a.name, role: a.role })),
    });
    const response: RouteResponse = { agentId: result.agentId, reason: result.reason };
    return c.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: `Routing gagal: ${message}` }, 500);
  }
});
