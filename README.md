# PEPZ7 AI Sprite Town 🏢

Virtual office isometrik **pixel-art** berisi agen AI yang **beneran bekerja** (powered by OpenAI).
Klik agen untuk chat, assign task lewat Ruang Kendali, dan lihat mereka jalan ke meja lalu mengetik sampai tugas selesai.

## Stack

| Layer | Teknologi |
|---|---|
| Frontend | Vite + React + TypeScript + PixiJS (WebGL) + Zustand + Tailwind |
| Gerak agen | Tween via Pixi ticker + EasyStar.js (A* pathfinding) |
| Backend | Node.js + Hono + SSE (streaming chat & status) |
| LLM | OpenAI API (gpt-4o / gpt-4o-mini) + function calling — mendukung provider OpenAI-compatible via `OPENAI_BASE_URL` (OpenRouter, DeepSeek, dll) |
| DB | SQLite (`node:sqlite` bawaan Node 24 — tanpa native module) |

## Quick Start

```bash
# 1. Install
pnpm install

# 2. Isi API key
cp .env.example .env   # lalu isi OPENAI_API_KEY

# 3. Jalankan web + server bersamaan
pnpm dev
```

- Web: http://localhost:5173
- Server: http://localhost:8787

> Tanpa `OPENAI_API_KEY` aplikasi tetap jalan — agen berkeliaran normal,
> tapi chat akan membalas pesan fallback dan task akan ditolak.

## Struktur

```
apps/
  web/       # React + PixiJS (render kantor, agen, UI)
  server/    # Hono + OpenAI + task queue + SQLite
packages/
  shared/    # Tipe bersama (Agent, Task, event SSE)
```

## Asset

Letakkan asset pack pixel-art (mis. LimeZu Modern Office) di:

```
apps/web/public/assets/sprites/
```

Selama asset belum ada, engine memakai **placeholder prosedural** (kotak & lingkaran berwarna)
sehingga seluruh sistem sudah bisa dites end-to-end.

## Scripts

| Perintah | Fungsi |
|---|---|
| `pnpm dev` | Jalankan web + server paralel |
| `pnpm dev:web` | Frontend saja |
| `pnpm dev:server` | Backend saja |
| `pnpm build` | Build semua |
