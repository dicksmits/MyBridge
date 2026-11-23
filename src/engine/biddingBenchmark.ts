/**
 * Sessie 222: Bied-Benchmark Runner & Nulmeting
 *
 * Pure engine-module voor het inlezen, simuleren, normaliseren en beoordelen
 * van de 100 referentie-spellen uit `test/fixtures/bidding-benchmark-100.json`
 * onder verschillende biedsystemen (waaronder "NBB Standaard Hoog" en "5-kaart Hoog / 2/1").
 */

import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../data/bidding';
import bridgeTvJsonRaw from '../../examples/bridge-tv/bridge-tv.json';
import {
  extractFinalContract,
  isContractCompleted,
  parseCall,
} from './bidding';
import { bepaalBiedContext, bepaalBieding } from './biddingEngine';
import type { BiedRegel, BiedSysteem } from './biddingSchema';
import { berekenHcp } from './evaluator';
import { formatBodNaarPbn, parseHandNaarKaarten } from './pbn';
import {
  BodType,
  type BiedCall,
  type Bieding,
  type Speler,
} from '../types/bidding';
import type { Deal, Hand } from '../types/cards';
import type { Vulnerability } from '../types/dealer';

export type BenchmarkRichting = 'N' | 'E' | 'S' | 'W';

export interface BenchmarkDealVerwachting {
  acceptabeleContracten: string[];
  verbodenContracten?: string[];
  vereisteSleutelBiedingen?: string[];
  toelichting?: string;
}

export interface BenchmarkDeal {
  id: string;
  categorie: string;
  bron: string;
  pbnDeal: string;
  gever: BenchmarkRichting;
  kwetsbaar: Vulnerability;
  kenmerken?: {
    hcp?: Record<string, number>;
    fits?: Record<string, string[]>;
  };
  referentiePbn?: {
    contract: string;
    leider: string;
    biedverloop: string[];
  };
  verwachting: BenchmarkDealVerwachting;
}

export interface BenchmarkBiedStap {
  beurtIndex: number;
  speler: BenchmarkRichting;
  bodPbn: string;
  regelId: string;
  familieId: string;
  forcingStatus?: string;
  isPasFallback: boolean;
  isOnbedoeldeFallback: boolean;
}

export interface BenchmarkDealResultaat {
  id: string;
  categorie: string;
  bron: string;
  systeemId: string;
  systeemLabel: string;
  verwachtContracten: string[];
  verbodenContracten: string[];
  vereisteSleutelBiedingen: string[];
  gebodenContract: string;
  leider: BenchmarkRichting | null;
  biedverloop: string[];
  regelIds: string[];
  stappen: BenchmarkBiedStap[];
  onbedoeldeFallbacks: string[];
  heeftFallback: boolean;
  contractAcceptabel: boolean;
  contractNietVerboden: boolean;
  sleutelBiedingenAanwezig: boolean;
  geslaagd: boolean;
}

export interface BenchmarkCategorieScore {
  categorie: string;
  totaal: number;
  geslaagd: number;
  gefaald: number;
  percentage: number;
  metOnbedoeldeFallback: number;
}

export interface BenchmarkSysteemRapport {
  systeemId: string;
  systeemLabel: string;
  totaalSpellen: number;
  geslaagdAantal: number;
  gefaaldAantal: number;
  slagingsPercentage: number;
  aantalMetOnbedoeldeFallback: number;
  perCategorie: Record<string, BenchmarkCategorieScore>;
  resultaten: BenchmarkDealResultaat[];
  gefaaldeSpellen: BenchmarkDealResultaat[];
}

const RICHTING_NAAR_SPELER: Record<BenchmarkRichting, Speler> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

const SPELER_NAAR_RICHTING: Record<Speler, BenchmarkRichting> = {
  north: 'N',
  east: 'E',
  south: 'S',
  west: 'W',
};

const KLOKSGEWIJZE_SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];

/**
 * Leest en valideert de JSON-inhoud van `bidding-benchmark-100.json`.
 */
export function laadBenchmarkSpellen(jsonInhoud: string): BenchmarkDeal[] {
  const parsed = JSON.parse(jsonInhoud) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Ongeldig benchmark-bestand: hoofdstructuur moet een JSON-array zijn.');
  }
  return parsed as BenchmarkDeal[];
}

/**
 * Normaliseert een contractnotatie (NL/EN/FR/PBN) naar canonieke PBN-contractnotatie
 * (bijv. "3SA" -> "3NT", "4♠" -> "4S", "4♥X" -> "4HX", "5♦XX" -> "5DXX", "Pas" -> "PASS").
 */
