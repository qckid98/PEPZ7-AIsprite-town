import type { ServerEvent } from "@pepz7/shared";
import { useOfficeStore } from "../store/officeStore";
import { useChatStore } from "../store/chatStore";
import { playTaskDone, playApprovalNeeded, playTaskFailed } from "./sound";

// ============================================================
// SSE client — subscribe /api/events, teruskan ke store & scene.
// Reconnect otomatis dengan backoff + fallback resync via REST.
// ============================================================

let es: EventSource | null = null;
let chatBuffer = new Map<string, string>();
let reconnectDelay = 1000;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let stopped = false;

export function connectSSE() {
  if (es) return;
  stopped = false;
  open();
}

function open() {
  if (stopped) return;
  console.info("[sse] membuka koneksi /api/events ...");
  es = new EventSource("/api/events");

  es.onopen = () => {
    console.info("[sse] tersambung ✅");
    reconnectDelay = 1000; // reset backoff
    // Fallback: resync status AI via REST kalau event server_info terlewat
    void resyncHealth();
  };

  es.onmessage = (e) => {
    let ev: ServerEvent;
    try {
      ev = JSON.parse(e.data);
    } catch {
      return;
    }
    handleEvent(ev);
  };

  es.onerror = () => {
    console.warn(`[sse] terputus — reconnect dalam ${reconnectDelay / 1000} dtk...`);
    es?.close();
    es = null;
    if (stopped) return;
    reconnectTimer = setTimeout(open, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 15000); // backoff maks 15 dtk
  };
}

async function resyncHealth() {
  try {
    const res = await fetch("/api/health");
    if (res.ok) {
      const data = (await res.json()) as { aiConfigured: boolean };
      useOfficeStore.getState().setAiConfigured(data.aiConfigured);
    }
  } catch {
    /* backend sedang down — badge tetap default, akan diupdate saat SSE pulih */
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

    case "chat_token": {
      const prev = chatBuffer.get(ev.agentId) ?? "";
      const next = prev + ev.token;
      chatBuffer.set(ev.agentId, next);
      chat.setStreamToken(ev.agentId, next);
      break;
    }

    case "chat_done": {
      chatBuffer.delete(ev.agentId);
      chat.clearStream(ev.agentId);
      chat.setSending(ev.agentId, false);
      chat.appendMessage(ev.agentId, { role: "assistant", content: ev.fullText });
      scene?.agentChatBubble(ev.agentId, ev.fullText);
      break;
    }

    case "chat_error": {
      chatBuffer.delete(ev.agentId);
      chat.clearStream(ev.agentId);
      chat.setSending(ev.agentId, false);
      chat.appendMessage(ev.agentId, { role: "assistant", content: `⚠️ ${ev.error}` });
      break;
    }
  }
}

export function disconnectSSE() {
  stopped = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  es?.close();
  es = null;
  chatBuffer = new Map();
}
