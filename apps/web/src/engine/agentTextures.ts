import { Assets, Rectangle, Texture } from "pixi.js";
import { AGENT_WALK_FRAMES, agentFrameRects } from "../game/agentFrames";

// ============================================================
// agentTextures — sprite agen (Lexlom "VillagersSheet", Public Domain).
// 6 strip PNG (3 frame walk per karakter, horizontal) → Texture[].
// ============================================================

export const AGENT_COUNT = 6;

let strips: Texture[] = [];

/** Muat strip agen sekali per app; dipanggil OfficeScene.init sebelum agen spawn. */
export async function loadAgentTextures(): Promise<void> {
  const urls = Array.from({ length: AGENT_COUNT }, (_, i) => `agents/char${i}.png`);
  const loaded = await Assets.load(urls);
  strips = urls.map((u) => loaded[u] as Texture);
  // pixel art tetap tajam saat camera zoom (NF: nearest, bukan linear)
  for (const t of strips) t.source.scaleMode = "nearest";
}

/** 3 frame walk milik agen `charIndex` (sub-texture dari strip horizontal). */
export function getAgentFrames(charIndex: number): Texture[] {
  const strip = strips[charIndex % strips.length];
  return agentFrameRects(strip.width, strip.height).map(
    (r) => new Texture({ source: strip.source, frame: new Rectangle(r.x, r.y, r.w, r.h) })
  );
}