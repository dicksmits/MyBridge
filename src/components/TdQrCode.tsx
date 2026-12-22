import { useMemo, type ReactElement } from 'react';

export interface TdQrCodeProps {
  value: string;
  label: string;
  size?: number;
  testId?: string;
}

/**
 * Compacte, zero-dependency ISO/IEC 18004 QR Code Model 2 generator
 * (UTF-8 byte-modus, foutcorrectieniveau M, versies 1 t/m 14, max. 362 bytes).
 * Voorkomt externe packages of tracking bij ZIP-exports.
 */
interface VersionSpec {
  version: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  alignment: readonly number[];
}

// ISO/IEC 18004 Table 9 (Error Correction Level M) + Table E.1 (alignment centers)
const QR_M_VERSIONS: readonly VersionSpec[] = [
  { version: 1, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, alignment: [] },
  { version: 2, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, alignment: [6, 18] },
  { version: 3, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, alignment: [6, 22] },
  { version: 4, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, alignment: [6, 26] },
  { version: 5, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, alignment: [6, 30] },
  { version: 6, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, alignment: [6, 34] },
  { version: 7, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, alignment: [6, 22, 38] },
  { version: 8, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignment: [6, 24, 42] },
  { version: 9, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignment: [6, 26, 46] },
  { version: 10, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignment: [6, 28, 50] },
  { version: 11, ecPerBlock: 30, g1Blocks: 1, g1Data: 50, g2Blocks: 4, g2Data: 51, alignment: [6, 30, 54] },
  { version: 12, ecPerBlock: 22, g1Blocks: 6, g1Data: 36, g2Blocks: 2, g2Data: 37, alignment: [6, 32, 58] },
  { version: 13, ecPerBlock: 22, g1Blocks: 8, g1Data: 37, g2Blocks: 1, g2Data: 38, alignment: [6, 34, 62] },
  { version: 14, ecPerBlock: 24, g1Blocks: 4, g1Data: 40, g2Blocks: 5, g2Data: 41, alignment: [6, 26, 46, 66] },
];

// GF(256) tabellen met primitief polynoom 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function totalDataCodewords(spec: VersionSpec): number {
  return spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
}

function countBitsLen(version: number): number {
  return version <= 9 ? 8 : 16;
}

function pickVersion(byteLength: number): VersionSpec | null {
  for (const spec of QR_M_VERSIONS) {
    const totalBits = totalDataCodewords(spec) * 8;
    const headerBits = 4 + countBitsLen(spec.version);
    if (headerBits + byteLength * 8 <= totalBits) {
      return spec;
    }
  }
  return null;
}

function buildDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const capacity = totalDataCodewords(spec);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator: 0100
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBitsLen(spec.version));
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  // Terminator (max 4 nullen)
  const remaining = capacity * 8 - bits.length;
  pushBits(0, Math.min(4, Math.max(0, remaining)));

  // Vul aan tot veelvoud van 8
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(capacity);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) {
      b = (b << 1) | bits[i + j];
    }
    out[byteIdx] = b;
    byteIdx += 1;
  }

  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < capacity) {
    out[byteIdx] = pads[padIdx];
    padIdx ^= 1;
    byteIdx += 1;
  }
  return out;
}

function interleaveCodewords(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.g1Blocks; i += 1) {
    const block = data.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i += 1) {
    const block = data.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }

  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  const out: number[] = [];

  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) out.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const block of ecBlocks) {
      out.push(block[i]);
    }
  }

  return Uint8Array.from(out);
}

function createMatrix(size: number): {
  modules: Uint8Array;
  reserved: Uint8Array;
  setFn: (r: number, c: number, dark: boolean) => void;
} {
  const modules = new Uint8Array(size * size);
  const reserved = new Uint8Array(size * size);
  const setFn = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    const idx = r * size + c;
    modules[idx] = dark ? 1 : 0;
    reserved[idx] = 1;
  };
  return { modules, reserved, setFn };
}

function drawFinder(setFn: (r: number, c: number, dark: boolean) => void, top: number, left: number): void {
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      setFn(top + dr, left + dc, inOuter && (onBorder || inCenter));
    }
  }
}

function drawAlignment(setFn: (r: number, c: number, dark: boolean) => void, cr: number, cc: number): void {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      setFn(cr + dr, cc + dc, dark);
    }
  }
}

function bchFormatBits(mask: number): number {
  // Error correction level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >>> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function drawFormatInfo(
  modules: Uint8Array,
  reserved: Uint8Array,
  size: number,
  mask: number
): void {
  const bits = bchFormatBits(mask);
  const put = (r: number, c: number, bitIdx: number) => {
    const idx = r * size + c;
    modules[idx] = (bits >>> bitIdx) & 1;
    reserved[idx] = 1;
  };

  for (let i = 0; i <= 5; i += 1) put(8, i, 14 - i);
  put(8, 7, 8);
  put(8, 8, 7);
  put(7, 8, 6);
  for (let i = 0; i <= 5; i += 1) put(5 - i, 8, 5 - i);

  for (let i = 0; i <= 6; i += 1) put(size - 1 - i, 8, 14 - i);
  for (let i = 0; i <= 7; i += 1) put(8, size - 8 + i, 7 - i);
}

