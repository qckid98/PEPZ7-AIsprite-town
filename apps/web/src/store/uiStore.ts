import { create } from "zustand";

interface UIState {
  activeFilter: string | null; // division id, null = semua
  controlRoomOpen: boolean;
  setFilter: (division: string | null) => void;
  toggleControlRoom: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeFilter: null,
  controlRoomOpen: false,
  setFilter: (division) =>
    set((s) => ({ activeFilter: s.activeFilter === division ? null : division })),
  toggleControlRoom: () => set((s) => ({ controlRoomOpen: !s.controlRoomOpen })),
}));
