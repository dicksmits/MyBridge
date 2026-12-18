/**
 * WBF Laws of Duplicate Bridge 2017 — Claim & Concession Engine
 *
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * // Law 69 (Concession of Tricks): A concession is an agreement to give remaining tricks to opponents.
 * // Law 70 (Contested Claim): Contested claims are ruled objectively by the DDS arbiter.
 * // Law 71 (Concession Cancelled): Concessions made under clear misconception can be cancelled.
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';
import {
  buildCanonicalDdsPosition,
  type DdsPosition,
} from '../dds/canonicalDdsPosition';
import {
  solveCanonicalPosition,
  type CanonicalDdsSource,
  type CanonicalDdsStatus,
} from '../dds/canonicalDdsSolver';
import type { PartialSlagKaart } from '../exactPartialDds';
import { getLoadedDdsWasmModuleSync } from '../wasm/ddsLoader';
import type { OndersteundeTaal } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';

export type RobotClaimRedenCode =
  | 'top_winners_no_trump'
  | 'top_winners_trump_control'
  | 'concession';

export interface DdsSolverGuardrailOpties {
  huidigeSlag?: PartialSlagKaart[];
  maxSteps?: number;
  maxDurationMs?: number;
}

export interface ClaimVerzoek {
  claimendeSpeler: Speler; // 'north' | 'south' | 'east' | 'west'
  geclaimdeSlagen: number; // Aantal geclaimde resterende slagen (0 t/m R)
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie; // 'schoppen' | 'harten' | 'ruiten' | 'klaveren' | 'sans_atout'
  aanZet: Speler;
  resterendeHanden: Deal;
  huidigeSlag?: PartialSlagKaart[];
  maxSteps?: number;
  maxDurationMs?: number;
  redenCode?: RobotClaimRedenCode;
  topKaarten?: Kaart[];
  taal?: OndersteundeTaal;
}

export interface ClaimEvaluatieResultaat {
  isGoedgekeurd: boolean;
  claimendeSpeler: Speler;
  geclaimdeSlagen: number;
  geaccepteerdeSlagen: number;
  ddsGarandeertSlagen: number;
  resterendeSlagen?: number;
  toelichting: string;
  reden: 'watertight_claim' | 'insufficient_tricks' | 'concession_accepted';
  eindSlagenNs: number;
  eindSlagenEw: number;
  solverStatus?: CanonicalDdsStatus;
  ddsBron?: CanonicalDdsSource | 'quick-tricks' | 'guardrail-fallback';
}

const DEFAULT_MAX_STEPS = 250_000;
const DEFAULT_MAX_DURATION_MS = 400;
const FALLBACK_MAX_STEPS = 20_000;

const RANG_WAARDE: Record<string, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  T: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

function rangWaarde(rang: Rang | string): number {
  return RANG_WAARDE[rang] ?? 0;
}

const VOLGENDE_SPELER_MAP: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const SPELER_LIJST: readonly Speler[] = ['north', 'east', 'south', 'west'];

function isNsSpeler(speler: Speler): boolean {
  return speler === 'north' || speler === 'south';
}

function bepaalSlagWinnaarLocal(
  slag: { speler: Speler; kaart: Kaart }[],
  troef: Denominatie
): Speler {
  const voorgespeeldeKleur = slag[0].kaart.kleur;
  let beste = slag[0];

  for (let i = 1; i < slag.length; i++) {
    const kandidaat = slag[i];
    const besteIsTroef = troef !== 'sans_atout' && beste.kaart.kleur === troef;
    const kandidaatIsTroef = troef !== 'sans_atout' && kandidaat.kaart.kleur === troef;

    if (kandidaatIsTroef && !besteIsTroef) {
      beste = kandidaat;
    } else if (kandidaatIsTroef && besteIsTroef) {
      if (rangWaarde(kandidaat.kaart.rang) > rangWaarde(beste.kaart.rang)) {
        beste = kandidaat;
      }
    } else if (!besteIsTroef && kandidaat.kaart.kleur === voorgespeeldeKleur) {
      if (rangWaarde(kandidaat.kaart.rang) > rangWaarde(beste.kaart.rang)) {
        beste = kandidaat;
      }
    }
  }

  return beste.speler;
}

function geefLegaleKaartenLocal(hand: Kaart[], voorgespeeldeKleur?: Kleur): Kaart[] {
  if (!voorgespeeldeKleur) return hand;
  const bekennend = hand.filter((k) => k.kleur === voorgespeeldeKleur);
  return bekennend.length > 0 ? bekennend : hand;
}

function maakTranspositieSleutel(
  handen: Record<Speler, Kaart[]>,
  curSlag: { speler: Speler; kaart: Kaart }[],
  curAanZet: Speler
): string {
  const handDeel = SPELER_LIJST.map((sp) =>
    [...handen[sp]]
      .map((c) => `${c.kleur[0]}${rangWaarde(c.rang)}`)
      .sort()
      .join(',')
  ).join('|');
  const slagDeel = curSlag
    .map((s) => `${s.speler[0]}:${s.kaart.kleur[0]}${rangWaarde(s.kaart.rang)}`)
    .join(',');
  return `${curAanZet[0]}#${slagDeel}#${handDeel}`;
}

/**
 * Waterdichte O(1) Quick-Tricks ondergrens voor de speler aan slag (`huidigeSlag.length === 0`).
 * Gebruikt uitsluitend onbetwistbare topslagen van bovenaf zonder aannames over het verborgen
 * zitsel tussen beide tegenstanders (`oppTotalLen` i.p.v. feitelijke verdeling):
 * - Fase 1: zijkleur-toppers zolang niemand kan aftroeven en partner niet overneemt.
 * - Fase 2: troef-toppers (incl. lengteslagen pas nadat ALLE vijandelijke troeven getrokken zijn).
 * - Fase 3: overige zijkleur-toppers/lengteslagen indien alle vijandelijke troeven in Fase 2 getrokken zijn.
 */
