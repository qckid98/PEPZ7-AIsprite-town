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
    // Biarkan SDK retry otomatis untuk error jaringan/5xx
    maxRetries: 2,
    timeout: 120_000,
  });

  return {
    async streamChat({ model, system, messages, onToken }) {
      const stream = await withRetry(() =>
        client.chat.completions.create({
          model,
          messages: [{ role: "system", content: system }, ...messages],
          stream: true,
        })
      );

      let full = "";
      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content ?? "";
        if (token) {
          full += token;
          onToken(token);
        }
      }
      if (!full) throw new Error("Provider mengembalikan respons kosong");
      return full;
    },

    async runWithTools({ model, system, prompt, tools, maxIterations = 12, onActivity }) {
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
        const msg = await withRetry(() =>
          streamCompletion(client, {
            model,
            messages,
            tools: openaiTools.length > 0 ? openaiTools : undefined,
          })
        );

        messages.push(msg);

        const toolCalls = msg.tool_calls ?? [];
        if (toolCalls.length === 0) {
          return msg.content ?? "(no output)";
        }

        for (const call of toolCalls) {
          if (call.type !== "function") continue;
          const tool = tools.find((t) => t.name === call.function.name);
          onActivity?.(activityLabel(call.function.name));
          let result: string;
          if (!tool) {
            result = `Error: tool '${call.function.name}' not found`;
          } else {
            try {
              const args = JSON.parse(call.function.arguments || "{}");
              result = await tool.execute(args);
            } catch (err) {
              result = `Error menjalankan tool: ${err instanceof Error ? err.message : String(err)}`;
            }
          }
          messages.push({
            role: "tool",
            tool_call_id: call.id,
            content: result.slice(0, 12000),
          });
        }
      }

      throw new Error("Task exceeded the tool iteration limit");
    },

    async routeTask({ title, prompt, agents }) {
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
  params: OpenAI.ChatCompletionCreateParams
): Promise<OpenAI.ChatCompletionMessage> {
  const stream = await client.chat.completions.create({ ...params, stream: true });

  let content = "";
  const toolCalls = new Map<number, { id: string; name: string; arguments: string }>();

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    if (delta.content) content += delta.content;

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

async function withRetry<T>(fn: () => Promise<T>, attempt = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = describeError(err);

    // Error parse JSON / 5xx / jaringan → coba lagi
    const retriable =
      msg.includes("invalid json") ||
      msg.includes("Unexpected") ||
      msg.includes("ECONNRESET") ||
      msg.includes("ETIMEDOUT") ||
      msg.includes("5");

    if (retriable && attempt < MAX_RETRY) {
      console.warn(`[llm] request gagal (${attempt}/${MAX_RETRY}): ${msg} — coba lagi...`);
      await sleep(1500 * attempt);
      return withRetry(fn, attempt + 1);
    }

    console.error(`[llm] request gagal total:`, msg);
    throw new Error(msg);
  }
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
