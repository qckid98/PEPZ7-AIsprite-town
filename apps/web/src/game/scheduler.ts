// ============================================================
// Scheduler — memicu tick() tiap brain dengan jeda acak,
// supaya agen bergerak tidak serempak (terasa hidup).
// ============================================================

export class Scheduler {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private running = false;

  constructor(private brains: Array<{ tick: () => Promise<void> }>) {}

  start() {
    this.running = true;
    for (const brain of this.brains) {
      this.scheduleNext(brain, 1500 + Math.random() * 4000);
    }
  }

  private scheduleNext(brain: { tick: () => Promise<void> }, delay: number) {
    const t = setTimeout(async () => {
      if (!this.running) return;
      await brain.tick();
      this.scheduleNext(brain, 6000 + Math.random() * 10000);
    }, delay);
    this.timers.push(t);
  }

  stop() {
    this.running = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