function berekenDirecteQuickTricksVoorSpeler(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler
): number {
  const myHand = handen[aanZet] ?? [];
  const R = myHand.length;
  if (R === 0) return 0;

  const opp1 = VOLGENDE_SPELER_MAP[aanZet];
  const partner = VOLGENDE_SPELER_MAP[opp1];
  const opp2 = VOLGENDE_SPELER_MAP[partner];

  const ranksDesc = (sp: Speler, kleur: Kleur): number[] =>
    (handen[sp] ?? [])
      .filter((k) => k.kleur === kleur)
      .map((k) => rangWaarde(k.rang))
      .sort((a, b) => b - a);

  const opp1TrumpLen = troef === 'sans_atout' ? 0 : ranksDesc(opp1, troef).length;
  const opp2TrumpLen = troef === 'sans_atout' ? 0 : ranksDesc(opp2, troef).length;
  const hasOppTrumps = opp1TrumpLen + opp2TrumpLen > 0;

  let totaal = 0;
  const fase1Gebruikt: Partial<Record<Kleur, number>> = {};

  // Fase 1: Directe zijkleur-winnaars die bij géén enkel verborgen zitsel afgetroefd kunnen worden
  for (const kleur of ALLE_KLEUREN) {
    if (kleur === troef) continue;
    const myRanks = ranksDesc(aanZet, kleur);
    if (myRanks.length === 0) continue;

    const pRanks = ranksDesc(partner, kleur);
    const pMax = pRanks.length > 0 ? pRanks[0] : 0;
    const o1Ranks = ranksDesc(opp1, kleur);
    const o2Ranks = ranksDesc(opp2, kleur);
    const maxOpp = Math.max(o1Ranks[0] ?? 0, o2Ranks[0] ?? 0);
    const oppTotalLen = o1Ranks.length + o2Ranks.length;
    // Duiventilprincipe: zelfs bij de meest scheve verdeling houdt elke tegenstander minstens (oppTotalLen - R) kaarten
    const gegarandeerdeOppMinLen = Math.max(0, oppTotalLen - R);

    let count = 0;
    for (let i = 0; i < myRanks.length; i++) {
      if (myRanks[i] <= pMax) break;
      const oppSafe = hasOppTrumps
        ? i < gegarandeerdeOppMinLen && i < pRanks.length && myRanks[i] > maxOpp
        : myRanks[i] > maxOpp || i >= oppTotalLen;
      if (!oppSafe) break;
      count += 1;
    }
    fase1Gebruikt[kleur] = count;
    totaal += count;
  }

  // Fase 2: Troefslagen & uittrekken van ALLE vijandelijke troeven (worst-case alles bij één tegenstander)
  let enemyTrumpsCleared = !hasOppTrumps;
  if (troef !== 'sans_atout') {
    const myTrumps = ranksDesc(aanZet, troef);
    const pTrumps = ranksDesc(partner, troef);
    const pMaxTrump = pTrumps.length > 0 ? pTrumps[0] : 0;
    const o1Trumps = ranksDesc(opp1, troef);
    const o2Trumps = ranksDesc(opp2, troef);
    const maxOppTrump = Math.max(o1Trumps[0] ?? 0, o2Trumps[0] ?? 0);
    const oppTotalTrumpLen = o1Trumps.length + o2Trumps.length;

    let abovePartnerCount = 0;
    for (const r of myTrumps) {
      if (r > pMaxTrump) abovePartnerCount += 1;
    }
    const partnerClearsOnTopTrumps = abovePartnerCount >= pTrumps.length;

    let trumpTricks = 0;
    for (let i = 0; i < myTrumps.length; i++) {
      const beatsOpp = myTrumps[i] > maxOppTrump || i >= oppTotalTrumpLen;
      if (!beatsOpp) break;
      const keepsLead = myTrumps[i] > pMaxTrump || partnerClearsOnTopTrumps;
      if (!keepsLead) break;
      trumpTricks += 1;
    }
    totaal += trumpTricks;
    if (trumpTricks >= oppTotalTrumpLen) {
      enemyTrumpsCleared = true;
    }
  }

  // Fase 3: Resterende zijkleur-winnaars nadat alle vijandelijke troeven gegarandeerd getrokken zijn
  if (troef !== 'sans_atout' && hasOppTrumps && enemyTrumpsCleared) {
    for (const kleur of ALLE_KLEUREN) {
      if (kleur === troef) continue;
      const startIdx = fase1Gebruikt[kleur] ?? 0;
      const myRanks = ranksDesc(aanZet, kleur);
      if (startIdx >= myRanks.length) continue;

      const pRanks = ranksDesc(partner, kleur);
      const pMax = pRanks.length > 0 ? pRanks[0] : 0;
      const o1Ranks = ranksDesc(opp1, kleur);
      const o2Ranks = ranksDesc(opp2, kleur);
      const maxOpp = Math.max(o1Ranks[0] ?? 0, o2Ranks[0] ?? 0);
      const oppTotalLen = o1Ranks.length + o2Ranks.length;

      for (let i = startIdx; i < myRanks.length; i++) {
        if (myRanks[i] <= pMax) break;
        if (myRanks[i] <= maxOpp && i < oppTotalLen) break;
        totaal += 1;
      }
    }
  }

  // Fase 4: Waterdichte O(R) cross-ruff & vrije-troef simulatie wanneer tegenpartij 0 troeven over heeft.
  // Gebruikt uitsluitend geaggregeerde maxOpp / oppTotalLen over beide tegenstanders (geen "Glazen Bol").
  if (troef !== 'sans_atout' && !hasOppTrumps) {
    const crossRuffTotaal = berekenVrijeTroefCrossRuffQuickTricks(
      handen,
      troef,
      aanZet,
      partner,
      opp1,
      opp2,
      R
    );
    if (crossRuffTotaal > totaal) {
      totaal = crossRuffTotaal;
    }
  }

  return Math.min(R, totaal);
}

/**
 * Waterdichte O(R) simulatie voor troefcontracten waarbij beide tegenstanders 0 troeven over hebben.
 * Telt uitsluitend 100% gegarandeerde slagen via een deterministische legale speelvolgorde
 * (zijkleur-toppers incasseren om renonces vrij te spelen, kruistroeven tussen beide handen en
 * resterende vrije troeven incasseren), zonder enige aanname over het verborgen zitsel tussen opp1/opp2.
 * // Law 44C (Lead to a Trick), Law 44D (Subsequent Play to a Trick), Law 68A (Claim of Tricks)
 */
