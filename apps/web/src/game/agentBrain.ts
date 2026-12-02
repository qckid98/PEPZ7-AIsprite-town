import type { AgentSprite } from "../engine/AgentSprite";
import type { PathWalker } from "../engine/PathWalker";
import { findPath } from "./pathfinding";
import { randomFloorInRoom, randomFloorAnywhere } from "./tilemap";
import { ROOMS } from "./layout";
import type { GridPos } from "./types";

// ============================================================
// agentBrain — state machine perilaku agen:
//   idle → jalan ke ruangan lain → kerja sebentar → santai → dst.
// Task server (startWorking) selalu menang: perilaku idle cek ulang
// setelah setiap await dan menyerah bila task masuk di tengah jalan.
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
  isBusy: (agentId: string) => boolean; // true jika sedang kerjakan task server / chat
  onStatusChange: (agentId: string, status: "idle" | "walking" | "working") => void;
}

export class AgentBrain {
  private busy = false; // sedang menjalankan tick idle
  private working = false; // sedang mengerjakan task nyata dari server

  constructor(
    private agent: AgentSprite,
    private homeRoomId: string,
    private ctx: BrainContext
  ) {}

  /** Tick perilaku — dipanggil scheduler secara berkala. */
  async tick() {
    const id = this.agent.info.id;
    const interrupted = () => this.working || this.ctx.isBusy(id);
    if (this.busy || interrupted()) return;
    this.busy = true;

    try {
      const roll = Math.random();

      if (roll < 0.45) {
        // Jalan ke ruangan acak
        const room = ROOMS[Math.floor(Math.random() * ROOMS.length)];
        const target = randomFloorInRoom(room.id) ?? randomFloorAnywhere();
        await this.walkTo(target);
        if (interrupted()) return; // task masuk di tengah jalan → yield
        // "Kerja" sebentar di sana
        this.agent.setAnimState("type");
        this.ctx.onStatusChange(id, "working");
        await sleep(2500 + Math.random() * 4000);
        if (interrupted()) return;
        this.agent.setAnimState("idle");
        this.ctx.onStatusChange(id, "idle");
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

  /** Jalan ke tile tertentu. `force` = walk milik startWorking (boleh menimpa walk idle). */
  async walkTo(target: GridPos, force = false) {
    const id = this.agent.info.id;
    const path = await findPath(this.agent.gridPos, target);
    if (!path || path.length === 0) return;
    if (!force && this.working) return; // task masuk saat path dihitung → jangan rebut kursi
    this.ctx.onStatusChange(id, "walking");
    await this.ctx.walker.walk(this.agent, path.slice(1)); // slice(1): skip posisi awal
    if (!this.working) this.ctx.onStatusChange(id, "idle");
  }

  /** Agen mulai mengerjakan task — jalan ke meja & animasi ngetik. */
  async startWorking() {
    this.working = true;
    const target = randomFloorInRoom(this.homeRoomId);
    if (target) await this.walkTo(target, true);
    if (!this.working) return; // sudah di-stop saat masih jalan
    this.agent.setAnimState("type");
    this.ctx.onStatusChange(this.agent.info.id, "working");
  }

  stopWorking() {
    this.working = false;
    this.ctx.walker.cancel(this.agent, true); // selesaikan langkah berjalan (≤260 ms), tanpa snap
    this.agent.setAnimState("idle");
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
