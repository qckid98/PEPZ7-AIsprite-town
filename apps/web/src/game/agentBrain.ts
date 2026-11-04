import type { AgentSprite } from "../engine/AgentSprite";
import type { PathWalker } from "../engine/PathWalker";
import { findPath } from "./pathfinding";
import { randomFloorInRoom, randomFloorAnywhere } from "./tilemap";
import { ROOMS } from "./layout";

// ============================================================
// agentBrain — state machine perilaku agen:
//   idle → jalan ke ruangan lain → kerja sebentar → santai → dst.
// Agen yang sedang "working" (task dari server) tidak diganggu.
// ============================================================

const IDLE_QUIPS = [
  "Thinking of ideas...",
  "Coffee first ☕",
  "Checking to-do list...",
  "Quick stretch",
  "A productive day!",
  "Anything I can help with?",
  "Focus... focus...",
];

export interface BrainContext {
  walker: PathWalker;
  isBusy: (agentId: string) => boolean; // true jika sedang kerjakan task server
  onStatusChange: (agentId: string, status: "idle" | "walking" | "working") => void;
}

export class AgentBrain {
  private busy = false;

  constructor(
    private agent: AgentSprite,
    private homeRoomId: string,
    private ctx: BrainContext
  ) {}

  /** Tick perilaku — dipanggil scheduler secara berkala. */
  async tick() {
    if (this.busy || this.ctx.isBusy(this.agent.info.id)) return;
    this.busy = true;

    try {
      const roll = Math.random();

      if (roll < 0.45) {
        // Jalan ke ruangan acak
        const room = ROOMS[Math.floor(Math.random() * ROOMS.length)];
        const target = randomFloorInRoom(room.id) ?? randomFloorAnywhere();
        await this.walkTo(target);
        // "Kerja" sebentar di sana
        this.agent.setAnimState("type");
        this.ctx.onStatusChange(this.agent.info.id, "working");
        await sleep(2500 + Math.random() * 4000);
        this.agent.setAnimState("idle");
        this.ctx.onStatusChange(this.agent.info.id, "idle");
      } else if (roll < 0.7) {
        // Pulang ke ruangan sendiri
        const target = randomFloorInRoom(this.homeRoomId);
        if (target) await this.walkTo(target);
      } else if (roll < 0.85) {
        // Ngobrol sendiri (bubble)
        this.agent.showBubble(IDLE_QUIPS[Math.floor(Math.random() * IDLE_QUIPS.length)]);
      }
      // sisanya: diam saja
    } finally {
      this.busy = false;
    }
  }

  /** Perintah eksplisit: jalan ke tile tertentu (dipakai saat task server masuk). */
  async walkTo(target: { x: number; y: number }) {
    const path = await findPath(this.agent.gridPos, target);
    if (!path || path.length === 0) return;
    this.ctx.onStatusChange(this.agent.info.id, "walking");
    await this.ctx.walker.walk(this.agent, path.slice(1)); // slice(1): skip posisi awal
    this.ctx.onStatusChange(this.agent.info.id, "idle");
  }

  /** Agen mulai mengerjakan task — jalan ke meja & animasi ngetik. */
  async startWorking() {
    const target = randomFloorInRoom(this.homeRoomId);
    if (target) await this.walkTo(target);
    this.agent.setAnimState("type");
  }

  stopWorking() {
    this.agent.setAnimState("idle");
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
