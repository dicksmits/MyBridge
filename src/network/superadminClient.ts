import { getWorkerBaseUrl } from '../config/network';
import type { TdAddressBookData } from '../storage/tdAddressBook';

export const SUPERADMIN_SESSION_STORAGE_KEY = 'mybridge_superadmin_session_key';

export interface SuperadminTdRecord {
  tdId: string;
  email: string;
  name: string;
  createdAt?: string;
}

export interface CreateSuperadminTdInput {
  tdId: string;
  email: string;
  name: string;
  password: string;
}

export interface SuperadminClientOptions {
  workerUrl?: string;
  adminKey: string;
  fetchImpl?: typeof fetch;
}

export class SuperadminApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'SuperadminApiError';
    this.code = code;
    this.status = status;
  }
}

export interface SuperadminTournamentRecord {
  id: string;
  title: string;
  date?: string;
  status?: string;
  tdId?: string;
  tdName?: string;
  tdEmail?: string;
}

export type ResetSuperadminTdPasswordResult =
  | { ok: true; password?: string }
  | { ok: false; code: 'ENDPOINT_NOT_AVAILABLE' | 'API_ERROR'; status: number; message: string };

/**
 * Controleert strikt of de URL query `?superadmin=1` bevat.
 */
export function isSuperadminQueryActive(search: string): boolean {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  if (!raw) return false;
  try {
    return new URLSearchParams(raw).get('superadmin') === '1';
  } catch {
    return false;
  }
}

/**
 * Verwijdert `superadmin` uit een query-string en behoudt overige parameters.
 */
export function removeSuperadminFromSearch(search: string): string {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  if (!raw) return '';
  try {
    const params = new URLSearchParams(raw);
    params.delete('superadmin');
    const next = params.toString();
    return next ? `?${next}` : '';
  } catch {
    return '';
  }
}

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Leest de tijdelijke superadmin-sleutel uitsluitend uit sessionStorage (nooit localStorage).
 */
export function loadSuperadminSessionKey(): string {
  const storage = getSafeSessionStorage();
  if (!storage) return '';
  try {
    return storage.getItem(SUPERADMIN_SESSION_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

/**
 * Bewaart de tijdelijke superadmin-sleutel uitsluitend in sessionStorage voor het huidige tabblad.
 */
export function saveSuperadminSessionKey(key: string): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      storage.setItem(SUPERADMIN_SESSION_STORAGE_KEY, trimmed);
    } else {
      storage.removeItem(SUPERADMIN_SESSION_STORAGE_KEY);
    }
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
}

/**
 * Wist de tijdelijke superadmin-sleutel direct uit sessionStorage.
 */
export function clearSuperadminSessionKey(): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(SUPERADMIN_SESSION_STORAGE_KEY);
  } catch {
    // Negeren in sandboxed webviews
  }
}

const PASSWORD_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PASSWORD_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const PASSWORD_DIGITS = '23456789';
const PASSWORD_SYMBOLS = '!@#$%^&*-_';
const PASSWORD_ALL = `${PASSWORD_UPPER}${PASSWORD_LOWER}${PASSWORD_DIGITS}${PASSWORD_SYMBOLS}`;