export function normaliseerBenchmarkContract(contractRaw: string): string {
  const cleaned = contractRaw.trim().toUpperCase().replace(/\s+/g, '');
  if (
    cleaned === '' ||
    cleaned === '-' ||
    cleaned === 'PAS' ||
    cleaned === 'PASS' ||
    cleaned === 'P' ||
    cleaned === 'RONDGEPAST' ||
    cleaned === 'ALLPASS' ||
    cleaned === 'AP'
  ) {
    return 'PASS';
  }

  const metSymbolen = cleaned
    .replace(/♠/g, 'S')
    .replace(/♥/g, 'H')
    .replace(/♦/g, 'D')
    .replace(/♣/g, 'C');

  const match = /^([1-7])(SA|NT|N|S|H|R|D|K|C)(XX|X|RDBL|DBL|R|D)?$/.exec(metSymbolen);
  if (!match) {
    return metSymbolen;
  }

  const niveau = match[1];
  const kleurRaw = match[2];
  const dblRaw = match[3] ?? '';

  let kleur = kleurRaw;
  if (kleurRaw === 'SA' || kleurRaw === 'NT' || kleurRaw === 'N') {
    kleur = 'NT';
  } else if (kleurRaw === 'R' || kleurRaw === 'D') {
    kleur = 'D';
  } else if (kleurRaw === 'K' || kleurRaw === 'C') {
    kleur = 'C';
  }

  let dbl = '';
  if (dblRaw === 'XX' || dblRaw === 'RDBL' || dblRaw === 'R') {
    dbl = 'XX';
  } else if (dblRaw === 'X' || dblRaw === 'DBL' || dblRaw === 'D') {
    dbl = 'X';
  }

  return `${niveau}${kleur}${dbl}`;
}

/**
 * Normaliseert een individueel bod uit een biedverloop (bijv. "1SA" -> "1NT", "2♣" -> "2C", "Doublet" -> "X", "Pas" -> "PASS").
 */
export function normaliseerBenchmarkBod(bodRaw: string): string {
  const cleaned = bodRaw.trim().toUpperCase().replace(/\s+/g, '');
  if (cleaned === 'PAS' || cleaned === 'PASS' || cleaned === 'P') {
    return 'PASS';
  }
  if (cleaned === 'X' || cleaned === 'DBL' || cleaned === 'DOUBLE' || cleaned === 'DOUBLET') {
    return 'X';
  }
  if (
    cleaned === 'XX' ||
    cleaned === 'RDBL' ||
    cleaned === 'REDOUBLE' ||
    cleaned === 'REDOUBLET'
  ) {
    return 'XX';
  }
  return normaliseerBenchmarkContract(cleaned);
}

/**
 * Parset een PBN Deal-string (bijv. "N:K9742.QT83.5.QJ4 ...") naar de 4 handen.
 */
export function parsePbnDealNaarHanden(pbnDeal: string): Deal {
  const colonIdx = pbnDeal.indexOf(':');
  if (colonIdx === -1) {
    throw new Error(`Ongeldige pbnDeal (mist ':'): "${pbnDeal}"`);
  }

  const startDir = pbnDeal.slice(0, colonIdx).trim().toUpperCase() as BenchmarkRichting;
  const startSpeler = RICHTING_NAAR_SPELER[startDir];
  if (!startSpeler) {
    throw new Error(`Ongeldige startspeler in pbnDeal: "${startDir}"`);
  }

  const handStrings = pbnDeal
    .slice(colonIdx + 1)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (handStrings.length !== 4) {
    throw new Error(
      `Ongeldige pbnDeal (verwacht 4 handen, kreeg ${handStrings.length}): "${pbnDeal}"`,
    );
  }

  const startIdx = KLOKSGEWIJZE_SPELERS.indexOf(startSpeler);
  const deal: Deal = {
    north: [],
    east: [],
    south: [],
    west: [],
  };

  for (let i = 0; i < 4; i++) {
    const speler = KLOKSGEWIJZE_SPELERS[(startIdx + i) % 4];
    deal[speler] = parseHandNaarKaarten(handStrings[i]);
  }

  return deal;
}

/**
 * Lost een systeemnaam of systeem-ID op naar het bijbehorende JSON-BiedSysteem en weergavelabel.
 */
