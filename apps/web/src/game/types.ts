// ---- Tipe dunia game (bebas dari Pixi) ----

export type TileType = "floor" | "wall" | "door" | "furniture" | "void";

export interface RoomDef {
  id: string;
  name: string;
  division: string;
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

export type AgentAnimState = "idle" | "walk" | "sit" | "type";
