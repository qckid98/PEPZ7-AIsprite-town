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
  "Hmm, otak AI-ku belum tersambung nih (API key belum diisi). Tapi semangatku tetap 100%! 💪",
  "Maaf ya, aku lagi offline dari markas AI. Isi OPENAI_API_KEY dulu di .env, nanti kita ngobrol seru!",
  "Beep boop... koneksi ke OpenAI belum dikonfigurasi. Aku cuma bisa senyum dulu 😄",
];

// Timeout untuk panggilan LLM — kalau provider lambat/mati, UI tidak "mengetik" selamanya
const CHAT_TIMEOUT_MS = 90_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout setelah ${ms / 1000} detik`)), ms)
    ),
  ]);
}

export async function chatWithAgent(agentId: string, userMessage: string) {
  const agent = AGENT_BY_ID.get(agentId);
  if (!agent) {
    broadcast({ type: "chat_error", agentId, error: `Agen '${agentId}' tidak dikenal` });
    return;
  }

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

  try {
    const llm = createOpenAIProvider();
    const history = getHistory(agentId, 20);

    const fullText = await withTimeout(
      llm.streamChat({
        model: agent.model,
        system: agent.persona,
        messages: history,
        onToken: (token) => broadcast({ type: "chat_token", agentId, token }),
      }),
      CHAT_TIMEOUT_MS,
      `Chat ${agent.name}`
    );

    saveMessage(agentId, "assistant", fullText);
    broadcast({ type: "chat_done", agentId, fullText });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[chat] Error untuk agen ${agentId}:`, err);
    broadcast({ type: "chat_error", agentId, error: `OpenAI error: ${message}` });
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
