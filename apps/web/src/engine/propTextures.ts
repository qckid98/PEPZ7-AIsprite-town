import { Assets, Texture } from "pixi.js";

// ============================================================
// propTextures — sprite furnitur/map (romegd "Isometric Pixel Props").
// Semua sprite pre-scaled ke grid tile 64×32; disimpan di public/props/.
// ============================================================

const CACHE = new Map<string, Texture>();

/** Daftar prop yang akan dimuat. Key = nama file (tanpa .png). */
const PROP_NAMES = [
  // floor & walls
  "Floor_Vinyl_2x2", "Floor_Carpet_2x2", "Wall_2m",
  // furniture
  "Desk_Straight", "Ergo_Chair", "Guest_Chair", "Meeting_Chair",
  "Meeting_Table", "Reception_Desk", "Sofa_Modular", "Coffee_Table",
  "Cubby_Shelf", "Standing_Desk", "Open_Shelf",
  // tech
  "Monitor", "Keyboard_Mouse", "Laptop_Open", "Mini_PC",
  // stationery
  "Mug", "Pen_Cup", "Sticky_Notes", "Notebook",
  // kitchen
  "Water_Cooler", "Espresso_Machine", "Mini_Fridge", "Microwave",
  // plants/decor
  "Monstera", "Snake_Plant", "Fiddle_Leaf", "Cactus", "Succulents",
  "LED_Desk_Lamp",
] as const;

export type PropName = (typeof PROP_NAMES)[number];

/** Muat semua prop texture sekali; panggil OfficeScene.init setelah loadAgentTextures. */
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

/**
 * Anchor ratio berdasarkan CSV ground_x / sprite_w, ground_y / sprite_h.
 * Karena pre-scale uniform, ratio tidak berubah.
 */
export function propAnchor(name: PropName): { x: number; y: number } {
  // pre-computed dari pieces.csv (ground_x / sprite_w, ground_y / sprite_h)
  const map: Record<string, [number, number]> = {
    Desk_Straight: [0.5, 0.713],
    Ergo_Chair: [0.5, 0.784],
    Guest_Chair: [0.5, 0.78],
    Meeting_Chair: [0.5, 0.78],
    Meeting_Table: [0.5, 0.668],
    Reception_Desk: [0.5, 0.729],
    Sofa_Modular: [0.5, 0.686],
    Coffee_Table: [0.5, 0.691],
    Cubby_Shelf: [0.5, 0.777],
    Standing_Desk: [0.5, 0.746],
    Open_Shelf: [0.5, 0.838],
    Monitor: [0.5, 0.714],
    Keyboard_Mouse: [0.5, 0.523],
    Laptop_Open: [0.5, 0.591],
    Mini_PC: [0.5, 0.563],
    Mug: [0.5, 0.604],
    Pen_Cup: [0.5, 0.661],
    Sticky_Notes: [0.5, 0.521],
    Notebook: [0.5, 0.518],
    Water_Cooler: [0.5, 0.861],
    Espresso_Machine: [0.5, 0.695],
    Mini_Fridge: [0.5, 0.78],
    Microwave: [0.5, 0.607],
    Monstera: [0.5, 0.75],
    Snake_Plant: [0.5, 0.822],
    Fiddle_Leaf: [0.5, 0.828],
    Cactus: [0.5, 0.795],
    Succulents: [0.5, 0.609],
    LED_Desk_Lamp: [0.5, 0.708],
    Floor_Vinyl_2x2: [0.5, 0.509],
    Floor_Carpet_2x2: [0.5, 0.509],
    Wall_2m: [0.5, 0.828],
  };
  const a = map[name] ?? [0.5, 0.5];
  return { x: a[0], y: a[1] };
}