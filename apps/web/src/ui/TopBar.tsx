import { useOfficeStore } from "../store/officeStore";
import { useUIStore } from "../store/uiStore";

export function TopBar() {
  const aiConfigured = useOfficeStore((s) => s.aiConfigured);
  const toggleControlRoom = useUIStore((s) => s.toggleControlRoom);
  const controlRoomOpen = useUIStore((s) => s.controlRoomOpen);
  const soundOn = useUIStore((s) => s.soundOn);
  const toggleSound = useUIStore((s) => s.toggleSound);
  const darkMode = useUIStore((s) => s.darkMode);
  const toggleDarkMode = useUIStore((s) => s.toggleDarkMode);
  // Badge: hasil menunggu persetujuan (sebelumnya hanya suara)
  const pending = useOfficeStore((s) => s.tasks.filter((t) => t.status === "waiting_approval").length);

  return (
    <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
      <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-xl shadow px-4 py-2 pointer-events-auto dark:bg-gray-800/90">
        <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
          P7
        </div>
        <div className="leading-tight">
          <div className="font-bold text-sm text-gray-800 dark:text-gray-100">PEPZ7</div>
          <div className="text-[10px] text-gray-500 dark:text-gray-400">AI Sprite Town · v0.2</div>
        </div>
      </div>

      <button
        onClick={toggleControlRoom}
        className={`px-4 py-2 rounded-full text-xs font-semibold shadow transition pointer-events-auto ${
          controlRoomOpen
            ? "bg-blue-600 text-white"
            : "bg-white/90 backdrop-blur text-gray-700 hover:bg-white dark:bg-gray-800/90 dark:text-gray-200 dark:hover:bg-gray-700"
        }`}
        title="Control Room (C)"
      >
        🎛 Control Room
        {pending > 0 && (
          <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-amber-900 animate-pulse">
            ❓{pending}
          </span>
        )}
      </button>

      <div className="flex-1" />

      {/* Toggle sound */}
      <button
        onClick={toggleSound}
        className="w-9 h-9 rounded-full bg-white/90 backdrop-blur shadow text-sm pointer-events-auto hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-700"
        title={soundOn ? "Mute sound (M)" : "Unmute sound (M)"}
      >
        {soundOn ? "🔔" : "🔕"}
      </button>

      {/* Toggle dark mode */}
      <button
        onClick={toggleDarkMode}
        className="w-9 h-9 rounded-full bg-white/90 backdrop-blur shadow text-sm pointer-events-auto hover:bg-white dark:bg-gray-800/90 dark:hover:bg-gray-700"
        title={darkMode ? "Light mode (D)" : "Dark mode (D)"}
      >
        {darkMode ? "☀️" : "🌙"}
      </button>

      <div
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-medium shadow pointer-events-auto ${
          aiConfigured
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300"
            : "bg-amber-50 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${aiConfigured ? "bg-emerald-500" : "bg-amber-500"}`}
        />
        {aiConfigured ? "AI API configured" : "API key not set"}
      </div>
    </div>
  );
}
