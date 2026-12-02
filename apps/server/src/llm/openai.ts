import OpenAI from "openai";
import type { LLMProvider } from "./provider.js";
import { config } from "../config.js";

// ============================================================
// Implementasi OpenAI-compatible: streaming chat + function calling.
// Tahan terhadap provider yang kadang mengembalikan respons tidak
// valid — log body mentah & retry untuk error sementara.
// ============================================================

const MAX_RETRY = 3;

// Label aktivitas per tool (untuk bubble live di atas agen)
function activityLabel(toolName: string): string {
  switch (toolName) {
    case "webSearch":
      return "🔍 Searching the web...";
    case "readUrl":
      return "📄 Fetching web content...";
    case "writeFile":
      return "💾 Writing file...";
    default:
      return `⚙️ Using ${toolName}...`;
  }
}

export function createOpenAIProvider(): LLMProvider {
  const client = new OpenAI({
    apiKey: config.openaiApiKey,
    ...(config.openaiBaseUrl ? { baseURL: config.openaiBaseUrl } : {}),
    // Satu lapis retry saja (withRetry di bawah): retry SDK × retry kita = 9 percobaan → gagal jadi lambat
    maxRetries: 0,
    timeout: 120_000,
  });

  return {
    async streamChat({ model, system, messages, onToken, signal }) {
      const stream = await withRetry(
        () =>
          client.chat.completions.create(
            {
              model,
              messages: [{ role: "system", content: system }, ...messages],
              stream: true,
            },
            { signal }
          ),
        signal
      );

      let full = "";
      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content ?? "";
        if (token) {
          full += token;
          onToken(token);
        }
      }
      if (!full) throw new Error("Provider returned an empty response");
      return full;
    },

    async runWithTools({ model, system, prompt, tools, maxIterations = 12, signal, onActivity, onText }) {
      onActivity?.("🧠 Thinking...");
      const openaiTools: OpenAI.ChatCompletionTool[] = tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters as OpenAI.FunctionParameters,
        },
      }));

      const messages: OpenAI.ChatCompletionMessageParam[] = [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ];

      for (let i = 0; i < maxIterations; i++) {
        // Pakai streaming — provider proxy sering hanya stabil dalam mode stream
        const msg = await withRetry(
          () =>
            streamCompletion(
              client,
              { model, messages, tools: openaiTools.length > 0 ? openaiTools : undefined },
              signal,
              onText
            ),
          signal
        );

        messages.push(msg);

        const toolCalls = msg.tool_calls ?? [];
        if (toolCalls.length === 0) {
          return msg.content ?? "(no output)";
        }

        // Task sudah timeout/gagal — jangan jalankan tool (bisa menulis file) setelahnya
        if (signal?.aborted) throw new Error("Task aborted");

        // Tool call dalam satu turn saling independen → paralel (3× webSearch ≈ 1× durasi).
        // Hasil dipush urut sesuai tool_calls agar pasangan tool_call_id tetap benar.
        const results = await Promise.all(
          toolCalls.map(async (call) => {
            try {
              const tool = tools.find((t) => t.name === call.function.name);
              onActivity?.(activityLabel(call.function.name));
              if (!tool) return { call, result: `Error: tool '${call.function.name}' not found` };
              const args = JSON.parse(call.function.arguments || "{}");
              return { call, result: await tool.execute(args, signal) };
            } catch (err) {
              return { call, result: `Tool error: ${err instanceof Error ? err.message : String(err)}` };
            }
          })
        );
        for (const { call, result } of results) {
          messages.push({ role: "tool", tool_call_id: call.id, content: result.slice(0, 12000) });
        }
      }

      throw new Error("Task exceeded the tool iteration limit");
    },

    async routeTask({ title, prompt, agents, signal }) {
      const roster = agents.map((a) => `- ${a.id}: ${a.name} (${a.role})`).join("\n");
      const system = `You are a task router for an AI agent office. Pick the ONE most suitable agent.

Agent roster:
${roster}

Reply with ONLY valid JSON: {"agentId":"<id>","reason":"<brief reason>"}`;

      const text = await this.streamChat({
        model: config.openaiModelMini,
        system,
        messages: [{ role: "user", content: `Title: ${title}\n\nInstructions: ${prompt}` }],
        onToken: () => {},
        signal,
      });

      // Ekstrak JSON dari respons (toleran terhadap teks di sekitarnya)
      const match = text.match(/\{[\s\S]*"agentId"[\s\S]*\}/);
      if (!match) throw new Error(`Router did not return JSON: ${text.slice(0, 120)}`);
      const parsed = JSON.parse(match[0]) as { agentId: string; reason?: string };

      const valid = agents.some((a) => a.id === parsed.agentId);
      if (!valid) throw new Error(`Router picked an unknown agent: ${parsed.agentId}`);

      return { agentId: parsed.agentId, reason: parsed.reason ?? "" };
    },
  };
}