function berekenVrijeTroefCrossRuffQuickTricks(
  handen: Deal,
  troef: Kleur,
  aanZet: Speler,
  partner: Speler,
  opp1: Speler,
  opp2: Speler,
  R: number
): number {
  const maakHandPerKleur = (sp: Speler): Record<Kleur, number[]> => {
    const res: Record<Kleur, number[]> = {
      [Kleur.Schoppen]: [],
      [Kleur.Harten]: [],
      [Kleur.Ruiten]: [],
      [Kleur.Klaveren]: [],
    };
    for (const k of handen[sp] ?? []) {
      res[k.kleur].push(rangWaarde(k.rang));
    }
    for (const kl of ALLE_KLEUREN) {
      res[kl].sort((a, b) => b - a);
    }
    return res;
  };

  const handA = maakHandPerKleur(aanZet);
  const handB = maakHandPerKleur(partner);

  const oppMax: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };
  const oppTotalLen: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };
  const gespeeldeRonden: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };

  for (const sp of [opp1, opp2]) {
    for (const k of handen[sp] ?? []) {
      const rv = rangWaarde(k.rang);
      if (rv > oppMax[k.kleur]) oppMax[k.kleur] = rv;
      oppTotalLen[k.kleur] += 1;
    }
  }

  const kiesNietTroefAfgift = (
    afgooiHand: Record<Kleur, number[]>,
    leiderHand: Record<Kleur, number[]>
  ): Kleur | null => {
    // Voorkeur: gooi af uit een kleur waar de partner nog kaarten heeft (behoudt introef-entrees)
    for (const kl of ALLE_KLEUREN) {
      if (kl === troef) continue;
      if (afgooiHand[kl].length > 0 && leiderHand[kl].length > 0) {
        return kl;
      }
    }
    // Anders: gooi af uit de langste overige zijkleur
    let beste: Kleur | null = null;
    let maxLen = 0;
    for (const kl of ALLE_KLEUREN) {
      if (kl === troef) continue;
      if (afgooiHand[kl].length > maxLen) {
        maxLen = afgooiHand[kl].length;
        beste = kl;
      }
    }
    return beste;
  };

  let curIsA = true;
  let tricks = 0;

  while (tricks < R) {
    const cur = curIsA ? handA : handB;
    const other = curIsA ? handB : handA;
    let voortgang = false;

    // 1. Incasseer onbetwistbare zijkleur-toppers waarbij partner kleur bekent met een lagere kaart
    //    (maakt tevens partner renonce in die kleur voor kruistroeven in stap 2).
    let stripGedaan = true;
    while (stripGedaan && tricks < R) {
      stripGedaan = false;
      for (const kl of ALLE_KLEUREN) {
        if (kl === troef) continue;
        const cArr = cur[kl];
        const oArr = other[kl];
        if (cArr.length === 0 || oArr.length === 0) continue;
        const topCur = cArr[0];
        const laagOther = oArr[oArr.length - 1];
        const verslaatTegenstanders =
          topCur > oppMax[kl] || gespeeldeRonden[kl] >= oppTotalLen[kl];
        if (verslaatTegenstanders && topCur > laagOther) {
          cArr.shift();
          oArr.pop();
          gespeeldeRonden[kl] += 1;
          tricks += 1;
          stripGedaan = true;
          voortgang = true;
          break;
        }
      }
    }

    if (tricks >= R) break;

    // 2. Incasseer onbetwistbare zijkleur-toppers waarbij partner renonce is en veilig een zijkleur kan afgooien
    //    (voorkomt dat een vrije zijwinnaar eerst wordt ingetroefd voordat een verliezer erop weg kan).
    let topMetAfgooi = false;
    for (const kl of ALLE_KLEUREN) {
      if (kl === troef) continue;
      const cArr = cur[kl];
      if (cArr.length === 0 || other[kl].length > 0) continue;
      const topCur = cArr[0];
      const verslaatTegenstanders =
        topCur > oppMax[kl] || gespeeldeRonden[kl] >= oppTotalLen[kl];
      if (!verslaatTegenstanders) continue;
      const afgooiKleur = kiesNietTroefAfgift(other, cur);
      if (afgooiKleur !== null) {
        cArr.shift();
        other[afgooiKleur].pop();
        gespeeldeRonden[kl] += 1;
        tricks += 1;
        topMetAfgooi = true;
        voortgang = true;
        break;
      }
    }
    if (topMetAfgooi) continue;

    // 3. Kruistroef: speel een zijkleur waarin partner renonce is en nog troef bezit (0 vijandelijke troeven!).
    if (other[troef].length > 0) {
      let ruffKleur: Kleur | null = null;
      for (const kl of ALLE_KLEUREN) {
        if (kl === troef) continue;
        if (cur[kl].length > 0 && other[kl].length === 0) {
          ruffKleur = kl;
          break;
        }
      }
      if (ruffKleur !== null) {
        cur[ruffKleur].pop();
        other[troef].pop();
        gespeeldeRonden[ruffKleur] += 1;
        tricks += 1;
        curIsA = !curIsA;
        continue;
      }
    }

    // 3b. Troef-oversteek naar partner wanneer partner een onbetwistbare zijkleur-topper bezit
    //     waarop cur een verliezer kan afgooien of lager kan bekennen (0 vijandelijke troeven!).
    const cTrumps = cur[troef];
    const oTrumps = other[troef];
    if (
      cTrumps.length > 0 &&
      oTrumps.length > 0 &&
      cTrumps[cTrumps.length - 1] < oTrumps[0]
    ) {
      const partnerHeeftZijMeester = ALLE_KLEUREN.some((kl) => {
        if (kl === troef) return false;
        const oArr = other[kl];
        if (oArr.length === 0) return false;
        const topOther = oArr[0];
        const verslaatTegenstanders =
          topOther > oppMax[kl] || gespeeldeRonden[kl] >= oppTotalLen[kl];
        if (!verslaatTegenstanders) return false;
        if (cur[kl].length > 0) {
          return topOther > cur[kl][cur[kl].length - 1];
        }
        return kiesNietTroefAfgift(cur, other) !== null;
      });
      if (partnerHeeftZijMeester) {
        cTrumps.pop();
        oTrumps.shift();
        tricks += 1;
        curIsA = !curIsA;
        continue;
      }
    }

    // 4. Incasseer resterende vrije troeven van de hand aan slag.
    if (cTrumps.length > 0) {
      if (oTrumps.length === 0) {
        // Partner heeft geen troeven meer: elke resterende troef van cur is 100% zeker (0 vijandelijke troeven)
        tricks = Math.min(R, tricks + cTrumps.length);
        cTrumps.length = 0;
        break;
      }
      const hoogCur = cTrumps[0];
      const laagOther = oTrumps[oTrumps.length - 1];
      if (hoogCur > laagOther) {
        cTrumps.shift();
        oTrumps.pop();
        tricks += 1;
        voortgang = true;
        continue;
      } else {
        // Partner moet overnemen met zijn laagste troef -> slagwinst + slag gaat naar partner
        cTrumps.pop();
        oTrumps.pop();
        tricks += 1;
        curIsA = !curIsA;
        continue;
      }
    }

    if (!voortgang) break;
  }

  return Math.min(R, tricks);
}

/**
 * Beveiligde fallback-solver met transposition-table (`visited`), iteratielimiet (`maxSteps`)
 * en wandklok-timeout (`maxDurationMs`) voor afwijkende/ongelijke testdeals.
 */
