import { useSyncExternalStore } from 'react';
import {
  Kleur as CardsKleur,
  Rang,
  type Card,
  type Deal,
} from '../types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type FinalContract,
  type Speler,
} from '../types/bidding';
import type { Vulnerability } from '../types/dealer';
import type {
  CompletedGame,
  CompletedTrick,
  SpelerWindrichting,
} from '../types/gameHistory';
import type { SpelState } from '../types/pbn';
import {
  exportCompletedGameNaarPbn,
  formatHandNaarPbn,
  formatKaartNaarPbn,
  spelerNaarPbnRichting,
  voegNotitieToeAlsPbnCommentaar,
} from '../engine/pbn';
import {
  bidNaarPbnToken,
  sorteerWerkplaatsHand,
  type WerkplaatsSpel,
} from '../engine/composer/pbnWorkshop';
import { resolveSysteemVoorInspector } from '../engine/bridge/biddingRuleCatalog';
import {
  bepaalBiedContext,
  DEFAULT_BIDDING_SYSTEM_ID,
} from '../engine/biddingEngine';
import {
  createBiddingTrace,
  formatBiddingTraceText,
  type BiddingTrace,
} from '../engine/bridge/tracing';
import { isDevBiddingTraceEnabled } from './devMode';
import { KLEUR_SYMBOLEN, RANG_VOLGORDE } from '../ui/bridgeConstants';
import { t, type OndersteundeTaal } from '../i18n';
import { formatBod, formatKaart, formatWindrichting } from '../i18n/bridgeFormat';

export type HandHistoryModus = 'Vrij spel' | 'Paren' | 'Viertallen IMP';

export interface HandHistorySysteemInfo {
  id: string;
  naam: string;
}

export interface HandHistoryRecord {
  id: string;
  timestamp: number;
  modus: HandHistoryModus;
  toernooiNaam?: string;
  systeemNZ: HandHistorySysteemInfo;
  systeemOW: HandHistorySysteemInfo;
  boardNumber: number;
  gever: SpelerWindrichting;
  vulnerability: Vulnerability;
  deal: {
    north: Card[];
    east: Card[];
    south: Card[];
    west: Card[];
  };
  biedverloop: Bid[];
  contract: FinalContract | null;
  contractString: string;
  leider: SpelerWindrichting | null;
  isRondgepast: boolean;
  uitkomstKaart: Card | null;
  slagen: CompletedTrick[];
  tricksMade: number;
  score: number;
  impResultaat?: number;
  notitie?: string;
  gemarkeerdVoorDebug?: boolean;
  biddingTraces?: BiddingTrace[];
}

export const HAND_HISTORY_STORAGE_KEY = 'mybridge_hand_history_v1';
export const MAX_HAND_HISTORY_RECORDS = 100;

type Listener = () => void;
const listeners = new Set<Listener>();
let cachedSnapshotRaw: string | null | undefined = undefined;
let cachedSnapshotRecords: HandHistoryRecord[] = [];

