import { useEffect, useRef } from "react";
import { useOffice } from "./hooks/useOffice";
import { useSSE } from "./hooks/useSSE";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { onAgentClicked } from "./lib/events";
import { useChatStore } from "./store/chatStore";
import { useUIStore } from "./store/uiStore";
import { useOfficeStore } from "./store/officeStore";
import { ROOMS } from "./game/layout";
import { TopBar } from "./ui/TopBar";
import { FilterBar } from "./ui/FilterBar";
import { HintBar } from "./ui/HintBar";
import { ChatPanel } from "./ui/ChatPanel";
import { ControlRoom } from "./ui/ControlRoom";

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  useOffice(hostRef);
  useSSE();
  useKeyboardShortcuts();

  // Klik agen di canvas → buka panel chat
  useEffect(() => {
    return onAgentClicked((agentId) => {
      useChatStore.getState().openChat(agentId);
    });
  }, []);

  // Filter divisi → redupkan agen di luar filter
  const activeFilter = useUIStore((s) => s.activeFilter);
  const darkMode = useUIStore((s) => s.darkMode);
  const agents = useOfficeStore((s) => s.agents);

  useEffect(() => {
    for (const [, entry] of agents) {
      if (!entry.sprite) continue;
      const dimmed = activeFilter !== null && entry.info.room !== roomIdFromDivision(activeFilter);
      entry.sprite.root.alpha = dimmed ? 0.25 : 1;
    }
  }, [activeFilter, agents]);

  // Terapkan class "dark" ke <html> agar Tailwind dark: aktif
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  return (
    <div className={`relative w-full h-full ${darkMode ? "dark" : ""}`}>
      {/* Canvas PixiJS */}
      <div ref={hostRef} className="absolute inset-0" />

      {/* Overlay gelap untuk dark mode (tint di atas canvas) */}
      {darkMode && (
        <div className="absolute inset-0 z-10 pointer-events-none bg-indigo-950/45 mix-blend-multiply" />
      )}

      {/* UI overlay */}
      <TopBar />
      <FilterBar />
      <HintBar />
      <ChatPanel />
      <ControlRoom />
    </div>
  );
}

// Helper: cari room id dari nama divisi (untuk filter)
function roomIdFromDivision(division: string): string | null {
  return ROOMS.find((r) => r.division === division)?.id ?? null;
}