function solveMetGuardrails(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler,
  huidigeSlag: PartialSlagKaart[],
  maxSteps: number,
  maxDurationMs: number
): { nsSlagen: number; aborted: boolean; nodesBezocht: number } {
  const startMs = Date.now();
  let steps = 0;
  let aborted = false;
  const visited = new Map<string, { flag: 0 | 1 | 2; val: number }>();

  function solve(
    curHanden: Record<Speler, Kaart[]>,
    curAanZet: Speler,
    curSlag: { speler: Speler; kaart: Kaart }[],
    alpha: number,
    beta: number
  ): number {
    if (aborted) return 0;
    steps += 1;
    if (steps > maxSteps || ((steps & 255) === 0 && Date.now() - startMs > maxDurationMs)) {
      aborted = true;
      return 0;
    }

    if (curSlag.length === 4) {
      const winnaar = bepaalSlagWinnaarLocal(curSlag, troef);
      const nsPunt = isNsSpeler(winnaar) ? 1 : 0;
      const isLeeg =
        curHanden.north.length === 0 &&
        curHanden.east.length === 0 &&
        curHanden.south.length === 0 &&
        curHanden.west.length === 0;

      if (isLeeg) {
        return nsPunt;
      }

      return nsPunt + solve(curHanden, winnaar, [], alpha - nsPunt, beta - nsPunt);
    }

    const origAlpha = alpha;
    const origBeta = beta;
    const ttKey = maakTranspositieSleutel(curHanden, curSlag, curAanZet);
    const cached = visited.get(ttKey);
    if (cached !== undefined) {
      if (cached.flag === 0) return cached.val;
      if (cached.flag === 1 && cached.val > alpha) alpha = cached.val;
      else if (cached.flag === 2 && cached.val < beta) beta = cached.val;
      if (alpha >= beta) return cached.val;
    }

    const voorgespeeldeKleur = curSlag.length > 0 ? curSlag[0].kaart.kleur : undefined;
    const hand = curHanden[curAanZet] ?? [];
    const legaleKaarten = geefLegaleKaartenLocal(hand, voorgespeeldeKleur);

    if (legaleKaarten.length === 0) {
      return 0;
    }

    const isNs = isNsSpeler(curAanZet);
    let bestVal = isNs ? alpha : beta;

    if (isNs) {
      for (const k of legaleKaarten) {
        const nextHanden: Record<Speler, Kaart[]> = {
          north: curAanZet === 'north' ? hand.filter((c) => c !== k) : curHanden.north,
          east: curAanZet === 'east' ? hand.filter((c) => c !== k) : curHanden.east,
          south: curAanZet === 'south' ? hand.filter((c) => c !== k) : curHanden.south,
          west: curAanZet === 'west' ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          bestVal,
          beta
        );
        if (aborted) return 0;
        if (val > bestVal) bestVal = val;
        if (bestVal >= beta) break;
      }
    } else {
      for (const k of legaleKaarten) {
        const nextHanden: Record<Speler, Kaart[]> = {
          north: curAanZet === 'north' ? hand.filter((c) => c !== k) : curHanden.north,
          east: curAanZet === 'east' ? hand.filter((c) => c !== k) : curHanden.east,
          south: curAanZet === 'south' ? hand.filter((c) => c !== k) : curHanden.south,
          west: curAanZet === 'west' ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          alpha,
          bestVal
        );
        if (aborted) return 0;
        if (val < bestVal) bestVal = val;
        if (bestVal <= alpha) break;
      }
    }

    if (!aborted && visited.size < 50_000) {
      const flag: 0 | 1 | 2 = bestVal <= origAlpha ? 2 : bestVal >= origBeta ? 1 : 0;
      visited.set(ttKey, { flag, val: bestVal });
    }

    return bestVal;
  }

  const maxSlagen = Math.max(
    (handen.north ?? []).length,
    (handen.east ?? []).length,
    (handen.south ?? []).length,
    (handen.west ?? []).length
  );
  const nsSlagen = solve(handen, aanZet, [...huidigeSlag], -1, maxSlagen + 1);
  return { nsSlagen: aborted ? 0 : Math.max(0, nsSlagen), aborted, nodesBezocht: steps };
}

function berekenExacteDoubleDummyStatus(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler,
  opties?: DdsSolverGuardrailOpties
): {
  nsSlagen: number;
  resterendeSlagen: number;
  aborted: boolean;
  nodesBezocht: number;
  status: CanonicalDdsStatus;
  source: CanonicalDdsSource | 'quick-tricks' | 'guardrail-fallback';
} {
  const huidigeSlag = opties?.huidigeSlag ?? [];
  const maxSteps = Math.max(1, opties?.maxSteps ?? DEFAULT_MAX_STEPS);
  const maxDurationMs = Math.max(1, opties?.maxDurationMs ?? DEFAULT_MAX_DURATION_MS);
  const wasmLoaded = getLoadedDdsWasmModuleSync() !== null;

  const rNorth = (handen.north ?? []).length;
  const rEast = (handen.east ?? []).length;
  const rSouth = (handen.south ?? []).length;
  const rWest = (handen.west ?? []).length;

  if (rNorth === 0 && rEast === 0 && rSouth === 0 && rWest === 0 && huidigeSlag.length === 0) {
    return {
      nsSlagen: 0,
      resterendeSlagen: 0,
      aborted: false,
      nodesBezocht: 0,
      status: 'exact',
      source: wasmLoaded ? 'wasm-solve-plays' : 'ts-exact-partial',
    };
  }

  let canonicalPos: DdsPosition | null = null;
  try {
    canonicalPos = buildCanonicalDdsPosition({
      deal: handen,
      troef,
      declarer: aanZet,
      aanZet,
      huidigeSlag,
    });
  } catch {
    canonicalPos = null;
  }

  // Snelle O(1) controle als WASM nog niet geladen is en speler aan zet alle resterende slagen wint
  if (
    !wasmLoaded &&
    huidigeSlag.length === 0 &&
    rNorth === rEast &&
    rNorth === rSouth &&
    rNorth === rWest &&
    rNorth > 0
  ) {
    const qt = berekenDirecteQuickTricksVoorSpeler(handen, troef, aanZet);
    if (qt === rNorth) {
      return {
        nsSlagen: isNsSpeler(aanZet) ? rNorth : 0,
        resterendeSlagen: rNorth,
        aborted: false,
        nodesBezocht: 1,
        status: 'exact',
        source: 'quick-tricks',
      };
    }
  }

  // Canonieke solver-pipeline (Bo Haglund WASM SolveBoard primair, TS-eindspel fallback)
  if (canonicalPos !== null) {
    const solveRes = solveCanonicalPosition(canonicalPos, {
      preferWasm: true,
      allowTsFallback: true,
      maxNodes: maxSteps,
    });
    if (solveRes.status === 'exact' && solveRes.nsSlagen !== null) {
      return {
        nsSlagen: solveRes.nsSlagen,
        resterendeSlagen: solveRes.resterendeSlagen,
        aborted: false,
        nodesBezocht: solveRes.nodesBezocht,
        status: 'exact',
        source: solveRes.source,
      };
    }
    return {
      nsSlagen: 0,
      resterendeSlagen: canonicalPos.resterendeSlagen,
      aborted: true,
      nodesBezocht: maxSteps,
      status: 'incomplete',
      source: 'ts-incomplete',
    };
  }

  // Alleen voor kleine synthetische testdeals met ongelijke handlengtes: begrensde fallback
  const totaalKaarten = rNorth + rEast + rSouth + rWest;
  if (totaalKaarten > 20) {
    return {
      nsSlagen: 0,
      resterendeSlagen: Math.max(rNorth, rSouth, rEast, rWest),
      aborted: true,
      nodesBezocht: 0,
      status: 'incomplete',
      source: 'ts-incomplete',
    };
  }

  const fallback = solveMetGuardrails(
    handen,
    troef,
    aanZet,
    huidigeSlag,
    Math.min(maxSteps, FALLBACK_MAX_STEPS),
    maxDurationMs
  );
  return {
    nsSlagen: fallback.nsSlagen,
    resterendeSlagen: Math.max(rNorth, rSouth, rEast, rWest),
    aborted: fallback.aborted,
    nodesBezocht: fallback.nodesBezocht,
    status: fallback.aborted ? 'incomplete' : 'exact',
    source: fallback.aborted ? 'ts-incomplete' : 'guardrail-fallback',
  };
}