export function resolveBenchmarkSysteem(systeemOfId: string | BiedSysteem): {
  systeem: BiedSysteem;
  systeemId: string;
  systeemLabel: string;
} {
  if (typeof systeemOfId === 'object' && systeemOfId !== null) {
    return {
      systeem: systeemOfId,
      systeemId: systeemOfId.id,
      systeemLabel: systeemOfId.naam,
    };
  }

  const norm = systeemOfId.trim().toLowerCase();

  if (
    norm === 'nbb standaard hoog' ||
    norm === 'standaard-vijfkaart-hoog' ||
    norm === 'nbb-standaard-hoog'
  ) {
    const sys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog');
    if (sys) {
      return {
        systeem: sys,
        systeemId: sys.id,
        systeemLabel: 'NBB Standaard Hoog',
      };
    }
  }

  if (
    norm === '5-kaart hoog / 2/1' ||
    norm === '5-kaart hoog (2/1)' ||
    norm === 'vijfkaart-hoog-2over1' ||
    norm === '2/1' ||
    norm === 'bridge-tv-v1-12'
  ) {
    const btv = bridgeTvJsonRaw as unknown as BiedSysteem;
    return {
      systeem: btv,
      systeemId: btv.id,
      systeemLabel: '5-kaart Hoog / 2/1',
    };
  }

  const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find(
    (s) => s.id.toLowerCase() === norm || s.naam.toLowerCase() === norm,
  );
  if (ingebouwd) {
    return {
      systeem: ingebouwd,
      systeemId: ingebouwd.id,
      systeemLabel: ingebouwd.naam,
    };
  }

  const fallbackSys =
    INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog') ??
    INGEBOUWDE_JSON_SYSTEMEN[0];
  return {
    systeem: fallbackSys,
    systeemId: fallbackSys.id,
    systeemLabel: systeemOfId,
  };
}

/**
 * Bepaalt of een `law-18a-pas-fallback` of nood-fallbackregel op een bepaald moment in de veiling
 * een onbedoelde fallback-bieding was (bijv. 12+ HCP zonder opening, pas op een forcing bod van partner,
 * pas op een informatiedoublet, of antwoorder met 6+ HCP die op 1-niveau opening geen regel matcht).
 */
function detecteerOnbedoeldeFallback(params: {
  hand: Hand;
  regelId: string;
  bod: Bieding;
  ronde: string;
  partnerLaatsteStap?: BenchmarkBiedStap;
  rhoLaatsteStap?: BenchmarkBiedStap;
}): boolean {
  const { hand, regelId, ronde, partnerLaatsteStap, rhoLaatsteStap } = params;

  // Nood-fallbackregel in regelset (bijv. info-double-antwoord-fallback-*)
  if (regelId.includes('fallback') && regelId !== 'law-18a-pas-fallback') {
    return true;
  }

  if (regelId !== 'law-18a-pas-fallback') {
    return false;
  }

  const hcp = berekenHcp(hand);

  // 1. In de openingsfase hoort 0-11 HCP via 'opening-pas-zwak' te matchen; een fallback met 12+ HCP is een gat
  if (ronde === 'opening' && hcp >= 12) {
    return true;
  }

  // 2. Partner deed een forcing bod (forcing-1-ronde of manche-forcing) en RHO paste -> niet-matchende Pas is onbedoelde fallback
  const rhoPaste = !rhoLaatsteStap || rhoLaatsteStap.bodPbn === 'Pass';
  if (
    rhoPaste &&
    partnerLaatsteStap &&
    (partnerLaatsteStap.forcingStatus === 'forcing-1-ronde' ||
      partnerLaatsteStap.forcingStatus === 'manche-forcing')
  ) {
    return true;
  }

  // 3. Partner gaf een doublet (X) en RHO paste -> ongeplande fallback-pas
  if (rhoPaste && partnerLaatsteStap && partnerLaatsteStap.bodPbn === 'X') {
    return true;
  }

  // 4. Eerste antwoord op een 1-niveau kleur-opening met 6+ HCP zonder tussenbod
  if (
    ronde === 'eerste_antwoord' &&
    rhoPaste &&
    hcp >= 6 &&
    partnerLaatsteStap &&
    /^1[CDHS]$/.test(partnerLaatsteStap.bodPbn)
  ) {
    return true;
  }

  return false;
}

const BASIS_REGEL_MAP = new Map<string, BiedRegel>(
  ALLE_BASIS_REGELS.map((r) => [r.id, r]),
);