function isGeldigeStorage(kandidaat: unknown): kandidaat is Storage {
  if (!kandidaat || typeof kandidaat !== 'object') {
    return false;
  }
  const s = kandidaat as Partial<Storage>;
  return typeof s.getItem === 'function' && typeof s.setItem === 'function';
}

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && isGeldigeStorage(window.localStorage)) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      const kandidaat = (globalThis as { localStorage?: unknown }).localStorage;
      if (isGeldigeStorage(kandidaat)) {
        return kandidaat;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function emitHandHistoryChange(): void {
  cachedSnapshotRaw = undefined;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeHandHistory(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function normalizeRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

function compacteerBodVoorOpslag(bod: Bid): Bid {
  const compact: Bid = {
    type: bod.type,
    ...(bod.niveau !== undefined ? { niveau: bod.niveau } : {}),
    ...(bod.kleur !== undefined ? { kleur: bod.kleur } : {}),
    ...(bod.isSansAtout !== undefined ? { isSansAtout: bod.isSansAtout } : {}),
    ...(bod.speler !== undefined ? { speler: bod.speler } : {}),
    ...(bod.alert !== undefined ? { alert: bod.alert } : {}),
    ...(bod.uitleg !== undefined ? { uitleg: bod.uitleg } : {}),
  };

  if (bod.analyse?.herkomst) {
    compact.analyse = {
      speler: bod.analyse.speler,
      hand: [],
      beoordeling: bod.analyse.beoordeling,
      herkomst: { ...bod.analyse.herkomst },
      alert: bod.analyse.alert,
      uitleg: bod.analyse.uitleg,
    };
  }

  if (bod.trace && isDevBiddingTraceEnabled()) {
    compact.trace = bod.trace;
  }

  return compact;
}

function schrijfNaarStorage(records: HandHistoryRecord[], storage?: Storage): void {
  const targetStorage = storage ?? getDefaultStorage();
  if (!targetStorage) return;

  const begrensd = records.slice(0, MAX_HAND_HISTORY_RECORDS);
  try {
    targetStorage.setItem(HAND_HISTORY_STORAGE_KEY, JSON.stringify(begrensd));
  } catch {
    // Bij een volle localStorage-quota: verwijder de oudste helft en probeer opnieuw
    try {
      const kleiner = begrensd.slice(0, Math.max(10, Math.floor(begrensd.length / 2)));
      targetStorage.setItem(HAND_HISTORY_STORAGE_KEY, JSON.stringify(kleiner));
    } catch {
      // Negeer opslagfouten in strikte sandboxomgevingen
    }
  }
  emitHandHistoryChange();
}

export function getHandHistory(storage?: Storage): HandHistoryRecord[] {
  const targetStorage = storage ?? getDefaultStorage();
  if (!targetStorage) return [];
  try {
    const raw = targetStorage.getItem(HAND_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HandHistoryRecord[];
  } catch {
    return [];
  }
}

function getHandHistorySnapshot(): HandHistoryRecord[] {
  const targetStorage = getDefaultStorage();
  if (!targetStorage) return cachedSnapshotRecords;
  try {
    const raw = targetStorage.getItem(HAND_HISTORY_STORAGE_KEY);
    if (raw === cachedSnapshotRaw) {
      return cachedSnapshotRecords;
    }
    cachedSnapshotRaw = raw;
    if (!raw) {
      cachedSnapshotRecords = [];
      return cachedSnapshotRecords;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedSnapshotRecords = Array.isArray(parsed) ? (parsed as HandHistoryRecord[]) : [];
    return cachedSnapshotRecords;
  } catch {
    return cachedSnapshotRecords;
  }
}

export function usePersistentHandHistory(): HandHistoryRecord[] {
  return useSyncExternalStore(
    subscribeHandHistory,
    getHandHistorySnapshot,
    getHandHistorySnapshot
  );
}

/**
 * Slaat een spelrecord op in localStorage met een FIFO-limiet van MAX_HAND_HISTORY_RECORDS (100).
 * Het meest recente spel staat altijd vooraan.
 */
export function saveHandHistoryRecord(
  record: HandHistoryRecord,
  storage?: Storage
): HandHistoryRecord[] {
  const bestaand = getHandHistory(storage);
  const gefilterd = bestaand.filter((r) => r.id !== record.id);
  const bijgewerkt = [record, ...gefilterd].slice(0, MAX_HAND_HISTORY_RECORDS);
  schrijfNaarStorage(bijgewerkt, storage);
  return bijgewerkt;
}

export function updateHandHistoryNote(
  id: string,
  notitie: string,
  gemarkeerdVoorDebug?: boolean,
  storage?: Storage
): HandHistoryRecord[] {
  const bestaand = getHandHistory(storage);
  const trimmed = notitie.trim();
  const bijgewerkt = bestaand.map((r) => {
    if (r.id !== id) return r;
    const nextFlag =
      gemarkeerdVoorDebug !== undefined ? gemarkeerdVoorDebug : trimmed.length > 0 ? true : r.gemarkeerdVoorDebug;
    return {
      ...r,
      notitie: trimmed.length > 0 ? notitie : undefined,
      gemarkeerdVoorDebug: Boolean(nextFlag),
    };
  });
  schrijfNaarStorage(bijgewerkt, storage);
  return bijgewerkt;
}

export function toggleHandHistoryDebugMarkering(
  id: string,
  storage?: Storage
): HandHistoryRecord[] {
  const bestaand = getHandHistory(storage);
  const bijgewerkt = bestaand.map((r) =>
    r.id === id ? { ...r, gemarkeerdVoorDebug: !r.gemarkeerdVoorDebug } : r
  );
  schrijfNaarStorage(bijgewerkt, storage);
  return bijgewerkt;
}

export function deleteHandHistoryRecord(
  id: string,
  storage?: Storage
): HandHistoryRecord[] {
  const bestaand = getHandHistory(storage);
  const bijgewerkt = bestaand.filter((r) => r.id !== id);
  schrijfNaarStorage(bijgewerkt, storage);
  return bijgewerkt;
}

export function clearHandHistoryStorage(storage?: Storage): void {
  const targetStorage = storage ?? getDefaultStorage();
  if (targetStorage) {
    if (typeof targetStorage.removeItem === 'function') {
      targetStorage.removeItem(HAND_HISTORY_STORAGE_KEY);
    } else if (typeof targetStorage.setItem === 'function') {
      targetStorage.setItem(HAND_HISTORY_STORAGE_KEY, '[]');
    }
  }
  emitHandHistoryChange();
}

/**
 * Controleert of een onbekend JSON-item een geldig HandHistoryRecord is
 * voor veilige import/herstel vanuit een back-upbestand.
 */
export function isGeldigHandHistoryRecord(waarde: unknown): waarde is HandHistoryRecord {
  if (!waarde || typeof waarde !== 'object' || Array.isArray(waarde)) {
    return false;
  }
  const obj = waarde as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.trim().length === 0) {
    return false;
  }
  if (typeof obj.timestamp !== 'number' || !Number.isFinite(obj.timestamp)) {
    return false;
  }
  if (
    !obj.deal ||
    typeof obj.deal !== 'object' ||
    Array.isArray(obj.deal)
  ) {
    return false;
  }
  const deal = obj.deal as Record<string, unknown>;
  if (
    !Array.isArray(deal.north) ||
    !Array.isArray(deal.east) ||
    !Array.isArray(deal.south) ||
    !Array.isArray(deal.west)
  ) {
    return false;
  }
  if (!Array.isArray(obj.biedverloop) || !Array.isArray(obj.slagen)) {
    return false;
  }
  return true;
}

/**
 * Voegt bestaande en geïmporteerde spelgeschiedenis samen zonder dubbele ID's,
 * gesorteerd op meest recente timestamp eerst en begrensd op MAX_HAND_HISTORY_RECORDS.
 */
export function samenvoegenHandHistoryRecords(
  bestaand: readonly HandHistoryRecord[],
  geimporteerd: readonly HandHistoryRecord[]
): HandHistoryRecord[] {
  const perId = new Map<string, HandHistoryRecord>();
  for (const rec of bestaand) {
    perId.set(rec.id, rec);
  }
  for (const rec of geimporteerd) {
    perId.set(rec.id, rec);
  }
  return Array.from(perId.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_HAND_HISTORY_RECORDS);
}

/**
 * Vervangt de volledige opgeslagen spelgeschiedenis door een gevalideerde lijst
 * (nieuwste eerst, begrensd op MAX_HAND_HISTORY_RECORDS).
 */
export function vervangHandHistoryRecords(
  records: readonly HandHistoryRecord[],
  storage?: Storage
): HandHistoryRecord[] {
  const gesorteerd = [...records]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MAX_HAND_HISTORY_RECORDS);
  if (gesorteerd.length === 0) {
    clearHandHistoryStorage(storage);
    return [];
  }
  schrijfNaarStorage(gesorteerd, storage);
  return gesorteerd;
}

export interface CreateHandHistoryOptions {
  modus?: HandHistoryModus;
  systeemIdNZ?: string;
  systeemIdOW?: string;
  systeemNaamNZ?: string;
  systeemNaamOW?: string;
  impResultaat?: number;
  toernooiNaam?: string;
  notitie?: string;
  gemarkeerdVoorDebug?: boolean;
}

export function createHandHistoryRecordFromCompletedGame(
  game: CompletedGame,
  options?: CreateHandHistoryOptions
): HandHistoryRecord {
  const sysIdNZ = options?.systeemIdNZ ?? game.systeemIdNZ ?? DEFAULT_BIDDING_SYSTEM_ID;
  const sysIdOW = options?.systeemIdOW ?? game.systeemIdOW ?? sysIdNZ;

  const resolveNaam = (id: string, explicitName?: string): string => {
    if (explicitName && explicitName.trim().length > 0) return explicitName.trim();
    try {
      return resolveSysteemVoorInspector(id).naam;
    } catch {
      return id;
    }
  };

  const systeemNaamNZ = resolveNaam(sysIdNZ, options?.systeemNaamNZ ?? game.systeemNaamNZ);
  const systeemNaamOW = resolveNaam(sysIdOW, options?.systeemNaamOW ?? game.systeemNaamOW);

  const eersteKaart = game.slagen?.[0]?.kaarten?.[0]?.kaart ?? null;
  const modus: HandHistoryModus = options?.modus ?? game.modus ?? 'Vrij spel';
  const impResultaat = options?.impResultaat ?? game.impResultaat;

  return {
    id: game.id,
    timestamp: game.timestamp,
    modus,
    ...(options?.toernooiNaam ?? game.toernooiNaam
      ? { toernooiNaam: options?.toernooiNaam ?? game.toernooiNaam }
      : {}),
    systeemNZ: { id: sysIdNZ, naam: systeemNaamNZ },
    systeemOW: { id: sysIdOW, naam: systeemNaamOW },
    boardNumber: game.boardNumber ?? 1,
    gever: game.gever,
    vulnerability: game.vulnerability,
    deal: {
      north: [...(game.deal.north ?? [])],
      east: [...(game.deal.east ?? [])],
      south: [...(game.deal.south ?? [])],
      west: [...(game.deal.west ?? [])],
    },
    biedverloop: game.biedverloop.map(compacteerBodVoorOpslag),
    contract: game.contract,
    contractString: game.contractString,
    leider: game.leider,
    isRondgepast: game.isRondgepast,
    uitkomstKaart: eersteKaart,
    slagen: (game.slagen ?? []).map((s) => ({
      ...s,
      kaarten: s.kaarten.map((c) => ({ ...c })),
    })),
    tricksMade: game.tricksMade,
    score: game.score,
    ...(impResultaat !== undefined ? { impResultaat } : {}),
    ...(options?.notitie ? { notitie: options.notitie } : {}),
    gemarkeerdVoorDebug: Boolean(options?.gemarkeerdVoorDebug ?? (options?.notitie ? true : false)),
    ...(game.biddingTraces && game.biddingTraces.length > 0 && isDevBiddingTraceEnabled()
      ? { biddingTraces: game.biddingTraces }
      : {}),
  };
}

export function handHistoryRecordToCompletedGame(record: HandHistoryRecord): CompletedGame {
  return {
    id: record.id,
    timestamp: record.timestamp,
    boardNumber: record.boardNumber,
    contract: record.contract,
    contractString: record.contractString,
    leider: record.leider,
    tricksMade: record.tricksMade,
    score: record.score,
    vulnerability: record.vulnerability,
    isRondgepast: record.isRondgepast,
    deal: {
      north: [...record.deal.north],
      east: [...record.deal.east],
      south: [...record.deal.south],
      west: [...record.deal.west],
    },
    biedverloop: record.biedverloop.map((b) => ({ ...b })),
    slagen: record.slagen.map((s) => ({
      ...s,
      kaarten: s.kaarten.map((c) => ({ ...c })),
    })),
    gever: record.gever,
    modus: record.modus,
    systeemIdNZ: record.systeemNZ.id,
    systeemIdOW: record.systeemOW.id,
    systeemNaamNZ: record.systeemNZ.naam,
    systeemNaamOW: record.systeemOW.naam,
    impResultaat: record.impResultaat,
    toernooiNaam: record.toernooiNaam,
    ...(record.biddingTraces ? { biddingTraces: record.biddingTraces } : {}),
  };
}

export function handHistoryRecordToSpelState(record: HandHistoryRecord): SpelState {
  return {
    event: record.toernooiNaam ?? 'MyBridge Spel',
    site: 'MyBridge App',
    date: new Date(record.timestamp).toISOString().slice(0, 10).replace(/-/g, '.'),
    board: record.boardNumber ?? 1,
    dealer: spelerNaarPbnRichting(record.gever),
    vulnerable: record.vulnerability,
    deal: {
      north: record.deal.north.map((c) => ({ ...c })),
      east: record.deal.east.map((c) => ({ ...c })),
      south: record.deal.south.map((c) => ({ ...c })),
      west: record.deal.west.map((c) => ({ ...c })),
    },
  };
}

function contractNaarPbnString(record: HandHistoryRecord): string | undefined {
  if (record.isRondgepast) return 'Pass';
  if (!record.contract) return undefined;
  const suitMap: Record<FinalContract['suit'], string> = {
    spades: 'S',
    hearts: 'H',
    diamonds: 'D',
    clubs: 'C',
    notrump: 'NT',
  };
  let str = `${record.contract.level}${suitMap[record.contract.suit]}`;
  if (record.contract.isRedouble) str += 'XX';
  else if (record.contract.isDouble) str += 'X';
  return str;
}

export function handHistoryRecordToWerkplaatsSpel(record: HandHistoryRecord): WerkplaatsSpel {
  const dealerPbn = spelerNaarPbnRichting(record.gever);
  const declarerPbn = record.isRondgepast || !record.leider ? undefined : spelerNaarPbnRichting(record.leider);

  const deal: Deal = {
    north: sorteerWerkplaatsHand(record.deal.north),
    east: sorteerWerkplaatsHand(record.deal.east),
    south: sorteerWerkplaatsHand(record.deal.south),
    west: sorteerWerkplaatsHand(record.deal.west),
  };

  let play: WerkplaatsSpel['play'] | undefined;
  if (record.slagen.length > 0 && record.slagen[0].kaarten.length > 0) {
    const firstLeader = spelerNaarPbnRichting(record.slagen[0].kaarten[0].speler);
    const lines = record.slagen.map((s) =>
      s.kaarten.map((c) => formatKaartNaarPbn(c.kaart)).join(' ')
    );
    play = { leader: firstLeader, lines };
  }

  return {
    id: `werkplaats-${record.id}`,
    boardNumber: record.boardNumber,
    event: record.toernooiNaam ?? `Spelgeschiedenis (${record.modus})`,
    site: 'MyBridge App',
    date: new Date(record.timestamp).toISOString().slice(0, 10).replace(/-/g, '.'),
    dealer: dealerPbn,
    vulnerable: record.vulnerability,
    deal,
    bids: record.biedverloop.map(bidNaarPbnToken),
    comment: record.notitie ?? '',
    contract: contractNaarPbnString(record),
    declarer: declarerPbn,
    result: String(record.tricksMade),
    play,
  };
}

const CONTRACT_SUIT_NL: Record<FinalContract['suit'], string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  notrump: 'SA',
};

export function formatCompactContractResult(
  record: HandHistoryRecord,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  const scoreTekst = record.score > 0 ? `+${record.score}` : `${record.score}`;
  const impSuffix =
    record.impResultaat !== undefined
      ? ` · ${record.impResultaat > 0 ? `+${record.impResultaat}` : record.impResultaat} IMP`
      : '';

  if (record.isRondgepast || !record.contract) {
    const rondgepastTekst =
      taal === 'en' ? 'Passed out' : taal === 'fr' ? 'Passe générale' : 'Rondgepast';
    return `${rondgepastTekst} (0)${impSuffix}`;
  }

  const { level, suit, isDouble, isRedouble } = record.contract;
  const dbl = isRedouble ? 'XX' : isDouble ? 'X' : '';
  const nodig = level + 6;
  const diff = record.tricksMade - nodig;
  const resTekst = diff === 0 ? 'C' : diff > 0 ? `+${diff}` : `${diff}`;
  const suitSym =
    suit === 'notrump' ? (taal === 'en' ? 'NT' : 'SA') : CONTRACT_SUIT_NL[suit];

  return `${level}${suitSym}${dbl} ${resTekst} (${scoreTekst})${impSuffix}`;
}

const RANG_KORT_NL: Readonly<Record<Rang, string>> = {
  [Rang.Aas]: 'A',
  [Rang.Heer]: 'H',
  [Rang.Vrouw]: 'V',
  [Rang.Boer]: 'B',
  [Rang.Tien]: '10',
  [Rang.Negen]: '9',
  [Rang.Acht]: '8',
  [Rang.Zeven]: '7',
  [Rang.Zes]: '6',
  [Rang.Vijf]: '5',
  [Rang.Vier]: '4',
  [Rang.Drie]: '3',
  [Rang.Twee]: '2',
};

export function formatKaartKortNl(kaart: Card): string {
  const norm = normalizeRang(kaart.rang);
  return `${KLEUR_SYMBOLEN[kaart.kleur]}${RANG_KORT_NL[norm] ?? norm}`;
}

export function formatBodLeesbaarNl(bid: Bid): string {
  if (bid.type === BodType.Pas) return 'Pas';
  if (bid.type === BodType.Double) return 'X';
  if (bid.type === BodType.Redouble) return 'XX';
  const kleurMap: Record<BiedKleur, string> = {
    [BiedKleur.Klaveren]: '♣',
    [BiedKleur.Ruiten]: '♦',
    [BiedKleur.Harten]: '♥',
    [BiedKleur.Schoppen]: '♠',
    [BiedKleur.SansAtout]: 'SA',
  };
  return `${bid.niveau ?? 1}${bid.kleur ? kleurMap[bid.kleur] : 'SA'}`;
}

const SPELERS_NL_VOLGORDE: readonly SpelerWindrichting[] = ['Noord', 'Oost', 'Zuid', 'West'];
const SPELER_EN_NAAR_NL: Record<Speler, SpelerWindrichting> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

function sortHandDisplay(hand: readonly Card[]): string {
  const perKleur: Record<CardsKleur, Card[]> = {
    [CardsKleur.Schoppen]: [],
    [CardsKleur.Harten]: [],
    [CardsKleur.Ruiten]: [],
    [CardsKleur.Klaveren]: [],
  };
  for (const c of hand) {
    perKleur[c.kleur].push({ kleur: c.kleur, rang: normalizeRang(c.rang) });
  }
  const volgorde: CardsKleur[] = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];
  return volgorde
    .map((k) => {
      const kaarten = perKleur[k]
        .sort((a, b) => (RANG_VOLGORDE[b.rang] ?? 0) - (RANG_VOLGORDE[a.rang] ?? 0))
        .map((c) => RANG_KORT_NL[c.rang] ?? c.rang)
        .join('');
      return `${KLEUR_SYMBOLEN[k]}${kaarten || '-'}`;
    })
    .join(' ');
}

export interface FormatHandHistoryDebugReportOptions {
  includeBiddingTrace?: boolean;
  taal?: OndersteundeTaal;
}

/**
 * Genereert een strak, leesbaar debug-rapport (met metadata, systeemnamen, notitie,
 * 4 handen, biedverloop met alerts & redenering, slagenverloop en PBN-blok).
 * Indien developer trace-modus actief is (of expliciet gevraagd), wordt de Biedmotor Trace bijgevoegd.
 */
export function formatHandHistoryDebugReport(
  record: HandHistoryRecord,
  options?: FormatHandHistoryDebugReportOptions
): string {
  const taal: OndersteundeTaal = options?.taal ?? 'nl';
  const datumStr = new Date(record.timestamp).toISOString().replace('T', ' ').slice(0, 19);
  const geverIdx = Math.max(0, SPELERS_NL_VOLGORDE.indexOf(record.gever));

  const formatSeat = (speler: SpelerWindrichting | Speler): string =>
    taal === 'nl'
      ? speler in SPELER_EN_NAAR_NL
        ? SPELER_EN_NAAR_NL[speler as Speler]
        : (speler as SpelerWindrichting)
      : formatWindrichting(speler, taal, { volledig: true });

  const formatCardForReport = (kaart: Card): string => {
    const nlStr = formatKaartKortNl(kaart);
    return taal === 'nl' ? nlStr : formatKaart(nlStr, taal);
  };

  const formatBidForReport = (bod: Bid): string => {
    const nlStr = formatBodLeesbaarNl(bod);
    return taal === 'nl' ? nlStr : formatBod(nlStr, taal);
  };

  const lines: string[] =
    taal === 'nl'
      ? [
          `=== MyBridge Debug-Rapport ===`,
          `Spel ID: ${record.id} | Bord: ${record.boardNumber} | Datum: ${datumStr} UTC`,
          `Modus: ${record.modus}${record.toernooiNaam ? ` (${record.toernooiNaam})` : ''}`,
          `Gever: ${record.gever} | Kwetsbaarheid: ${record.vulnerability}`,
          `Biedsysteem NZ: ${record.systeemNZ.naam} (${record.systeemNZ.id})`,
          `Biedsysteem OW: ${record.systeemOW.naam} (${record.systeemOW.id})`,
          `Resultaat: ${formatCompactContractResult(record, 'nl')}${record.leider ? ` · Leider: ${record.leider}` : ''}`,
          `Uitkomstkaart: ${record.uitkomstKaart ? formatKaartKortNl(record.uitkomstKaart) : '-'}`,
        ]
      : [
          t('debugExport.rapportTitel', undefined, taal),
          `ID: ${record.id} | ${t('debugExport.spelnummer', undefined, taal)}: ${record.boardNumber} | ${t('debugExport.datum', undefined, taal)}: ${datumStr} UTC`,
          `Mode: ${record.modus}${record.toernooiNaam ? ` (${record.toernooiNaam})` : ''}`,
          `${t('debugExport.gever', undefined, taal)}: ${formatSeat(record.gever)} | ${t('debugExport.kwetsbaarheid', undefined, taal)}: ${record.vulnerability}`,
          `${t('debugExport.systeem', undefined, taal)} (${t('toernooiUiExtra.partijNzKort', undefined, taal)}): ${record.systeemNZ.naam} (${record.systeemNZ.id})`,
          `${t('debugExport.systeem', undefined, taal)} (${t('toernooiUiExtra.partijOwKort', undefined, taal)}): ${record.systeemOW.naam} (${record.systeemOW.id})`,
          `${t('debugExport.resultaat', undefined, taal)}: ${formatCompactContractResult(record, taal)}${record.leider ? ` · ${t('debugExport.leider', undefined, taal)}: ${formatSeat(record.leider)}` : ''}`,
          `Lead: ${record.uitkomstKaart ? formatCardForReport(record.uitkomstKaart) : '-'}`,
        ];

  if (record.notitie && record.notitie.trim().length > 0) {
    lines.push(`${taal === 'nl' ? 'Notitie' : taal === 'fr' ? 'Note' : 'Note'}: ${record.notitie.trim()}`);
  } else if (record.gemarkeerdVoorDebug) {
    lines.push(
      taal === 'nl'
        ? `Status: Gemarkeerd voor debug`
        : taal === 'fr'
          ? `Statut : Marqué pour débogage`
          : `Status: Flagged for debug`
    );
  }

  lines.push('');
  lines.push(taal === 'nl' ? '--- Handen ---' : t('debugExport.handenKop', undefined, taal));
  const handsList: Array<{ label: string; cards: Card[] }> = [
    { label: formatSeat('Noord').padEnd(5, ' '), cards: record.deal.north },
    { label: formatSeat('Oost').padEnd(5, ' '), cards: record.deal.east },
    { label: formatSeat('Zuid').padEnd(5, ' '), cards: record.deal.south },
    { label: formatSeat('West').padEnd(5, ' '), cards: record.deal.west },
  ];
  for (const h of handsList) {
    lines.push(`${h.label}: ${sortHandDisplay(h.cards)}  (PBN: ${formatHandNaarPbn(h.cards)})`);
  }

  lines.push('');
  lines.push(
    taal === 'nl'
      ? '--- Biedverloop (incl. Alerts & Redenering) ---'
      : t('debugExport.veilingKop', undefined, taal)
  );
  if (record.biedverloop.length === 0) {
    lines.push(t('debugExport.geenBiedingen', undefined, taal));
  } else {
    record.biedverloop.forEach((bod, idx) => {
      const zittingNl = bod.speler
        ? SPELER_EN_NAAR_NL[bod.speler]
        : SPELERS_NL_VOLGORDE[(geverIdx + idx) % 4];
      const zitting = formatSeat(zittingNl);
      const bodLabel = formatBidForReport(bod);
      const alertTag = bod.alert ? ' [ALERT]' : '';
      const regelNaam = bod.analyse?.herkomst.regelNaam
        ? ` [${bod.analyse.herkomst.regelNaam}]`
        : '';
      const uitleg = taal === 'nl' ? (bod.uitleg ?? bod.analyse?.uitleg ?? '') : '';
      lines.push(
        `${String(idx + 1).padStart(2, ' ')}. ${zitting.padEnd(5, ' ')}: ${bodLabel}${alertTag}${regelNaam}${uitleg ? ` — ${uitleg}` : ''}`
      );
    });
  }

  lines.push('');
  lines.push(taal === 'nl' ? '--- Slagenverloop ---' : t('debugExport.kaartspelKop', undefined, taal));
  if (record.slagen.length === 0) {
    lines.push(t('debugExport.geenSlagen', undefined, taal));
  } else {
    const slagLabel = t('debugExport.slagLabel', undefined, taal);
    const winnaarLabel = taal === 'nl' ? 'Winnaar' : t('debugExport.winnaar', undefined, taal);
    for (const slag of record.slagen) {
      const kaartenStr = slag.kaarten
        .map((c) => `${formatWindrichting(c.speler, taal)}:${formatCardForReport(c.kaart)}`)
        .join('  ');
      const slagPrefix = `${slagLabel} ${slag.slagNummer}:`.padEnd(8, ' ');
      lines.push(
        `${slagPrefix} ${kaartenStr}  -> ${winnaarLabel}: ${formatSeat(slag.winnaar)}`
      );
    }
  }

  const includeTrace = options?.includeBiddingTrace ?? isDevBiddingTraceEnabled();
  if (includeTrace) {
    const spelerNlToEn: Record<SpelerWindrichting, Speler> = {
      Noord: 'north',
      Oost: 'east',
      Zuid: 'south',
      West: 'west',
    };
    const dealerEn = spelerNlToEn[record.gever] ?? 'north';
    const tracesVoorRapport: Array<{ idx: number; bod: Bid; trace: BiddingTrace }> = [];
    record.biedverloop.forEach((bod, idx) => {
      let tr =
        record.biddingTraces?.[idx] ??
        (bod.trace && typeof bod.trace === 'object' ? (bod.trace as BiddingTrace) : undefined);

      if (!tr) {
        const zittingNl = bod.speler
          ? SPELER_EN_NAAR_NL[bod.speler]
          : SPELERS_NL_VOLGORDE[(geverIdx + idx) % 4];
        const spelerEn = bod.speler ?? spelerNlToEn[zittingNl];
        const hand = record.deal[spelerEn];
        if (hand && hand.length > 0) {
          const isNz = spelerEn === 'north' || spelerEn === 'south';
          const kw = {
            wij:
              record.vulnerability === 'All' ||
              (isNz ? record.vulnerability === 'NS' : record.vulnerability === 'EW'),
            zij:
              record.vulnerability === 'All' ||
              (isNz ? record.vulnerability === 'EW' : record.vulnerability === 'NS'),
          };
          const ctx = bepaalBiedContext(record.biedverloop.slice(0, idx), {
            speler: spelerEn,
            dealer: dealerEn,
            kwetsbaarheid: kw,
          });
          const sysId = isNz ? record.systeemNZ.id : record.systeemOW.id;
          tr = createBiddingTrace(hand, ctx, bod, { dealer: dealerEn, kwetsbaarheid: kw }, sysId);
        }
      }

      if (tr) {
        tracesVoorRapport.push({ idx, bod, trace: tr });
      }
    });

    if (tracesVoorRapport.length > 0) {
      lines.push('');
      lines.push(
        taal === 'nl'
          ? '--- Biedmotor Trace (Developer) ---'
          : `--- ${t('debugExport.biddingTraceKop', undefined, taal)} (Developer) ---`
      );
      for (const item of tracesVoorRapport) {
        const zittingNl = item.bod.speler
          ? SPELER_EN_NAAR_NL[item.bod.speler]
          : SPELERS_NL_VOLGORDE[(geverIdx + item.idx) % 4];
        lines.push(`# ${item.idx + 1} (${formatSeat(zittingNl)}: ${formatBidForReport(item.bod)})`);
        lines.push(formatBiddingTraceText(item.trace, taal));
      }
    }
  }

  lines.push('');
  lines.push('--- PBN ---');
  lines.push(exportCompletedGameNaarPbn(handHistoryRecordToCompletedGame(record)).trim());

  return lines.join('\n');
}

export interface AlphaFeedbackSpelPayload {
  record: HandHistoryRecord;
  notitie: string;
  pbn: string;
  categorie: 'bidding_play';
  omschrijving: string;
}

export type AlphaFeedbackSpelControleResultaat =
  | { toegestaan: false; reden: 'notitie_vereist' }
  | {
      toegestaan: true;
      notitie: string;
      pbn: string;
      categorie: 'bidding_play';
      omschrijving: string;
    };

/**
 * Exporteert een HandHistoryRecord naar een PBN-string en voegt (indien aanwezig)
 * de notitie veilig toe als PBN 2.1 `{ ... }` commentaarregel.
 */
export function exportHandHistoryRecordNaarPbnMetNotitie(
  record: HandHistoryRecord,
  notitieOverride?: string
): string {
  const basisPbn = exportCompletedGameNaarPbn(handHistoryRecordToCompletedGame(record));
  const effectieveNotitie = (notitieOverride ?? record.notitie ?? '').trim();
  if (!effectieveNotitie) {
    return basisPbn;
  }
  return voegNotitieToeAlsPbnCommentaar(basisPbn, effectieveNotitie);
}

/**
 * Bouwt een vooringevulde omschrijving voor Alpha feedback op basis van het gekozen spel en de PBN met `{ notitie }`.
 */
export function bouwSpelAlphaFeedbackOmschrijving(
  record: HandHistoryRecord,
  pbnMetNotitie: string,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  const resultaat = formatCompactContractResult(record, taal);
  const kop =
    taal === 'en'
      ? `Hand History · Board #${record.boardNumber} · ${resultaat}`
      : taal === 'fr'
        ? `Historique · Donne #${record.boardNumber} · ${resultaat}`
        : `Spelgeschiedenis · Bord #${record.boardNumber} · ${resultaat}`;

  return `${kop}\n\n${pbnMetNotitie.trim()}`;
}

/**
 * Controleert of een HandHistoryRecord via Alpha feedback verstuurd mag worden.
 * Vereist een niet-lege notitie; bij een geldige notitie wordt de PBN inclusief `{ notitie }` voorbereid.
 */
export function bepaalAlphaFeedbackActieVoorRecord(
  record: HandHistoryRecord,
  options?: { notitieOverride?: string; taal?: 'nl' | 'en' | 'fr' }
): AlphaFeedbackSpelControleResultaat {
  const notitie = (options?.notitieOverride ?? record.notitie ?? '').trim();
  if (!notitie) {
    return { toegestaan: false, reden: 'notitie_vereist' };
  }
  const pbn = exportHandHistoryRecordNaarPbnMetNotitie(record, notitie);
  const omschrijving = bouwSpelAlphaFeedbackOmschrijving(
    record,
    pbn,
    options?.taal ?? 'nl'
  );
  return {
    toegestaan: true,
    notitie,
    pbn,
    categorie: 'bidding_play',
    omschrijving,
  };
}

