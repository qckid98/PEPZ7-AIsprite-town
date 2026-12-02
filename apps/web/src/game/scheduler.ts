// ============================================================
// Scheduler — memicu tick() tiap brain dengan jeda acak,
// supaya agen bergerak tidak serempak (terasa hidup).
// ============================================================

type Brain = { tick: () => Promise<void> };

export class Scheduler {
  private timers = new Map<Brain, ReturnType<typeof setTimeout>>();
  private running = false;

  constructor(private brains: Brain[]) {}

  start() {
    this.running = true;
    for (const brain of this.brains) {
      this.scheduleNext(brain, 1500 + Math.random() * 4000);
    }
  }

  private scheduleNext(brain: Brain, delay: number) {
    this.timers.set(
      brain,
      setTimeout(async () => {
        this.timers.delete(brain);
        if (!this.running) return;
        await brain.tick();
        this.scheduleNext(brain, 6000 + Math.random() * 10000);
      }, delay)
    );
  }

  stop() {
    this.running = false;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }
}
