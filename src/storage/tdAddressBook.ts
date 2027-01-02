/**
 * Puur lokaal TD-adresboek in localStorage (Sessie 456, uitgebreid naar
 * genormaliseerde players / pairs / groups in Sessie 469).
 * Privacy: deze lijst wordt NOOIT naar de server of Cloudflare gestuurd.
 */

export const TD_ADDRESS_BOOK_STORAGE_KEY = 'mybridge_td_address_book';
export const TD_ADDRESS_BOOK_UPDATED_EVENT = 'mybridge:td-addressbook-updated';

export interface TdAddressBookPlayer {
  id?: string;
  name: string;
  email?: string;
  phone?: string;
  nbbNumber?: string;
  archived?: boolean;
  lastUsedIso: string;
}

export interface TdAddressBookPair {
  id?: string;
  player1Id?: string;
  player2Id?: string;
  player1Name: string;
  player2Name?: string;
  player3Name?: string;
  label?: string;
  archived?: boolean;
  lastUsedIso: string;
}

export interface TdAddressBookGroup {
  id: string;
  name: string;
  pairIds: string[];
  archived?: boolean;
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
  version: 1 | 2;
  players: TdAddressBookPlayer[];
  pairs: TdAddressBookPair[];
  groups: TdAddressBookGroup[];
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
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof Event === 'function'
    ) {
      window.dispatchEvent(new Event(TD_ADDRESS_BOOK_UPDATED_EVENT));
    }
  } catch {
    // Negeren in omgevingen zonder DOM-eventbus
  }
}

export function createEmptyTdAddressBook(): TdAddressBookData {
  return { version: 2, players: [], pairs: [], groups: [] };
}

