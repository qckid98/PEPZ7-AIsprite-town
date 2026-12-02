import EasyStar from "easystarjs";
import { getTileMap } from "./tilemap";
import { smoothPath } from "./lineOfSight";
import type { GridPos } from "./types";

// ============================================================
// Wrapper EasyStar.js — A* pathfinding di grid walkable.
// API async (callback) -> kita bungkus jadi Promise.
// Hasil A* dirapikan (string pulling) supaya agen tidak berjalan tangga.
// ============================================================

const easystar = new EasyStar.js();
const { walkable } = getTileMap();

easystar.setGrid(walkable);
easystar.setAcceptableTiles([1]);

export function findPath(from: GridPos, to: GridPos): Promise<GridPos[] | null> {
  return new Promise((resolve) => {
    try {
      easystar.findPath(from.x, from.y, to.x, to.y, (path) => {
        resolve(path ? smoothPath(path.map((p) => ({ x: p.x, y: p.y })), walkable) : null);
      });
      easystar.calculate();
    } catch {
      resolve(null);
    }
  });
}
