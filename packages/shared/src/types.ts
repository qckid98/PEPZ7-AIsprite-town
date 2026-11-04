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

export type TaskStatus = "queued" | "running" | "waiting_approval" | "done" | "failed";

export interface Task {
  id: string;
  agentId: string;
  title: string;
  prompt: string;
  status: TaskStatus;
  result?: string | null;
  error?: string | null;
  needsApproval?: boolean;
  feedback?: string | null;
  outputFiles?: string[];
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
  | { type: "agent_activity"; agentId: string; label: string }
  | { type: "task_update"; task: Task }
  | { type: "routine_update"; routine: Routine }
  | { type: "chat_token"; agentId: string; token: string }
  | { type: "chat_done"; agentId: string; fullText: string }
  | { type: "chat_error"; agentId: string; error: string }
  | { type: "server_info"; aiConfigured: boolean };

// ---------------- REST payloads ----------------

export interface CreateTaskRequest {
  agentId: string;
  title: string;
  prompt: string;
  /** "auto" = let the LLM pick the right agent */
  autoRoute?: boolean;
  /** true = result must be approved by the user before final */
  needsApproval?: boolean;
  /** Agent team: after this agent finishes, hand the result to the next agent in the chain */
  chain?: string[];
}

export interface Routine {
  id: string;
  agentId: string; // "auto" = LLM routes it
  title: string;
  prompt: string;
  intervalMinutes: number;
  enabled: boolean;
  lastRunAt?: string | null;
  createdAt: string;
}

export interface CreateRoutineRequest {
  agentId: string;
  title: string;
  prompt: string;
  intervalMinutes: number;
}

export interface UpdateRoutineRequest {
  enabled?: boolean;
  intervalMinutes?: number;
}

export interface RouteRequest {
  title: string;
  prompt: string;
}

export interface RouteResponse {
  agentId: string;
  reason: string;
}

export interface RejectTaskRequest {
  feedback?: string;
}

export interface OutputFile {
  name: string;
  size: number;
  modifiedAt: string;
}

export interface ChatRequest {
  agentId: string;
  message: string;
}