function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalText(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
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

function makeSlugId(prefix: string, seed: string): string {
  const base = seed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  let hash = 5381;
  const norm = seed.toLowerCase();
  for (let i = 0; i < norm.length; i += 1) {
    hash = ((hash << 5) + hash) ^ norm.charCodeAt(i);
  }
  const shortHash = (hash >>> 0).toString(36).slice(0, 6);
  return `${prefix}-${base || 'item'}-${shortHash}`;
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
  input: {
    id?: string;
    name: string;
    email?: string;
    phone?: string;
    nbbNumber?: string;
    archived?: boolean;
    lastUsedIso: string;
  }
): TdAddressBookPlayer {
  const key = input.name.toLowerCase();
  const prev = map.get(key);
  if (!prev) {
    const created: TdAddressBookPlayer = {
      id: input.id?.trim() || makeSlugId('pl', input.name),
      name: input.name,
      ...(input.email ? { email: input.email } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.nbbNumber ? { nbbNumber: input.nbbNumber } : {}),
      ...(input.archived !== undefined ? { archived: input.archived } : {}),
      lastUsedIso: input.lastUsedIso,
    };
    map.set(key, created);
    return created;
  }
  const isNewer = input.lastUsedIso >= prev.lastUsedIso;
  const nextIso = isNewer ? input.lastUsedIso : prev.lastUsedIso;
  const chosenName = isNewer
    ? preferDisplayName(prev.name, input.name)
    : preferDisplayName(input.name, prev.name);
  const email = input.email ?? prev.email;
  const phone = input.phone ?? prev.phone;
  const nbbNumber = input.nbbNumber ?? prev.nbbNumber;
  const archived = input.archived !== undefined ? input.archived : prev.archived;
  const merged: TdAddressBookPlayer = {
    id: prev.id ?? input.id?.trim() ?? makeSlugId('pl', chosenName),
    name: chosenName,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(nbbNumber ? { nbbNumber } : {}),
    ...(archived !== undefined ? { archived } : {}),
    lastUsedIso: nextIso,
  };
  map.set(key, merged);
  return merged;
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
  input: {
    id?: string;
    player1Id?: string;
    player2Id?: string;
    player1Name: string;
    player2Name?: string;
    player3Name?: string;
    label?: string;
    archived?: boolean;
    lastUsedIso: string;
  }
): TdAddressBookPair {
  const key = pairDedupKey(input.player1Name, input.player2Name, input.player3Name);
  const prev = map.get(key);
  if (!prev) {
    const created: TdAddressBookPair = {
      id: input.id?.trim() || makeSlugId('pr', key),
      ...(input.player1Id ? { player1Id: input.player1Id } : {}),
      ...(input.player2Id ? { player2Id: input.player2Id } : {}),
      player1Name: input.player1Name,
      ...(input.player2Name ? { player2Name: input.player2Name } : {}),
      ...(input.player3Name ? { player3Name: input.player3Name } : {}),
      ...(input.label ? { label: input.label } : {}),
      ...(input.archived !== undefined ? { archived: input.archived } : {}),
      lastUsedIso: input.lastUsedIso,
    };
    map.set(key, created);
    return created;
  }
  const isNewer = input.lastUsedIso >= prev.lastUsedIso;
  const nextIso = isNewer ? input.lastUsedIso : prev.lastUsedIso;
  const chosenP1 = isNewer
    ? preferDisplayName(prev.player1Name, input.player1Name)
    : preferDisplayName(input.player1Name, prev.player1Name);
  const chosenP2 = chooseMergedOptionalName(prev.player2Name, input.player2Name, isNewer);
  const chosenP3 = chooseMergedOptionalName(prev.player3Name, input.player3Name, isNewer);
  const player1Id = prev.player1Id ?? input.player1Id;
  const player2Id = prev.player2Id ?? input.player2Id;
  const label = input.label ?? prev.label;
  const archived = input.archived !== undefined ? input.archived : prev.archived;
  const merged: TdAddressBookPair = {
    id: prev.id ?? input.id?.trim() ?? makeSlugId('pr', key),
    ...(player1Id ? { player1Id } : {}),
    ...(player2Id ? { player2Id } : {}),
    player1Name: chosenP1,
    ...(chosenP2 ? { player2Name: chosenP2 } : {}),
    ...(chosenP3 ? { player3Name: chosenP3 } : {}),
    ...(label ? { label } : {}),
    ...(archived !== undefined ? { archived } : {}),
    lastUsedIso: nextIso,
  };
  map.set(key, merged);
  return merged;
}

function mergeGroup(
  map: Map<string, TdAddressBookGroup>,
  input: TdAddressBookGroup,
  remapPairId?: (oldId: string) => string
): void {
  const name = normalizeName(input.name);
  if (!name) return;
  const id = input.id?.trim() || makeSlugId('gr', name);
  const normalizedPairIds: string[] = [];
  const seen = new Set<string>();
  for (const rawPid of input.pairIds ?? []) {
    if (typeof rawPid !== 'string' || !rawPid.trim()) continue;
    const mapped = remapPairId ? remapPairId(rawPid.trim()) : rawPid.trim();
    if (!seen.has(mapped)) {
      seen.add(mapped);
      normalizedPairIds.push(mapped);
    }
  }
  const prev = map.get(id);
  if (!prev) {
    map.set(id, {
      id,
      name,
      pairIds: normalizedPairIds,
      ...(input.archived !== undefined ? { archived: input.archived } : {}),
    });
    return;
  }
  const combined = new Set<string>([...prev.pairIds, ...normalizedPairIds]);
  const archived = input.archived !== undefined ? input.archived : prev.archived;
  map.set(id, {
    id,
    name,
    pairIds: Array.from(combined),
    ...(archived !== undefined ? { archived } : {}),
  });
}

function finalizeBook(
  playerMap: Map<string, TdAddressBookPlayer>,
  pairMap: Map<string, TdAddressBookPair>,
  groupMap: Map<string, TdAddressBookGroup>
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
  const groups = Array.from(groupMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
  return { version: 2, players, pairs, groups };
}

function parseValidatedBookObject(parsed: unknown, fallbackIso: string): TdAddressBookData {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_ADDRESS_BOOK_JSON');
  }
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.players) && !Array.isArray(obj.pairs) && !Array.isArray(obj.groups)) {
    throw new Error('INVALID_ADDRESS_BOOK_JSON');
  }
  const playerMap = new Map<string, TdAddressBookPlayer>();
  const playerById = new Map<string, TdAddressBookPlayer>();
  const pairMap = new Map<string, TdAddressBookPair>();
  const pairIdRemap = new Map<string, string>();
  const groupMap = new Map<string, TdAddressBookGroup>();

  if (Array.isArray(obj.players)) {
    for (const item of obj.players) {
      if (typeof item === 'string') {
        const name = normalizeName(item);
        if (name) {
          const pl = mergePlayer(playerMap, { name, lastUsedIso: fallbackIso });
          if (pl.id) playerById.set(pl.id, pl);
        }
        continue;
      }
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const name = normalizeName(rec.name);
      if (!name) continue;
      const rawId = normalizeOptionalText(rec.id);
      const pl = mergePlayer(playerMap, {
        ...(rawId ? { id: rawId } : {}),
        name,
        email: normalizeOptionalText(rec.email),
        phone: normalizeOptionalText(rec.phone),
        nbbNumber: normalizeOptionalText(rec.nbbNumber),
        ...(typeof rec.archived === 'boolean' ? { archived: rec.archived } : {}),
        lastUsedIso: normalizeIso(rec.lastUsedIso, fallbackIso),
      });
      if (rawId) playerById.set(rawId, pl);
      if (pl.id) playerById.set(pl.id, pl);
    }
  }

  if (Array.isArray(obj.pairs)) {
    for (const item of obj.pairs) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const rawP1Id = normalizeOptionalText(rec.player1Id);
      const rawP2Id = normalizeOptionalText(rec.player2Id);
      const p1 =
        normalizeName(rec.player1Name) ?? (rawP1Id ? playerById.get(rawP1Id)?.name ?? null : null);
      if (!p1) continue;
      const p2 =
        normalizeName(rec.player2Name) ??
        (rawP2Id ? playerById.get(rawP2Id)?.name ?? undefined : undefined);
      const p3 = normalizeName(rec.player3Name) ?? undefined;
      const iso = normalizeIso(rec.lastUsedIso, fallbackIso);

      const mergedP1 = mergePlayer(playerMap, {
        ...(rawP1Id ? { id: rawP1Id } : {}),
        name: p1,
        lastUsedIso: iso,
      });
      if (mergedP1.id) playerById.set(mergedP1.id, mergedP1);

      let mergedP2: TdAddressBookPlayer | undefined;
      if (p2) {
        mergedP2 = mergePlayer(playerMap, {
          ...(rawP2Id ? { id: rawP2Id } : {}),
          name: p2,
          lastUsedIso: iso,
        });
        if (mergedP2.id) playerById.set(mergedP2.id, mergedP2);
      }
      if (p3) {
        const mergedP3 = mergePlayer(playerMap, { name: p3, lastUsedIso: iso });
        if (mergedP3.id) playerById.set(mergedP3.id, mergedP3);
      }

      const rawPairId = normalizeOptionalText(rec.id);
      const mergedPair = mergePair(pairMap, {
        ...(rawPairId ? { id: rawPairId } : {}),
        player1Id: mergedP1.id,
        player2Id: mergedP2?.id,
        player1Name: p1,
        player2Name: p2,
        player3Name: p3,
        label: normalizeOptionalText(rec.label),
        ...(typeof rec.archived === 'boolean' ? { archived: rec.archived } : {}),
        lastUsedIso: iso,
      });
      if (rawPairId && mergedPair.id && rawPairId !== mergedPair.id) {
        pairIdRemap.set(rawPairId, mergedPair.id);
      }
    }
  }

  if (Array.isArray(obj.groups)) {
    for (const item of obj.groups) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const name = normalizeName(rec.name);
      if (!name) continue;
      const id = normalizeOptionalText(rec.id) ?? makeSlugId('gr', name);
      const pairIds = Array.isArray(rec.pairIds)
        ? rec.pairIds.filter((v): v is string => typeof v === 'string')
        : [];
      mergeGroup(
        groupMap,
        {
          id,
          name,
          pairIds,
          ...(typeof rec.archived === 'boolean' ? { archived: rec.archived } : {}),
        },
        (oldId) => pairIdRemap.get(oldId) ?? oldId
      );
    }
  }

  return finalizeBook(playerMap, pairMap, groupMap);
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

