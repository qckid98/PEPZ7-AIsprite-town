import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setSoundEnabled } from "../lib/sound";

interface UIState {
  activeFilter: string | null;
  controlRoomOpen: boolean;
  soundOn: boolean;
  darkMode: boolean;
  setFilter: (division: string | null) => void;
  toggleControlRoom: () => void;
  closeControlRoom: () => void;
  toggleSound: () => void;
  toggleDarkMode: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      activeFilter: null,
      controlRoomOpen: false,
      soundOn: true,
      darkMode: false,
      setFilter: (division) =>
        set((s) => ({ activeFilter: s.activeFilter === division ? null : division })),
      toggleControlRoom: () => set((s) => ({ controlRoomOpen: !s.controlRoomOpen })),
      closeControlRoom: () => set({ controlRoomOpen: false }),
      toggleSound: () => {
        const next = !get().soundOn;
        setSoundEnabled(next);
        set({ soundOn: next });
      },
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
    }),
    {
      name: "pepz7-ui",
      partialize: (s) => ({ soundOn: s.soundOn, darkMode: s.darkMode }),
      onRehydrateStorage: () => (state) => {
        // Terapkan preferensi sound saat store dipulihkan
        if (state) setSoundEnabled(state.soundOn);
      },
    }
  )
);
