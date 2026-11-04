import { Hono } from "hono";
import {
  listRoutines,
  createRoutine,
  updateRoutine,
  deleteRoutine,
} from "../routines/store.js";
import { AGENT_BY_ID } from "../agents/registry.js";
import type { CreateRoutineRequest, UpdateRoutineRequest } from "@pepz7/shared";

export const routinesRoute = new Hono()
  // GET /api/routines
  .get("/", (c) => c.json(listRoutines()))

  // POST /api/routines
  .post("/", async (c) => {
    const body = await c.req.json<CreateRoutineRequest>();
    if (!body.title || !body.prompt || !body.intervalMinutes) {
      return c.json({ error: "title, prompt, and intervalMinutes are required" }, 400);
    }
    if (body.agentId !== "auto" && !AGENT_BY_ID.has(body.agentId)) {
      return c.json({ error: `Unknown agent '${body.agentId}'` }, 404);
    }
    if (body.intervalMinutes < 5) {
      return c.json({ error: "Minimum interval is 5 minutes" }, 400);
    }
    return c.json(createRoutine(body), 201);
  })

  // PATCH /api/routines/:id — toggle enabled / ubah interval
  .patch("/:id", async (c) => {
    const body = await c.req.json<UpdateRoutineRequest>();
    const routine = updateRoutine(c.req.param("id"), body);
    if (!routine) return c.json({ error: "Routine not found" }, 404);
    return c.json(routine);
  })

  // DELETE /api/routines/:id
  .delete("/:id", (c) => {
    if (!deleteRoutine(c.req.param("id"))) {
      return c.json({ error: "Routine not found" }, 404);
    }
    return c.json({ ok: true });
  });
