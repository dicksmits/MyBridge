import { Kleur } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type { DoubleDummyResultaat } from '../types/double-dummy';
import {
  berekenExacteDdsMatrixAsync,
  berekenGedetailleerdeParVanMatrix,
  parseDealFromPbn,
  type ExacteDdsBron,
} from '../engine/double-dummy';

export const ONLINE_DD_CACHE_STORAGE_KEY = 'mybridge.online.ddCache.v1';
export const ONLINE_OPTIMUM_TABLE_HEADER = '[OptimumResultTable "Declarer;Denomination;Result"]';
const DEFAULT_DD_ENGINE = 'MyBridge-DD';

export const DD_SEATS = ['N', 'E', 'S', 'W'] as const;
export type OnlineBoardDdSeat = (typeof DD_SEATS)[number];

export const DD_DENOMINATIONS = ['C', 'D', 'H', 'S', 'NT'] as const;
export type OnlineBoardDdDenom = (typeof DD_DENOMINATIONS)[number];

export type OnlineBoardDdTricks = Record<OnlineBoardDdDenom, number>;
export type OnlineBoardDdMatrix = Record<OnlineBoardDdSeat, OnlineBoardDdTricks>;

export type OnlineBoardDdSource =
  | ExacteDdsBron
  | 'pbn-import'
  | 'server';

export interface OnlineBoardDdEntry {
  matrix?: OnlineBoardDdMatrix;
  optimumScore?: string;
  optimumResultTable?: Record<string, number>;
  parContracts?: string[];
  engine?: string;
  source?: OnlineBoardDdSource;
}

export type OnlineBoardDdMap = Record<string, OnlineBoardDdEntry>;

export interface OnlineDdBoardInput {
  boardNo: number;
  deal: string;
  dealer?: string;
  vulnerable?: string;
  dd?: Record<string, unknown>;
}

const VALID_OPTIMUM_KEYS = new Set<string>(
  DD_SEATS.flatMap((seat) => DD_DENOMINATIONS.map((denom) => `${seat}${denom}`))
);

const memoryCache = new Map<string, OnlineBoardDdEntry>();
let localStorageHydrated = false;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clampTrick(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(13, Math.trunc(val)));
}

function normalizeVulnerabilityCode(raw: string | undefined): Vulnerability {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'ns' || val === 'n-s') return 'NS';
  if (val === 'ew' || val === 'e-w') return 'EW';
  if (val === 'all' || val === 'both') return 'All';
  return 'None';
}

export function normalizeOptimumScoreValue(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  const sideMatch = cleaned.match(/^(NS|EW)\s*([+-]?\d+)$/i);
  if (sideMatch) {
    const num = Number.parseInt(sideMatch[2], 10);
    if (Number.isFinite(num)) {
      return `${sideMatch[1].toUpperCase()} ${num}`;
    }
  }
  const numMatch = cleaned.match(/^([+-]?)(\d+)$/);
  if (numMatch) {
    const sign = numMatch[1] === '-' ? '-' : '';
    return `NS ${sign}${Number.parseInt(numMatch[2], 10)}`;
  }
  return cleaned;
}

export function formatOptimumScoreTag(optimumScore: string): string {
  const normalized = normalizeOptimumScoreValue(optimumScore);
  return normalized ? `[OptimumScore "${normalized}"]` : '';
}

export function matrixToOptimumResultTable(
  matrix: OnlineBoardDdMatrix
): Record<string, number> {
  const table: Record<string, number> = {};
  for (const seat of DD_SEATS) {
    for (const denom of DD_DENOMINATIONS) {
      const val = matrix[seat][denom];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 13) {
        table[`${seat}${denom}`] = clampTrick(val);
      }
    }
  }
  return table;
}

export function optimumResultTableToMatrix(
  table: Record<string, number> | undefined
): OnlineBoardDdMatrix | undefined {
  if (!table) return undefined;
  const matrix = {} as OnlineBoardDdMatrix;
  let validCount = 0;
  for (const seat of DD_SEATS) {
    const seatRow = {} as OnlineBoardDdTricks;
    for (const denom of DD_DENOMINATIONS) {
      const val = table[`${seat}${denom}`];
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 13) {
        seatRow[denom] = 0;
      } else {
        seatRow[denom] = clampTrick(val);
        validCount += 1;
      }
    }
    matrix[seat] = seatRow;
  }
  return validCount === 20 ? matrix : undefined;
}

