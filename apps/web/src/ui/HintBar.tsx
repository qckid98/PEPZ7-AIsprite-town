export function HintBar() {
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-white/85 backdrop-blur rounded-full shadow px-5 py-1.5 text-[11px] text-gray-600 dark:bg-gray-800/85 dark:text-gray-300">
      Click an agent to chat · Drag to pan · Scroll to zoom · 🎛 C: Control · 1-9: Filter ·
      Esc: Close
    </div>
  );
}
