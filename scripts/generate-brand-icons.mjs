#!/usr/bin/env node
/**
 * Zero-dependency Node.js generator voor alle MyBridge Classic Light merk-iconen
 * gebaseerd op het definitieve MyBridge Identity Sheet & Concept Logo:
 * - public/favicon.svg (ronde badge)
 * - public/icon.svg (Desktop & PWA afgeronde tegel met dubbele subtiele rand)
 * - public/icons/mybridge-icon.svg (vrijstaande schop met gouden brug-A)
 * - public/icons/mybridge-logo-horizontal.svg (horizontaal header-logo met woordmerk)
 * - public/icons/mybridge-logo-vertical.svg (verticaal concept-logo met woordmerk)
 * - public/favicon.ico (16x16, 32x32, 48x48)
 * - public/apple-touch-icon.png (180x180)
 * - public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png
 * - public/pwa-192x192.png, public/pwa-512x512.png, public/pwa-maskable-512x512.png
 * - electron/icons/icon.svg, electron/icons/icon.png (512x512), electron/icons/icon.ico (16, 32, 48, 64, 128, 256)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT, 'public');
const PUBLIC_ICONS_DIR = path.resolve(PUBLIC_DIR, 'icons');
const ELECTRON_ICONS_DIR = path.resolve(ROOT, 'electron/icons');

const GREEN_HEX = '#1E5631';
const GREEN_DARK_HEX = '#163E23';
const GOLD_HEX = '#D4AF37';
const CREAM_HEX = '#F9F7F2';
const BORDER_OUTER_HEX = '#D8D3C6';
const BORDER_INNER_HEX = '#E4DFD4';

const GREEN_RGB = [0x1e, 0x56, 0x31];
const GOLD_RGB = [0xd4, 0xaf, 0x37];
const CREAM_RGB = [0xf9, 0xf7, 0xf2];
const BORDER_OUTER_RGB = [0xd8, 0xd3, 0xc6];
const BORDER_INNER_RGB = [0xe4, 0xdf, 0xd4];

// Exacte symmetrische Bézier-geometrie op 64x64 viewBox (spiegelas x = 32)
const SPADE_PATH =
  'M32 6 ' +
  'C28.6 11.4 24.6 16.0 20.1 20.6 ' +
  'C13.9 26.8 8.9 31.4 8.9 37.8 ' +
  'C8.9 44.8 14.2 49.9 20.5 49.9 ' +
  'C25.0 49.9 28.2 47.9 29.9 45.8 ' +
  'C29.6 50.6 27.6 54.8 24.0 58.0 ' +
  'L40.0 58.0 ' +
  'C36.4 54.8 34.4 50.6 34.1 45.8 ' +
  'C35.8 47.9 39.0 49.9 43.5 49.9 ' +
  'C49.8 49.9 55.1 44.8 55.1 37.8 ' +
  'C55.1 31.4 50.1 26.8 43.9 20.6 ' +
  'C39.4 16.0 35.4 11.4 32 6 Z';

// Gouden hangbrug / gestileerde A (buitenomtrek, netjes geclipt binnen de schop)
const GOLD_BRIDGE_OUTER_PATH =
  'M31.15 27.0 L32.85 27.0 ' +
  'C34.2 36.2 39.0 44.5 50.6 48.4 ' +
  'L48.4 50.4 ' +
  'C41.8 47.2 38.4 42.6 35.4 41.2 ' +
  'C33.4 40.3 30.6 40.3 28.6 41.2 ' +
  'C25.6 42.6 22.2 47.2 15.6 50.4 ' +
  'L13.4 48.4 ' +
  'C25.0 44.5 29.8 36.2 31.15 27.0 Z';

// Binnenste A-boogvenster (uitsparing in #1E5631)
const GOLD_BRIDGE_INNER_PATH =
  'M32.0 31.3 ' +
  'C32.9 34.4 34.0 37.0 35.25 39.0 ' +
  'C33.2 38.35 30.8 38.35 28.75 39.0 ' +
  'C30.0 37.0 31.1 34.4 32.0 31.3 Z';

const GOLD_BRIDGE_COMPOUND_PATH = `${GOLD_BRIDGE_OUTER_PATH} ${GOLD_BRIDGE_INNER_PATH}`;

function buildIconSvg({ mode = 'badge', spadeScale = 0.78 } = {}) {
  const offset = ((1 - spadeScale) * 64) / 2;
  let bgMarkup = '';
  if (mode === 'fullbleed') {
    bgMarkup = `  <rect x="0" y="0" width="64" height="64" fill="${CREAM_HEX}" />`;
  } else if (mode === 'badge') {
    bgMarkup = [
      `  <rect x="2" y="2" width="60" height="60" rx="14" fill="${CREAM_HEX}" />`,
      `  <rect x="2.25" y="2.25" width="59.5" height="59.5" rx="13.75" fill="none" stroke="${BORDER_OUTER_HEX}" stroke-width="0.5" />`,
      `  <rect x="4.4" y="4.4" width="55.2" height="55.2" rx="11.6" fill="none" stroke="${BORDER_INNER_HEX}" stroke-width="0.4" />`,
    ].join('\n');
  } else if (mode === 'circle') {
    bgMarkup = [
      `  <circle cx="32" cy="32" r="30.5" fill="${CREAM_HEX}" />`,
      `  <circle cx="32" cy="32" r="30.25" fill="none" stroke="${BORDER_OUTER_HEX}" stroke-width="0.5" />`,
    ].join('\n');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512">
  <defs>
    <clipPath id="mybridge-spade-clip">
      <path d="${SPADE_PATH}" />
    </clipPath>
  </defs>
${bgMarkup ? `${bgMarkup}\n` : ''}  <g transform="translate(${offset.toFixed(2)} ${offset.toFixed(2)}) scale(${spadeScale})">
    <path d="${SPADE_PATH}" fill="${GREEN_HEX}" />
    <path d="${GOLD_BRIDGE_COMPOUND_PATH}" fill="${GOLD_HEX}" fill-rule="evenodd" clip-path="url(#mybridge-spade-clip)" />
  </g>
</svg>
`;
}

function buildHorizontalLogoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 96" width="360" height="96">
  <defs>
    <clipPath id="mybridge-h-spade-clip">
      <path d="${SPADE_PATH}" />
    </clipPath>
  </defs>
  <g transform="translate(8 10) scale(1.18)">
    <path d="${SPADE_PATH}" fill="${GREEN_HEX}" />
    <path d="${GOLD_BRIDGE_COMPOUND_PATH}" fill="${GOLD_HEX}" fill-rule="evenodd" clip-path="url(#mybridge-h-spade-clip)" />
  </g>
  <text x="96" y="54" fill="${GREEN_DARK_HEX}" font-family="'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="42" font-weight="600" letter-spacing="-0.6">MyBridge</text>
  <text x="98" y="76" fill="${GREEN_DARK_HEX}" font-family="'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13.5" font-weight="500" letter-spacing="1.6" opacity="0.88">BRIDGE PLATFORM</text>
</svg>
`;
}

function buildVerticalLogoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360" width="360" height="360">
  <defs>
    <clipPath id="mybridge-v-spade-clip">
      <path d="${SPADE_PATH}" />
    </clipPath>
  </defs>
  <rect x="0" y="0" width="360" height="360" fill="${CREAM_HEX}" />
  <g transform="translate(93.6 46) scale(2.7)">
    <path d="${SPADE_PATH}" fill="${GREEN_HEX}" />
    <path d="${GOLD_BRIDGE_COMPOUND_PATH}" fill="${GOLD_HEX}" fill-rule="evenodd" clip-path="url(#mybridge-v-spade-clip)" />
  </g>
  <text x="180" y="264" text-anchor="middle" fill="${GREEN_DARK_HEX}" font-family="'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="52" font-weight="600" letter-spacing="-0.8">MyBridge</text>
  <text x="180" y="294" text-anchor="middle" fill="${GREEN_DARK_HEX}" font-family="'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="16" font-weight="500" letter-spacing="2.4" opacity="0.88">BRIDGE PLATFORM</text>
</svg>
`;
}

// --- Exacte Bézier-geometrie voor anti-aliased rasterisatie ---

function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

function sampleCubicChain(curves, stepsPerCurve = 44) {
  const pts = [];
  for (const [p0, p1, p2, p3] of curves) {
    for (let i = 0; i < stepsPerCurve; i++) {
      pts.push(evalCubic(p0, p1, p2, p3, i / stepsPerCurve));
    }
  }
  return pts;
}

const SPADE_POLYGON = [
  ...sampleCubicChain([
    [[32, 6], [28.6, 11.4], [24.6, 16.0], [20.1, 20.6]],
    [[20.1, 20.6], [13.9, 26.8], [8.9, 31.4], [8.9, 37.8]],
    [[8.9, 37.8], [8.9, 44.8], [14.2, 49.9], [20.5, 49.9]],
    [[20.5, 49.9], [25.0, 49.9], [28.2, 47.9], [29.9, 45.8]],
    [[29.9, 45.8], [29.6, 50.6], [27.6, 54.8], [24.0, 58.0]],
  ]),
  [24.0, 58.0],
  [40.0, 58.0],
  ...sampleCubicChain([
    [[40.0, 58.0], [36.4, 54.8], [34.4, 50.6], [34.1, 45.8]],
    [[34.1, 45.8], [35.8, 47.9], [39.0, 49.9], [43.5, 49.9]],
    [[43.5, 49.9], [49.8, 49.9], [55.1, 44.8], [55.1, 37.8]],
    [[55.1, 37.8], [55.1, 31.4], [50.1, 26.8], [43.9, 20.6]],
    [[43.9, 20.6], [39.4, 16.0], [35.4, 11.4], [32, 6]],
  ]),
];

const GOLD_OUTER_POLYGON = [
  [31.15, 27.0],
  [32.85, 27.0],
  ...sampleCubicChain([
    [[32.85, 27.0], [34.2, 36.2], [39.0, 44.5], [50.6, 48.4]],
  ]),
  [50.6, 48.4],
  [48.4, 50.4],
  ...sampleCubicChain([
    [[48.4, 50.4], [41.8, 47.2], [38.4, 42.6], [35.4, 41.2]],
    [[35.4, 41.2], [33.4, 40.3], [30.6, 40.3], [28.6, 41.2]],
    [[28.6, 41.2], [25.6, 42.6], [22.2, 47.2], [15.6, 50.4]],
  ]),
  [15.6, 50.4],
  [13.4, 48.4],
  ...sampleCubicChain([
    [[13.4, 48.4], [25.0, 44.5], [29.8, 36.2], [31.15, 27.0]],
  ]),
];

const GOLD_INNER_POLYGON = sampleCubicChain([
  [[32.0, 31.3], [32.9, 34.4], [34.0, 37.0], [35.25, 39.0]],
  [[35.25, 39.0], [33.2, 38.35], [30.8, 38.35], [28.75, 39.0]],
  [[28.75, 39.0], [30.0, 37.0], [31.1, 34.4], [32.0, 31.3]],
]);

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function sdRoundedBox(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - (halfW - r);
  const qy = Math.abs(py - cy) - (halfH - r);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

function blendOver(dst, srcR, srcG, srcB, srcA) {
  const invA = 1 - srcA;
  const outA = srcA + dst[3] * invA;
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    (srcR * srcA + dst[0] * dst[3] * invA) / outA,
    (srcG * srcA + dst[1] * dst[3] * invA) / outA,
    (srcB * srcA + dst[2] * dst[3] * invA) / outA,
    outA,
  ];
}

function rasterizeIcon(size, { mode = 'badge', spadeScale = 0.78 } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size <= 48 ? 6 : 4;
  const invSs = 1 / ss;
  const invSsSq = 1 / (ss * ss);
  const offset = ((1 - spadeScale) * 64) / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < ss; sy++) {
        const v = ((y + (sy + 0.5) * invSs) / size) * 64;
        const lv = (v - offset) / spadeScale;

        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) * invSs) / size) * 64;
          const lu = (u - offset) / spadeScale;

          let col = [0, 0, 0, 0];

          // 1. Achtergrond volgens Identity Sheet
          if (mode === 'fullbleed') {
            col = [CREAM_RGB[0], CREAM_RGB[1], CREAM_RGB[2], 1];
          } else if (mode === 'circle') {
            const dist = Math.hypot(u - 32, v - 32);
            if (dist <= 30.5) {
              col = [CREAM_RGB[0], CREAM_RGB[1], CREAM_RGB[2], 1];
              if (Math.abs(dist - 30.25) <= 0.28) {
                col = blendOver(col, BORDER_OUTER_RGB[0], BORDER_OUTER_RGB[1], BORDER_OUTER_RGB[2], 0.9);
              }
            }
          } else if (mode === 'badge') {
            const dBox = sdRoundedBox(u, v, 32, 32, 30, 30, 14);
            if (dBox <= 0) {
              col = [CREAM_RGB[0], CREAM_RGB[1], CREAM_RGB[2], 1];
              const dOuter = Math.abs(sdRoundedBox(u, v, 32, 32, 29.75, 29.75, 13.75));
              const dInner = Math.abs(sdRoundedBox(u, v, 32, 32, 27.6, 27.6, 11.6));
              if (dOuter <= 0.28) {
                col = blendOver(col, BORDER_OUTER_RGB[0], BORDER_OUTER_RGB[1], BORDER_OUTER_RGB[2], 0.92);
              } else if (dInner <= 0.22) {
                col = blendOver(col, BORDER_INNER_RGB[0], BORDER_INNER_RGB[1], BORDER_INNER_RGB[2], 0.85);
              }
            }
          }

          // 2. Donkergroene schop (#1E5631) + geclipte gouden brug-A (#D4AF37)
          if (lu >= 8 && lu <= 56 && lv >= 5 && lv <= 59 && pointInPolygon(lu, lv, SPADE_POLYGON)) {
            col = blendOver(col, GREEN_RGB[0], GREEN_RGB[1], GREEN_RGB[2], 1);

            if (
              lv >= 26.5 &&
              lv <= 51 &&
              pointInPolygon(lu, lv, GOLD_OUTER_POLYGON) &&
              !pointInPolygon(lu, lv, GOLD_INNER_POLYGON)
            ) {
              col = blendOver(col, GOLD_RGB[0], GOLD_RGB[1], GOLD_RGB[2], 1);
            }
          }

          accR += col[0] * col[3];
          accG += col[1] * col[3];
          accB += col[2] * col[3];
          accA += col[3];
        }
      }

      const outA = accA * invSsSq;
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        rgba[idx] = Math.round(Math.min(255, Math.max(0, (accR * invSsSq) / outA)));
        rgba[idx + 1] = Math.round(Math.min(255, Math.max(0, (accG * invSsSq) / outA)));
        rgba[idx + 2] = Math.round(Math.min(255, Math.max(0, (accB * invSsSq) / outA)));
        rgba[idx + 3] = Math.round(Math.min(255, Math.max(0, outA * 255)));
      }
    }
  }

  return rgba;
}

// --- Standaard PNG & ICO encoder (Node built-in zlib) ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIcoFromPngs(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

function generatePngBuffer(size, opts) {
  return encodePng(size, size, rasterizeIcon(size, opts));
}

fs.mkdirSync(PUBLIC_ICONS_DIR, { recursive: true });
fs.mkdirSync(ELECTRON_ICONS_DIR, { recursive: true });

// 1. Schrijf alle canonieke SVG-bestanden vanuit het Identity Sheet
const desktopBadgeSvg = buildIconSvg({ mode: 'badge', spadeScale: 0.78 });
const circleFaviconSvg = buildIconSvg({ mode: 'circle', spadeScale: 0.78 });
const plainSpadeSvg = buildIconSvg({ mode: 'plain', spadeScale: 0.94 });
const horizontalLogoSvg = buildHorizontalLogoSvg();
const verticalLogoSvg = buildVerticalLogoSvg();

fs.writeFileSync(path.resolve(PUBLIC_DIR, 'favicon.svg'), circleFaviconSvg, 'utf8');
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'icon.svg'), desktopBadgeSvg, 'utf8');
fs.writeFileSync(path.resolve(PUBLIC_ICONS_DIR, 'mybridge-icon.svg'), plainSpadeSvg, 'utf8');
fs.writeFileSync(
  path.resolve(PUBLIC_ICONS_DIR, 'mybridge-logo-horizontal.svg'),
  horizontalLogoSvg,
  'utf8'
);
fs.writeFileSync(
  path.resolve(PUBLIC_ICONS_DIR, 'mybridge-logo-vertical.svg'),
  verticalLogoSvg,
  'utf8'
);
fs.writeFileSync(path.resolve(ELECTRON_ICONS_DIR, 'icon.svg'), desktopBadgeSvg, 'utf8');

// 2. Genereer PWA & Apple Touch PNG's
const png192 = generatePngBuffer(192, { mode: 'badge', spadeScale: 0.78 });
const png512 = generatePngBuffer(512, { mode: 'badge', spadeScale: 0.78 });
const pngMaskable512 = generatePngBuffer(512, { mode: 'fullbleed', spadeScale: 0.68 });
const pngApple180 = generatePngBuffer(180, { mode: 'fullbleed', spadeScale: 0.78 });

fs.writeFileSync(path.resolve(PUBLIC_DIR, 'icon-192.png'), png192);
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'icon-512.png'), png512);
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'icon-maskable-512.png'), pngMaskable512);
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'apple-touch-icon.png'), pngApple180);

// Synchroniseer ook bestaande pwa-*.png paden
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'pwa-192x192.png'), png192);
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'pwa-512x512.png'), png512);
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'pwa-maskable-512x512.png'), pngMaskable512);

// 3. Genereer favicon.ico (16, 32, 48 — ronde badge uit Identity Sheet)
const faviconEntries = [16, 32, 48].map((size) => ({
  size,
  png: generatePngBuffer(size, { mode: 'circle', spadeScale: 0.8 }),
}));
fs.writeFileSync(path.resolve(PUBLIC_DIR, 'favicon.ico'), encodeIcoFromPngs(faviconEntries));

// 4. Genereer Desktop-app-iconen in tracked electron/icons/ (niet in gitignored build/)
const desktopIcoEntries = [16, 32, 48, 64, 128, 256].map((size) => ({
  size,
  png: generatePngBuffer(size, { mode: 'badge', spadeScale: 0.78 }),
}));
fs.writeFileSync(path.resolve(ELECTRON_ICONS_DIR, 'icon.png'), png512);
fs.writeFileSync(
  path.resolve(ELECTRON_ICONS_DIR, 'icon.ico'),
  encodeIcoFromPngs(desktopIcoEntries)
);

console.log(
  '[brand-icons] Alle MyBridge Classic Light Identity Sheet SVG-, PNG- en ICO-iconen gegenereerd.'
);