export function doubleDummyResultaatToMatrix(
  dd: DoubleDummyResultaat
): OnlineBoardDdMatrix {
  const mapSeat = (seat: 'north' | 'east' | 'south' | 'west'): OnlineBoardDdTricks => ({
    C: clampTrick(dd.slagen[seat][Kleur.Klaveren]),
    D: clampTrick(dd.slagen[seat][Kleur.Ruiten]),
    H: clampTrick(dd.slagen[seat][Kleur.Harten]),
    S: clampTrick(dd.slagen[seat][Kleur.Schoppen]),
    NT: clampTrick(dd.slagen[seat].sans_atout),
  });
  return {
    N: mapSeat('north'),
    E: mapSeat('east'),
    S: mapSeat('south'),
    W: mapSeat('west'),
  };
}

function normalizeMatrixObject(raw: unknown): OnlineBoardDdMatrix | undefined {
  if (!isPlainObject(raw)) return undefined;
  const matrix = {} as OnlineBoardDdMatrix;
  for (const seat of DD_SEATS) {
    const rawSeat = raw[seat];
    if (!isPlainObject(rawSeat)) return undefined;
    const seatRow = {} as OnlineBoardDdTricks;
    for (const denom of DD_DENOMINATIONS) {
      const val = rawSeat[denom];
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 13) {
        return undefined;
      }
      seatRow[denom] = clampTrick(val);
    }
    matrix[seat] = seatRow;
  }
  return matrix;
}

function normalizeOptimumTableObject(raw: unknown): Record<string, number> | undefined {
  if (!isPlainObject(raw)) return undefined;
  const table: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const upperKey = k.trim().toUpperCase();
    if (!VALID_OPTIMUM_KEYS.has(upperKey)) continue;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 13) {
      table[upperKey] = clampTrick(v);
    }
  }
  return Object.keys(table).length > 0 ? table : undefined;
}

export function normalizeOnlineBoardDdEntry(raw: unknown): OnlineBoardDdEntry | null {
  if (!isPlainObject(raw)) return null;
  const matrixRaw = normalizeMatrixObject(raw.matrix) ?? normalizeMatrixObject(raw.tricks);
  const tableRaw = normalizeOptimumTableObject(raw.optimumResultTable);
  const optimumResultTable = tableRaw ?? (matrixRaw ? matrixToOptimumResultTable(matrixRaw) : undefined);
  const matrix = matrixRaw ?? optimumResultTableToMatrix(optimumResultTable);

  const rawScore =
    typeof raw.optimumScore === 'string' && raw.optimumScore.trim()
      ? raw.optimumScore
      : typeof raw.parScoreNs === 'string' && raw.parScoreNs.trim()
        ? raw.parScoreNs
        : typeof raw.par === 'string' && raw.par.trim()
          ? raw.par
          : undefined;
  const optimumScore = rawScore ? normalizeOptimumScoreValue(rawScore) : undefined;

  const parContracts = Array.isArray(raw.parContracts)
    ? raw.parContracts.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : undefined;
  const engine =
    typeof raw.engine === 'string' && raw.engine.trim().length > 0
      ? raw.engine.trim()
      : undefined;
  const source =
    typeof raw.source === 'string' && raw.source.trim().length > 0
      ? (raw.source.trim() as OnlineBoardDdSource)
      : undefined;

  if (!matrix && !optimumResultTable && !optimumScore) return null;

  return {
    ...(matrix ? { matrix } : {}),
    ...(optimumResultTable ? { optimumResultTable } : {}),
    ...(optimumScore ? { optimumScore } : {}),
    ...(parContracts && parContracts.length > 0 ? { parContracts } : {}),
    ...(engine ? { engine } : {}),
    ...(source ? { source } : {}),
  };
}

export function normalizeOnlineBoardDdMap(raw: unknown): OnlineBoardDdMap {
  if (!isPlainObject(raw)) return {};
  const out: OnlineBoardDdMap = {};
  for (const [key, value] of Object.entries(raw)) {
    const trimmedKey = key.trim();
    if (!/^\d+$/.test(trimmedKey)) continue;
    const normalized = normalizeOnlineBoardDdEntry(value);
    if (normalized) {
      out[String(Number.parseInt(trimmedKey, 10))] = normalized;
    }
  }
  return out;
}

