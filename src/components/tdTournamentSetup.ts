/**
 * Pure hulpfuncties voor het TD-beheerdersscherm (Sessie 426):
 * - Botsingsvrije paarlijsten & /pairs payload-validatie
 * - Backward-compatible `isDoorgeeftafel`-normalisatie voor /movement
 * - Payload- en padopbouw voor /rounds/:n/generate
 * - Uitlezen van pairCount-feedback en movement-statussamenvatting
 */

import type { OndersteundeTaal } from '../i18n';
import {
  maakPaarLabel,
  maakPaarSleutel,
  type LoopschemaData,
  type LoopschemaRonde,
  type LoopschemaTafel,
  type LoopschemaType,
} from '../utils/importers/loopschemaImporter';

export type TdMovementPreset = 'howell' | 'mitchell' | 'multiplex-nbb-93';

export interface TdRegisteredPair {
  pairKey: string;
  label?: string;
  direction?: string;
  status?: string;
  player1?: string;
  player2?: string;
  /** @deprecated Gebruik `player1` (blijft ondersteund voor backward-compat). */
  northName?: string;
  /** @deprecated Gebruik `player2` (blijft ondersteund voor backward-compat). */
  southName?: string;
}

export interface TdApiPairPayload {
  pairKey: string;
  label?: string;
  direction?: string;
  status?: string;
  player1?: string;
  player2?: string;
}

export interface TdNormalizedMovementTable {
  tafelNummer: number;
  nsPaar: number | null;
  ewPaar: number | null;
  nsPairKey: string | null;
  ewPairKey: string | null;
  spelSetNummer: number | null;
  serieLetter?: string;
  spellenLabel?: string;
  borden: number[];
  isDoorgeeftafel: boolean;
}

export interface TdNormalizedMovementRound {
  rondeNummer: number;
  tafels: TdNormalizedMovementTable[];
  stilzitPaar?: number;
}

export interface TdNormalizedMovementPayload {
  id: string;
  naam: string;
  lijn?: string;
  type: LoopschemaType;
  aantalParen: number;
  aantalTafels: number;
  aantalRonden: number;
  aantalSpelgroepen: number;
  spellenPerRonde: number;
  ronden: TdNormalizedMovementRound[];
  metadata?: LoopschemaData['metadata'];
}

export interface TdGenerateRoundPayload {
  tablePrefix: string;
  initTables: boolean;
}

export interface TdMovementStatusSummary {
  pairCount?: number;
  hasMovement?: boolean;
  movementName?: string;
  movementRoundCount?: number;
}

/**
 * Genereert een standaard, botsingsvrije parenlijst op basis van het gekozen schematype.
 * - Mitchell: `NZ-1..NZ-N` en `OW-1..OW-N`
 * - Howell / Multiplex / aangepast: `P-1..P-2N`
 */
export function genereerStandaardParenLijst(
  type: LoopschemaType,
  aantalTafels: number,
  taal: OndersteundeTaal = 'nl'
): TdRegisteredPair[] {
  if (!Number.isInteger(aantalTafels) || aantalTafels < 1) {
    throw new RangeError(
      `Ongeldig aantal tafels: ${aantalTafels}. Verwacht een geheel getal >= 1.`
    );
  }

  const paren: TdRegisteredPair[] = [];
  if (type === 'mitchell') {
    for (let i = 1; i <= aantalTafels; i++) {
      paren.push({
        pairKey: maakPaarSleutel('mitchell', i, 'NZ'),
        label: maakPaarLabel('mitchell', i, 'NZ', taal),
        direction: 'NS',
      });
    }
    for (let i = 1; i <= aantalTafels; i++) {
      paren.push({
        pairKey: maakPaarSleutel('mitchell', i, 'OW'),
        label: maakPaarLabel('mitchell', i, 'OW', taal),
        direction: 'EW',
      });
    }
    return paren;
  }

  const totaalParen = aantalTafels * 2;
  for (let i = 1; i <= totaalParen; i++) {
    paren.push({
      pairKey: maakPaarSleutel(type, i, 'NZ'),
      label: maakPaarLabel(type, i, 'NZ', taal),
    });
  }
  return paren;
}