function copyBookMaps(data: TdAddressBookData): {
  playerMap: Map<string, TdAddressBookPlayer>;
  pairMap: Map<string, TdAddressBookPair>;
  groupMap: Map<string, TdAddressBookGroup>;
} {
  const playerMap = new Map<string, TdAddressBookPlayer>();
  const pairMap = new Map<string, TdAddressBookPair>();
  const groupMap = new Map<string, TdAddressBookGroup>();
  for (const pl of data.players) {
    mergePlayer(playerMap, pl);
  }
  for (const pr of data.pairs) {
    mergePair(pairMap, pr);
  }
  for (const gr of data.groups ?? []) {
    mergeGroup(groupMap, gr);
  }
  return { playerMap, pairMap, groupMap };
}

export function recordTdAddressBookPair(
  data: TdAddressBookData,
  input: { player1Name: string; player2Name?: string; player3Name?: string; label?: string },
  nowIso?: string
): TdAddressBookData {
  const p1 = normalizeName(input.player1Name);
  if (!p1) return data;
  const p2 = normalizeName(input.player2Name) ?? undefined;
  const p3 = normalizeName(input.player3Name) ?? undefined;
  const iso = nowIso ? normalizeIso(nowIso, new Date().toISOString()) : new Date().toISOString();

  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const pl1 = mergePlayer(playerMap, { name: p1, lastUsedIso: iso });
  const pl2 = p2 ? mergePlayer(playerMap, { name: p2, lastUsedIso: iso }) : undefined;
  if (p3) mergePlayer(playerMap, { name: p3, lastUsedIso: iso });
  mergePair(pairMap, {
    player1Id: pl1.id,
    player2Id: pl2?.id,
    player1Name: p1,
    player2Name: p2,
    player3Name: p3,
    label: normalizeOptionalText(input.label),
    lastUsedIso: iso,
  });
  return finalizeBook(playerMap, pairMap, groupMap);
}

