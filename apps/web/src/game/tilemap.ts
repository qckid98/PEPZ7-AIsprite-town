import { MAP_W, MAP_H, ROOMS } from "./layout";
import type { TileType } from "./types";

// ============================================================
// Bangun grid tile: wall di tepi ruangan, pintu, koridor.
// Agen hanya bisa jalan di tile "floor" & "door".
// ============================================================

export interface TileMap {
  tiles: TileType[][];
  walkable: number[][]; // 1 = bisa diinjak, 0 = tidak (untuk EasyStar)
}

let cache: TileMap | null = null;

export function getTileMap(): TileMap {
  if (cache) return cache;

  const tiles: TileType[][] = Array.from({ length: MAP_H }, () =>
    Array.from({ length: MAP_W }, () => "floor" as TileType)
  );

  for (const room of ROOMS) {
    const x1 = room.x;
    const y1 = room.y;
    const x2 = room.x + room.w - 1;
    const y2 = room.y + room.h - 1;

    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        // Area dalam ruangan tetap floor; tepi jadi wall
        tiles[y][x] = "floor";
      }
    }
    // Tembok (1 tile tebal) di tepi ruangan
    for (let x = x1; x <= x2; x++) {
      tiles[y1][x] = "wall";
      tiles[y2][x] = "wall";
    }
    for (let y = y1; y <= y2; y++) {
      tiles[y][x1] = "wall";
      tiles[y][x2] = "wall";
    }

    // Pintu di tengah sisi yang dipilih
    if (room.doorSide === "bottom") {
      tiles[y2][room.x + Math.floor(room.w / 2)] = "door";
    } else if (room.doorSide === "left") {
      tiles[room.y + Math.floor(room.h / 2)][x1] = "door";
    } else {
      tiles[room.y + Math.floor(room.h / 2)][x2] = "door";
    }

    // Meja (tidak bisa diinjak, tapi agen bisa duduk di sampingnya)
    for (const desk of room.desks) {
      const dx = room.x + desk.x;
      const dy = room.y + desk.y;
      if (dx > x1 && dx < x2 && dy > y1 && dy < y2) {
        tiles[dy][dx] = "furniture";
      }
    }
  }

  const walkable = tiles.map((row) =>
    row.map((t) => (t === "floor" || t === "door" ? 1 : 0))
  );

  cache = { tiles, walkable };
  return cache;
}

/** Cari posisi pintu sebuah ruangan (koordinat grid). */
export function getDoorPos(roomId: string): { x: number; y: number } | null {
  const { tiles } = getTileMap();
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return null;
  const x1 = room.x;
  const y1 = room.y;
  const x2 = room.x + room.w - 1;
  const y2 = room.y + room.h - 1;
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      if (tiles[y][x] === "door") return { x, y };
    }
  }
  return null;
}

/** Cari tile acak yang bisa diinjak di dalam sebuah ruangan. */
export function randomFloorInRoom(roomId: string): { x: number; y: number } | null {
  const { walkable } = getTileMap();
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return null;
  const candidates: Array<{ x: number; y: number }> = [];
  for (let y = room.y + 1; y < room.y + room.h - 1; y++) {
    for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
      if (walkable[y]?.[x] === 1) candidates.push({ x, y });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** Cari tile acak yang bisa diinjak di seluruh peta. */
export function randomFloorAnywhere(): { x: number; y: number } {
  const { walkable } = getTileMap();
  for (;;) {
    const x = Math.floor(Math.random() * MAP_W);
    const y = Math.floor(Math.random() * MAP_H);
    if (walkable[y]?.[x] === 1) return { x, y };
  }
}