export function isCompleteOnlineBoardDdEntry(
  entry: OnlineBoardDdEntry | undefined
): entry is OnlineBoardDdEntry {
  if (!entry) return false;
  const hasMatrix = Boolean(entry.matrix);
  const hasFullTable =
    Boolean(entry.optimumResultTable) &&
    Object.keys(entry.optimumResultTable ?? {}).length === 20;
  const hasScore = typeof entry.optimumScore === 'string' && entry.optimumScore.trim().length > 0;
  return (hasMatrix || hasFullTable) && hasScore;
}

export function mergeOnlineBoardDdMaps(
  ...maps: Array<OnlineBoardDdMap | undefined | null>
): OnlineBoardDdMap {
  const merged: OnlineBoardDdMap = {};
  for (const map of maps) {
    if (!map) continue;
    for (const [key, entry] of Object.entries(map)) {
      const normalized = normalizeOnlineBoardDdEntry(entry);
      if (!normalized) continue;
      const existing = merged[key];
      if (!existing) {
        merged[key] = normalized;
        continue;
      }
      const nextTable = existing.optimumResultTable && Object.keys(existing.optimumResultTable).length === 20
        ? existing.optimumResultTable
        : normalized.optimumResultTable ?? existing.optimumResultTable;
      const nextMatrix = existing.matrix ?? normalized.matrix ?? optimumResultTableToMatrix(nextTable);
      merged[key] = {
        ...existing,
        ...normalized,
        ...(nextMatrix ? { matrix: nextMatrix } : {}),
        ...(nextTable ? { optimumResultTable: nextTable } : {}),
        ...(existing.optimumScore
          ? { optimumScore: existing.optimumScore }
          : normalized.optimumScore
            ? { optimumScore: normalized.optimumScore }
            : {}),
      };
    }
  }
  return merged;
}

export function formatOptimumResultTableBlock(entry: OnlineBoardDdEntry): string {
  const matrix = entry.matrix ?? optimumResultTableToMatrix(entry.optimumResultTable);
  const table = entry.optimumResultTable;
  if (!matrix && (!table || Object.keys(table).length === 0)) {
    return '';
  }
  const lines: string[] = [ONLINE_OPTIMUM_TABLE_HEADER];
  for (const seat of DD_SEATS) {
    for (const denom of DD_DENOMINATIONS) {
      const val = matrix ? matrix[seat][denom] : table?.[`${seat}${denom}`];
      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      lines.push(`${seat} ${denom.padStart(2, ' ')} ${String(clampTrick(val)).padStart(2, ' ')}`);
    }
  }
  return lines.length > 1 ? lines.join('\n') : '';
}

function stripExistingOptimumLinesFromBlock(block: string): string[] {
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inOptimumTable = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[OptimumScore\b/i.test(trimmed)) {
      continue;
    }
    if (/^\[OptimumResultTable\b/i.test(trimmed)) {
      inOptimumTable = true;
      continue;
    }
    if (inOptimumTable) {
      if (/^[NESW]\s+(NT|[CDHS])\s+\d{1,2}$/i.test(trimmed)) {
        continue;
      }
      inOptimumTable = false;
    }
    out.push(line);
  }
  return out;
}

export function extractDdFromRawPbnBlock(block: string): OnlineBoardDdEntry | undefined {
  const scoreMatch = block.match(/\[OptimumScore\s+"([^"]+)"\]/i);
  const optimumScore = scoreMatch?.[1]?.trim()
    ? normalizeOptimumScoreValue(scoreMatch[1])
    : undefined;
  const optimumResultTable: Record<string, number> = {};
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  let inOptimumTable = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[OptimumResultTable\b/i.test(trimmed)) {
      inOptimumTable = true;
      continue;
    }
    if (!inOptimumTable) continue;
    if (!trimmed || trimmed.startsWith('[')) {
      inOptimumTable = false;
      continue;
    }
    const rowMatch = trimmed.match(/^([NESW])\s+(NT|[CDHS])\s+(\d{1,2})$/i);
    if (!rowMatch) continue;
    const key = `${rowMatch[1].toUpperCase()}${rowMatch[2].toUpperCase()}`;
    const tricks = Number.parseInt(rowMatch[3], 10);
    if (VALID_OPTIMUM_KEYS.has(key) && Number.isFinite(tricks) && tricks >= 0 && tricks <= 13) {
      optimumResultTable[key] = tricks;
    }
  }
  const hasTable = Object.keys(optimumResultTable).length > 0;
  if (!hasTable && !optimumScore) return undefined;
  const matrix = hasTable ? optimumResultTableToMatrix(optimumResultTable) : undefined;
  return {
    ...(matrix ? { matrix } : {}),
    ...(hasTable ? { optimumResultTable } : {}),
    ...(optimumScore ? { optimumScore } : {}),
    engine: 'PBN-import',
    source: 'pbn-import',
  };
}

