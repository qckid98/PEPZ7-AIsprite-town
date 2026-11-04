import { Container, Graphics, Text, TextStyle } from "pixi.js";
import type { AgentInfo } from "@pepz7/shared";
import type { AgentAnimState, GridPos } from "../game/types";
import { gridToIsoCenter } from "./IsoMath";

// ============================================================
// AgentSprite — 1 agen = 1 Container berisi:
// body (placeholder pixel-art), nameplate, status dot, bubble.
// Nanti body diganti AnimatedSprite dari asset pack.
// ============================================================

const STATUS_COLORS: Record<string, number> = {
  idle: 0x22c55e,
  walking: 0x3b82f6,
  working: 0xf59e0b,
  chatting: 0xa855f7,
  failed: 0xef4444,
};

export class AgentSprite {
  readonly root = new Container();
  readonly info: AgentInfo;

  private body: Graphics;
  private nameplate: Container;
  private statusDot: Graphics;
  private bubble: Container;
  private bubbleText: Text;
  private bob = 0;
  animState: AgentAnimState = "idle";
  gridPos: GridPos;

  constructor(info: AgentInfo, startPos: GridPos) {
    this.info = info;
    this.gridPos = { ...startPos };

    // ---- Body placeholder: karakter pixel-art sederhana ----
    this.body = new Graphics();
    this.drawBody(info.color);
    this.body.y = -34;

    // ---- Nameplate ----
    const plate = new Container();
    const labelStyle = new TextStyle({
      fontFamily: "monospace",
      fontSize: 9,
      fill: 0xffffff,
      fontWeight: "bold",
    });
    const nameText = new Text({ text: `${info.name} · ${info.role}`, style: labelStyle });
    nameText.anchor.set(0.5, 0);
    const pad = 5;
    const plateBg = new Graphics();
    const w = nameText.width + pad * 2;
    const h = nameText.height + pad;
    plateBg.roundRect(-w / 2, 0, w, h, 4).fill({ color: 0x111827, alpha: 0.75 });
    nameText.y = pad / 2;
    plate.addChild(plateBg, nameText);
    plate.y = -58;
    this.nameplate = plate;

    // ---- Status dot ----
    this.statusDot = new Graphics();
    this.setStatus(info.status);
    this.statusDot.x = -w / 2 - 6;
    this.statusDot.y = -58 + 6;

    // ---- Chat bubble (hidden default) ----
    this.bubble = new Container();
    this.bubbleText = new Text({
      text: "",
      style: new TextStyle({
        fontFamily: "monospace",
        fontSize: 9,
        fill: 0x111827,
        wordWrap: true,
        wordWrapWidth: 120,
      }),
    });
    this.bubbleText.anchor.set(0.5, 1);
    this.bubble.visible = false;
    this.bubble.y = -64;

    this.root.addChild(this.body, this.nameplate, this.statusDot, this.bubble);
    this.root.eventMode = "static";
    this.root.cursor = "pointer";

    this.syncScreenPos();
  }

