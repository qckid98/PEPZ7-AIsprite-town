import type { Ticker } from "pixi.js";
import type { AgentSprite } from "./AgentSprite";
import type { GridPos } from "../game/types";
import { gridToIsoCenter, TILE_W, TILE_H } from "./IsoMath";

// ============================================================
// PathWalker — gerakkan agen menyusuri path (daftar waypoint tile).
// Kecepatan layar konstan; ease-in di segmen pertama & ease-out di terakhir
// (ramp = 2× durasi → kecepatan puncak = kecepatan normal, tanpa jerat).
// Satu agen maksimal satu walk aktif: walk baru membatalkan walk lama.
// ============================================================

const TILE_TIME_MS = 260; // durasi jalan per tile
const STEP_LEN = Math.hypot(TILE_W / 2, TILE_H / 2); // panjang layar 1 langkah tile (±35.8 px)

type Ease = "none" | "in" | "out" | "inout";
const EASE_FN: Record<Ease, (k: number) => number> = {
  none: (k) => k,
  in: (k) => k * k,
  out: (k) => 2 * k - k * k,
  inout: (k) => k * k * (3 - 2 * k),
};
const EASE_TIME: Record<Ease, number> = { none: 1, in: 2, out: 2, inout: 2 };

interface Segment {
  ax: number;
  ay: number; // layar: titik awal
  bx: number;
  by: number; // layar: titik akhir
  dur: number; // ms
  ease: Ease;
}

export class PathWalker {
  /** agent → pembatal walk aktif. graceful = selesaikan tile yang sedang diinjak dulu. */
  private active = new Map<AgentSprite, (graceful: boolean) => void>();

  constructor(private ticker: Ticker) {}

  /** Hentikan walk. graceful = tanpa snap: selesaikan langkah berjalan (≤260 ms) dulu. */
  cancel(agent: AgentSprite, graceful = false) {
    this.active.get(agent)?.(graceful);
  }

  walk(agent: AgentSprite, path: GridPos[]): Promise<void> {
    // Posisi layar sekarang dibaca SEBELUM cancel (cancel lama snap ke pusat tile)
    const startX = agent.root.x;
    const startY = agent.root.y;
    this.cancel(agent);
    if (path.length === 0) {
      agent.setAnimState("idle");
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      agent.setAnimState("walk");
      let segIndex = 0;
      let segT = 0;
      let from = { ...agent.gridPos };
      let seg!: Segment;
      let stopAfterSeg = false;

      const beginSeg = () => {
        // Segmen 0 mulai dari posisi layar aktual → menggantikan walk lain tidak menyebabkan snap
        const a = segIndex === 0 ? { x: startX, y: startY } : gridToIsoCenter(from);
        const b = gridToIsoCenter(path[segIndex]);
        const ease: Ease =
          path.length === 1 ? "inout" : segIndex === 0 ? "in" : segIndex === path.length - 1 ? "out" : "none";
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        seg = {
          ax: a.x,
          ay: a.y,
          bx: b.x,
          by: b.y,
          dur: Math.max(1, (len / STEP_LEN) * TILE_TIME_MS * EASE_TIME[ease]),
          ease,
        };
        segT = 0;
      };

      const finish = () => {
        this.ticker.remove(tick);
        this.active.delete(agent);
        agent.setAnimState("idle");
        agent.syncScreenPos();
        resolve();
      };

      const tick = (t: Ticker) => {
        segT += t.deltaMS;
        const k = EASE_FN[seg.ease](Math.min(1, segT / seg.dur));
        agent.root.x = seg.ax + (seg.bx - seg.ax) * k;
        agent.root.y = seg.ay + (seg.by - seg.ay) * k;
        if (k >= 1) {
          agent.setGridPos(path[segIndex]);
          from = path[segIndex];
          segIndex++;
          if (stopAfterSeg || segIndex >= path.length) return finish();
          beginSeg();
        }
      };

      this.active.set(agent, (graceful) => {
        if (graceful) stopAfterSeg = true;
        else finish();
      });
      beginSeg();
      this.ticker.add(tick);
    });
  }
}
