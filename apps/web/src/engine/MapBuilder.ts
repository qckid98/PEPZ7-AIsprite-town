import { Container, Graphics, Sprite, Text, TextStyle } from "pixi.js";
import { MAP_W, MAP_H, ROOMS } from "../game/layout";
import { getTileMap } from "../game/tilemap";
import { gridToIso, TILE_W, TILE_H } from "./IsoMath";
import { getProp, propAnchor } from "./propTextures";
import type { PropName } from "./propTextures";

// ============================================================
// MapBuilder — lantai & tembok Graphics (per-tile, tajam, tanpa gap)
// + furnitur romegd (desk/monitor/tanaman). Kursi dihilangkan:
// orientasi sprite romegd tidak cocok dengan arah hadap meja.
// ============================================================

const FLOOR_A = 0xefe6d5;
const FLOOR_B = 0xe6dac6;
const WALL_LEFT = 0xc4a882;
const WALL_RIGHT = 0xa88d68;
const WALL_TOP = 0xe3d3b8;
const WALL_H = 26;
const DOOR_COLOR = 0x8d6e63;

function drawDiamond(g: Graphics, x: number, y: number, color: number) {
  g.poly([x, y, x + TILE_W / 2, y + TILE_H / 2, x, y + TILE_H, x - TILE_W / 2, y + TILE_H / 2]);
  g.fill(color);
}

function drawWall(g: Graphics, x: number, y: number) {
  drawDiamond(g, x, y - WALL_H, WALL_TOP);
  g.poly([x - TILE_W / 2, y - WALL_H + TILE_H / 2, x, y - WALL_H + TILE_H, x, y + TILE_H, x - TILE_W / 2, y + TILE_H / 2]).fill(WALL_LEFT);
  g.poly([x + TILE_W / 2, y - WALL_H + TILE_H / 2, x, y - WALL_H + TILE_H, x, y + TILE_H, x + TILE_W / 2, y + TILE_H / 2]).fill(WALL_RIGHT);
}

/** Buat sprite dari prop + anchor otomatis dari CSV ground point. */
function propSpr(name: PropName): Sprite {
  const s = new Sprite(getProp(name));
  const a = propAnchor(name);
  s.anchor.set(a.x, a.y);
  return s;
}

export function buildMap(): Container {
  const container = new Container();
  const { tiles } = getTileMap();

  // Warna lantai per ruangan
  const roomColorAt = new Map<string, number>();
  for (const room of ROOMS) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        roomColorAt.set(`${x},${y}`, room.color);
      }
    }
  }

  // ---- Lantai + tembok (Graphics, per-tile) ----
  const floor = new Graphics();
  const walls = new Graphics();

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const iso = gridToIso({ x, y });
      const tile = tiles[y][x];

      if (tile === "wall") {
        drawWall(walls, iso.x, iso.y);
        continue;
      }

      const roomColor = roomColorAt.get(`${x},${y}`);
      if (tile === "door") {
        drawDiamond(floor, iso.x, iso.y, DOOR_COLOR);
      } else if (roomColor !== undefined) {
        drawDiamond(floor, iso.x, iso.y, mixWithWhite(roomColor, 0.82));
      } else {
        drawDiamond(floor, iso.x, iso.y, (x + y) % 2 === 0 ? FLOOR_A : FLOOR_B);
      }
    }
  }
  container.addChild(floor, walls);

  // ---- Furnitur (sprite romegd) ----
  const furn = new Container();
  for (const room of ROOMS) {
    // Meeting room: satu meja besar di tengah
    if (room.id === "meeting") {
      const cx = room.x + Math.floor(room.w / 2);
      const cy = room.y + Math.floor(room.h / 2);
      const iso = gridToIso({ x: cx, y: cy });
      const mt = propSpr("Meeting_Table");
      mt.x = iso.x;
      mt.y = iso.y;
      furn.addChild(mt);
      continue;
    }

    for (const d of room.desks) {
      const gx = room.x + d.x;
      const gy = room.y + d.y;
      const iso = gridToIso({ x: gx, y: gy });

      // Meja
      const deskSpr = propSpr(room.id === "direktur" ? "Reception_Desk" : "Desk_Straight");
      deskSpr.x = iso.x;
      deskSpr.y = iso.y;
      furn.addChild(deskSpr);

      // Tech di atas meja
      if (room.id === "direktur") {
        const lap = propSpr("Laptop_Open");
        lap.x = iso.x - 2;
        lap.y = iso.y - 12;
        furn.addChild(lap);
      } else {
        const mon = propSpr("Monitor");
        mon.x = iso.x - 6;
        mon.y = iso.y - 14;
        furn.addChild(mon);

        const kb = propSpr("Keyboard_Mouse");
        kb.x = iso.x + 4;
        kb.y = iso.y - 5;
        furn.addChild(kb);
      }
    }

    // Bookshelf di tembok belakang
    if (room.id !== "meeting" && room.id !== "ruang-santai") {
      const shelfSpots = [room.x + 1, room.x + room.w - 2];
      const sy = room.y - 1;
      for (const sx of shelfSpots) {
        if (tiles[sy]?.[sx] !== "wall") continue;
        const iso = gridToIso({ x: sx, y: sy });
        const shelf = propSpr("Cubby_Shelf");
        shelf.x = iso.x;
        shelf.y = iso.y - 8;
        furn.addChild(shelf);
      }
    }

    // Lounge: sofa set
    if (room.id === "ruang-santai") {
      for (const pos of [
        { x: room.x + 2, y: room.y + 2 },
        { x: room.x + 5, y: room.y + 2 },
      ]) {
        const iso = gridToIso(pos);
        const sf = propSpr("Sofa_Modular");
        sf.x = iso.x;
        sf.y = iso.y;
        furn.addChild(sf);
      }
      const ctIso = gridToIso({ x: room.x + 3, y: room.y + 2 });
      const ct = propSpr("Coffee_Table");
      ct.x = ctIso.x;
      ct.y = ctIso.y;
      furn.addChild(ct);
    }
  }
  container.addChild(furn);

  // ---- Dekorasi halaman (koridor) ----
  const decor = new Container();
  const plantSpots = [
    { x: 10, y: 0 }, { x: 20, y: 8 }, { x: 30, y: 7 },
    { x: 0, y: 8 }, { x: 33, y: 15 }, { x: 12, y: 18 },
  ];
  const isFree = (p: { x: number; y: number }) =>
    tiles[p.y]?.[p.x] === "floor" &&
    !ROOMS.some((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h);

  for (const spot of plantSpots) {
    if (!isFree(spot)) continue;
    const iso = gridToIso(spot);
    const plant = propSpr("Monstera");
    plant.x = iso.x;
    plant.y = iso.y;
    decor.addChild(plant);
  }
  container.addChild(decor);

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

/** Campur warna ruangan dengan putih agar lantai soft. */
function mixWithWhite(color: number, whiteRatio: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const mix = (c: number) => Math.round(c * (1 - whiteRatio) + 255 * whiteRatio);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}