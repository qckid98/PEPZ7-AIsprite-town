// ---- Tipe dunia game (bebas dari Pixi) ----

export type TileType = "floor" | "wall" | "door" | "furniture";

export interface RoomDef {
  id: string;
  name: string; // sekaligus label filter divisi di UI
  color: number; // warna lantai ruangan
  x: number; // posisi grid (kiri-atas)
  y: number;
  w: number; // lebar dalam tile
  h: number; // tinggi dalam tile
  doorSide: "bottom" | "left" | "right"; // sisi tembok tempat pintu
  desks: Array<{ x: number; y: number }>; // posisi meja relatif terhadap ruangan
}

export interface GridPos {
  x: number;
  y: number;
}

export type AgentAnimState = "idle" | "walk" | "type";