function bepaalForcingStatusVoorRegel(
  regelId: string,
  systeem: BiedSysteem,
  uitleg?: string,
): string {
  const customLijst = systeem.customRegels ?? systeem.customRules ?? [];
  const customRegel = customLijst.find((r) => r.id === regelId);
  if (customRegel?.forcingStatus) {
    return customRegel.forcingStatus;
  }
  const basisRegel = BASIS_REGEL_MAP.get(regelId);
  if (basisRegel?.forcingStatus) {
    return basisRegel.forcingStatus;
  }
  const uitlegLower = (uitleg ?? '').toLowerCase();
  if (uitlegLower.includes('mancheforcing') || uitlegLower.includes('game forcing')) {
    return 'manche-forcing';
  }
  if (uitlegLower.includes('forcing')) {
    return 'forcing-1-ronde';
  }
  if (uitlegLower.includes('inviterend')) {
    return 'inviterend';
  }
  return 'non-forcing';
}

/**
 * Simuleert de volledige veiling voor alle 4 de stoelen tot 3x Pas (of 4x Pas bij aanvang)
 * en toetst het resultaat aan `deal.verwachting`.
 */
export function simuleerBenchmarkDeal(
  deal: BenchmarkDeal,
  systeemOfId: string | BiedSysteem,
): BenchmarkDealResultaat {
  const { systeem, systeemId, systeemLabel } = resolveBenchmarkSysteem(systeemOfId);
  const handen = parsePbnDealNaarHanden(deal.pbnDeal);
  const dealerSpeler = RICHTING_NAAR_SPELER[deal.gever];
  const dealerIdx = KLOKSGEWIJZE_SPELERS.indexOf(dealerSpeler);

  const biedverloopBiedingen: Bieding[] = [];
  const biedCalls: BiedCall[] = [];
  const biedverloopPbn: string[] = [];
  const regelIds: string[] = [];
  const stappen: BenchmarkBiedStap[] = [];

  const MAX_BEURTEN = 48;

  for (let beurt = 0; beurt < MAX_BEURTEN; beurt++) {
    const huidigeSpeler = KLOKSGEWIJZE_SPELERS[(dealerIdx + beurt) % 4];
    const huidigeRichting = SPELER_NAAR_RICHTING[huidigeSpeler];
    const hand = handen[huidigeSpeler];

    const context = bepaalBiedContext(biedverloopBiedingen, {
      speler: huidigeSpeler,
      dealer: dealerSpeler,
      kwetsbaarheid: deal.kwetsbaar,
    });

    const { bod, analyse } = bepaalBieding(hand, context, systeem);

    const bodPbn = formatBodNaarPbn(bod);
    const regelId = analyse.herkomst.regelId ?? 'law-18a-pas-fallback';
    const familieId = analyse.herkomst.familieId ?? 'pas-fallback';
    const forcingStatus = bepaalForcingStatusVoorRegel(regelId, systeem, bod.uitleg);
    const isPasFallback = regelId === 'law-18a-pas-fallback';

    const partnerLaatsteStap =
      stappen.length >= 2 ? stappen[stappen.length - 2] : undefined;
    const rhoLaatsteStap =
      stappen.length >= 1 ? stappen[stappen.length - 1] : undefined;

    const isOnbedoeldeFallback = detecteerOnbedoeldeFallback({
      hand,
      regelId,
      bod,
      ronde: context.ronde ?? 'opening',
      partnerLaatsteStap,
      rhoLaatsteStap,
    });

    const stap: BenchmarkBiedStap = {
      beurtIndex: beurt,
      speler: huidigeRichting,
      bodPbn,
      regelId,
      familieId,
      forcingStatus,
      isPasFallback,
      isOnbedoeldeFallback,
    };

    stappen.push(stap);
    biedverloopBiedingen.push(bod);
    biedverloopPbn.push(bodPbn);
    regelIds.push(regelId);
    biedCalls.push(parseCall(bodPbn, huidigeSpeler));

    // Check 1: 4 opeenvolgende passen bij aanvang (rondgepast)
    if (
      biedverloopBiedingen.length === 4 &&
      biedverloopBiedingen.every((b) => b.type === BodType.Pas)
    ) {
      break;
    }

    // Check 2: WBF Law 22 — 3 opeenvolgende passen na ten minste één bod
    if (isContractCompleted(biedCalls)) {
      break;
    }
  }

  let gebodenContract = 'PASS';
  let leider: BenchmarkRichting | null = null;

  if (isContractCompleted(biedCalls)) {
    const finalContract = extractFinalContract(biedCalls);
    const suitCode =
      finalContract.suit === 'notrump'
        ? 'NT'
        : finalContract.suit === 'spades'
        ? 'S'
        : finalContract.suit === 'hearts'
        ? 'H'
        : finalContract.suit === 'diamonds'
        ? 'D'
        : 'C';
    const dblSuffix = finalContract.isRedouble
      ? 'XX'
      : finalContract.isDouble
      ? 'X'
      : '';
    gebodenContract = `${finalContract.level}${suitCode}${dblSuffix}`;
    leider = SPELER_NAAR_RICHTING[finalContract.declarer];
  }

  const verwachtContracten = deal.verwachting.acceptabeleContracten.map(
    normaliseerBenchmarkContract,
  );
  const verbodenContracten = (deal.verwachting.verbodenContracten ?? []).map(
    normaliseerBenchmarkContract,
  );
  const vereisteSleutelBiedingen = (
    deal.verwachting.vereisteSleutelBiedingen ?? []
  ).map(normaliseerBenchmarkBod);

  const genormaliseerdEindContract = normaliseerBenchmarkContract(gebodenContract);
  const genormaliseerdBiedverloop = biedverloopPbn.map(normaliseerBenchmarkBod);

  const contractAcceptabel = verwachtContracten.includes(genormaliseerdEindContract);
  const contractNietVerboden = !verbodenContracten.includes(genormaliseerdEindContract);
  const sleutelBiedingenAanwezig = vereisteSleutelBiedingen.every((sleutelBod) =>
    genormaliseerdBiedverloop.includes(sleutelBod),
  );

  const onbedoeldeFallbacks = stappen
    .filter((s) => s.isOnbedoeldeFallback)
    .map((s) => `${s.speler}:${s.bodPbn}(${s.regelId})`);

  const geslaagd =
    contractAcceptabel && contractNietVerboden && sleutelBiedingenAanwezig;

  return {
    id: deal.id,
    categorie: deal.categorie,
    bron: deal.bron,
    systeemId,
    systeemLabel,
    verwachtContracten,
    verbodenContracten,
    vereisteSleutelBiedingen,
    gebodenContract: genormaliseerdEindContract,
    leider,
    biedverloop: biedverloopPbn,
    regelIds,
    stappen,
    onbedoeldeFallbacks,
    heeftFallback: onbedoeldeFallbacks.length > 0,
    contractAcceptabel,
    contractNietVerboden,
    sleutelBiedingenAanwezig,
    geslaagd,
  };
}

