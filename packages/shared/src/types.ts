// ============================================================
// Tipe bersama antara web & server (single source of truth)
// ============================================================

export type AgentStatus = "idle" | "walking" | "working" | "chatting" | "failed";

export interface AgentInfo {
  id: string;
  name: string;
  role: string;
  room: string;
  color: number; // warna badge/nameplate
  model: string;
  status: AgentStatus;
  currentTask?: string | null;
}

export type TaskStatus = "queued" | "running" | "done" | "failed";

export interface Task {
  id: string;
  agentId: string;
  title: string;
  prompt: string;
  status: TaskStatus;
  result?: string | null;
  error?: string | null;
  createdAt: string;
  finishedAt?: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// ---------------- SSE Events (server -> client) ----------------

export type ServerEvent =
  | { type: "agent_status"; agentId: string; status: AgentStatus; task?: string | null }
  | { type: "task_update"; task: Task }
  | { type: "chat_token"; agentId: string; token: string }
  | { type: "chat_done"; agentId: string; fullText: string }
  | { type: "chat_error"; agentId: string; error: string }
  | { type: "server_info"; aiConfigured: boolean };

// ---------------- REST payloads ----------------

export interface CreateTaskRequest {
  agentId: string;
  title: string;
  prompt: string;
}

export interface ChatRequest {
  agentId: string;
  message: string;
}
