/**
 * Lokale opslag voor eigen TD-loopschema's (`localStorage`, alleen JSON),
 * inclusief NBB-tekstconversie naar genormaliseerd CUSTOM_JSON-formaat en
 * JSON-bundel export/import (Sessie 473).
 */

import {
  parseCustomMovementJson,
  type OnlineMovementAssignment,
} from '../network/onlineTournamentClient';
import {
  parseLoopschemaNbb,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';
import type { OndersteundeTaal } from '../i18n';

export const CUSTOM_MOVEMENTS_STORAGE_KEY = 'mybridge.td.customMovements.v1';
export const CUSTOM_MOVEMENTS_UPDATED_EVENT = 'mybridge:custom-movements-updated';
export const CUSTOM_MOVEMENTS_BUNDLE_VERSION = 1;

export interface StoredCustomMovementSchema {
  type: 'CUSTOM_JSON';
  name: string;
  totalPairs: number;
  isOdd: boolean;
  rounds: number;
  boardsPerRound: number;
  tableCount?: number;
  assignments: OnlineMovementAssignment[];
}

export interface SavedCustomMovement {
  id: string;
  name: string;
  updatedAt: string;
  schema: StoredCustomMovementSchema;
}

export interface CustomMovementsBundle {
  schemaVersion: 1;
  exportedAt: string;
  movements: SavedCustomMovement[];
}

export type CustomMovementWarningCode =
  | 'BOARDS_PER_ROUND_DEFAULTED'
  | 'TABLE_COUNT_MISSING'
  | 'ASSIGNMENTS_EMPTY';

export interface ParsedCustomMovementResult {
  sourceFormat: 'json' | 'nbb';
  schema: StoredCustomMovementSchema;
  warnings: CustomMovementWarningCode[];
}

export interface ImportCustomMovementsOptions {
  mode?: 'merge' | 'copy';
  nowIso?: string;
}

export interface ImportCustomMovementsResult {
  added: number;
  updated: number;
  copied: number;
  list: SavedCustomMovement[];
}

const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function notifyUpdated(): void {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof Event === 'function'
    ) {
      window.dispatchEvent(new Event(CUSTOM_MOVEMENTS_UPDATED_EVENT));
    }
  } catch {
    // Negeren in SSR / sandbox iframe zonder eventbus
  }
}

function generateMovementId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  let suffix = '';
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    suffix = globalThis.crypto.randomUUID().slice(0, 8);
  } else {
    suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return `cm-${slug || 'schema'}-${suffix}`;
}

function sanitizePositiveInt(raw: unknown): number | undefined {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN;
  if (!Number.isFinite(n)) return undefined;
  const rounded = Math.floor(n);
  return rounded > 0 ? rounded : undefined;
}

function normalizeAssignmentsList(raw: unknown): OnlineMovementAssignment[] {
  if (!Array.isArray(raw)) return [];
  const out: OnlineMovementAssignment[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const round = sanitizePositiveInt(obj.round) ?? 1;
    const tableId =
      typeof obj.tableId === 'string' && obj.tableId.trim()
        ? obj.tableId.trim()
        : `T${i + 1}`;
    const nsPairId =
      typeof obj.nsPairId === 'string' && obj.nsPairId.trim()
        ? obj.nsPairId.trim()
        : typeof obj.nsPairId === 'number' && Number.isFinite(obj.nsPairId)
          ? String(obj.nsPairId)
          : 'BYE';
    const ewPairId =
      typeof obj.ewPairId === 'string' && obj.ewPairId.trim()
        ? obj.ewPairId.trim()
        : typeof obj.ewPairId === 'number' && Number.isFinite(obj.ewPairId)
          ? String(obj.ewPairId)
          : 'BYE';
    const rawGroup = obj.boardGroup;
    const boardGroup: string | number =
      typeof rawGroup === 'number' && Number.isFinite(rawGroup)
        ? rawGroup
        : typeof rawGroup === 'string' && rawGroup.trim()
          ? rawGroup.trim()
          : 1;
    out.push({ round, tableId, nsPairId, ewPairId, boardGroup });
  }
  return out;
}

function inferTableCountFromAssignments(
  assignments: readonly OnlineMovementAssignment[]
): number | undefined {
  if (assignments.length === 0) return undefined;
  const distinct = new Set<string>();
  for (const row of assignments) {
    if (row.tableId.trim()) distinct.add(row.tableId.trim());
  }
  return distinct.size > 0 ? distinct.size : undefined;
}

/**
 * Normaliseert een willekeurig schema-object naar de strikte opslagvorm,
 * met behoud van `tableCount` en `boardsPerRound` voor exacte overdraagbaarheid.
 */