/**
 * Voert de benchmark uit over alle opgegeven deals voor één biedsysteem
 * en aggregeert totaal- en categoriescores.
 */
export function draaiBiedBenchmark(
  deals: readonly BenchmarkDeal[],
  systeemOfId: string | BiedSysteem,
): BenchmarkSysteemRapport {
  const { systeemId, systeemLabel } = resolveBenchmarkSysteem(systeemOfId);
  const resultaten = deals.map((deal) => simuleerBenchmarkDeal(deal, systeemOfId));

  const perCategorie: Record<string, BenchmarkCategorieScore> = {};
  for (const res of resultaten) {
    if (!perCategorie[res.categorie]) {
      perCategorie[res.categorie] = {
        categorie: res.categorie,
        totaal: 0,
        geslaagd: 0,
        gefaald: 0,
        percentage: 0,
        metOnbedoeldeFallback: 0,
      };
    }
    const cat = perCategorie[res.categorie];
    cat.totaal += 1;
    if (res.geslaagd) {
      cat.geslaagd += 1;
    } else {
      cat.gefaald += 1;
    }
    if (res.heeftFallback) {
      cat.metOnbedoeldeFallback += 1;
    }
  }

  for (const cat of Object.values(perCategorie)) {
    cat.percentage =
      cat.totaal > 0 ? Math.round((cat.geslaagd / cat.totaal) * 1000) / 10 : 0;
  }

  const totaalSpellen = resultaten.length;
  const geslaagdAantal = resultaten.filter((r) => r.geslaagd).length;
  const gefaaldAantal = totaalSpellen - geslaagdAantal;
  const slagingsPercentage =
    totaalSpellen > 0
      ? Math.round((geslaagdAantal / totaalSpellen) * 1000) / 10
      : 0;
  const aantalMetOnbedoeldeFallback = resultaten.filter((r) => r.heeftFallback).length;
  const gefaaldeSpellen = resultaten.filter((r) => !r.geslaagd);

  return {
    systeemId,
    systeemLabel,
    totaalSpellen,
    geslaagdAantal,
    gefaaldAantal,
    slagingsPercentage,
    aantalMetOnbedoeldeFallback,
    perCategorie,
    resultaten,
    gefaaldeSpellen,
  };
}

