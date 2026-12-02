import type { GridPos } from "./types";

// ============================================================
// Line-of-sight di grid + string pulling (perapihan path A*).
// Murni tanpa Pixi → bisa dicek dengan scripts/selfcheck.ts.
// Referensi: https://www.redblobgames.com/pathfinding/a-star/implementation.html
// ============================================================

type Walkable = ReadonlyArray<ReadonlyArray<number>>;

/**
 * Bresenham: true bila semua tile yang dilalui garis a→b walkable (1).
 * ponytail: diagonal boleh memotong sudut antara 2 rintangan — aman untuk layout kantor
 * (meja tersebar, tidak ada dua rintangan bertetangga diagonal).
 */
export function lineOfSight(a: GridPos, b: GridPos, walkable: Walkable): boolean {
  let x = a.x;
  let y = a.y;
  const dx = Math.abs(b.x - x);
  const dy = -Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1;
  const sy = y < b.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (walkable[y]?.[x] !== 1) return false;
    if (x === b.x && y === b.y) return true;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/** String pulling: buang waypoint yang masih terlihat lurus dari waypoint sebelumnya. */
export function smoothPath(path: GridPos[], walkable: Walkable): GridPos[] {
  if (path.length <= 2) return path;
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = path.length - 1;
    while (j > i + 1 && !lineOfSight(path[i], path[j], walkable)) j--;
    out.push(path[j]);
    i = j;
  }
  return out;
}
