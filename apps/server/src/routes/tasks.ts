import { Hono } from "hono";
import { createTask, createTaskChain, listTasks, approveTask, rejectTask } from "../tasks/queue.js";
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
      return c.json({ error: "OPENAI_API_KEY is not configured on the server (.env)" }, 503);
    }
    const body = await c.req.json<CreateTaskRequest>();
    if (!body.title || !body.prompt) {
      return c.json({ error: "title and prompt are required" }, 400);
    }

    let agentId = body.agentId;

    // Team chain: beberapa agen berurutan
    const chain = (body.chain ?? []).filter((id) => AGENT_BY_ID.has(id) && id !== agentId);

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
        return c.json({ error: `Auto-routing failed: ${message}` }, 500);
      }
    }

    if (!AGENT_BY_ID.has(agentId)) {
      return c.json({ error: `Unknown agent '${agentId}'` }, 404);
    }
    if (chain.length > 0) {
      return c.json(createTaskChain([agentId, ...chain], body.title, body.prompt, body.needsApproval ?? false), 201);
    }
    const task = createTask(agentId, body.title, body.prompt, body.needsApproval ?? false);
    return c.json(task, 201);
  });

export const taskActionRoute = new Hono()
  // POST /api/tasks/:id/approve — setujui hasil
  .post("/:id/approve", (c) => {
    const task = approveTask(c.req.param("id"));
    if (!task) return c.json({ error: "Task not found or not awaiting approval" }, 404);
    return c.json(task);
  })

  // POST /api/tasks/:id/reject — reject + send revision feedback
  .post("/:id/reject", async (c) => {
    const body = await c.req.json<RejectTaskRequest>().catch(() => ({}) as RejectTaskRequest);
    const feedback = body.feedback ?? "Please fix this.";
    const task = rejectTask(c.req.param("id"), feedback);
    if (!task) return c.json({ error: "Task not found or not awaiting approval" }, 404);
    return c.json(task);
  });