/**
 * Valideert en normaliseert een lijst paren voor `POST /tournaments/<id>/pairs`.
 * Verstuurt expliciet `player1` / `player2` (met fallback uit legacy `northName`/`southName`)
 * en behoudt `pairKey`, `label`, `direction` en `status`.
 */
export function buildPairsPayload(pairs: readonly TdRegisteredPair[]): {
  pairs: TdApiPairPayload[];
} {
  if (pairs.length === 0) {
    throw new Error('Voeg minimaal één paar toe voordat je opslaat.');
  }

  const seenKeys = new Set<string>();
  const cleaned: TdApiPairPayload[] = [];

  for (let i = 0; i < pairs.length; i++) {
    const raw = pairs[i];
    const pairKey = raw.pairKey.trim();
    if (!pairKey) {
      throw new Error(`Paar #${i + 1} heeft een lege pairKey.`);
    }
    const normalizedKey = pairKey.toUpperCase();
    if (seenKeys.has(normalizedKey)) {
      throw new Error(`Dubbele pairKey gevonden: ${pairKey}`);
    }
    seenKeys.add(normalizedKey);

    const label = raw.label?.trim();
    const direction = raw.direction?.trim();
    const status = raw.status?.trim();
    const player1 = raw.player1?.trim() || raw.northName?.trim() || '';
    const player2 = raw.player2?.trim() || raw.southName?.trim() || '';

    cleaned.push({
      pairKey,
      ...(label ? { label } : {}),
      ...(direction ? { direction } : {}),
      ...(status ? { status } : {}),
      ...(player1 ? { player1 } : {}),
      ...(player2 ? { player2 } : {}),
    });
  }

  return { pairs: cleaned };
}

/**
 * Leest geregistreerde paren uit `GET /tournaments/<id>/status` en houdt
 * `player1`/`player2` én legacy `northName`/`southName` synchroon.
 */
export function parsePairsFromStatus(data: unknown): TdRegisteredPair[] {
  if (!data || typeof data !== 'object') return [];
  const rawPairs = (data as { pairs?: unknown }).pairs;
  if (!Array.isArray(rawPairs)) return [];

  const result: TdRegisteredPair[] = [];
  for (const item of rawPairs) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const pairKey = typeof obj.pairKey === 'string' ? obj.pairKey.trim() : '';
    if (!pairKey) continue;
    const label = typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : undefined;
    const direction =
      typeof obj.direction === 'string' && obj.direction.trim() ? obj.direction.trim() : undefined;
    const status =
      typeof obj.status === 'string' && obj.status.trim() ? obj.status.trim() : undefined;
    const p1 =
      typeof obj.player1 === 'string' && obj.player1.trim()
        ? obj.player1.trim()
        : typeof obj.northName === 'string' && obj.northName.trim()
          ? obj.northName.trim()
          : undefined;
    const p2 =
      typeof obj.player2 === 'string' && obj.player2.trim()
        ? obj.player2.trim()
        : typeof obj.southName === 'string' && obj.southName.trim()
          ? obj.southName.trim()
          : undefined;

    result.push({
      pairKey,
      ...(label ? { label } : {}),
      ...(direction ? { direction } : {}),
      ...(status ? { status } : {}),
      ...(p1 ? { player1: p1, northName: p1 } : {}),
      ...(p2 ? { player2: p2, southName: p2 } : {}),
    });
  }
  return result;
}

type LegacyTafelInput = LoopschemaTafel & {
  isDoorgeefTafel?: boolean;
  nsPairKey?: string | null;
  ewPairKey?: string | null;
};

