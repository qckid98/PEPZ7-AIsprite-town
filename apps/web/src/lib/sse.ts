import type { ServerEvent, Task } from "@pepz7/shared";
import { api } from "./api";
import { useOfficeStore } from "../store/officeStore";
import { useChatStore } from "../store/chatStore";
import { playTaskDone, playApprovalNeeded, playTaskFailed } from "./sound";

// ============================================================
// SSE client — subscribe /api/events, teruskan ke store & scene.
// Reconnect otomatis dengan backoff; event yang terlewat diputar
// ulang server (Last-Event-ID / ?since=), sisanya resync via REST.
// ============================================================

let es: EventSource | null = null;
let lastEventId: string | undefined; // id event terakhir yang diterima (untuk replay saat reconnect)
let reconnectDelay = 1000;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

// Teks parsial per agen. Token ditabung lalu di-flush ke store maks 1× per frame
// (1 render + parse markdown per frame, bukan per token).
const chatBuffer = new Map<string, string>();
const chatDirty = new Set<string>();
let flushQueued = false;

export function connectSSE() {
  if (es) return;
  open();
}

function open() {
  console.info("[sse] opening /api/events ...");
  // EventSource baru tidak mewarisi lastEventId (tidak ada di API) → kirim sebagai query agar event terlewat diputar ulang
  es = new EventSource(lastEventId ? `/api/events?since=${encodeURIComponent(lastEventId)}` : "/api/events");

  es.onopen = () => {
    console.info("[sse] connected ✅");
    reconnectDelay = 1000; // reset backoff
    void resync();
  };

  es.onmessage = (e) => {
    if (e.lastEventId) lastEventId = e.lastEventId;
    let ev: ServerEvent;
    try {
      ev = JSON.parse(e.data);
    } catch {
      return;
    }
    handleEvent(ev);
  };

  es.onerror = () => {
    console.warn(`[sse] disconnected — reconnecting in ${reconnectDelay / 1000}s...`);
    es?.close();
    es = null;
    reconnectTimer = setTimeout(open, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 15000); // backoff maks 15 dtk
  };
}

/** Setelah (re)connect: state yang tak bisa diputar ulang diambil ulang via REST. */
async function resync() {
  try {
    const health = await fetch("/api/health");
    if (health.ok) {
      const data = (await health.json()) as { aiConfigured: boolean };
      useOfficeStore.getState().setAiConfigured(data.aiConfigured);
    }
    const tasks = await api.tasks();
    useOfficeStore.getState().setTasks(tasks);
    reconcileAgents(tasks);
  } catch {
    /* backend sedang down — dicoba lagi saat SSE pulih */
  }
}

/** Saat putus, `chat_done` / `agent_status` bisa hilang (server restart) →
 *  "typing..." tidak boleh menggantung dan status agen mengikuti task `running` yang sebenarnya. */
export function reconcileAgents(tasks: Task[]) {
  const office = useOfficeStore.getState();
  const chat = useChatStore.getState();
  const running = new Map(tasks.filter((t) => t.status === "running").map((t) => [t.agentId, t.title]));
  for (const [id, entry] of office.agents) {
    if (chat.sending.has(id)) {
      chatBuffer.delete(id);
      chat.clearStream(id);
      chat.setSending(id, false);
    }
    const title = running.get(id);
    const status = entry.info.status;
    if (title !== undefined && status !== "working") {
      office.setAgentStatus(id, "working");
      office.scene?.agentStartWorking(id, title);
    } else if (title === undefined && (status === "working" || status === "chatting")) {
      office.setAgentStatus(id, "idle");
      if (status === "working") office.scene?.agentStopWorking(id, false);
    }
  }
}

function handleEvent(ev: ServerEvent) {
  const office = useOfficeStore.getState();
  const chat = useChatStore.getState();
  const scene = office.scene;

  switch (ev.type) {
    case "server_info":
      office.setAiConfigured(ev.aiConfigured);
      break;

    case "agent_status":
      office.setAgentStatus(ev.agentId, ev.status);
      if (ev.status === "working") scene?.agentStartWorking(ev.agentId, ev.task ?? undefined);
      break;

    case "agent_activity":
      scene?.agentChatBubble(ev.agentId, ev.label);
      break;

    case "task_update": {
      office.upsertTask(ev.task);
      if (ev.task.status === "done") {
        scene?.agentStopWorking(ev.task.agentId, true);
        playTaskDone();
      }
      if (ev.task.status === "failed") {
        scene?.agentStopWorking(ev.task.agentId, false);
        playTaskFailed();
      }
      if (ev.task.status === "waiting_approval") {
        scene?.agentChatBubble(ev.task.agentId, "❓ Result ready — waiting for your approval!");
        playApprovalNeeded();
      }
      break;
    }

    case "routine_update":
      office.upsertRoutine(ev.routine);
      break;

    case "routine_deleted":
      office.removeRoutine(ev.id);
      break;

    case "chat_token":
      chatBuffer.set(ev.agentId, (chatBuffer.get(ev.agentId) ?? "") + ev.token);
      chatDirty.add(ev.agentId);
      if (!flushQueued) {
        flushQueued = true;
        requestAnimationFrame(flushTokens);
      }
      break;

    case "chat_done": {
      endStream(ev.agentId);
      chat.appendMessage(ev.agentId, { role: "assistant", content: ev.fullText });
      scene?.agentChatBubble(ev.agentId, ev.fullText);
      endChatting(office, ev.agentId);
      break;
    }

    case "chat_error": {
      endStream(ev.agentId);
      chat.appendMessage(ev.agentId, { role: "assistant", content: `⚠️ ${ev.error}` });
      endChatting(office, ev.agentId);
      break;
    }
  }
}

function flushTokens() {
  flushQueued = false;
  const chat = useChatStore.getState();
  for (const id of chatDirty) chat.setStreamToken(id, chatBuffer.get(id) ?? "");
  chatDirty.clear();
}

/** Stream selesai/gagal: token yang masih menunggu frame dibuang agar partial tidak muncul lagi. */
function endStream(agentId: string) {
  chatBuffer.delete(agentId);
  chatDirty.delete(agentId);
  const chat = useChatStore.getState();
  chat.clearStream(agentId);
  chat.setSending(agentId, false);
}

/** Status "chatting" dipasang sisi client saat kirim → dilepas lagi saat selesai.
 *  Bukan "chatting" berarti agen sedang kerjakan task (status dikendalikan server) — jangan disentuh. */
function endChatting(office: ReturnType<typeof useOfficeStore.getState>, agentId: string) {
  if (office.agents.get(agentId)?.info.status === "chatting") office.setAgentStatus(agentId, "idle");
}
