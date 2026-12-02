import type { AgentSprite } from "./AgentSprite";

// ============================================================
// AgentAnimator — sinkronisasi animState agen tiap frame.
// (Wrapper tipis sekarang; akan berisi logika frame spritesheet
//  saat asset pack dipasang.)
// ============================================================

export class AgentAnimator {
  private agents = new Set<AgentSprite>();

  add(agent: AgentSprite) {
    this.agents.add(agent);
  }

  remove(agent: AgentSprite) {
    this.agents.delete(agent);
  }

  /** zoom = skala kamera saat ini (untuk counter-scale label agen). */
  update(dt: number, zoom: number) {
    for (const a of this.agents) a.update(dt, zoom);
  }
}
