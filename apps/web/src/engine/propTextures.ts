import { Assets, Texture } from "pixi.js";

// ============================================================
// propTextures — sprite furnitur (romegd "Isometric Pixel Props").
// Pre-scaled ke grid tile 64×32; disimpan di public/props/.
// Lantai & tembok tetap Graphics (MapBuilder) — bukan sprite.
// ============================================================

const CACHE = new Map<string, Texture>();

const PROP_NAMES = [
  "Desk_Straight", "Reception_Desk", "Meeting_Table",
  "Monitor", "Keyboard_Mouse", "Laptop_Open",
  "Cubby_Shelf", "Sofa_Modular", "Coffee_Table",
  "Monstera",
] as const;

export type PropName = (typeof PROP_NAMES)[number];

/** Muat semua prop texture sekali; panggil OfficeScene.init. */
export async function loadPropTextures(): Promise<void> {
  if (CACHE.size > 0) return; // idempoten
  const urls = PROP_NAMES.map((n) => `props/${n}.png`);
  const loaded = await Assets.load(urls);
  for (const n of PROP_NAMES) {
    const t = loaded[`props/${n}.png`] as Texture;
    t.source.scaleMode = "nearest";
    CACHE.set(n, t);
  }
}

export function getProp(name: PropName): Texture {
  const t = CACHE.get(name);
  if (!t) throw new Error(`Prop not loaded: ${name}`);
  return t;
}

/** Anchor ratio (ground_x/sprite_w, ground_y/sprite_h) dari pieces.csv. */
export function propAnchor(name: PropName): { x: number; y: number } {
  const map: Record<string, [number, number]> = {
    Desk_Straight: [0.5, 0.713],
    Reception_Desk: [0.5, 0.729],
    Meeting_Table: [0.5, 0.668],
    Monitor: [0.5, 0.714],
    Keyboard_Mouse: [0.5, 0.523],
    Laptop_Open: [0.5, 0.591],
    Cubby_Shelf: [0.5, 0.777],
    Sofa_Modular: [0.5, 0.686],
    Coffee_Table: [0.5, 0.691],
    Monstera: [0.5, 0.75],
  };
  const a = map[name] ?? [0.5, 0.5];
  return { x: a[0], y: a[1] };
}