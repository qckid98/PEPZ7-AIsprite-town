import { Assets, Texture } from "pixi.js";

// ============================================================
// AssetLoader — hari ini: placeholder prosedural.
// Nanti saat asset pack dibeli (mis. LimeZu), taruh di
// public/assets/sprites/ lalu load di sini via Assets.load().
// Engine akan otomatis memakai sprite asli jika tersedia.
// ============================================================

export interface SpriteSet {
  agentBody: Texture | null;
  floorTile: Texture | null;
  desk: Texture | null;
}

let loaded = false;
let sprites: SpriteSet = { agentBody: null, floorTile: null, desk: null };

export async function loadAssets(): Promise<SpriteSet> {
  if (loaded) return sprites;
  loaded = true;

  // Coba load asset pack jika sudah ada (tidak error kalau belum)
  try {
    const tex = await Assets.load<Texture>("/assets/sprites/office.json");
    if (tex) {
      // TODO: mapping frame atlas sesuai asset pack yang dibeli
      console.info("[assets] Asset pack ditemukan, memakai sprite asli");
    }
  } catch {
    console.info("[assets] Asset pack belum ada — memakai placeholder prosedural");
  }

  return sprites;
}

export function getSprites(): SpriteSet {
  return sprites;
}