/**
 * Controleert of een 2-speleropstelling `(player1Name, player2Name)` onderdeel is van een
 * bestaand (niet-gearchiveerd) driemanschap in het lokale TD-adresboek.
 */
export function isSubsetOfExistingTrio(
  data: TdAddressBookData,
  player1Name: string,
  player2Name?: string
): boolean {
  const n1 = normalizeName(player1Name)?.toLowerCase() ?? '';
  const n2 = player2Name ? (normalizeName(player2Name)?.toLowerCase() ?? '') : '';
  if (!n1 || !n2 || n1 === n2) return false;
  return data.pairs.some((pair) => {
    if (pair.archived || !pair.player3Name?.trim()) return false;
    const trioNames = new Set(
      [pair.player1Name, pair.player2Name, pair.player3Name]
        .map((n) => (n ? (normalizeName(n)?.toLowerCase() ?? '') : ''))
        .filter((n) => n.length > 0)
    );
    return trioNames.size >= 3 && trioNames.has(n1) && trioNames.has(n2);
  });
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
    const exactKey = pairDedupKey(pair.player1Name, pair.player2Name, pair.player3Name);
    const alreadyExistsAsExactPair = next.pairs.some(
      (existing) =>
        pairDedupKey(existing.player1Name, existing.player2Name, existing.player3Name) === exactKey
    );
    // Een eenmalige 2-uit-3 opstelling uit een bestaand driemanschap hoort niet als nieuw los paar
    // in het adresboek; een reeds expliciet vast 2-spelerpaar (bijv. voor een andere groep) blijft wel behouden.
    if (
      !pair.player3Name?.trim() &&
      !alreadyExistsAsExactPair &&
      isSubsetOfExistingTrio(next, pair.player1Name, pair.player2Name)
    ) {
      continue;
    }
    next = recordTdAddressBookPair(next, pair, nowIso);
  }
  if (JSON.stringify(next) !== beforeJson) {
    saveTdAddressBook(next);
  }
  return next;
}

/**
 * Voegt een speler toe aan het lokale TD-adresboek of werkt een bestaande speler bij
 * (op ID of naam, hoofdletterongevoelig). Een lege string voor `email`/`phone`/`nbbNumber`
 * wist dat optionele veld expliciet.
 */
