import { Container, Graphics, Text, TextStyle } from "pixi.js";
import { MAP_W, MAP_H, ROOMS } from "../game/layout";
import { getTileMap } from "../game/tilemap";
import { gridToIso, TILE_W, TILE_H } from "./IsoMath";

// ============================================================
// MapBuilder — render peta isometrik dari tilemap:
// lantai diamond per tile, tembok dengan "tinggi", pintu,
// meja placeholder, dan label nama ruangan.
// ============================================================

const FLOOR_A = 0xefe6d5;
const FLOOR_B = 0xe6dac6;
const WALL_LEFT = 0xc4a882;
const WALL_RIGHT = 0xa88d68;
const WALL_TOP = 0xe3d3b8;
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
  // Permukaan meja kayu hangat
  drawDiamond(g, x, y - h + TILE_H / 4, 0xb08a5e);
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
  g.fill(0x8a6a48);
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
  g.fill(0x75573a);

  // ---- Monitor CRT (body tebal krem, layar hijau glow) ----
  const mx = x - 7;
  const my = y - h - 16;
  // Glow hangat di sekitar layar
  g.ellipse(mx + 7, my + 6, 14, 10).fill({ color: 0xffe9a8, alpha: 0.18 });
  // Body CRT
  g.roundRect(mx, my, 14, 12, 2).fill(0xe8dcc0);
  g.roundRect(mx, my, 14, 12, 2).stroke({ color: 0xb5a582, width: 1 });
  // Layar
  g.rect(mx + 2, my + 2, 10, 7).fill(0x2e4a3a);
  g.rect(mx + 3, my + 3, 8, 2).fill(0x9fe8b0); // baris "teks" menyala
  g.rect(mx + 3, my + 6, 5, 1).fill({ color: 0x9fe8b0, alpha: 0.7 });
  // Kaki monitor
  g.rect(mx + 4, my + 12, 6, 2).fill(0xcbbb98);
  // Keyboard
  g.poly([
    x - 5,
    y - h + 8,
    x + 3,
    y - h + 11,
    x + 6,
    y - h + 8,
    x - 2,
    y - h + 5,
  ]);
  g.fill(0xd9cbaa);

  // ---- Lampu meja kecil dengan glow hangat ----
  const lx = x + 12;
  const ly = y - h - 2;
  g.circle(lx, ly - 8, 9).fill({ color: 0xffd98a, alpha: 0.22 });
  g.rect(lx - 1, ly - 6, 2, 8).fill(0x6b5138);
  g.poly([lx - 4, ly - 6, lx + 4, ly - 6, lx + 2, ly - 10, lx - 2, ly - 10]).fill(0xf2b84b);
  g.circle(lx, ly - 6, 1.5).fill(0xfff3c4);
}

/** Bookshelf digambar menempel di tembok belakang ruangan. */
function drawBookshelf(g: Graphics, x: number, y: number) {
  const w = 26;
  const h = 22;
  const top = y - WALL_H - h + 6;
  // Rak kayu
  g.rect(x - w / 2, top, w, h).fill(0x8a6a48);
  g.rect(x - w / 2, top, w, h).stroke({ color: 0x6b5138, width: 1 });
  // Dua baris buku berwarna
  const BOOK_COLORS = [0xc0574f, 0x4f7dc0, 0x5da35d, 0xd9a441, 0x8e6bb5, 0xc98a5a];
  for (let row = 0; row < 2; row++) {
    const shelfY = top + 3 + row * 10;
    g.rect(x - w / 2 + 2, shelfY + 7, w - 4, 1.5).fill(0x6b5138); // papan rak
    for (let i = 0; i < 6; i++) {
      const bh = 5 + ((i * 7 + row * 3) % 3);
      g.rect(x - w / 2 + 3 + i * 3.5, shelfY + 7 - bh, 3, bh).fill(
        BOOK_COLORS[(i + row * 2) % BOOK_COLORS.length]
      );
    }
  }
}