export function extractDdResultsFromPbn(pbnText: string): OnlineBoardDdMap {
  const trimmed = pbnText.trim();
  if (!trimmed) return {};
  const out: OnlineBoardDdMap = {};
  const blocks = trimmed.replace(/\r\n/g, '\n').split(/\n{2,}/);
  let fallbackIndex = 0;
  for (const block of blocks) {
    if (!block.trim()) continue;
    fallbackIndex += 1;
    const boardMatch = block.match(/\[Board\s+"(\d+)"\]/i);
    const boardNo = boardMatch ? Number.parseInt(boardMatch[1], 10) : fallbackIndex;
    if (!Number.isFinite(boardNo) || boardNo <= 0) continue;
    const extracted = extractDdFromRawPbnBlock(block);
    if (extracted) {
      out[String(Math.trunc(boardNo))] = extracted;
    }
  }
  return out;
}

export function enrichOnlinePbnWithDdResults(
  pbnText: string,
  ddResults: OnlineBoardDdMap | undefined
): string {
  if (!pbnText.trim() || !ddResults || Object.keys(ddResults).length === 0) {
    return pbnText;
  }
  const blocks = pbnText.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const enrichedBlocks = blocks.map((block) => {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) return '';
    const boardMatch = trimmedBlock.match(/\[Board\s+"(\d+)"\]/i);
    if (!boardMatch) return trimmedBlock;
    const boardKey = String(Number.parseInt(boardMatch[1], 10));
    const entry = normalizeOnlineBoardDdEntry(ddResults[boardKey]);
    if (!entry) return trimmedBlock;

    const keptLines = stripExistingOptimumLinesFromBlock(trimmedBlock);
    const scoreTag = entry.optimumScore ? formatOptimumScoreTag(entry.optimumScore) : '';
    const tableBlock = formatOptimumResultTableBlock(entry);
    if (!scoreTag && !tableBlock) {
      return trimmedBlock;
    }
    return [
      ...keptLines,
      ...(scoreTag ? [scoreTag] : []),
      ...(tableBlock ? [tableBlock] : []),
    ].join('\n');
  });
  return enrichedBlocks.filter((b) => b.length > 0).join('\n\n');
}

export function buildOnlineDdCacheKey(deal: string, vulnerable?: string): string {
  const normDeal = deal.trim().replace(/\s+/g, ' ').toUpperCase();
  const normVuln = normalizeVulnerabilityCode(vulnerable);
  return `${normDeal}|${normVuln}`;
}

function hydrateCacheFromLocalStorage(): void {
  if (localStorageHydrated) return;
  localStorageHydrated = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(ONLINE_DD_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return;
    for (const [k, v] of Object.entries(parsed)) {
      const normalized = normalizeOnlineBoardDdEntry(v);
      if (normalized) {
        memoryCache.set(k, normalized);
      }
    }
  } catch {
    // negeer corrupte of geblokkeerde localStorage
  }
}

function persistCacheToLocalStorage(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const serialized: Record<string, OnlineBoardDdEntry> = {};
    let count = 0;
    for (const [k, v] of memoryCache.entries()) {
      if (count >= 256) break;
      serialized[k] = v;
      count += 1;
    }
    localStorage.setItem(ONLINE_DD_CACHE_STORAGE_KEY, JSON.stringify(serialized));
  } catch {
    // negeer quota-fouten in beperkte browseromgevingen
  }
}

export function getCachedOnlineBoardDd(
  deal: string,
  vulnerable?: string
): OnlineBoardDdEntry | undefined {
  hydrateCacheFromLocalStorage();
  const key = buildOnlineDdCacheKey(deal, vulnerable);
  return memoryCache.get(key);
}

export function setCachedOnlineBoardDd(
  deal: string,
  vulnerable: string | undefined,
  entry: OnlineBoardDdEntry
): void {
  hydrateCacheFromLocalStorage();
  const normalized = normalizeOnlineBoardDdEntry(entry);
  if (!normalized) return;
  const key = buildOnlineDdCacheKey(deal, vulnerable);
  memoryCache.set(key, normalized);
  persistCacheToLocalStorage();
}

