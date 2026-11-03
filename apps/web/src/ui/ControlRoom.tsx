import { useState } from "react";
import { useOfficeStore } from "../store/officeStore";
import { useUIStore } from "../store/uiStore";
import { api } from "../lib/api";
import { MarkdownRenderer } from "./MarkdownRenderer";

const STATUS_LABEL: Record<string, string> = {
  idle: "🟢 Santai",
  walking: "🔵 Jalan",
  working: "🟠 Bekerja",
  chatting: "🟣 Chat",
  failed: "🔴 Gagal",
};

export function ControlRoom() {
  const open = useUIStore((s) => s.controlRoomOpen);
  const toggle = useUIStore((s) => s.toggleControlRoom);
  const agents = useOfficeStore((s) => s.agents);
  const tasks = useOfficeStore((s) => s.tasks);
  const aiConfigured = useOfficeStore((s) => s.aiConfigured);

  const [selectedAgent, setSelectedAgent] = useState<string>("");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const agentList = [...agents.values()].map((a) => a.info);

  const handleSubmit = async () => {
    if (!selectedAgent || !title.trim() || !prompt.trim()) return;
    setSubmitting(true);
    try {
      await api.createTask({ agentId: selectedAgent, title: title.trim(), prompt: prompt.trim() });
      setTitle("");
      setPrompt("");
    } catch (err) {
      alert(`Gagal membuat task: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="absolute top-16 left-3 bottom-16 w-96 z-30 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200">
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 text-white">
        <div className="font-bold text-sm">🎛 Ruang Kendali</div>
        <button onClick={toggle} className="w-7 h-7 rounded-full hover:bg-white/20 text-gray-300">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Form assign task */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide">
            Assign Task Baru
          </h3>
          {!aiConfigured && (
            <div className="text-[11px] bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              ⚠️ OPENAI_API_KEY belum diisi di .env — task akan ditolak server.
            </div>
          )}
          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500"
          >
            <option value="">— Pilih agen —</option>
            {agentList.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.role}) — {STATUS_LABEL[a.status] ?? a.status}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul task, mis: Riset kompetitor"
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Instruksi lengkap untuk agen..."
            rows={4}
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500 resize-none"
          />
          <button
            onClick={handleSubmit}
            disabled={submitting || !selectedAgent || !title.trim() || !prompt.trim()}
            className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-40 transition"
          >
            {submitting ? "Mengirim..." : "🚀 Kirim Task"}
          </button>
        </section>

        {/* Riwayat task */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide">
            Riwayat Task ({tasks.length})
          </h3>
          {tasks.length === 0 && (
            <div className="text-[11px] text-gray-400">Belum ada task.</div>
          )}
          {tasks.map((t) => (
            <details key={t.id} className="bg-gray-50 rounded-lg border border-gray-200">
              <summary className="px-3 py-2 cursor-pointer text-xs font-semibold text-gray-700 flex items-center gap-2">
                <span>
                  {t.status === "done" && "✅"}
                  {t.status === "running" && "⏳"}
                  {t.status === "queued" && "🕐"}
                  {t.status === "failed" && "❌"}
                </span>
                <span className="flex-1 truncate">{t.title}</span>
                <span className="text-gray-400 font-normal">
                  {agents.get(t.agentId)?.info.name ?? t.agentId}
                </span>
              </summary>
              <div className="px-3 pb-3 text-[11px] text-gray-600 space-y-2">
                <div>
                  <span className="font-semibold">Prompt:</span> {t.prompt}
                </div>
                {t.result && (
                  <div className="bg-white rounded p-2 border border-gray-200 max-h-48 overflow-y-auto">
                    <MarkdownRenderer text={t.result} />
                  </div>
                )}
                {t.error && <div className="text-red-600">Error: {t.error}</div>}
              </div>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