export function upsertTdAddressBookPlayer(
  data: TdAddressBookData,
  input: {
    id?: string;
    name: string;
    email?: string;
    phone?: string;
    nbbNumber?: string;
    archived?: boolean;
  },
  nowIso?: string
): TdAddressBookData {
  const cleanName = normalizeName(input.name);
  if (!cleanName) return data;
  const iso = nowIso ? normalizeIso(nowIso, new Date().toISOString()) : new Date().toISOString();
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);

  let existingKey: string | null = null;
  let existingPlayer: TdAddressBookPlayer | undefined;
  const targetId = input.id?.trim();
  if (targetId) {
    for (const [k, pl] of playerMap.entries()) {
      if (pl.id === targetId) {
        existingKey = k;
        existingPlayer = pl;
        break;
      }
    }
  }
  if (!existingPlayer) {
    const byNameKey = cleanName.toLowerCase();
    const byName = playerMap.get(byNameKey);
    if (byName) {
      existingKey = byNameKey;
      existingPlayer = byName;
    }
  }

  const nextEmail =
    input.email !== undefined ? normalizeOptionalText(input.email) : existingPlayer?.email;
  const nextPhone =
    input.phone !== undefined ? normalizeOptionalText(input.phone) : existingPlayer?.phone;
  const nextNbb =
    input.nbbNumber !== undefined
      ? normalizeOptionalText(input.nbbNumber)
      : existingPlayer?.nbbNumber;
  const nextArchived =
    input.archived !== undefined ? input.archived : existingPlayer?.archived;
  const nextId = existingPlayer?.id ?? targetId ?? makeSlugId('pl', cleanName);

  const nextPlayer: TdAddressBookPlayer = {
    id: nextId,
    name: cleanName,
    ...(nextEmail ? { email: nextEmail } : {}),
    ...(nextPhone ? { phone: nextPhone } : {}),
    ...(nextNbb ? { nbbNumber: nextNbb } : {}),
    ...(nextArchived !== undefined ? { archived: nextArchived } : {}),
    lastUsedIso: iso,
  };

  if (existingKey && existingKey !== cleanName.toLowerCase()) {
    playerMap.delete(existingKey);
  }
  playerMap.set(cleanName.toLowerCase(), nextPlayer);

  // Sync display name in pairs when editing an existing player by ID
  if (existingPlayer && existingPlayer.name !== cleanName) {
    const nextPairMap = new Map<string, TdAddressBookPair>();
    for (const pair of pairMap.values()) {
      const updatedP1 = pair.player1Id === nextId ? cleanName : pair.player1Name;
      const updatedP2 = pair.player2Id === nextId ? cleanName : pair.player2Name;
      mergePair(nextPairMap, {
        ...pair,
        player1Name: updatedP1,
        player2Name: updatedP2,
      });
    }
    return finalizeBook(playerMap, nextPairMap, groupMap);
  }

  return finalizeBook(playerMap, pairMap, groupMap);
}

