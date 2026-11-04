import { useEffect, useState } from "react";
import { useOfficeStore } from "../store/officeStore";
import { useUIStore } from "../store/uiStore";
import { api } from "../lib/api";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type { OutputFile, Task } from "@pepz7/shared";

const STATUS_LABEL: Record<string, string> = {
  idle: "🟢 Idle",
  walking: "🔵 Walking",
  working: "🟠 Working",
  chatting: "🟣 Chatting",
  failed: "🔴 Failed",
};

const TASK_STATUS_ICON: Record<string, string> = {
  done: "✅",
  running: "⏳",
  queued: "🕐",
  waiting_approval: "❓",
  failed: "❌",
};

export function ControlRoom() {
  const open = useUIStore((s) => s.controlRoomOpen);
  const toggle = useUIStore((s) => s.toggleControlRoom);
  const agents = useOfficeStore((s) => s.agents);
  const tasks = useOfficeStore((s) => s.tasks);
  const aiConfigured = useOfficeStore((s) => s.aiConfigured);

  const [selectedAgent, setSelectedAgent] = useState<string>("auto");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [needsApproval, setNeedsApproval] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [routeInfo, setRouteInfo] = useState<string | null>(null);

  // File output
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [viewingFile, setViewingFile] = useState<{ name: string; content: string } | null>(null);

  // Reject feedback
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");

  useEffect(() => {
    if (open) void refreshOutputs();
  }, [open, tasks]);

  if (!open) return null;

  const agentList = [...agents.values()].map((a) => a.info);

  async function refreshOutputs() {
    try {
      setOutputs(await api.outputs());
    } catch {
      /* abaikan */
    }
  }

  const handleSubmit = async () => {
    if (!title.trim() || !prompt.trim()) return;
    setSubmitting(true);
    setRouteInfo(null);
    try {
      const isAuto = selectedAgent === "auto";
      const task = await api.createTask({
        agentId: isAuto ? "auto" : selectedAgent,
        title: title.trim(),
        prompt: prompt.trim(),
        autoRoute: isAuto,
        needsApproval,
      });
      const routedAgent = agents.get(task.agentId)?.info;
      if (isAuto && routedAgent) {
        setRouteInfo(`🤖 Auto-routed to ${routedAgent.name} (${routedAgent.role})`);
      }
      setTitle("");
      setPrompt("");
    } catch (err) {
      alert(`Failed to create task: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await api.approveTask(id);
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const handleReject = async (id: string) => {
    try {
      await api.rejectTask(id, rejectFeedback || "Please fix this.");
      setRejectingId(null);
      setRejectFeedback("");
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const handleViewFile = async (name: string) => {
    try {
      const res = await fetch(api.outputUrl(name));
      const content = await res.text();
      setViewingFile({ name, content });
    } catch {
      alert("Failed to open file");
    }
  };

  return (
    <div className="absolute top-16 left-3 bottom-16 w-[26rem] z-30 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:bg-gray-900 dark:border-gray-700">
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800 text-white">
        <div className="font-bold text-sm">🎛 Control Room</div>
        <button onClick={toggle} className="w-7 h-7 rounded-full hover:bg-white/20 text-gray-300">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 dark:text-gray-200">
        {/* ---- Form assign task ---- */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide dark:text-gray-300 dark:text-gray-300">
            Assign New Task
          </h3>
          {!aiConfigured && (
            <div className="text-[11px] bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
              ⚠️ OPENAI_API_KEY is not set in .env — tasks will be rejected by the server.
            </div>
          )}

          <select
            value={selectedAgent}
            onChange={(e) => setSelectedAgent(e.target.value)}
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
          >
            <option value="auto">🤖 Auto (AI picks the best agent)</option>
            <optgroup label="Pick manually">
              {agentList.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.role}) — {STATUS_LABEL[a.status] ?? a.status}
                </option>
              ))}
            </optgroup>
          </select>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title, e.g.: Competitor research"
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Full instructions for the agent..."
            rows={4}
            className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:border-blue-500 resize-none dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
          />

          <label className="flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={needsApproval}
              onChange={(e) => setNeedsApproval(e.target.checked)}
              className="rounded"
            />
            ❓ Result must be approved by me before finalizing
          </label>

          <button
            onClick={handleSubmit}
            disabled={submitting || !title.trim() || !prompt.trim()}
            className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-40 transition"
          >
            {submitting ? "Sending..." : "🚀 Send Task"}
          </button>

          {routeInfo && (
            <div className="text-[11px] bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
              {routeInfo}
            </div>
          )}
        </section>

        {/* ---- File hasil kerja ---- */}
        {outputs.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide dark:text-gray-300">
              📄 Output Files ({outputs.length})
            </h3>
            <div className="space-y-1">
              {outputs.slice(0, 10).map((f) => (
                <button
                  key={f.name}
                  onClick={() => handleViewFile(f.name)}
                  className="w-full flex items-center gap-2 text-left text-[11px] px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-blue-50 border border-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 dark:border-gray-700 transition"
                >
                  <span className="flex-1 truncate font-mono">{f.name}</span>
                  <span className="text-gray-400 shrink-0">{Math.round(f.size / 1024) || 1} KB</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ---- Riwayat task ---- */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide dark:text-gray-300">
            Task History ({tasks.length})
          </h3>
          {tasks.length === 0 && <div className="text-[11px] text-gray-400">No tasks yet.</div>}
          {tasks.map((t) => (
            <TaskCard
              key={t.id}
              task={t}
              agentName={agents.get(t.agentId)?.info.name ?? t.agentId}
              rejectingId={rejectingId}
              rejectFeedback={rejectFeedback}
              onApprove={handleApprove}
              onStartReject={(id) => setRejectingId(id)}
              onCancelReject={() => setRejectingId(null)}
              onRejectFeedbackChange={setRejectFeedback}
              onReject={handleReject}
              onViewFile={handleViewFile}
            />
          ))}
        </section>
      </div>

      {/* ---- Modal lihat file ---- */}
      {viewingFile && (
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-3 z-10">
          <div className="bg-white rounded-xl shadow-2xl w-full max-h-full flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-gray-800 text-white">
              <div className="text-xs font-mono truncate">{viewingFile.name}</div>
              <button
                onClick={() => setViewingFile(null)}
                className="w-6 h-6 rounded-full hover:bg-white/20"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 text-xs">
              <MarkdownRenderer text={viewingFile.content} />
            </div>
            <div className="px-4 py-2 border-t border-gray-200 text-right">
              <a
                href={api.outputUrl(viewingFile.name)}
                download={viewingFile.name}
                className="text-[11px] text-blue-600 hover:underline"
              >
                ⬇ Download file
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Kartu satu task ----

function TaskCard(props: {
  task: Task;
  agentName: string;
  rejectingId: string | null;
  rejectFeedback: string;
  onApprove: (id: string) => void;
  onStartReject: (id: string) => void;
  onCancelReject: () => void;
  onRejectFeedbackChange: (v: string) => void;
  onReject: (id: string) => void;
  onViewFile: (name: string) => void;
}) {
  const { task: t, agentName } = props;
  const isRejecting = props.rejectingId === t.id;

  return (
    <details className="bg-gray-50 rounded-lg border border-gray-200 dark:bg-gray-800 dark:border-gray-700" open={t.status === "waiting_approval"}>
      <summary className="px-3 py-2 cursor-pointer text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2">
        <span>{TASK_STATUS_ICON[t.status] ?? "❔"}</span>
        <span className="flex-1 truncate">{t.title}</span>
        <span className="text-gray-400 font-normal">{agentName}</span>
      </summary>

      <div className="px-3 pb-3 text-[11px] text-gray-600 dark:text-gray-300 space-y-2">
        <div>
          <span className="font-semibold">Prompt:</span> {t.prompt}
        </div>

        {t.status === "waiting_approval" && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 space-y-2">
            <div className="font-semibold text-amber-800">❓ Result is waiting for your approval</div>
            {t.result && (
              <div className="bg-white rounded p-2 border border-amber-100 max-h-40 overflow-y-auto">
                <MarkdownRenderer text={t.result} />
              </div>
            )}
            {!isRejecting ? (
              <div className="flex gap-2">
                <button
                  onClick={() => props.onApprove(t.id)}
                  className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  ✅ Approve
                </button>
                <button
                  onClick={() => props.onStartReject(t.id)}
                  className="flex-1 py-1.5 rounded-lg bg-red-100 text-red-700 font-bold hover:bg-red-200"
                >
                  ✏️ Revise
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <textarea
                  value={props.rejectFeedback}
                  onChange={(e) => props.onRejectFeedbackChange(e.target.value)}
                  placeholder="What needs to be fixed?"
                  rows={2}
                  className="w-full text-[11px] px-2 py-1.5 rounded border border-gray-300 resize-none dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => props.onReject(t.id)}
                    className="flex-1 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700"
                  >
                    Send Revision
                  </button>
                  <button
                    onClick={props.onCancelReject}
                    className="px-3 py-1.5 rounded-lg bg-gray-200 text-gray-600 hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {t.status !== "waiting_approval" && t.result && (
          <div className="bg-white rounded p-2 border border-gray-200 max-h-48 dark:bg-gray-900 dark:border-gray-700 overflow-y-auto">
            <MarkdownRenderer text={t.result} />
          </div>
        )}

        {t.outputFiles && t.outputFiles.length > 0 && (
          <div className="space-y-1">
            <span className="font-semibold">Output files:</span>
            {t.outputFiles.map((f) => (
              <button
                key={f}
                onClick={() => props.onViewFile(f)}
                className="block w-full text-left font-mono text-blue-600 hover:underline truncate"
              >
                📄 {f}
              </button>
            ))}
          </div>
        )}

        {t.error && <div className="text-red-600">Error: {t.error}</div>}
        {t.feedback && (
          <div className="bg-red-50 text-red-700 rounded p-1.5">Revision requested: {t.feedback}</div>
        )}
      </div>
    </details>
  );
}
