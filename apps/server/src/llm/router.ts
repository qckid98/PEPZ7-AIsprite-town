import { AGENTS, AGENT_BY_ID } from "../agents/registry.js";
import { createOpenAIProvider } from "./openai.js";

// ============================================================
// Auto-routing dengan timeout + cache. Dipakai POST /api/tasks dan routine.
// Routine di-route ulang tiap interval dengan input identik → cache menghemat
// 1 panggilan LLM per tick setelah run pertama.
// ============================================================

const ROUTE_TIMEOUT_MS = 20_000;
const CACHE_LIMIT = 200;
const cache = new Map<string, string>(); // "title\0prompt" -> agentId (urutan insert = LRU)

export async function routeAgent(title: string, prompt: string): Promise<string> {
  const key = `${title}\u0000${prompt}`;
  const hit = cache.get(key);
  if (hit && AGENT_BY_ID.has(hit)) {
    cache.delete(key);
    cache.set(key, hit); // segarkan urutan LRU
    return hit;
  }

  const timeout = AbortSignal.timeout(ROUTE_TIMEOUT_MS); // tanpa batas ini POST /api/tasks bisa menggantung menit
  let agentId: string;
  try {
    agentId = (
      await createOpenAIProvider().routeTask({
        title,
        prompt,
        agents: AGENTS.map((a) => ({ id: a.id, name: a.name, role: a.role })),
        signal: timeout,
      })
    ).agentId;
  } catch (err) {
    if (timeout.aborted) throw new Error(`Routing timed out after ${ROUTE_TIMEOUT_MS / 1000}s`);
    throw err;
  }

  cache.set(key, agentId);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return agentId;
}
