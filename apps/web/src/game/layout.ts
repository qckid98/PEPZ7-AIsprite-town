import type { RoomDef } from "./types";

// ============================================================
// Layout kantor — grid 34 x 20 tile
// Setiap ruangan punya warna lantai, pintu, dan meja.
// ============================================================

export const MAP_W = 34;
export const MAP_H = 20;

export const ROOMS: RoomDef[] = [
  {
    id: "it-studio",
    name: "IT Studio",
    division: "IT Studio",
    color: 0x3b82f6,
    x: 1,
    y: 1,
    w: 8,
    h: 6,
    doorSide: "bottom",
    desks: [
      { x: 2, y: 2 },
      { x: 4, y: 2 },
      { x: 6, y: 2 },
    ],
  },
  {
    id: "product-design",
    name: "Product Design",
    division: "Product Design",
    color: 0x06b6d4,
    x: 11,
    y: 1,
    w: 8,
    h: 6,
    doorSide: "bottom",
    desks: [
      { x: 2, y: 2 },
      { x: 5, y: 2 },
    ],
  },
  {
    id: "digital-marketing",
    name: "Digital Marketing",
    division: "Digital Marketing",
    color: 0x60a5fa,
    x: 21,
    y: 1,
    w: 8,
    h: 6,
    doorSide: "bottom",
    desks: [
      { x: 2, y: 2 },
      { x: 5, y: 2 },
    ],
  },
  {
    id: "konten",
    name: "Konten",
    division: "Konten",
    color: 0xa855f7,
    x: 1,
    y: 9,
    w: 8,
    h: 6,
    doorSide: "right",
    desks: [
      { x: 2, y: 2 },
      { x: 5, y: 2 },
    ],
  },
  {
    id: "meeting",
    name: "Ruang Meeting",
    division: "Meeting",
    color: 0x8b5cf6,
    x: 11,
    y: 9,
    w: 8,
    h: 6,
    doorSide: "bottom",
    desks: [
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ],
  },
  {
    id: "saham",
    name: "Saham",
    division: "Saham",
    color: 0xeab308,
    x: 21,
    y: 9,
    w: 8,
    h: 6,
    doorSide: "bottom",
    desks: [
      { x: 2, y: 2 },
      { x: 5, y: 2 },
    ],
  },
  {
    id: "direktur",
    name: "Direktur",
    division: "Direktur",
    color: 0xf59e0b,
    x: 1,
    y: 16,
    w: 6,
    h: 4,
    doorSide: "right",
    desks: [{ x: 3, y: 1 }],
  },
  {
    id: "ruang-santai",
    name: "Ruang Santai",
    division: "Ruang Santai",
    color: 0xf97316,
    x: 14,
    y: 16,
    w: 8,
    h: 4,
    doorSide: "bottom",
    desks: [{ x: 4, y: 1 }],
  },
  {
    id: "medic",
    name: "Medic",
    division: "Medic",
    color: 0x10b981,
    x: 25,
    y: 16,
    w: 6,
    h: 4,
    doorSide: "bottom",
    desks: [{ x: 3, y: 1 }],
  },
];

export const ROOM_BY_ID = new Map(ROOMS.map((r) => [r.id, r]));
