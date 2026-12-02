import { useEffect } from "react";
import { useUIStore } from "../store/uiStore";
import { useChatStore } from "../store/chatStore";
import { ROOMS } from "../game/layout";

// ============================================================
// Keyboard shortcuts:
//   Esc   → tutup panel (chat / control room)
//   C     → toggle Ruang Kendali
//   M     → toggle sound
//   D     → toggle dark mode
//   1-9   → filter divisi ke-i
//   0     → reset filter (seluruh kantor)
// ============================================================

export function useKeyboardShortcuts() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Abaikan kombinasi Ctrl/Alt/Meta (Ctrl+C = copy, Ctrl+D = bookmark) dan saat mengetik di form
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      const ui = useUIStore.getState();
      const chat = useChatStore.getState();

      switch (e.key) {
        case "Escape":
          if (chat.openAgentId) chat.closeChat();
          else if (ui.controlRoomOpen) ui.closeControlRoom();
          break;
        case "c":
        case "C":
          ui.toggleControlRoom();
          break;
        case "m":
        case "M":
          ui.toggleSound();
          break;
        case "d":
        case "D":
          ui.toggleDarkMode();
          break;
        case "0":
          ui.setFilter(null);
          break;
        default: {
          const num = Number(e.key);
          if (num >= 1 && num <= ROOMS.length) {
            ui.setFilter(ROOMS[num - 1].name);
          }
        }
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
