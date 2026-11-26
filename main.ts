// main.ts — World news of Wednesday 25 November 2026, drawn as one PNG.
// Node 22, standard library only. No network, no clock, no randomness:
// two runs write byte-identical files.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output as the output directory.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------- 5x7 bitmap font (glyphs drawn by hand: 7 rows of 5 bits) ----------
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '*': ['00000', '00100', '10101', '01110', '10101', '00100', '00000'],
};

// ---------- CRC32 (PNG chunks) ----------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// Encode an RGB buffer (3 bytes per pixel) as a PNG. Deterministic:
// same pixels in, same bytes out.
function encodePNG(width, height, rgb) {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: None
    rgb.copy(raw, y * (1 + width * 3) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Canvas (1024 x 1024, RGB) ----------
const W = 1024;
const H = 1024;
const buf = Buffer.alloc(W * H * 3);

function fillAll(c) {
  for (let i = 0; i < W * H; i++) {
    buf[i * 3] = c[0];
    buf[i * 3 + 1] = c[1];
    buf[i * 3 + 2] = c[2];
  }
}

function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

function rect(x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) px(xx, yy, c);
  }
}

function line(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function ellipse(cx, cy, rx, ry, c) {
  for (let deg = 0; deg < 360; deg += 2) {
    const t = (deg * Math.PI) / 180;
    px(Math.round(cx + rx * Math.cos(t)), Math.round(cy + ry * Math.sin(t)), c);
  }
}

function circle(cx, cy, r, c) {
  ellipse(cx, cy, r, r, c);
}

// ---------- Text ----------
function textWidth(text, s) {
  return text.length * 6 * s - s;
}

function drawText(text, x, y, s, c) {
  let cx = x;
  for (const ch of text) {
    const g = FONT[ch] || FONT[' '];
    for (let row = 0; row < 7; row++) {
      const bits = g[row];
      for (let col = 0; col < 5; col++) {
        if (bits[col] === '1') rect(cx + col * s, y + row * s, s, s, c);
      }
    }
    cx += 6 * s;
  }
  return cx;
}

function drawTextCentered(text, cx, y, s, c) {
  drawText(text, cx - Math.floor(textWidth(text, s) / 2), y, s, c);
}

function wrapText(text, maxW, s) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (textWidth(test, s) <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawChip(text, x, y, color) {
  const s = 2;
  const padX = 10;
  const padY = 5;
  const w = textWidth(text, s) + padX * 2;
  const h = 7 * s + padY * 2;
  rect(x, y, w, h, color);
  drawText(text, x + padX, y + padY, s, [255, 255, 255]);
  return w;
}

// ---------- Palette ----------
const PAPER = [247, 242, 231];
const INK = [26, 26, 26];
const BODY = [64, 64, 64];
const NAVY = [22, 35, 61];
const GOLD = [201, 162, 39];
const WHITE = [255, 255, 255];
const RULE = [200, 192, 175];
const FOOT = [96, 96, 96];

// ---------- The news of Wednesday 25 November 2026 ----------
// Facts as reported that day (wire reports): two oil tankers struck naval
// mines in the Strait of Hormuz; Shenzhou-24 carried Pakistan's first
// astronaut to Tiangong; a U.S. jury convicted Huawei of trade-secret
// theft; Russian strikes hit Odesa and Kyiv; all hostages were freed in
// Cartagena; RSF drone strikes killed 19 civilians in Sudan; COP31 ended
// without a deal; Wall Street slid on tariff fears.
const LEAD = {
  tag: 'MIDDLE EAST',
  color: [185, 28, 28],
  headline: ['TANKERS HIT MINES IN', 'STRAIT OF HORMUZ'],
  body: "TWO OIL TANKERS STRUCK NAVAL MINES AND CAUGHT FIRE IN THE STRAIT OF HORMUZ, IRAN'S REVOLUTIONARY GUARD SAID.",
};

const STORIES = [
  {
    tag: 'SPACE',
    color: [29, 78, 216],
    headline: "CHINA LAUNCHES PAKISTAN'S FIRST ASTRONAUT",
    body: "SHENZHOU-24 CARRIED MUHAMMAD ZEESHAN ALI TO THE TIANGONG STATION, THE FIRST FOREIGN CREW MEMBER ABOARD CHINA'S SPACE STATION.",
  },
  {
    tag: 'TECH',
    color: [109, 40, 217],
    headline: 'HUAWEI CONVICTED OF STEALING TRADE SECRETS',
    body: 'A U.S. JURY FOUND THE CHINESE TECH GIANT GUILTY OF CONSPIRACY TO STEAL TRADE SECRETS AND BANK FRAUD, BUT NOT OF RACKETEERING.',
  },
  {
    tag: 'UKRAINE',
    color: [15, 118, 110],
    headline: 'RUSSIAN STRIKES KILL TWO IN ODESA',
    body: 'A STRIKE ON ODESA KILLED TWO AND WOUNDED THREE, INCLUDING A CHILD. ZELENSKY SAID UKRAINE NEEDS 115 BILLION EUROS IN AID FOR 2027.',
  },
  {
    tag: 'COLOMBIA',
    color: [21, 128, 61],
    headline: 'ALL HOSTAGES FREED IN CARTAGENA SIEGE',
    body: 'COLOMBIAN FORCES FREED AT LEAST 25 HOSTAGES HELD IN A SUPERMARKET AFTER A BOTCHED ROBBERY. ONE ASSAILANT WAS KILLED.',
  },
  {
    tag: 'SUDAN',
    color: [194, 65, 12],
    headline: '19 CIVILIANS KILLED IN SUDAN DRONE STRIKES',
    body: 'DRONE STRIKES BY THE RAPID SUPPORT FORCES KILLED 19 CIVILIANS AND WOUNDED 20 IN TWO CITIES, RIGHTS LAWYERS SAID.',
  },
  {
    tag: 'CLIMATE',
    color: [4, 120, 87],
    headline: 'COP31 CLIMATE TALKS END WITHOUT A DEAL',
    body: 'THE U.N. CLIMATE TALKS FAILED TO REACH AN AGREEMENT. POPE LEO XIV WARNED EXTREME WEATHER IS BECOMING MORE FREQUENT.',
  },
  {
    tag: 'MARKETS',
    color: [51, 65, 85],
    headline: 'WALL STREET SLIDES ON TARIFF FEARS',
    body: 'THE S AND P 500 FELL 2.2 PERCENT AND THE NASDAQ 3.2 PERCENT AS THE U.S. PROPOSED NEW TARIFFS ON 14 TRADING PARTNERS.',
  },
];

// ---------- Layout: one newspaper front page ----------
function drawPage() {
  fillAll(PAPER);

  // Masthead with a small globe.
  rect(0, 0, W, 150, NAVY);
  const gx = 78;
  const gy = 75;
  const gr = 46;
  circle(gx, gy, gr, WHITE);
  circle(gx, gy, gr - 1, WHITE);
  line(gx, gy - gr, gx, gy + gr, WHITE);
  line(gx - gr, gy, gx + gr, gy, WHITE);
  ellipse(gx, gy, 20, gr, WHITE);
  ellipse(gx, gy, 38, gr, WHITE);
  ellipse(gx, gy, gr, 20, WHITE);
  drawText('WORLD NEWS', 150, 30, 8, WHITE);
  drawText('WEDNESDAY, 25 NOVEMBER 2026', 150, 100, 3, GOLD);
  rect(0, 150, W, 4, GOLD);

  // Lead story.
  let y = 168;
  drawChip(LEAD.tag, 32, y, LEAD.color);
  y += 32;
  for (const ln of LEAD.headline) {
    drawText(ln, 32, y, 5, INK);
    y += 42;
  }
  const leadLines = wrapText(LEAD.body, 960, 2);
  for (const ln of leadLines) {
    drawText(ln, 32, y, 2, BODY);
    y += 19;
  }
  rect(32, 324, 960, 2, RULE);

  // Story rows.
  let rowY = 340;
  const ROW_H = 90;
  STORIES.forEach((story, i) => {
    drawChip(story.tag, 32, rowY, story.color);
    drawText(story.headline, 32, rowY + 30, 3, INK);
    const lines = wrapText(story.body, 960, 2);
    drawText(lines[0], 32, rowY + 56, 2, BODY);
    if (lines[1]) drawText(lines[1], 32, rowY + 74, 2, BODY);
    if (i < STORIES.length - 1) rect(32, rowY + ROW_H - 1, 960, 1, RULE);
    rowY += ROW_H;
  });

  // Footer: the date again, so the image stands alone.
  drawTextCentered(
    'SUMMARY OF THE WORLD NEWS OF WEDNESDAY, 25 NOVEMBER 2026',
    Math.floor(W / 2),
    978,
    2,
    FOOT,
  );
}

// ---------- Main ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
drawPage();
const png = encodePNG(W, H, buf);
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
