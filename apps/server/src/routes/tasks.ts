import { Hono } from "hono";
import { createTask, createTaskChain, listTasks, approveTask, rejectTask } from "../tasks/queue.js";
import { AGENT_BY_ID } from "../agents/registry.js";
import { routeAgent } from "../llm/router.js";
import { aiConfigured } from "../config.js";
import type { CreateTaskRequest, RejectTaskRequest } from "@pepz7/shared";

// Validasi di batas kepercayaan: tipe dari c.req.json() hanya asumsi TypeScript
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

export const tasksRoute = new Hono()
  // GET /api/tasks — riwayat task
  .get("/", (c) => c.json(listTasks()))

  // POST /api/tasks — buat task baru (autoRoute opsional)
  .post("/", async (c) => {
    if (!aiConfigured()) {
      return c.json({ error: "OPENAI_API_KEY is not configured on the server (.env)" }, 503);
    }
    const body = await c.req.json<CreateTaskRequest>();
    if (!isStr(body.title) || !isStr(body.prompt)) {
      return c.json({ error: "title and prompt are required" }, 400);
    }

    let agentId = body.agentId;

    // Auto-routing: LLM memilih agen (timeout + cache di router.ts)
    if (body.autoRoute || !agentId || agentId === "auto") {
      try {
        agentId = await routeAgent(body.title, body.prompt);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return c.json({ error: `Auto-routing failed: ${message}` }, 500);
      }
    }

    if (!AGENT_BY_ID.has(agentId)) {
      return c.json({ error: `Unknown agent '${agentId}'` }, 404);
    }

    // Team chain: difilter SETELAH routing agar agen terpilih tidak muncul dua kali
    const chain = Array.isArray(body.chain)
      ? body.chain.filter((id) => AGENT_BY_ID.has(id) && id !== agentId)
      : [];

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
    const feedback = typeof body.feedback === "string" && body.feedback.trim() ? body.feedback : "Please fix this.";
    const task = rejectTask(c.req.param("id"), feedback);
    if (!task) return c.json({ error: "Task not found or not awaiting approval" }, 404);
    return c.json(task);
  });