/**
 * Exacte Double Dummy Solver voor R resterende slagen (gebruikt de geoptimaliseerde
 * bitmask/TT-DDS in één O(1)-aanroep met harde maxSteps/timeout-guardrails).
 * Berekent het exacte aantal resterende slagen dat Noord-Zuid kan garanderen.
 */
export function berekenExacteDoubleDummySlagen(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler,
  opties?: DdsSolverGuardrailOpties
): number {
  return berekenExacteDoubleDummyStatus(handen, troef, aanZet, opties).nsSlagen;
}

/**
 * Berekent het aantal gegarandeerde slagen voor 'NS' of 'EW' op een partiële deal.
 */
export function berekenGarandeerdeSlagen(
  resterendeHanden: Deal,
  troef: Denominatie,
  claimendePartij: 'NS' | 'EW',
  aanZet: Speler = 'north',
  opties?: DdsSolverGuardrailOpties
): number {
  const status = berekenExacteDoubleDummyStatus(resterendeHanden, troef, aanZet, opties);
  if (status.aborted || status.resterendeSlagen === 0) return 0;
  return claimendePartij === 'NS'
    ? status.nsSlagen
    : status.resterendeSlagen - status.nsSlagen;
}

/**
 * Formatteert de scheidsrechter-toelichting van een claim/concessie in NL, EN of FR.
 * Behoudt de canonieke Nederlandse teksten wanneer taal === 'nl'.
 * // Law 68A (Claim of Tricks), Law 69 (Concession of Tricks), Law 70 (Contested Claim)
 */
export function formatClaimToelichting(
  resultaat: Pick<
    ClaimEvaluatieResultaat,
    'claimendeSpeler' | 'geclaimdeSlagen' | 'ddsGarandeertSlagen' | 'reden'
  >,
  resterendeSlagen: number,
  taal: OndersteundeTaal = 'nl'
): string {
  const { claimendeSpeler, geclaimdeSlagen, ddsGarandeertSlagen, reden } = resultaat;
  const R = Math.max(0, resterendeSlagen);
  const isNs = isNsSpeler(claimendeSpeler);

  if (reden === 'concession_accepted') {
    if (taal === 'en') {
      const spelerEn = formatWindrichting(claimendeSpeler, 'en', { volledig: true });
      return `Concession accepted (Law 69): ${spelerEn} concedes all ${R} remaining tricks to the opponents.`;
    }
    if (taal === 'fr') {
      const spelerFr = formatWindrichting(claimendeSpeler, 'fr', { volledig: true });
      return `Concession acceptée (Law 69) : ${spelerFr} concède toutes les ${R} levées restantes au camp adverse.`;
    }
    return `Concessie geaccepteerd (Law 69): Speler ${claimendeSpeler.toUpperCase()} staat alle resterende ${R} slagen af aan de tegenpartij.`;
  }

  if (geclaimdeSlagen > R) {
    if (taal === 'en') {
      return `Claim rejected (Law 70): A maximum of ${R} remaining tricks can be claimed.`;
    }
    if (taal === 'fr') {
      return `Tablée refusée (Law 70) : Il est impossible de tabler plus de ${R} levées restantes.`;
    }
    return `Claim afgewezen (Law 70): Er kunnen maximaal ${R} resterende slagen worden geclaimd.`;
  }

  if (reden === 'watertight_claim') {
    if (taal === 'en') {
      const partijEn = isNs ? 'NS' : 'EW';
      return `Claim approved (Law 68A/70): DDS arbiter confirms that ${partijEn} is guaranteed at least ${geclaimdeSlagen} of the ${R} remaining tricks.`;
    }
    if (taal === 'fr') {
      const partijFr = isNs ? 'NS' : 'EO';
      return `Tablée acceptée (Law 68A/70) : L'arbitre DDS confirme que ${partijFr} s'assure au moins ${geclaimdeSlagen} des ${R} levées restantes.`;
    }
    const claimendePartij = isNs ? 'NS' : 'EW';
    return `Claim goedgekeurd (Law 68A/70): DDS-scheidsrechter bevestigt dat ${claimendePartij} gegarandeerd minstens ${geclaimdeSlagen} van de ${R} resterende slagen haalt.`;
  }

  const verdedigingSlagen = Math.max(0, R - ddsGarandeertSlagen);
  if (taal === 'en') {
    const partijEn = isNs ? 'NS' : 'EW';
    return `Claim rejected (Law 70): DDS arbiter determines that the defense can still win at least ${verdedigingSlagen} tricks with best play (${partijEn} wins at most ${ddsGarandeertSlagen} tricks).`;
  }
  if (taal === 'fr') {
    const partijFr = isNs ? 'NS' : 'EO';
    return `Tablée refusée (Law 70) : L'arbitre DDS établit que le flanc peut encore réaliser au moins ${verdedigingSlagen} levées avec la meilleure défense (${partijFr} réalise au maximum ${ddsGarandeertSlagen} levées).`;
  }
  const claimendePartij = isNs ? 'NS' : 'EW';
  return `Claim afgewezen (Law 70): DDS-scheidsrechter stelt vast dat de verdediging onder optimale tegenweer nog minstens ${verdedigingSlagen} slagen kan incasseren (${claimendePartij} haalt max ${ddsGarandeertSlagen} slagen).`;
}