function bepaalPaarSleutelVoorTafel(
  type: LoopschemaType,
  bestaandeSleutel: string | null | undefined,
  paarNummer: number | null,
  richting: 'NZ' | 'OW'
): string | null {
  if (typeof bestaandeSleutel === 'string' && bestaandeSleutel.trim().length > 0) {
    return bestaandeSleutel.trim();
  }
  if (typeof paarNummer === 'number' && Number.isInteger(paarNummer) && paarNummer >= 1) {
    return maakPaarSleutel(type, paarNummer, richting);
  }
  return null;
}

/**
 * Normaliseert een `LoopschemaData` voor `POST /tournaments/<id>/movement`:
 * - Schrijft uitsluitend het canonieke veld `isDoorgeeftafel` (verwijdert legacy `isDoorgeefTafel`).
 * - Vult `nsPairKey` en `ewPairKey` in via `maakPaarSleutel` (met behoud van bestaande keys).
 * - Weigert ongeldige of dubbele `rondeNummer`-waarden en een ronde 1 zonder paarsleutels.
 */
export function normaliseerMovementVoorApi(schema: LoopschemaData): TdNormalizedMovementPayload {
  if (!Array.isArray(schema.ronden) || schema.ronden.length === 0) {
    throw new Error('Het loopschema bevat geen rondes.');
  }

  const seenRounds = new Set<number>();
  const ronden: TdNormalizedMovementRound[] = schema.ronden.map((ronde: LoopschemaRonde) => {
    const rawRound: unknown = ronde.rondeNummer;
    const rondeNummer =
      typeof rawRound === 'string' && rawRound.trim() !== '' ? Number(rawRound) : rawRound;
    if (typeof rondeNummer !== 'number' || !Number.isInteger(rondeNummer) || rondeNummer < 1) {
      throw new Error(
        `Ongeldig rondenummer in loopschema: ${String(rawRound)}. Verwacht een geheel getal >= 1.`
      );
    }
    if (seenRounds.has(rondeNummer)) {
      throw new Error(`Dubbel rondenummer in loopschema: ${rondeNummer}`);
    }
    seenRounds.add(rondeNummer);

    const tafels: TdNormalizedMovementTable[] = ronde.tafels.map((tafel) => {
      const legacy = tafel as LegacyTafelInput;
      const isDoorgeeftafel = Boolean(legacy.isDoorgeeftafel ?? legacy.isDoorgeefTafel);
      const nsPairKey = bepaalPaarSleutelVoorTafel(
        schema.type,
        legacy.nsPairKey,
        tafel.nsPaar,
        'NZ'
      );
      const ewPairKey = bepaalPaarSleutelVoorTafel(
        schema.type,
        legacy.ewPairKey,
        tafel.ewPaar,
        'OW'
      );
      return {
        tafelNummer: tafel.tafelNummer,
        nsPaar: tafel.nsPaar,
        ewPaar: tafel.ewPaar,
        nsPairKey,
        ewPairKey,
        spelSetNummer: tafel.spelSetNummer,
        ...(tafel.serieLetter !== undefined ? { serieLetter: tafel.serieLetter } : {}),
        ...(tafel.spellenLabel !== undefined ? { spellenLabel: tafel.spellenLabel } : {}),
        borden: [...tafel.borden],
        isDoorgeeftafel,
      };
    });

    return {
      rondeNummer,
      tafels,
      ...(ronde.stilzitPaar !== undefined ? { stilzitPaar: ronde.stilzitPaar } : {}),
    };
  });

  const ronde1 = ronden.find((r) => r.rondeNummer === 1) ?? ronden[0];
  const heeftGekoppeldeParen = Boolean(
    ronde1?.tafels.some(
      (tafel) =>
        (typeof tafel.nsPairKey === 'string' && tafel.nsPairKey.trim().length > 0) ||
        (typeof tafel.ewPairKey === 'string' && tafel.ewPairKey.trim().length > 0)
    )
  );
  if (!heeftGekoppeldeParen) {
    throw new Error(
      'Ronde 1 bevat geen tafel met een niet-lege nsPairKey of ewPairKey. Controleer het loopschema.'
    );
  }

  return {
    id: schema.id,
    naam: schema.naam,
    ...(schema.lijn !== undefined ? { lijn: schema.lijn } : {}),
    type: schema.type,
    aantalParen: schema.aantalParen,
    aantalTafels: schema.aantalTafels,
    aantalRonden: schema.aantalRonden,
    aantalSpelgroepen: schema.aantalSpelgroepen,
    spellenPerRonde: schema.spellenPerRonde,
    ronden,
    ...(schema.metadata !== undefined ? { metadata: schema.metadata } : {}),
  };
}

