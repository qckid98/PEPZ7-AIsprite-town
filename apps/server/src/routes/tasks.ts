import { Hono } from "hono";
import { createTask, listTasks } from "../tasks/queue.js";
import { AGENT_BY_ID } from "../agents/registry.js";
import { aiConfigured } from "../config.js";
import type { CreateTaskRequest } from "@pepz7/shared";

export const tasksRoute = new Hono()
  // GET /api/tasks — riwayat task
  .get("/", (c) => c.json(listTasks()))

  // POST /api/tasks — buat task baru (masuk antrian)
  .post("/", async (c) => {
    if (!aiConfigured()) {
      return c.json({ error: "OPENAI_API_KEY belum dikonfigurasi di server (.env)" }, 503);
    }
    const body = await c.req.json<CreateTaskRequest>();
    if (!body.agentId || !body.title || !body.prompt) {
      return c.json({ error: "agentId, title, dan prompt wajib diisi" }, 400);
    }
    if (!AGENT_BY_ID.has(body.agentId)) {
      return c.json({ error: `Agen '${body.agentId}' tidak dikenal` }, 404);
    }
    const task = createTask(body.agentId, body.title, body.prompt);
    return c.json(task, 201);
  });
