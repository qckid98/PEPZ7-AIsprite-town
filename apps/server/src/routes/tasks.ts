import { Hono } from "hono";
import { createTask, listTasks, approveTask, rejectTask } from "../tasks/queue.js";
import { AGENT_BY_ID, AGENTS } from "../agents/registry.js";
import { createOpenAIProvider } from "../llm/openai.js";
import { aiConfigured } from "../config.js";
import type { CreateTaskRequest, RejectTaskRequest } from "@pepz7/shared";

export const tasksRoute = new Hono()
  // GET /api/tasks — riwayat task
  .get("/", (c) => c.json(listTasks()))

  // POST /api/tasks — buat task baru (autoRoute opsional)
  .post("/", async (c) => {
    if (!aiConfigured()) {
      return c.json({ error: "OPENAI_API_KEY belum dikonfigurasi di server (.env)" }, 503);
    }
    const body = await c.req.json<CreateTaskRequest>();
    if (!body.title || !body.prompt) {
      return c.json({ error: "title dan prompt wajib diisi" }, 400);
    }

    let agentId = body.agentId;

    // Auto-routing: LLM memilih agen
    if (body.autoRoute || !agentId || agentId === "auto") {
      try {
        const llm = createOpenAIProvider();
        const routed = await llm.routeTask({
          title: body.title,
          prompt: body.prompt,
          agents: AGENTS.map((a) => ({ id: a.id, name: a.name, role: a.role })),
        });
        agentId = routed.agentId;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return c.json({ error: `Auto-routing gagal: ${message}` }, 500);
      }
    }

    if (!AGENT_BY_ID.has(agentId)) {
      return c.json({ error: `Agen '${agentId}' tidak dikenal` }, 404);
    }
    const task = createTask(agentId, body.title, body.prompt, body.needsApproval ?? false);
    return c.json(task, 201);
  });

export const taskActionRoute = new Hono()
  // POST /api/tasks/:id/approve — setujui hasil
  .post("/:id/approve", (c) => {
    const task = approveTask(c.req.param("id"));
    if (!task) return c.json({ error: "Task tidak ditemukan atau tidak menunggu approval" }, 404);
    return c.json(task);
  })

  // POST /api/tasks/:id/reject — tolak + kirim feedback revisi
  .post("/:id/reject", async (c) => {
    const body = await c.req.json<RejectTaskRequest>().catch(() => ({}) as RejectTaskRequest);
    const feedback = body.feedback ?? "Tolong perbaiki.";
    const task = rejectTask(c.req.param("id"), feedback);
    if (!task) return c.json({ error: "Task tidak ditemukan atau tidak menunggu approval" }, 404);
    return c.json(task);
  });
