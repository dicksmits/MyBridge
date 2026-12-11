/**
 * Sessie 301: Lader en validator voor gebundelde voorbeeldtoernooien & clubzittingen
 * onder `public/data/tournaments/`.
 *
 * Gebruikt uitsluitend relatieve URL's (`./data/tournaments/...`) zodat laden zowel
 * op GitHub Pages (met subpath) als in Desktop/Electron (`file://` / `dist/index.html`)
 * betrouwbaar werkt.
 */

import type { OndersteundeTaal } from '../../i18n';
import { decodeDlmBytes } from '../dlm';
import { decodeRrsBytes } from '../rrsParser';
import {
  analyseerEnParseImportBestand,
  type HistoricalTournament,
} from '../tournament/historicalTournament';

export const TOURNAMENTS_BASE_URL = './data/tournaments';
export const MANIFEST_RELATIVE_URL = './data/tournaments/manifest.json';

export type SampleTournamentType = 'tournament' | 'club_session';
export type SampleTournamentFormat = 'pbn' | 'rrs' | 'lin';

export type SampleLocaleText = string | Partial<Record<OndersteundeTaal, string>>;

export interface SampleTournamentManifestEntry {
  id: string;
  type: SampleTournamentType;
  source?: string;
  title: SampleLocaleText;
  description: SampleLocaleText;
  file: string;
}

export interface SampleTournamentManifest {
  version: number;
  sets: SampleTournamentManifestEntry[];
}

export interface ResolvedSampleTournamentEntry {
  id: string;
  type: SampleTournamentType;
  source?: string;
  title: string;
  description: string;
  file: string;
  formaat: SampleTournamentFormat;
}

export interface SampleFetchResponseLike {
  ok: boolean;
  status: number;
  statusText: string;
  text: () => Promise<string>;
  json?: () => Promise<unknown>;
  arrayBuffer?: () => Promise<ArrayBuffer>;
}

export type SampleFetchLike = (url: string) => Promise<SampleFetchResponseLike>;

export interface LoadSampleManifestResult {
  manifest: SampleTournamentManifest;
  isFallback: boolean;
  error?: string;
}