/** Pohon pixel-art sederhana untuk halaman kantor. */
function drawTree(g: Graphics, x: number, y: number) {
  // Bayangan
  g.ellipse(x, y + TILE_H / 2, 12, 5).fill({ color: 0x000000, alpha: 0.12 });
  // Batang
  g.rect(x - 2, y - 6, 4, 12).fill(0x8d6e63);
  // Daun (3 lingkaran bertumpuk)
  g.circle(x, y - 18, 11).fill(0x4caf50);
  g.circle(x - 7, y - 12, 8).fill(0x66bb6a);
  g.circle(x + 7, y - 12, 8).fill(0x43a047);
  // Highlight
  g.circle(x - 3, y - 21, 4).fill({ color: 0xa5d6a7, alpha: 0.8 });
}

/** Lampu jalan kecil. */
function drawLamp(g: Graphics, x: number, y: number) {
  g.ellipse(x, y + TILE_H / 2, 7, 3).fill({ color: 0x000000, alpha: 0.12 });
  g.rect(x - 1, y - 24, 2, 28).fill(0x546e7a);
  g.circle(x, y - 26, 4).fill(0xffe082);
  g.circle(x, y - 26, 4).stroke({ color: 0x546e7a, width: 1.5 });
}

/** Bangku taman. */
function drawBench(g: Graphics, x: number, y: number) {
  g.ellipse(x, y + TILE_H / 2 + 2, 14, 4).fill({ color: 0x000000, alpha: 0.1 });
  // Dudukan
  g.rect(x - 12, y - 4, 24, 4).fill(0xa1887f);
  // Sandaran
  g.rect(x - 12, y - 12, 24, 3).fill(0x8d6e63);
  // Kaki
  g.rect(x - 10, y, 3, 5).fill(0x5d4037);
  g.rect(x + 7, y, 3, 5).fill(0x5d4037);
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
  container.sortableChildren = true;

  // ---- Bookshelf di tembok belakang tiap ruangan ----
  const shelves = new Graphics();
  for (const room of ROOMS) {
    // Tembok tepat di atas baris pertama ruangan; taruh 2 rak berjarak
    const spots = [room.x + 1, room.x + room.w - 2];
    for (const sx of spots) {
      const sy = room.y - 1;
      if (tiles[sy]?.[sx] !== "wall") continue;
      const iso = gridToIso({ x: sx, y: sy });
      drawBookshelf(shelves, iso.x, iso.y);
    }
  }
  container.addChild(shelves);

  // ---- Hiasan halaman (pohon, lampu, bangku di koridor) ----
  const decor = new Graphics();
  const TREE_SPOTS = [
    { x: 10, y: 0 },
    { x: 20, y: 8 },
    { x: 30, y: 7 },
    { x: 0, y: 8 },
    { x: 33, y: 15 },
    { x: 12, y: 18 },
  ];
  const LAMP_SPOTS = [
    { x: 9, y: 8 },
    { x: 20, y: 16 },
    { x: 32, y: 3 },
  ];
  const BENCH_SPOTS = [
    { x: 13, y: 7 },
    { x: 24, y: 15 },
  ];
  const { tiles: tileCheck } = getTileMap();
  const isFree = (p: { x: number; y: number }) =>
    tileCheck[p.y]?.[p.x] === "floor" &&
    !ROOMS.some(
      (r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h
    );

  for (const spot of TREE_SPOTS) {
    if (!isFree(spot)) continue;
    const iso = gridToIso(spot);
    drawTree(decor, iso.x, iso.y);
  }
  for (const spot of LAMP_SPOTS) {
    if (!isFree(spot)) continue;
    const iso = gridToIso(spot);
    drawLamp(decor, iso.x, iso.y);
  }
  for (const spot of BENCH_SPOTS) {
    if (!isFree(spot)) continue;
    const iso = gridToIso(spot);
    drawBench(decor, iso.x, iso.y);
  }
  decor.zIndex = 50; // di bawah agen (100+)
  container.addChild(decor);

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