  private drawBody(color: number, seated = false) {
    const g = this.body;
    g.clear();
    if (seated) {
      // ---- Pose duduk di kursi (lebih pendek dari berdiri) ----
      g.ellipse(0, 34, 10, 4).fill({ color: 0x000000, alpha: 0.18 });
      // Kursi: sandaran + dudukan kayu
      g.rect(-9, 14, 3, 18).fill(0x6b5138);
      g.rect(-8, 28, 16, 4).fill(0x8a6a48);
      // Kaki menekuk ke depan
      g.rect(-6, 24, 5, 5).fill(0x374151);
      g.rect(1, 24, 5, 5).fill(0x374151);
      g.rect(-6, 28, 5, 4).fill(0x1f2937); // sepatu
      g.rect(1, 28, 5, 4).fill(0x1f2937);
      // Badan (baju warna divisi)
      g.rect(-8, 14, 16, 14).fill(color);
      g.rect(-8, 14, 16, 3).fill({ color: 0xffffff, alpha: 0.25 });
      // Tangan ke depan (mengetik)
      g.rect(-11, 18, 3, 8).fill(0xfbbf24);
      g.rect(8, 18, 3, 8).fill(0xfbbf24);
      // Kepala
      g.rect(-7, 0, 14, 14).fill(0xfbbf24);
      g.rect(-7, 0, 14, 5).fill(0x4b3621); // rambut
      g.rect(-4, 7, 2, 3).fill(0x111827);
      g.rect(2, 7, 2, 3).fill(0x111827);
      return;
    }
    g.ellipse(0, 34, 10, 4).fill({ color: 0x000000, alpha: 0.18 });
    // Kaki
    g.rect(-6, 24, 5, 8).fill(0x374151);
    g.rect(1, 24, 5, 8).fill(0x374151);
    // Badan (baju warna divisi)
    g.rect(-8, 10, 16, 15).fill(color);
    g.rect(-8, 10, 16, 3).fill({ color: 0xffffff, alpha: 0.25 }); // highlight
    // Tangan
    g.rect(-11, 12, 3, 10).fill(0xfbbf24);
    g.rect(8, 12, 3, 10).fill(0xfbbf24);
    // Kepala
    g.rect(-7, -6, 14, 14).fill(0xfbbf24);
    // Rambut
    g.rect(-7, -6, 14, 5).fill(0x4b3621);
    // Mata
    g.rect(-4, 1, 2, 3).fill(0x111827);
    g.rect(2, 1, 2, 3).fill(0x111827);
  }

  setStatus(status: AgentInfo["status"]) {
    this.info.status = status;
    this.statusDot.clear();
    this.statusDot.circle(0, 0, 3.5).fill(STATUS_COLORS[status] ?? 0x9ca3af);
    this.statusDot.circle(0, 0, 3.5).stroke({ color: 0xffffff, width: 1 });
  }

  private seated = false;

  setAnimState(state: AgentAnimState) {
    const wasSeated = this.seated;
    this.seated = state === "type";
    if (wasSeated !== this.seated) {
      this.drawBody(this.info.color, this.seated);
    }
    this.animState = state;
  }

  setGridPos(pos: GridPos) {
    this.gridPos = { ...pos };
  }

  syncScreenPos() {
    const p = gridToIsoCenter(this.gridPos);
    this.root.x = p.x;
    this.root.y = p.y;
  }

  /** Tampilkan bubble chat sementara (ms). */
  showBubble(text: string, durationMs = 3500) {
    this.bubbleText.text = text.length > 80 ? text.slice(0, 77) + "..." : text;
    const w = this.bubbleText.width + 12;
    const h = this.bubbleText.height + 8;
    const bg = new Graphics();
    bg.roundRect(-w / 2, -h, w, h, 5).fill(0xffffff).stroke({ color: 0xd1d5db, width: 1 });
    bg.poly([-4, 0, 4, 0, 0, 5]).fill(0xffffff); // ekor bubble
    this.bubble.removeChildren();
    this.bubble.addChild(bg, this.bubbleText);
    this.bubble.visible = true;
    setTimeout(() => (this.bubble.visible = false), durationMs);
  }

  /** Dipanggil tiap frame: animasi bob (idle) & goyang (walk). */
  update(dt: number) {
    if (this.animState === "walk") {
      this.bob += dt * 0.35;
      this.body.y = -34 + Math.abs(Math.sin(this.bob)) * -3;
      this.body.rotation = Math.sin(this.bob) * 0.06;
    } else if (this.animState === "type") {
      this.bob += dt * 0.5;
      this.body.y = -34 + Math.sin(this.bob) * 0.8; // getar ngetik cepat
      this.body.rotation = 0;
    } else {
      this.bob += dt * 0.08;
      this.body.y = -34 + Math.sin(this.bob) * 1.5; // napas halus
      this.body.rotation = 0;
    }
  }
}
