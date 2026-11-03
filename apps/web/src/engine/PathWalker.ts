import { Ticker } from "pixi.js";
import type { AgentSprite } from "./AgentSprite";
import type { GridPos } from "../game/types";
import { gridToIsoCenter } from "./IsoMath";

// ============================================================
// PathWalker — gerakkan agen menyusuri path (daftar tile).
// Interpolasi linear antar tile via ticker; selesai -> Promise.
// ============================================================

const TILE_TIME_MS = 260; // durasi jalan per tile

export class PathWalker {
  constructor(private ticker: Ticker) {}

  walk(agent: AgentSprite, path: GridPos[]): Promise<void> {
    return new Promise((resolve) => {
      if (path.length === 0) {
        agent.setAnimState("idle");
        resolve();
        return;
      }

      agent.setAnimState("walk");
      let segIndex = 0;
      let segT = 0;
      let from = { ...agent.gridPos };

      const tick = (t: { deltaMS: number }) => {
        segT += t.deltaMS;
        const target = path[segIndex];
        const a = gridToIsoCenter(from);
        const b = gridToIsoCenter(target);
        const k = Math.min(1, segT / TILE_TIME_MS);

        agent.root.x = a.x + (b.x - a.x) * k;
        agent.root.y = a.y + (b.y - a.y) * k;

        if (k >= 1) {
          agent.setGridPos(target);
          from = target;
          segIndex++;
          segT = 0;
          if (segIndex >= path.length) {
            this.ticker.remove(tick);
            agent.setAnimState("idle");
            agent.syncScreenPos();
            resolve();
          }
        }
      };

      this.ticker.add(tick);
    });
  }
}
