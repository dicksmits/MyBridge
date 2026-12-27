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
  player1Token?: string;
  player2Token?: string;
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
    const player1Token =
      typeof obj.player1Token === 'string' && obj.player1Token.trim()
        ? obj.player1Token.trim()
        : undefined;
    const player2Token =
      typeof obj.player2Token === 'string' && obj.player2Token.trim()
        ? obj.player2Token.trim()
        : undefined;

    result.push({
      pairKey,
      ...(label ? { label } : {}),
      ...(direction ? { direction } : {}),
      ...(status ? { status } : {}),
      ...(p1 ? { player1: p1, northName: p1 } : {}),
      ...(p2 ? { player2: p2, southName: p2 } : {}),
      ...(player1Token ? { player1Token } : {}),
      ...(player2Token ? { player2Token } : {}),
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

type FlexibleMovementTable = {
  tafelNummer?: number;
  nsPaar?: number | null;
  ewPaar?: number | null;
  nsPairKey?: string | null;
  ewPairKey?: string | null;
};

type FlexibleMovementRound = {
  rondeNummer?: number | string;
  tafels?: FlexibleMovementTable[];
  stilzitPaar?: number;
  stilzitPairKey?: string | null;
};

export interface FlexibleMovementInput {
  type?: LoopschemaType;
  aantalParen?: number;
  aantalTafels?: number;
  ronden?: FlexibleMovementRound[];
}

function resolveMovementType(raw?: LoopschemaType): LoopschemaType {
  if (raw === 'mitchell' || raw === 'howell' || raw === 'multiplex' || raw === 'aangepast') {
    return raw;
  }
  return 'howell';
}

function voegSleutelToe(target: Set<string>, raw: unknown): void {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    target.add(raw.trim());
  }
}

/**
 * Verzamelt alle unieke `pairKey`-waarden voor een specifieke ronde uit een loopschema
 * (`tafels[].nsPairKey`, `tafels[].ewPairKey` en `stilzitPairKey` / afgeleide `stilzitPaar`).
 */
export function verzameltRondePaarSleutels(
  movement: FlexibleMovementInput | null | undefined,
  roundNumber: number
): string[] {
  if (!movement || !Array.isArray(movement.ronden) || movement.ronden.length === 0) {
    return [];
  }
  const type = resolveMovementType(movement.type);
  const ronde =
    movement.ronden.find((r) => Number(r.rondeNummer) === roundNumber) ?? movement.ronden[0];
  if (!ronde) return [];

  const keys = new Set<string>();
  if (Array.isArray(ronde.tafels)) {
    for (const tafel of ronde.tafels) {
      const ns = bepaalPaarSleutelVoorTafel(
        type,
        tafel.nsPairKey,
        typeof tafel.nsPaar === 'number' ? tafel.nsPaar : null,
        'NZ'
      );
      const ew = bepaalPaarSleutelVoorTafel(
        type,
        tafel.ewPairKey,
        typeof tafel.ewPaar === 'number' ? tafel.ewPaar : null,
        'OW'
      );
      voegSleutelToe(keys, ns);
      voegSleutelToe(keys, ew);
    }
  }

  if (typeof ronde.stilzitPairKey === 'string' && ronde.stilzitPairKey.trim().length > 0) {
    keys.add(ronde.stilzitPairKey.trim());
  } else if (
    typeof ronde.stilzitPaar === 'number' &&
    Number.isInteger(ronde.stilzitPaar) &&
    ronde.stilzitPaar >= 1
  ) {
    keys.add(maakPaarSleutel(type, ronde.stilzitPaar, 'NZ'));
  }

  return Array.from(keys);
}

/**
 * Herkent lege of veelvoorkomende placeholder-spelersnamen zodat de TD gewaarschuwd kan worden.
 */
export function heeftPlaceholderSpelersNaam(name?: string): boolean {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return true;
  if (/^(speler|player|joueur)\s*\d*$/i.test(trimmed)) return true;
  if (/^(nz|ns|ow|ew|eo|p|paar|pair|paire)[-\s]*\d+(\s*[a-z])?$/i.test(trimmed)) return true;
  if (/^(tbd|n\.?n\.?|unknown|onbekend|inconnu|-|—|\?)$/i.test(trimmed)) return true;
  return false;
}

/**
 * Controleert of een paar nog één of meer lege/placeholder-spelersnamen bevat.
 */
export function pairHeeftPlaceholderNamen(pair: TdRegisteredPair): boolean {
  const p1 = pair.player1?.trim() || pair.northName?.trim() || '';
  const p2 = pair.player2?.trim() || pair.southName?.trim() || '';
  return heeftPlaceholderSpelersNaam(p1) || heeftPlaceholderSpelersNaam(p2);
}

function bouwStandaardPaarVoorSleutel(
  type: LoopschemaType,
  pairKey: string,
  taal: OndersteundeTaal
): TdRegisteredPair {
  const upper = pairKey.trim().toUpperCase();
  const numMatch = upper.match(/(\d+)$/);
  const num = numMatch ? Number(numMatch[1]) : 1;
  if (upper.startsWith('NZ-') || upper.startsWith('NS-')) {
    return {
      pairKey: pairKey.trim(),
      label: maakPaarLabel('mitchell', num, 'NZ', taal),
      direction: 'NS',
      status: 'active',
    };
  }
  if (upper.startsWith('OW-') || upper.startsWith('EW-') || upper.startsWith('EO-')) {
    return {
      pairKey: pairKey.trim(),
      label: maakPaarLabel('mitchell', num, 'OW', taal),
      direction: 'EW',
      status: 'active',
    };
  }
  return {
    pairKey: pairKey.trim(),
    label: maakPaarLabel(type, num, 'NZ', taal),
    status: 'active',
  };
}

function verzamelAlleSchemaPaarSleutels(
  movement: FlexibleMovementInput | null | undefined,
  taal: OndersteundeTaal
): TdRegisteredPair[] {
  if (!movement) return [];
  const type = resolveMovementType(movement.type);
  const byUpper = new Map<string, TdRegisteredPair>();
  const addKey = (rawKey: string, direction?: 'NS' | 'EW') => {
    const cleaned = rawKey.trim();
    if (!cleaned) return;
    const upper = cleaned.toUpperCase();
    if (!byUpper.has(upper)) {
      const built = bouwStandaardPaarVoorSleutel(type, cleaned, taal);
      byUpper.set(upper, direction ? { ...built, direction } : built);
    }
  };

  if (typeof movement.aantalTafels === 'number' && movement.aantalTafels >= 1) {
    const defaults = genereerStandaardParenLijst(type, Math.floor(movement.aantalTafels), taal);
    for (const pair of defaults) {
      addKey(
        pair.pairKey,
        pair.direction === 'NS' || pair.direction === 'EW' ? pair.direction : undefined
      );
    }
  }

  if (type !== 'mitchell' && typeof movement.aantalParen === 'number' && movement.aantalParen >= 1) {
    const count = Math.floor(movement.aantalParen);
    for (let i = 1; i <= count; i++) {
      addKey(maakPaarSleutel(type, i, 'NZ'));
    }
  }

  if (Array.isArray(movement.ronden)) {
    for (const ronde of movement.ronden) {
      const rNum = Number(ronde.rondeNummer) || 1;
      for (const k of verzameltRondePaarSleutels(movement, rNum)) {
        addKey(k);
      }
    }
  }

  return Array.from(byUpper.values());
}

export interface TdPairsPreflightInput {
  movement: FlexibleMovementInput | null | undefined;
  roundNumber: number;
  serverPairs: readonly TdRegisteredPair[];
  serverPairCount?: number;
  localPairs: readonly TdRegisteredPair[];
  taal?: OndersteundeTaal;
}

export interface TdPairsPreflightResult {
  requiredKeys: string[];
  missingKeysOnServer: string[];
  mismatchedKeys: string[];
  needsSync: boolean;
  pairsToSync: TdRegisteredPair[];
  placeholderPairs: string[];
  mismatchWarning: boolean;
}

/**
 * Voert de pre-flight check uit vóór `POST /rounds/:n/generate`:
 * - Vergelijkt de `pairKey`s uit de gekozen ronde met de server- en lokale paren.
 * - Leidt ontbrekende Howell (`P-1..P-N`) of Mitchell (`NZ-1..NZ-N`, `OW-1..OW-N`) paren
 *   automatisch af met behoud van handmatig ingevulde spelersnamen.
 * - Markeert placeholder-namen en schema-mismatches (zonder valse melding bij stilzitparen).
 */
export function planParenSyncVoorRonde({
  movement,
  roundNumber,
  serverPairs,
  serverPairCount,
  localPairs,
  taal = 'nl',
}: TdPairsPreflightInput): TdPairsPreflightResult {
  const requiredKeys = verzameltRondePaarSleutels(movement, roundNumber);
  const schemaPairs = verzamelAlleSchemaPaarSleutels(movement, taal);
  const schemaKeySet = new Set(schemaPairs.map((p) => p.pairKey.trim().toUpperCase()));

  const serverMap = new Map<string, TdRegisteredPair>();
  for (const p of serverPairs) {
    const key = p.pairKey.trim().toUpperCase();
    if (key) serverMap.set(key, p);
  }
  const localMap = new Map<string, TdRegisteredPair>();
  for (const p of localPairs) {
    const key = p.pairKey.trim().toUpperCase();
    if (key) localMap.set(key, p);
  }

  // Detecteer paren in lokale lijst of op de server die niet in het schema voorkomen.
  const mismatchedSet = new Set<string>();
  if (schemaKeySet.size > 0) {
    for (const p of localPairs) {
      const cleaned = p.pairKey.trim();
      if (cleaned && !schemaKeySet.has(cleaned.toUpperCase())) {
        mismatchedSet.add(cleaned);
      }
    }
    for (const p of serverPairs) {
      const cleaned = p.pairKey.trim();
      if (cleaned && !schemaKeySet.has(cleaned.toUpperCase())) {
        mismatchedSet.add(cleaned);
      }
    }
  }
  const mismatchedKeys = Array.from(mismatchedSet);
  const mismatchWarning = mismatchedKeys.length > 0;

  // Bouw de genormaliseerde sync-lijst op basis van alle schemaparen (behoudt ingevulde namen).
  const pairsToSync: TdRegisteredPair[] = schemaPairs.map((schemaPair) => {
    const upper = schemaPair.pairKey.trim().toUpperCase();
    const localEntry = localMap.get(upper);
    const serverEntry = serverMap.get(upper);
    const p1 =
      localEntry?.player1?.trim() ||
      localEntry?.northName?.trim() ||
      serverEntry?.player1?.trim() ||
      serverEntry?.northName?.trim() ||
      '';
    const p2 =
      localEntry?.player2?.trim() ||
      localEntry?.southName?.trim() ||
      serverEntry?.player2?.trim() ||
      serverEntry?.southName?.trim() ||
      '';
    const label = localEntry?.label?.trim() || serverEntry?.label?.trim() || schemaPair.label;
    const direction =
      localEntry?.direction?.trim() || serverEntry?.direction?.trim() || schemaPair.direction;
    const status =
      localEntry?.status?.trim() || serverEntry?.status?.trim() || schemaPair.status || 'active';

    return {
      pairKey: schemaPair.pairKey,
      ...(label ? { label } : {}),
      ...(direction ? { direction } : {}),
      status,
      ...(p1 ? { player1: p1, northName: p1 } : {}),
      ...(p2 ? { player2: p2, southName: p2 } : {}),
    };
  });

  const missingKeysOnServer = requiredKeys.filter((k) => !serverMap.has(k.toUpperCase()));
  const effectiveServerCount =
    typeof serverPairCount === 'number' && Number.isFinite(serverPairCount)
      ? serverPairCount
      : serverPairs.length;

  const needsSync =
    !mismatchWarning &&
    pairsToSync.length > 0 &&
    (effectiveServerCount === 0 || missingKeysOnServer.length > 0);

  const pairsToCheckForNames =
    pairsToSync.length > 0
      ? pairsToSync
      : localPairs.length > 0
        ? localPairs
        : serverPairs;
  const placeholderPairs = pairsToCheckForNames
    .filter((pair) => pairHeeftPlaceholderNamen(pair))
    .map((pair) => pair.pairKey);

  return {
    requiredKeys,
    missingKeysOnServer,
    mismatchedKeys,
    needsSync,
    pairsToSync,
    placeholderPairs,
    mismatchWarning,
  };
}

/**
 * Berekent het totaal aantal spellen dat nodig is voor een loopschema op basis
 * van de unieke bordnummers in actieve (niet-doorgeef) tafels, of fallback via
 * `aantalSpelgroepen * spellenPerRonde`.
 */
export function berekenAantalSpellenVoorLoopschema(
  schema: LoopschemaData | null | undefined
): number | null {
  if (!schema || typeof schema !== 'object') return null;

  const uniqueBoards = new Set<number>();
  if (Array.isArray(schema.ronden)) {
    for (const ronde of schema.ronden) {
      if (!Array.isArray(ronde.tafels)) continue;
      for (const tafel of ronde.tafels) {
        const legacy = tafel as LegacyTafelInput;
        if (Boolean(legacy.isDoorgeeftafel ?? legacy.isDoorgeefTafel)) continue;
        if (!Array.isArray(tafel.borden)) continue;
        for (const boardNo of tafel.borden) {
          if (typeof boardNo === 'number' && Number.isInteger(boardNo) && boardNo >= 1) {
            uniqueBoards.add(boardNo);
          }
        }
      }
    }
  }

  if (uniqueBoards.size > 0) {
    return uniqueBoards.size;
  }

  if (
    typeof schema.aantalSpelgroepen === 'number' &&
    Number.isInteger(schema.aantalSpelgroepen) &&
    schema.aantalSpelgroepen > 0 &&
    typeof schema.spellenPerRonde === 'number' &&
    Number.isInteger(schema.spellenPerRonde) &&
    schema.spellenPerRonde > 0
  ) {
    return schema.aantalSpelgroepen * schema.spellenPerRonde;
  }

  return null;
}

export interface OnlineSpelgroepSortResult {
  schema: LoopschemaData;
  toegepast: boolean;
  conflictReason?: string;
}

/**
 * Sorteert een loopschema voor online toernooien zodat alle paren die dezelfde
 * spelgroep spelen (bijv. A [1–4]) in ronde 1 spelen, spelgroep B in ronde 2, enz.
 *
 * Controleert strikt op conflicten: als hetzelfde paar tweemaal in dezelfde
 * spelgroep voorkomt (bijv. klassiek even Mitchell of Howell met minder tafels
 * dan spelsets), wordt het originele schema ongewijzigd teruggegeven zodat nooit
 * een onmogelijke ronde wordt aangemaakt.
 */
export function sorteerLoopschemaPerSpelgroepVoorOnline(
  schema: LoopschemaData
): OnlineSpelgroepSortResult {
  if (!Array.isArray(schema.ronden) || schema.ronden.length === 0) {
    return { schema, toegepast: false, conflictReason: 'Geen rondes in loopschema.' };
  }

  interface VerzameldeMatch {
    tafel: LoopschemaTafel;
    origRonde: number;
    origTafel: number;
    groepSort: number;
    groepKey: string;
  }

  const groepen = new Map<string, { sortOrder: number; matches: VerzameldeMatch[] }>();
  let heeftActieveTafels = false;

  for (const ronde of schema.ronden) {
    for (const tafel of ronde.tafels) {
      const legacy = tafel as LegacyTafelInput;
      const isDoorgeef = Boolean(legacy.isDoorgeeftafel ?? legacy.isDoorgeefTafel);
      if (isDoorgeef) continue;
      const hasPairs =
        tafel.nsPaar !== null ||
        tafel.ewPaar !== null ||
        Boolean(legacy.nsPairKey?.trim()) ||
        Boolean(legacy.ewPairKey?.trim());
      if (!hasPairs) continue;

      heeftActieveTafels = true;
      const setNr =
        typeof tafel.spelSetNummer === 'number' &&
        Number.isInteger(tafel.spelSetNummer) &&
        tafel.spelSetNummer >= 1
          ? tafel.spelSetNummer
          : null;
      const sortedBorden = [...tafel.borden].sort((a, b) => a - b);
      const groepSort = setNr ?? (sortedBorden.length > 0 ? sortedBorden[0] : Number.MAX_SAFE_INTEGER);
      const groepKey =
        setNr !== null
          ? `set:${setNr}`
          : sortedBorden.length > 0
            ? `boards:${sortedBorden.join(',')}`
            : `label:${tafel.serieLetter ?? tafel.spellenLabel ?? 'unknown'}`;

      let bucket = groepen.get(groepKey);
      if (!bucket) {
        bucket = { sortOrder: groepSort, matches: [] };
        groepen.set(groepKey, bucket);
      }
      bucket.matches.push({
        tafel,
        origRonde: ronde.rondeNummer,
        origTafel: tafel.tafelNummer,
        groepSort,
        groepKey,
      });
    }
  }

  if (!heeftActieveTafels || groepen.size === 0) {
    return { schema, toegepast: false, conflictReason: 'Geen actieve tafels in loopschema.' };
  }

  const gesorteerdeGroepen = Array.from(groepen.entries()).sort(
    (a, b) => a[1].sortOrder - b[1].sortOrder || a[0].localeCompare(b[0])
  );

  const nieuweRonden: LoopschemaRonde[] = [];
  for (let i = 0; i < gesorteerdeGroepen.length; i++) {
    const [groepKey, bucket] = gesorteerdeGroepen[i];
    if (bucket.matches.length > schema.aantalTafels) {
      return {
        schema,
        toegepast: false,
        conflictReason: `Spelgroep ${groepKey} heeft ${bucket.matches.length} wedstrijden maar maximaal ${schema.aantalTafels} tafels.`,
      };
    }

    const gezienePairKeys = new Set<string>();
    for (const match of bucket.matches) {
      const legacy = match.tafel as LegacyTafelInput;
      const nsKey = bepaalPaarSleutelVoorTafel(
        schema.type,
        legacy.nsPairKey,
        match.tafel.nsPaar,
        'NZ'
      );
      const ewKey = bepaalPaarSleutelVoorTafel(
        schema.type,
        legacy.ewPairKey,
        match.tafel.ewPaar,
        'OW'
      );
      if (nsKey) {
        const norm = nsKey.toUpperCase();
        if (gezienePairKeys.has(norm)) {
          return {
            schema,
            toegepast: false,
            conflictReason: `Paar ${nsKey} speelt meerdere keren in spelgroep ${groepKey}.`,
          };
        }
        gezienePairKeys.add(norm);
      }
      if (ewKey) {
        const norm = ewKey.toUpperCase();
        if (gezienePairKeys.has(norm)) {
          return {
            schema,
            toegepast: false,
            conflictReason: `Paar ${ewKey} speelt meerdere keren in spelgroep ${groepKey}.`,
          };
        }
        gezienePairKeys.add(norm);
      }
    }

    const gesorteerdeMatches = [...bucket.matches].sort(
      (a, b) => a.origRonde - b.origRonde || a.origTafel - b.origTafel
    );
    const tafels: LoopschemaTafel[] = gesorteerdeMatches.map((match, idx) => {
      const legacy = match.tafel as LegacyTafelInput;
      return {
        ...match.tafel,
        tafelNummer: idx + 1,
        borden: [...match.tafel.borden],
        isDoorgeeftafel: false,
        ...(legacy.nsPairKey !== undefined ? { nsPairKey: legacy.nsPairKey } : {}),
        ...(legacy.ewPairKey !== undefined ? { ewPairKey: legacy.ewPairKey } : {}),
      } as LoopschemaTafel;
    });

    nieuweRonden.push({
      rondeNummer: i + 1,
      tafels,
    });
  }

  return {
    schema: {
      ...schema,
      aantalRonden: nieuweRonden.length,
      aantalSpelgroepen: gesorteerdeGroepen.length,
      ronden: nieuweRonden,
    },
    toegepast: true,
  };
}

