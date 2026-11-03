import { Container, Graphics, Text, TextStyle } from "pixi.js";
import { MAP_W, MAP_H, ROOMS } from "../game/layout";
import { getTileMap } from "../game/tilemap";
import { gridToIso, TILE_W, TILE_H } from "./IsoMath";

// ============================================================
// MapBuilder — render peta isometrik dari tilemap:
// lantai diamond per tile, tembok dengan "tinggi", pintu,
// meja placeholder, dan label nama ruangan.
// ============================================================

const FLOOR_A = 0xe8e4da;
const FLOOR_B = 0xdfdacf;
const WALL_LEFT = 0xb8b2a6;
const WALL_RIGHT = 0xa39c8e;
const WALL_TOP = 0xd6d0c4;
const WALL_H = 26; // tinggi tembok (px)
const DOOR_COLOR = 0x8d6e63;

function drawDiamond(g: Graphics, x: number, y: number, color: number) {
  g.poly([x, y, x + TILE_W / 2, y + TILE_H / 2, x, y + TILE_H, x - TILE_W / 2, y + TILE_H / 2]);
  g.fill(color);
}

function drawWall(g: Graphics, x: number, y: number) {
  // Atas tembok (diamond)
  drawDiamond(g, x, y - WALL_H, WALL_TOP);
  // Sisi kiri
  g.poly([
    x - TILE_W / 2,
    y - WALL_H + TILE_H / 2,
    x,
    y - WALL_H + TILE_H,
    x,
    y + TILE_H,
    x - TILE_W / 2,
    y + TILE_H / 2,
  ]);
  g.fill(WALL_LEFT);
  // Sisi kanan
  g.poly([
    x + TILE_W / 2,
    y - WALL_H + TILE_H / 2,
    x,
    y - WALL_H + TILE_H,
    x,
    y + TILE_H,
    x + TILE_W / 2,
    y + TILE_H / 2,
  ]);
  g.fill(WALL_RIGHT);
}

function drawDesk(g: Graphics, x: number, y: number) {
  const h = 14;
  // Permukaan meja
  drawDiamond(g, x, y - h + TILE_H / 4, 0x9c7a5b);
  // Kaki/sisi
  g.poly([
    x - TILE_W / 3,
    y - h + TILE_H / 2.4,
    x,
    y - h + TILE_H / 1.5,
    x,
    y + TILE_H / 1.5,
    x - TILE_W / 3,
    y + TILE_H / 2.4,
  ]);
  g.fill(0x7a5f45);
  g.poly([
    x + TILE_W / 3,
    y - h + TILE_H / 2.4,
    x,
    y - h + TILE_H / 1.5,
    x,
    y + TILE_H / 1.5,
    x + TILE_W / 3,
    y + TILE_H / 2.4,
  ]);
  g.fill(0x6b5138);
  // Monitor kecil
  g.rect(x - 6, y - h - 10, 12, 9).fill(0x1f2937);
  g.rect(x - 5, y - h - 9, 10, 7).fill(0x38bdf8);
}

export function buildMap(): { container: Container; bounds: { w: number; h: number } } {
  const container = new Container();
  const { tiles } = getTileMap();

  const roomColorAt = new Map<string, number>();
  for (const room of ROOMS) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        roomColorAt.set(`${x},${y}`, room.color);
      }
    }
  }

  const floor = new Graphics();
  const walls = new Graphics();
  const furniture = new Graphics();

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const iso = gridToIso({ x, y });
      const tile = tiles[y][x];

      if (tile === "wall") {
        drawWall(walls, iso.x, iso.y);
        continue;
      }

      // Lantai: warna ruangan (soft) atau checkerboard koridor
      const roomColor = roomColorAt.get(`${x},${y}`);
      if (tile === "door") {
        drawDiamond(floor, iso.x, iso.y, DOOR_COLOR);
      } else if (roomColor !== undefined) {
        drawDiamond(floor, iso.x, iso.y, mixWithWhite(roomColor, 0.82));
      } else {
        drawDiamond(floor, iso.x, iso.y, (x + y) % 2 === 0 ? FLOOR_A : FLOOR_B);
      }

      if (tile === "furniture") {
        drawDesk(furniture, iso.x, iso.y);
      }
    }
  }

  container.addChild(floor, walls, furniture);

  // Label nama ruangan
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

  // Urutan render: tile di bawah (y kecil) digambar dulu (painter's algorithm)
  container.sortableChildren = false;

  const bounds = { w: MAP_W * TILE_W, h: MAP_H * TILE_H };
  return { container, bounds };
}

/** Campur warna ruangan dengan putih agar lantai soft. */
function mixWithWhite(color: number, whiteRatio: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const mix = (c: number) => Math.round(c * (1 - whiteRatio) + 255 * whiteRatio);
  return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}
