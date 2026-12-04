import { Container, Sprite, Text, TextStyle } from "pixi.js";
import { MAP_W, MAP_H, ROOMS } from "../game/layout";
import { getTileMap } from "../game/tilemap";
import { gridToIso, TILE_W, TILE_H } from "./IsoMath";
import { getProp, propAnchor } from "./propTextures";
import type { PropName } from "./propTextures";

// ============================================================
// MapBuilder — render peta isometrik dari tilemap:
// lantai Floor_Vinyl_2x2, tembok Wall_2m, furnitur (romegd),
// dan label nama ruangan.
// ============================================================

/** Buat sprite dari prop + anchor otomatis dari CSV ground point. */
function sprite(name: PropName): Sprite {
  const s = new Sprite(getProp(name));
  const a = propAnchor(name);
  s.anchor.set(a.x, a.y);
  return s;
}

/** Tentukan prop untuk tile furnitur berdasarkan ruangan. */
function deskProp(roomId: string): { desk: PropName; chair: PropName } {
  if (roomId === "meeting") return { desk: "Meeting_Table", chair: "Meeting_Chair" };
  if (roomId === "direktur") return { desk: "Reception_Desk", chair: "Ergo_Chair" };
  return { desk: "Desk_Straight", chair: "Ergo_Chair" };
}