function secureRandomIndex(max: number): number {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;
    let value = 0xffffffff;
    while (value >= limit) {
      globalThis.crypto.getRandomValues(buf);
      value = buf[0] ?? 0;
    }
    return value % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Genereert een sterk tijdelijk wachtwoord zonder verwarrende tekens (0, O, 1, l, I).
 */
export function generateSecurePassword(length = 16): string {
  const targetLen = Math.max(12, Math.min(64, Math.floor(length)));
  const chars: string[] = [
    PASSWORD_UPPER[secureRandomIndex(PASSWORD_UPPER.length)] ?? 'A',
    PASSWORD_LOWER[secureRandomIndex(PASSWORD_LOWER.length)] ?? 'a',
    PASSWORD_DIGITS[secureRandomIndex(PASSWORD_DIGITS.length)] ?? '2',
    PASSWORD_SYMBOLS[secureRandomIndex(PASSWORD_SYMBOLS.length)] ?? '!',
  ];
  while (chars.length < targetLen) {
    chars.push(PASSWORD_ALL[secureRandomIndex(PASSWORD_ALL.length)] ?? 'x');
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function resolveBase(workerUrl?: string): string {
  return (workerUrl?.trim() || getWorkerBaseUrl()).replace(/\/+$/, '');
}

function resolveFetch(fetchImpl?: typeof fetch): typeof fetch {
  return fetchImpl ?? fetch;
}

function buildAdminHeaders(adminKey: string, hasJsonBody = false): Record<string, string> {
  const cleanKey = adminKey.trim();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Admin-Key': cleanKey,
  };
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

async function readJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { message: text };
  }
}

function extractApiError(body: unknown, status: number): SuperadminApiError {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const obj = body as Record<string, unknown>;
    const code =
      typeof obj.error === 'string' && obj.error.trim()
        ? obj.error.trim()
        : typeof obj.code === 'string' && obj.code.trim()
          ? obj.code.trim()
          : `HTTP_${status}`;
    const message =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : typeof obj.error === 'string' && obj.error.trim()
          ? obj.error.trim()
          : `HTTP ${status}`;
    return new SuperadminApiError(code, message, status);
  }
  return new SuperadminApiError(`HTTP_${status}`, `HTTP ${status}`, status);
}

function normalizeTdRecord(raw: unknown): SuperadminTdRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const tdId =
    typeof obj.tdId === 'string' && obj.tdId.trim()
      ? obj.tdId.trim()
      : typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : '';
  const email = typeof obj.email === 'string' ? obj.email.trim() : '';
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.displayName === 'string' && obj.displayName.trim()
        ? obj.displayName.trim()
        : tdId;
  if (!tdId && !email) return null;
  const createdAt = typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim() : undefined;
  return {
    tdId: tdId || email,
    email,
    name: name || email,
    ...(createdAt ? { createdAt } : {}),
  };
}

/**
 * Haalt alle TD-accounts op (GET /superadmin/tds met X-Admin-Key).
 */
export async function fetchSuperadminTds(
  opts: SuperadminClientOptions
): Promise<SuperadminTdRecord[]> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(`${base}/superadmin/tds`, {
    method: 'GET',
    headers: buildAdminHeaders(cleanKey, false),
  });
  const body = await readJsonSafe(res);
  if (!res.ok) {
    throw extractApiError(body, res.status);
  }
  const arr = Array.isArray(body)
    ? body
    : body && typeof body === 'object'
      ? Array.isArray((body as Record<string, unknown>).tds)
        ? ((body as Record<string, unknown>).tds as unknown[])
        : Array.isArray((body as Record<string, unknown>).items)
          ? ((body as Record<string, unknown>).items as unknown[])
          : Array.isArray((body as Record<string, unknown>).data)
            ? ((body as Record<string, unknown>).data as unknown[])
            : []
      : [];
  const out: SuperadminTdRecord[] = [];
  for (const item of arr) {
    const normalized = normalizeTdRecord(item);
    if (normalized) out.push(normalized);
  }
  return out;
}

/**
 * Maakt een nieuw TD-account aan (POST /superadmin/tds met X-Admin-Key).
 */
