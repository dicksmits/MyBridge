/**
 * Puur lokaal TD-adresboek in localStorage (Sessie 456).
 * Privacy: deze lijst wordt NOOIT naar de server of Cloudflare gestuurd.
 */

export const TD_ADDRESS_BOOK_STORAGE_KEY = 'mybridge_td_address_book';
export const TD_ADDRESS_BOOK_UPDATED_EVENT = 'mybridge:td-addressbook-updated';

export interface TdAddressBookPlayer {
  name: string;
  lastUsedIso: string;
}

export interface TdAddressBookPair {
  player1Name: string;
  player2Name?: string;
  player3Name?: string;
  lastUsedIso: string;
}

/**
 * Stelt player2Name samen voor de backend zonder het contract te breken:
 * bij een driemanschap wordt dit "<Speler 2> / <Speler 3>".
 */
export function buildBackendPartnerName(
  player2Name?: string,
  player3Name?: string
): string | undefined {
  const p2 = player2Name?.trim().replace(/\s+/g, ' ') ?? '';
  const p3 = player3Name?.trim().replace(/\s+/g, ' ') ?? '';
  if (p2 && p3) return `${p2} / ${p3}`;
  if (p2) return p2;
  if (p3) return p3;
  return undefined;
}

export type TrioSelection = '12' | '13' | '23';

export interface ResolvedTrioPair {
  player1Name: string;
  player2Name: string;
  reserveName: string;
}

/**
 * Kiest exact 2 spelers uit een driemanschap zonder namen aan elkaar te plakken.
 */
export function resolveTrioPair(
  player1Name: string,
  player2Name: string,
  player3Name: string,
  selection: TrioSelection
): ResolvedTrioPair {
  const p1 = player1Name.trim().replace(/\s+/g, ' ');
  const p2 = player2Name.trim().replace(/\s+/g, ' ');
  const p3 = player3Name.trim().replace(/\s+/g, ' ');
  if (selection === '13') {
    return { player1Name: p1, player2Name: p3, reserveName: p2 };
  }
  if (selection === '23') {
    return { player1Name: p2, player2Name: p3, reserveName: p1 };
  }
  return { player1Name: p1, player2Name: p2, reserveName: p3 };
}

/**
 * Vindt de reserve-speler(s) uit opgeslagen driemanschappen voor de spelende paren aan een tafel.
 */
export function findTrioReservesForTable(
  pairs: readonly TdAddressBookPair[],
  nsLabel: string,
  ewLabel: string
): string[] {
  const sideLabels = [nsLabel.toLowerCase(), ewLabel.toLowerCase()];
  const reserves: string[] = [];
  const seen = new Set<string>();

  for (const pair of pairs) {
    if (!pair.player1Name || !pair.player2Name || !pair.player3Name) continue;
    const members = [pair.player1Name, pair.player2Name, pair.player3Name];
    for (const side of sideLabels) {
      if (!side) continue;
      const present = members.filter((name) => side.includes(name.toLowerCase()));
      if (present.length === 2) {
        const reserve = members.find((name) => !side.includes(name.toLowerCase()));
        if (reserve) {
          const key = reserve.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            reserves.push(reserve);
          }
        }
      }
    }
  }
  return reserves;
}

/**
 * Formatteert een opgeslagen paar of driemanschap leesbaar voor weergave in het keuzemenu.
 */
export function formatTdAddressBookPairLabel(pair: TdAddressBookPair): string {
  const p2 = pair.player2Name?.trim();
  const p3 = pair.player3Name?.trim();
  if (p2 && p3) return `${pair.player1Name} · ${p2} · ${p3}`;
  if (p2) return `${pair.player1Name} & ${p2}`;
  if (p3) return `${pair.player1Name} & ${p3}`;
  return pair.player1Name;
}

export interface TdAddressBookData {
  version: 1;
  players: TdAddressBookPlayer[];
  pairs: TdAddressBookPair[];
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

function notifyAddressBookUpdated(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
      window.dispatchEvent(new Event(TD_ADDRESS_BOOK_UPDATED_EVENT));
    }
  } catch {
    // Negeren in omgevingen zonder DOM-eventbus
  }
}

export function createEmptyTdAddressBook(): TdAddressBookData {
  return { version: 1, players: [], pairs: [] };
}

function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeIso(raw: unknown, fallbackIso: string): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return fallbackIso;
}

function hasUppercase(value: string): boolean {
  return value !== value.toLowerCase();
}

function preferDisplayName(prevName: string, nextName: string): string {
  if (hasUppercase(prevName) && !hasUppercase(nextName)) {
    return prevName;
  }
  return nextName;
}