// ---- Streaming completion → rakit jadi satu message utuh ----

async function streamCompletion(
  client: OpenAI,
  params: OpenAI.ChatCompletionCreateParams,
  signal?: AbortSignal,
  /** Teks parsial assistant sejauh ini (untuk bubble live di UI). */
  onText?: (text: string) => void
): Promise<OpenAI.ChatCompletionMessage> {
  const stream = await client.chat.completions.create({ ...params, stream: true }, { signal });

  let content = "";
  const toolCalls = new Map<number, { id: string; name: string; arguments: string }>();

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    if (delta.content) {
      content += delta.content;
      onText?.(content);
    }

    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index;
        const existing = toolCalls.get(idx) ?? { id: "", name: "", arguments: "" };
        if (tc.id) existing.id = tc.id;
        if (tc.function?.name) existing.name = tc.function.name;
        if (tc.function?.arguments) existing.arguments += tc.function.arguments;
        toolCalls.set(idx, existing);
      }
    }
  }

  const assembled: OpenAI.ChatCompletionMessage = {
    role: "assistant",
    content: content || null,
    refusal: null,
  };

  if (toolCalls.size > 0) {
    assembled.tool_calls = [...toolCalls.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, t]) => ({
        id: t.id,
        type: "function" as const,
        function: { name: t.name, arguments: t.arguments },
      }));
  }

  return assembled;
}

// ---- Retry dengan pesan error yang lebih jelas ----

/**
 * Sementara = jaringan (tanpa status HTTP), 429, 5xx, atau respons proxy yang rusak
 * (parse error). 4xx lain (401/400/404) permanen → jangan di-retry.
 */
export function isRetriable(err: unknown): boolean {
  if (err instanceof OpenAI.APIError && err.status !== undefined && err.status !== 429 && err.status < 500) {
    return false;
  }
  return true;
}

async function withRetry<T>(fn: () => Promise<T>, signal?: AbortSignal, attempt = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (signal?.aborted) throw err; // timeout dari caller — bukan error yang perlu di-retry

    const msg = describeError(err);
    if (!isRetriable(err) || attempt >= MAX_RETRY) {
      console.error(`[llm] request gagal total:`, msg);
      throw new Error(msg);
    }

    const delay = retryDelayMs(err, attempt);
    console.warn(`[llm] request gagal (${attempt}/${MAX_RETRY}): ${msg} — coba lagi dalam ${Math.round(delay)} ms...`);
    await sleep(delay);
    return withRetry(fn, signal, attempt + 1);
  }
}

const BACKOFF_BASE_MS = 1_500;
const BACKOFF_CAP_MS = 30_000;

/**
 * Jeda sebelum percobaan ulang: `Retry-After` (429) bila dikirim provider, selain itu full jitter
 * random(0, min(cap, base·2^(attempt-1))). Jitter mencegah klien retry serempak.
 * Referensi: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter
 */
export function retryDelayMs(err: unknown, attempt: number): number {
  if (err instanceof OpenAI.APIError && err.headers) {
    const ms = Number(err.headers.get("retry-after-ms"));
    if (ms > 0) return ms;
    const sec = Number(err.headers.get("retry-after"));
    if (sec > 0) return sec * 1000;
  }
  return Math.random() * Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** (attempt - 1));
}

function describeError(err: unknown): string {
  if (err instanceof OpenAI.APIError) {
    return `API error ${err.status}: ${err.message}`;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