/**
 * Beoordeelt een claim/concessie verzoek conform WBF Law 68-71.
 */
export function evalueerClaim(verzoek: ClaimVerzoek): ClaimEvaluatieResultaat {
  const {
    claimendeSpeler,
    geclaimdeSlagen,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
    huidigeSlag,
    maxSteps,
    maxDurationMs,
    taal = 'nl',
  } = verzoek;

  const isNs = isNsSpeler(claimendeSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';
  const heeftLopendeSlag = (huidigeSlag?.length ?? 0) > 0;
  const gespeeldInHuidigeSlagKeys = heeftLopendeSlag
    ? new Set(
        (huidigeSlag ?? []).map(
          (item) => `${item.kaart.kleur}:${rangWaarde(item.kaart.rang)}`
        )
      )
    : null;
  const resterendeHandenZonderSlag: Deal = gespeeldInHuidigeSlagKeys
    ? {
        north: (resterendeHanden.north ?? []).filter(
          (k) => !gespeeldInHuidigeSlagKeys.has(`${k.kleur}:${rangWaarde(k.rang)}`)
        ),
        east: (resterendeHanden.east ?? []).filter(
          (k) => !gespeeldInHuidigeSlagKeys.has(`${k.kleur}:${rangWaarde(k.rang)}`)
        ),
        south: (resterendeHanden.south ?? []).filter(
          (k) => !gespeeldInHuidigeSlagKeys.has(`${k.kleur}:${rangWaarde(k.rang)}`)
        ),
        west: (resterendeHanden.west ?? []).filter(
          (k) => !gespeeldInHuidigeSlagKeys.has(`${k.kleur}:${rangWaarde(k.rang)}`)
        ),
      }
    : resterendeHanden;

  const R = heeftLopendeSlag
    ? Math.max(
        (resterendeHandenZonderSlag[aanZet] ?? []).length,
        ...SPELER_LIJST.map((sp) => (resterendeHandenZonderSlag[sp] ?? []).length)
      )
    : (resterendeHanden[claimendeSpeler] ?? []).length;

  const wasmLoaded = getLoadedDdsWasmModuleSync() !== null;

  // Law 69: Concession of Tricks
  if (geclaimdeSlagen <= 0) {
    const eindNs = isNs ? reedsBehaaldeSlagen.ns : reedsBehaaldeSlagen.ns + R;
    const eindEw = isNs ? reedsBehaaldeSlagen.ew + R : reedsBehaaldeSlagen.ew;
    const baseResult = {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen: 0,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen: 0,
      resterendeSlagen: R,
      reden: 'concession_accepted' as const,
      eindSlagenNs: eindNs,
      eindSlagenEw: eindEw,
      solverStatus: 'exact' as CanonicalDdsStatus,
      ddsBron: (wasmLoaded ? 'wasm-solve-plays' : 'quick-tricks') as ClaimEvaluatieResultaat['ddsBron'],
    };
    return {
      ...baseResult,
      toelichting: formatClaimToelichting(baseResult, R, taal),
    };
  }

  if (geclaimdeSlagen > R) {
    const baseResult = {
      isGoedgekeurd: false,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen: R,
      resterendeSlagen: R,
      reden: 'insufficient_tricks' as const,
      eindSlagenNs: reedsBehaaldeSlagen.ns,
      eindSlagenEw: reedsBehaaldeSlagen.ew,
      solverStatus: 'exact' as CanonicalDdsStatus,
      ddsBron: (wasmLoaded ? 'wasm-solve-plays' : 'quick-tricks') as ClaimEvaluatieResultaat['ddsBron'],
    };
    return {
      ...baseResult,
      toelichting: formatClaimToelichting(baseResult, R, taal),
    };
  }

  // Law 68A / Law 70: O(1) quick-tricks ondergrens (alleen shortcut wanneer WASM niet geladen is)
  let quickTricksOndergrens = 0;
  if (!heeftLopendeSlag && isNsSpeler(aanZet) === isNs) {
    quickTricksOndergrens = berekenDirecteQuickTricksVoorSpeler(
      resterendeHandenZonderSlag,
      troef,
      aanZet
    );
    if (!wasmLoaded && quickTricksOndergrens >= geclaimdeSlagen) {
      const geaccepteerdeSlagen = geclaimdeSlagen;
      const nsBonus = isNs ? geaccepteerdeSlagen : R - geaccepteerdeSlagen;
      const ewBonus = isNs ? R - geaccepteerdeSlagen : geaccepteerdeSlagen;
      const baseResult = {
        isGoedgekeurd: true,
        claimendeSpeler,
        geclaimdeSlagen,
        geaccepteerdeSlagen,
        ddsGarandeertSlagen: quickTricksOndergrens,
        resterendeSlagen: R,
        reden: 'watertight_claim' as const,
        eindSlagenNs: reedsBehaaldeSlagen.ns + nsBonus,
        eindSlagenEw: reedsBehaaldeSlagen.ew + ewBonus,
        solverStatus: 'exact' as CanonicalDdsStatus,
        ddsBron: 'quick-tricks' as const,
      };
      return {
        ...baseResult,
        toelichting: formatClaimToelichting(baseResult, R, taal),
      };
    }
  }

  // Law 68A / Law 70: Directe canonieke DDS-verificatie (WASM primair, TS begrensd fallback)
  const startMs = Date.now();
  const maxStepsBudget = Math.max(1, maxSteps ?? DEFAULT_MAX_STEPS);
  const maxDurationBudget = Math.max(1, maxDurationMs ?? DEFAULT_MAX_DURATION_MS);

  const ddsStatus = berekenExacteDoubleDummyStatus(resterendeHandenZonderSlag, troef, aanZet, {
    huidigeSlag,
    maxSteps: maxStepsBudget,
    maxDurationMs: maxDurationBudget,
  });
  const ruweDdsSlagen =
    ddsStatus.aborted || ddsStatus.status === 'incomplete'
      ? 0
      : claimendePartij === 'NS'
        ? ddsStatus.nsSlagen
        : ddsStatus.resterendeSlagen - ddsStatus.nsSlagen;

  // Law 68A / Law 70: Anti-"Glazen Bol" vangnet — verwissel de twee vijandelijke handen om uit te
  // sluiten dat de claim leunt op een verborgen snit of ligging van tegenstanderskaarten.
  let ddsGarandeertSlagen = ruweDdsSlagen;
  let swapGeverifieerd = true;
  if (!ddsStatus.aborted && ddsStatus.status === 'exact' && geclaimdeSlagen <= ruweDdsSlagen) {
    const [opp1, opp2]: [Speler, Speler] = isNs ? ['east', 'west'] : ['north', 'south'];
    const opp1Hand = resterendeHandenZonderSlag[opp1] ?? [];
    const opp2Hand = resterendeHandenZonderSlag[opp2] ?? [];
    const resterendeSteps = maxStepsBudget - ddsStatus.nodesBezocht;
    const resterendeDurationMs = maxDurationBudget - (Date.now() - startMs);

    if (opp1Hand.length === opp2Hand.length) {
      if (wasmLoaded || (resterendeSteps > 0 && resterendeDurationMs > 0)) {
        const geswapteHanden: Deal = {
          ...resterendeHandenZonderSlag,
          [opp1]: opp2Hand,
          [opp2]: opp1Hand,
        };
        const geswapteStatus = berekenExacteDoubleDummyStatus(geswapteHanden, troef, aanZet, {
          huidigeSlag,
          maxSteps: Math.max(1, resterendeSteps),
          maxDurationMs: Math.max(1, resterendeDurationMs),
        });
        if (!geswapteStatus.aborted && geswapteStatus.status === 'exact') {
          const geswapteSlagen =
            claimendePartij === 'NS'
              ? geswapteStatus.nsSlagen
              : geswapteStatus.resterendeSlagen - geswapteStatus.nsSlagen;
          ddsGarandeertSlagen = Math.min(ruweDdsSlagen, geswapteSlagen);
        } else {
          swapGeverifieerd = false;
          ddsGarandeertSlagen = quickTricksOndergrens;
        }
      } else {
        swapGeverifieerd = false;
        ddsGarandeertSlagen = quickTricksOndergrens;
      }
    }
  }

  const solverStatus: CanonicalDdsStatus =
    !ddsStatus.aborted && ddsStatus.status === 'exact' && swapGeverifieerd
      ? 'exact'
      : 'incomplete';

  if (solverStatus === 'exact' && geclaimdeSlagen <= ddsGarandeertSlagen) {
    // Law 68A & Law 70: Waterdichte claim
    const geaccepteerdeSlagen = geclaimdeSlagen;
    const nsBonus = isNs ? geaccepteerdeSlagen : R - geaccepteerdeSlagen;
    const ewBonus = isNs ? R - geaccepteerdeSlagen : geaccepteerdeSlagen;
    const baseResult = {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen,
      ddsGarandeertSlagen,
      resterendeSlagen: R,
      reden: 'watertight_claim' as const,
      eindSlagenNs: reedsBehaaldeSlagen.ns + nsBonus,
      eindSlagenEw: reedsBehaaldeSlagen.ew + ewBonus,
      solverStatus: 'exact' as const,
      ddsBron: ddsStatus.source,
    };
    return {
      ...baseResult,
      toelichting: formatClaimToelichting(baseResult, R, taal),
    };
  } else {
    // Law 70: Contested claim - insufficient tricks (of solver-guardrail bereikt)
    const baseResult = {
      isGoedgekeurd: false,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen,
      resterendeSlagen: R,
      reden: 'insufficient_tricks' as const,
      eindSlagenNs: reedsBehaaldeSlagen.ns,
      eindSlagenEw: reedsBehaaldeSlagen.ew,
      solverStatus,
      ddsBron: solverStatus === 'exact' ? ddsStatus.source : 'ts-incomplete',
    };
    return {
      ...baseResult,
      toelichting: formatClaimToelichting(baseResult, R, taal),
    };
  }
}

const PARTNER_SPELER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

/**
 * Controleert Single-Dummy (zonder "glazen bol") of de bekende hand(en) van de claimende robot
 * daadwerkelijk over voldoende onverslaanbare topkaarten en troefcontrole beschikken om alle R
 * resterende slagen van bovenaf te incasseren zonder op een snit of gunstige zitsel-gok te rekenen.
 */
function evalueerSingleDummyTopKaarten(opties: {
  robotSpeler: Speler;
  leider?: Speler;
  troef: Denominatie;
  resterendeHanden: Deal;
  R: number;
}): { isWaterdicht: boolean; topKaarten: Kaart[]; redenCode: RobotClaimRedenCode } {
  const { robotSpeler, leider, troef, resterendeHanden, R } = opties;
  const isNs = isNsSpeler(robotSpeler);
  const partner = PARTNER_SPELER_MAP[robotSpeler];
  const [opp1, opp2]: [Speler, Speler] = isNs ? ['east', 'west'] : ['north', 'south'];

  const isVerdediger = leider !== undefined && isNsSpeler(leider) !== isNs;

  // Een leider ziet eigen hand + dummy; een verdediger kan voor een topkaart-claim alleen op eigen hand bouwen
  const bekendeClaimKaarten: Kaart[] = isVerdediger
    ? [...(resterendeHanden[robotSpeler] ?? [])]
    : [...(resterendeHanden[robotSpeler] ?? []), ...(resterendeHanden[partner] ?? [])];

  const tegenstanderKaarten: Kaart[] = [
    ...(resterendeHanden[opp1] ?? []),
    ...(resterendeHanden[opp2] ?? []),
  ];

  // Controleer troefcontrole indien er een troefkleur is
  if (troef !== 'sans_atout') {
    const vijandTroeven = tegenstanderKaarten.filter((k) => k.kleur === troef);
    if (vijandTroeven.length > 0) {
      const hoogsteVijandTroef = Math.max(...vijandTroeven.map((k) => rangWaarde(k.rang)));
      const eigenMasterTroeven = bekendeClaimKaarten.filter(
        (k) => k.kleur === troef && rangWaarde(k.rang) > hoogsteVijandTroef
      );
      // Als de tegenpartij nog troeven heeft die niet allemaal van bovenaf met hogere troeven
      // getrokken kunnen worden (zelfs als ze 100% bij één tegenstander zitten), is er geen single-dummy zekerheid
      if (eigenMasterTroeven.length < vijandTroeven.length) {
        return {
          isWaterdicht: false,
          topKaarten: [],
          redenCode: 'top_winners_trump_control',
        };
      }
    }
  }

  const topKaarten: Kaart[] = [];
  let gegarandeerdeWinnaars = 0;

  for (const kleur of ALLE_KLEUREN) {
    const eigenInKleur = bekendeClaimKaarten
      .filter((k) => k.kleur === kleur)
      .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));

    if (eigenInKleur.length === 0) continue;

    const vijandInKleur = tegenstanderKaarten.filter((k) => k.kleur === kleur);
    const hoogsteVijandRang =
      vijandInKleur.length > 0
        ? Math.max(...vijandInKleur.map((k) => rangWaarde(k.rang)))
        : 0;

    const masterKaarten = eigenInKleur.filter((k) => rangWaarde(k.rang) > hoogsteVijandRang);

    if (masterKaarten.length > 0) {
      // Als we genoeg topkaarten hebben om ALLE vijandelijke kaarten in deze kleur te vangen
      // (zelfs in het slechtste geval dat één tegenstander ze allemaal vasthoudt), zijn ook
      // de resterende vrijgespeelde lengtekaarten in deze kleur onverslaanbaar.
      // Let op: als een enkele hand in een partner-combinatie maximaal min(eigenHand, partnerHand)
      // kaarten in één kleur kan incasseren, bewaakt DDS hierna eventuele blokkades.
      if (masterKaarten.length >= vijandInKleur.length) {
        topKaarten.push(...eigenInKleur);
        gegarandeerdeWinnaars += eigenInKleur.length;
      } else {
        topKaarten.push(...masterKaarten);
        gegarandeerdeWinnaars += masterKaarten.length;
      }
    }
  }

  // Bij een troefcontract tellen vrije troeven (nadat vijandelijke troeven getrokken zijn) ook mee
  const redenCode: RobotClaimRedenCode =
    troef === 'sans_atout' ? 'top_winners_no_trump' : 'top_winners_trump_control';

  if (gegarandeerdeWinnaars < R || topKaarten.length === 0) {
    return {
      isWaterdicht: false,
      topKaarten: [],
      redenCode,
    };
  }

  return {
    isWaterdicht: true,
    topKaarten: topKaarten.slice(0, Math.max(R, topKaarten.length)),
    redenCode,
  };
}