export function normalizeStoredCustomMovementSchema(
  raw: unknown,
  fallbackName = 'Eigen schema'
): StoredCustomMovementSchema {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }
  const obj = raw as Record<string, unknown>;
  const totalPairs =
    sanitizePositiveInt(obj.totalPairs) ??
    sanitizePositiveInt(obj.pairCount) ??
    sanitizePositiveInt(obj.aantalParen);
  const rounds =
    sanitizePositiveInt(obj.rounds) ??
    sanitizePositiveInt(obj.aantalRonden) ??
    (Array.isArray(obj.ronden) ? sanitizePositiveInt(obj.ronden.length) : undefined);

  if (!totalPairs || totalPairs < 2 || !rounds || rounds < 1) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }

  const boardsPerRound =
    sanitizePositiveInt(obj.boardsPerRound) ??
    sanitizePositiveInt(obj.spellenPerRonde) ??
    4;
  const explicitTableCount =
    sanitizePositiveInt(obj.tableCount) ?? sanitizePositiveInt(obj.aantalTafels);
  const assignments = normalizeAssignmentsList(obj.assignments);
  const tableCount = explicitTableCount ?? inferTableCountFromAssignments(assignments);
  const rawName =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.naam === 'string' && obj.naam.trim()
        ? obj.naam.trim()
        : fallbackName.trim() || 'Eigen schema';
  const rawOdd = obj.isOdd ?? obj.hasBye ?? obj.oddPairs ?? obj.stilzit;
  const isOdd = typeof rawOdd === 'boolean' ? rawOdd : totalPairs % 2 === 1;

  return {
    type: 'CUSTOM_JSON',
    name: rawName,
    totalPairs,
    isOdd,
    rounds,
    boardsPerRound,
    ...(tableCount !== undefined ? { tableCount } : {}),
    assignments,
  };
}

/**
 * Converteert een geparseerd `LoopschemaData`-object (uit `parseLoopschemaNbb`)
 * naar het genormaliseerde JSON-schemaformaat.
 */
export function convertLoopschemaDataToCustomSchema(
  data: LoopschemaData,
  defaultName?: string
): { schema: StoredCustomMovementSchema; warnings: CustomMovementWarningCode[] } {
  const warnings: CustomMovementWarningCode[] = [];
  const assignments: OnlineMovementAssignment[] = [];

  for (const ronde of data.ronden) {
    for (const tafel of ronde.tafels) {
      if (tafel.isDoorgeeftafel) continue;
      const boardGroup: string | number =
        tafel.serieLetter && tafel.serieLetter.trim()
          ? tafel.serieLetter.trim()
          : tafel.spelSetNummer !== null && tafel.spelSetNummer > 0
            ? tafel.spelSetNummer
            : 1;
      assignments.push({
        round: ronde.rondeNummer,
        tableId: `T${tafel.tafelNummer}`,
        nsPairId: tafel.nsPaar === null ? 'BYE' : String(tafel.nsPaar),
        ewPairId: tafel.ewPaar === null ? 'BYE' : String(tafel.ewPaar),
        boardGroup,
      });
    }
  }

  const totalPairs = Math.max(0, Math.floor(data.aantalParen));
  const rounds = Math.max(0, Math.floor(data.aantalRonden));
  if (totalPairs < 2 || rounds < 1) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }

  let boardsPerRound = sanitizePositiveInt(data.spellenPerRonde);
  if (!boardsPerRound) {
    boardsPerRound = 4;
    warnings.push('BOARDS_PER_ROUND_DEFAULTED');
  }

  const explicitTables =
    sanitizePositiveInt(data.aantalTafels) ?? inferTableCountFromAssignments(assignments);
  if (!explicitTables) {
    warnings.push('TABLE_COUNT_MISSING');
  }
  if (assignments.length === 0) {
    warnings.push('ASSIGNMENTS_EMPTY');
  }

  const isOdd =
    totalPairs % 2 === 1 || data.ronden.some((r) => typeof r.stilzitPaar === 'number');
  const name = data.naam?.trim() || defaultName?.trim() || 'NBB schema';

  return {
    schema: {
      type: 'CUSTOM_JSON',
      name,
      totalPairs,
      isOdd,
      rounds,
      boardsPerRound,
      ...(explicitTables !== undefined ? { tableCount: explicitTables } : {}),
      assignments,
    },
    warnings,
  };
}

/**
 * Parset zowel JSON-schema's als NBB-tekstschema's (`parseLoopschemaNbb`) en
 * levert altijd een genormaliseerd JSON-schemaformaat terug.
 */
