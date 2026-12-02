import { AGENT_BY_ID } from "./registry.js";
import { createOpenAIProvider } from "../llm/openai.js";
import { getHistory, saveMessage } from "../db/client.js";
import { broadcast } from "../sse/stream.js";
import { aiConfigured } from "../config.js";

// ============================================================
// Orchestrator — routing chat user ke agen yang tepat,
// streaming respons token-per-token via SSE.
// ============================================================

const FALLBACK_REPLIES = [
  "Hmm, my AI brain isn't connected yet (API key not set). But my spirit is still 100%! 💪",
  "Sorry, I'm offline from AI HQ. Fill in OPENAI_API_KEY in .env first, then we can have a great chat!",
  "Beep boop... connection to OpenAI is not configured. I can only smile for now 😄",
];

// Timeout untuk panggilan LLM — kalau provider lambat/mati, UI tidak "mengetik" selamanya
const CHAT_TIMEOUT_MS = 90_000;

/**
 * Jalur fire-and-forget (dipanggil dengan `void` dari route): seluruh body dibungkus try/catch
 * supaya error apa pun selalu berakhir sebagai `chat_error`, bukan unhandled rejection.
 */
export async function chatWithAgent(agentId: string, userMessage: string) {
  const agent = AGENT_BY_ID.get(agentId);
  if (!agent) {
    broadcast({ type: "chat_error", agentId, error: `Unknown agent '${agentId}'` });
    return;
  }

  try {
    saveMessage(agentId, "user", userMessage);

    // Fallback jika API key belum diisi
    if (!aiConfigured()) {
      const reply = FALLBACK_REPLIES[Math.floor(Math.random() * FALLBACK_REPLIES.length)];
      saveMessage(agentId, "assistant", reply);
      // Simulasi streaming kecil biar UI tetap terasa hidup
      for (const word of reply.split(" ")) {
        broadcast({ type: "chat_token", agentId, token: word + " " });
        await sleep(60);
      }
      broadcast({ type: "chat_done", agentId, fullText: reply });
      return;
    }

    const llm = createOpenAIProvider();
    const history = getHistory(agentId, 20);

    // Timeout → abort stream-nya juga, jadi tidak ada token "hantu" setelah chat_error
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), CHAT_TIMEOUT_MS);
    let fullText: string;
    try {
      fullText = await llm.streamChat({
        model: agent.model,
        system: agent.persona,
        messages: history,
        signal: ac.signal,
        onToken: (token) => broadcast({ type: "chat_token", agentId, token }),
      });
    } finally {
      clearTimeout(timer);
    }
    if (ac.signal.aborted) {
      throw new Error(`Chat with ${agent.name} timed out after ${CHAT_TIMEOUT_MS / 1000} seconds`);
    }

    saveMessage(agentId, "assistant", fullText);
    broadcast({ type: "chat_done", agentId, fullText });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[chat] error for agent ${agentId}:`, err);
    broadcast({ type: "chat_error", agentId, error: message });
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