export interface LoadSampleSetResult {
  entry: SampleTournamentManifestEntry;
  formaat: SampleTournamentFormat;
  tournament: HistoricalTournament;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidLocaleText(value: unknown): value is SampleLocaleText {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (!isPlainObject(value)) return false;
  return Object.values(value).some((v) => typeof v === 'string' && v.trim().length > 0);
}

function sanitizeRelativeTournamentFile(file: string): string {
  const trimmed = file.trim();
  if (!trimmed) {
    throw new Error('Ongeldig bestandspad voor voorbeeldtoernooi: lege bestandsnaam.');
  }
  if (
    trimmed.startsWith('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    throw new Error(`Ongeldig bestandspad voor voorbeeldtoernooi: "${trimmed}".`);
  }
  const lower = trimmed.toLowerCase();
  if (!lower.endsWith('.pbn') && !lower.endsWith('.rrs') && !lower.endsWith('.lin')) {
    throw new Error(
      `Ongeldig bestandstype voor voorbeeldtoernooi ("${trimmed}"): alleen .pbn, .rrs en .lin worden ondersteund.`
    );
  }
  return trimmed.replace(/^\.\//, '');
}

function detectSampleFormat(file: string): SampleTournamentFormat {
  const lower = file.toLowerCase();
  if (lower.endsWith('.rrs')) return 'rrs';
  if (lower.endsWith('.lin')) return 'lin';
  return 'pbn';
}

export function resolveSampleLocaleText(
  field: SampleLocaleText,
  language: OndersteundeTaal
): string {
  if (typeof field === 'string') {
    return field;
  }
  const active = field[language];
  if (typeof active === 'string' && active.trim() !== '') {
    return active;
  }
  const nlFallback = field.nl;
  if (typeof nlFallback === 'string' && nlFallback.trim() !== '') {
    return nlFallback;
  }
  const enFallback = field.en;
  if (typeof enFallback === 'string' && enFallback.trim() !== '') {
    return enFallback;
  }
  for (const val of Object.values(field)) {
    if (typeof val === 'string' && val.trim() !== '') {
      return val;
    }
  }
  return '';
}

export function validateSampleTournamentsManifest(raw: unknown): SampleTournamentManifest {
  if (!isPlainObject(raw)) {
    throw new Error('Ongeldig manifestformaat: verwacht JSON-object.');
  }

  if (typeof raw.version !== 'number' || !Number.isFinite(raw.version) || raw.version < 1) {
    throw new Error('Ongeldig manifestformaat: ontbrekend of ongeldig "version" veld.');
  }

  if (!Array.isArray(raw.sets)) {
    throw new Error('Ongeldig manifestformaat: "sets" moet een array zijn.');
  }

  const validatedSets: SampleTournamentManifestEntry[] = raw.sets.map((item, idx) => {
    if (!isPlainObject(item)) {
      throw new Error(`Ongeldig manifest-item op index ${idx}.`);
    }
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id) {
      throw new Error(`Manifest-item op index ${idx} mist een geldig "id".`);
    }
    if (item.type !== 'tournament' && item.type !== 'club_session') {
      throw new Error(
        `Manifest-item "${id}" heeft ongeldig type "${String(item.type)}".`
      );
    }
    if (!isValidLocaleText(item.title)) {
      throw new Error(`Manifest-item "${id}" mist een geldige "title".`);
    }
    const description: SampleLocaleText = isValidLocaleText(item.description)
      ? item.description
      : typeof item.description === 'string'
        ? item.description
        : '';
    if (typeof item.file !== 'string') {
      throw new Error(`Manifest-item "${id}" mist een geldig "file" pad.`);
    }
    const safeFile = sanitizeRelativeTournamentFile(item.file);
    const source =
      typeof item.source === 'string' && item.source.trim().length > 0
        ? item.source.trim()
        : undefined;

    return {
      id,
      type: item.type,
      ...(source ? { source } : {}),
      title: item.title,
      description,
      file: safeFile,
    };
  });

  return {
    version: raw.version,
    sets: validatedSets,
  };
}

export function resolveSampleTournamentEntries(
  manifest: SampleTournamentManifest,
  language: OndersteundeTaal
): ResolvedSampleTournamentEntry[] {
  return manifest.sets.map((entry) => ({
    id: entry.id,
    type: entry.type,
    ...(entry.source ? { source: entry.source } : {}),
    title: resolveSampleLocaleText(entry.title, language),
    description: resolveSampleLocaleText(entry.description, language),
    file: entry.file,
    formaat: detectSampleFormat(entry.file),
  }));
}

function defaultFetch(): SampleFetchLike {
  if (typeof fetch !== 'function') {
    throw new Error('Fetch API is niet beschikbaar in deze omgeving.');
  }
  return (url: string) => fetch(url);
}

export async function loadSampleTournamentsManifest(options?: {
  fetchFn?: SampleFetchLike;
  baseUrl?: string;
  manifestUrl?: string;
}): Promise<LoadSampleManifestResult> {
  const baseUrl = (options?.baseUrl ?? TOURNAMENTS_BASE_URL).replace(/\/+$/, '');
  const manifestUrl =
    options?.manifestUrl ??
    (options?.baseUrl ? `${baseUrl}/manifest.json` : MANIFEST_RELATIVE_URL);

  try {
    const fetchFn = options?.fetchFn ?? defaultFetch();
    const response = await fetchFn(manifestUrl);
    if (!response.ok) {
      return {
        manifest: { version: 1, sets: [] },
        isFallback: true,
        error: `Manifest kon niet worden geladen (${response.status} ${response.statusText})`,
      };
    }

    let rawJson: unknown;
    if (typeof response.json === 'function') {
      rawJson = await response.json();
    } else {
      rawJson = JSON.parse(await response.text());
    }

    const manifest = validateSampleTournamentsManifest(rawJson);
    return {
      manifest,
      isFallback: false,
    };
  } catch (err) {
    return {
      manifest: { version: 1, sets: [] },
      isFallback: true,
      error: err instanceof Error ? err.message : 'Onbekende fout bij laden van manifest.json',
    };
  }
}

export async function loadSampleTournamentSet(
  entry: SampleTournamentManifestEntry,
  options?: {
    language?: OndersteundeTaal;
    fetchFn?: SampleFetchLike;
    baseUrl?: string;
  }
): Promise<LoadSampleSetResult> {
  const safeFile = sanitizeRelativeTournamentFile(entry.file);
  const formaat = detectSampleFormat(safeFile);
  const baseUrl = (options?.baseUrl ?? TOURNAMENTS_BASE_URL).replace(/\/+$/, '');
  const url = `${baseUrl}/${safeFile}`;
  const fetchFn = options?.fetchFn ?? defaultFetch();

  const response = await fetchFn(url);
  if (!response.ok) {
    throw new Error(
      `Voorbeeldset "${safeFile}" niet gevonden (${response.status} ${response.statusText}).`
    );
  }

  let tekst: string;
  if (typeof response.arrayBuffer === 'function') {
    const buffer = await response.arrayBuffer();
    tekst = formaat === 'rrs' ? decodeRrsBytes(buffer) : decodeDlmBytes(buffer);
  } else {
    tekst = await response.text();
  }

  const parsed = analyseerEnParseImportBestand(tekst, {
    formaat,
    bestandsnaam: safeFile,
  });

  const localizedTitle = resolveSampleLocaleText(
    entry.title,
    options?.language ?? 'nl'
  ).trim();

  const tournament: HistoricalTournament = {
    ...parsed.tournament,
    title: localizedTitle || parsed.tournament.title,
    source: entry.source ?? parsed.tournament.source,
  };

  return {
    entry,
    formaat,
    tournament,
  };
}
