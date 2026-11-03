import { Hono } from "hono";
import { AGENTS } from "../agents/registry.js";
import type { AgentInfo } from "@pepz7/shared";

// GET /api/agents — daftar agen untuk spawn di frontend
export const agentsRoute = new Hono().get("/", (c) => {
  const infos: AgentInfo[] = AGENTS.map((a) => ({
    id: a.id,
    name: a.name,
    role: a.role,
    room: a.room,
    color: a.color,
    model: a.model,
    status: "idle",
    currentTask: null,
  }));
  return c.json(infos);
});