function mergePlayer(
  map: Map<string, TdAddressBookPlayer>,
  name: string,
  lastUsedIso: string
): void {
  const key = name.toLowerCase();
  const prev = map.get(key);
  if (!prev) {
    map.set(key, { name, lastUsedIso });
    return;
  }
  const nextIso = lastUsedIso >= prev.lastUsedIso ? lastUsedIso : prev.lastUsedIso;
  const chosenName =
    lastUsedIso >= prev.lastUsedIso
      ? preferDisplayName(prev.name, name)
      : preferDisplayName(name, prev.name);
  map.set(key, { name: chosenName, lastUsedIso: nextIso });
}

function pairDedupKey(
  player1Name: string,
  player2Name?: string,
  player3Name?: string
): string {
  const p1 = player1Name.toLowerCase();
  const p2 = (player2Name ?? '').toLowerCase();
  const p3 = (player3Name ?? '').toLowerCase();
  return `${p1}||${p2}||${p3}`;
}

function chooseMergedOptionalName(
  prevVal: string | undefined,
  nextVal: string | undefined,
  isNewer: boolean
): string | undefined {
  if (nextVal && prevVal) {
    return isNewer ? preferDisplayName(prevVal, nextVal) : preferDisplayName(nextVal, prevVal);
  }
  return nextVal ?? prevVal;
}

function mergePair(
  map: Map<string, TdAddressBookPair>,
  player1Name: string,
  player2Name: string | undefined,
  player3Name: string | undefined,
  lastUsedIso: string
): void {
  const key = pairDedupKey(player1Name, player2Name, player3Name);
  const prev = map.get(key);
  if (!prev) {
    map.set(key, {
      player1Name,
      ...(player2Name ? { player2Name } : {}),
      ...(player3Name ? { player3Name } : {}),
      lastUsedIso,
    });
    return;
  }
  const isNewer = lastUsedIso >= prev.lastUsedIso;
  const nextIso = isNewer ? lastUsedIso : prev.lastUsedIso;
  const chosenP1 = isNewer
    ? preferDisplayName(prev.player1Name, player1Name)
    : preferDisplayName(player1Name, prev.player1Name);
  const chosenP2 = chooseMergedOptionalName(prev.player2Name, player2Name, isNewer);
  const chosenP3 = chooseMergedOptionalName(prev.player3Name, player3Name, isNewer);
  map.set(key, {
    player1Name: chosenP1,
    ...(chosenP2 ? { player2Name: chosenP2 } : {}),
    ...(chosenP3 ? { player3Name: chosenP3 } : {}),
    lastUsedIso: nextIso,
  });
}

function finalizeBook(
  playerMap: Map<string, TdAddressBookPlayer>,
  pairMap: Map<string, TdAddressBookPair>
): TdAddressBookData {
  const players = Array.from(playerMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
  const pairs = Array.from(pairMap.values()).sort((a, b) => {
    if (b.lastUsedIso !== a.lastUsedIso) {
      return b.lastUsedIso.localeCompare(a.lastUsedIso);
    }
    return a.player1Name.localeCompare(b.player1Name, undefined, { sensitivity: 'base' });
  });
  return { version: 1, players, pairs };
}

function parseValidatedBookObject(parsed: unknown, fallbackIso: string): TdAddressBookData {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_ADDRESS_BOOK_JSON');
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.players) && !Array.isArray(obj.pairs)) {
    throw new Error('INVALID_ADDRESS_BOOK_JSON');
  }
  const playerMap = new Map<string, TdAddressBookPlayer>();
  const pairMap = new Map<string, TdAddressBookPair>();

  if (Array.isArray(obj.players)) {
    for (const item of obj.players) {
      if (typeof item === 'string') {
        const name = normalizeName(item);
        if (name) mergePlayer(playerMap, name, fallbackIso);
        continue;
      }
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const name = normalizeName(rec.name);
      if (!name) continue;
      mergePlayer(playerMap, name, normalizeIso(rec.lastUsedIso, fallbackIso));
    }
  }

  if (Array.isArray(obj.pairs)) {
    for (const item of obj.pairs) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const p1 = normalizeName(rec.player1Name);
      if (!p1) continue;
      const p2 = normalizeName(rec.player2Name) ?? undefined;
      const p3 = normalizeName(rec.player3Name) ?? undefined;
      const iso = normalizeIso(rec.lastUsedIso, fallbackIso);
      mergePair(pairMap, p1, p2, p3, iso);
      mergePlayer(playerMap, p1, iso);
      if (p2) mergePlayer(playerMap, p2, iso);
      if (p3) mergePlayer(playerMap, p3, iso);
    }
  }

  return finalizeBook(playerMap, pairMap);
}