export function clearOnlineBoardDdCache(): void {
  memoryCache.clear();
  localStorageHydrated = true;
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(ONLINE_DD_CACHE_STORAGE_KEY);
  } catch {
    // negeer
  }
}

export interface EnsureOnlineBoardsDdOptions {
  pbnText?: string;
  existingDdResults?: OnlineBoardDdMap;
  computeMatrix?: (
    deal: ReturnType<typeof parseDealFromPbn>
  ) => Promise<{ matrix: DoubleDummyResultaat; bron: ExacteDdsBron }>;
}

export interface EnsureOnlineBoardsDdResult {
  ddResults: OnlineBoardDdMap;
  computedCount: number;
  cachedCount: number;
  importedCount: number;
}

export async function ensureOnlineBoardsDdResultsAsync(
  boards: readonly OnlineDdBoardInput[],
  options?: EnsureOnlineBoardsDdOptions
): Promise<EnsureOnlineBoardsDdResult> {
  const fromPbn = options?.pbnText ? extractDdResultsFromPbn(options.pbnText) : {};
  const existing = normalizeOnlineBoardDdMap(options?.existingDdResults);
  const computeMatrix = options?.computeMatrix ?? berekenExacteDdsMatrixAsync;

  const ddResults: OnlineBoardDdMap = {};
  let computedCount = 0;
  let cachedCount = 0;
  let importedCount = 0;

  for (const board of boards) {
    const boardNo = Math.trunc(Number(board.boardNo));
    if (!Number.isFinite(boardNo) || boardNo <= 0) continue;
    const key = String(boardNo);

    const fromBoardObj = normalizeOnlineBoardDdEntry(board.dd);
    const candidateExisting: OnlineBoardDdEntry | undefined = mergeOnlineBoardDdMaps(
      existing[key] ? { [key]: existing[key] } : undefined,
      fromPbn[key] ? { [key]: fromPbn[key] } : undefined,
      fromBoardObj ? { [key]: fromBoardObj } : undefined
    )[key];

    if (isCompleteOnlineBoardDdEntry(candidateExisting)) {
      ddResults[key] = candidateExisting;
      if (board.deal?.trim()) {
        setCachedOnlineBoardDd(board.deal, board.vulnerable, candidateExisting);
      }
      importedCount += 1;
      continue;
    }

    if (!board.deal || !board.deal.trim()) {
      if (candidateExisting) {
        ddResults[key] = candidateExisting;
        importedCount += 1;
      }
      continue;
    }

    const cached = getCachedOnlineBoardDd(board.deal, board.vulnerable);
    if (isCompleteOnlineBoardDdEntry(cached)) {
      ddResults[key] = {
        ...cached,
        source: cached.source ?? 'cache',
      };
      cachedCount += 1;
      continue;
    }

    try {
      const parsedDeal = parseDealFromPbn(board.deal);
      const ddRes = await computeMatrix(parsedDeal);
      const matrix = doubleDummyResultaatToMatrix(ddRes.matrix);
      const optimumResultTable = matrixToOptimumResultTable(matrix);
      const vuln = normalizeVulnerabilityCode(board.vulnerable);
      const par = berekenGedetailleerdeParVanMatrix(ddRes.matrix, vuln);
      const optimumScore = normalizeOptimumScoreValue(String(par.parScoreNs));
      const parContracts = par.parContracten.map((c) => c.contract);
      const fallbackExisting = candidateExisting as OnlineBoardDdEntry | undefined;

      const entry: OnlineBoardDdEntry = {
        matrix: fallbackExisting?.matrix ?? matrix,
        optimumResultTable: fallbackExisting?.optimumResultTable ?? optimumResultTable,
        optimumScore: fallbackExisting?.optimumScore ?? optimumScore,
        ...(parContracts.length > 0 ? { parContracts } : {}),
        engine: fallbackExisting?.engine ?? DEFAULT_DD_ENGINE,
        source: ddRes.bron,
      };
      ddResults[key] = entry;
      setCachedOnlineBoardDd(board.deal, board.vulnerable, entry);
      computedCount += 1;
    } catch {
      if (candidateExisting) {
        ddResults[key] = candidateExisting;
        importedCount += 1;
      }
    }
  }

  return {
    ddResults,
    computedCount,
    cachedCount,
    importedCount,
  };
}
