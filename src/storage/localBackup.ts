/**
 * Lokale back-upmeting, snooze-beheer en gebundelde JSON-export/import voor MyBridge
 * localStorage-sleutels (Sessie 457).
 * Privacy: alle metingen en exports blijven volledig lokaal op het apparaat.
 */

import {
  TD_ADDRESS_BOOK_UPDATED_EVENT,
  loadTdAddressBook,
} from './tdAddressBook';

export const LAST_BACKUP_AT_KEY = 'mybridge_last_backup_at';
export const BACKUP_SNOOZED_UNTIL_KEY = 'mybridge_backup_snoozed_until';
export const LOCAL_BACKUP_UPDATED_EVENT = 'mybridge:local-backup-updated';
export const BACKUP_SCHEMA_VERSION = 1;

export const BACKUP_MIN_RECORDS = 10;
export const BACKUP_MIN_KB = 50;
export const BACKUP_MAX_AGE_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;
export const BACKUP_AUTO_OPEN_MIN_KB = 250;
export const BACKUP_AUTO_OPEN_MIN_PAIRS = 25;

const DAY_MS = 24 * 60 * 60 * 1000;
const METADATA_KEYS = new Set<string>([LAST_BACKUP_AT_KEY, BACKUP_SNOOZED_UNTIL_KEY]);

export interface LocalBackupStats {
  totalBytes: number;
  sizeKb: number;
  pairCount: number;
  playerCount: number;
  recordCount: number;
  keyCount: number;
  lastBackupAt: string | null;
  snoozedUntil: string | null;
  isSnoozed: boolean;
  isOlderThan30Days: boolean;
  shouldWarn: boolean;
  shouldAutoOpenModal: boolean;
}

export interface LocalBackupBundle {
  schemaVersion: 1;
  exportedAt: string;
  data: Record<string, string>;
}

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

function notifyEvent(name: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
      window.dispatchEvent(new Event(name));
    }
  } catch {
    // Negeren in omgevingen zonder DOM-eventbus
  }
}

function byteLengthOf(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return value.length * 2;
}

function collectRelevantEntries(storage: Storage): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith('mybridge_') || METADATA_KEYS.has(key)) continue;
      const val = storage.getItem(key);
      if (typeof val === 'string') {
        entries.push([key, val]);
      }
    }
  } catch {
    // Negeren bij geblokkeerde storage
  }
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  return entries;
}

function parseIsoOrNull(raw: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

export function getLocalBackupStats(nowMs: number = Date.now()): LocalBackupStats {
  const storage = getSafeStorage();
  const entries = storage ? collectRelevantEntries(storage) : [];
  let totalBytes = 0;
  for (const [k, v] of entries) {
    totalBytes += byteLengthOf(k) + byteLengthOf(v);
  }
  const sizeKb = Math.round((totalBytes / 1024) * 10) / 10;

  const book = loadTdAddressBook();
  const pairCount = book.pairs.length;
  const playerCount = book.players.length;
  const recordCount = Math.max(pairCount, playerCount);

  const lastBackupAt = storage ? parseIsoOrNull(storage.getItem(LAST_BACKUP_AT_KEY)) : null;
  const snoozedUntil = storage ? parseIsoOrNull(storage.getItem(BACKUP_SNOOZED_UNTIL_KEY)) : null;

  const isSnoozed = Boolean(snoozedUntil && Date.parse(snoozedUntil) > nowMs);
  const isOlderThan30Days =
    !lastBackupAt || nowMs - Date.parse(lastBackupAt) > BACKUP_MAX_AGE_DAYS * DAY_MS;

  const hasEnoughData = recordCount >= BACKUP_MIN_RECORDS || sizeKb >= BACKUP_MIN_KB;
  const shouldWarn = hasEnoughData && isOlderThan30Days && !isSnoozed;
  const shouldAutoOpenModal =
    !lastBackupAt &&
    !isSnoozed &&
    (sizeKb > BACKUP_AUTO_OPEN_MIN_KB || pairCount > BACKUP_AUTO_OPEN_MIN_PAIRS);

  return {
    totalBytes,
    sizeKb,
    pairCount,
    playerCount,
    recordCount,
    keyCount: entries.length,
    lastBackupAt,
    snoozedUntil,
    isSnoozed,
    isOlderThan30Days,
    shouldWarn,
    shouldAutoOpenModal,
  };
}

export function markBackupCompleted(nowIso: string = new Date().toISOString()): string {
  const storage = getSafeStorage();
  const normalized = parseIsoOrNull(nowIso) ?? new Date().toISOString();
  if (storage) {
    try {
      storage.setItem(LAST_BACKUP_AT_KEY, normalized);
      storage.removeItem(BACKUP_SNOOZED_UNTIL_KEY);
    } catch {
      // Negeren in sandbox
    }
  }
  notifyEvent(LOCAL_BACKUP_UPDATED_EVENT);
  return normalized;
}

export function snoozeBackupReminder(
  days: number = BACKUP_SNOOZE_DAYS,
  nowMs: number = Date.now()
): string {
  const storage = getSafeStorage();
  const targetIso = new Date(nowMs + Math.max(1, days) * DAY_MS).toISOString();
  if (storage) {
    try {
      storage.setItem(BACKUP_SNOOZED_UNTIL_KEY, targetIso);
    } catch {
      // Negeren in sandbox
    }
  }
  notifyEvent(LOCAL_BACKUP_UPDATED_EVENT);
  return targetIso;
}

export function buildLocalBackupBundle(
  nowIso: string = new Date().toISOString()
): LocalBackupBundle {
  const storage = getSafeStorage();
  const data: Record<string, string> = {};
  if (storage) {
    for (const [key, value] of collectRelevantEntries(storage)) {
      data[key] = value;
    }
  }
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: parseIsoOrNull(nowIso) ?? new Date().toISOString(),
    data,
  };
}

export function exportLocalBackupJson(nowIso?: string): string {
  return JSON.stringify(buildLocalBackupBundle(nowIso), null, 2);
}

export function importLocalBackupJson(
  rawJson: string
): { restoredKeys: number; exportedAt: string } {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_BACKUP_JSON');
  }
  const obj = parsed as Record<string, unknown>;
  if (
    typeof obj.schemaVersion !== 'number' ||
    !obj.data ||
    typeof obj.data !== 'object' ||
    Array.isArray(obj.data)
  ) {
    throw new Error('INVALID_BACKUP_JSON');
  }
  const storage = getSafeStorage();
  const dataObj = obj.data as Record<string, unknown>;
  let restoredKeys = 0;
  for (const [key, value] of Object.entries(dataObj)) {
    if (!key.startsWith('mybridge_') || METADATA_KEYS.has(key)) continue;
    if (typeof value !== 'string') continue;
    if (storage) {
      try {
        storage.setItem(key, value);
      } catch {
        // Negeren in sandbox
      }
    }
    restoredKeys += 1;
  }
  notifyEvent(TD_ADDRESS_BOOK_UPDATED_EVENT);
  notifyEvent(LOCAL_BACKUP_UPDATED_EVENT);
  return {
    restoredKeys,
    exportedAt:
      typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
        ? new Date(obj.exportedAt).toISOString()
        : new Date().toISOString(),
  };
}