export function loadTdAddressBook(): TdAddressBookData {
  const storage = getSafeStorage();
  if (!storage) return createEmptyTdAddressBook();
  try {
    const raw = storage.getItem(TD_ADDRESS_BOOK_STORAGE_KEY);
    if (!raw) return createEmptyTdAddressBook();
    const parsed: unknown = JSON.parse(raw);
    return parseValidatedBookObject(parsed, new Date().toISOString());
  } catch {
    return createEmptyTdAddressBook();
  }
}

export function saveTdAddressBook(data: TdAddressBookData): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TD_ADDRESS_BOOK_STORAGE_KEY, JSON.stringify(data));
    notifyAddressBookUpdated();
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
}

export function recordTdAddressBookPair(
  data: TdAddressBookData,
  input: { player1Name: string; player2Name?: string; player3Name?: string },
  nowIso?: string
): TdAddressBookData {
  const p1 = normalizeName(input.player1Name);
  if (!p1) return data;
  const p2 = normalizeName(input.player2Name) ?? undefined;
  const p3 = normalizeName(input.player3Name) ?? undefined;
  const iso = nowIso ? normalizeIso(nowIso, new Date().toISOString()) : new Date().toISOString();

  const playerMap = new Map<string, TdAddressBookPlayer>();
  const pairMap = new Map<string, TdAddressBookPair>();
  for (const pl of data.players) {
    mergePlayer(playerMap, pl.name, pl.lastUsedIso);
  }
  for (const pr of data.pairs) {
    mergePair(pairMap, pr.player1Name, pr.player2Name, pr.player3Name, pr.lastUsedIso);
  }
  mergePlayer(playerMap, p1, iso);
  if (p2) mergePlayer(playerMap, p2, iso);
  if (p3) mergePlayer(playerMap, p3, iso);
  mergePair(pairMap, p1, p2, p3, iso);
  return finalizeBook(playerMap, pairMap);
}

export function recordPairsInTdAddressBook(
  pairs: ReadonlyArray<{ player1Name: string; player2Name?: string; player3Name?: string }>,
  nowIso?: string
): TdAddressBookData {
  if (pairs.length === 0) return loadTdAddressBook();
  const current = loadTdAddressBook();
  const beforeJson = JSON.stringify(current);
  let next = current;
  for (const pair of pairs) {
    next = recordTdAddressBookPair(next, pair, nowIso);
  }
  if (JSON.stringify(next) !== beforeJson) {
    saveTdAddressBook(next);
  }
  return next;
}

export function clearTdAddressBook(): TdAddressBookData {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(TD_ADDRESS_BOOK_STORAGE_KEY);
      notifyAddressBookUpdated();
    } catch {
      // Negeren in sandbox
    }
  }
  return createEmptyTdAddressBook();
}

export function exportTdAddressBookJson(data: TdAddressBookData): string {
  return JSON.stringify(data, null, 2);
}

export function importTdAddressBookJson(
  rawJson: string,
  existing?: TdAddressBookData
): TdAddressBookData {
  const parsed: unknown = JSON.parse(rawJson);
  const incoming = parseValidatedBookObject(parsed, new Date().toISOString());
  if (!existing) {
    saveTdAddressBook(incoming);
    return incoming;
  }
  const playerMap = new Map<string, TdAddressBookPlayer>();
  const pairMap = new Map<string, TdAddressBookPair>();
  for (const pl of existing.players) mergePlayer(playerMap, pl.name, pl.lastUsedIso);
  for (const pr of existing.pairs) {
    mergePair(pairMap, pr.player1Name, pr.player2Name, pr.player3Name, pr.lastUsedIso);
  }
  for (const pl of incoming.players) mergePlayer(playerMap, pl.name, pl.lastUsedIso);
  for (const pr of incoming.pairs) {
    mergePair(pairMap, pr.player1Name, pr.player2Name, pr.player3Name, pr.lastUsedIso);
  }
  const merged = finalizeBook(playerMap, pairMap);
  saveTdAddressBook(merged);
  return merged;
}

export function filterTdAddressBookPairs(
  pairs: readonly TdAddressBookPair[],
  query: string
): TdAddressBookPair[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...pairs];
  return pairs.filter((pair) => {
    const parts = [pair.player1Name, pair.player2Name, pair.player3Name].filter(Boolean);
    return parts.join(' ').toLowerCase().includes(needle);
  });
}
