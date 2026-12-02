import { useEffect, useRef, useState } from "react";
import { useChatStore } from "../store/chatStore";
import { useOfficeStore } from "../store/officeStore";
import { useAgentChat } from "../hooks/useAgentChat";
import { MarkdownRenderer } from "./MarkdownRenderer";

export function ChatPanel() {
  const openAgentId = useChatStore((s) => s.openAgentId);
  const history = useChatStore((s) => s.history);
  const streaming = useChatStore((s) => s.streaming);
  const sending = useChatStore((s) => s.sending);
  const closeChat = useChatStore((s) => s.closeChat);
  const agents = useOfficeStore((s) => s.agents);
  const { send } = useAgentChat();

  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const agent = openAgentId ? agents.get(openAgentId)?.info : null;
  const messages = openAgentId ? history.get(openAgentId) ?? [] : [];
  const partial = openAgentId ? streaming.get(openAgentId) : undefined;
  const isSending = openAgentId ? sending.has(openAgentId) : false;

  // Streaming: ikuti tanpa animasi (smooth di-restart tiap frame). Pesan baru: smooth.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: partial === undefined ? "smooth" : "auto" });
  }, [messages.length, partial]);

  if (!agent) return null;

  const handleSend = () => {
    const text = input.trim();
    if (!text || isSending) return;
    setInput("");
    void send(agent.id, text);
  };

  return (
    <div className="absolute top-16 right-3 bottom-16 w-80 z-30 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:bg-gray-900 dark:border-gray-700">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-gray-800 text-white">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
          style={{ backgroundColor: `#${agent.color.toString(16).padStart(6, "0")}` }}
        >
          {agent.name[0]}
        </div>
        <div className="flex-1 leading-tight">
          <div className="font-bold text-sm">{agent.name}</div>
          <div className="text-[10px] text-gray-300">
            {agent.role} · {agent.model}
          </div>
        </div>
        <button
          onClick={closeChat}
          className="w-7 h-7 rounded-full hover:bg-white/20 text-gray-300"
        >
          ✕
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50 dark:bg-gray-800">
        {messages.length === 0 && !partial && (
          <div className="text-center text-xs text-gray-400 mt-8">
            Start a conversation with {agent.name} 👋
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs ${
                m.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm whitespace-pre-wrap"
                  : "bg-white text-gray-800 shadow rounded-bl-sm dark:bg-gray-700 dark:text-gray-100"
              }`}
            >
              {m.role === "user" ? m.content : <MarkdownRenderer text={m.content} />}
            </div>
          </div>
        ))}
        {partial !== undefined && (
          <div className="flex justify-start">
            <div className="max-w-[85%] px-3 py-2 rounded-2xl rounded-bl-sm text-xs bg-white text-gray-800 shadow dark:bg-gray-700 dark:text-gray-100">
              <MarkdownRenderer text={partial} />
              <span className="inline-block w-1.5 h-3 bg-gray-400 animate-pulse ml-0.5" />
            </div>
          </div>
        )}
        {isSending && partial === undefined && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-2xl bg-white shadow text-xs text-gray-400 dark:bg-gray-700">
              typing...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-gray-200 flex gap-2 dark:border-gray-700">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder={`Chat ${agent.name}...`}
          className="flex-1 text-xs px-3 py-2 rounded-full border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
        />
        <button
          onClick={handleSend}
          disabled={isSending || !input.trim()}
          className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm disabled:opacity-40 hover:bg-blue-700 transition"
        >
          ➤
        </button>
      </div>
    </div>
  );
}
