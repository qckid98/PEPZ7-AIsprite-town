import { Hono } from "hono";
import {
  listRoutines,
  createRoutine,
  updateRoutine,
  deleteRoutine,
} from "../routines/store.js";
import { AGENT_BY_ID } from "../agents/registry.js";
import type { CreateRoutineRequest, UpdateRoutineRequest } from "@pepz7/shared";

const MIN_INTERVAL_MIN = 5;

// Validasi di batas kepercayaan: tipe dari c.req.json() hanya asumsi TypeScript.
// Interval non-numerik/terlalu kecil = routine jalan tiap tick (30 dtk) → biaya LLM.
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const okInterval = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= MIN_INTERVAL_MIN;

export const routinesRoute = new Hono()
  // GET /api/routines
  .get("/", (c) => c.json(listRoutines()))

  // POST /api/routines
  .post("/", async (c) => {
    const body = await c.req.json<CreateRoutineRequest>();
    if (!isStr(body.title) || !isStr(body.prompt) || !okInterval(body.intervalMinutes)) {
      return c.json(
        { error: `title, prompt, and intervalMinutes (number >= ${MIN_INTERVAL_MIN}) are required` },
        400
      );
    }
    if (body.agentId !== "auto" && !AGENT_BY_ID.has(body.agentId)) {
      return c.json({ error: `Unknown agent '${body.agentId}'` }, 404);
    }
    return c.json(createRoutine(body), 201);
  })

  // PATCH /api/routines/:id — toggle enabled / ubah interval
  .patch("/:id", async (c) => {
    const body = await c.req.json<UpdateRoutineRequest>();
    if (body.intervalMinutes !== undefined && !okInterval(body.intervalMinutes)) {
      return c.json({ error: `intervalMinutes must be a number >= ${MIN_INTERVAL_MIN}` }, 400);
    }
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
