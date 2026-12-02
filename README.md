# PEPZ7 AI Sprite Town 🏢

An isometric **pixel-art** virtual office populated by AI agents that **actually work** (powered by OpenAI).
Click an agent to chat, assign tasks via the Control Room, and watch them walk to their desks and type until the job is done.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Vite + React + TypeScript + PixiJS (WebGL) + Zustand + Tailwind |
| Agent movement | Tween via Pixi ticker + EasyStar.js (A* pathfinding) |
| Backend | Node.js + Hono + SSE (chat & status streaming) |
| LLM | OpenAI API (gpt-4o / gpt-4o-mini) + function calling — supports OpenAI-compatible providers via `OPENAI_BASE_URL` (OpenRouter, DeepSeek, etc.) |
| DB | SQLite (`node:sqlite` built into Node 24 — no native modules) |

## Quick Start

```bash
# 1. Install
pnpm install

# 2. Set your API key
cp .env.example .env   # then fill in OPENAI_API_KEY

# 3. Run web + server together
pnpm dev
```

- Web: http://localhost:5173
- Server: http://localhost:8787

> Without `OPENAI_API_KEY` the app still runs — agents wander around normally,
> but chat will reply with fallback messages and tasks will be rejected.

## Structure

```
apps/
  web/       # React + PixiJS (office render, agents, UI)
  server/    # Hono + OpenAI + task queue + SQLite
packages/
  shared/    # Shared types (Agent, Task, SSE events)
```

## Notes

- **Node >= 22.13** required (`node:sqlite`); tested on Node 24.
- Agents and rooms are drawn with **procedural placeholders** (no asset pack is loaded yet).
- Chat history lives server-side (last 50 messages per agent, used as LLM context); the chat panel itself resets on reload.
- Routines run right after creation, then every `interval` minutes counted from the **start** of each run (minimum 5).
- Task queue is in-memory: tasks run in parallel across agents (same agent stays serial, `MAX_CONCURRENT_TASKS` slots, default 3); tasks still queued/running after a server restart are marked `failed`, never re-run automatically.
- LLM calls retry once-layer with full-jitter backoff and honour `Retry-After`; tool calls within one turn run in parallel.
- SSE events carry an `id`; on reconnect the client asks for a replay (`?since=`), anything older is recovered through a REST resync.
- Team chains ("Result must be approved") ask for approval on the last hop only; intermediate results are visible in Task History.
- Task output goes to `apps/server/output/`. The `readUrl` tool refuses localhost/private-network addresses and does not follow redirects.
- `/api` is CORS-restricted to the Vite dev origin; the browser talks to the server through the Vite proxy.
- Checks: `pnpm build` (type-checks the server, builds the web), `pnpm --filter @pepz7/server run selfcheck`, `pnpm --filter @pepz7/web run selfcheck`.
- Camera: wheel zoom eases toward the cursor, panning glides with inertia and is clamped to the map; agents walk straight lines (path smoothing) with ease-in/out and are depth-sorted per frame.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Run web + server in parallel |
| `pnpm dev:web` | Frontend only |
| `pnpm dev:server` | Backend only |
| `pnpm build` | Type-check server + build web |
| `pnpm --filter @pepz7/server run selfcheck` | Assert-based checks for server logic |
| `pnpm --filter @pepz7/web run selfcheck` | Assert-based checks for web path logic |