function drawVersionInfo(
  setFn: (r: number, c: number, dark: boolean) => void,
  size: number,
  version: number
): void {
  if (version < 7) return;
  const bits = bchVersionBits(version);
  for (let i = 0; i < 18; i += 1) {
    const dark = ((bits >>> i) & 1) === 1;
    const r = Math.floor(i / 3);
    const c = (i % 3) + size - 11;
    setFn(r, c, dark);
    setFn(c, r, dark);
  }
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function scorePenalty(modules: Uint8Array, size: number): number {
  let penalty = 0;
  let darkCount = 0;

  // Regel 1: aaneengesloten modules in rijen en kolommen
  for (let r = 0; r < size; r += 1) {
    let runColor = modules[r * size];
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      const v = modules[r * size + c];
      if (v === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = v;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c += 1) {
    let runColor = modules[c];
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      const v = modules[r * size + c];
      if (v === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = v;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Regel 2: 2x2 blokken van gelijke kleur
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r * size + c];
      if (
        v === modules[r * size + c + 1] &&
        v === modules[(r + 1) * size + c] &&
        v === modules[(r + 1) * size + c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Regel 3: finder-achtig patroon (1:1:3:1:1 met 4 lichte modules)
  const checkLine = (get: (i: number) => number) => {
    for (let i = 0; i <= size - 11; i += 1) {
      const p1 =
        get(i) === 1 &&
        get(i + 1) === 0 &&
        get(i + 2) === 1 &&
        get(i + 3) === 1 &&
        get(i + 4) === 1 &&
        get(i + 5) === 0 &&
        get(i + 6) === 1 &&
        get(i + 7) === 0 &&
        get(i + 8) === 0 &&
        get(i + 9) === 0 &&
        get(i + 10) === 0;
      const p2 =
        get(i) === 0 &&
        get(i + 1) === 0 &&
        get(i + 2) === 0 &&
        get(i + 3) === 0 &&
        get(i + 4) === 1 &&
        get(i + 5) === 0 &&
        get(i + 6) === 1 &&
        get(i + 7) === 1 &&
        get(i + 8) === 1 &&
        get(i + 9) === 0 &&
        get(i + 10) === 1;
      if (p1 || p2) penalty += 40;
    }
  };
  for (let r = 0; r < size; r += 1) checkLine((c) => modules[r * size + c]);
  for (let c = 0; c < size; c += 1) checkLine((r) => modules[r * size + c]);

  // Regel 4: verhouding donkere modules
  for (let i = 0; i < modules.length; i += 1) {
    if (modules[i]) darkCount += 1;
  }
  const pct = (darkCount * 100) / modules.length;
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQrMatrix(text: string): { size: number; modules: Uint8Array } | null {
  const bytes = new TextEncoder().encode(text);
  const spec = pickVersion(bytes.length);
  if (!spec) return null;

  const size = 17 + spec.version * 4;
  const { modules: baseModules, reserved, setFn } = createMatrix(size);

  drawFinder(setFn, 0, 0);
  drawFinder(setFn, 0, size - 7);
  drawFinder(setFn, size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    setFn(6, i, dark);
    setFn(i, 6, dark);
  }

  for (const r of spec.alignment) {
    for (const c of spec.alignment) {
      const overlapsFinder =
        (r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8);
      if (!overlapsFinder) {
        drawAlignment(setFn, r, c);
      }
    }
  }

  // Dark module (ISO/IEC 18004)
  setFn(4 * spec.version + 9, 8, true);

  // Reserveer format- en versiegebieden vóór data-inzet
  drawFormatInfo(baseModules, reserved, size, 0);
  drawVersionInfo(setFn, size, spec.version);

  const data = buildDataCodewords(bytes, spec);
  const codewords = interleaveCodewords(data, spec);

  // Plaats data- en EC-bits in zigzag van rechtsonder
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let rightCol = size - 1; rightCol > 0; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = rightCol - dc;
        const idx = r * size + c;
        if (reserved[idx]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx += 1;
        }
        baseModules[idx] = bit;
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.slice();
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const idx = r * size + c;
        if (!reserved[idx] && maskBit(mask, r, c)) {
          candidate[idx] ^= 1;
        }
      }
    }
    drawFormatInfo(candidate, reserved, size, mask);
    const score = scorePenalty(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;
  return { size, modules: bestModules };
}

/**
 * Lokale inline SVG QR-codegenerator zonder externe dependencies, verzoeken of tracking.
 */
export function TdQrCode({
  value,
  label,
  size = 136,
  testId,
}: TdQrCodeProps): ReactElement | null {
  const geometry = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const matrix = encodeQrMatrix(trimmed);
    if (!matrix) return null;

    const margin = 2;
    const total = matrix.size + margin * 2;
    const parts: string[] = [];

    for (let row = 0; row < matrix.size; row += 1) {
      for (let col = 0; col < matrix.size; col += 1) {
        if (matrix.modules[row * matrix.size + col]) {
          parts.push(`M${col + margin},${row + margin}h1v1h-1z`);
        }
      }
    }

    return { total, pathData: parts.join('') };
  }, [value]);

  if (!geometry) return null;

  return (
    <svg
      data-testid={testId}
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${geometry.total} ${geometry.total}`}
      shapeRendering="crispEdges"
      className="bg-white rounded-md border border-slate-200 shrink-0"
    >
      <rect width={geometry.total} height={geometry.total} fill="#ffffff" />
      <path d={geometry.pathData} fill="#0f172a" />
    </svg>
  );
}
