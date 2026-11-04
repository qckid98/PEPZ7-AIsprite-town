import { useUIStore } from "../store/uiStore";
import { ROOMS } from "../game/layout";

function cssColor(hex: number) {
  return `#${hex.toString(16).padStart(6, "0")}`;
}

export function FilterBar() {
  const activeFilter = useUIStore((s) => s.activeFilter);
  const setFilter = useUIStore((s) => s.setFilter);

  return (
    <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 flex flex-wrap justify-center gap-1.5 max-w-3xl px-4">
      <button
        onClick={() => setFilter(null)}
        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shadow transition ${
          activeFilter === null
            ? "bg-gray-800 text-white"
            : "bg-white/90 text-gray-600 hover:bg-white dark:bg-gray-800/90 dark:text-gray-200 dark:hover:bg-gray-700"
        }`}
      >
        Seluruh kantor
      </button>
      {ROOMS.map((room) => (
        <button
          key={room.id}
          onClick={() => setFilter(room.division)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold shadow transition ${
            activeFilter === room.division
              ? "bg-gray-800 text-white"
              : "bg-white/90 text-gray-600 hover:bg-white dark:bg-gray-800/90 dark:text-gray-200 dark:hover:bg-gray-700"
          }`}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: cssColor(room.color) }}
          />
          {room.division}
        </button>
      ))}
    </div>
  );
}