/**
 * Formatteert één of meerdere systeemrapporten tot een overzichtelijk console-rapport
 * met samenvattingstabel, categorie-uitsplitsing en gefaalde spellen.
 */
export function formatteerBiedBenchmarkRapport(
  rapporten: readonly BenchmarkSysteemRapport[],
): string {
  const lijnen: string[] = [];

  lijnen.push('================================================================================');
  lijnen.push(' MYBRIDGE BIED-BENCHMARK NULMETING (test/fixtures/bidding-benchmark-100.json)');
  lijnen.push('================================================================================');
  lijnen.push('');

  // 1. Totaaloverzicht per biedsysteem
  lijnen.push('1. TOTAALSCORE PER BIEDSYSTEEM');
  lijnen.push('--------------------------------------------------------------------------------');
  lijnen.push(
    `${'Biedsysteem'.padEnd(28)} | ${'Geslaagd'.padStart(10)} | ${'Score %'.padStart(8)} | ${'Onbedoelde fallbacks'.padStart(20)}`,
  );
  lijnen.push('--------------------------------------------------------------------------------');
  for (const r of rapporten) {
    const geslaagdStr = `${r.geslaagdAantal}/${r.totaalSpellen}`;
    const pctStr = `${r.slagingsPercentage.toFixed(1)}%`;
    const fbStr = `${r.aantalMetOnbedoeldeFallback}`;
    lijnen.push(
      `${r.systeemLabel.padEnd(28)} | ${geslaagdStr.padStart(10)} | ${pctStr.padStart(8)} | ${fbStr.padStart(20)}`,
    );
  }
  lijnen.push('--------------------------------------------------------------------------------');
  lijnen.push('');

  // 2. Uitsplitsing per categorie
  for (const r of rapporten) {
    lijnen.push(`2. SCORE PER CATEGORIE — ${r.systeemLabel} (${r.systeemId})`);
    lijnen.push('--------------------------------------------------------------------------------');
    lijnen.push(
      `${'Categorie'.padEnd(18)} | ${'Geslaagd'.padStart(10)} | ${'Gefaald'.padStart(8)} | ${'Score %'.padStart(8)} | ${'Fallbacks'.padStart(10)}`,
    );
    lijnen.push('--------------------------------------------------------------------------------');

    const categorieen = Object.values(r.perCategorie).sort(
      (a, b) => b.percentage - a.percentage || a.categorie.localeCompare(b.categorie),
    );
    for (const cat of categorieen) {
      const gesl = `${cat.geslaagd}/${cat.totaal}`;
      const gef = `${cat.gefaald}`;
      const pct = `${cat.percentage.toFixed(1)}%`;
      const fb = `${cat.metOnbedoeldeFallback}`;
      lijnen.push(
        `${cat.categorie.padEnd(18)} | ${gesl.padStart(10)} | ${gef.padStart(8)} | ${pct.padStart(8)} | ${fb.padStart(10)}`,
      );
    }
    lijnen.push('--------------------------------------------------------------------------------');
    lijnen.push('');
  }

  // 3. Lijst van gefaalde spellen per systeem
  for (const r of rapporten) {
    lijnen.push(
      `3. GEFAALDE SPELLEN — ${r.systeemLabel} (${r.gefaaldeSpellen.length} van ${r.totaalSpellen})`,
    );
    lijnen.push('--------------------------------------------------------------------------------');
    for (const f of r.gefaaldeSpellen) {
      const verwachtStr = f.verwachtContracten.join('/');
      const nietPasStappen = f.stappen
        .filter((s) => s.bodPbn !== 'Pass' || s.isOnbedoeldeFallback)
        .map((s) => `${s.speler}:${s.bodPbn}[${s.regelId}]`)
        .join(' -> ');
      const fallbackTag = f.heeftFallback
        ? ` | FALLBACK: ${f.onbedoeldeFallbacks.join(', ')}`
        : '';
      lijnen.push(
        `- ${f.id} [${f.categorie.padEnd(11)}] Verwacht: ${verwachtStr.padEnd(6)} | Geboden: ${f.gebodenContract.padEnd(6)} | Veiling: ${f.biedverloop.join('-')}${fallbackTag}`,
      );
      if (nietPasStappen) {
        lijnen.push(`    Regels: ${nietPasStappen}`);
      }
    }
    lijnen.push('');
  }

  return lijnen.join('\n');
}