export async function createSuperadminTd(
  input: CreateSuperadminTdInput,
  opts: SuperadminClientOptions
): Promise<SuperadminTdRecord> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const payload = {
    tdId: input.tdId.trim(),
    email: input.email.trim(),
    name: input.name.trim(),
    password: input.password,
  };
  if (!payload.tdId || !payload.email || !payload.name || !payload.password) {
    throw new SuperadminApiError('MISSING_FIELDS', 'tdId, email, name and password are required', 400);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(`${base}/superadmin/tds`, {
    method: 'POST',
    headers: buildAdminHeaders(cleanKey, true),
    body: JSON.stringify(payload),
  });
  const body = await readJsonSafe(res);
  if (!res.ok) {
    throw extractApiError(body, res.status);
  }
  const candidate =
    body && typeof body === 'object' && !Array.isArray(body)
      ? ((body as Record<string, unknown>).td ?? body)
      : null;
  return (
    normalizeTdRecord(candidate) ?? {
      tdId: payload.tdId,
      email: payload.email,
      name: payload.name,
    }
  );
}

/**
 * Verwijdert een TD-account (DELETE /superadmin/tds/:tdId met X-Admin-Key).
 */
export async function deleteSuperadminTd(
  tdId: string,
  opts: SuperadminClientOptions
): Promise<void> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const cleanId = tdId.trim();
  if (!cleanId) {
    throw new SuperadminApiError('MISSING_TD_ID', 'tdId is required', 400);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(`${base}/superadmin/tds/${encodeURIComponent(cleanId)}`, {
    method: 'DELETE',
    headers: buildAdminHeaders(cleanKey, false),
  });
  if (!res.ok) {
    const body = await readJsonSafe(res);
    throw extractApiError(body, res.status);
  }
}

/**
 * Probeert een TD-wachtwoord te resetten via het reset-endpoint zodra dat op de backend beschikbaar is.
 */
export async function resetSuperadminTdPassword(
  tdId: string,
  password: string,
  opts: SuperadminClientOptions
): Promise<ResetSuperadminTdPasswordResult> {
  const cleanKey = opts.adminKey.trim();
  const cleanId = tdId.trim();
  if (!cleanKey || !cleanId || !password) {
    return {
      ok: false,
      code: 'API_ERROR',
      status: 400,
      message: 'Missing admin key, tdId, or password',
    };
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(
    `${base}/superadmin/tds/${encodeURIComponent(cleanId)}/reset-password`,
    {
      method: 'POST',
      headers: buildAdminHeaders(cleanKey, true),
      body: JSON.stringify({ password }),
    }
  );
  if (res.ok) {
    const body = await readJsonSafe(res);
    let serverPassword: string | undefined;
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const obj = body as Record<string, unknown>;
      const candidate = obj.temporaryPassword ?? obj.newPassword ?? obj.password;
      if (typeof candidate === 'string' && candidate.trim()) {
        serverPassword = candidate;
      }
    }
    return serverPassword ? { ok: true, password: serverPassword } : { ok: true };
  }
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    return {
      ok: false,
      code: 'ENDPOINT_NOT_AVAILABLE',
      status: res.status,
      message: `Reset endpoint not available (HTTP ${res.status})`,
    };
  }
  const body = await readJsonSafe(res);
  const err = extractApiError(body, res.status);
  return { ok: false, code: 'API_ERROR', status: res.status, message: err.message };
}

function normalizeTournamentRecord(raw: unknown): SuperadminTournamentRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : typeof obj.tournamentId === 'string' && obj.tournamentId.trim()
        ? obj.tournamentId.trim()
        : '';
  if (!id) return null;

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim()
        : id;

  const dateCandidate = [obj.date, obj.startDate, obj.scheduledAt, obj.createdAt].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  const status =
    typeof obj.status === 'string' && obj.status.trim() ? obj.status.trim() : undefined;

  const ownerObj =
    obj.owner && typeof obj.owner === 'object' && !Array.isArray(obj.owner)
      ? (obj.owner as Record<string, unknown>)
      : obj.td && typeof obj.td === 'object' && !Array.isArray(obj.td)
        ? (obj.td as Record<string, unknown>)
        : null;

  const tdIdCandidate = [obj.tdId, obj.ownerTdId, obj.ownerId, ownerObj?.tdId, ownerObj?.id].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  const tdNameCandidate = [obj.tdName, obj.ownerName, ownerObj?.name, ownerObj?.displayName].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );
  const tdEmailCandidate = [obj.tdEmail, obj.ownerEmail, ownerObj?.email].find(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  return {
    id,
    title,
    ...(dateCandidate ? { date: dateCandidate.trim() } : {}),
    ...(status ? { status } : {}),
    ...(tdIdCandidate ? { tdId: tdIdCandidate.trim() } : {}),
    ...(tdNameCandidate ? { tdName: tdNameCandidate.trim() } : {}),
    ...(tdEmailCandidate ? { tdEmail: tdEmailCandidate.trim() } : {}),
  };
}

