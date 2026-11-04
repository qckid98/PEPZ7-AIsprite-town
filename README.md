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

## Assets

Place your pixel-art asset pack (e.g. LimeZu Modern Office) in:

```
apps/web/public/assets/sprites/
```

Until assets are available, the engine uses **procedural placeholders** (colored boxes & circles)
so the entire system can be tested end-to-end.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Run web + server in parallel |
| `pnpm dev:web` | Frontend only |
| `pnpm dev:server` | Backend only |
| `pnpm build` | Build everything |
