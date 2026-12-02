import { Container, type Ticker } from "pixi.js";

// ============================================================
// Kamera: pan (drag + inersia) & zoom ke arah kursor, keduanya ber-damping
// frame-rate independent: k = 1 - e^(-dt/tau).
// Rumus damping: https://vixenengine.org/docs/api/vixen.engine.cameras/cameradamping
// Inersia & clamp: ide plugin decelerate/clamp pixi-viewport (tanpa dependensi).
// ============================================================

const DAMP_TAU_MS = 90; // makin kecil = makin responsif
const INERTIA_FRICTION = 0.85; // per 16.67 ms
const STOP_VEL = 0.01; // px/ms

export interface WorldBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Rentang posisi kamera yang valid pada satu sumbu. Dunia lebih kecil dari viewport → ditengahkan. */
function axisRange(view: number, lo: number, hi: number, s: number): [number, number] {
  const size = (hi - lo) * s;
  return size <= view
    ? [(view - size) / 2 - lo * s, (view - size) / 2 - lo * s]
    : [view - hi * s, -lo * s];
}

export class Camera {
  readonly container = new Container();
  private target = { x: 0, y: 0 };
  private targetScale = 1;
  private vel = { x: 0, y: 0 };
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private camStart = { x: 0, y: 0 };
  private lastMove = { x: 0, y: 0, t: 0 };

  minZoom = 0.4;
  maxZoom = 2.5;

  constructor(
    world: Container,
    private viewport: HTMLElement,
    private bounds: WorldBounds,
    ticker: Ticker
  ) {
    this.container.addChild(world);
    this.container.scale.set(1);
    ticker.add((t) => this.update(t.deltaMS));

    viewport.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.button !== 1) return;
      this.dragging = true;
      this.vel.x = this.vel.y = 0;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.camStart = { x: this.target.x, y: this.target.y };
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      // Geser 1:1 (tanpa lag); kecepatan dicatat untuk inersia setelah lepas
      this.target.x = this.camStart.x + (e.clientX - this.dragStart.x);
      this.target.y = this.camStart.y + (e.clientY - this.dragStart.y);
      this.clampTarget();
      this.container.position.set(this.target.x, this.target.y);

      const now = performance.now();
      const dt = now - this.lastMove.t;
      if (dt > 0 && dt < 100) {
        this.vel.x = this.vel.x * 0.7 + ((e.clientX - this.lastMove.x) / dt) * 0.3;
        this.vel.y = this.vel.y * 0.7 + ((e.clientY - this.lastMove.y) / dt) * 0.3;
      }
      this.lastMove = { x: e.clientX, y: e.clientY, t: now };
    });

    const up = () => {
      this.dragging = false;
      // Jari berhenti sebelum lepas → tanpa inersia
      if (performance.now() - this.lastMove.t > 80) this.vel.x = this.vel.y = 0;
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    viewport.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        // deltaY diskalakan: trackpad (delta kecil & sering) tidak melesat. deltaMode 1 = "lines" (Firefox mouse wheel)
        const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
        this.zoomBy(Math.exp(-dy * 0.0012), e.clientX, e.clientY);
      },
      { passive: false }
    );
  }

  get zoom() {
    return this.container.scale.x;
  }

  zoomBy(factor: number, cx: number, cy: number) {
    const rect = this.viewport.getBoundingClientRect();
    const mx = cx - rect.left;
    const my = cy - rect.top;

    const oldScale = this.targetScale;
    const newScale = Math.min(this.maxZoom, Math.max(this.minZoom, oldScale * factor));
    if (newScale === oldScale) return;

    // Zoom menuju posisi kursor, dihitung pada transform TARGET (yang dianimasikan, bukan skala saat ini)
    const wx = (mx - this.target.x) / oldScale;
    const wy = (my - this.target.y) / oldScale;
    this.targetScale = newScale;
    this.target.x = mx - wx * newScale;
    this.target.y = my - wy * newScale;
    this.clampTarget();
  }

  /** Posisikan kamera agar titik dunia berada di tengah viewport. */
  centerOn(worldX: number, worldY: number) {
    const rect = this.viewport.getBoundingClientRect();
    const s = this.targetScale;
    this.container.position.set(rect.width / 2 - worldX * s, rect.height / 2 - worldY * s);
    this.target = { x: this.container.x, y: this.container.y };
  }

  /** Tiap frame: inersia pan, lalu damping posisi & skala menuju target. */
  private update(dt: number) {
    if (!this.dragging && (Math.abs(this.vel.x) > STOP_VEL || Math.abs(this.vel.y) > STOP_VEL)) {
      this.target.x += this.vel.x * dt;
      this.target.y += this.vel.y * dt;
      const f = Math.pow(INERTIA_FRICTION, dt / 16.67);
      this.vel.x *= f;
      this.vel.y *= f;
      // Nabrak batas → berhenti pada sumbu itu
      const tx = this.target.x;
      const ty = this.target.y;
      this.clampTarget();
      if (this.target.x !== tx) this.vel.x = 0;
      if (this.target.y !== ty) this.vel.y = 0;
    }

    const k = 1 - Math.exp(-dt / DAMP_TAU_MS);
    const c = this.container;
    c.x += (this.target.x - c.x) * k;
    c.y += (this.target.y - c.y) * k;
    c.scale.set(c.scale.x + (this.targetScale - c.scale.x) * k);
  }

  /** Target saja yang di-clamp: posisi kini = interpolasi posisi valid → selalu valid juga. */
  private clampTarget() {
    const { width, height } = this.viewport.getBoundingClientRect();
    const s = this.targetScale;
    const [minX, maxX] = axisRange(width, this.bounds.left, this.bounds.right, s);
    const [minY, maxY] = axisRange(height, this.bounds.top, this.bounds.bottom, s);
    this.target.x = Math.min(maxX, Math.max(minX, this.target.x));
    this.target.y = Math.min(maxY, Math.max(minY, this.target.y));
  }
}