/**
 * Bouwt de volledige request-body voor `POST /tournaments/<id>/movement`
 * in het door de Worker verwachte formaat `{ movement: { ... } }`.
 */
export function buildMovementRequestBody(schema: LoopschemaData): {
  movement: TdNormalizedMovementPayload;
} {
  return {
    movement: normaliseerMovementVoorApi(schema),
  };
}

/**
 * Controleert of het lokale loopschema in de gevraagde ronde (standaard ronde 1)
 * ten minste één tafel bevat met een geldige `nsPairKey`/`ewPairKey` of positieve `nsPaar`/`ewPaar`.
 */
export function movementHeeftRondePaarKoppelingen(
  schema: LoopschemaData,
  roundNumber = 1
): boolean {
  if (!Array.isArray(schema.ronden) || schema.ronden.length === 0) {
    return false;
  }
  const ronde =
    schema.ronden.find((r) => Number(r.rondeNummer) === roundNumber) ?? schema.ronden[0];
  if (!ronde || !Array.isArray(ronde.tafels) || ronde.tafels.length === 0) {
    return false;
  }
  return ronde.tafels.some((tafel) => {
    const legacy = tafel as LegacyTafelInput;
    const nsPairKey = bepaalPaarSleutelVoorTafel(
      schema.type,
      legacy.nsPairKey,
      tafel.nsPaar,
      'NZ'
    );
    const ewPairKey = bepaalPaarSleutelVoorTafel(
      schema.type,
      legacy.ewPairKey,
      tafel.ewPaar,
      'OW'
    );
    return Boolean(nsPairKey || ewPairKey);
  });
}

/**
 * Controleert strikt op het server-`movement`-object uit `GET /tournaments/<id>/status`
 * of de gevraagde ronde minstens één tafel met een niet-lege `nsPairKey` of `ewPairKey` heeft.
 * Geeft `undefined` terug als er geen movement-rondes in de status staan.
 */
export function movementHeeftServerPaarSleutels(
  movement: unknown,
  roundNumber = 1
): boolean | undefined {
  if (!movement || typeof movement !== 'object') {
    return undefined;
  }
  const rawRonden = (movement as { ronden?: unknown }).ronden;
  if (!Array.isArray(rawRonden) || rawRonden.length === 0) {
    return undefined;
  }
  const ronde =
    rawRonden.find(
      (r) =>
        r &&
        typeof r === 'object' &&
        Number((r as { rondeNummer?: unknown }).rondeNummer) === roundNumber
    ) ?? rawRonden[0];
  if (!ronde || typeof ronde !== 'object') {
    return false;
  }
  const tafels = (ronde as { tafels?: unknown }).tafels;
  if (!Array.isArray(tafels) || tafels.length === 0) {
    return false;
  }
  return tafels.some((t) => {
    if (!t || typeof t !== 'object') return false;
    const obj = t as { nsPairKey?: unknown; ewPairKey?: unknown };
    const nsOk = typeof obj.nsPairKey === 'string' && obj.nsPairKey.trim().length > 0;
    const ewOk = typeof obj.ewPairKey === 'string' && obj.ewPairKey.trim().length > 0;
    return nsOk || ewOk;
  });
}

/**
 * Bouwt de request-body voor `POST /tournaments/<id>/rounds/<n>/generate`.
 */
export function buildGenerateRoundPayload(
  tablePrefix = 'T',
  initTables = true
): TdGenerateRoundPayload {
  const cleanedPrefix = tablePrefix.trim() || 'T';
  return {
    tablePrefix: cleanedPrefix,
    initTables: Boolean(initTables),
  };
}

