import { create } from "zustand";
import type { ChatMessage } from "@pepz7/shared";

interface ChatState {
  openAgentId: string | null;
  history: Map<string, ChatMessage[]>;
  streaming: Map<string, string>; // agentId -> teks parsial
  sending: Set<string>;

  openChat: (agentId: string) => void;
  closeChat: () => void;
  appendMessage: (agentId: string, msg: ChatMessage) => void;
  setStreamToken: (agentId: string, partial: string) => void;
  clearStream: (agentId: string) => void;
  setSending: (agentId: string, sending: boolean) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  openAgentId: null,
  history: new Map(),
  streaming: new Map(),
  sending: new Set(),

  openChat: (agentId) => set({ openAgentId: agentId }),
  closeChat: () => set({ openAgentId: null }),

  appendMessage: (agentId, msg) => {
    const history = new Map(get().history);
    const list = [...(history.get(agentId) ?? []), msg];
    history.set(agentId, list);
    set({ history });
  },

  setStreamToken: (agentId, partial) => {
    const streaming = new Map(get().streaming);
    streaming.set(agentId, partial);
    set({ streaming });
  },

  clearStream: (agentId) => {
    const streaming = new Map(get().streaming);
    streaming.delete(agentId);
    set({ streaming });
  },

  setSending: (agentId, sending) => {
    const s = new Set(get().sending);
    if (sending) s.add(agentId);
    else s.delete(agentId);
    set({ sending: s });
  },
}));
