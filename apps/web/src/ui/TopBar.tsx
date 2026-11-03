import { useOfficeStore } from "../store/officeStore";
import { useUIStore } from "../store/uiStore";

export function TopBar() {
  const aiConfigured = useOfficeStore((s) => s.aiConfigured);
  const toggleControlRoom = useUIStore((s) => s.toggleControlRoom);
  const controlRoomOpen = useUIStore((s) => s.controlRoomOpen);

  return (
    <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
      <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-xl shadow px-4 py-2 pointer-events-auto">
        <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
          P7
        </div>
        <div className="leading-tight">
          <div className="font-bold text-sm text-gray-800">PEPZ7</div>
          <div className="text-[10px] text-gray-500">AI Sprite Town · v0.1</div>
        </div>
      </div>

      <button
        onClick={toggleControlRoom}
        className={`px-4 py-2 rounded-full text-xs font-semibold shadow transition pointer-events-auto ${
          controlRoomOpen
            ? "bg-blue-600 text-white"
            : "bg-white/90 backdrop-blur text-gray-700 hover:bg-white"
        }`}
      >
        🎛 Ruang Kendali
      </button>

      <div className="flex-1" />

      <div
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-medium shadow pointer-events-auto ${
          aiConfigured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${aiConfigured ? "bg-emerald-500" : "bg-amber-500"}`}
        />
        {aiConfigured ? "API AI dikonfigurasi" : "API key belum diisi"}
      </div>
    </div>
  );
}