/**
 * Bouwt het endpoint-pad voor `POST /tournaments/<id>/rounds/<n>/generate`.
 */
export function buildGenerateRoundPath(tournamentId: string, round: number): string {
  const cleanedId = tournamentId.trim();
  if (!cleanedId) {
    throw new Error('Toernooi-ID ontbreekt voor rondegeneratie.');
  }
  if (!Number.isInteger(round) || round < 1) {
    throw new RangeError(
      `Ongeldig rondenummer voor rondegeneratie: ${String(round)}. Verwacht een geheel getal >= 1.`
    );
  }
  return `/tournaments/${encodeURIComponent(cleanedId)}/rounds/${round}/generate`;
}

/**
 * Haalt het opgeslagen aantal paren (`pairCount`) uit de `POST /tournaments/<id>/pairs` respons.
 */
export function parsePairsSaveFeedback(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  if (typeof obj.pairCount === 'number' && Number.isFinite(obj.pairCount)) {
    return obj.pairCount;
  }
  if (Array.isArray(obj.pairs)) {
    return obj.pairs.length;
  }
  return null;
}

/**
 * Leest `pairCount` en `movement`-samenvatting uit `GET /tournaments/<id>/status`.
 */
export function extractMovementStatusSummary(data: unknown): TdMovementStatusSummary {
  if (!data || typeof data !== 'object') return {};
  const obj = data as Record<string, unknown>;

  const pairCount =
    typeof obj.pairCount === 'number' && Number.isFinite(obj.pairCount)
      ? obj.pairCount
      : Array.isArray(obj.pairs)
        ? obj.pairs.length
        : undefined;

  const rawMovement = obj.movement;
  if (rawMovement && typeof rawMovement === 'object') {
    const mov = rawMovement as Record<string, unknown>;
    const movementName =
      typeof mov.naam === 'string' && mov.naam.trim()
        ? mov.naam.trim()
        : typeof mov.name === 'string' && mov.name.trim()
          ? mov.name.trim()
          : undefined;
    const movementRoundCount =
      typeof mov.aantalRonden === 'number' && Number.isFinite(mov.aantalRonden)
        ? mov.aantalRonden
        : Array.isArray(mov.ronden)
          ? mov.ronden.length
          : undefined;
    return {
      ...(pairCount !== undefined ? { pairCount } : {}),
      hasMovement: true,
      ...(movementName ? { movementName } : {}),
      ...(movementRoundCount !== undefined ? { movementRoundCount } : {}),
    };
  }

  return {
    ...(pairCount !== undefined ? { pairCount } : {}),
    hasMovement: false,
  };
}

export interface TdLoopschemaReadinessInput {
  tournamentId: string;
  hasMovement: boolean;
  pairs: readonly TdRegisteredPair[];
  expectedPairCount: number;
}

/**
 * Bepaalt of het loopbriefje en het tafelschema vrijgegeven mogen worden op het TD-scherm:
 * - Er is een toernooi gedefinieerd (`tournamentId` niet leeg).
 * - Er is een loopschema gekozen/geladen (`hasMovement === true`).
 * - Alle verwachte paren zijn aanwezig (minimaal 1, en ≥ `expectedPairCount`).
 * - Elk paar heeft beide spelernamen (`northName` én `southName`) ingevuld.
 */
export function isLoopschemaWeergaveKlaar({
  tournamentId,
  hasMovement,
  pairs,
  expectedPairCount,
}: TdLoopschemaReadinessInput): boolean {
  if (!tournamentId.trim()) return false;
  if (!hasMovement) return false;
  if (expectedPairCount < 1 || pairs.length < expectedPairCount) return false;
  return pairs.every((pair) => {
    const p1 = (pair.player1?.trim() || pair.northName?.trim() || '').length > 0;
    const p2 = (pair.player2?.trim() || pair.southName?.trim() || '').length > 0;
    return Boolean(pair.pairKey.trim()) && p1 && p2;
  });
}
