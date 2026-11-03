import OpenAI from "openai";
import type { LLMProvider } from "./provider.js";
import { config } from "../config.js";

// ============================================================
// Implementasi OpenAI: streaming chat + function calling.
// ============================================================

export function createOpenAIProvider(): LLMProvider {
  const client = new OpenAI({
    apiKey: config.openaiApiKey,
    // baseURL opsional — untuk provider OpenAI-compatible (OpenRouter, DeepSeek, dll)
    ...(config.openaiBaseUrl ? { baseURL: config.openaiBaseUrl } : {}),
  });

  return {
    async streamChat({ model, system, messages, onToken }) {
      const stream = await client.chat.completions.create({
        model,
        messages: [{ role: "system", content: system }, ...messages],
        stream: true,
      });

      let full = "";
      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content ?? "";
        if (token) {
          full += token;
          onToken(token);
        }
      }
      return full;
    },

    async runWithTools({ model, system, prompt, tools, maxIterations = 8 }) {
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
        const res = await client.chat.completions.create({
          model,
          messages,
          tools: openaiTools.length > 0 ? openaiTools : undefined,
        });

        const msg = res.choices[0]?.message;
        if (!msg) throw new Error("Respons kosong dari OpenAI");

        messages.push(msg);

        const toolCalls = msg.tool_calls ?? [];
        if (toolCalls.length === 0) {
          // Selesai — ada jawaban final
          return msg.content ?? "(tidak ada output)";
        }

        // Jalankan tiap tool yang diminta
        for (const call of toolCalls) {
          if (call.type !== "function") continue;
          const tool = tools.find((t) => t.name === call.function.name);
          let result: string;
          if (!tool) {
            result = `Error: tool '${call.function.name}' tidak ditemukan`;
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
            content: result.slice(0, 12000), // batasi ukuran hasil tool
          });
        }
      }

      throw new Error("Task melebihi batas iterasi tool");
    },
  };
}
