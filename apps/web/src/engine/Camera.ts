import { Container } from "pixi.js";

// ============================================================
// Kamera: pan (drag mouse) + zoom (scroll wheel, ke arah kursor).
// ============================================================

export class Camera {
  readonly container: Container;
  private scaleTarget = 1;
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private camStart = { x: 0, y: 0 };

  minZoom = 0.4;
  maxZoom = 2.5;

  constructor(world: Container, viewport: HTMLElement) {
    this.container = new Container();
    this.container.addChild(world);
    this.container.scale.set(1);

    viewport.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.button !== 1) return;
      this.dragging = true;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.camStart = { x: this.container.x, y: this.container.y };
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      this.container.x = this.camStart.x + (e.clientX - this.dragStart.x);
      this.container.y = this.camStart.y + (e.clientY - this.dragStart.y);
    });
    window.addEventListener("pointerup", () => {
      this.dragging = false;
    });

    viewport.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        this.zoomBy(factor, e.clientX, e.clientY, viewport);
      },
      { passive: false }
    );
  }

  zoomBy(factor: number, cx: number, cy: number, viewport: HTMLElement) {
    const rect = viewport.getBoundingClientRect();
    const mx = cx - rect.left;
    const my = cy - rect.top;

    const oldScale = this.container.scale.x;
    const newScale = Math.min(this.maxZoom, Math.max(this.minZoom, oldScale * factor));
    if (newScale === oldScale) return;

    // Zoom menuju posisi kursor
    const worldX = (mx - this.container.x) / oldScale;
    const worldY = (my - this.container.y) / oldScale;
    this.container.scale.set(newScale);
    this.container.x = mx - worldX * newScale;
    this.container.y = my - worldY * newScale;
    this.scaleTarget = newScale;
  }

  /** Posisikan kamera agar titik dunia berada di tengah viewport. */
  centerOn(worldX: number, worldY: number, viewport: HTMLElement) {
    const rect = viewport.getBoundingClientRect();
    const s = this.container.scale.x;
    this.container.x = rect.width / 2 - worldX * s;
    this.container.y = rect.height / 2 - worldY * s;
  }

  get zoom() {
    return this.scaleTarget;
  }
}
