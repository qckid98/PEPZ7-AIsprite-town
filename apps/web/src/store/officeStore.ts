import { create } from "zustand";
import type { AgentInfo, AgentStatus, Routine, Task } from "@pepz7/shared";
import type { AgentSprite } from "../engine/AgentSprite";
import type { OfficeScene } from "../engine/OfficeScene";

// ============================================================
// officeStore — single source of truth untuk dunia kantor.
// ============================================================

interface AgentEntry {
  info: AgentInfo;
  sprite: AgentSprite | null;
}

interface OfficeState {
  agents: Map<string, AgentEntry>;
  tasks: Task[];
  routines: Routine[];
  aiConfigured: boolean;
  scene: OfficeScene | null;

  setScene: (scene: OfficeScene | null) => void;
  addAgent: (info: AgentInfo, sprite: AgentSprite | null) => void;
  setAgentStatus: (id: string, status: AgentStatus) => void;
  setAgents: (infos: AgentInfo[]) => void;
  setTasks: (tasks: Task[]) => void;
  upsertTask: (task: Task) => void;
  setRoutines: (routines: Routine[]) => void;
  upsertRoutine: (routine: Routine) => void;
  removeRoutine: (id: string) => void;
  setAiConfigured: (v: boolean) => void;
}

export const useOfficeStore = create<OfficeState>((set, get) => ({
  agents: new Map(),
  tasks: [],
  routines: [],
  aiConfigured: false,
  scene: null,

  setScene: (scene) => set({ scene }),

  addAgent: (info, sprite) => {
    const agents = new Map(get().agents);
    agents.set(info.id, { info, sprite });
    set({ agents });
  },

  setAgentStatus: (id, status) => {
    const agents = new Map(get().agents);
    const entry = agents.get(id);
    if (entry) {
      agents.set(id, { ...entry, info: { ...entry.info, status } });
      entry.sprite?.setStatus(status);
      set({ agents });
    }
  },

  setAgents: (infos) => {
    const agents = new Map(get().agents);
    for (const info of infos) {
      const existing = agents.get(info.id);
      agents.set(info.id, { info, sprite: existing?.sprite ?? null });
    }
    set({ agents });
  },

  setTasks: (tasks) => set({ tasks }),

  upsertTask: (task) => {
    const tasks = [...get().tasks];
    const i = tasks.findIndex((t) => t.id === task.id);
    if (i >= 0) tasks[i] = task;
    else tasks.unshift(task);
    set({ tasks });
  },

  setRoutines: (routines) => set({ routines }),

  upsertRoutine: (routine) => {
    const routines = [...get().routines];
    const i = routines.findIndex((r) => r.id === routine.id);
    if (i >= 0) routines[i] = routine;
    else routines.unshift(routine);
    set({ routines });
  },

  removeRoutine: (id) => set({ routines: get().routines.filter((r) => r.id !== id) }),

  setAiConfigured: (v) => set({ aiConfigured: v }),
}));