/**
 * // Law 68A (Claim of Tricks): Controleert of een robot-speler op een geldig moment
 * tussen twee slagen (3 <= R <= 6) een 100% waterdichte Single-Dummy + DDS claim kan indienen.
 */
export function detecteerRobotClaim(opties: {
  robotSpeler: Speler;
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie;
  aanZet: Speler;
  resterendeHanden: Deal;
  leider?: Speler;
  mensPositie?: Speler;
  huidigeSlagLengte?: number;
}): ClaimVerzoek | null {
  const {
    robotSpeler,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
    leider,
    huidigeSlagLengte,
  } = opties;

  // a) Alleen tussen twee slagen in en alleen wanneer er 3 t/m 6 slagen resteren
  // (na slag 11 met R <= 2 worden de laatste 1–2 slagen altijd gewoon uitgespeeld).
  if (huidigeSlagLengte !== undefined && huidigeSlagLengte !== 0) {
    return null;
  }

  const R = (resterendeHanden[robotSpeler] ?? []).length;
  const resterendUitStand = berekenResterendeSlagen({
    nz: reedsBehaaldeSlagen.ns,
    ow: reedsBehaaldeSlagen.ew,
  });
  if (R < 3 || R > 6 || resterendUitStand < 3 || R > resterendUitStand) {
    return null;
  }

  const isNs = isNsSpeler(robotSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';

  // b) De claimende partij moet aan slag zijn; een robot-tegenspeler claimt alleen als hij zelf aan slag is.
  // Geen ongevraagde robot-concessie wanneer een andere speler (zoals de menselijke leider) alle slagen maakt.
  if (isNsSpeler(aanZet) !== isNs) {
    return null;
  }
  if (leider !== undefined && isNsSpeler(leider) !== isNs && aanZet !== robotSpeler) {
    return null;
  }

  // c) Single-Dummy bewijs: controleer topkaarten en troefcontrole zonder glazen bol
  const singleDummy = evalueerSingleDummyTopKaarten({
    robotSpeler,
    leider,
    troef,
    resterendeHanden,
    R,
  });
  if (!singleDummy.isWaterdicht) {
    return null;
  }

  // d) DDS-vangnet op de daadwerkelijke verdeling (bewijst dat er geen blokkade of overname-dwang is)
  const ddsGarandeertSlagen = berekenGarandeerdeSlagen(
    resterendeHanden,
    troef,
    claimendePartij,
    aanZet
  );
  if (ddsGarandeertSlagen !== R) {
    return null;
  }

  // e) Anti-snit ("Glazen Bol") vangnet: zelfs als de twee vijandelijke handen volledig
  // met elkaar worden verwisseld, moet DDS nog steeds alle R slagen garanderen.
  const [opp1, opp2]: [Speler, Speler] = isNs ? ['east', 'west'] : ['north', 'south'];
  const geswapteDeal: Deal = {
    ...resterendeHanden,
    [opp1]: resterendeHanden[opp2],
    [opp2]: resterendeHanden[opp1],
  };
  const ddsNaSwap = berekenGarandeerdeSlagen(geswapteDeal, troef, claimendePartij, aanZet);
  if (ddsNaSwap !== R) {
    return null;
  }

  // Law 68A (Claim of Tricks) & Law 42/43 (Dummy's Rights and Limitations):
  // Een claim van de leider-partij wordt altijd namens de leider gedaan, nooit namens de dummy
  // (ook wanneer de dummy op dat moment aan slag is).
  const effectieveClaimendeSpeler: Speler =
    leider !== undefined && isNsSpeler(leider) === isNs ? leider : robotSpeler;

  return {
    claimendeSpeler: effectieveClaimendeSpeler,
    geclaimdeSlagen: R,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
    redenCode: singleDummy.redenCode,
    topKaarten: singleDummy.topKaarten,
  };
}

/**
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * Berekent het aantal resterende slagen in het spel op basis van reeds voltooide slagen.
 * @param reedsGespeeldeSlagen Aantal reeds voltooide slagen (0 t/m 13) of slagenstand { nz, ow }.
 * @returns Aantal resterende slagen (0 t/m 13).
 */
export function berekenResterendeSlagen(
  reedsGespeeldeSlagen: number | { nz: number; ow: number }
): number {
  const gespeeld =
    typeof reedsGespeeldeSlagen === 'number'
      ? reedsGespeeldeSlagen
      : reedsGespeeldeSlagen.nz + reedsGespeeldeSlagen.ow;
  return Math.max(0, Math.min(13, 13 - gespeeld));
}
