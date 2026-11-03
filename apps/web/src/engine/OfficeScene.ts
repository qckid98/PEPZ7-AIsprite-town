import { Application, Container } from "pixi.js";
import { Camera } from "./Camera";
import { buildMap } from "./MapBuilder";
import { AgentSprite } from "./AgentSprite";
import { AgentAnimator } from "./AgentAnimator";
import { PathWalker } from "./PathWalker";
import { AgentBrain } from "../game/agentBrain";
import { Scheduler } from "../game/scheduler";
import { randomFloorInRoom, randomFloorAnywhere } from "../game/tilemap";
import { gridToIso } from "./IsoMath";
import { MAP_W, MAP_H } from "../game/layout";
import { loadAssets } from "./assets/AssetLoader";
import { emitAgentClicked } from "../lib/events";
import { useOfficeStore } from "../store/officeStore";
import type { AgentInfo } from "@pepz7/shared";

// ============================================================
// OfficeScene — root scene PixiJS.
// Aman terhadap double-mount React StrictMode: inisialisasi
// hanya jalan sekali (singleton), destroy menunggu init selesai.
// ============================================================

export class OfficeScene {
  private static instance: OfficeScene | null = null;
  private static initializing: Promise<OfficeScene> | null = null;

  /** Ambil (atau buat) satu-satunya instance scene. */
  static async acquire(canvasHost: HTMLElement): Promise<OfficeScene> {
    if (OfficeScene.instance) return OfficeScene.instance;
    if (OfficeScene.initializing) return OfficeScene.initializing;

    OfficeScene.initializing = (async () => {
      const scene = new OfficeScene();
      await scene.init(canvasHost);
      OfficeScene.instance = scene;
      OfficeScene.initializing = null;
      return scene;
    })();

    return OfficeScene.initializing;
  }

  static release() {
    OfficeScene.instance?.destroy();
    OfficeScene.instance = null;
  }

  // ----------------------------------------------------------

  private app = new Application();
  private animator = new AgentAnimator();
  private walker!: PathWalker;
  private scheduler: Scheduler | null = null;
  private agents = new Map<string, { sprite: AgentSprite; brain: AgentBrain }>();
  private world!: Container;
  private ready = false;
  private destroyed = false;
  private pendingAgents: AgentInfo[] | null = null;

  private async init(canvasHost: HTMLElement) {
    await this.app.init({
      background: 0x2b2d42,
      resizeTo: canvasHost,
      antialias: true,
    });
    if (this.destroyed) return;
    canvasHost.appendChild(this.app.canvas);

    await loadAssets();

    const { container: map } = buildMap();
    const world = new Container();
    world.sortableChildren = true;
    world.addChild(map);
    this.world = world;

    const camera = new Camera(world, canvasHost);
    this.app.stage.addChild(camera.container);

    const mapCenter = gridToIso({ x: MAP_W / 2, y: MAP_H / 2 });
    camera.centerOn(mapCenter.x, mapCenter.y, canvasHost);

    this.walker = new PathWalker(this.app.ticker);

    this.app.ticker.add((t) => {
      if (this.ready && !this.destroyed) this.animator.update(t.deltaTime);
    });

    this.ready = true;

    // Jika spawnAgents dipanggil sebelum init selesai, jalankan sekarang
    if (this.pendingAgents) {
      const infos = this.pendingAgents;
      this.pendingAgents = null;
      this.spawnAgents(infos);
    }
  }

  spawnAgents(infos: AgentInfo[]) {
    if (!this.ready) {
      // Init belum selesai — antre, diproses setelah ready
      this.pendingAgents = infos;
      return;
    }
    const store = useOfficeStore.getState();

    // Bersihkan agen lama (jika spawn ulang)
    for (const [, entry] of this.agents) {
      entry.sprite.root.destroy({ children: true });
      this.animator.remove(entry.sprite);
    }
    this.agents.clear();
    this.scheduler?.stop();

    const brains: AgentBrain[] = [];

    for (const info of infos) {
      const start = randomFloorInRoom(info.room) ?? randomFloorAnywhere();
      const sprite = new AgentSprite(info, start);
      sprite.root.zIndex = 100 + start.x + start.y;
      this.world.addChild(sprite.root);
      this.animator.add(sprite);

      sprite.root.on("pointertap", () => emitAgentClicked(info.id));

      const brain = new AgentBrain(sprite, info.room, {
        walker: this.walker,
        isBusy: (id) => useOfficeStore.getState().agents.get(id)?.info.status === "working",
        onStatusChange: (id, status) => useOfficeStore.getState().setAgentStatus(id, status),
      });

      this.agents.set(info.id, { sprite, brain });
      brains.push(brain);
      store.addAgent(info, sprite);
    }

    this.scheduler = new Scheduler(brains);
    this.scheduler.start();
  }

  agentStartWorking(agentId: string, taskTitle?: string) {
    const entry = this.agents.get(agentId);
    if (!entry || !this.ready) return;
    useOfficeStore.getState().setAgentStatus(agentId, "working");
    entry.sprite.setStatus("working");
    void entry.brain.startWorking();
    if (taskTitle) entry.sprite.showBubble(`🛠 ${taskTitle}`, 4000);
  }

  agentStopWorking(agentId: string, ok: boolean) {
    const entry = this.agents.get(agentId);
    if (!entry) return;
    entry.brain.stopWorking();
    entry.sprite.setStatus(ok ? "idle" : "failed");
    useOfficeStore.getState().setAgentStatus(agentId, ok ? "idle" : "failed");
    if (!ok) entry.sprite.showBubble("❌ Task gagal...", 4000);
  }

  agentChatBubble(agentId: string, text: string) {
    this.agents.get(agentId)?.sprite.showBubble(text, 5000);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.ready = false;
    this.scheduler?.stop();
    try {
      this.app.destroy(true, { children: true });
    } catch {
      /* abaikan error destroy saat unmount cepat */
    }
  }
}
