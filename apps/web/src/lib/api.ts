import type {
  AgentInfo,
  ChatRequest,
  CreateTaskRequest,
  OutputFile,
  RouteRequest,
  RouteResponse,
  Task,
} from "@pepz7/shared";

// ---- REST client ke backend ----

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  agents: () => req<AgentInfo[]>("/agents"),
  tasks: () => req<Task[]>("/tasks"),
  chat: (payload: ChatRequest) =>
    req<{ ok: boolean }>("/chat", { method: "POST", body: JSON.stringify(payload) }),
  createTask: (payload: CreateTaskRequest) =>
    req<Task>("/tasks", { method: "POST", body: JSON.stringify(payload) }),
  routeTask: (payload: RouteRequest) =>
    req<RouteResponse>("/route", { method: "POST", body: JSON.stringify(payload) }),
  approveTask: (id: string) => req<Task>(`/tasks/${id}/approve`, { method: "POST" }),
  rejectTask: (id: string, feedback: string) =>
    req<Task>(`/tasks/${id}/reject`, { method: "POST", body: JSON.stringify({ feedback }) }),
  outputs: () => req<OutputFile[]>("/outputs"),
  outputUrl: (name: string) => `/api/outputs/${encodeURIComponent(name)}`,
};
