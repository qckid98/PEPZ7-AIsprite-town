// Self-check logika murni web (tanpa framework):
//   pnpm --filter @pepz7/web run selfcheck     (Node >= 24: .ts dijalankan langsung)
import assert from "node:assert/strict";
import { lineOfSight, smoothPath } from "../src/game/lineOfSight.ts";

// Grid 5x5: kolom x=2 tembok, pintu di (2,4)
const W = [
  [1, 1, 0, 1, 1],
  [1, 1, 0, 1, 1],
  [1, 1, 0, 1, 1],
  [1, 1, 0, 1, 1],
  [1, 1, 1, 1, 1],
];
const p = (x: number, y: number) => ({ x, y });

// ---- lineOfSight ----
assert.equal(lineOfSight(p(0, 0), p(0, 0), W), true, "titik sama");
assert.equal(lineOfSight(p(0, 0), p(1, 0), W), true, "tetangga bebas");
assert.equal(lineOfSight(p(0, 0), p(1, 1), W), true, "diagonal bebas");
assert.equal(lineOfSight(p(0, 0), p(4, 0), W), false, "tembok menghalangi");
assert.equal(lineOfSight(p(0, 4), p(4, 4), W), true, "lewat pintu");
assert.equal(lineOfSight(p(0, 0), p(1, 4), W), true, "menurun di sisi kiri");
assert.equal(lineOfSight(p(0, 3), p(1, 4), W), true, "diagonal ke pintu");
assert.equal(lineOfSight(p(0, 2), p(2, 4), W), true, "diagonal menyusuri sudut tembok (lewat (1,3) & pintu)");

// ---- smoothPath: path A* 9 titik -> 3 waypoint (start, tikungan, tujuan) ----
const zigzag = [p(0, 0), p(0, 1), p(0, 2), p(0, 3), p(0, 4), p(1, 4), p(2, 4), p(3, 4), p(4, 4)];
assert.deepEqual(smoothPath(zigzag, W), [p(0, 0), p(1, 4), p(4, 4)], "string pulling");
assert.deepEqual(smoothPath([p(0, 0), p(1, 0)], W), [p(0, 0), p(1, 0)], "path pendek tak disentuh");
assert.deepEqual(smoothPath([], W), [], "path kosong");

console.log("selfcheck OK");