export function buildMap(): Container {
  const container = new Container();
  const { tiles } = getTileMap();

  // ---- Lantai: Floor_Vinyl_2x2 tiap 2×2 tile ----
  // ponytail: ruangan tanpa floor personal; semua pakai vinyl netral.
  const floorLayer = new Container();
  for (let y = 0; y < MAP_H - 1; y += 2) {
    for (let x = 0; x < MAP_W - 1; x += 2) {
      // cek apakah 2×2 area ini sepenuhnya floor/door (bukan wall)
      let allOpen = true;
      for (let dy = 0; dy < 2 && allOpen; dy++) {
        for (let dx = 0; dx < 2 && allOpen; dx++) {
          if (tiles[y + dy]?.[x + dx] === "wall") allOpen = false;
        }
      }
      if (!allOpen) continue;
      const s = sprite("Floor_Vinyl_2x2");
      const center = gridToIso({ x: x + 1, y: y + 1 });
      s.x = center.x;
      s.y = center.y;
      floorLayer.addChild(s);
    }
  }
  container.addChild(floorLayer);

  // ---- Tembok: Wall_2m di tiap tile wall ----
  const wallLayer = new Container();
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (tiles[y][x] !== "wall") continue;
      const s = sprite("Wall_2m");
      const iso = gridToIso({ x, y });
      s.x = iso.x;
      s.y = iso.y;
      wallLayer.addChild(s);
    }
  }
  container.addChild(wallLayer);

  // ---- Furnitur ----
  const furnitureLayer = new Container();
  for (const room of ROOMS) {
    const { desk, chair } = deskProp(room.id);

    // Meeting room: satu meja besar di tengah (bukan per-tile desk)
    if (room.id === "meeting") {
      const cx = room.x + Math.floor(room.w / 2);
      const cy = room.y + Math.floor(room.h / 2);
      const iso = gridToIso({ x: cx, y: cy });
      const mt = sprite("Meeting_Table");
      mt.x = iso.x;
      mt.y = iso.y;
      furnitureLayer.addChild(mt);

      // Kursi meeting di 4 sisi
      const chairSpots = [
        { x: cx - 1, y: cy + 1 }, // depan
        { x: cx + 2, y: cy },     // kanan
        { x: cx - 1, y: cy - 2 }, // belakang
        { x: cx - 3, y: cy },     // kiri
      ];
      for (const cs of chairSpots) {
        const cIso = gridToIso(cs);
        const c = sprite("Meeting_Chair");
        c.x = cIso.x;
        c.y = cIso.y;
        furnitureLayer.addChild(c);
      }
      continue; // skip per-desk loop untuk meeting room
    }

    for (const d of room.desks) {
      const gx = room.x + d.x;
      const gy = room.y + d.y;
      const iso = gridToIso({ x: gx, y: gy });

      // Bayangan prop di lantai
      const shadow = new Sprite(getProp(desk));
      shadow.anchor.set(propAnchor(desk).x, propAnchor(desk).y);
      shadow.alpha = 0.12;
      shadow.tint = 0x000000;
      shadow.x = iso.x;
      shadow.y = iso.y + 4;
      furnitureLayer.addChild(shadow);

      // Meja
      const deskSpr = sprite(desk);
      deskSpr.x = iso.x;
      deskSpr.y = iso.y;
      furnitureLayer.addChild(deskSpr);

      // Monitor + keyboard (hanya untuk desk standar)
      if (room.id !== "meeting" && room.id !== "ruang-santai") {
        if (room.id === "direktur") {
          // Direktur pakai laptop, bukan monitor+keyboard
          const lap = sprite("Laptop_Open");
          lap.x = iso.x - 2;
          lap.y = iso.y - 12;
          furnitureLayer.addChild(lap);
        } else {
          const mon = sprite("Monitor");
          mon.x = iso.x - 6;
          mon.y = iso.y - 14;
          furnitureLayer.addChild(mon);

          const kb = sprite("Keyboard_Mouse");
          kb.x = iso.x + 4;
          kb.y = iso.y - 5;
          furnitureLayer.addChild(kb);
        }
      }

      // Kursi (di depan meja, y tile + 1)
      const cy = gy + 1;
      if (cy < MAP_H && tiles[cy]?.[gx] !== "wall") {
        const cIso = gridToIso({ x: gx, y: cy });
        const chairSpr = sprite(chair);
        chairSpr.x = cIso.x;
        chairSpr.y = cIso.y;
        furnitureLayer.addChild(chairSpr);
      }
    }

    // Bookshelf di tembok belakang
    if (room.id !== "meeting" && room.id !== "ruang-santai") {
      const shelfSpots = [room.x + 1, room.x + room.w - 2];
      const sy = room.y - 1;
      for (const sx of shelfSpots) {
        if (tiles[sy]?.[sx] !== "wall") continue;
        const iso = gridToIso({ x: sx, y: sy });
        const shelf = sprite("Cubby_Shelf");
        shelf.x = iso.x;
        shelf.y = iso.y - 8; // naikkan agar di balik tembok atas
        furnitureLayer.addChild(shelf);
      }
    }

    // Lounge: sofa set
    if (room.id === "ruang-santai") {
      const sofaPos = [
        { x: room.x + 2, y: room.y + 2 },
        { x: room.x + 5, y: room.y + 2 },
      ];
      for (const pos of sofaPos) {
        const iso = gridToIso(pos);
        const sf = sprite("Sofa_Modular");
        sf.x = iso.x;
        sf.y = iso.y;
        furnitureLayer.addChild(sf);
      }
      const ctIso = gridToIso({ x: room.x + 3, y: room.y + 2 });
      const ct = sprite("Coffee_Table");
      ct.x = ctIso.x;
      ct.y = ctIso.y;
      furnitureLayer.addChild(ct);
    }
  }
  container.addChild(furnitureLayer);

  // ---- Dekorasi halaman (koridor) ----
  const decorLayer = new Container();
  const plantSpots = [
    { x: 10, y: 0 }, { x: 20, y: 8 }, { x: 30, y: 7 },
    { x: 0, y: 8 }, { x: 33, y: 15 }, { x: 12, y: 18 },
  ];
  const isFree = (p: { x: number; y: number }) =>
    tiles[p.y]?.[p.x] === "floor" &&
    !ROOMS.some(
      (r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h
    );

  for (const spot of plantSpots) {
    if (!isFree(spot)) continue;
    const iso = gridToIso(spot);
    const plant = sprite("Monstera");
    plant.x = iso.x;
    plant.y = iso.y;
    decorLayer.addChild(plant);
  }
  container.addChild(decorLayer);

  // ---- Label nama ruangan ----
  const labelStyle = new TextStyle({
    fontFamily: "monospace",
    fontSize: 11,
    fill: 0x374151,
    fontWeight: "bold",
  });
  for (const room of ROOMS) {
    const center = gridToIso({ x: room.x + room.w / 2 - 0.5, y: room.y + room.h / 2 - 0.5 });
    const label = new Text({ text: room.name.toUpperCase(), style: labelStyle });
    label.anchor.set(0.5);
    label.alpha = 0.55;
    label.x = center.x;
    label.y = center.y + TILE_H / 2;
    container.addChild(label);
  }

  return container;
}