/**
 * Haalt alle toernooien op voor superadmin-beheer (GET /superadmin/tournaments met X-Admin-Key).
 */
export async function fetchSuperadminTournaments(
  opts: SuperadminClientOptions
): Promise<SuperadminTournamentRecord[]> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(`${base}/superadmin/tournaments`, {
    method: 'GET',
    headers: buildAdminHeaders(cleanKey, false),
  });
  const body = await readJsonSafe(res);
  if (!res.ok) {
    throw extractApiError(body, res.status);
  }
  const arr = Array.isArray(body)
    ? body
    : body && typeof body === 'object'
      ? Array.isArray((body as Record<string, unknown>).tournaments)
        ? ((body as Record<string, unknown>).tournaments as unknown[])
        : Array.isArray((body as Record<string, unknown>).items)
          ? ((body as Record<string, unknown>).items as unknown[])
          : Array.isArray((body as Record<string, unknown>).data)
            ? ((body as Record<string, unknown>).data as unknown[])
            : []
      : [];
  const out: SuperadminTournamentRecord[] = [];
  for (const item of arr) {
    const normalized = normalizeTournamentRecord(item);
    if (normalized) out.push(normalized);
  }
  return out;
}

/**
 * Draagt een toernooi over naar een andere TD (POST /superadmin/tournaments/:tournamentId/transfer).
 */
export async function transferSuperadminTournament(
  tournamentId: string,
  newTdId: string,
  opts: SuperadminClientOptions
): Promise<{ ok: true; tournament?: SuperadminTournamentRecord }> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const cleanTournamentId = tournamentId.trim();
  const cleanNewTdId = newTdId.trim();
  if (!cleanTournamentId || !cleanNewTdId) {
    throw new SuperadminApiError('MISSING_FIELDS', 'tournamentId and newTdId are required', 400);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(
    `${base}/superadmin/tournaments/${encodeURIComponent(cleanTournamentId)}/transfer`,
    {
      method: 'POST',
      headers: buildAdminHeaders(cleanKey, true),
      body: JSON.stringify({ newTdId: cleanNewTdId }),
    }
  );
  const body = await readJsonSafe(res);
  if (!res.ok) {
    throw extractApiError(body, res.status);
  }
  const candidate =
    body && typeof body === 'object' && !Array.isArray(body)
      ? ((body as Record<string, unknown>).tournament ?? body)
      : null;
  const tournament = normalizeTournamentRecord(candidate);
  return tournament ? { ok: true, tournament } : { ok: true };
}

/**
 * Verwijdert een toernooi definitief (DELETE /superadmin/tournaments/:tournamentId met X-Admin-Key).
 */
export async function deleteSuperadminTournament(
  tournamentId: string,
  opts: SuperadminClientOptions
): Promise<void> {
  const cleanKey = opts.adminKey.trim();
  if (!cleanKey) {
    throw new SuperadminApiError('MISSING_ADMIN_KEY', 'X-Admin-Key is required', 401);
  }
  const cleanId = tournamentId.trim();
  if (!cleanId) {
    throw new SuperadminApiError('MISSING_TOURNAMENT_ID', 'tournamentId is required', 400);
  }
  const base = resolveBase(opts.workerUrl);
  const fetcher = resolveFetch(opts.fetchImpl);
  const res = await fetcher(`${base}/superadmin/tournaments/${encodeURIComponent(cleanId)}`, {
    method: 'DELETE',
    headers: buildAdminHeaders(cleanKey, false),
  });
  if (!res.ok) {
    const body = await readJsonSafe(res);
    throw extractApiError(body, res.status);
  }
}

function sanitizeHeaderLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function isSimpleValidEmail(value: string): boolean {
  const clean = sanitizeHeaderLine(value);
  return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(clean);
}

/**
 * Bouwt een veilige `mailto:`-URL (beschermt tegen header-injectie met CR/LF).
 * Geeft `null` terug als er geen geldig ontvanger-adres is.
 */
export function buildSafeMailtoUrl(params: {
  to: readonly string[];
  subject: string;
  body: string;
}): string | null {
  const recipients: string[] = [];
  const seen = new Set<string>();
  for (const raw of params.to) {
    const clean = sanitizeHeaderLine(raw);
    if (!isSimpleValidEmail(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push(clean);
  }
  if (recipients.length === 0) return null;
  const encodedTo = recipients.map((addr) => encodeURIComponent(addr)).join(',');
  const encodedSubject = encodeURIComponent(sanitizeHeaderLine(params.subject));
  const encodedBody = encodeURIComponent(params.body);
  return `mailto:${encodedTo}?subject=${encodedSubject}&body=${encodedBody}`;
}

/**
 * Zoekt unieke geldige e-mailadressen voor een paar in het lokale TD-adresboek
 * op basis van optionele speler-ID's en/of `player1Name` / `player2Name`.
 * Ondersteunt ook driemanschap-partnernotaties zoals `"Bram / Cor"`.
 */
export function resolvePairEmailsFromAddressBook(
  addressBook: TdAddressBookData,
  playerName: string,
  partnerName?: string,
  playerIds?: ReadonlyArray<string | undefined>
): string[] {
  const names: string[] = [];
  const pushName = (raw: string | undefined) => {
    if (!raw) return;
    for (const part of raw.split('/')) {
      const cleaned = part.trim().replace(/\s+/g, ' ').toLowerCase();
      if (cleaned) names.push(cleaned);
    }
  };
  pushName(playerName);
  pushName(partnerName);

  const targetIds = new Set(
    (playerIds ?? []).map((id) => id?.trim() ?? '').filter((id) => id.length > 0)
  );
  const targetNames = new Set(names);
  if (targetIds.size === 0 && targetNames.size === 0) return [];

  const emails: string[] = [];
  const seenEmails = new Set<string>();
  for (const pl of addressBook.players) {
    if (!pl.email) continue;
    const matchedById = Boolean(pl.id && targetIds.has(pl.id));
    const normName = pl.name.trim().replace(/\s+/g, ' ').toLowerCase();
    const matchedByName = targetNames.has(normName);
    if (!matchedById && !matchedByName) continue;
    const cleanEmail = sanitizeHeaderLine(pl.email);
    if (!isSimpleValidEmail(cleanEmail)) continue;
    const emailKey = cleanEmail.toLowerCase();
    if (!seenEmails.has(emailKey)) {
      seenEmails.add(emailKey);
      emails.push(cleanEmail);
    }
  }
  return emails;
}

/**
 * Bouwt een platte-tekst overzicht van alle unieke paar-links voor snelle distributie.
 */
export function buildPairLinksOverviewText(params: {
  title: string;
  pairs: ReadonlyArray<{ pairNumber: number; names: string; link: string }>;
}): string {
  const lines: string[] = [params.title.trim() || 'MyBridge'];
  for (const pair of params.pairs) {
    lines.push(`#${pair.pairNumber} — ${pair.names.trim()}: ${pair.link.trim()}`);
  }
  return lines.join('\n');
}
