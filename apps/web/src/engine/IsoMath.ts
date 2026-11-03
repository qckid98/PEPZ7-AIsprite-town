import type { GridPos } from "../game/types";

// ============================================================
// Matematika isometrik: konversi grid <-> koordinat layar.
// Tile diamond: lebar TILE_W, tinggi TILE_H (rasio 2:1).
// ============================================================

export const TILE_W = 64;
export const TILE_H = 32;

export function gridToIso(pos: GridPos): { x: number; y: number } {
  return {
    x: (pos.x - pos.y) * (TILE_W / 2),
    y: (pos.x + pos.y) * (TILE_H / 2),
  };
}

export function isoToGrid(px: number, py: number): GridPos {
  return {
    x: Math.round(py / TILE_H + px / TILE_W),
    y: Math.round(py / TILE_H - px / TILE_W),
  };
}

/** Titik tengah sebuah tile (untuk posisi sprite agen). */
export function gridToIsoCenter(pos: GridPos): { x: number; y: number } {
  const p = gridToIso(pos);
  return { x: p.x, y: p.y + TILE_H / 2 };
}
