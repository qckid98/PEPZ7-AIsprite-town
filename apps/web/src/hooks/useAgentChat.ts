import { api } from "../lib/api";
import { useChatStore } from "../store/chatStore";
import { useOfficeStore } from "../store/officeStore";

// ============================================================
// useAgentChat — kirim pesan ke agen.
// Respons datang via SSE (token streaming + chat_done).
// ============================================================

export function useAgentChat() {
  const send = async (agentId: string, message: string) => {
    const chat = useChatStore.getState();
    chat.appendMessage(agentId, { role: "user", content: message });
    chat.setSending(agentId, true);

    // Status agen -> chatting (dot ungu), kecuali sedang kerjakan task (jangan timpa "working")
    const office = useOfficeStore.getState();
    if (office.agents.get(agentId)?.info.status !== "working") office.setAgentStatus(agentId, "chatting");

    try {
      await api.chat({ agentId, message });
    } catch (err) {
      chat.setSending(agentId, false);
      chat.appendMessage(agentId, {
        role: "assistant",
        content: `⚠️ Failed to reach server: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  return { send };
}