export function parseCustomMovementInput(
  rawText: string,
  defaultName?: string,
  taal: OndersteundeTaal = 'nl'
): ParsedCustomMovementResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('EMPTY_MOVEMENT_JSON');
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const rawObj = JSON.parse(trimmed) as unknown;
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
      throw new Error('INVALID_MOVEMENT_JSON');
    }
    const obj = rawObj as Record<string, unknown>;
    const warnings: CustomMovementWarningCode[] = [];
    if (
      sanitizePositiveInt(obj.boardsPerRound) === undefined &&
      sanitizePositiveInt(obj.spellenPerRonde) === undefined
    ) {
      warnings.push('BOARDS_PER_ROUND_DEFAULTED');
    }

    const parsedSummary = parseCustomMovementJson(trimmed, defaultName);
    const explicitTableCount =
      sanitizePositiveInt(parsedSummary.tableCount) ??
      sanitizePositiveInt(obj.tableCount) ??
      sanitizePositiveInt(obj.aantalTafels) ??
      inferTableCountFromAssignments(parsedSummary.assignments ?? []);
    if (!explicitTableCount) {
      warnings.push('TABLE_COUNT_MISSING');
    }
    if (!parsedSummary.assignments || parsedSummary.assignments.length === 0) {
      warnings.push('ASSIGNMENTS_EMPTY');
    }

    return {
      sourceFormat: 'json',
      schema: {
        type: 'CUSTOM_JSON',
        name: parsedSummary.name?.trim() || defaultName?.trim() || 'Eigen schema',
        totalPairs: parsedSummary.pairCount,
        isOdd: parsedSummary.hasBye,
        rounds: parsedSummary.rounds,
        boardsPerRound: parsedSummary.boardsPerRound,
        ...(explicitTableCount !== undefined ? { tableCount: explicitTableCount } : {}),
        assignments: parsedSummary.assignments ?? [],
      },
      warnings,
    };
  }

  const loopschema = parseLoopschemaNbb(trimmed, taal);
  const converted = convertLoopschemaDataToCustomSchema(loopschema, defaultName);
  return {
    sourceFormat: 'nbb',
    schema: converted.schema,
    warnings: converted.warnings,
  };
}

function normalizeSavedRecord(raw: unknown): SavedCustomMovement | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const candidateSchema =
    obj.schema && typeof obj.schema === 'object' && !Array.isArray(obj.schema)
      ? obj.schema
      : obj;
  const rawName =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof (candidateSchema as Record<string, unknown>).name === 'string'
        ? String((candidateSchema as Record<string, unknown>).name).trim()
        : 'Eigen schema';
  const schema = normalizeStoredCustomMovementSchema(candidateSchema, rawName);
  const rawId =
    typeof obj.id === 'string' && obj.id.trim() && !FORBIDDEN_KEYS.has(obj.id.trim())
      ? obj.id.trim()
      : generateMovementId(rawName);
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim()
      : new Date().toISOString();
  return {
    id: rawId,
    name: schema.name || rawName,
    updatedAt,
    schema: { ...schema, name: schema.name || rawName },
  };
}

export function loadCustomMovements(): SavedCustomMovement[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_MOVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const items = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as Record<string, unknown>).movements)
        ? ((parsed as Record<string, unknown>).movements as unknown[])
        : [];
    const out: SavedCustomMovement[] = [];
    for (const item of items) {
      try {
        const rec = normalizeSavedRecord(item);
        if (rec) out.push(rec);
      } catch {
        // Sla corrupte losse entries over zonder de rest te verliezen
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomMovements(list: readonly SavedCustomMovement[]): SavedCustomMovement[] {
  const clean = list.map((item) => ({
    id: item.id,
    name: item.name,
    updatedAt: item.updatedAt,
    schema: {
      ...item.schema,
      type: 'CUSTOM_JSON' as const,
      name: item.name,
      ...(item.schema.tableCount !== undefined ? { tableCount: item.schema.tableCount } : {}),
      boardsPerRound: item.schema.boardsPerRound,
    },
  }));
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(CUSTOM_MOVEMENTS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Opslagquota / sandbox iframe negeren
    }
  }
  notifyUpdated();
  return clean;
}

export function upsertCustomMovement(
  current: readonly SavedCustomMovement[],
  input: { id?: string; name: string; schema: StoredCustomMovementSchema },
  nowIso: string = new Date().toISOString()
): { record: SavedCustomMovement; list: SavedCustomMovement[] } {
  const cleanName = input.name.trim() || input.schema.name.trim() || 'Eigen schema';
  const normalizedSchema = normalizeStoredCustomMovementSchema(
    { ...input.schema, name: cleanName },
    cleanName
  );
  const existingIdx = input.id
    ? current.findIndex((item) => item.id === input.id)
    : current.findIndex(
        (item) => item.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
  const record: SavedCustomMovement = {
    id: existingIdx >= 0 ? current[existingIdx].id : input.id?.trim() || generateMovementId(cleanName),
    name: cleanName,
    updatedAt: nowIso,
    schema: { ...normalizedSchema, name: cleanName },
  };
  const next = [...current];
  if (existingIdx >= 0) {
    next[existingIdx] = record;
  } else {
    next.unshift(record);
  }
  return { record, list: saveCustomMovements(next) };
}

export function renameCustomMovement(
  id: string,
  newName: string,
  nowIso: string = new Date().toISOString()
): SavedCustomMovement[] {
  const cleanName = newName.trim();
  const current = loadCustomMovements();
  if (!cleanName) return current;
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          name: cleanName,
          updatedAt: nowIso,
          schema: { ...item.schema, name: cleanName },
        }
      : item
  );
  return saveCustomMovements(next);
}