export function deleteTdAddressBookPlayer(
  data: TdAddressBookData,
  playerIdOrName: string
): TdAddressBookData {
  const target = playerIdOrName.trim();
  if (!target) return data;
  const targetLower = target.toLowerCase();
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  let removed = false;
  for (const [k, pl] of playerMap.entries()) {
    if (pl.id === target || pl.name.toLowerCase() === targetLower) {
      playerMap.delete(k);
      removed = true;
    }
  }
  if (!removed) return data;
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function updateTdAddressBookPair(
  data: TdAddressBookData,
  input: {
    id: string;
    player1Name: string;
    player2Name?: string;
    player3Name?: string;
    label?: string;
  },
  nowIso?: string
): TdAddressBookData {
  const targetId = input.id.trim();
  const p1 = normalizeName(input.player1Name);
  if (!targetId || !p1) return data;
  const p2 = input.player2Name ? normalizeOptionalText(input.player2Name) : undefined;
  const p3 = input.player3Name ? normalizeOptionalText(input.player3Name) : undefined;
  const label = input.label !== undefined ? normalizeOptionalText(input.label) : undefined;
  const iso = nowIso ? normalizeIso(nowIso, new Date().toISOString()) : new Date().toISOString();

  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  let existingKey: string | null = null;
  let existingPair: TdAddressBookPair | undefined;
  for (const [k, pr] of pairMap.entries()) {
    if (pr.id === targetId) {
      existingKey = k;
      existingPair = pr;
      break;
    }
  }
  if (!existingPair || !existingKey) return data;

  const pl1 = mergePlayer(playerMap, { name: p1, lastUsedIso: iso });
  const pl2 = p2 ? mergePlayer(playerMap, { name: p2, lastUsedIso: iso }) : undefined;
  if (p3) mergePlayer(playerMap, { name: p3, lastUsedIso: iso });

  pairMap.delete(existingKey);
  const nextPair: TdAddressBookPair = {
    id: existingPair.id,
    player1Id: pl1.id,
    ...(pl2?.id ? { player2Id: pl2.id } : {}),
    player1Name: p1,
    ...(p2 ? { player2Name: p2 } : {}),
    ...(p3 ? { player3Name: p3 } : {}),
    ...(label ? { label } : {}),
    ...(existingPair.archived !== undefined ? { archived: existingPair.archived } : {}),
    lastUsedIso: iso,
  };
  pairMap.set(pairDedupKey(p1, p2, p3), nextPair);
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function getTdAddressBookPairKey(pair: TdAddressBookPair): string {
  return pair.id?.trim() || pairDedupKey(pair.player1Name, pair.player2Name, pair.player3Name);
}

export function getPlayerPairs(
  data: TdAddressBookData,
  playerIdOrName: string
): TdAddressBookPair[] {
  const target = playerIdOrName.trim();
  if (!target) return [];
  const targetLower = target.toLowerCase();
  const matchedPlayer = data.players.find(
    (pl) => pl.id === target || pl.name.toLowerCase() === targetLower
  );
  const matchNameLower = (matchedPlayer?.name ?? target).toLowerCase();
  const matchId = matchedPlayer?.id ?? target;

  return data.pairs.filter((pr) => {
    if (pr.player1Id && pr.player1Id === matchId) return true;
    if (pr.player2Id && pr.player2Id === matchId) return true;
    const names = [pr.player1Name, pr.player2Name, pr.player3Name]
      .filter((n): n is string => Boolean(n && n.trim()))
      .map((n) => n.trim().toLowerCase());
    return names.includes(matchNameLower) || names.includes(targetLower);
  });
}

export function getPairGroups(
  data: TdAddressBookData,
  pairId: string
): TdAddressBookGroup[] {
  const targetId = pairId.trim();
  if (!targetId) return [];
  return (data.groups ?? []).filter((gr) => !gr.archived && gr.pairIds.includes(targetId));
}

export function movePairBetweenGroups(
  data: TdAddressBookData,
  pairId: string,
  fromGroupId: string,
  toGroupId: string
): TdAddressBookData {
  const cleanPair = pairId.trim();
  const cleanFrom = fromGroupId.trim();
  const cleanTo = toGroupId.trim();
  if (!cleanPair || !cleanTo || cleanFrom === cleanTo) return data;
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const targetGroup = groupMap.get(cleanTo);
  if (!targetGroup) return data;

  if (cleanFrom) {
    const sourceGroup = groupMap.get(cleanFrom);
    if (sourceGroup && sourceGroup.pairIds.includes(cleanPair)) {
      groupMap.set(cleanFrom, {
        ...sourceGroup,
        pairIds: sourceGroup.pairIds.filter((id) => id !== cleanPair),
      });
    }
  }

  if (!targetGroup.pairIds.includes(cleanPair)) {
    groupMap.set(cleanTo, {
      ...targetGroup,
      pairIds: [...targetGroup.pairIds, cleanPair],
    });
  }
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function deleteTdAddressBookPlayerCascade(
  data: TdAddressBookData,
  playerIdOrName: string
): TdAddressBookData {
  const dependentPairs = getPlayerPairs(data, playerIdOrName);
  let next = data;
  for (const pr of dependentPairs) {
    next = deleteTdAddressBookPair(next, getTdAddressBookPairKey(pr));
  }
  return deleteTdAddressBookPlayer(next, playerIdOrName);
}

export function deleteTdAddressBookPair(
  data: TdAddressBookData,
  pairIdOrKey: string
): TdAddressBookData {
  const target = pairIdOrKey.trim();
  if (!target) return data;
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const removedIds = new Set<string>();
  let removed = false;
  for (const [k, pr] of pairMap.entries()) {
    const dedup = pairDedupKey(pr.player1Name, pr.player2Name, pr.player3Name);
    if (pr.id === target || k === target || dedup === target) {
      pairMap.delete(k);
      if (pr.id) removedIds.add(pr.id);
      removedIds.add(target);
      removed = true;
    }
  }
  if (!removed) return data;
  // Verwijder het paar ook uit alle groepen zodat er geen dode referenties achterblijven
  for (const [gk, gr] of groupMap.entries()) {
    if (gr.pairIds.some((id) => removedIds.has(id))) {
      groupMap.set(gk, {
        ...gr,
        pairIds: gr.pairIds.filter((id) => !removedIds.has(id)),
      });
    }
  }
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function deleteTdAddressBookGroup(
  data: TdAddressBookData,
  groupId: string
): TdAddressBookData {
  const targetId = groupId.trim();
  if (!targetId) return data;
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  if (!groupMap.delete(targetId)) return data;
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function upsertTdAddressBookGroup(
  data: TdAddressBookData,
  input: { id?: string; name: string; pairIds?: readonly string[]; archived?: boolean }
): TdAddressBookData {
  const name = normalizeName(input.name);
  if (!name) return data;
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const existingByName = Array.from(groupMap.values()).find(
    (g) => g.name.toLowerCase() === name.toLowerCase() && (!input.id || g.id !== input.id)
  );
  const id = input.id?.trim() || existingByName?.id || makeSlugId('gr', name);
  mergeGroup(groupMap, {
    id,
    name,
    pairIds: input.pairIds ? [...input.pairIds] : existingByName?.pairIds ?? [],
    ...(input.archived !== undefined ? { archived: input.archived } : {}),
  });
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function addPairsToTdAddressBookGroup(
  data: TdAddressBookData,
  groupId: string,
  pairIds: readonly string[]
): TdAddressBookData {
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const group = groupMap.get(groupId);
  if (!group) return data;
  const nextIds = new Set<string>(group.pairIds);
  for (const pid of pairIds) {
    if (pid.trim()) nextIds.add(pid.trim());
  }
  groupMap.set(groupId, { ...group, pairIds: Array.from(nextIds) });
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function removePairFromTdAddressBookGroup(
  data: TdAddressBookData,
  groupId: string,
  pairId: string
): TdAddressBookData {
  const { playerMap, pairMap, groupMap } = copyBookMaps(data);
  const group = groupMap.get(groupId);
  if (!group) return data;
  groupMap.set(groupId, {
    ...group,
    pairIds: group.pairIds.filter((id) => id !== pairId),
  });
  return finalizeBook(playerMap, pairMap, groupMap);
}

export function resolveGroupPairs(
  data: TdAddressBookData,
  groupId: string
): TdAddressBookPair[] {
  const group = (data.groups ?? []).find((g) => g.id === groupId);
  if (!group) return [];
  const byId = new Map<string, TdAddressBookPair>();
  for (const pair of data.pairs) {
    if (pair.id) byId.set(pair.id, pair);
  }
  const out: TdAddressBookPair[] = [];
  for (const pid of group.pairIds) {
    const found = byId.get(pid);
    if (found && !found.archived) {
      out.push(found);
    }
  }
  return out;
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
  const { playerMap, pairMap, groupMap } = copyBookMaps(existing);
  const pairIdRemap = new Map<string, string>();
  for (const pl of incoming.players) mergePlayer(playerMap, pl);
  for (const pr of incoming.pairs) {
    const merged = mergePair(pairMap, pr);
    if (pr.id && merged.id && pr.id !== merged.id) {
      pairIdRemap.set(pr.id, merged.id);
    }
  }
  for (const gr of incoming.groups ?? []) {
    mergeGroup(groupMap, gr, (oldId) => pairIdRemap.get(oldId) ?? oldId);
  }
  const merged = finalizeBook(playerMap, pairMap, groupMap);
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
    const parts = [pair.player1Name, pair.player2Name, pair.player3Name, pair.label].filter(Boolean);
    return parts.join(' ').toLowerCase().includes(needle);
  });
}