export function deleteCustomMovement(id: string): SavedCustomMovement[] {
  const current = loadCustomMovements();
  return saveCustomMovements(current.filter((item) => item.id !== id));
}

export function buildCustomMovementsExportFilename(date: Date = new Date()): string {
  const isoDate = date.toISOString().slice(0, 10);
  return `mybridge-eigen-loopschemas-${isoDate}.json`;
}

export function exportCustomMovementsBundleJson(
  list: readonly SavedCustomMovement[],
  nowIso: string = new Date().toISOString()
): string {
  const bundle: CustomMovementsBundle = {
    schemaVersion: CUSTOM_MOVEMENTS_BUNDLE_VERSION,
    exportedAt: nowIso,
    movements: list.map((item) => ({
      id: item.id,
      name: item.name,
      updatedAt: item.updatedAt,
      schema: {
        ...item.schema,
        type: 'CUSTOM_JSON',
        name: item.name,
        ...(item.schema.tableCount !== undefined ? { tableCount: item.schema.tableCount } : {}),
        boardsPerRound: item.schema.boardsPerRound,
      },
    })),
  };
  return JSON.stringify(bundle, null, 2);
}

function makeUniqueCopyName(baseName: string, existingNames: Set<string>): string {
  let candidate = `${baseName} (kopie)`;
  let counter = 2;
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${baseName} (kopie ${counter})`;
    counter += 1;
  }
  return candidate;
}

/**
 * Valideert en importeert een JSON-bundel (of los schema / array), voegt samen op `id`/`name`
 * of slaat op als kopie en bewaart direct in `localStorage`.
 */
export function importCustomMovementsBundleJson(
  rawJson: string,
  options?: ImportCustomMovementsOptions
): ImportCustomMovementsResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    throw new Error('EMPTY_MOVEMENT_JSON');
  }
  const parsed: unknown = JSON.parse(trimmed);
  let rawItems: unknown[];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.movements)) {
      rawItems = obj.movements;
    } else {
      rawItems = [obj];
    }
  } else {
    throw new Error('INVALID_MOVEMENT_JSON');
  }

  if (rawItems.length === 0) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }

  const normalizedIncoming: SavedCustomMovement[] = rawItems.map((entry) => {
    const rec = normalizeSavedRecord(entry);
    if (!rec) {
      throw new Error('INVALID_MOVEMENT_JSON');
    }
    return rec;
  });

  const mode = options?.mode ?? 'merge';
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const next = [...loadCustomMovements()];
  const existingNames = new Set(next.map((item) => item.name.trim().toLowerCase()));

  let added = 0;
  let updated = 0;
  let copied = 0;

  for (const incoming of normalizedIncoming) {
    if (mode === 'copy') {
      const copyName = existingNames.has(incoming.name.trim().toLowerCase())
        ? makeUniqueCopyName(incoming.name.trim(), existingNames)
        : incoming.name.trim();
      const copyRecord: SavedCustomMovement = {
        id: generateMovementId(copyName),
        name: copyName,
        updatedAt: nowIso,
        schema: { ...incoming.schema, name: copyName },
      };
      next.push(copyRecord);
      existingNames.add(copyName.toLowerCase());
      copied += 1;
      continue;
    }

    const byId = next.findIndex((item) => item.id === incoming.id);
    const byName =
      byId >= 0
        ? byId
        : next.findIndex(
            (item) => item.name.trim().toLowerCase() === incoming.name.trim().toLowerCase()
          );
    if (byName >= 0) {
      const existing = next[byName];
      next[byName] = {
        id: existing.id,
        name: incoming.name,
        updatedAt: nowIso,
        schema: { ...incoming.schema, name: incoming.name },
      };
      existingNames.add(incoming.name.trim().toLowerCase());
      updated += 1;
    } else {
      next.push({
        id: incoming.id,
        name: incoming.name,
        updatedAt: nowIso,
        schema: { ...incoming.schema, name: incoming.name },
      });
      existingNames.add(incoming.name.trim().toLowerCase());
      added += 1;
    }
  }

  const saved = saveCustomMovements(next);
  return { added, updated, copied, list: saved };
}
