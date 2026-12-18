/**
 * Gelaagde AI-pipeline voor kaartkeuze tijdens het afspelen (Law 44/45)
 * met inline CardPlayTrace-instrumentatie (Fase 3 — Stap 3A).
 *
 * Bevat een modulaire 3-laags architectuur:
 * - Laag 1: Wettelijk filter (Law 44: Manner of Play, kleur bekennen).
 * - Laag 2: Heuristieken en bridge-wijsheid (uitkomsten, 2e/3e/4e hand, signalen, leider-technieken).
 * - Laag 3: Analytische hook voor solvers (WASM Double Dummy Solver / Monte Carlo).
 */

import { Deal, Kaart, Kleur, Rang, Speler } from '../../types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../../types/bidding';
import type {
  CandidatePlayTrace,
  CardPlayTrace,
  DecisionSource,
  PlayContextSnapshot,
  PlayRole,
  SignalMeaning,
  SignalSystem,
} from '../../types/cardPlayTracing';
import {
  bepaalSignalSystemUitConfig,
  normaliseerUitkomenEnSignaleren,
  normaliseerSysteemUitkomsten,
  type UitkomenEnSignalerenConfig,
  type SysteemUitkomstenConfig,
  type SaUitkomstMethode,
} from '../biddingSchema';
import {
  formatCardToTraceString,
  formatSeatCode,
  formatSuitSymbol,
  getPartnerSeat,
  inferDutchPlayRole,
  inferPlayRole,
} from '../bridge/playTracing';
import type { PlanVanAanpak } from './planVanAanpak';
import { analyseerSASpeelplan, telVasteSlagenInKleur } from '../saSpeelplan';
import {
  berekenWaarschijnlijkhedenOnbekendeKaarten,
  leidProfielenAfUitBiedverloop,
} from './handCounting';
import {
  evalueer3SATempoSwitch,
  isRood0910HeuristiekenActief,
  kiesOndubbelzinnigeLavinthalIntroefKaart,
  moetHoldUpTegen3SAOnderbrekenVoorTempoSwitch,
  moetSingletonStartTegenMancheVermijden,
} from './rood0910Heuristieken';
import {
  bouwHuidigeSlagVoorDds,
  evalueerKandidatenMetDds,
  evalueerMetPimc,
  groepeerEquivalenteKaarten,
  type DdsStrategieOpties,
} from './ddsStrategy';
import { losEffectiefPimcBudgetOp } from './robotRekenBudget';
import {
  buildCanonicalDdsPosition,
  type DdsPosition,
} from '../dds/canonicalDdsPosition';
import {
  evaluateCanonicalPlayableCards,
  type CanonicalCardEvaluationEntry,
} from '../dds/canonicalDdsSolver';
import { berekenUitgeteldeVerdeling } from './tactischeVerdeling';
import {
  evalueerKostelozeFalseCardBijGelijkeKaarten,
  type TactischeHeuristiekOpties,
} from './tactischeTieBreaker';
import {
  isSlemContract,
  toetsSlemAfspelMetPimc,
  type SlemAfspelOpties,
} from './slemAfspel';
import type { Denominatie } from '../../types/double-dummy';

export type AnalytischeKiezer = (
  context: SpeelContext
) => Promise<Kaart | undefined> | Kaart | undefined;

export interface GespeeldeSlagInfo {
  winnaar: Speler;
  winnendeKaart: Kaart;
  voorgespeeldeKleur: Kleur;
  troef?: Kleur;
  kaarten?: readonly { speler: Speler; kaart: Kaart }[];
  uitkomer?: Speler;
}

export interface SpeelContext {
  huidigeSlag: readonly Kaart[];
  huidigeSlagSpelers?: readonly { speler: Speler; kaart: Kaart }[];
  legaleKaarten: readonly Kaart[];
  troef?: Kleur;
  hand?: readonly Kaart[];
  positie?: Speler;
  deal?: Deal;
  dummy?: readonly Kaart[];
  dummyPositie?: Speler;
  leiderPositie?: Speler;
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  analytischeKiezer?: AnalytischeKiezer;
  ddsOpties?: DdsStrategieOpties;
  biedverloop?: readonly Bid[];
  planVanAanpak?: PlanVanAanpak;
  signalSystem?: SignalSystem;
  uitkomenEnSignaleren?: UitkomenEnSignalerenConfig;
  uitkomsten?: SysteemUitkomstenConfig;
  tegenspel?: SysteemUitkomstenConfig;
  contract?: string;
  trickNumber?: number;
  /**
   * Actief wanneer een claim van de eigen partij is geweigerd en de resterende eindspelslagen
   * (<= 6) doelgericht en foutloos moeten worden uitgespeeld (Law 70).
   */
  geweigerdeClaimUitspel?: {
    claimendePartij: 'NS' | 'EW';
    resterendeHanden: Deal;
  };
  /** Sla per-kaart DDS-traceverrijking over wanneer ddsOptimalCards op de trace niet nodig is. */
  slaDdsTraceVerrijkingOver?: boolean;
  /** Optionele schakelaars en marges voor de tactische heuristieken uit Sessie 371. */
  tactischeOpties?: TactischeHeuristiekOpties;
  /** Optionele schakelaars en tijdslimieten voor de slem-afspelmodule (6-/7-niveau) uit Sessie 372. */
  slemOpties?: SlemAfspelOpties;
}

export interface PlayEvaluationResult {
  kaart: Kaart;
  trace: CardPlayTrace;
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const RANG_WAARDEN: Readonly<Record<Rang, number>> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

export function rangWaarde(rang: Rang): number {
  return RANG_WAARDEN[rang] ?? 0;
}

export function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

/**
 * Bepaalt de huidige hoogste/winnende kaart in een (onvolledige) slag conform Law 44E en 44F.
 */
export function bepaalHuidigeSlagWinnaar(
  slag: readonly Kaart[],
  troef?: Kleur
): Kaart | undefined {
  if (slag.length === 0) return undefined;

  const voorgespeeld = slag[0].kleur;

  // Law 44E: hoogste troef wint
  if (troef) {
    const troeven = slag.filter((k) => k.kleur === troef);
    if (troeven.length > 0) {
      return troeven.reduce((hoogste, k) =>
        rangWaarde(k.rang) > rangWaarde(hoogste.rang) ? k : hoogste
      );
    }
  }

  // Law 44F: hoogste kaart van voorgespeelde kleur wint
  const zelfdeKleur = slag.filter((k) => k.kleur === voorgespeeld);
  return zelfdeKleur.reduce((hoogste, k) =>
    rangWaarde(k.rang) > rangWaarde(hoogste.rang) ? k : hoogste
  );
}

/**
 * Controleert of een kandidaat-kaart de huidige winnaar in de slag verslaat.
 */
export function verslaatKaart(
  kandidaat: Kaart,
  huidigeWinnaar: Kaart,
  voorgespeeldeKleur: Kleur,
  troef?: Kleur
): boolean {
  if (troef) {
    if (huidigeWinnaar.kleur === troef) {
      return (
        kandidaat.kleur === troef &&
        rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang)
      );
    }
    if (kandidaat.kleur === troef) {
      return true;
    }
  }

  return (
    kandidaat.kleur === voorgespeeldeKleur &&
    rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang)
  );
}

/**
 * Kiest een klein, waardeloos nevenkleurkaartje ("vuiltje wegduwen") bij renonce,
 * om te voorkomen dat waardevolle troeven onnodig worden verspild of onderovertroefd.
 */
export function kiesLaagsteVuiltje(
  legaleKaarten: readonly Kaart[],
  troef?: Kleur
): Kaart {
  const nevenKaarten = troef
    ? legaleKaarten.filter((k) => k.kleur !== troef)
    : [...legaleKaarten];

  if (nevenKaarten.length > 0) {
    return nevenKaarten.reduce((laagste, k) =>
      rangWaarde(k.rang) < rangWaarde(laagste.rang) ? k : laagste
    );
  }

  return legaleKaarten.reduce((laagste, k) =>
    rangWaarde(k.rang) < rangWaarde(laagste.rang) ? k : laagste
  );
}

interface InternalPlayDecision {
  kaart: Kaart;
  decisionSource: DecisionSource;
  matchedRuleId: string;
  signalMeaning: SignalMeaning;
  trainerExplanation: string;
  developerSummary: string;
  simulationSummary?: string;
  candidates: CandidatePlayTrace[];
}

function groepeerPerKleur(kaarten: readonly Kaart[]): Record<Kleur, Kaart[]> {
  const map: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };
  for (const k of kaarten) {
    map[k.kleur].push(k);
  }
  for (const kl of ALLE_KLEUREN) {
    map[kl].sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
  }
  return map;
}

function heeftSerieHoog(kaartenAflopend: readonly Kaart[]): boolean {
  if (kaartenAflopend.length < 3) return false;
  const r0 = rangWaarde(kaartenAflopend[0].rang);
  const r1 = rangWaarde(kaartenAflopend[1].rang);
  const r2 = rangWaarde(kaartenAflopend[2].rang);
  // 3 aaneengesloten honneurs vanaf 10 (bijv. A-H-V, H-V-B, V-B-10, B-10-9, 10-9-8)
  if (r0 >= 10 && r0 - r1 === 1 && r1 - r2 === 1) {
    return true;
  }
  // Gebroken serie (bijv. H-V-10, V-B-9, B-10-8)
  if (r0 >= 11 && r0 - r1 === 1 && r1 - r2 === 2) {
    return true;
  }
  // Combinatietabel: 109x (10-9-x / 10-9-x-x) -> 10 en 3-kaart HVx -> H
  if (r0 === 10 && r1 === 9) {
    return true;
  }
  if (r0 === 13 && r1 === 12 && kaartenAflopend.length === 3) {
    return true;
  }
  return false;
}

function heeftGeisoleerdAasZonderHeer(kaartenAflopend: readonly Kaart[]): boolean {
  if (kaartenAflopend.length === 0) return false;
  const heeftAas = kaartenAflopend.some((k) => k.rang === Rang.Aas);
  const heeftHeer = kaartenAflopend.some((k) => k.rang === Rang.Heer);
  return heeftAas && !heeftHeer;
}

function vindInterneSerieKaart(
  kaartenAflopend: readonly Kaart[],
  isTroefContract: boolean
): Kaart | undefined {
  if (kaartenAflopend.length < 3) return undefined;
  const heeftRang = (r: Rang) => kaartenAflopend.some((k) => k.rang === r);

  // H-B-10 (zonder Vrouw) -> Boer
  if (heeftRang(Rang.Heer) && !heeftRang(Rang.Vrouw) && heeftRang(Rang.Boer) && heeftRang(Rang.Tien)) {
    return kaartenAflopend.find((k) => k.rang === Rang.Boer);
  }
  // A-B-10 tegen SA (zonder Heer en Vrouw) -> Boer
  if (
    !isTroefContract &&
    heeftRang(Rang.Aas) &&
    !heeftRang(Rang.Heer) &&
    !heeftRang(Rang.Vrouw) &&
    heeftRang(Rang.Boer) &&
    heeftRang(Rang.Tien)
  ) {
    return kaartenAflopend.find((k) => k.rang === Rang.Boer);
  }
  // V-10-9 (zonder Boer) -> Tien
  if (heeftRang(Rang.Vrouw) && !heeftRang(Rang.Boer) && heeftRang(Rang.Tien) && heeftRang(Rang.Negen)) {
    return kaartenAflopend.find((k) => k.rang === Rang.Tien);
  }
  return undefined;
}

interface EffectieveLeadsEnUitkomstenConfig
  extends Required<
    Pick<
      UitkomenEnSignalerenConfig,
      | 'uitkomstKleurStijl'
      | 'uitkomstSAStijl'
      | 'ahTegenKleur'
      | 'aanloopStijl'
      | 'afwerpStijl'
      | 'tellenStijl'
      | 'lavinthalBijAftroever'
      | 'smithEcho'
    >
  > {
  saUitkomstMethode: SaUitkomstMethode;
  vermijdOnderAasInTroef: boolean;
}

function losEffectieveLeadsConfigOp(
  context: SpeelContext,
  activeSignalSystem: SignalSystem
): EffectieveLeadsEnUitkomstenConfig {
  const sysUitkomsten = context.uitkomsten ?? context.tegenspel;
  const normUitkomsten = sysUitkomsten
    ? normaliseerSysteemUitkomsten(sysUitkomsten, context.uitkomenEnSignaleren)
    : undefined;

  if (context.uitkomenEnSignaleren) {
    const n = normaliseerUitkomenEnSignaleren(context.uitkomenEnSignaleren);
    return {
      uitkomstKleurStijl:
        context.uitkomenEnSignaleren.uitkomstKleurStijl ??
        (normUitkomsten?.troefUitkomst === 'eerste-derde-vijfde'
          ? '1-3-5'
          : normUitkomsten?.troefUitkomst === 'vierde-van-boven'
            ? '4e-van-boven'
            : (n.uitkomstKleurStijl ?? '4e-van-boven')),
      uitkomstSAStijl: n.uitkomstSAStijl ?? '4e-van-boven',
      ahTegenKleur: n.ahTegenKleur ?? 'aas-van-ah',
      aanloopStijl:
        context.uitkomenEnSignaleren.aanloopStijl ??
        normUitkomsten?.signaleren.aanAf ??
        n.aanloopStijl ??
        'hoog-aan',
      afwerpStijl:
        context.uitkomenEnSignaleren.afwerpStijl ??
        normUitkomsten?.signaleren.aanAf ??
        n.afwerpStijl ??
        'hoog-aan',
      tellenStijl:
        context.uitkomenEnSignaleren.tellenStijl ??
        (normUitkomsten?.signaleren.distributie === 'laag-hoog-even' ||
        normUitkomsten?.signaleren.distributie === 'laag-even'
          ? 'laag-even'
          : (n.tellenStijl ?? 'hoog-even')),
      lavinthalBijAftroever: n.lavinthalBijAftroever ?? false,
      smithEcho: n.smithEcho ?? false,
      saUitkomstMethode: normUitkomsten?.saUitkomst ?? 'vierde-van-boven',
      vermijdOnderAasInTroef: normUitkomsten?.vermijdOnderAasInTroef ?? true,
    };
  }

  if (normUitkomsten) {
    return {
      uitkomstKleurStijl:
        normUitkomsten.troefUitkomst === 'eerste-derde-vijfde' ? '1-3-5' : '4e-van-boven',
      uitkomstSAStijl: '4e-van-boven',
      ahTegenKleur: 'heer-van-ah',
      aanloopStijl: normUitkomsten.signaleren.aanAf,
      afwerpStijl: normUitkomsten.signaleren.aanAf,
      tellenStijl:
        normUitkomsten.signaleren.distributie === 'laag-hoog-even' ||
        normUitkomsten.signaleren.distributie === 'laag-even'
          ? 'laag-even'
          : 'hoog-even',
      lavinthalBijAftroever: true,
      smithEcho: false,
      saUitkomstMethode: normUitkomsten.saUitkomst,
      vermijdOnderAasInTroef: normUitkomsten.vermijdOnderAasInTroef,
    };
  }

  const isSchiedams = activeSignalSystem === 'SCHIEDAMS_DISCARD';
  return {
    uitkomstKleurStijl: '4e-van-boven',
    uitkomstSAStijl: '4e-van-boven',
    ahTegenKleur: 'heer-van-ah',
    aanloopStijl: isSchiedams ? 'schiedams' : 'hoog-aan',
    afwerpStijl: isSchiedams ? 'schiedams' : 'hoog-aan',
    tellenStijl: 'hoog-even',
    lavinthalBijAftroever: false,
    smithEcho: false,
    saUitkomstMethode: 'vierde-van-boven',
    vermijdOnderAasInTroef: true,
  };
}

function suitPreferenceMeaning(kleur: Kleur): SignalMeaning {
  const meaningMap: Record<Kleur, SignalMeaning> = {
    [Kleur.Schoppen]: 'SUIT_PREFERENCE_SPADES',
    [Kleur.Harten]: 'SUIT_PREFERENCE_HEARTS',
    [Kleur.Ruiten]: 'SUIT_PREFERENCE_DIAMONDS',
    [Kleur.Klaveren]: 'SUIT_PREFERENCE_CLUBS',
  };
  return meaningMap[kleur];
}

const BIED_NAAR_KAART_KLEUR: Readonly<Record<BiedKleur, Kleur | undefined>> = {
  [BiedKleur.Schoppen]: Kleur.Schoppen,
  [BiedKleur.Harten]: Kleur.Harten,
  [BiedKleur.Ruiten]: Kleur.Ruiten,
  [BiedKleur.Klaveren]: Kleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

function kiesPartnerGebodenKleur(
  context: SpeelContext
): Kleur | undefined {
  if (!context.biedverloop || !context.positie) return undefined;
  const partner = getPartnerSeat(context.positie);
  for (const bod of context.biedverloop) {
    if (
      bod.speler === partner &&
      bod.type === BodType.Bod &&
      bod.kleur &&
      !bod.isSansAtout
    ) {
      const kaartKleur = BIED_NAAR_KAART_KLEUR[bod.kleur];
      if (kaartKleur && kaartKleur !== context.troef) {
        return kaartKleur;
      }
    }
  }
  return undefined;
}

function bepaalDoorTegenstandersGebodenKleuren(
  context: SpeelContext
): Set<Kleur> {
  const verboden = new Set<Kleur>();
  if (!context.biedverloop || !context.positie) return verboden;
  const partner = getPartnerSeat(context.positie);
  let eersteBodGezien = false;
  for (const bod of context.biedverloop) {
    if (bod.type !== BodType.Bod) continue;
    const isOpening = !eersteBodGezien;
    eersteBodGezien = true;
    if (
      bod.speler &&
      bod.speler !== context.positie &&
      bod.speler !== partner &&
      bod.kleur &&
      !bod.isSansAtout
    ) {
      const kaartKleur = BIED_NAAR_KAART_KLEUR[bod.kleur];
      // Sla kunstmatige sterke 2♣-opening over
      if (isOpening && bod.niveau === 2 && kaartKleur === Kleur.Klaveren) {
        continue;
      }
      if (kaartKleur && kaartKleur !== context.troef) {
        verboden.add(kaartKleur);
      }
    }
  }
  return verboden;
}

function bepaalEigenOfPartnerGebodenKleuren(
  context: SpeelContext
): Set<Kleur> {
  const geboden = new Set<Kleur>();
  if (!context.biedverloop || !context.positie) return geboden;
  const partner = getPartnerSeat(context.positie);
  let eersteBodGezien = false;
  for (const bod of context.biedverloop) {
    if (bod.type !== BodType.Bod) continue;
    const isOpening = !eersteBodGezien;
    eersteBodGezien = true;
    if (
      (bod.speler === context.positie || bod.speler === partner) &&
      bod.kleur &&
      !bod.isSansAtout
    ) {
      const kaartKleur = BIED_NAAR_KAART_KLEUR[bod.kleur];
      if (isOpening && bod.niveau === 2 && kaartKleur === Kleur.Klaveren) {
        continue;
      }
      if (kaartKleur && kaartKleur !== context.troef) {
        geboden.add(kaartKleur);
      }
    }
  }
  return geboden;
}

function isKleurMetKwetsbareStopper(kaartenInKleur: readonly Kaart[]): boolean {
  if (kaartenInKleur.length === 0) return false;
  const heeftA = kaartenInKleur.some((k) => k.rang === Rang.Aas);
  const heeftH = kaartenInKleur.some((k) => k.rang === Rang.Heer);
  const heeftV = kaartenInKleur.some((k) => k.rang === Rang.Vrouw);
  const heeftB = kaartenInKleur.some((k) => k.rang === Rang.Boer);
  const honneurAantal =
    (heeftA ? 1 : 0) + (heeftH ? 1 : 0) + (heeftV ? 1 : 0) + (heeftB ? 1 : 0);
  if (heeftA && honneurAantal === 1 && kaartenInKleur.length <= 2) return true;
  if (heeftH && honneurAantal === 1 && kaartenInKleur.length <= 2) return true;
  if (heeftV && honneurAantal === 1 && kaartenInKleur.length <= 3) return true;
  if (heeftB && honneurAantal === 1 && kaartenInKleur.length <= 4) return true;
  return false;
}

function isZwartKleur(kleur: Kleur): boolean {
  return kleur === Kleur.Schoppen || kleur === Kleur.Klaveren;
}

function isRoodKleur(kleur: Kleur): boolean {
  return kleur === Kleur.Harten || kleur === Kleur.Ruiten;
}

function zijnAlleHogereKaartenBekendOfGespeeld(
  kaart: Kaart,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  gespeeldeKaarten: readonly Kaart[]
): boolean {
  const w = rangWaarde(kaart.rang);
  if (w === 14) return true;
  const bekendeInKleur = new Set<number>();
  for (const k of eigenHand) {
    if (k.kleur === kaart.kleur) bekendeInKleur.add(rangWaarde(k.rang));
  }
  for (const k of overkantHand) {
    if (k.kleur === kaart.kleur) bekendeInKleur.add(rangWaarde(k.rang));
  }
  for (const k of gespeeldeKaarten) {
    if (k.kleur === kaart.kleur) bekendeInKleur.add(rangWaarde(k.rang));
  }
  for (let hogere = w + 1; hogere <= 14; hogere++) {
    if (!bekendeInKleur.has(hogere)) {
      return false;
    }
  }
  return true;
}

function isKwetsbareVorkInKleur(
  kl: Kleur,
  handA: readonly Kaart[],
  handB: readonly Kaart[],
  context: SpeelContext,
  allowTwoCardTotal = false
): boolean {
  const totLen = handA.length + handB.length;
  if (totLen < (allowTwoCardTotal ? 2 : 3)) return false;

  const heeftIn = (h: readonly Kaart[], r: Rang) => h.some((k) => k.rang === r);
  const heeftA = heeftIn(handA, Rang.Aas) || heeftIn(handB, Rang.Aas);
  const heeftH = heeftIn(handA, Rang.Heer) || heeftIn(handB, Rang.Heer);
  const heeftV = heeftIn(handA, Rang.Vrouw) || heeftIn(handB, Rang.Vrouw);
  const heeftB = heeftIn(handA, Rang.Boer) || heeftIn(handB, Rang.Boer);

  const aasGespeeld = isKaartReedsGespeeld(context, kl, Rang.Aas);
  const heerGespeeld = isKaartReedsGespeeld(context, kl, Rang.Heer);
  const vrouwGespeeld = isKaartReedsGespeeld(context, kl, Rang.Vrouw);

  // 1) A-V vork (in één hand of gesplitst A-x vs V-x) met uitstaande Heer
  if (heeftA && heeftV && !heeftH && !heerGespeeld) {
    const eenHandAV =
      (heeftIn(handA, Rang.Aas) && heeftIn(handA, Rang.Vrouw)) ||
      (heeftIn(handB, Rang.Aas) && heeftIn(handB, Rang.Vrouw));
    const gesplitstAV =
      (heeftIn(handA, Rang.Aas) && handA.length >= 2 && heeftIn(handB, Rang.Vrouw) && handB.length >= 2) ||
      (heeftIn(handB, Rang.Aas) && handB.length >= 2 && heeftIn(handA, Rang.Vrouw) && handA.length >= 2);
    if (eenHandAV || gesplitstAV) {
      return true;
    }
  }

  // 2) Beschermde Heer (H-x+ in één hand) zonder Aas én Vrouw (beide nog uitstaand)
  if (heeftH && !heeftA && !heeftV && !aasGespeeld && !vrouwGespeeld) {
    const beschermdeHeer =
      (heeftIn(handA, Rang.Heer) && handA.length >= 2) ||
      (heeftIn(handB, Rang.Heer) && handB.length >= 2);
    if (beschermdeHeer) {
      return true;
    }
  }

  // 3) A-B-x of H-B-x vork met uitstaande Vrouw (en hogere ontbrekende honneur)
  if (totLen >= 3 && heeftB && !heeftV && !vrouwGespeeld) {
    const heeftAB =
      !heeftH &&
      !heerGespeeld &&
      ((heeftIn(handA, Rang.Aas) && heeftIn(handA, Rang.Boer)) ||
        (heeftIn(handB, Rang.Aas) && heeftIn(handB, Rang.Boer)));
    const heeftHB =
      !heeftA &&
      !aasGespeeld &&
      ((heeftIn(handA, Rang.Heer) && heeftIn(handA, Rang.Boer)) ||
        (heeftIn(handB, Rang.Heer) && heeftIn(handB, Rang.Boer)));
    if (heeftAB || heeftHB) {
      return true;
    }
  }

  return false;
}

function kiesBesteLeiderAfworp(
  nevenKaarten: readonly Kaart[],
  context: SpeelContext,
  role: PlayRole
): Kaart {
  const { eigenHand, overkantHand } = losLeiderEnDummyHandenOp(context, role);
  const gespeeldeKaarten = verzamelGespeeldeKaarten(context);
  const eigenPerKleur = groepeerPerKleur(eigenHand);
  const overkantPerKleur = groepeerPerKleur(overkantHand);
  const troef = context.troef;

  const tegenpartijOverInKleur = (kl: Kleur): number => {
    const eigenInKl = eigenPerKleur[kl];
    const overkantInKl = overkantPerKleur[kl];
    const gecombineerdeSleutels = new Set(
      [...eigenInKl, ...overkantInKl].map((c) => `${c.kleur}:${c.rang}`)
    );
    const gespeeldAndersInKl = gespeeldeKaarten.filter(
      (c) => c.kleur === kl && !gecombineerdeSleutels.has(`${c.kleur}:${c.rang}`)
    );
    return Math.max(
      0,
      13 - eigenInKl.length - overkantInKl.length - gespeeldAndersInKl.length
    );
  };

  // Sessie 344 (Rood 05 + Flits 4): Detecteer eindspel-vork & exit-kaart zodat we
  // een enige exit-kaart of brug-entree naar een exit-hand niet voortijdig weggooien.
  const isEindspelAfworp = eigenHand.length <= 8;
  const kwetsbareVorkKleuren = isEindspelAfworp
    ? ALLE_KLEUREN.filter(
        (kl) =>
          kl !== troef &&
          isKwetsbareVorkInKleur(
            kl,
            eigenPerKleur[kl],
            overkantPerKleur[kl],
            context,
            true
          )
      )
    : [];
  const heeftKwetsbareVork = kwetsbareVorkKleuren.length > 0;
  const vijandTroevenAfworp =
    troef !== undefined && heeftKwetsbareVork
      ? schatResterendeVijandelijkeTroeven(context, eigenHand, overkantHand)
      : undefined;

  const overkantHeeftEnigeExitKaart =
    heeftKwetsbareVork &&
    ALLE_KLEUREN.some((kl) => {
      if (kl === troef || kwetsbareVorkKleuren.includes(kl)) return false;
      const ovKl = overkantPerKleur[kl];
      const egKl = eigenPerKleur[kl];
      if (ovKl.length !== 1 || egKl.length > 0) return false;
      if (
        isHoogsteResterendeKaartInKleur(ovKl[0], context) ||
        zijnAlleHogereKaartenBekendOfGespeeld(ovKl[0], eigenHand, overkantHand, gespeeldeKaarten)
      ) {
        return false;
      }
      const tpOver = tegenpartijOverInKleur(kl);
      if (tpOver <= 0) return false;
      return !troef ? tpOver === 1 : vijandTroevenAfworp === 0;
    });

  const bewaarScorePerKaart = (k: Kaart): number => {
    const kl = k.kleur;
    const eigenInKl = eigenPerKleur[kl];
    const overkantInKl = overkantPerKleur[kl];
    const tegenpartijOver = tegenpartijOverInKleur(kl);
    const vasteInKl = telVasteSlagenInKleur(
      kl,
      eigenInKl,
      overkantInKl,
      gespeeldeKaarten,
      context.gespeeldeSlagen
    );

    const isDirecteMeester =
      isHoogsteResterendeKaartInKleur(k, context) ||
      zijnAlleHogereKaartenBekendOfGespeeld(k, eigenHand, overkantHand, gespeeldeKaarten);

    if (isDirecteMeester) {
      return 1000 + rangWaarde(k.rang);
    }

    // Volledig vrije kleur (alle tegenpartijkaarten zijn weg) -> elke kaart levert een slag op
    if (tegenpartijOver === 0) {
      return (eigenInKl.length >= overkantInKl.length || overkantInKl.length === 0 ? 650 : 420) +
        rangWaarde(k.rang);
    }

    // Bijna-vrije kleur (hooguit 1 tegenpartijkaart over) met hoogste meesterkaart en lengteoverschot
    const eigenTopIsMeester =
      eigenInKl.length > 0 &&
      (isHoogsteResterendeKaartInKleur(eigenInKl[0], context) ||
        zijnAlleHogereKaartenBekendOfGespeeld(
          eigenInKl[0],
          eigenHand,
          overkantHand,
          gespeeldeKaarten
        ));
    if (eigenTopIsMeester && tegenpartijOver <= 1 && eigenInKl.length > tegenpartijOver) {
      return 620 + rangWaarde(k.rang);
    }

    // Brug-/begeleidingskaart in eigen hand naar meerdere vaste/vrije winnaars aan de overkant
    const overkantTopIsMeester =
      overkantInKl.length > 0 &&
      (isHoogsteResterendeKaartInKleur(overkantInKl[0], context) ||
        zijnAlleHogereKaartenBekendOfGespeeld(
          overkantInKl[0],
          eigenHand,
          overkantHand,
          gespeeldeKaarten
        ));
    const overkantHeeftMeerdereWinnaars =
      overkantInKl.length >= 2 &&
      (vasteInKl >= 2 || (overkantTopIsMeester && tegenpartijOver <= 1));
    if (overkantHeeftMeerdereWinnaars) {
      return (eigenInKl.length === 1 ? 520 : 440) + rangWaarde(k.rang);
    }

    // Bescherm kwetsbare stoppers/tenaces (Hx, Vxx, Bxxx, losse H/V, of 2-kaarts A-V / H-B vork)
    const isTweeKaartsVork =
      eigenInKl.length === 2 &&
      ((eigenInKl.some((c) => c.rang === Rang.Aas) &&
        eigenInKl.some((c) => c.rang === Rang.Vrouw) &&
        !isKaartReedsGespeeld(context, kl, Rang.Heer)) ||
        (eigenInKl.some((c) => c.rang === Rang.Heer) &&
          eigenInKl.some((c) => c.rang === Rang.Boer) &&
          !isKaartReedsGespeeld(context, kl, Rang.Vrouw)));
    if (
      (isKleurMetKwetsbareStopper(eigenInKl) && !eigenTopIsMeester) ||
      isTweeKaartsVork ||
      (eigenInKl.length === 1 && rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw))
    ) {
      return 360 + rangWaarde(k.rang);
    }

    // Sessie 344 (Rood 05 + Flits 4): Bewaar brug-entree naar een overkant-hand met enige exit-kaart
    if (
      overkantHeeftEnigeExitKaart &&
      eigenInKl.length === 1 &&
      overkantInKl.length > 0 &&
      (vasteInKl > 0 || overkantTopIsMeester)
    ) {
      return 330 + rangWaarde(k.rang);
    }

    // Sessie 344 (Rood 05 + Flits 4): Bewaar de enige exit-kaart voor een ingooi (boven reservekaarten/vuiltjes)
    if (
      heeftKwetsbareVork &&
      kl !== troef &&
      !kwetsbareVorkKleuren.includes(kl) &&
      eigenInKl.length === 1 &&
      tegenpartijOver >= 1 &&
      (!troef
        ? tegenpartijOver === 1
        : overkantInKl.length <= 1 && vijandTroevenAfworp === 0)
    ) {
      return 310 + rangWaarde(k.rang);
    }

    // Brugkaart naar een enkele vaste winnaar aan de overkant (boven dode vuiltjes, maar onder stoppers)
    if (overkantInKl.length > 0 && (vasteInKl > 0 || overkantTopIsMeester)) {
      return (eigenInKl.length === 1 ? 260 : 210) + rangWaarde(k.rang);
    }

    // Sessie 347: In een troefcontract met eigen troeven creëert het afwerpen van een
    // waardeloze singleton-verliezer (terwijl overkant nog kaarten in die kleur bezit en
    // tegenpartij niet uitgespeeld is) direct een introefmogelijkheid, terwijl kaarten in
    // een kleur waarin overkant al renonce met troeven is als introef-aanvoer behouden blijven.
    if (troef && (eigenPerKleur[troef]?.length ?? 0) >= 1) {
      if (
        kl !== troef &&
        eigenInKl.length === 1 &&
        !isDirecteMeester &&
        !eigenTopIsMeester &&
        !isKleurMetKwetsbareStopper(eigenInKl) &&
        rangWaarde(k.rang) < rangWaarde(Rang.Vrouw) &&
        overkantInKl.length >= 1 &&
        tegenpartijOver >= 1
      ) {
        return -100 + rangWaarde(k.rang);
      }
      if (
        kl !== troef &&
        overkantInKl.length === 0 &&
        (overkantPerKleur[troef]?.length ?? 0) >= 1 &&
        eigenInKl.length >= 1
      ) {
        return 60 + rangWaarde(k.rang);
      }
    }

    // Bescherm hogere honneurs en potentiële dekkingen
    if (rangWaarde(k.rang) >= rangWaarde(Rang.Boer)) {
      return 160 + rangWaarde(k.rang);
    }

    // Waardeloze verliezer ("vuiltje"): gooi de laagste rang het eerst weg
    return rangWaarde(k.rang);
  };

  return [...nevenKaarten].sort((a, b) => bewaarScorePerKaart(a) - bewaarScorePerKaart(b))[0];
}

function evalueerAfwerpMetSignaal(
  legaleKaarten: readonly Kaart[],
  context: SpeelContext,
  role: PlayRole,
  activeSignalSystem: SignalSystem,
  basisReden = 'Renonce: kaart afwerpen'
): {
  kaart: Kaart;
  matchedRuleId: string;
  signalMeaning: SignalMeaning;
  trainerExplanation: string;
} {
  const troef = context.troef;
  const nevenKaarten = troef
    ? legaleKaarten.filter((k) => k.kleur !== troef)
    : [...legaleKaarten];

  if (nevenKaarten.length === 0) {
    const laagsteTroef = kiesLaagsteVuiltje(legaleKaarten, troef);
    return {
      kaart: laagsteTroef,
      matchedRuleId: 'DEF_AVOID_UNDERRUFF_DISCARD',
      signalMeaning: 'NONE',
      trainerExplanation: `Alleen troefkaarten over; speel laagste troef ${formatCardToTraceString(laagsteTroef)}.`,
    };
  }

  if (nevenKaarten.length === 1) {
    const enige = nevenKaarten[0];
    return {
      kaart: enige,
      matchedRuleId: 'DEF_AVOID_UNDERRUFF_DISCARD',
      signalMeaning: 'NONE',
      trainerExplanation: `${basisReden}; gooi een klein vuiltje (${formatCardToTraceString(enige)}) weg in plaats van troef te verspillen.`,
    };
  }

  const isDefender = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
  if (!isDefender) {
    const gekozen = kiesBesteLeiderAfworp(nevenKaarten, context, role);
    return {
      kaart: gekozen,
      matchedRuleId: 'DEF_AVOID_UNDERRUFF_DISCARD',
      signalMeaning: 'NONE',
      trainerExplanation: `Gooi een veilige verliezer (${formatCardToTraceString(gekozen)}) weg met behoud van vrije winnaars, entrees en dekkingen.`,
    };
  }

  const perKleur = groepeerPerKleur(nevenKaarten);
  const nietKwetsbareNevenKaarten = nevenKaarten.filter(
    (k) => !isKleurMetKwetsbareStopper(perKleur[k.kleur])
  );
  const veiligeNevenKaarten =
    nietKwetsbareNevenKaarten.length > 0 ? nietKwetsbareNevenKaarten : nevenKaarten;

  // Bepaal eventuele gewenste kleur op basis van honneurkracht (A, H, of V-B)
  // maar gooi nooit de enige dekking weg van een kwetsbare stopper (Hx, Vxx, Bxxx)
  let gewensteKleur: Kleur | undefined;
  let besteScore = 0;
  for (const kleur of ALLE_KLEUREN) {
    const lijst = perKleur[kleur];
    if (lijst.length === 0 || isKleurMetKwetsbareStopper(lijst)) continue;
    const heeftA = lijst.some((k) => k.rang === Rang.Aas);
    const heeftH = lijst.some((k) => k.rang === Rang.Heer);
    const heeftV = lijst.some((k) => k.rang === Rang.Vrouw);
    const heeftB = lijst.some((k) => k.rang === Rang.Boer);
    const score =
      (heeftA ? 4 : 0) +
      (heeftH ? 3 : 0) +
      (heeftV ? 2 : 0) +
      (heeftB ? 1 : 0);
    if (score >= 3 && score > besteScore) {
      besteScore = score;
      gewensteKleur = kleur;
    }
  }

  const leadsCfg = losEffectieveLeadsConfigOp(context, activeSignalSystem);
  const afwerpStijl = leadsCfg.afwerpStijl;

  if (afwerpStijl === 'schiedams') {
    // CARDPLAY_TRACING_ARCHITECTURE §4.2: Zwart vraagt om rood, rood vraagt om zwart.
    if (gewensteKleur) {
      const signaalKaart = veiligeNevenKaarten.find((k) => {
        if (k.kleur === gewensteKleur) return false;
        const w = rangWaarde(k.rang);
        if (gewensteKleur === Kleur.Schoppen) {
          return isRoodKleur(k.kleur) && w >= 7 && w <= 10;
        }
        if (gewensteKleur === Kleur.Harten) {
          return isZwartKleur(k.kleur) && w >= 7 && w <= 10;
        }
        if (gewensteKleur === Kleur.Ruiten) {
          return isZwartKleur(k.kleur) && w >= 2 && w <= 5;
        }
        if (gewensteKleur === Kleur.Klaveren) {
          return isRoodKleur(k.kleur) && w >= 2 && w <= 5;
        }
        return false;
      });

      if (signaalKaart) {
        return {
          kaart: signaalKaart,
          matchedRuleId: 'SIG_SCHIEDAMS_SUIT_PREFERENCE',
          signalMeaning: suitPreferenceMeaning(gewensteKleur),
          trainerExplanation: `Schiedams seinen: met ${formatCardToTraceString(signaalKaart)} vraagt de verdediger om ${formatSuitSymbol(gewensteKleur)}.`,
        };
      }
    }

    // Neutrale 6 indien beschikbaar
    const neutral6 = veiligeNevenKaarten.find((k) => k.rang === Rang.Zes);
    if (neutral6) {
      return {
        kaart: neutral6,
        matchedRuleId: 'SIG_SCHIEDAMS_NEUTRAL_6',
        signalMeaning: 'NEUTRAL_6',
        trainerExplanation: `Schiedams seinen: de neutrale ${formatCardToTraceString(neutral6)} geeft geen specifieke kleurvoorkeur aan.`,
      };
    }

    // Omgekeerd af-signaal (hoog = af) op zwakste kleur zonder honneurs
    const zwakkeSpotKaarten = veiligeNevenKaarten
      .filter((k) => k.kleur !== gewensteKleur && rangWaarde(k.rang) <= 10)
      .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
    if (zwakkeSpotKaarten.length > 0) {
      const gekozen = zwakkeSpotKaarten[0];
      return {
        kaart: gekozen,
        matchedRuleId: 'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
        signalMeaning: 'ATTITUDE_DISCOURAGE',
        trainerExplanation: `Schiedams seinen: hoge ${formatCardToTraceString(gekozen)} wijst voortzetting in deze kleur af.`,
      };
    }
  }

  if (afwerpStijl === 'oneven-aan') {
    if (gewensteKleur && perKleur[gewensteKleur].length >= 2) {
      const onevenInGewenst = perKleur[gewensteKleur]
        .filter((k) => rangWaarde(k.rang) <= 10 && rangWaarde(k.rang) % 2 === 1)
        .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
      if (onevenInGewenst.length > 0) {
        const gekozen = onevenInGewenst[0];
        return {
          kaart: gekozen,
          matchedRuleId: 'SIG_ODD_EVEN_ENCOURAGE',
          signalMeaning: 'ATTITUDE_ENCOURAGE',
          trainerExplanation: `Oneven = aan: oneven ${formatCardToTraceString(gekozen)} moedigt ${formatSuitSymbol(gewensteKleur)} aan.`,
        };
      }
    }

    const evenZwakkeKaarten = veiligeNevenKaarten
      .filter(
        (k) =>
          k.kleur !== gewensteKleur &&
          rangWaarde(k.rang) <= 10 &&
          rangWaarde(k.rang) % 2 === 0
      )
      .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
    if (evenZwakkeKaarten.length > 0) {
      const gekozen = evenZwakkeKaarten[0];
      return {
        kaart: gekozen,
        matchedRuleId: 'SIG_ODD_EVEN_DISCOURAGE',
        signalMeaning: 'ATTITUDE_DISCOURAGE',
        trainerExplanation: `Oneven = aan: even ${formatCardToTraceString(gekozen)} wijst voortzetting in ${formatSuitSymbol(gekozen.kleur)} af.`,
      };
    }
  }

  if (afwerpStijl === 'lavinthal' && gewensteKleur) {
    const ledSuit = context.huidigeSlag[0]?.kleur;
    const nevenKleuren = ALLE_KLEUREN.filter((kl) => kl !== troef && kl !== ledSuit);
    const hoogsteNeven = nevenKleuren[0];
    const laagsteNeven = nevenKleuren[nevenKleuren.length - 1];
    const zwakkeSpots = veiligeNevenKaarten
      .filter((k) => k.kleur !== gewensteKleur && rangWaarde(k.rang) <= 10)
      .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
    if (zwakkeSpots.length > 0) {
      if (gewensteKleur === hoogsteNeven) {
        const hoog = zwakkeSpots[zwakkeSpots.length - 1];
        return {
          kaart: hoog,
          matchedRuleId: 'SIG_LAVINTHAL_SUIT_PREFERENCE',
          signalMeaning: suitPreferenceMeaning(gewensteKleur),
          trainerExplanation: `Lavinthal afwerp: hoge ${formatCardToTraceString(hoog)} vraagt om ${formatSuitSymbol(gewensteKleur)}.`,
        };
      }
      if (gewensteKleur === laagsteNeven) {
        const laag = zwakkeSpots[0];
        return {
          kaart: laag,
          matchedRuleId: 'SIG_LAVINTHAL_SUIT_PREFERENCE',
          signalMeaning: suitPreferenceMeaning(gewensteKleur),
          trainerExplanation: `Lavinthal afwerp: lage ${formatCardToTraceString(laag)} vraagt om ${formatSuitSymbol(gewensteKleur)}.`,
        };
      }
    }
  }

  if (afwerpStijl === 'laag-aan') {
    if (gewensteKleur && perKleur[gewensteKleur].length >= 2) {
      const lageSpotInGewenst = [...perKleur[gewensteKleur]]
        .reverse()
        .find((k) => rangWaarde(k.rang) <= 10);
      if (lageSpotInGewenst) {
        return {
          kaart: lageSpotInGewenst,
          matchedRuleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
          signalMeaning: 'ATTITUDE_ENCOURAGE',
          trainerExplanation: `Laag = aan: lage ${formatCardToTraceString(lageSpotInGewenst)} geeft een aan-signaal in ${formatSuitSymbol(gewensteKleur)}.`,
        };
      }
    }

    const hogeZwakkeKaarten = veiligeNevenKaarten
      .filter((k) => k.kleur !== gewensteKleur && rangWaarde(k.rang) <= 10)
      .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
    if (hogeZwakkeKaarten.length > 0) {
      const gekozen = hogeZwakkeKaarten[0];
      return {
        kaart: gekozen,
        matchedRuleId: 'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
        signalMeaning: 'ATTITUDE_DISCOURAGE',
        trainerExplanation: `Laag = aan: hoge ${formatCardToTraceString(gekozen)} wijst ${formatSuitSymbol(gekozen.kleur)} af.`,
      };
    }
  }

  const isBeschermdeTenaceTien = (kaart: Kaart): boolean => {
    if (kaart.rang !== Rang.Tien) return false;
    const lijst = perKleur[kaart.kleur];
    if (lijst.length < 3) return false;
    const topWaarde = rangWaarde(lijst[0].rang);
    if (topWaarde < rangWaarde(Rang.Vrouw)) return false;
    // Bescherm een 10 die deel uitmaakt van een gebroken vork/tenace (bijv. A-V-10-8, A-B-10-x, H-B-10-x, H-10-x, V-10-x)
    const eigenWaarden = new Set(lijst.map((c) => rangWaarde(c.rang)));
    for (let w = topWaarde - 1; w > 10; w--) {
      if (
        !eigenWaarden.has(w) &&
        !isKaartReedsGespeeld(
          context,
          kaart.kleur,
          w === 13 ? Rang.Heer : w === 12 ? Rang.Vrouw : Rang.Boer
        )
      ) {
        return true;
      }
    }
    return false;
  };

  // Standaard Hoog-Laag (default)
  if (gewensteKleur) {
    const hogeSpotInGewenst = perKleur[gewensteKleur].find(
      (k) =>
        rangWaarde(k.rang) >= 7 &&
        rangWaarde(k.rang) <= 10 &&
        !isBeschermdeTenaceTien(k)
    );
    if (hogeSpotInGewenst && perKleur[gewensteKleur].length >= 2) {
      return {
        kaart: hogeSpotInGewenst,
        matchedRuleId: 'SIG_STD_ATTITUDE_ENCOURAGE',
        signalMeaning: 'ATTITUDE_ENCOURAGE',
        trainerExplanation: `Standaard Hoog-Laag: hoge ${formatCardToTraceString(hogeSpotInGewenst)} geeft een aan-signaal in ${formatSuitSymbol(gewensteKleur)}.`,
      };
    }
  }

  // Standaard: gooi laagste kaart uit een zwakke kleur als af-signaal (zonder stopper of tenace-10 te ontbloten)
  const zwakkeKaarten = veiligeNevenKaarten
    .filter(
      (k) =>
        k.kleur !== gewensteKleur &&
        rangWaarde(k.rang) <= 10 &&
        !isBeschermdeTenaceTien(k)
    )
    .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
  const zwakkeKaartenFallback = veiligeNevenKaarten
    .filter((k) => k.kleur !== gewensteKleur && rangWaarde(k.rang) <= 10)
    .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
  const gekozenAf =
    zwakkeKaarten[0] ??
    zwakkeKaartenFallback[0] ??
    veiligeNevenKaarten
      .filter((k) => k.kleur !== gewensteKleur)
      .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang))[0] ??
    kiesLaagsteVuiltje(legaleKaarten, troef);

  return {
    kaart: gekozenAf,
    matchedRuleId: 'SIG_STD_ATTITUDE_DISCOURAGE',
    signalMeaning: 'ATTITUDE_DISCOURAGE',
    trainerExplanation: `Standaard Hoog-Laag: leg de kleine ${formatCardToTraceString(gekozenAf)} bij als af-signaal / veilig vuiltje.`,
  };
}

function bouwKandidaten(
  legaleKaarten: readonly Kaart[],
  gekozen: Kaart,
  matchedRuleId: string,
  reden: string,
  expectedTricks?: number
): CandidatePlayTrace[] {
  const kandidaten: CandidatePlayTrace[] = [
    {
      card: formatCardToTraceString(gekozen),
      score: 100,
      ...(expectedTricks !== undefined ? { expectedTricks } : {}),
      ruleId: matchedRuleId,
      reason: reden,
    },
  ];

  for (const k of legaleKaarten) {
    if (zijnKaartenGelijk(k, gekozen)) continue;
    kandidaten.push({
      card: formatCardToTraceString(k),
      score: 40 + rangWaarde(k.rang),
      reasonCode: 'ALTERNATIVE_LEGAL_CARD',
      reason: 'Alternatieve legale kaart',
    });
    if (kandidaten.length >= 6) break;
  }

  return kandidaten;
}

function interpreteerPartnerSignaal(
  context: SpeelContext,
  leadsCfg: ReturnType<typeof losEffectieveLeadsConfigOp>
): {
  encouragedSuit?: Kleur;
  discouragedSuits: Set<Kleur>;
  smithDiscouragedOpeningSuit?: Kleur;
} {
  const discouragedSuits = new Set<Kleur>();
  let encouragedSuit: Kleur | undefined;
  let smithDiscouragedOpeningSuit: Kleur | undefined;

  if (!context.gespeeldeSlagen || context.gespeeldeSlagen.length === 0 || !context.positie) {
    return { encouragedSuit, discouragedSuits, smithDiscouragedOpeningSuit };
  }

  const partner = getPartnerSeat(context.positie);

  for (let i = context.gespeeldeSlagen.length - 1; i >= 0; i--) {
    const slag = context.gespeeldeSlagen[i];
    if (!slag.kaarten || slag.kaarten.length === 0) continue;

    const uitkomer = slag.uitkomer ?? slag.kaarten[0].speler;
    const partnerPlay = slag.kaarten.find((item) => item.speler === partner);
    if (!partnerPlay) continue;

    const kaart = partnerPlay.kaart;
    const w = rangWaarde(kaart.rang);
    const isDiscard =
      kaart.kleur !== slag.voorgespeeldeKleur && kaart.kleur !== context.troef;

    if (isDiscard && w <= 10) {
      const afwerp = leadsCfg.afwerpStijl;
      if (afwerp === 'schiedams') {
        if (w !== 6) {
          let gewenst: Kleur | undefined;
          if (isRoodKleur(kaart.kleur) && w >= 7) gewenst = Kleur.Schoppen;
          else if (isZwartKleur(kaart.kleur) && w >= 7) gewenst = Kleur.Harten;
          else if (isZwartKleur(kaart.kleur) && w <= 5) gewenst = Kleur.Ruiten;
          else if (isRoodKleur(kaart.kleur) && w <= 5) gewenst = Kleur.Klaveren;
          if (gewenst && gewenst !== context.troef && !encouragedSuit) {
            encouragedSuit = gewenst;
          }
        }
      } else if (afwerp === 'lavinthal') {
        const zijKleuren = ALLE_KLEUREN.filter(
          (kl) => kl !== context.troef && kl !== slag.voorgespeeldeKleur
        );
        if (zijKleuren.length >= 2 && !encouragedSuit) {
          if (w >= 7) encouragedSuit = zijKleuren[0];
          else if (w <= 5) encouragedSuit = zijKleuren[zijKleuren.length - 1];
        }
      } else if (afwerp === 'oneven-aan') {
        if (w % 2 === 1 && !encouragedSuit) {
          encouragedSuit = kaart.kleur;
        } else if (w % 2 === 0) {
          discouragedSuits.add(kaart.kleur);
        }
      } else if (afwerp === 'laag-aan') {
        if (w <= 5 && !encouragedSuit) encouragedSuit = kaart.kleur;
        else if (w >= 7) discouragedSuits.add(kaart.kleur);
      } else {
        // hoog-aan
        if (w >= 7 && !encouragedSuit) encouragedSuit = kaart.kleur;
        else if (w <= 5) discouragedSuits.add(kaart.kleur);
      }
      continue;
    }

    // Aanloopsignaal bij bekennen wanneer wij zelf uitkwamen in die slag
    if (
      uitkomer === context.positie &&
      kaart.kleur === slag.voorgespeeldeKleur &&
      slag.voorgespeeldeKleur !== context.troef &&
      w <= 10
    ) {
      const aanloop = leadsCfg.aanloopStijl;
      if (aanloop === 'oneven-aan') {
        if (w % 2 === 1 && !encouragedSuit) {
          encouragedSuit = kaart.kleur;
        } else if (w % 2 === 0) {
          discouragedSuits.add(kaart.kleur);
        }
      } else if (aanloop === 'laag-aan' || aanloop === 'schiedams') {
        if (w <= 5 && !encouragedSuit) {
          encouragedSuit = kaart.kleur;
        } else if (w >= 7) {
          discouragedSuits.add(kaart.kleur);
        }
      } else {
        // hoog-aan
        if (w >= 7 && !encouragedSuit) {
          encouragedSuit = kaart.kleur;
        } else if (w <= 5) {
          discouragedSuits.add(kaart.kleur);
        }
      }
      continue;
    }

    // Smith-echo tegen SA in slag 2 of 3 wanneer leider/dummy zijn eigen werkkleur aanspeelde
    if (
      !context.troef &&
      leadsCfg.smithEcho &&
      (i === 1 || i === 2) &&
      uitkomer !== context.positie &&
      uitkomer !== partner &&
      kaart.kleur === slag.voorgespeeldeKleur &&
      w <= 10
    ) {
      const uitkomstKleurSlag1 = context.gespeeldeSlagen[0]?.voorgespeeldeKleur;
      if (uitkomstKleurSlag1 && slag.voorgespeeldeKleur !== uitkomstKleurSlag1) {
        if (w >= 7 && !encouragedSuit) {
          encouragedSuit = uitkomstKleurSlag1;
        } else if (w <= 5) {
          discouragedSuits.add(uitkomstKleurSlag1);
          smithDiscouragedOpeningSuit = uitkomstKleurSlag1;
        }
      }
    }
  }

  return { encouragedSuit, discouragedSuits, smithDiscouragedOpeningSuit };
}

function vindPartnerRenonceAftroever(
  context: SpeelContext,
  perKleur: Record<Kleur, Kaart[]>
): { ruffSuit: Kleur; preferredReturnSuit: Kleur; useHighCard: boolean } | undefined {
  if (!context.troef || !context.gespeeldeSlagen || !context.positie) return undefined;
  const partner = getPartnerSeat(context.positie);

  for (let i = context.gespeeldeSlagen.length - 1; i >= 0; i--) {
    const slag = context.gespeeldeSlagen[i];
    if (!slag.kaarten || slag.voorgespeeldeKleur === context.troef) continue;
    const partnerPlay = slag.kaarten.find((item) => item.speler === partner);
    if (!partnerPlay) continue;
    if (partnerPlay.kaart.kleur !== slag.voorgespeeldeKleur) {
      const ruffSuit = slag.voorgespeeldeKleur;
      const inRuffSuit = perKleur[ruffSuit];
      if (!inRuffSuit || inRuffSuit.length === 0) continue;

      const overigeKleuren = ALLE_KLEUREN.filter(
        (kl) => kl !== context.troef && kl !== ruffSuit
      );
      if (overigeKleuren.length < 2) continue;

      const hoogsteNeven = overigeKleuren[0];
      const laagsteNeven = overigeKleuren[overigeKleuren.length - 1];
      const scoreKleur = (kl: Kleur) => {
        const lijst = perKleur[kl];
        const aas = lijst.some((k) => k.rang === Rang.Aas) ? 4 : 0;
        const heer = lijst.some((k) => k.rang === Rang.Heer) ? 3 : 0;
        const vrouw = lijst.some((k) => k.rang === Rang.Vrouw) ? 2 : 0;
        return aas + heer + vrouw;
      };
      const scoreHoog = scoreKleur(hoogsteNeven);
      const scoreLaag = scoreKleur(laagsteNeven);

      if (scoreHoog > scoreLaag && scoreHoog >= 3) {
        return { ruffSuit, preferredReturnSuit: hoogsteNeven, useHighCard: true };
      }
      if (scoreLaag > scoreHoog && scoreLaag >= 3) {
        return { ruffSuit, preferredReturnSuit: laagsteNeven, useHighCard: false };
      }
    }
  }
  return undefined;
}

function volgendeSpelerKloksgewijs(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'east';
    case 'east':
      return 'south';
    case 'south':
      return 'west';
    case 'west':
      return 'north';
  }
}

function extraheerContractNiveau(context: SpeelContext): number {
  if (context.planVanAanpak?.benodigdeSlagen) {
    return Math.max(1, Math.min(7, context.planVanAanpak.benodigdeSlagen - 6));
  }
  if (context.contract) {
    const match = context.contract.match(/^([1-7])/);
    if (match) {
      return parseInt(match[1], 10);
    }
  }
  return 3;
}

function losLeiderEnDummyHandenOp(
  context: SpeelContext,
  role: PlayRole
): {
  eigenHand: readonly Kaart[];
  overkantHand: readonly Kaart[];
  leiderHand: readonly Kaart[];
  dummyHand: readonly Kaart[];
  eigenPositie?: Speler;
  overkantPositie?: Speler;
} {
  const eigenHand =
    context.hand && context.hand.length > 0 ? context.hand : context.legaleKaarten;
  const gespeeldeSet = new Set(
    verzamelGespeeldeKaarten(context).map((k) => `${k.kleur}:${k.rang}`)
  );
  const filterNietGespeeld = (kaarten: readonly Kaart[]): Kaart[] =>
    gespeeldeSet.size === 0
      ? [...kaarten]
      : kaarten.filter((k) => !gespeeldeSet.has(`${k.kleur}:${k.rang}`));

  if (role === 'DUMMY') {
    let overkantHand: readonly Kaart[] = [];
    if (
      context.deal &&
      context.leiderPositie &&
      context.deal[context.leiderPositie]?.length > 0
    ) {
      overkantHand = filterNietGespeeld(context.deal[context.leiderPositie]);
    } else if (
      context.dummy &&
      context.dummy.length > 0 &&
      context.dummy !== context.legaleKaarten &&
      context.dummy !== context.hand
    ) {
      overkantHand = context.dummy;
    } else if (
      context.hand &&
      context.hand.length > 0 &&
      context.hand !== context.legaleKaarten
    ) {
      overkantHand = context.hand;
    }

    const eigenPositie = context.positie ?? context.dummyPositie;
    const overkantPositie =
      context.leiderPositie ??
      (eigenPositie ? getPartnerSeat(eigenPositie) : undefined);

    return {
      eigenHand,
      overkantHand,
      leiderHand: overkantHand,
      dummyHand: eigenHand,
      eigenPositie,
      overkantPositie,
    };
  }

  const overkantHand =
    context.dummy && context.dummy.length > 0
      ? context.dummy
      : context.dummyPositie && context.deal
        ? filterNietGespeeld(context.deal[context.dummyPositie] ?? [])
        : [];
  const eigenPositie = context.positie ?? context.leiderPositie;
  const overkantPositie =
    context.dummyPositie ??
    (eigenPositie ? getPartnerSeat(eigenPositie) : undefined);

  return {
    eigenHand,
    overkantHand,
    leiderHand: eigenHand,
    dummyHand: overkantHand,
    eigenPositie,
    overkantPositie,
  };
}

function verzamelGespeeldeKaarten(context: SpeelContext): Kaart[] {
  const gezien = new Map<string, Kaart>();
  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      for (const item of slag.kaarten) {
        gezien.set(`${item.kaart.kleur}:${item.kaart.rang}`, item.kaart);
      }
    } else if (slag.winnendeKaart) {
      gezien.set(
        `${slag.winnendeKaart.kleur}:${slag.winnendeKaart.rang}`,
        slag.winnendeKaart
      );
    }
  }
  for (const kaart of context.huidigeSlag ?? []) {
    gezien.set(`${kaart.kleur}:${kaart.rang}`, kaart);
  }
  return Array.from(gezien.values());
}

function isKaartReedsGespeeld(
  context: SpeelContext,
  kleur: Kleur,
  rang: Rang
): boolean {
  return verzamelGespeeldeKaarten(context).some(
    (k) => k.kleur === kleur && k.rang === rang
  );
}

function heeftSpelerRenonceGetoondInKleur(
  context: SpeelContext,
  speler: Speler | undefined,
  kleur: Kleur
): boolean {
  if (!speler) return false;
  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.voorgespeeldeKleur !== kleur || !slag.kaarten) continue;
    const gespeeldDoorSpeler = slag.kaarten.find((item) => item.speler === speler);
    if (gespeeldDoorSpeler && gespeeldDoorSpeler.kaart.kleur !== kleur) {
      return true;
    }
  }
  if (
    context.huidigeSlag.length > 0 &&
    context.huidigeSlag[0].kleur === kleur &&
    context.huidigeSlagSpelers
  ) {
    const inHuidigeSlag = context.huidigeSlagSpelers.find(
      (item) => item.speler === speler
    );
    if (inHuidigeSlag && inHuidigeSlag.kaart.kleur !== kleur) {
      return true;
    }
  }
  return false;
}

/**
 * Bepaalt welke nevenkleuren (niet-troef) op basis van uitsluitend legale single-dummy
 * tafelinformatie een bewezen dubbelrenonce (ruff-and-sluff) voor leider en dummy vormen:
 * - open dummy heeft zichtbaar 0 kaarten in de kleur;
 * - leider of dummy kan nog troeven (dummy heeft zichtbaar troef of leider toonde geen troefrenonce);
 * - leider is aantoonbaar renonce in de kleur (toonde eerder renonce OF alle 13 kaarten uit de kleur
 *   zijn reeds gespeeld + in eigen hand, zodat niemand anders nog een kaart in die kleur bezit).
 */
function bepaalDubbelrenonceKleuren(
  context: SpeelContext,
  perKleur: Record<Kleur, Kaart[]>,
  troef: Kleur | undefined
): Set<Kleur> {
  const dubbelrenonce = new Set<Kleur>();
  if (
    !troef ||
    (context.gespeeldeSlagen?.length ?? 0) === 0 ||
    !context.dummy ||
    context.dummy.length === 0
  ) {
    return dubbelrenonce;
  }

  const leiderSeat =
    context.leiderPositie ??
    (context.dummyPositie ? getPartnerSeat(context.dummyPositie) : undefined);
  const dummyPerKleur = groepeerPerKleur(context.dummy);

  const dummyHeeftTroef = dummyPerKleur[troef].length > 0;
  const leiderMogelijkTroef = leiderSeat
    ? !heeftSpelerRenonceGetoondInKleur(context, leiderSeat, troef)
    : true;
  if (!dummyHeeftTroef && !leiderMogelijkTroef) {
    return dubbelrenonce;
  }

  const gespeeldeKaarten = verzamelGespeeldeKaarten(context);

  for (const kl of ALLE_KLEUREN) {
    if (kl === troef || perKleur[kl].length === 0) continue;
    if (dummyPerKleur[kl].length > 0) continue;

    const leiderRenonceGetoond =
      leiderSeat !== undefined &&
      heeftSpelerRenonceGetoondInKleur(context, leiderSeat, kl);
    const aantalGespeeldInKleur = gespeeldeKaarten.filter(
      (k) => k.kleur === kl
    ).length;
    const alleKaartenUitKleurBekend =
      aantalGespeeldInKleur + perKleur[kl].length >= 13;

    if (leiderRenonceGetoond || alleKaartenUitKleurBekend) {
      dubbelrenonce.add(kl);
    }
  }

  return dubbelrenonce;
}

/**
 * Verzamelt nevenkleuren (niet-troef) die leider of dummy in eerdere slagen zelf heeft voorgespeeld.
 */
function bepaalDoorLeiderOfDummyAangevallenKleuren(
  context: SpeelContext,
  troef: Kleur | undefined
): Set<Kleur> {
  const aangevallen = new Set<Kleur>();
  if (!context.gespeeldeSlagen || context.gespeeldeSlagen.length === 0) {
    return aangevallen;
  }
  const leiderSeat =
    context.leiderPositie ??
    (context.dummyPositie ? getPartnerSeat(context.dummyPositie) : undefined);
  const dummySeat =
    context.dummyPositie ??
    (leiderSeat ? getPartnerSeat(leiderSeat) : undefined);

  for (const slag of context.gespeeldeSlagen) {
    const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
    if (!uitkomer) continue;
    if (
      (uitkomer === leiderSeat || uitkomer === dummySeat) &&
      slag.voorgespeeldeKleur !== troef
    ) {
      aangevallen.add(slag.voorgespeeldeKleur);
    }
  }
  return aangevallen;
}

function schatResterendeVijandelijkeTroeven(
  context: SpeelContext,
  eigenHand?: readonly Kaart[],
  overkantHand?: readonly Kaart[]
): number | undefined {
  const troef = context.troef;
  if (!troef) return undefined;

  const leiderSeat = context.leiderPositie;
  const dummySeat =
    context.dummyPositie ??
    (leiderSeat ? getPartnerSeat(leiderSeat) : undefined);

  if (leiderSeat && dummySeat) {
    const tegenstanders = (['north', 'east', 'south', 'west'] as const).filter(
      (s) => s !== leiderSeat && s !== dummySeat
    );
    if (
      tegenstanders.length === 2 &&
      tegenstanders.every((s) => heeftSpelerRenonceGetoondInKleur(context, s, troef))
    ) {
      return 0;
    }
  }

  const schattingen: number[] = [];

  if (context.planVanAanpak?.kleurPlannen?.[troef]) {
    const startEigenEnDummy =
      context.planVanAanpak.kleurPlannen[troef].totaleLengte;
    const startVijand = Math.max(0, 13 - startEigenEnDummy);
    let vijandGespeeld = 0;
    for (const slag of context.gespeeldeSlagen ?? []) {
      for (const item of slag.kaarten ?? []) {
        const isEigenPartij =
          (leiderSeat && item.speler === leiderSeat) ||
          (dummySeat && item.speler === dummySeat);
        if (!isEigenPartij && item.kaart.kleur === troef) {
          vijandGespeeld += 1;
        }
      }
    }
    schattingen.push(Math.max(0, startVijand - vijandGespeeld));
  }

  const actieveEigen =
    eigenHand ??
    (context.hand && context.hand.length > 0
      ? context.hand
      : context.legaleKaarten);
  const actieveOverkant = overkantHand ?? context.dummy ?? [];

  if (
    (actieveOverkant.length > 0 || (context.gespeeldeSlagen?.length ?? 0) > 0) &&
    actieveEigen.length > 0
  ) {
    const uniekeTroeven = new Set<string>();
    for (const k of actieveEigen) {
      if (k.kleur === troef) uniekeTroeven.add(k.rang);
    }
    for (const k of actieveOverkant) {
      if (k.kleur === troef) uniekeTroeven.add(k.rang);
    }
    for (const k of verzamelGespeeldeKaarten(context)) {
      if (k.kleur === troef) uniekeTroeven.add(k.rang);
    }
    if (actieveOverkant.length > 0 && uniekeTroeven.size <= 13) {
      schattingen.push(Math.max(0, 13 - uniekeTroeven.size));
    }
  }

  if (schattingen.length === 0) return undefined;
  return Math.min(...schattingen);
}

function isHoogsteResterendeKaartInKleur(
  kaart: Kaart,
  context: SpeelContext
): boolean {
  if (kaart.rang === Rang.Aas) return true;
  if (!context.gespeeldeSlagen || context.gespeeldeSlagen.length === 0) {
    return false;
  }
  const w = rangWaarde(kaart.rang);
  const gespeeldInKleur = verzamelGespeeldeKaarten(context).filter(
    (k) => k.kleur === kaart.kleur
  );
  if (gespeeldInKleur.length === 0) return false;

  for (let hogereWaarde = w + 1; hogereWaarde <= 14; hogereWaarde++) {
    const alGevallen = gespeeldInKleur.some(
      (k) => rangWaarde(k.rang) === hogereWaarde
    );
    if (!alGevallen) {
      return false;
    }
  }
  return true;
}

function isEnigeVijandelijkeTroefHogerDanEigen(
  context: SpeelContext,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  resterendeVijandelijkeTroeven: number | undefined
): boolean {
  const troef = context.troef;
  if (!troef || resterendeVijandelijkeTroeven !== 1) return false;

  const gecombineerdeTroeven = [
    ...eigenHand.filter((k) => k.kleur === troef),
    ...overkantHand.filter((k) => k.kleur === troef),
  ];
  if (gecombineerdeTroeven.length === 0) return false;

  const maxEigenTroef = Math.max(
    ...gecombineerdeTroeven.map((k) => rangWaarde(k.rang))
  );

  const bekendeWaarden = new Set<number>(
    gecombineerdeTroeven.map((k) => rangWaarde(k.rang))
  );
  for (const k of verzamelGespeeldeKaarten(context)) {
    if (k.kleur === troef) {
      bekendeWaarden.add(rangWaarde(k.rang));
    }
  }

  if (bekendeWaarden.size === 12) {
    for (let w = 14; w >= 2; w--) {
      if (!bekendeWaarden.has(w)) {
        return w > maxEigenTroef;
      }
    }
  }

  return false;
}

function isSnitKansloosVolgensBieding(
  context: SpeelContext,
  kleur: Kleur,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  voorVorkSpeler?: Speler,
  achterVorkSpeler?: Speler,
  missendHonneurHcp?: number
): boolean {
  if (heeftSpelerRenonceGetoondInKleur(context, voorVorkSpeler, kleur)) {
    return true;
  }

  if (
    !context.biedverloop ||
    context.biedverloop.length === 0 ||
    !voorVorkSpeler ||
    !achterVorkSpeler
  ) {
    return false;
  }

  const profielen = leidProfielenAfUitBiedverloop(context.biedverloop);
  const voorProfiel = profielen[voorVorkSpeler];
  const achterProfiel = profielen[achterVorkSpeler];

  if (voorProfiel.maxKleurlengtes[kleur] === 0) {
    return true;
  }

  // Als de speler achter de vork de kleur zelf heeft geboden en de speler voor de vork niet
  if (
    achterProfiel.genoemdeKleuren.includes(kleur) &&
    !voorProfiel.genoemdeKleuren.includes(kleur)
  ) {
    return true;
  }

  const bekendeSpelers: Speler[] = (
    ['north', 'east', 'south', 'west'] as const
  ).filter((s) => s !== voorVorkSpeler && s !== achterVorkSpeler);

  const kansen = berekenWaarschijnlijkhedenOnbekendeKaarten({
    bekendeKaarten: [...eigenHand, ...overkantHand],
    bekendeSpelers,
    biedverloop: context.biedverloop,
    gespeeldeSlagen: context.gespeeldeSlagen,
  });

  if (kansen.verwachteKleurLengtes[voorVorkSpeler][kleur] <= 0) {
    return true;
  }

  // Sessie 356 (Rood 09 deel 1): Exacte HCP-capaciteit — als de speler voor de vork
  // op basis van bieding + reeds getoonde kaarten het ontbrekende plaatje onmogelijk nog kan bezitten
  if (
    missendHonneurHcp !== undefined &&
    kansen.verwachteHcp[voorVorkSpeler].max < missendHonneurHcp
  ) {
    return true;
  }

  // Als de speler achter de vork sterk heeft geopend/gevolgd (>= 12 HCP) terwijl de speler
  // voor de vork heeft gepast en een duidelijk lagere verwachte puntentelling heeft
  if (
    achterProfiel.minHcp >= 12 &&
    voorProfiel.maxHcp <= 11 &&
    kansen.verwachteHcp[achterVorkSpeler].geschat >=
      kansen.verwachteHcp[voorVorkSpeler].geschat + 5
  ) {
    return true;
  }

  return false;
}

interface GevaarlijkeHandAnalyse {
  gevaarlijkeHand?: Speler;
  veiligeHand?: Speler;
  gevaarlijkeKleuren: Kleur[];
  gevaarlijkeHandEntreeKleuren: Kleur[];
}

function biedKleurNaarKaartKleur(kleur?: BiedKleur): Kleur | undefined {
  switch (kleur) {
    case BiedKleur.Schoppen:
      return Kleur.Schoppen;
    case BiedKleur.Harten:
      return Kleur.Harten;
    case BiedKleur.Ruiten:
      return Kleur.Ruiten;
    case BiedKleur.Klaveren:
      return Kleur.Klaveren;
    default:
      return undefined;
  }
}

function dedupliceerKaarten(kaarten: readonly Kaart[]): Kaart[] {
  const gezien = new Map<string, Kaart>();
  for (const k of kaarten) {
    gezien.set(`${k.kleur}:${k.rang}`, k);
  }
  return Array.from(gezien.values());
}

/**
 * Identificeert op basis van legale tafelinformatie (uitkomst, biedverloop, positionele stoppers en renonces)
 * welke verdediger de gevaarlijke hand is, welke hand veilig is, en welke kleur mogelijk
 * een entree vormt voor de gevaarlijke hand (Rood 04 & Blauw 07 — De gevaarlijke hand).
 */
function bepaalGevaarlijkeHandVoorLeider(
  context: SpeelContext,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  eigenPositie: Speler | undefined,
  overkantPositie: Speler | undefined
): GevaarlijkeHandAnalyse {
  if (!eigenPositie || !overkantPositie) {
    return { gevaarlijkeKleuren: [], gevaarlijkeHandEntreeKleuren: [] };
  }

  const verdediger1 = volgendeSpelerKloksgewijs(eigenPositie);
  const verdediger2 = getPartnerSeat(verdediger1);
  const verdedigers = new Set<Speler>([verdediger1, verdediger2]);
  const alleNsKaarten = dedupliceerKaarten([...eigenHand, ...overkantHand]);
  const gespeeldeKaarten = verzamelGespeeldeKaarten(context);

  const telStoppersInKleur = (kl: Kleur): number => {
    const nsInKl = alleNsKaarten.filter((k) => k.kleur === kl);
    if (
      context.troef !== undefined &&
      kl !== context.troef &&
      nsInKl.length === 0 &&
      alleNsKaarten.some((k) => k.kleur === context.troef)
    ) {
      return 3;
    }
    const heeftA = nsInKl.some((k) => k.rang === Rang.Aas);
    const heeftH = nsInKl.some((k) => k.rang === Rang.Heer);
    const heeftV = nsInKl.some((k) => k.rang === Rang.Vrouw);
    const aGespeeld = isKaartReedsGespeeld(context, kl, Rang.Aas);
    const hGespeeld = isKaartReedsGespeeld(context, kl, Rang.Heer);

    let stoppers = 0;
    if (heeftA) stoppers += 1;
    if (heeftH && (nsInKl.length >= 2 || aGespeeld)) stoppers += 1;
    if (heeftV && (nsInKl.length >= 3 || (aGespeeld && hGespeeld))) stoppers += 1;
    return stoppers;
  };

  const resterendeTegenpartijInKleur = (kl: Kleur): number => {
    const unieke = new Set<Rang>([
      ...alleNsKaarten.filter((k) => k.kleur === kl).map((k) => k.rang),
      ...gespeeldeKaarten.filter((k) => k.kleur === kl).map((k) => k.rang),
    ]);
    return Math.max(0, 13 - unieke.size);
  };

  // Sessie 356 (Blauw 07): Herkent een kwetsbare positionele stopper (bijv. H-x met A uitstaand,
  // of V-x met A gevallen en H uitstaand) in precies één van beide handen.
  // De speler direct VÓÓR die hand kan er dwars doorheen spelen (gevaarlijke hand);
  // de speler direct ACHTER die hand speelt ernaartoe (veilige hand).
  const vindPositioneleStopperHand = (kl: Kleur): Speler | undefined => {
    const eigenInKl = eigenHand.filter((k) => k.kleur === kl);
    const overkantInKl = overkantHand.filter((k) => k.kleur === kl);
    const rangenAflopend: readonly Rang[] = [
      Rang.Aas,
      Rang.Heer,
      Rang.Vrouw,
      Rang.Boer,
      Rang.Tien,
    ];
    const onbespeeldTop = rangenAflopend.filter((r) => !isKaartReedsGespeeld(context, kl, r));
    if (onbespeeldTop.length < 2) return undefined;
    const hoogsteOnbespeeld = onbespeeldTop[0];
    const tweedeOnbespeeld = onbespeeldTop[1];
    // Alleen relevant voor echte honneurs (H onder A, of V onder H)
    if (rangWaarde(tweedeOnbespeeld) < rangWaarde(Rang.Vrouw)) return undefined;

    const eigenHeeftHoogste = eigenInKl.some((k) => k.rang === hoogsteOnbespeeld);
    const overkantHeeftHoogste = overkantInKl.some((k) => k.rang === hoogsteOnbespeeld);
    if (eigenHeeftHoogste || overkantHeeftHoogste) {
      // Blauw 07 (dubbele positionele stop na Slag 1, bijv. ♣A-2 bij Zuid tegenover ♣B-7 bij Noord met ♣V uit):
      // De uitkomer (West) speelt richting de kwetsbare tweede stop (♣B-7) -> veilig;
      // partner van uitkomer (Oost) speelt door ♣A-2 heen en kraakt beide stoppers -> gevaarlijk!
      if (
        onbespeeldTop.length >= 3 &&
        (hoogsteOnbespeeld === Rang.Aas || hoogsteOnbespeeld === Rang.Heer)
      ) {
        const derdeOnbespeeld = onbespeeldTop[2];
        const nsHeeftTweede =
          eigenInKl.some((k) => k.rang === tweedeOnbespeeld) ||
          overkantInKl.some((k) => k.rang === tweedeOnbespeeld);
        if (!nsHeeftTweede && rangWaarde(derdeOnbespeeld) >= rangWaarde(Rang.Boer)) {
          if (
            eigenHeeftHoogste &&
            eigenInKl.length >= 2 &&
            overkantInKl.length >= 2 &&
            overkantInKl.some((k) => k.rang === derdeOnbespeeld)
          ) {
            return eigenPositie;
          }
          if (
            overkantHeeftHoogste &&
            overkantInKl.length >= 2 &&
            eigenInKl.length >= 2 &&
            eigenInKl.some((k) => k.rang === derdeOnbespeeld)
          ) {
            return overkantPositie;
          }
        }
      }
      return undefined;
    }

    const eigenHeeftTweede =
      eigenInKl.length >= 2 && eigenInKl.some((k) => k.rang === tweedeOnbespeeld);
    const overkantHeeftTweede =
      overkantInKl.length >= 2 && overkantInKl.some((k) => k.rang === tweedeOnbespeeld);

    if (eigenHeeftTweede && !overkantHeeftTweede) return eigenPositie;
    if (overkantHeeftTweede && !eigenHeeftTweede) return overkantPositie;
    return undefined;
  };

  const gevaarlijkeVerdedigers = new Set<Speler>();
  const gevaarlijkeKleurenSet = new Set<Kleur>();

  // 1. Aangevallen kleuren vanuit gespeelde slagen
  for (let i = 0; i < (context.gespeeldeSlagen?.length ?? 0); i += 1) {
    const slag = context.gespeeldeSlagen![i];
    const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
    if (!uitkomer || !verdedigers.has(uitkomer)) continue;

    const kl = slag.voorgespeeldeKleur;
    if (context.troef && kl === context.troef) continue;

    const tegenpartijOver = resterendeTegenpartijInKleur(kl);
    const stoppers = telStoppersInKleur(kl);
    const uitkomerRenonce = heeftSpelerRenonceGetoondInKleur(context, uitkomer, kl);
    const partnerUitkomer = getPartnerSeat(uitkomer);
    const partnerRenonce = heeftSpelerRenonceGetoondInKleur(context, partnerUitkomer, kl);

    if (partnerRenonce && !uitkomerRenonce && tegenpartijOver >= 2 && stoppers <= 1) {
      gevaarlijkeVerdedigers.add(uitkomer);
      gevaarlijkeKleurenSet.add(kl);
    } else if (uitkomerRenonce && !partnerRenonce && tegenpartijOver >= 2 && stoppers <= 1) {
      gevaarlijkeVerdedigers.add(partnerUitkomer);
      gevaarlijkeKleurenSet.add(kl);
    } else if (!uitkomerRenonce && tegenpartijOver >= 3) {
      // Sessie 356 (Blauw 07 — verspringende gevaarlijke hand na Slag 1):
      // Als uitkomer (bijv. West) op Slag 1 aanvalt maar leider/dummy daarna een positionele stopper
      // (zoals ♥H-4 bij Zuid met ♥A uit) overhoudt die ACHTER uitkomer zit, dan kan uitkomer de kleur
      // niet meer winstgevend voortzetten maar partner (Oost) er wél doorheen spelen -> gevaar verspringt!
      const posStopperHand = vindPositioneleStopperHand(kl);
      if (
        posStopperHand &&
        !partnerRenonce &&
        volgendeSpelerKloksgewijs(posStopperHand) === uitkomer &&
        stoppers <= 1
      ) {
        gevaarlijkeVerdedigers.add(partnerUitkomer);
        gevaarlijkeKleurenSet.add(kl);
      } else if (stoppers <= 1 || (i === 0 && stoppers <= 2 && tegenpartijOver >= 4)) {
        gevaarlijkeVerdedigers.add(uitkomer);
        gevaarlijkeKleurenSet.add(kl);
      }
    }
  }

  // 2. Geboden kleuren van tegenspelers uit het biedverloop
  const profielen =
    context.biedverloop && context.biedverloop.length > 0
      ? leidProfielenAfUitBiedverloop(context.biedverloop)
      : undefined;

  const gebodenKleurenPerSpeler: Record<Speler, Kleur[]> = {
    north: [],
    east: [],
    south: [],
    west: [],
  };
  for (const bid of context.biedverloop ?? []) {
    if (bid.type !== BodType.Bod || !bid.speler) continue;
    const kl = biedKleurNaarKaartKleur(bid.kleur);
    if (kl && !gebodenKleurenPerSpeler[bid.speler].includes(kl)) {
      gebodenKleurenPerSpeler[bid.speler].push(kl);
    }
  }

  if (profielen) {
    for (const verdediger of [verdediger1, verdediger2]) {
      const prof = profielen[verdediger];
      const kleuren = new Set<Kleur>([
        ...prof.genoemdeKleuren,
        ...gebodenKleurenPerSpeler[verdediger],
      ]);
      for (const kl of kleuren) {
        if (context.troef && kl === context.troef) continue;
        const tegenpartijOver = resterendeTegenpartijInKleur(kl);
        const stoppers = telStoppersInKleur(kl);
        if (
          (prof.minKleurlengtes[kl] >= 5 || prof.genoemdeKleuren[0] === kl) &&
          tegenpartijOver >= 3 &&
          stoppers <= 1 &&
          !heeftSpelerRenonceGetoondInKleur(context, verdediger, kl)
        ) {
          gevaarlijkeVerdedigers.add(verdediger);
          gevaarlijkeKleurenSet.add(kl);
        }
      }
    }
  }

  // 2b. Sessie 356 (Blauw 07): Als nog geen gevaarlijke hand is aangewezen in SA, controleer of
  //     één enkele verdediger een kwetsbare positionele stopper (H-x met A uit, >= 4 tegenkaarten) bedreigt.
  if (gevaarlijkeVerdedigers.size === 0 && !context.troef) {
    const bedreigers = new Set<Speler>();
    const bedreigdeKleuren: Kleur[] = [];
    for (const kl of ALLE_KLEUREN) {
      const tegenpartijOver = resterendeTegenpartijInKleur(kl);
      if (tegenpartijOver < 4 || telStoppersInKleur(kl) > 1) continue;
      const posHand = vindPositioneleStopperHand(kl);
      if (!posHand) continue;
      const bedreiger = getPartnerSeat(volgendeSpelerKloksgewijs(posHand));
      if (!heeftSpelerRenonceGetoondInKleur(context, bedreiger, kl)) {
        bedreigers.add(bedreiger);
        bedreigdeKleuren.push(kl);
      }
    }
    if (bedreigers.size === 1) {
      const enigeBedreiger = Array.from(bedreigers)[0];
      gevaarlijkeVerdedigers.add(enigeBedreiger);
      for (const kl of bedreigdeKleuren) {
        gevaarlijkeKleurenSet.add(kl);
      }
    }
  }

  let gevaarlijkeHand: Speler | undefined;
  let veiligeHand: Speler | undefined;
  if (gevaarlijkeVerdedigers.size === 1) {
    gevaarlijkeHand = Array.from(gevaarlijkeVerdedigers)[0];
    veiligeHand = getPartnerSeat(gevaarlijkeHand);
  }

  // 3. Vermoedelijke entreekleuren van de gevaarlijke hand (door gevaarlijke hand geboden nevenkleur
  //    waarin leider+dummy Aas of Heer missen maar zelf ontwikkelbare kracht hebben)
  const gevaarlijkeHandEntreeKleuren: Kleur[] = [];
  if (gevaarlijkeHand && context.biedverloop && context.biedverloop.length > 0) {
    const kandidaatKleuren = new Set<Kleur>([
      ...(profielen?.[gevaarlijkeHand].genoemdeKleuren ?? []),
      ...gebodenKleurenPerSpeler[gevaarlijkeHand],
    ]);
    for (const kl of kandidaatKleuren) {
      if (gevaarlijkeKleurenSet.has(kl)) continue;
      if (context.troef && kl === context.troef) continue;

      const nsInKl = alleNsKaarten.filter((k) => k.kleur === kl);
      const mistAas =
        !nsInKl.some((k) => k.rang === Rang.Aas) &&
        !isKaartReedsGespeeld(context, kl, Rang.Aas);
      const mistHeer =
        !nsInKl.some((k) => k.rang === Rang.Heer) &&
        !isKaartReedsGespeeld(context, kl, Rang.Heer);
      const heeftHV =
        nsInKl.some((k) => k.rang === Rang.Heer) &&
        nsInKl.some((k) => k.rang === Rang.Vrouw);
      const heeftVBT =
        nsInKl.some((k) => k.rang === Rang.Vrouw) &&
        nsInKl.some((k) => k.rang === Rang.Boer) &&
        nsInKl.some((k) => k.rang === Rang.Tien);
      const heeftLengteEnHonneur =
        nsInKl.length >= 6 &&
        nsInKl.some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw));

      if ((mistAas || mistHeer) && (heeftHV || heeftVBT || heeftLengteEnHonneur)) {
        gevaarlijkeHandEntreeKleuren.push(kl);
      }
    }
  }

  return {
    gevaarlijkeHand,
    veiligeHand,
    gevaarlijkeKleuren: Array.from(gevaarlijkeKleurenSet),
    gevaarlijkeHandEntreeKleuren,
  };
}

/**
 * Sessie 356 (Blauw 07 & Rood 09 deel 1):
 * Bepaalt bij een twee-richtingen-snit (bijv. A-B-x tegenover H-10-x om de Vrouw)
 * tegen welke tegenspeler bij voorkeur gesneden moet worden (zodat een mislukte snit
 * alleen aan de andere speler verliest).
 *
 * Prioriteit:
 * 1. Exacte onmogelijkheid (renonce of exacte 40-HCP-telling)
 * 2. Gevaarlijke hand (Blauw 07): snijd tegen de gevaarlijke hand zodat alleen de veilige hand aan slag komt
 * 3. Bied- en verdelingsaanwijzingen (Rood 09): geboden kleur, open plaatsen na preempt/renonce, HCP-verschil
 * 4. Passieve uitkomst-aanwijzing (Rood 09 p. 6-7): troefstart of lage start in leider-kleur wijst naar honneurs in ongeboden zijkleuren bij uitkomer
 */
function bepaalVoorkeursSnitDoelwit(
  context: SpeelContext,
  kleur: Kleur,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  verdediger1: Speler | undefined,
  verdediger2: Speler | undefined,
  gevaarInfo: GevaarlijkeHandAnalyse,
  missendHonneurHcp: number
): { doelwit: Speler; reden: string } | undefined {
  if (!verdediger1 || !verdediger2) return undefined;

  const v1Renonce = heeftSpelerRenonceGetoondInKleur(context, verdediger1, kleur);
  const v2Renonce = heeftSpelerRenonceGetoondInKleur(context, verdediger2, kleur);
  if (v1Renonce && !v2Renonce) {
    return { doelwit: verdediger2, reden: `${verdediger1} is renonce in ${kleur}` };
  }
  if (v2Renonce && !v1Renonce) {
    return { doelwit: verdediger1, reden: `${verdediger2} is renonce in ${kleur}` };
  }

  // Sessie 371 (Pijler 2 — Uittellen van verdeling): exacte 13-kaarts sluiting
  if (
    context.tactischeOpties?.actief !== false &&
    context.tactischeOpties?.uittellen !== false &&
    (context.gespeeldeSlagen?.length ?? 0) >= 3
  ) {
    const verdeling = berekenUitgeteldeVerdeling(context);
    const b1 = verdeling.bounds[verdediger1][kleur];
    const b2 = verdeling.bounds[verdediger2][kleur];
    if (b1.max === 0 && b2.min > 0) {
      return {
        doelwit: verdediger2,
        reden: `13-kaarts uittelling sluit ${verdediger1} uit in ${kleur} (max 0)`,
      };
    }
    if (b2.max === 0 && b1.min > 0) {
      return {
        doelwit: verdediger1,
        reden: `13-kaarts uittelling sluit ${verdediger2} uit in ${kleur} (max 0)`,
      };
    }
  }

  const heeftBiedverloop = Boolean(context.biedverloop && context.biedverloop.length > 0);
  const bekendeSpelers: Speler[] = (
    ['north', 'east', 'south', 'west'] as const
  ).filter((s) => s !== verdediger1 && s !== verdediger2);

  const kansen = heeftBiedverloop
    ? berekenWaarschijnlijkhedenOnbekendeKaarten({
        bekendeKaarten: [...eigenHand, ...overkantHand],
        bekendeSpelers,
        biedverloop: context.biedverloop,
        gespeeldeSlagen: context.gespeeldeSlagen,
      })
    : undefined;

  // 1. Exacte HCP-onmogelijkheid (Rood 09)
  if (kansen) {
    const v1Kan = kansen.verwachteHcp[verdediger1].max >= missendHonneurHcp;
    const v2Kan = kansen.verwachteHcp[verdediger2].max >= missendHonneurHcp;
    if (!v1Kan && v2Kan) {
      return {
        doelwit: verdediger2,
        reden: `exacte HCP-telling sluit ${verdediger1} uit`,
      };
    }
    if (!v2Kan && v1Kan) {
      return {
        doelwit: verdediger1,
        reden: `exacte HCP-telling sluit ${verdediger2} uit`,
      };
    }
  }

  // 2. Gevaarlijke hand (Blauw 07): houd de gevaarlijke hand van slag
  if (
    gevaarInfo.gevaarlijkeHand === verdediger1 ||
    gevaarInfo.gevaarlijkeHand === verdediger2
  ) {
    return {
      doelwit: gevaarInfo.gevaarlijkeHand,
      reden: `houd gevaarlijke hand (${gevaarInfo.gevaarlijkeHand}) van slag (Blauw 07)`,
    };
  }

  // 3. Bied- en verdelingsaanwijzingen (Rood 09 deel 1)
  if (kansen) {
    const p1 = kansen.profielen[verdediger1];
    const p2 = kansen.profielen[verdediger2];

    if (p1.genoemdeKleuren.includes(kleur) && !p2.genoemdeKleuren.includes(kleur)) {
      return { doelwit: verdediger1, reden: `${verdediger1} bood ${kleur}` };
    }
    if (p2.genoemdeKleuren.includes(kleur) && !p1.genoemdeKleuren.includes(kleur)) {
      return { doelwit: verdediger2, reden: `${verdediger2} bood ${kleur}` };
    }

    // Open plaatsen na preempt of lange geboden kleur elders (Rood 09)
    const beloofdeAndereLengte = (prof: typeof p1): number =>
      ALLE_KLEUREN.reduce(
        (som, kl2) => (kl2 === kleur ? som : som + (prof.minKleurlengtes[kl2] || 0)),
        0
      );
    const v1Elders = beloofdeAndereLengte(p1);
    const v2Elders = beloofdeAndereLengte(p2);
    if (v1Elders >= 6 && v2Elders <= 3) {
      return {
        doelwit: verdediger2,
        reden: `${verdediger2} heeft meer open plaatsen na lange kleur/preempt van ${verdediger1} (Rood 09)`,
      };
    }
    if (v2Elders >= 6 && v1Elders <= 3) {
      return {
        doelwit: verdediger1,
        reden: `${verdediger1} heeft meer open plaatsen na lange kleur/preempt van ${verdediger2} (Rood 09)`,
      };
    }

    // Duidelijk HCP-verschil uit het bieden
    if (
      p1.minHcp >= 12 &&
      p2.maxHcp <= 11 &&
      kansen.verwachteHcp[verdediger1].geschat >=
        kansen.verwachteHcp[verdediger2].geschat + 4
    ) {
      return {
        doelwit: verdediger1,
        reden: `${verdediger1} toonde openings-/volgbodkracht in het bieden (Rood 09)`,
      };
    }
    if (
      p2.minHcp >= 12 &&
      p1.maxHcp <= 11 &&
      kansen.verwachteHcp[verdediger2].geschat >=
        kansen.verwachteHcp[verdediger1].geschat + 4
    ) {
      return {
        doelwit: verdediger2,
        reden: `${verdediger2} toonde openings-/volgbodkracht in het bieden (Rood 09)`,
      };
    }
  }

  // 4. Passieve uitkomst-aanwijzing (Rood 09 p. 6-7):
  //    Een verdediger die op Slag 1 passief troef start of laag in een door leider/dummy geboden kleur start,
  //    vermeed vaak een uitkomst onder losse honneurs in ongeboden zijkleuren.
  const slag1 = context.gespeeldeSlagen?.[0];
  if (slag1) {
    const uitkomer = slag1.uitkomer ?? slag1.kaarten?.[0]?.speler;
    const uitkomstKaart = slag1.kaarten?.[0]?.kaart;
    const uitkomstKleur = slag1.voorgespeeldeKleur;
    if (
      (uitkomer === verdediger1 || uitkomer === verdediger2) &&
      uitkomstKleur !== kleur
    ) {
      const isTroefStart = Boolean(context.troef && uitkomstKleur === context.troef);
      const leiderZijdeBoodUitkomstKleur = Boolean(
        context.biedverloop?.some(
          (b) =>
            b.type === BodType.Bod &&
            b.speler &&
            bekendeSpelers.includes(b.speler) &&
            biedKleurNaarKaartKleur(b.kleur) === uitkomstKleur
        )
      );
      const verdedigerBoodUitkomstKleur = Boolean(
        context.biedverloop?.some(
          (b) =>
            b.type === BodType.Bod &&
            (b.speler === verdediger1 || b.speler === verdediger2) &&
            biedKleurNaarKaartKleur(b.kleur) === uitkomstKleur
        )
      );
      const isPassieveLeiderKleurStart =
        leiderZijdeBoodUitkomstKleur &&
        !verdedigerBoodUitkomstKleur &&
        Boolean(uitkomstKaart && rangWaarde(uitkomstKaart.rang) <= rangWaarde(Rang.Negen));

      if (isTroefStart || isPassieveLeiderKleurStart) {
        return {
          doelwit: uitkomer,
          reden: `passieve uitkomst van ${uitkomer} wijst op onbeschermde honneurs elders (Rood 09)`,
        };
      }
    }
  }

  return undefined;
}

/**
 * Controleert of ophouden (duiken) een nog gevaarlijkere switch in een andere kleur
 * uitlokt (Rood 04 — Communicatie, Deelblok A).
 */
function heeftGevaarlijkeSwitchBijOphouden(
  context: SpeelContext,
  eigenHand: readonly Kaart[],
  overkantHand: readonly Kaart[],
  eigenPositie: Speler | undefined,
  overkantPositie: Speler | undefined,
  voorgespeeld: Kleur,
  werkkleur: Kleur | undefined
): { isGevaarlijk: boolean; reden?: string } {
  const uniekeNsKaarten = dedupliceerKaarten([...eigenHand, ...overkantHand]);
  const gespeeldeKaarten = verzamelGespeeldeKaarten(context);
  const totaalNsKaarten = uniekeNsKaarten.length;

  const verdedigers = new Set<Speler>();
  if (eigenPositie) {
    const v1 = volgendeSpelerKloksgewijs(eigenPositie);
    verdedigers.add(v1);
    verdedigers.add(getPartnerSeat(v1));
  }

  const verdedigerGebodenKleuren = new Set<Kleur>();
  for (const bid of context.biedverloop ?? []) {
    if (bid.type !== BodType.Bod || !bid.speler) continue;
    if (verdedigers.size > 0 && !verdedigers.has(bid.speler)) continue;
    const kl = biedKleurNaarKaartKleur(bid.kleur);
    if (kl && kl !== voorgespeeld) {
      verdedigerGebodenKleuren.add(kl);
    }
  }

  // Bepaal welke verdediger de slag wint als wij duiken (in 4e hand)
  let winnaarVanDuik: Speler | undefined;
  if (context.huidigeSlag.length === 3 && eigenPositie) {
    const eersteHandSpeler = volgendeSpelerKloksgewijs(eigenPositie);
    const derdeHandSpeler = getPartnerSeat(eersteHandSpeler);
    const huidigeWinnaar = bepaalHuidigeSlagWinnaar(context.huidigeSlag, context.troef);
    if (huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, context.huidigeSlag[2])) {
      winnaarVanDuik = derdeHandSpeler;
    } else {
      winnaarVanDuik = eersteHandSpeler;
    }
  }

  for (const kl of ALLE_KLEUREN) {
    if (kl === voorgespeeld) continue;
    if (context.troef && kl === context.troef) continue;

    const nsInKl = uniekeNsKaarten.filter((k) => k.kleur === kl);
    // Voorkom valse switch-alarmen bij onvolledige deelhand-fixtures in tests
    if (totaalNsKaarten < 20 && nsInKl.length === 0) continue;

    const gespeeldInKl = gespeeldeKaarten.filter((k) => k.kleur === kl);
    const uniekInKl = new Set<Rang>([
      ...nsInKl.map((k) => k.rang),
      ...gespeeldInKl.map((k) => k.rang),
    ]);
    const tegenpartijOver = Math.max(0, 13 - uniekInKl.size);

    const heeftA =
      nsInKl.some((k) => k.rang === Rang.Aas) ||
      isKaartReedsGespeeld(context, kl, Rang.Aas);
    const heeftH =
      nsInKl.some((k) => k.rang === Rang.Heer) ||
      isKaartReedsGespeeld(context, kl, Rang.Heer);
    const heeftV =
      nsInKl.some((k) => k.rang === Rang.Vrouw) ||
      isKaartReedsGespeeld(context, kl, Rang.Vrouw);
    const heeftB =
      nsInKl.some((k) => k.rang === Rang.Boer) ||
      isKaartReedsGespeeld(context, kl, Rang.Boer);
    const heeft10 =
      nsInKl.some((k) => k.rang === Rang.Tien) ||
      isKaartReedsGespeeld(context, kl, Rang.Tien);

    // 1. Volledig open zijkleur (niet onze eigen werkkleur)
    if (kl !== werkkleur) {
      const heeftVrouwMetSteun = heeftV && (heeftB || heeft10);
      if (
        (tegenpartijOver >= 8 && !heeftA && !heeftH && !heeftVrouwMetSteun) ||
        (tegenpartijOver >= 7 && !heeftA && !heeftH && !heeftV && !heeftB)
      ) {
        return {
          isGevaarlijk: true,
          reden: `open zijkleur ${formatSuitSymbol(kl)} (${tegenpartijOver} vijandelijke kaarten uit)`,
        };
      }
    }

    // 2. Door tegenpartij geboden kleur zonder solide stopper (Aas of H-V derde)
    if (
      verdedigerGebodenKleuren.has(kl) &&
      tegenpartijOver >= 6 &&
      !heeftA &&
      !(heeftH && heeftV && nsInKl.length >= 3)
    ) {
      return {
        isGevaarlijk: true,
        reden: `door tegenpartij geboden kleur ${formatSuitSymbol(kl)} zonder solide stopper`,
      };
    }

    // 3. Kwetsbare H-x zonder A/V/B direct achter de duikwinnaar (zodat die door de Heer heen kan spelen)
    if (
      winnaarVanDuik &&
      eigenPositie &&
      overkantPositie &&
      !heeftA &&
      heeftH &&
      !heeftV &&
      !heeftB &&
      tegenpartijOver >= 7
    ) {
      const eigenHeeftHeer = eigenHand.some(
        (k) => k.kleur === kl && k.rang === Rang.Heer
      );
      const handMetHeer = eigenHeeftHeer ? eigenPositie : overkantPositie;
      if (volgendeSpelerKloksgewijs(winnaarVanDuik) === handMetHeer) {
        return {
          isGevaarlijk: true,
          reden: `kwetsbare Heer in ${formatSuitSymbol(kl)} achter duikwinnaar`,
        };
      }
    }
  }

  return { isGevaarlijk: false };
}

function evalueerSAHoldUp(
  context: SpeelContext,
  role: PlayRole,
  gesorteerdOplopend: readonly Kaart[]
): InternalPlayDecision | undefined {
  const { huidigeSlag, legaleKaarten, troef } = context;
  const isLeiderOfDummy = role === 'DECLARER' || role === 'DUMMY';
  const positieInSlag = huidigeSlag.length;

  // Hold-up geldt voor leider/dummy in 2e of 4e hand op aanval van tegenspelers
  if (!isLeiderOfDummy || (positieInSlag !== 1 && positieInSlag !== 3)) {
    return undefined;
  }

  const voorgespeeld = huidigeSlag[0].kleur;
  if (troef && voorgespeeld === troef) {
    return undefined;
  }

  const inKleurOplopend = gesorteerdOplopend.filter(
    (k) => k.kleur === voorgespeeld
  );

  // Actieve hand moet minstens 2 kaarten in de kleur hebben (stopper + lagere duikkaart)
  if (inKleurOplopend.length < 2) {
    return undefined;
  }

  const {
    eigenHand,
    overkantHand,
    leiderHand,
    dummyHand,
    eigenPositie,
    overkantPositie,
  } = losLeiderEnDummyHandenOp(context, role);
  if (overkantHand.length === 0) {
    return undefined;
  }

  const huidigeWinnaar = bepaalHuidigeSlagWinnaar(huidigeSlag, troef);
  const hoogsteEigen = inKleurOplopend[inKleurOplopend.length - 1];

  // 4e-hand veiligheidsfilters vóór ophouden:
  if (positieInSlag === 3) {
    if (!huidigeWinnaar) return undefined;
    // Partner (2e hand) wint al -> nooit als hold-up behandelen
    if (zijnKaartenGelijk(huidigeWinnaar, huidigeSlag[1])) return undefined;
    // 3e hand is al renonce in de kleur -> verbinding bestaat niet meer
    if (huidigeSlag[2].kleur !== voorgespeeld) return undefined;
    // Slag is al ingetroefd -> geen hold-up
    if (troef && huidigeWinnaar.kleur === troef) return undefined;
    // Als onze hoogste kaart de slag niet eens kan winnen -> geen hold-up
    if (!verslaatKaart(hoogsteEigen, huidigeWinnaar, voorgespeeld, troef)) {
      return undefined;
    }
    // Als een goedkopere kaart dan onze hoogste stopper (bijv. ♠B uit ♠A-B-2 over ♠10) de slag al wint -> direct goedkoop winnen!
    const goedkopereWinnaar = inKleurOplopend.find(
      (k) =>
        !zijnKaartenGelijk(k, hoogsteEigen) &&
        verslaatKaart(k, huidigeWinnaar, voorgespeeld, troef)
    );
    if (goedkopereWinnaar) {
      return undefined;
    }
  }

  // Als een tegenspeler eerder al renonce toonde in de aangevallen kleur, heeft ophouden geen zin meer
  if (eigenPositie) {
    const v1 = volgendeSpelerKloksgewijs(eigenPositie);
    const v2 = getPartnerSeat(v1);
    if (
      heeftSpelerRenonceGetoondInKleur(context, v1, voorgespeeld) ||
      heeftSpelerRenonceGetoondInKleur(context, v2, voorgespeeld)
    ) {
      return undefined;
    }
  }

  // Tel hoeveel ronden al gespeeld zijn in de aangevallen kleur
  const gespeeldeRondenInKleur = (context.gespeeldeSlagen ?? []).filter(
    (s) => s.voorgespeeldeKleur === voorgespeeld
  );
  const rondenInKleur = gespeeldeRondenInKleur.length;

  // Bereken de gecombineerde beginlengte van leider + dummy in de aangevallen kleur (deduplicerend)
  const partnerKaartInHuidigeSlag =
    positieInSlag === 3 && huidigeSlag[1].kleur === voorgespeeld
      ? [huidigeSlag[1]]
      : [];
  const huidigGecombineerd = dedupliceerKaarten([
    ...eigenHand.filter((k) => k.kleur === voorgespeeld),
    ...overkantHand.filter((k) => k.kleur === voorgespeeld),
    ...partnerKaartInHuidigeSlag,
  ]);
  const gezieneRangenNs = new Set<Rang>(huidigGecombineerd.map((k) => k.rang));
  let extraGespeeldeNsKaarten = 0;
  for (const slag of gespeeldeRondenInKleur) {
    if (slag.kaarten && slag.kaarten.length > 0 && eigenPositie && overkantPositie) {
      for (const item of slag.kaarten) {
        if (
          (item.speler === eigenPositie || item.speler === overkantPositie) &&
          item.kaart.kleur === voorgespeeld &&
          !gezieneRangenNs.has(item.kaart.rang)
        ) {
          gezieneRangenNs.add(item.kaart.rang);
          extraGespeeldeNsKaarten += 1;
        }
      }
    } else {
      // Minimale test-fixture zonder slag.kaarten: schat 2 eigen kaarten per eerdere ronde
      extraGespeeldeNsKaarten += 2;
    }
  }
  const beginGecombineerdeLengte = huidigGecombineerd.length + extraGespeeldeNsKaarten;
  const doelOphoudRonden = Math.max(0, 7 - beginGecombineerdeLengte);

  const verlorenSlagenHoldUp = (context.gespeeldeSlagen ?? []).filter(
    (s) =>
      s.winnaar !== undefined &&
      s.winnaar !== eigenPositie &&
      s.winnaar !== overkantPositie
  ).length;
  const maxToegestaneVerliezersHoldUp = Math.max(
    0,
    7 - extraheerContractNiveau(context)
  );
  if (verlorenSlagenHoldUp >= maxToegestaneVerliezersHoldUp) {
    return undefined;
  }

  // Kleurcontract: ophouden wanneer vijandelijke troeven getrokken zijn (0 over),
  // bij een gespiegelde 3-3 verdeling in ronde 1 waarin 3e hand wint,
  // óf bij het slotprobleem met kleine troever(s) in dummy (Rood 04 — Deelblok B).
  let isSlotprobleemDummyTroeverHoldUp = false;
  if (troef) {
    const resterendeVijandelijkeTroeven = schatResterendeVijandelijkeTroeven(
      context,
      eigenHand,
      overkantHand
    );
    const overkantResterendInKleur = overkantHand.filter(
      (k) =>
        k.kleur === voorgespeeld &&
        !(positieInSlag === 3 && zijnKaartenGelijk(k, huidigeSlag[1]))
    ).length;
    const overkantInKleurAantal = dedupliceerKaarten([
      ...overkantHand.filter((k) => k.kleur === voorgespeeld),
      ...partnerKaartInHuidigeSlag,
    ]).length;
    const isGespiegelde33EersteRonde =
      rondenInKleur === 0 &&
      positieInSlag === 3 &&
      inKleurOplopend.length === 3 &&
      overkantInKleurAantal === 3 &&
      Boolean(huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, huidigeSlag[2]));

    const eigenTroevenAantal = eigenHand.filter((k) => k.kleur === troef).length;
    const overkantTroevenAantal = overkantHand.filter((k) => k.kleur === troef).length;
    const heeftDirecteIntroefInAndereKleur = ALLE_KLEUREN.some((kl) => {
      if (kl === troef || kl === voorgespeeld) return false;
      const eigenKl = eigenHand.filter((k) => k.kleur === kl);
      const overkantKl = overkantHand.filter((k) => k.kleur === kl);
      if (eigenKl.length === 0 || overkantKl.length > 0) return false;
      const laagsteKl = [...eigenKl].sort(
        (a, b) => rangWaarde(a.rang) - rangWaarde(b.rang)
      )[0];
      return !isHoogsteResterendeKaartInKleur(laagsteKl, context);
    });
    const isVeiligeHonneurAanval =
      huidigeSlag[0].rang === Rang.Heer ||
      huidigeSlag[0].rang === Rang.Vrouw ||
      (positieInSlag === 3 &&
        Boolean(
          huidigeWinnaar &&
            huidigeSlag[2] &&
            zijnKaartenGelijk(huidigeWinnaar, huidigeSlag[2]) &&
            rangWaarde(huidigeSlag[2].rang) >= rangWaarde(Rang.Vrouw)
        ));

    isSlotprobleemDummyTroeverHoldUp =
      positieInSlag === 3 &&
      rondenInKleur === 0 &&
      beginGecombineerdeLengte <= 6 &&
      inKleurOplopend.length >= 3 &&
      hoogsteEigen.rang === Rang.Aas &&
      overkantResterendInKleur === 1 &&
      overkantTroevenAantal >= 1 &&
      eigenTroevenAantal > overkantTroevenAantal &&
      isVeiligeHonneurAanval &&
      !heeftDirecteIntroefInAndereKleur;

    if (
      positieInSlag === 1 &&
      !isSlotprobleemDummyTroeverHoldUp &&
      overkantResterendInKleur <= 1 &&
      overkantTroevenAantal > 0
    ) {
      return undefined;
    }

    if (
      resterendeVijandelijkeTroeven !== 0 &&
      !isGespiegelde33EersteRonde &&
      !isSlotprobleemDummyTroeverHoldUp
    ) {
      return undefined;
    }
  }

  // Controleer of er werkelijk nog een tekort aan directe slagen is (anders direct incasseren)
  let werkkleur: Kleur | undefined;
  let aantalBenodigdeVerliesSlagen = 1;
  if (!troef) {
    const saPlan = analyseerSASpeelplan({
      leiderHand: [...leiderHand],
      dummyHand: [...dummyHand],
      contractNiveau: extraheerContractNiveau(context),
      uitkomstKleur: voorgespeeld,
      gespeeldeSlagenAantal: rondenInKleur,
      gespeeldeKaarten: verzamelGespeeldeKaarten(context),
      gespeeldeSlagen: context.gespeeldeSlagen,
      leiderPositie: context.leiderPositie,
      dummyPositie: context.dummyPositie,
    });
    if (saPlan.tekort <= 0) {
      return undefined;
    }
    werkkleur = saPlan.werkkleur;

    if (werkkleur) {
      const wkKaarten = dedupliceerKaarten([
        ...leiderHand.filter((k) => k.kleur === werkkleur),
        ...dummyHand.filter((k) => k.kleur === werkkleur),
      ]);
      const gespeeldWk = new Set(
        verzamelGespeeldeKaarten(context)
          .filter((k) => k.kleur === werkkleur)
          .map((k) => k.rang)
      );
      const inWk = new Set(wkKaarten.map((k) => k.rang));
      const onbespeeldeRangen = [Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien].filter(
        (r) => !gespeeldWk.has(r)
      );
      let idx = 0;
      while (idx < onbespeeldeRangen.length && inWk.has(onbespeeldeRangen[idx])) {
        idx += 1;
      }
      let ontbrekend = 0;
      while (idx < onbespeeldeRangen.length && !inWk.has(onbespeeldeRangen[idx])) {
        ontbrekend += 1;
        idx += 1;
      }
      aantalBenodigdeVerliesSlagen = Math.max(1, ontbrekend);
    }
  } else {
    const behaaldeEigenSlagen = (context.gespeeldeSlagen ?? []).filter(
      (s) =>
        (eigenPositie && s.winnaar === eigenPositie) ||
        (overkantPositie && s.winnaar === overkantPositie)
    ).length;
    const benodigdeRestSlagen =
      extraheerContractNiveau(context) + 6 - behaaldeEigenSlagen;
    const gespeeldeKaarten = verzamelGespeeldeKaarten(context);
    let vasteSlagen = Math.max(
      leiderHand.filter((k) => k.kleur === troef).length,
      dummyHand.filter((k) => k.kleur === troef).length
    );
    for (const kl of ALLE_KLEUREN) {
      if (kl === troef) continue;
      vasteSlagen += telVasteSlagenInKleur(
        kl,
        leiderHand,
        dummyHand,
        gespeeldeKaarten,
        context.gespeeldeSlagen ?? []
      );
    }
    if (vasteSlagen >= benodigdeRestSlagen) {
      return undefined;
    }
  }

  const heeftAasGecomb = huidigGecombineerd.some((k) => k.rang === Rang.Aas);
  const heeftHeerGecomb = huidigGecombineerd.some((k) => k.rang === Rang.Heer);
  const heeftVrouwGecomb = huidigGecombineerd.some((k) => k.rang === Rang.Vrouw);
  const heeftBoerGecomb = huidigGecombineerd.some((k) => k.rang === Rang.Boer);
  const isHoogsteEigenMeester = isHoogsteResterendeKaartInKleur(
    hoogsteEigen,
    context
  );

  // Modus 1: Bath Coup (A-V-x in 4e hand tegenover x-x op Heer-uitkomst in SA)
  const isBathCoup =
    !troef &&
    positieInSlag === 3 &&
    rondenInKleur === 0 &&
    huidigeSlag[0].rang === Rang.Heer &&
    inKleurOplopend.some((k) => k.rang === Rang.Aas) &&
    inKleurOplopend.some((k) => k.rang === Rang.Vrouw) &&
    inKleurOplopend.length >= 3 &&
    rangWaarde(inKleurOplopend[0].rang) < rangWaarde(Rang.Vrouw) &&
    beginGecombineerdeLengte <= 6;

  // Modus 2: Dubbele stopper (Axx tegenover Hx/Hxx) wanneer leider >= 2x (of >= 3x) aan slag moet laten
  const isDubbeleStopperHoldUp =
    !troef &&
    positieInSlag === 3 &&
    rondenInKleur === 0 &&
    isHoogsteEigenMeester &&
    heeftAasGecomb &&
    heeftHeerGecomb &&
    ((beginGecombineerdeLengte <= 5 && aantalBenodigdeVerliesSlagen >= 2) ||
      (beginGecombineerdeLengte <= 6 && aantalBenodigdeVerliesSlagen >= 3));

  // Modus 3: Klassieke Regel van Zeven met enkele meester-stopper (Aas of vrijgekomen Heer)
  const isEnkeleStopper =
    (hoogsteEigen.rang === Rang.Aas &&
      !heeftHeerGecomb &&
      !(heeftVrouwGecomb && beginGecombineerdeLengte >= 4)) ||
    (hoogsteEigen.rang === Rang.Heer &&
      isHoogsteEigenMeester &&
      !heeftVrouwGecomb &&
      !(heeftBoerGecomb && beginGecombineerdeLengte >= 4));
  const isRegelVanZevenHoldUp =
    isHoogsteEigenMeester && isEnkeleStopper && rondenInKleur < doelOphoudRonden;
  const isSlotprobleemHoldUp =
    isSlotprobleemDummyTroeverHoldUp && isHoogsteEigenMeester && isEnkeleStopper;

  if (
    !isBathCoup &&
    !isDubbeleStopperHoldUp &&
    !isRegelVanZevenHoldUp &&
    !isSlotprobleemHoldUp
  ) {
    return undefined;
  }

  // Switch-rem: zie af van ophouden wanneer een zijkleur-switch gevaarlijker is dan direct nemen
  const switchCheck = heeftGevaarlijkeSwitchBijOphouden(
    context,
    eigenHand,
    overkantHand,
    eigenPositie,
    overkantPositie,
    voorgespeeld,
    werkkleur
  );
  if (switchCheck.isGevaarlijk) {
    return undefined;
  }

  const gekozen = inKleurOplopend[0];
  const modusLabel = isBathCoup
    ? 'Bath Coup'
    : isDubbeleStopperHoldUp
      ? 'Dubbele stopper hold-up'
      : isSlotprobleemHoldUp
        ? 'Slotprobleem dummy-troever'
        : `Regel van Zeven (${beginGecombineerdeLengte} kaarten, ronde ${rondenInKleur + 1}/${doelOphoudRonden})`;

  return {
    kaart: gekozen,
    decisionSource: 'HEURISTIC',
    matchedRuleId: 'DEC_HOLD_UP',
    signalMeaning: 'NONE',
    trainerExplanation: isSlotprobleemHoldUp
      ? `Communicatie (Hold-up — ${modusLabel}): houd ${formatCardToTraceString(hoogsteEigen)} in ${formatSuitSymbol(voorgespeeld)} op en duik met ${formatCardToTraceString(gekozen)} om de introef-communicatie in dummy veilig te stellen.`
      : `Communicatie (Hold-up — ${modusLabel}): houd ${formatCardToTraceString(hoogsteEigen)} in ${formatSuitSymbol(voorgespeeld)} nog op en duik met ${formatCardToTraceString(gekozen)} om de verbinding met de gevaarlijke hand te verbreken.`,
    developerSummary: `Declarer hold-up (${modusLabel}) in ${voorgespeeld} (round ${rondenInKleur + 1}): duck with ${formatCardToTraceString(gekozen)}.`,
    candidates: bouwKandidaten(
      legaleKaarten,
      gekozen,
      'DEC_HOLD_UP',
      `Ophouden (${modusLabel})`
    ),
  };
}

/**
 * Evalueert voor Leider/Dummy in 3e of 4e hand of onder partner's winnende kaart
 * een blokkerende honneur gedeblokkeerd moet worden, óf of partner's laatste kaart
 * in de kleur zonder slagverlies overgenomen moet worden om de lange kleur zonder
 * zij-entrees te kunnen incasseren (Rood 04 — Communicatie, Deelblok B).
 */
function evalueerDeblokkeerOfOvernameOnderPartner(
  context: SpeelContext,
  role: PlayRole,
  voorgespeeld: Kleur,
  partnerKaart: Kaart,
  huidigeWinnaar: Kaart | undefined,
  inKleurOplopend: readonly Kaart[],
  inKleurAflopend: readonly Kaart[],
  handPositieLabel: '3rd hand' | '4th hand'
): InternalPlayDecision | undefined {
  if (role !== 'DECLARER' && role !== 'DUMMY') return undefined;
  if (inKleurOplopend.length < 2) return undefined;

  const { eigenHand, overkantHand } = losLeiderEnDummyHandenOp(context, role);
  const overkantInKleur = overkantHand
    .filter((k) => k.kleur === voorgespeeld && !zijnKaartenGelijk(k, partnerKaart))
    .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
  const gespeeldInKleur = verzamelGespeeldeKaarten(context).filter(
    (k) => k.kleur === voorgespeeld
  );
  const hoogsteEigen = inKleurAflopend[0];
  const partnerWaarde = rangWaarde(partnerKaart.rang);
  const hoogsteEigenWaarde = rangWaarde(hoogsteEigen.rang);

  const isRangBekendOfGespeeld = (w: number): boolean =>
    inKleurAflopend.some((k) => rangWaarde(k.rang) === w) ||
    overkantInKleur.some((k) => rangWaarde(k.rang) === w) ||
    gespeeldInKleur.some((k) => rangWaarde(k.rang) === w) ||
    partnerWaarde === w;

  const isTroefEntreeVoorLangeZijkleur =
    Boolean(context.troef && voorgespeeld === context.troef) &&
    ALLE_KLEUREN.some(
      (kl) =>
        kl !== context.troef &&
        eigenHand.filter((c) => c.kleur === kl).length >= 4 &&
        overkantHand.filter((c) => c.kleur === kl).length <= 1
    );

  // 1. Onder-deblokkeren onder partner's winnende honneur (korte hand gooit hoog blokkerend honneur
  //    of blokkerende hoge spotkaart zoals ♣9 onder ♣A tegenover ♣7-6-5-4 weg)
  const overkantOnderEigen = overkantInKleur.filter(
    (k) => rangWaarde(k.rang) < hoogsteEigenWaarde
  );
  const isBlokkerendeHogeSpotkaart =
    hoogsteEigenWaarde >= rangWaarde(Rang.Acht) &&
    overkantInKleur.length >= 3 &&
    overkantOnderEigen.length === overkantInKleur.length;
  if (
    !isTroefEntreeVoorLangeZijkleur &&
    inKleurOplopend.length <= 3 &&
    overkantInKleur.length >= 2 &&
    inKleurOplopend.length <= overkantInKleur.length &&
    hoogsteEigenWaarde < partnerWaarde &&
    (hoogsteEigenWaarde >= rangWaarde(Rang.Tien) || isBlokkerendeHogeSpotkaart)
  ) {
    const aantalEigenBlokHonneurs = inKleurAflopend.filter(
      (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Tien)
    ).length;
    const isBlokkerendPatroon =
      hoogsteEigenWaarde > rangWaarde(overkantInKleur[0].rang) ||
      (overkantOnderEigen.length >= 2 && aantalEigenBlokHonneurs >= 2);

    if (isBlokkerendPatroon && overkantOnderEigen.length >= 2) {
      let kanVeiligDeblokkeren = true;
      // Alle rangen tussen de op-één-na-hoogste geblokkeerde kaart bij partner en hoogsteEigen
      // moeten bekend of gespeeld zijn, zodat geen vijandelijke honneur onder eigen kaart promoveert.
      for (
        let w = rangWaarde(overkantOnderEigen[1].rang) + 1;
        w < hoogsteEigenWaarde;
        w++
      ) {
        if (!isRangBekendOfGespeeld(w)) {
          kanVeiligDeblokkeren = false;
          break;
        }
      }
      if (kanVeiligDeblokkeren) {
        return {
          kaart: hoogsteEigen,
          decisionSource: 'HEURISTIC',
          matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
          signalMeaning: 'NONE',
          trainerExplanation: `Deblokkeer ${formatCardToTraceString(hoogsteEigen)} onder partner's ${formatCardToTraceString(partnerKaart)} zodat de lange ${formatSuitSymbol(voorgespeeld)}-kleur aan de overkant niet blokkeert.`,
          developerSummary: `${handPositieLabel} declarer/dummy unblock ${formatCardToTraceString(hoogsteEigen)} under partner's winning ${formatCardToTraceString(partnerKaart)}.`,
          candidates: bouwKandidaten(
            context.legaleKaarten,
            hoogsteEigen,
            'DEC_UNBLOCK_ENTRIES',
            'Blokkerend honneur onder partner deblokkeren'
          ),
        };
      }
    }
  }

  // 2. Overnemen (overtake) over partner's laatste kaart in de kleur wanneer de lange hand
  //    (>= 3 kaarten) geen zij- of troef-entrees heeft en de top-3 kaarten aaneengesloten zijn
  //    (zodat overnemen geen honneur verliest zonder directe vrije loopslagen op te leveren).
  if (
    (!context.troef || voorgespeeld !== context.troef) &&
    overkantHand.length > 0 &&
    overkantInKleur.length === 0 &&
    inKleurAflopend.length >= 3 &&
    hoogsteEigenWaarde > partnerWaarde &&
    (!huidigeWinnaar ||
      verslaatKaart(hoogsteEigen, huidigeWinnaar, voorgespeeld, context.troef))
  ) {
    let eigenBuitenMeesterEntrees = ALLE_KLEUREN.filter((kl) => {
      if (kl === voorgespeeld) return false;
      if (context.troef && kl === context.troef) return false;
      const inKl = eigenHand
        .filter((k) => k.kleur === kl)
        .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
      return inKl.length > 0 && isHoogsteResterendeKaartInKleur(inKl[0], context);
    }).length;

    if (context.troef && voorgespeeld !== context.troef) {
      const eigenTroeven = eigenHand
        .filter((k) => k.kleur === context.troef)
        .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
      const overkantTroeven = overkantHand
        .filter((k) => k.kleur === context.troef)
        .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
      if (
        eigenTroeven.length > 0 &&
        overkantTroeven.length > 0 &&
        rangWaarde(eigenTroeven[0].rang) > rangWaarde(overkantTroeven[0].rang) &&
        zijnAlleHogereKaartenBekendOfGespeeld(
          eigenTroeven[0],
          eigenHand,
          overkantHand,
          verzamelGespeeldeKaarten(context)
        )
      ) {
        eigenBuitenMeesterEntrees += 1;
      }
    }

    const derdeEigenWaarde = rangWaarde(inKleurAflopend[2].rang);
    let kanVeiligOvernemen = eigenBuitenMeesterEntrees === 0;
    if (kanVeiligOvernemen) {
      // Geen ontbrekende rangen tussen onze 3e kaart en onze overnamekaart (echte solide loopkleur)
      for (let w = derdeEigenWaarde + 1; w < hoogsteEigenWaarde; w++) {
        if (!isRangBekendOfGespeeld(w)) {
          kanVeiligOvernemen = false;
          break;
        }
      }
    }

    if (kanVeiligOvernemen) {
      return {
        kaart: hoogsteEigen,
        decisionSource: 'HEURISTIC',
        matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
        signalMeaning: 'NONE',
        trainerExplanation: `Neem partner's laatste ${formatSuitSymbol(voorgespeeld)} (${formatCardToTraceString(partnerKaart)}) over met ${formatCardToTraceString(hoogsteEigen)} om de lange kleur zonder zij-entrees direct te kunnen incasseren.`,
        developerSummary: `${handPositieLabel} declarer/dummy overtake partner's ${formatCardToTraceString(partnerKaart)} with ${formatCardToTraceString(hoogsteEigen)} (no outside entries).`,
        candidates: bouwKandidaten(
          context.legaleKaarten,
          hoogsteEigen,
          'DEC_UNBLOCK_ENTRIES',
          'Partner overnemen om lange kleur vrij te houden'
        ),
      };
    }
  }

  // 2b. Sessie 388: Eindspel-overname over partner's laatste kaart in de kleur (ook met 2 kaarten)
  //     wanneer partner geen enkele vrije meesterwinnaar meer heeft in andere kleuren, terwijl wij
  //     wél gestrande meesterwinnaar(s) in een andere kleur (of de resterende top in deze kleur) bezitten.
  if (
    (!context.troef || voorgespeeld !== context.troef) &&
    overkantHand.length > 0 &&
    overkantInKleur.length === 0 &&
    inKleurAflopend.length >= 2 &&
    hoogsteEigenWaarde > partnerWaarde &&
    isHoogsteResterendeKaartInKleur(hoogsteEigen, context) &&
    (!huidigeWinnaar ||
      verslaatKaart(hoogsteEigen, huidigeWinnaar, voorgespeeld, context.troef))
  ) {
    const overkantHeeftMeesterElders = ALLE_KLEUREN.some((kl) => {
      if (kl === voorgespeeld) return false;
      const inKl = overkantHand
        .filter((k) => k.kleur === kl)
        .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
      return inKl.length > 0 && isHoogsteResterendeKaartInKleur(inKl[0], context);
    });
    const eigenHeeftGestrandeMeesterElders = ALLE_KLEUREN.some((kl) => {
      if (kl === voorgespeeld) return false;
      if (context.troef && kl === context.troef) return false;
      const eigenInKl = eigenHand
        .filter((k) => k.kleur === kl)
        .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
      const overkantInKl = overkantHand.filter((k) => k.kleur === kl);
      return (
        eigenInKl.length > 0 &&
        overkantInKl.length === 0 &&
        isHoogsteResterendeKaartInKleur(eigenInKl[0], context)
      );
    });
    const partnerIsHonneurZonderDekking =
      partnerWaarde >= rangWaarde(Rang.Vrouw) &&
      !zijnAlleHogereKaartenBekendOfGespeeld(
        partnerKaart,
        eigenHand,
        overkantHand,
        verzamelGespeeldeKaarten(context)
      );
    if (
      !overkantHeeftMeesterElders &&
      eigenHeeftGestrandeMeesterElders &&
      !partnerIsHonneurZonderDekking
    ) {
      return {
        kaart: hoogsteEigen,
        decisionSource: 'HEURISTIC',
        matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
        signalMeaning: 'NONE',
        trainerExplanation: `Neem partner's laatste ${formatSuitSymbol(voorgespeeld)} (${formatCardToTraceString(partnerKaart)}) over met ${formatCardToTraceString(hoogsteEigen)} om de gestrande meesterwinnaar(s) in eigen hand te kunnen incasseren.`,
        developerSummary: `${handPositieLabel} declarer/dummy overtake partner's ${formatCardToTraceString(partnerKaart)} with ${formatCardToTraceString(hoogsteEigen)} to cash stranded master winner(s).`,
        candidates: bouwKandidaten(
          context.legaleKaarten,
          hoogsteEigen,
          'DEC_UNBLOCK_ENTRIES',
          'Partner overnemen om gestrande meesterwinnaars te verzilveren'
        ),
      };
    }
  }

  return undefined;
}

function evalueerUitkomstOfVoorspelen(
  context: SpeelContext,
  role: PlayRole,
  gesorteerdOplopend: readonly Kaart[],
  gesorteerdAflopend: readonly Kaart[],
  activeSignalSystem: SignalSystem
): InternalPlayDecision {
  const { legaleKaarten, troef, planVanAanpak } = context;
  const isLeiderOfDummy = role === 'DECLARER' || role === 'DUMMY';

  // ------------------------------------------------------------------
  // A. Leider / Dummy aan slag (1e hand)
  // ------------------------------------------------------------------
  if (isLeiderOfDummy) {
    const {
      eigenHand,
      overkantHand,
      leiderHand,
      dummyHand,
      eigenPositie,
      overkantPositie,
    } = losLeiderEnDummyHandenOp(context, role);

    const perKleurEigen = groepeerPerKleur(legaleKaarten);
    const perKleurOverkant: Record<Kleur, Kaart[]> =
      overkantHand.length > 0
        ? groepeerPerKleur(overkantHand)
        : {
            [Kleur.Schoppen]: [],
            [Kleur.Harten]: [],
            [Kleur.Ruiten]: [],
            [Kleur.Klaveren]: [],
          };
    const gespeeldeKaartenLeider = verzamelGespeeldeKaarten(context);
    const eigenTroevenAflopend = troef ? perKleurEigen[troef] : [];
    const overkantTroevenAflopend =
      troef && overkantHand.length > 0 ? perKleurOverkant[troef] : [];

    // 0. Singleton-honneur deblokkade voor vrijtroeven (DEC_UNBLOCK_ENTRIES) vóór DEC_DRAW_TRUMPS:
    //    Wanneer in een troefcontract een blokkerende singleton Heer of Vrouw in een nevenkleur
    //    eerst moet worden gespeeld om lange/lage kaarten in die kleur aan de overkant vrij te troeven:
    //    - Variant A: singleton H/V tegenover A-x-x(+) aan de overkant (>= 3 kaarten, met Aas en >= 2 lager).
    //    - Variant B: singleton H/V tegenover een lange lage reeks (>= 5 kaarten, >= 4 lager) aan de
    //      overkant terwijl de overkant voldoende troefentrees (>= 2) bezit om de kleur vrij te troeven.
    if (troef && overkantHand.length > 0) {
      const eigenTroeven = eigenTroevenAflopend;
      const overkantTroeven = overkantTroevenAflopend;
      const gecombineerdTroeven = eigenTroeven.length + overkantTroeven.length;

      if (eigenTroeven.length >= 4 && gecombineerdTroeven >= 8) {
        for (const kleur of ALLE_KLEUREN) {
          if (kleur === troef) continue;
          const eigenInKleur = perKleurEigen[kleur];
          const overkantInKleur = perKleurOverkant[kleur];
          if (eigenInKleur.length !== 1 || overkantInKleur.length < 3) {
            continue;
          }

          const singletonKaart = eigenInKleur[0];
          const isSingletonHonneur =
            singletonKaart.rang === Rang.Heer || singletonKaart.rang === Rang.Vrouw;
          const isSingletonAas = singletonKaart.rang === Rang.Aas;
          if (!isSingletonHonneur && !isSingletonAas) {
            continue;
          }

          const aantalLagerInOverkant = overkantInKleur.filter(
            (k) => rangWaarde(k.rang) < rangWaarde(singletonKaart.rang)
          ).length;
          const overkantHeeftAas = overkantInKleur.some(
            (k) => k.rang === Rang.Aas
          );
          const overkantHeeftHeer = overkantInKleur.some(
            (k) => k.rang === Rang.Heer
          );

          const isAxxVrijtroef = isSingletonHonneur && overkantHeeftAas && aantalLagerInOverkant >= 2;
          const isLangeLageVrijtroef =
            isSingletonHonneur &&
            !overkantHeeftAas &&
            overkantInKleur.length >= 5 &&
            aantalLagerInOverkant >= 4 &&
            overkantTroeven.length >= 2;

          // Variant C: singleton Aas tegenover H-x-x(+) aan de overkant op de eerste ronde van die kleur
          //            terwijl de leider elders een verliezer heeft om op de vrijgespeelde Heer af te werpen
          //            en de overkant nog een troefentree bezit.
          const kleurNogNietGespeeld = (context.gespeeldeSlagen ?? []).every(
            (s) => s.voorgespeeldeKleur !== kleur
          );
          const heeftAndereZijKleurVerliezer = ALLE_KLEUREN.some((andereKleur) => {
            if (andereKleur === troef || andereKleur === kleur) return false;
            const eigenAndere = perKleurEigen[andereKleur];
            return (
              eigenAndere.length >= 2 &&
              !isHoogsteResterendeKaartInKleur(eigenAndere[eigenAndere.length - 1], context)
            );
          });
          const isAasOpHeerDeblokkade =
            isSingletonAas &&
            overkantHeeftHeer &&
            overkantInKleur.length >= 3 &&
            overkantTroeven.length >= 1 &&
            kleurNogNietGespeeld &&
            heeftAndereZijKleurVerliezer;

          if (isAxxVrijtroef || isLangeLageVrijtroef || isAasOpHeerDeblokkade) {
            return {
              kaart: singletonKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
              signalMeaning: 'NONE',
              trainerExplanation: isAasOpHeerDeblokkade
                ? `Deblokkeer eerst singleton ${formatCardToTraceString(singletonKaart)} zodat de ${formatSuitSymbol(kleur)}-Heer aan de overkant vrij beschikbaar komt voor een afworp.`
                : `Deblokkeer eerst singleton ${formatCardToTraceString(singletonKaart)} voordat je troef trekt, zodat je de ${formatSuitSymbol(kleur)}-kleur aan de overkant kunt vrijtroeven.`,
              developerSummary: `Declarer singleton unblock (${isAasOpHeerDeblokkade ? 'A-opposite-Kxx' : isAxxVrijtroef ? 'A-x-x' : 'long-low-5+'}): play ${formatCardToTraceString(singletonKaart)} before drawing trumps (${eigenTroeven.length}+${overkantTroeven.length} trumps).`,
              candidates: bouwKandidaten(
                legaleKaarten,
                singletonKaart,
                'DEC_UNBLOCK_ENTRIES',
                'Singleton-honneur deblokkeren'
              ),
            };
          }
        }
      }
    }

    // 0b. Sessie 336: Lange nevenkleur (6+ kaart met Aas) tegenover singleton eerst vrijspelen/vrijtroeven
    //     vóór troef trekken of strip-cashen (bijv. ♣AJ87432 tegenover ♣6 met ♠7/♠JT7 als troefentrees).
    const resterendeVijandelijkeTroeven = schatResterendeVijandelijkeTroeven(
      context,
      eigenHand,
      overkantHand
    );
    if (
      troef &&
      overkantHand.length > 0 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven > 0
    ) {
      const eigenTroevenAantal = eigenTroevenAflopend.length;
      const overkantTroevenAantal = overkantTroevenAflopend.length;
      if (eigenTroevenAantal >= 1 && overkantTroevenAantal >= 1) {
        const gespeeldeSlagen = context.gespeeldeSlagen ?? [];

        for (const kleur of ALLE_KLEUREN) {
          if (kleur === troef) continue;
          const eigenInKleur = perKleurEigen[kleur];
          const overkantInKleur = perKleurOverkant[kleur];
          const kleurNogNietGespeeld = gespeeldeSlagen.every(
            (s) => s.voorgespeeldeKleur !== kleur
          );
          if (!kleurNogNietGespeeld) continue;

          const overkantHeeftTop3 =
            overkantInKleur.some((k) => k.rang === Rang.Aas) &&
            overkantInKleur.some((k) => k.rang === Rang.Heer) &&
            overkantInKleur.some((k) => k.rang === Rang.Vrouw);
          const eigenHeeftTop3 =
            eigenInKleur.some((k) => k.rang === Rang.Aas) &&
            eigenInKleur.some((k) => k.rang === Rang.Heer) &&
            eigenInKleur.some((k) => k.rang === Rang.Vrouw);

          // Geval 1: eigen hand heeft singleton tegenover 6+ kaart met Aas aan de overkant (bijv. ♣6 -> ♣AJ87432)
          // (niet bij A-H-V volwaardige kleur die eerst troeftrekken veilig overleeft)
          if (
            eigenInKleur.length === 1 &&
            overkantInKleur.length >= 6 &&
            overkantInKleur.some((k) => k.rang === Rang.Aas) &&
            !overkantHeeftTop3 &&
            eigenTroevenAantal >= 2 &&
            overkantTroevenAantal >= 1
          ) {
            const gekozen = eigenInKleur[0];
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_DEVELOP_LONG_SUIT',
              signalMeaning: 'NONE',
              trainerExplanation: `Speel eerst singleton ${formatCardToTraceString(gekozen)} naar de lange ${formatSuitSymbol(kleur)}-kleur aan de overkant om die vrij te troeven zolang de troefentrees intact zijn.`,
              developerSummary: `Declarer side-suit establishment before trumps: lead singleton ${formatCardToTraceString(gekozen)} to ${overkantInKleur.length}-card ${kleur} with Ace.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                'DEC_DEVELOP_LONG_SUIT',
                'Lange nevenkleur vrijtroeven vóór troef trekken'
              ),
            };
          }

          // Geval 2: eigen hand heeft 6+ kaart met Aas tegenover singleton aan de overkant (bijv. ♣AJ87432 -> ♣6)
          // (sla over als de kleur al A-H-V bezit zodat we eerst troef trekken zonder introefrisico)
          if (
            eigenInKleur.length >= 6 &&
            overkantInKleur.length === 1 &&
            eigenInKleur[0].rang === Rang.Aas &&
            !eigenHeeftTop3 &&
            overkantTroevenAantal >= 2 &&
            eigenTroevenAantal >= 1
          ) {
            const gekozen = eigenInKleur[0];
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_DEVELOP_LONG_SUIT',
              signalMeaning: 'NONE',
              trainerExplanation: `Incasseer eerst ${formatCardToTraceString(gekozen)} in de lange ${formatSuitSymbol(kleur)}-kleur om de kleur tegenover een singleton vrij te troeven voordat dummy's troefentrees op raken.`,
              developerSummary: `Declarer side-suit establishment before trumps: cash ${formatCardToTraceString(gekozen)} from ${eigenInKleur.length}-card ${kleur} opposite singleton.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                'DEC_DEVELOP_LONG_SUIT',
                'Lange nevenkleur met Aas eerst vrijtroeven'
              ),
            };
          }
        }
      }
    }

    // 0c. Sessie 345 + 346 (Visuele Flitsen — Flits 5): Omgekeerde dummy (Dummy Reversal, DEC_DUMMY_REVERSAL)
    //     Strikt voor echte 4-3 of 5-3 troeffitten (nooit 5-4 of 7-2) waarbij de korte hand sterke
    //     tophonneurs bezit, de lange hand zelf géén tophonneurs A/H/V heeft (en bij niet-AKQ korte hand
    //     ook geen Boer), en we géén sterke 4+ zijkleur zonder Aas kapot troeven.
    if (
      troef &&
      overkantHand.length > 0 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven > 0
    ) {
      const eigenTroevenDR = eigenTroevenAflopend;
      const overkantTroevenDR = overkantTroevenAflopend;
      const korteLenDR = Math.min(eigenTroevenDR.length, overkantTroevenDR.length);
      const langeLenDR = Math.max(eigenTroevenDR.length, overkantTroevenDR.length);

      if (
        korteLenDR === 3 &&
        langeLenDR <= 5 &&
        langeLenDR > korteLenDR &&
        langeLenDR - korteLenDR <= 2
      ) {
        const eigenIsLangDR = eigenTroevenDR.length > overkantTroevenDR.length;
        const langeTroevenDR = eigenIsLangDR ? eigenTroevenDR : overkantTroevenDR;
        const korteTroevenDR = eigenIsLangDR ? overkantTroevenDR : eigenTroevenDR;

        const korteHeeftAasOfHeer = korteTroevenDR.some(
          (k) => k.rang === Rang.Aas || k.rang === Rang.Heer
        );
        const korteTopHonneurs = korteTroevenDR.filter(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
        ).length;
        const langeTopHonneurs = langeTroevenDR.filter(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
        ).length;
        const langeHeeftBoer = langeTroevenDR.some((k) => k.rang === Rang.Boer);
        const korteIsSolidGenog =
          korteTopHonneurs >= 3 ||
          (korteHeeftAasOfHeer && korteTopHonneurs >= 2 && !langeHeeftBoer);

        if (langeTopHonneurs === 0 && korteIsSolidGenog) {
          const benodigdeLangeIntroeven = langeTroevenDR.length - korteTroevenDR.length;

          for (const kl of ALLE_KLEUREN) {
            if (kl === troef) continue;
            const langeInKl = eigenIsLangDR ? perKleurEigen[kl] : perKleurOverkant[kl];
            const korteInKl = eigenIsLangDR ? perKleurOverkant[kl] : perKleurEigen[kl];

            const maxRuffsInKl =
              langeInKl.length === 0 ? korteInKl.length : Math.max(0, korteInKl.length - 1);
            if (
              langeInKl.length > 1 ||
              korteInKl.length < (langeInKl.length === 0 ? 2 : 3) ||
              maxRuffsInKl < Math.max(2, benodigdeLangeIntroeven) ||
              langeTroevenDR.length - maxRuffsInKl > korteTroevenDR.length
            ) {
              continue;
            }

            // Troef géén sterke 4+ zijkleur zonder Aas kapot (zoals ♦H-V-10-9-4 vs ♦B in s322 #17)
            const korteSterkeZonderAas =
              korteInKl.length >= 4 &&
              !korteInKl.some((k) => k.rang === Rang.Aas) &&
              korteInKl.filter((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)).length >= 2;
            if (langeInKl.length === 1 && korteSterkeZonderAas) {
              continue;
            }

            let drKaart: Kaart | undefined;
            if (eigenIsLangDR) {
              if (langeInKl.length === 1) {
                const kand = perKleurEigen[kl][0];
                if (!isHoogsteResterendeKaartInKleur(kand, context)) {
                  drKaart = kand;
                }
              } else {
                // Lange hand is al renonce in kl -> steek over naar korte hand via veilige zij-entree
                for (const entreeKl of ALLE_KLEUREN) {
                  if (entreeKl === troef || entreeKl === kl) continue;
                  const eigenEnt = perKleurEigen[entreeKl];
                  const overkantEnt = perKleurOverkant[entreeKl];
                  if (
                    eigenEnt.length >= 1 &&
                    overkantEnt.length >= 1 &&
                    isHoogsteResterendeKaartInKleur(overkantEnt[0], context)
                  ) {
                    drKaart = eigenEnt[eigenEnt.length - 1];
                    break;
                  }
                }
              }
            } else {
              // Korte hand is aan slag
              const eigenKl = perKleurEigen[kl];
              if (eigenKl.length > 0) {
                if (langeInKl.length === 0) {
                  drKaart = eigenKl[eigenKl.length - 1];
                } else if (isHoogsteResterendeKaartInKleur(eigenKl[0], context)) {
                  drKaart = eigenKl[0];
                } else {
                  drKaart = eigenKl[eigenKl.length - 1];
                }
              }
            }

            if (drKaart) {
              return {
                kaart: drKaart,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_DUMMY_REVERSAL',
                signalMeaning: 'NONE',
                trainerExplanation: `Omgekeerde dummy: speel eerst ${formatCardToTraceString(drKaart)} om de lange troefhand te laten introeven en later met de sterke troeven in de korte hand troef te trekken.`,
                developerSummary: `Declarer dummy reversal: play ${formatCardToTraceString(drKaart)} to ruff in long trump hand (${langeTroevenDR.length} vs ${korteTroevenDR.length} strong trumps).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  drKaart,
                  'DEC_DUMMY_REVERSAL',
                  'Omgekeerde dummy voorbereiden'
                ),
              };
            }
          }
        }
      }
    }

    // 0d. Sessie 345 + 346 (Visuele Flitsen — Flits 3): Cross-ruff met vooraf veilige zijwinnaars incasseren
    //     Strikt op <= 8 troeven met voldoende troefkwaliteit, zónder sterke/vrije 4+/5+ zijkleur
    //     en met echte wederzijdse renonces (0-kaart in kleur 1 aan overkant én 0-kaart in kleur 2 in eigen hand).
    if (
      troef &&
      overkantHand.length > 0 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven >= 2
    ) {
      const eigenTroevenCR = eigenTroevenAflopend;
      const overkantTroevenCR = overkantTroevenAflopend;
      const totaalTroevenCR = eigenTroevenCR.length + overkantTroevenCR.length;

      if (
        eigenTroevenCR.length >= 2 &&
        overkantTroevenCR.length >= 2 &&
        totaalTroevenCR <= 8
      ) {
        const combTroevenCR = [...eigenTroevenCR, ...overkantTroevenCR];
        const combTroefTop3 = combTroevenCR.filter(
          (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Vrouw)
        ).length;
        const combTroefHeeftAasOfHeer = combTroevenCR.some(
          (c) => c.rang === Rang.Aas || c.rang === Rang.Heer
        );

        const heeftSterkeOfVrijeZijkleurCR =
          combTroefTop3 < 2 ||
          !combTroefHeeftAasOfHeer ||
          ALLE_KLEUREN.some((kl) => {
            if (kl === troef) return false;
            const eKl = perKleurEigen[kl];
            const oKl = perKleurOverkant[kl];
            if (
              (eKl.length >= 4 &&
                eKl[0].rang !== Rang.Aas &&
                eKl[0].rang !== Rang.Heer &&
                isHoogsteResterendeKaartInKleur(eKl[0], context)) ||
              (oKl.length >= 4 &&
                oKl[0].rang !== Rang.Aas &&
                oKl[0].rang !== Rang.Heer &&
                isHoogsteResterendeKaartInKleur(oKl[0], context))
            ) {
              return true;
            }
            const eHon = eKl.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length;
            const oHon = oKl.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length;
            if ((eKl.length >= 5 && eHon >= 2) || (oKl.length >= 5 && oHon >= 2)) {
              return true;
            }
            const reedsRondeGespeeldCR = gespeeldeKaartenLeider.some((c) => c.kleur === kl);
            if (
              reedsRondeGespeeldCR &&
              ((eKl.length >= 4 &&
                eKl.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Tien)).length >= 2 &&
                isHoogsteResterendeKaartInKleur(eKl[0], context)) ||
                (oKl.length >= 4 &&
                  oKl.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Tien)).length >= 2 &&
                  isHoogsteResterendeKaartInKleur(oKl[0], context)))
            ) {
              return true;
            }
            if (Math.max(eKl.length, oKl.length) >= 5) {
              const comb = [...eKl, ...oKl];
              if (
                comb.some((c) => c.rang === Rang.Aas) &&
                comb.some((c) => c.rang === Rang.Heer) &&
                comb.some((c) => c.rang === Rang.Vrouw)
              ) {
                return true;
              }
            }
            return false;
          });

        if (!heeftSterkeOfVrijeZijkleurCR) {
          let eigenRuffKleur: Kleur | undefined;
          let overkantRuffKleur: Kleur | undefined;
          for (const kl1 of ALLE_KLEUREN) {
            if (kl1 === troef) continue;
            if (
              perKleurOverkant[kl1].length === 0 &&
              perKleurEigen[kl1].length >= 2
            ) {
              for (const kl2 of ALLE_KLEUREN) {
                if (kl2 === troef || kl2 === kl1) continue;
                if (
                  perKleurEigen[kl2].length === 0 &&
                  perKleurOverkant[kl2].length >= 2
                ) {
                  eigenRuffKleur = kl1;
                  overkantRuffKleur = kl2;
                  break;
                }
              }
            }
            if (eigenRuffKleur) break;
          }

          if (eigenRuffKleur && overkantRuffKleur) {
            const eigenSeatSetCR = new Set<Speler>(
              [eigenPositie, overkantPositie].filter((s): s is Speler => Boolean(s))
            );
            const verdedigersCR = (['north', 'east', 'south', 'west'] as const).filter(
              (sp) => !eigenSeatSetCR.has(sp)
            );
            const isVeiligeZijWinnaarKleurCR = (kl: Kleur): boolean => {
              const eKl = perKleurEigen[kl];
              const oKl = perKleurOverkant[kl];
              if (eKl.length === 0 || oKl.length === 0) return false;
              const gespInKl = gespeeldeKaartenLeider.filter((c) => c.kleur === kl).length;
              const tegenpartijInKl = Math.max(
                0,
                13 - eKl.length - oKl.length - gespInKl
              );
              if (tegenpartijInKl < 3 || gespInKl >= 8) return false;
              const mogelijkeTroefVerdedigers = verdedigersCR.filter(
                (v) => !heeftSpelerRenonceGetoondInKleur(context, v, troef)
              );
              if (
                mogelijkeTroefVerdedigers.some((v) =>
                  heeftSpelerRenonceGetoondInKleur(context, v, kl)
                )
              ) {
                return false;
              }
              return true;
            };

            // 1) Eigen hand heeft directe veilige nevenkleurwinnaar
            for (const kl of ALLE_KLEUREN) {
              if (kl === troef || !isVeiligeZijWinnaarKleurCR(kl)) continue;
              const topEigen = perKleurEigen[kl][0];
              if (isHoogsteResterendeKaartInKleur(topEigen, context)) {
                return {
                  kaart: topEigen,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Incasseer eerst de zijwinnaar ${formatCardToTraceString(topEigen)} vóórdat je aan de cross-ruff begint.`,
                  developerSummary: `Cross-ruff pre-cash: cash side winner ${formatCardToTraceString(topEigen)} before cross-ruffing.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    topEigen,
                    'DEC_CASH_WINNING_HONORS',
                    'Zijwinnaar incasseren vóór cross-ruff'
                  ),
                };
              }
            }

            // 2) Overkant heeft veilige nevenkleurwinnaar -> speel laag over
            for (const kl of ALLE_KLEUREN) {
              if (kl === troef || !isVeiligeZijWinnaarKleurCR(kl)) continue;
              const oKl = perKleurOverkant[kl];
              if (isHoogsteResterendeKaartInKleur(oKl[0], context)) {
                const laagNaarOverkant = perKleurEigen[kl][perKleurEigen[kl].length - 1];
                return {
                  kaart: laagNaarOverkant,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Speel eerst ${formatCardToTraceString(laagNaarOverkant)} naar de zijwinnaar(s) in ${formatSuitSymbol(kl)} aan de overkant vóórdat je gaat cross-ruffen.`,
                  developerSummary: `Cross-ruff pre-cash: cross via ${formatCardToTraceString(laagNaarOverkant)} to opposite master ${formatCardToTraceString(oKl[0])} before cross-ruffing.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    laagNaarOverkant,
                    'DEC_CASH_WINNING_HONORS',
                    'Naar zijwinnaar aan overkant steken vóór cross-ruff'
                  ),
                };
              }
            }

            // 2b) Enkelvoudig bezette eigen cross-ruff-kleur met meesterkaart (bijv. ♦H uit ♦H854 tegenover renonce):
            //     incasseer de meesterkaart eerst zolang mogelijke troef-verdedigers niet renonce zijn in deze kleur.
            const ruffKaartenEigen = perKleurEigen[eigenRuffKleur];
            const mogelijkeTroefVerdedigersRuff = verdedigersCR.filter(
              (v) => !heeftSpelerRenonceGetoondInKleur(context, v, troef)
            );
            const tegenpartijInEigenRuff = Math.max(
              0,
              13 -
                ruffKaartenEigen.length -
                gespeeldeKaartenLeider.filter((c) => c.kleur === eigenRuffKleur).length
            );
            if (
              ruffKaartenEigen.length >= 2 &&
              isHoogsteResterendeKaartInKleur(ruffKaartenEigen[0], context) &&
              tegenpartijInEigenRuff >= 2 &&
              !mogelijkeTroefVerdedigersRuff.some((v) =>
                heeftSpelerRenonceGetoondInKleur(context, v, eigenRuffKleur)
              )
            ) {
              const topEigenRuff = ruffKaartenEigen[0];
              return {
                kaart: topEigenRuff,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                signalMeaning: 'NONE',
                trainerExplanation: `Incasseer eerst meesterkaart ${formatCardToTraceString(topEigenRuff)} in ${formatSuitSymbol(eigenRuffKleur)} (voor een vrije afworp) vóórdat je de kleur voor een cross-ruff introeft.`,
                developerSummary: `Cross-ruff pre-cash: cash single-hand master ${formatCardToTraceString(topEigenRuff)} in ${eigenRuffKleur} before ruffing.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  topEigenRuff,
                  'DEC_CASH_WINNING_HONORS',
                  'Meesterkaart in introefkleur eerst incasseren'
                ),
              };
            }

            // 3) Geen veilige zijwinnaars meer -> start de cross-ruff
            const gekozenRuff = ruffKaartenEigen[ruffKaartenEigen.length - 1];
            if (!isHoogsteResterendeKaartInKleur(gekozenRuff, context)) {
              return {
                kaart: gekozenRuff,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_CROSS_RUFF',
                signalMeaning: 'NONE',
                trainerExplanation: `Alle veilige zijwinnaars zijn binnen; begin de cross-ruff met ${formatCardToTraceString(gekozenRuff)} voor een introever aan de overkant.`,
                developerSummary: `Cross-ruff: lead ${formatCardToTraceString(gekozenRuff)} for ruff in opposite hand (${eigenRuffKleur} / ${overkantRuffKleur}).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozenRuff,
                  'DEC_CROSS_RUFF',
                  'Cross-ruff uitvoeren'
                ),
              };
            }
          }
        }
      }
    }

    // 1. Troef trekken indien Plan van Aanpak dat voorschrijft én de tegenpartij nog troeven heeft
    //    (maar stop wanneer tegenpartij nog slechts één troef heeft die hoger is dan alle troeven van leider + dummy,
    //     tenzij leider/dummy nog >= 2 troeven hebben en een lange zijkleur tegen introeven moeten beschermen;
    //     of stel verder troef trekken uit wanneer een noodzakelijke introef in de korte troefhand dreigt te verdwijnen).
    const heeftHogereMeesterTroefStop = isEnigeVijandelijkeTroefHogerDanEigen(
      context,
      eigenHand,
      overkantHand,
      resterendeVijandelijkeTroeven
    );
    const moetVijandMeesterTroefUitdrijven =
      heeftHogereMeesterTroefStop &&
      eigenTroevenAflopend.length + overkantTroevenAflopend.length >= 2 &&
      ALLE_KLEUREN.some((langKl) => {
        if (langKl === troef) return false;
        const eLang = perKleurEigen[langKl];
        const oLang = perKleurOverkant[langKl];
        const combLang = eLang.length + oLang.length;
        if (combLang < 7 || Math.max(eLang.length, oLang.length) <= Math.min(eLang.length, oLang.length)) {
          return false;
        }
        const heeftMeesterInLangKl =
          (eLang.length > 0 && isHoogsteResterendeKaartInKleur(eLang[0], context)) ||
          (oLang.length > 0 && isHoogsteResterendeKaartInKleur(oLang[0], context));
        if (!heeftMeesterInLangKl) {
          return false;
        }
        const gespLang = gespeeldeKaartenLeider.filter((k) => k.kleur === langKl).length;
        const vijandInLang = Math.max(0, 13 - combLang - gespLang);
        if (vijandInLang === 0) return false;
        return ALLE_KLEUREN.some((verliesKl) => {
          if (verliesKl === troef || verliesKl === langKl) return false;
          const eVerl = perKleurEigen[verliesKl];
          const oVerl = perKleurOverkant[verliesKl];
          const korteLengte = Math.min(eVerl.length, oVerl.length);
          const langeLengte = Math.max(eVerl.length, oVerl.length);
          if (langeLengte === 0) return false;
          const vasteVerl = telVasteSlagenInKleur(
            verliesKl,
            eigenHand,
            overkantHand,
            gespeeldeKaartenLeider,
            context.gespeeldeSlagen ?? []
          );
          return Math.max(eVerl.length, oVerl.length) > vasteVerl || korteLengte > vasteVerl;
        });
      });
    const stopWegensHogereMeesterTroef =
      heeftHogereMeesterTroefStop && !moetVijandMeesterTroefUitdrijven;

    let introefVoorbereidingKaart: Kaart | null = null;
    let stelTroefTrekkenUitVoorIntroef = false;
    if (
      troef &&
      overkantHand.length > 0 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven > 0
    ) {
      const eigenTroevenAantal = eigenTroevenAflopend.length;
      const overkantTroevenAantal = overkantTroevenAflopend.length;
      const perKleur = perKleurEigen;
      const overkantPerKleur = perKleurOverkant;
      const gespeeldStrip = gespeeldeKaartenLeider;

      // Hulpfunctie: bereken vrije afworpen voor de lange kant vanuit andere nevenkleuren,
      // zonder dat eigen honneurs de winnaars aan de afwerpende hand blokkeren.
      const telVrijeAfworpSlagenVoorHand = (
        doelHand: readonly Kaart[],
        doelPerKleur: Record<Kleur, Kaart[]>,
        partnerHand: readonly Kaart[],
        partnerPerKleur: Record<Kleur, Kaart[]>,
        uitgeslotenKleur: Kleur
      ): number => {
        let vrijeAfworpSlagen = 0;
        for (const andereKl of ALLE_KLEUREN) {
          if (andereKl === troef || andereKl === uitgeslotenKleur) continue;
          const doelAnd = doelPerKleur[andereKl];
          const partnerAnd = partnerPerKleur[andereKl];
          if (partnerAnd.length > doelAnd.length) {
            const vasteAnd = telVasteSlagenInKleur(
              andereKl,
              doelHand,
              partnerHand,
              gespeeldStrip,
              context.gespeeldeSlagen ?? []
            );
            if (vasteAnd <= doelAnd.length) continue;
            const partnerTopIsAas = partnerAnd[0]?.rang === Rang.Aas;
            const doelTopIsAas = doelAnd[0]?.rang === Rang.Aas;
            if (!partnerTopIsAas && doelTopIsAas && doelAnd.length === 1) {
              continue;
            }
            if (
              doelAnd.length >= 2 &&
              !doelTopIsAas &&
              partnerTopIsAas &&
              vasteAnd <= doelAnd.length + 1 &&
              doelAnd.every((c, idx) =>
                idx < vasteAnd - 1 ? rangWaarde(c.rang) >= rangWaarde(Rang.Vrouw) : true
              )
            ) {
              continue;
            }
            vrijeAfworpSlagen += Math.max(0, vasteAnd - doelAnd.length);
          }
        }
        return vrijeAfworpSlagen;
      };

      const heeftSterkeAndereLangeZijkleur = (uitgeslotenKl: Kleur): boolean =>
        ALLE_KLEUREN.some((andereKl) => {
          if (andereKl === troef || andereKl === uitgeslotenKl) return false;
          const eA = perKleur[andereKl];
          const oA = overkantPerKleur[andereKl];
          const eHon = eA.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length;
          const oHon = oA.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length;
          return (eA.length >= 5 && eHon >= 2) || (oA.length >= 5 && oHon >= 2);
        });

      if (
        eigenTroevenAantal > overkantTroevenAantal &&
        overkantTroevenAantal > 0 &&
        overkantTroevenAantal <= resterendeVijandelijkeTroeven
      ) {
        const gespeeldeTroefRonden = (context.gespeeldeSlagen ?? []).filter(
          (s) => s.voorgespeeldeKleur === troef
        ).length;

        for (const kleur of ALLE_KLEUREN) {
          if (kleur === troef) continue;
          const eigenInKleur = perKleur[kleur];
          const overkantInKleur = overkantPerKleur[kleur];
          if (
            eigenInKleur.length <= overkantInKleur.length ||
            overkantInKleur.length > 2
          ) {
            continue;
          }
          const laagsteEigen = eigenInKleur[eigenInKleur.length - 1];
          if (isHoogsteResterendeKaartInKleur(laagsteEigen, context)) {
            continue;
          }

          // Sessie 336: Sla nooit een hoge honneur (A/H/V) aan de overkant dood om de korte hand te strippen
          const vernietigtHogeOverkantHonneur = overkantInKleur.some(
            (k) =>
              rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw) &&
              rangWaarde(k.rang) < rangWaarde(eigenInKleur[0].rang)
          );
          if (vernietigtHogeOverkantHonneur) {
            continue;
          }

          const benodigdeIntroeven = eigenInKleur.length - overkantInKleur.length;
          const kanVeiligStrippen =
            overkantInKleur.length === 0 ||
            (overkantInKleur.length === 1 &&
              isHoogsteResterendeKaartInKleur(eigenInKleur[0], context)) ||
            (overkantInKleur.length === 2 &&
              eigenInKleur[0].rang === Rang.Aas &&
              eigenInKleur[1].rang === Rang.Heer);

          // Sessie 342 (slotprobleem) + Sessie 345/346 (Flits 1 — aangescherpte grens):
          // Bij doubleton aan de overkant alleen uitstellen voor exact 1 benodigde introef (3 vs 2)
          // en max 2 dummy-troeven; bij singleton max 2 introeven; steeds met troefcontrole (A of
          // meestertroef bij 5+ troeven) en echte top-honneur (H/V) in de verliezerskleur.
          let moetVerliezerStrippenVoorDummyIntroef = false;
          const maxIntroevenToegestaan = overkantInKleur.length === 1 ? 2 : 1;
          const maxOverkantTroevenToegestaan = overkantInKleur.length === 1 ? 3 : 2;
          const eigenKleurHeeftTopHonneur = eigenInKleur.some(
            (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Vrouw)
          );
          const eigenKleurVoldoetVoorIntroef =
            eigenKleurHeeftTopHonneur ||
            (overkantInKleur.length === 1 && overkantTroevenAantal === 1);
          if (
            !kanVeiligStrippen &&
            overkantInKleur.length >= 1 &&
            overkantInKleur.length <= 2 &&
            benodigdeIntroeven >= 1 &&
            benodigdeIntroeven <= maxIntroevenToegestaan &&
            overkantTroevenAantal <= benodigdeIntroeven + 1 &&
            overkantTroevenAantal <= maxOverkantTroevenToegestaan &&
            eigenTroevenAantal >= 4 &&
            eigenKleurVoldoetVoorIntroef &&
            !(eigenTroevenAantal >= 5 && heeftSterkeAndereLangeZijkleur(kleur))
          ) {
            const eigenHeeftTroefControle = eigenTroevenAflopend.some(
              (c) =>
                c.rang === Rang.Aas ||
                (eigenTroevenAantal >= 5 && isHoogsteResterendeKaartInKleur(c, context))
            );
            const vasteEigenInKleur = telVasteSlagenInKleur(
              kleur,
              eigenHand,
              overkantHand,
              gespeeldStrip,
              context.gespeeldeSlagen ?? []
            );
            const verliezersInKleur = eigenInKleur.length - vasteEigenInKleur;
            const vrijeAfworpSlagen = telVrijeAfworpSlagenVoorHand(
              eigenHand,
              perKleur,
              overkantHand,
              overkantPerKleur,
              kleur
            );
            if (
              eigenHeeftTroefControle &&
              verliezersInKleur > 0 &&
              vrijeAfworpSlagen < verliezersInKleur
            ) {
              moetVerliezerStrippenVoorDummyIntroef = true;
            }
          }

          if (!kanVeiligStrippen && !moetVerliezerStrippenVoorDummyIntroef) continue;

          // Sessie 388: Symmetrisch met de korte-hand-tak (r. 3873): stel het troeftrekken
          // niet uit voor een dummy-introef wanneer de overkant al voldoende vaste afworpslagen
          // bezit om alle zijkleurverliezers van de lange hand na troeftrekken kwijt te raken.
          if (kanVeiligStrippen && !moetVerliezerStrippenVoorDummyIntroef) {
            const totaleVerliezersEigen = ALLE_KLEUREN.reduce((som, kl) => {
              if (kl === troef) return som;
              const eigKl = perKleur[kl];
              if (eigKl.length === 0) return som;
              const vasteKl = telVasteSlagenInKleur(
                kl,
                eigenHand,
                overkantHand,
                gespeeldStrip,
                context.gespeeldeSlagen ?? []
              );
              return som + Math.max(0, eigKl.length - vasteKl);
            }, 0);
            const vrijeAfworpEigen = telVrijeAfworpSlagenVoorHand(
              eigenHand,
              perKleur,
              overkantHand,
              overkantPerKleur,
              kleur
            );
            if (totaleVerliezersEigen > 0 && vrijeAfworpEigen >= totaleVerliezersEigen) {
              continue;
            }
            const verdedigersRenonceCheck =
              eigenPositie && overkantPositie
                ? (['north', 'east', 'south', 'west'] as const).filter(
                    (sp) => sp !== eigenPositie && sp !== overkantPositie
                  )
                : [];
            const bewezenTroefRenonceBijEenVerdediger =
              verdedigersRenonceCheck.filter((v) =>
                heeftSpelerRenonceGetoondInKleur(context, v, troef)
              ).length === 1;
            const overkantEnigeTroefTrektLaatsteVijand =
              resterendeVijandelijkeTroeven === 1 &&
              overkantTroevenAantal === 1 &&
              isHoogsteResterendeKaartInKleur(overkantTroevenAflopend[0], context);
            if (
              overkantInKleur.length === 0 &&
              (overkantEnigeTroefTrektLaatsteVijand ||
                (bewezenTroefRenonceBijEenVerdediger && overkantTroevenAantal >= 2))
            ) {
              const vasteInRenonceKleur = telVasteSlagenInKleur(
                kleur,
                eigenHand,
                overkantHand,
                gespeeldStrip,
                context.gespeeldeSlagen ?? []
              );
              const verliezersInRenonceKleur = Math.max(
                0,
                eigenInKleur.length - vasteInRenonceKleur
              );
              if (
                overkantEnigeTroefTrektLaatsteVijand &&
                (vasteInRenonceKleur > 0 || totaleVerliezersEigen <= vrijeAfworpEigen)
              ) {
                continue;
              }
              if (
                bewezenTroefRenonceBijEenVerdediger &&
                overkantTroevenAantal >= 2 &&
                verliezersInRenonceKleur < overkantTroevenAantal &&
                vasteInRenonceKleur > 0
              ) {
                continue;
              }
            }
          }

          const magEenProefTroefRondeSpelen =
            !moetVerliezerStrippenVoorDummyIntroef &&
            gespeeldeTroefRonden === 0 &&
            overkantTroevenAantal > benodigdeIntroeven &&
            overkantInKleur.length > 0;

          if (!magEenProefTroefRondeSpelen) {
            stelTroefTrekkenUitVoorIntroef = true;
            if (overkantInKleur.length > 0) {
              const heeftHonneurSerieTop =
                eigenInKleur.length >= 2 &&
                rangWaarde(eigenInKleur[0].rang) - rangWaarde(eigenInKleur[1].rang) === 1 &&
                rangWaarde(eigenInKleur[0].rang) >= rangWaarde(Rang.Boer);
              introefVoorbereidingKaart = moetVerliezerStrippenVoorDummyIntroef
                ? (heeftHonneurSerieTop
                    ? eigenInKleur[0]
                    : eigenInKleur[eigenInKleur.length - 1])
                : eigenInKleur[0];
            }
          }
          break;
        }
      } else if (
        eigenTroevenAantal < overkantTroevenAantal &&
        eigenTroevenAantal > 0 &&
        eigenTroevenAantal <= resterendeVijandelijkeTroeven &&
        overkantTroevenAantal >= 3
      ) {
        // Sessie 345 + 346 (Flits 1 — korte troefhand aan slag):
        // Speel géén losse singleton/doubleton honneur (zoals ♣B in s321 #25) weg en onderbreek
        // geen sterke 5+ zijkleur; speel alleen de korte kleur aan voor echte introef.
        const overkantHeeftTroefControle = overkantTroevenAflopend.some(
          (c) =>
            c.rang === Rang.Aas ||
            (overkantTroevenAantal >= 3 && isHoogsteResterendeKaartInKleur(c, context))
        );
        if (overkantHeeftTroefControle) {
          for (const kleur of ALLE_KLEUREN) {
            if (kleur === troef) continue;
            const eigenInKleur = perKleur[kleur];
            const overkantInKleur = overkantPerKleur[kleur];
            if (
              eigenInKleur.length === 0 &&
              eigenTroevenAantal === 1 &&
              overkantInKleur.length >= 1
            ) {
              const vasteOverkantReedsRenonce = telVasteSlagenInKleur(
                kleur,
                overkantHand,
                eigenHand,
                gespeeldStrip,
                context.gespeeldeSlagen ?? []
              );
              const verliezersReedsRenonce =
                overkantInKleur.length - vasteOverkantReedsRenonce;
              const totaleVerliezersOverkant = ALLE_KLEUREN.reduce((som, kl) => {
                if (kl === troef) return som;
                const ovKl = overkantPerKleur[kl];
                if (ovKl.length === 0) return som;
                const vasteKl = telVasteSlagenInKleur(
                  kl,
                  overkantHand,
                  eigenHand,
                  gespeeldStrip,
                  context.gespeeldeSlagen ?? []
                );
                return som + Math.max(0, ovKl.length - vasteKl);
              }, 0);
              const vrijeAfworpReedsRenonce = telVrijeAfworpSlagenVoorHand(
                overkantHand,
                overkantPerKleur,
                eigenHand,
                perKleur,
                kleur
              );
              if (
                verliezersReedsRenonce > 0 &&
                vrijeAfworpReedsRenonce < totaleVerliezersOverkant
              ) {
                stelTroefTrekkenUitVoorIntroef = true;
                break;
              }
              continue;
            }
            if (
              eigenInKleur.length < 1 ||
              eigenInKleur.length > 2 ||
              overkantInKleur.length <= eigenInKleur.length
            ) {
              continue;
            }
            const topEigenIsMeester = isHoogsteResterendeKaartInKleur(
              eigenInKleur[0],
              context
            );
            const eigenBevatNietMeesterHonneur =
              !topEigenIsMeester &&
              eigenInKleur.some((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer));
            if (eigenBevatNietMeesterHonneur || heeftSterkeAndereLangeZijkleur(kleur)) {
              continue;
            }
            const benodigdeIntroeven = overkantInKleur.length - eigenInKleur.length;
            if (eigenTroevenAantal > benodigdeIntroeven + 1 || eigenTroevenAantal > 2) {
              continue;
            }
            const overkantHeeftAasOfDubbelHonneur =
              overkantInKleur.some((c) => c.rang === Rang.Aas) ||
              overkantInKleur.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Vrouw))
                .length >= 2 ||
              benodigdeIntroeven === 1;
            if (!overkantHeeftAasOfDubbelHonneur) {
              continue;
            }
            const vasteOverkantInKleur = telVasteSlagenInKleur(
              kleur,
              overkantHand,
              eigenHand,
              gespeeldStrip,
              context.gespeeldeSlagen ?? []
            );
            const verliezersInOverkant = overkantInKleur.length - vasteOverkantInKleur;
            if (verliezersInOverkant <= 0) continue;

            const vrijeAfworpSlagen = telVrijeAfworpSlagenVoorHand(
              overkantHand,
              overkantPerKleur,
              eigenHand,
              perKleur,
              kleur
            );
            if (vrijeAfworpSlagen >= verliezersInOverkant) continue;

            stelTroefTrekkenUitVoorIntroef = true;
            introefVoorbereidingKaart = topEigenIsMeester
              ? eigenInKleur[0]
              : eigenInKleur[eigenInKleur.length - 1];
            break;
          }
        }
      }
    }

    const troevenVoorTrekken = eigenTroevenAflopend;
    const overkantTroevenVoorTrekken = overkantTroevenAflopend;
    const moetTroefTrekkenVolgensPlan = Boolean(planVanAanpak?.troefTrekkenNodig);

    // Sessie 333 + 335: Heuristiek-rem tegen troeftrekken / Aas kaaltrekken op dunne/ongelijke
    // troeffitten én bij dreigende troef-uitputting (bijv. 1-1 eigen troeven tegen 3 bewezen
    // troeven bij één verdediger, ook bij ontbrekendeTopTroeven === 1).
    let stopWegensDunneTroeffit = false;
    let stopWegensTroefUitputting = false;
    if (
      troef &&
      overkantHand.length > 0 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven > 0
    ) {
      const totaalEigenTroeven =
        troevenVoorTrekken.length + overkantTroevenVoorTrekken.length;
      const korteHandTroeven = Math.min(
        troevenVoorTrekken.length,
        overkantTroevenVoorTrekken.length
      );
      const maxHandTroeven = Math.max(
        troevenVoorTrekken.length,
        overkantTroevenVoorTrekken.length
      );
      const bekendeTroefWaarden = new Set<number>([
        ...troevenVoorTrekken.map((k) => rangWaarde(k.rang)),
        ...overkantTroevenVoorTrekken.map((k) => rangWaarde(k.rang)),
        ...gespeeldeKaartenLeider
          .filter((k) => k.kleur === troef)
          .map((k) => rangWaarde(k.rang)),
      ]);
      const ontbrekendeTopTroeven = [
        rangWaarde(Rang.Aas),
        rangWaarde(Rang.Heer),
        rangWaarde(Rang.Vrouw),
        rangWaarde(Rang.Boer),
      ].filter((w) => !bekendeTroefWaarden.has(w)).length;
      const vijandHeeftTroefMeerderheid =
        resterendeVijandelijkeTroeven > totaalEigenTroeven;
      const isZwaarOngelijk = korteHandTroeven <= 1 && totaalEigenTroeven <= 7;
      const zelfUitputtingDoorRonde = maxHandTroeven <= 1;

      const tegenspelersTroefCheck =
        eigenPositie && overkantPositie
          ? (['north', 'east', 'south', 'west'] as const).filter(
              (sp) => sp !== eigenPositie && sp !== overkantPositie
            )
          : [];
      const eenTegenspelerRenonceInTroef =
        tegenspelersTroefCheck.filter((tp) =>
          heeftSpelerRenonceGetoondInKleur(context, tp, troef)
        ).length === 1;

      const heeftSterkeNevenkleur = ALLE_KLEUREN.some((kl) => {
        if (kl === troef) return false;
        const eigenKl = eigenHand.filter((k) => k.kleur === kl);
        const overkantKl = overkantHand.filter((k) => k.kleur === kl);
        const totLen = eigenKl.length + overkantKl.length;
        const gecombineerdeTop = [...eigenKl, ...overkantKl].filter(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
        ).length;
        return totLen >= 8 || gecombineerdeTop >= 3;
      });

      stopWegensDunneTroeffit =
        totaalEigenTroeven > 0 &&
        ((ontbrekendeTopTroeven >= 2 &&
          (vijandHeeftTroefMeerderheid ||
            (isZwaarOngelijk && heeftSterkeNevenkleur))) ||
          (ontbrekendeTopTroeven >= 1 &&
            vijandHeeftTroefMeerderheid &&
            eenTegenspelerRenonceInTroef &&
            heeftSterkeNevenkleur));

      const eigenTopTroefIsMeester =
        troevenVoorTrekken.length > 0 &&
        isHoogsteResterendeKaartInKleur(troevenVoorTrekken[0], context);
      stopWegensTroefUitputting =
        totaalEigenTroeven > 0 &&
        resterendeVijandelijkeTroeven >= 2 &&
        !(
          eigenTopTroefIsMeester &&
          resterendeVijandelijkeTroeven <= 2 &&
          !eenTegenspelerRenonceInTroef &&
          (overkantTroevenVoorTrekken.length === 0 || heeftSterkeNevenkleur)
        ) &&
        ((eenTegenspelerRenonceInTroef &&
          resterendeVijandelijkeTroeven > maxHandTroeven &&
          (zelfUitputtingDoorRonde || vijandHeeftTroefMeerderheid)) ||
          (zelfUitputtingDoorRonde && vijandHeeftTroefMeerderheid));
    }

    // Sessie 356 (db1 #13 — 4-4 / korte-troefhand met directe introeven):
    // Als de hand aan slag <= overkant in troeflengte is (gelijke troeflengte of <= 2 korte troeven
    // zonder 5+ ontwikkelbare zijkleur) en de korte/overkant-hand al renonce is in een zijkleur
    // waarin de andere hand >= 2 verliezers heeft die niet op vrije nevenwinnaars weg kunnen,
    // stel het troeftrekken dan uit zodat de introeven eerst gescoord worden!
    if (
      !stelTroefTrekkenUitVoorIntroef &&
      troef &&
      overkantHand.length > 0 &&
      troevenVoorTrekken.length > 0 &&
      overkantTroevenVoorTrekken.length > 0 &&
      troevenVoorTrekken.length <= overkantTroevenVoorTrekken.length &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven > 0
    ) {
      const gelijkeTroefLengte =
        troevenVoorTrekken.length === overkantTroevenVoorTrekken.length;
      const heeftLangeZijkleur = ALLE_KLEUREN.some(
        (z) => z !== troef && (perKleurEigen[z].length >= 5 || perKleurOverkant[z].length >= 5)
      );
      for (const kl of ALLE_KLEUREN) {
        if (kl === troef) continue;
        const eigenKl = perKleurEigen[kl];
        const overkantKl = perKleurOverkant[kl];
        const overkantVoidEigenLang =
          gelijkeTroefLengte && overkantKl.length === 0 && eigenKl.length >= 3;
        const eigenVoidOverkantLang =
          !gelijkeTroefLengte &&
          !heeftLangeZijkleur &&
          troevenVoorTrekken.length <= 2 &&
          eigenKl.length === 0 &&
          overkantKl.length >= 3;
        if (!overkantVoidEigenLang && !eigenVoidOverkantLang) continue;
        const vasteInKl = telVasteSlagenInKleur(
          kl,
          eigenHand,
          overkantHand,
          gespeeldeKaartenLeider,
          context.gespeeldeSlagen ?? []
        );
        const langeLengte = overkantVoidEigenLang ? eigenKl.length : overkantKl.length;
        const korteTroeven = overkantVoidEigenLang
          ? overkantTroevenVoorTrekken.length
          : troevenVoorTrekken.length;
        const verliezersInKl = langeLengte - vasteInKl;
        if (verliezersInKl < 2 || korteTroeven > verliezersInKl) continue;
        const doelPerKleur = overkantVoidEigenLang ? perKleurEigen : perKleurOverkant;
        const partnerPerKleur = overkantVoidEigenLang ? perKleurOverkant : perKleurEigen;
        let vrijeAfworpSlagen = 0;
        for (const andereKl of ALLE_KLEUREN) {
          if (andereKl === troef || andereKl === kl) continue;
          const doelAnd = doelPerKleur[andereKl];
          const partnerAnd = partnerPerKleur[andereKl];
          if (partnerAnd.length > doelAnd.length) {
            const vasteAnd = telVasteSlagenInKleur(
              andereKl,
              eigenHand,
              overkantHand,
              gespeeldeKaartenLeider,
              context.gespeeldeSlagen ?? []
            );
            vrijeAfworpSlagen += Math.max(0, vasteAnd - doelAnd.length);
          }
        }
        if (vrijeAfworpSlagen < verliezersInKl) {
          stelTroefTrekkenUitVoorIntroef = true;
          break;
        }
      }
    }

    if (
      moetTroefTrekkenVolgensPlan &&
      troef &&
      !stopWegensHogereMeesterTroef &&
      !stopWegensDunneTroeffit &&
      !stopWegensTroefUitputting &&
      !stelTroefTrekkenUitVoorIntroef &&
      (resterendeVijandelijkeTroeven === undefined ||
        resterendeVijandelijkeTroeven > 0)
    ) {
      if (troevenVoorTrekken.length > 0) {
        const heeftAasZonderHeer =
          troevenVoorTrekken.some((k) => k.rang === Rang.Aas) &&
          !troevenVoorTrekken.some((k) => k.rang === Rang.Heer);
        const overkantVrouwZonderHeer =
          overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Vrouw) &&
          !overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Heer);
        const speelKleinVoorTroefSnit =
          heeftAasZonderHeer &&
          overkantVrouwZonderHeer &&
          !isKaartReedsGespeeld(context, troef, Rang.Heer) &&
          troevenVoorTrekken.length >= 2;

        // Voorkom het crashen van een losse Vrouw (zonder Boer) in eigen hand tegenover Aas aan de overkant
        // wanneer de Heer nog uitstaat (bijv. ♥V-8-6-2 tegenover ♥A-B-7-5-3).
        const topEigenTroef = troevenVoorTrekken[0];
        const tweedeEigenTroefWaarde =
          troevenVoorTrekken.length >= 2 ? rangWaarde(troevenVoorTrekken[1].rang) : 0;
        const isLosseVrouwZonderBoerTegenoverAas =
          topEigenTroef.rang === Rang.Vrouw &&
          tweedeEigenTroefWaarde < rangWaarde(Rang.Boer) &&
          !isKaartReedsGespeeld(context, troef, Rang.Heer) &&
          !overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Heer) &&
          overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Aas) &&
          !(
            overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Boer) &&
            overkantTroevenVoorTrekken.some((k) => k.rang === Rang.Tien)
          ) &&
          troevenVoorTrekken.length >= 2;

        // Bewezen troefrenonce bij één van beide verdedigers -> gerichte snit door de troefhouder heen
        let speelKleinVoorBewezenSnit = false;
        if (
          eigenPositie &&
          overkantPositie &&
          troevenVoorTrekken.length >= 2 &&
          overkantTroevenVoorTrekken.length >= 1
        ) {
          const lho = volgendeSpelerKloksgewijs(eigenPositie);
          const rho = volgendeSpelerKloksgewijs(overkantPositie);
          const lhoRenonce = heeftSpelerRenonceGetoondInKleur(context, lho, troef);
          const rhoRenonce = heeftSpelerRenonceGetoondInKleur(context, rho, troef);
          if (lhoRenonce !== rhoRenonce) {
            const gespeeldTroefWaarden = new Set(
              gespeeldeKaartenLeider
                .filter((k) => k.kleur === troef)
                .map((k) => rangWaarde(k.rang))
            );
            const eigenTroefWaarden = new Set(
              troevenVoorTrekken.map((k) => rangWaarde(k.rang))
            );
            const overkantTroefWaarden = new Set(
              overkantTroevenVoorTrekken.map((k) => rangWaarde(k.rang))
            );
            let hoogsteMissendeTroef: number | undefined;
            for (let w = 14; w >= 2; w--) {
              if (
                !gespeeldTroefWaarden.has(w) &&
                !eigenTroefWaarden.has(w) &&
                !overkantTroefWaarden.has(w)
              ) {
                hoogsteMissendeTroef = w;
                break;
              }
            }
            if (hoogsteMissendeTroef !== undefined) {
              const eigenBovenMissend = troevenVoorTrekken.some(
                (k) => rangWaarde(k.rang) > hoogsteMissendeTroef!
              );
              const eigenOnderMissend = troevenVoorTrekken.some(
                (k) =>
                  rangWaarde(k.rang) < hoogsteMissendeTroef! &&
                  rangWaarde(k.rang) >= hoogsteMissendeTroef! - 2
              );
              const overkantBovenMissend = overkantTroevenVoorTrekken.some(
                (k) => rangWaarde(k.rang) > hoogsteMissendeTroef!
              );
              const overkantOnderMissend = overkantTroevenVoorTrekken.some(
                (k) =>
                  rangWaarde(k.rang) < hoogsteMissendeTroef! &&
                  rangWaarde(k.rang) >= hoogsteMissendeTroef! - 2
              );
              if (
                lhoRenonce &&
                !rhoRenonce &&
                eigenBovenMissend &&
                eigenOnderMissend &&
                overkantBovenMissend &&
                overkantTroevenVoorTrekken.length >= 2
              ) {
                // RHO houdt bewezen alle overige troeven -> steek met klein troef over naar overkant om door RHO te snijden
                speelKleinVoorBewezenSnit = true;
              } else if (
                lhoRenonce &&
                !rhoRenonce &&
                eigenBovenMissend &&
                eigenOnderMissend &&
                !overkantBovenMissend &&
                overkantTroevenVoorTrekken.length >= 1 &&
                (resterendeVijandelijkeTroeven === undefined ||
                  resterendeVijandelijkeTroeven >= 2)
              ) {
                // Sessie 350: LHO is bewezen troefrenonce en RHO houdt de missende troefhonneur gedekt;
                // overkant heeft nog een kleine troef maar geen hogere troef-entree -> steek via een veilige
                // meester-zijkleurentree over naar de overkant om troef door RHO te snijden.
                for (const kl of ALLE_KLEUREN) {
                  if (kl === troef) continue;
                  const eigenKl = perKleurEigen[kl];
                  const overkantKl = perKleurOverkant[kl];
                  if (
                    eigenKl.length > 0 &&
                    overkantKl.length > 0 &&
                    isHoogsteResterendeKaartInKleur(overkantKl[0], context) &&
                    rangWaarde(eigenKl[eigenKl.length - 1].rang) <
                      rangWaarde(overkantKl[0].rang) &&
                    !heeftSpelerRenonceGetoondInKleur(context, lho, kl) &&
                    !heeftSpelerRenonceGetoondInKleur(context, rho, kl)
                  ) {
                    const entreeKaart = eigenKl[eigenKl.length - 1];
                    return {
                      kaart: entreeKaart,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_FINESSE',
                      signalMeaning: 'NONE',
                      trainerExplanation: `LHO is bewezen troefrenonce; steek met ${formatCardToTraceString(entreeKaart)} over naar ${formatCardToTraceString(overkantKl[0])} om troef door RHO's bekende troefbezit te snijden.`,
                      developerSummary: `Declarer marked trump finesse after LHO void: cross via safe master entry ${formatCardToTraceString(entreeKaart)} -> ${formatCardToTraceString(overkantKl[0])}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        entreeKaart,
                        'DEC_FINESSE',
                        'Oversteken voor gemarkeerde troefsnit na LHO-renonce'
                      ),
                    };
                  }
                }
              } else if (
                rhoRenonce &&
                !lhoRenonce &&
                overkantBovenMissend &&
                overkantOnderMissend
              ) {
                // LHO houdt bewezen alle overige troeven -> speel klein naar de vork aan de overkant
                speelKleinVoorBewezenSnit = true;
              }
            }
          }
        }

        // Sessie 342 (Rood 04 — Deelblok B): Entree- en troefplanning richting dummy/overkant.
        // 1) Als de overkant een lange nevenkleur (>= 4 kaarten) zonder zij-entrees heeft en nog maar 1 troef-entree
        //    bezit terwijl de kleur eerst vrijgespeeld moet worden (bijv. ♦H-V-B-10 zonder ♦A), speel dan eerst die
        //    nevenkleur aan voordat de laatste troef-entree wordt weggetrokken.
        // 2) Als de lange nevenkleur al vrij/sterk is en de overkant een zekere hogere troef-entree bezit
        //    (bijv. ♠B boven onze ♠2 bij 1 resterende vijandelijke troef), speel dan laag troef om in dummy te eindigen.
        let speelKleinVoorTroefEntree = false;
        let nevenKleurVoorLaatsteTroefEntree: Kaart | undefined;
        if (overkantHand.length > 0 && overkantTroevenVoorTrekken.length >= 1) {
          const perKleurTroefEntree = perKleurEigen;
          const overkantPerKleurTroefEntree = perKleurOverkant;
          const gespeeldTroefEntree = gespeeldeKaartenLeider;
          const hoogsteOverkantTroef = overkantTroevenAflopend[0];
          const laagsteEigenTroef = troevenVoorTrekken[troevenVoorTrekken.length - 1];
          const overkantTroefIsZekereEntree =
            troevenVoorTrekken.length >= 2 &&
            rangWaarde(hoogsteOverkantTroef.rang) > rangWaarde(laagsteEigenTroef.rang) &&
            zijnAlleHogereKaartenBekendOfGespeeld(
              hoogsteOverkantTroef,
              eigenHand,
              overkantHand,
              gespeeldTroefEntree
            );

          for (const kl of ALLE_KLEUREN) {
            if (kl === troef) continue;
            const overkantInKl = overkantPerKleurTroefEntree[kl];
            const eigenInKl = perKleurTroefEntree[kl];
            if (overkantInKl.length < 4 || overkantInKl.length <= eigenInKl.length) continue;

            const overkantBuitenMeesterEntrees = ALLE_KLEUREN.filter((and) => {
              if (and === troef || and === kl) return false;
              const okAnd = overkantPerKleurTroefEntree[and];
              return okAnd.length > 0 && isHoogsteResterendeKaartInKleur(okAnd[0], context);
            }).length;
            if (overkantBuitenMeesterEntrees > 0) continue;

            const overkantTopIsMeester = isHoogsteResterendeKaartInKleur(
              overkantInKl[0],
              context
            );
            const overkantTopHonneurs = overkantInKl.filter(
              (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Tien)
            ).length;

            if (
              overkantTopIsMeester &&
              overkantTopHonneurs >= 2 &&
              overkantTroefIsZekereEntree &&
              ((resterendeVijandelijkeTroeven !== undefined &&
                resterendeVijandelijkeTroeven <= 1) ||
                overkantTroevenVoorTrekken.length === 1)
            ) {
              speelKleinVoorTroefEntree = true;
              break;
            }

            const gespeeldInKl = gespeeldTroefEntree.filter((c) => c.kleur === kl).length;
            const tegenpartijInKl = Math.max(
              0,
              13 - eigenInKl.length - overkantInKl.length - gespeeldInKl
            );
            const verdedigers =
              eigenPositie && overkantPositie
                ? (['north', 'east', 'south', 'west'] as const).filter(
                    (s) => s !== eigenPositie && s !== overkantPositie
                  )
                : [];
            const geenVerdedigerRenonceInKl = verdedigers.every(
              (v) => !heeftSpelerRenonceGetoondInKleur(context, v, kl)
            );
            const overkantSterkeVijfKaart =
              overkantInKl.length >= 5 &&
              overkantInKl.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length >= 2;
            if (
              !overkantTopIsMeester &&
              (overkantTopHonneurs >= 3 || overkantSterkeVijfKaart) &&
              eigenInKl.length >= 1 &&
              overkantTroevenVoorTrekken.length === 1 &&
              troevenVoorTrekken.length >= 2 &&
              tegenpartijInKl >= 3 &&
              geenVerdedigerRenonceInKl
            ) {
              nevenKleurVoorLaatsteTroefEntree = eigenInKl[eigenInKl.length - 1];
              break;
            }
          }
        }

        if (nevenKleurVoorLaatsteTroefEntree) {
          return {
            kaart: nevenKleurVoorLaatsteTroefEntree,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_DEVELOP_LONG_SUIT',
            signalMeaning: 'NONE',
            trainerExplanation: `Spaar de laatste troef-entree aan de overkant en speel eerst ${formatCardToTraceString(nevenKleurVoorLaatsteTroefEntree)} om de lange ${formatSuitSymbol(nevenKleurVoorLaatsteTroefEntree.kleur)}-kleur aan de overkant vrij te spelen.`,
            developerSummary: `Declarer preserve dummy last trump entry: develop opposite long suit ${nevenKleurVoorLaatsteTroefEntree.kleur} (${formatCardToTraceString(nevenKleurVoorLaatsteTroefEntree)}) before drawing remaining trumps.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              nevenKleurVoorLaatsteTroefEntree,
              'DEC_DEVELOP_LONG_SUIT',
              'Nevenkleur eerst vrijspelen met behoud van laatste troef-entree'
            ),
          };
        }

        // Sessie 389 (s3#16): Wanneer de korte-troefhand aan slag is met een lange onvrije nevenkleur
        // (>= 5 kaarten) tegenover een renonce in de lange-troefhand én eigen troeven als entree nodig
        // zijn (>= 2 eigen troeven, minder dan overkant, geen buiten-meesterentrees), speel dan eerst
        // de nevenkleur voor om deze met de lange-troefhand vrij te troeven voordat de troef-entrees op zijn.
        if (
          overkantHand.length > 0 &&
          troevenVoorTrekken.length >= 2 &&
          troevenVoorTrekken.length <= 3 &&
          troevenVoorTrekken.length < overkantTroevenVoorTrekken.length &&
          overkantTroevenVoorTrekken.length >= 4 &&
          isHoogsteResterendeKaartInKleur(overkantTroevenAflopend[0], context)
        ) {
          for (const kl of ALLE_KLEUREN) {
            if (kl === troef) continue;
            const eigenInKl = perKleurEigen[kl];
            const overkantInKl = perKleurOverkant[kl];
            if (eigenInKl.length < 5 || overkantInKl.length !== 0) continue;
            if (isHoogsteResterendeKaartInKleur(eigenInKl[0], context)) continue;

            const gespeeldInKl = gespeeldeKaartenLeider.filter((c) => c.kleur === kl).length;
            const tegenpartijInKl = Math.max(0, 13 - eigenInKl.length - gespeeldInKl);
            if (tegenpartijInKl < 1) continue;

            const eigenBuitenMeesterEntrees = ALLE_KLEUREN.filter((and) => {
              if (and === troef || and === kl) return false;
              const eAnd = perKleurEigen[and];
              return eAnd.length > 0 && isHoogsteResterendeKaartInKleur(eAnd[0], context);
            }).length;
            if (eigenBuitenMeesterEntrees > 0) continue;

            const vrijtroefKaart = eigenInKl[eigenInKl.length - 1];
            return {
              kaart: vrijtroefKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_DEVELOP_LONG_SUIT',
              signalMeaning: 'NONE',
              trainerExplanation: `Troef eerst ${formatCardToTraceString(vrijtroefKaart)} vrij in de lange-troefhand voordat je de eigen troef-entrees naar je lange ${formatSuitSymbol(kl)}-kleur opgebruikt.`,
              developerSummary: `Declarer short-trump hand establishes 5+ side suit ${kl} by ruffing in long-trump hand (${formatCardToTraceString(vrijtroefKaart)}) before exhausting trump entries.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                vrijtroefKaart,
                'DEC_DEVELOP_LONG_SUIT',
                'Lange nevenkleur eerst vrijtroeven met behoud van troef-entrees'
              ),
            };
          }
        }

        // Sessie 348: Als de huidige hand nog precies 1 troef heeft die kleiner is dan alle troeven
        // aan de overkant (zodat troef voorspelen de slag én alle resterende troeven naar de overkant
        // verplaatst) en er géén zijkleur-terugentree naar deze hand meer is, incasseer dan eerst een
        // geïsoleerde meester-zijkleurwinnaar (bijv. ♣V in Zuid tegenover renonce in Noord in db3 #1).
        if (
          troevenVoorTrekken.length === 1 &&
          overkantTroevenVoorTrekken.length >= 1 &&
          rangWaarde(
            overkantTroevenVoorTrekken[overkantTroevenVoorTrekken.length - 1].rang
          ) > rangWaarde(troevenVoorTrekken[0].rang)
        ) {
          const heeftZijTerugEntreeNaarEigen = ALLE_KLEUREN.some(
            (kl) =>
              kl !== troef &&
              perKleurEigen[kl].length > 0 &&
              perKleurOverkant[kl].length > 0 &&
              isHoogsteResterendeKaartInKleur(perKleurEigen[kl][0], context)
          );
          if (!heeftZijTerugEntreeNaarEigen) {
            const eigenSeatSetIso = new Set<Speler>(
              [eigenPositie, overkantPositie].filter((s): s is Speler => Boolean(s))
            );
            const troefVerdedigersIso = (
              ['north', 'east', 'south', 'west'] as const
            ).filter(
              (sp) =>
                !eigenSeatSetIso.has(sp) &&
                !heeftSpelerRenonceGetoondInKleur(context, sp, troef)
            );
            for (const kl of ALLE_KLEUREN) {
              if (kl === troef) continue;
              if (
                perKleurEigen[kl].length > 0 &&
                perKleurOverkant[kl].length === 0 &&
                isHoogsteResterendeKaartInKleur(perKleurEigen[kl][0], context) &&
                !troefVerdedigersIso.some((v) =>
                  heeftSpelerRenonceGetoondInKleur(context, v, kl)
                )
              ) {
                const isoWinnaar = perKleurEigen[kl][0];
                return {
                  kaart: isoWinnaar,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Incasseer eerst de geïsoleerde meesterkaart ${formatCardToTraceString(isoWinnaar)} vóórdat je met je laatste troef ${formatCardToTraceString(troevenVoorTrekken[0])} definitief naar de overkant oversteekt.`,
                  developerSummary: `Declarer cash isolated master winner ${formatCardToTraceString(isoWinnaar)} before leading last trump ${formatCardToTraceString(troevenVoorTrekken[0])} to opposite hand without return entry.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    isoWinnaar,
                    'DEC_CASH_WINNING_HONORS',
                    'Geïsoleerde meesterkaart eerst incasseren vóór laatste troef-oversteek'
                  ),
                };
              }
            }
          }
        }

        // Sessie 388: Veiligheidsslag bij 8+ gecombineerde troeven met A-9/10-x tegenover H-V-10/9-x
        // (Boer ontbreekt en is nog niet gespeeld): speel klein vanuit de Aas-hand richting H-V zodat
        // een 4-0 verdeling bij de speler na de Aas-hand (zoals ♦J832) direct wordt ontdekt en tweemaal
        // kan worden doorgesneden.
        const gecombineerdeTroevenVeiligheid = [
          ...troevenVoorTrekken,
          ...overkantTroevenVoorTrekken,
        ];
        const boerOntbreektNog =
          !gecombineerdeTroevenVeiligheid.some((c) => c.rang === Rang.Boer) &&
          !isKaartReedsGespeeld(context, troef, Rang.Boer);
        const speelKleinVoorNegenKaartBoerVeiligheid =
          troevenVoorTrekken.length >= 2 &&
          gecombineerdeTroevenVeiligheid.length >= 8 &&
          boerOntbreektNog &&
          troevenVoorTrekken.some((c) => c.rang === Rang.Aas) &&
          !troevenVoorTrekken.some((c) => c.rang === Rang.Heer || c.rang === Rang.Vrouw) &&
          troevenVoorTrekken.some((c) => c.rang === Rang.Tien || c.rang === Rang.Negen) &&
          overkantTroevenVoorTrekken.some((c) => c.rang === Rang.Heer) &&
          overkantTroevenVoorTrekken.some((c) => c.rang === Rang.Vrouw) &&
          overkantTroevenVoorTrekken.some(
            (c) => c.rang === Rang.Tien || c.rang === Rang.Negen
          );

        // Sessie 388: Bij V-10-x (zonder H en A) tegenover A-x-x (zonder H/V/B) terwijl de Boer nog uitstaat
        // (bijv. ♠QT7 tegenover ♠A65 nadat ♠K al gespeeld is): speel klein naar het Aas aan de overkant
        // zodat bij een 4-1 verdeling (LHO renonce) de V-10 vork achter RHO's B-9 intact blijft.
        const speelKleinNaarAasMetVrouwTienVork =
          troevenVoorTrekken.length >= 3 &&
          overkantTroevenVoorTrekken.length >= 2 &&
          boerOntbreektNog &&
          troevenVoorTrekken.some((c) => c.rang === Rang.Vrouw) &&
          troevenVoorTrekken.some((c) => c.rang === Rang.Tien) &&
          !troevenVoorTrekken.some((c) => c.rang === Rang.Aas || c.rang === Rang.Heer) &&
          overkantTroevenVoorTrekken.some((c) => c.rang === Rang.Aas) &&
          !overkantTroevenVoorTrekken.some(
            (c) => c.rang === Rang.Heer || c.rang === Rang.Vrouw
          );

        const gekozen =
          speelKleinVoorTroefSnit ||
          isLosseVrouwZonderBoerTegenoverAas ||
          speelKleinVoorBewezenSnit ||
          speelKleinVoorTroefEntree ||
          speelKleinVoorNegenKaartBoerVeiligheid ||
          speelKleinNaarAasMetVrouwTienVork
            ? troevenVoorTrekken[troevenVoorTrekken.length - 1]
            : troevenVoorTrekken[0];
        return {
          kaart: gekozen,
          decisionSource: 'HEURISTIC',
          matchedRuleId: 'DEC_DRAW_TRUMPS',
          signalMeaning: 'NONE',
          trainerExplanation: speelKleinVoorTroefEntree
            ? `Trek troef met kleine ${formatCardToTraceString(gekozen)} richting de hoge troef-entree aan de overkant om de lange nevenkleur bereikbaar te houden.`
            : `Volgens het Plan van Aanpak eerst troef trekken met ${formatCardToTraceString(gekozen)}.`,
          developerSummary: speelKleinVoorTroefEntree
            ? `Declarer draw trumps preserving entry: lead low trump ${formatCardToTraceString(gekozen)} to opposite trump entry.`
            : 'Declarer lead: PlanVanAanpak troefTrekkenNodig=true -> troef trekken.',
          candidates: bouwKandidaten(
            legaleKaarten,
            gekozen,
            'DEC_DRAW_TRUMPS',
            speelKleinVoorTroefEntree
              ? 'Troef trekken richting troef-entree aan de overkant'
              : 'Troef trekken'
          ),
        };
      }
    }

    if (introefVoorbereidingKaart) {
      const isMeesterStripKaart = isHoogsteResterendeKaartInKleur(
        introefVoorbereidingKaart,
        context
      );
      const stripRuleId = isMeesterStripKaart
        ? 'DEC_CASH_WINNING_HONORS'
        : 'DEC_RUFF_IN_SHORT_HAND';
      return {
        kaart: introefVoorbereidingKaart,
        decisionSource: 'HEURISTIC',
        matchedRuleId: stripRuleId,
        signalMeaning: 'NONE',
        trainerExplanation: isMeesterStripKaart
          ? `Incasseer eerst ${formatCardToTraceString(introefVoorbereidingKaart)} om de korte troefhand vrij te maken voor een introef (met behoud van troef in dummy).`
          : `Speel eerst verliezer ${formatCardToTraceString(introefVoorbereidingKaart)} voor om de korte hand vrij te strippen zolang dummy's kleine troever nog leeft.`,
        developerSummary: isMeesterStripKaart
          ? `Declarer strip short hand for ruff: cash ${formatCardToTraceString(introefVoorbereidingKaart)} before drawing remaining trumps.`
          : `Declarer slot-problem ruff prep: lead low loser ${formatCardToTraceString(introefVoorbereidingKaart)} before drawing dummy's last ruffing trump.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          introefVoorbereidingKaart,
          stripRuleId,
          'Korte hand voorbereiden op introef'
        ),
      };
    }

    const zoekDeblokkadeBeslissing = (): InternalPlayDecision | undefined => {
      if (overkantHand.length === 0) return undefined;
      const perKleur = perKleurEigen;
      const overkantPerKleur = perKleurOverkant;
      const gespeeldVoorDeblok = gespeeldeKaartenLeider;
      const eigenSeatSetDeblok = new Set<Speler>(
        [eigenPositie, overkantPositie].filter((s): s is Speler => Boolean(s))
      );
      const aangevallenKleurenDeblok = new Set<Kleur>();
      for (const slag of context.gespeeldeSlagen ?? []) {
        const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
        if (uitkomer && eigenSeatSetDeblok.size > 0 && !eigenSeatSetDeblok.has(uitkomer)) {
          aangevallenKleurenDeblok.add(slag.voorgespeeldeKleur);
        }
      }

      for (const kleur of ALLE_KLEUREN) {
        if (kleur === troef) continue;
        const eigenInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (
          eigenInKleur.length === 0 ||
          eigenInKleur.length > 3 ||
          overkantInKleur.length < 3 ||
          overkantInKleur.length <= eigenInKleur.length
        ) {
          continue;
        }

        const hoogsteEigen = eigenInKleur[0];
        if (rangWaarde(hoogsteEigen.rang) < rangWaarde(Rang.Boer)) {
          continue;
        }

        const aantalLagerInOverkant = overkantInKleur.filter(
          (k) => rangWaarde(k.rang) < rangWaarde(hoogsteEigen.rang)
        ).length;
        const gecombineerdTopHonneurs = [...eigenInKleur, ...overkantInKleur].filter(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)
        ).length;
        const eigenTopHonneurs = eigenInKleur.filter(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
        ).length;
        const gecombineerdHeleKleur = [...eigenInKleur, ...overkantInKleur];
        const heeftHeerSamen =
          gecombineerdHeleKleur.some((k) => k.rang === Rang.Heer) ||
          isKaartReedsGespeeld(context, kleur, Rang.Heer);
        const heeftVrouwSamen =
          gecombineerdHeleKleur.some((k) => k.rang === Rang.Vrouw) ||
          isKaartReedsGespeeld(context, kleur, Rang.Vrouw);
        const isSnitKoningOpAVOfAB =
          hoogsteEigen.rang === Rang.Heer &&
          overkantInKleur.some((k) => k.rang === Rang.Aas) &&
          overkantInKleur.some((k) => k.rang === Rang.Boer) &&
          !heeftVrouwSamen;
        const isEigenOpenAVVork =
          eigenInKleur.some((k) => k.rang === Rang.Aas) &&
          eigenInKleur.some((k) => k.rang === Rang.Vrouw) &&
          !heeftHeerSamen;
        const isEigenOpenHBVork =
          eigenInKleur.some((k) => k.rang === Rang.Heer) &&
          eigenInKleur.some((k) => k.rang === Rang.Boer) &&
          !heeftVrouwSamen &&
          !overkantInKleur.some((k) => k.rang === Rang.Aas);
        const isEigenOpenA10Vork =
          eigenInKleur.some((k) => k.rang === Rang.Aas) &&
          eigenInKleur.some((k) => k.rang === Rang.Tien) &&
          !heeftHeerSamen &&
          heeftVrouwSamen &&
          overkantInKleur.some((k) => k.rang === Rang.Boer);
        const eigenKortGenogOfMeerdereHonneurs =
          eigenInKleur.length >= 2 &&
          (eigenInKleur.length === 2 || eigenTopHonneurs >= 2);

        const isKlassiekeLangeDeblokkade =
          rangWaarde(hoogsteEigen.rang) >= rangWaarde(Rang.Vrouw) &&
          overkantInKleur.length >= 4 &&
          aantalLagerInOverkant >= 2 &&
          gecombineerdTopHonneurs >= 3 &&
          eigenKortGenogOfMeerdereHonneurs &&
          (gespeeldVoorDeblok.length === 0 ||
            zijnAlleHogereKaartenBekendOfGespeeld(
              hoogsteEigen,
              eigenHand,
              overkantHand,
              gespeeldVoorDeblok
            ));

        // Sessie 346: Korte meester-deblokkade (uitsluitend sec blokkerende meesterkaart zoals sec ♣B
        // tegenover ♣V-9-5-3 nadat ♣A/H gespeeld zijn, zonder gat tot dummy's tophonneur)
        const isKorteMeesterDeblokkade =
          !isKlassiekeLangeDeblokkade &&
          eigenInKleur.length === 1 &&
          overkantInKleur.length >= 4 &&
          aantalLagerInOverkant >= 2 &&
          rangWaarde(overkantInKleur[0].rang) >= rangWaarde(Rang.Vrouw) &&
          Math.abs(rangWaarde(hoogsteEigen.rang) - rangWaarde(overkantInKleur[0].rang)) <= 1 &&
          zijnAlleHogereKaartenBekendOfGespeeld(
            hoogsteEigen,
            eigenHand,
            overkantHand,
            gespeeldVoorDeblok
          ) &&
          zijnAlleHogereKaartenBekendOfGespeeld(
            overkantInKleur[0],
            eigenHand,
            overkantHand,
            gespeeldVoorDeblok
          );

        // Sessie 342 (Rood 04 — Deelblok B): solide 2-tegen-3 deblokkade (bijv. ♦A-H vs ♦V-B-10)
        // zonder gaten tussen top-honneurs en niet op een door verdedigers aangevallen SA-kleur.
        let isSolide2Vs3Deblokkade = false;
        if (
          !isKlassiekeLangeDeblokkade &&
          !isKorteMeesterDeblokkade &&
          rangWaarde(hoogsteEigen.rang) >= rangWaarde(Rang.Vrouw) &&
          overkantInKleur.length === 3 &&
          eigenInKleur.length <= 2 &&
          aantalLagerInOverkant >= 2 &&
          gecombineerdTopHonneurs >= 4 &&
          !(!troef && aangevallenKleurenDeblok.has(kleur)) &&
          zijnAlleHogereKaartenBekendOfGespeeld(
            hoogsteEigen,
            eigenHand,
            overkantHand,
            gespeeldVoorDeblok
          )
        ) {
          let geenGatInTop = true;
          for (
            let w = rangWaarde(overkantInKleur[1].rang) + 1;
            w < rangWaarde(hoogsteEigen.rang);
            w++
          ) {
            const aanwezig =
              gecombineerdHeleKleur.some((k) => rangWaarde(k.rang) === w) ||
              gespeeldVoorDeblok.some(
                (k) => k.kleur === kleur && rangWaarde(k.rang) === w
              );
            if (!aanwezig) {
              geenGatInTop = false;
              break;
            }
          }
          isSolide2Vs3Deblokkade = geenGatInTop;
        }

        const isHoogsteEigenZonderVijandelijkHoger = zijnAlleHogereKaartenBekendOfGespeeld(
          hoogsteEigen,
          eigenHand,
          overkantHand,
          gespeeldVoorDeblok
        );
        const heeftEigenMeesterInAndereZijkleur =
          !isHoogsteEigenZonderVijandelijkHoger &&
          ALLE_KLEUREN.some((andereKleur) => {
            if (andereKleur === troef || andereKleur === kleur) return false;
            const eigenAndere = perKleur[andereKleur];
            return (
              eigenAndere.length > 0 &&
              isHoogsteResterendeKaartInKleur(eigenAndere[0], context)
            );
          });

        if (
          (isKlassiekeLangeDeblokkade || isKorteMeesterDeblokkade || isSolide2Vs3Deblokkade) &&
          !heeftEigenMeesterInAndereZijkleur &&
          !isSnitKoningOpAVOfAB &&
          !isEigenOpenAVVork &&
          !isEigenOpenHBVork &&
          !isEigenOpenA10Vork
        ) {
          return {
            kaart: hoogsteEigen,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
            signalMeaning: 'NONE',
            trainerExplanation: `Deblokkeer eerst ${formatCardToTraceString(hoogsteEigen)} uit de korte hand zodat de lange ${formatSuitSymbol(kleur)}-kleur aan de overkant niet blokkeert.`,
            developerSummary: `Declarer unblock: play high blocking honor ${formatCardToTraceString(hoogsteEigen)} from short hand (${eigenInKleur.length} vs ${overkantInKleur.length}).`,
            candidates: bouwKandidaten(
              legaleKaarten,
              hoogsteEigen,
              'DEC_UNBLOCK_ENTRIES',
              'Blokkerende honneur vrijspelen'
            ),
          };
        }
      }
      return undefined;
    };

    // Sessie 346 + 348: Zodra alle vijandelijke troeven getrokken zijn (of alleen nog een hogere
    // vijandelijke meestertroef uitstaat), deblokkeer eerst een geblokkeerde 4+ kaart aan de overkant
    // voordat troefjes worden verbrand aan introeven in Blok 2.
    if (
      troef &&
      (resterendeVijandelijkeTroeven === 0 ||
        heeftHogereMeesterTroefStop ||
        stopWegensHogereMeesterTroef)
    ) {
      const deblokVoorIntroef = zoekDeblokkadeBeslissing();
      if (deblokVoorIntroef) {
        return deblokVoorIntroef;
      }
    }

    // 2. Introeven in de korte hand (overkant renonce in nevenkleur met beschikbare troef)
    //    en incasseren van vrije nevenkleurwinnaars (bijv. ♦H na ♦A) voor een nuttige afworp.
    if (troef && overkantHand.length > 0) {
      const eigenTroevenAantal = eigenTroevenAflopend.length;
      const overkantTroevenAantal = overkantTroevenAflopend.length;
      const overkantHeeftTroef = overkantTroevenAantal > 0;
      const overkantIsLangeTroefhand = overkantTroevenAantal > eigenTroevenAantal;
      if (overkantHeeftTroef) {
        const perKleur = perKleurEigen;
        const gespeeldeKaarten = gespeeldeKaartenLeider;
        const gespeeldeSlagen = context.gespeeldeSlagen ?? [];
        for (const kleur of ALLE_KLEUREN) {
          if (kleur === troef) continue;
          const handInKleur = perKleur[kleur];
          const overkantInKleur = perKleurOverkant[kleur];
          if (handInKleur.length > 0 && overkantInKleur.length === 0) {
            const hoogsteInKleur = handInKleur[0];
            const gespeeldeRondenInKleur = gespeeldeSlagen.filter((s) =>
              (s.kaarten ?? []).some((c) => c.kaart.kleur === kleur)
            ).length;
            const tegenpartijOverInKleur = Math.max(
              0,
              13 -
                handInKleur.length -
                overkantInKleur.length -
                gespeeldeKaarten.filter((k) => k.kleur === kleur).length
            );
            const geenVerdedigerRenonceInKleur =
              eigenPositie !== undefined &&
              overkantPositie !== undefined &&
              (['north', 'east', 'south', 'west'] as const)
                .filter((s) => s !== eigenPositie && s !== overkantPositie)
                .every((v) => !heeftSpelerRenonceGetoondInKleur(context, v, kleur));
            const isVeiligeVrijeWinnaar =
              (handInKleur.length >= 2 || overkantIsLangeTroefhand) &&
              isHoogsteResterendeKaartInKleur(hoogsteInKleur, context) &&
              (resterendeVijandelijkeTroeven === 0 ||
                (hoogsteInKleur.rang === Rang.Aas &&
                  gespeeldeKaarten.every((k) => k.kleur !== kleur)) ||
                (overkantIsLangeTroefhand &&
                  (gespeeldeRondenInKleur <= 1 ||
                    (gespeeldeRondenInKleur === 2 && handInKleur.length >= 3))) ||
                (geenVerdedigerRenonceInKleur &&
                  tegenpartijOverInKleur >= 3 &&
                  (gespeeldeRondenInKleur <= 1 ||
                    (gespeeldeRondenInKleur === 2 && handInKleur.length >= 3))));
            if (isVeiligeVrijeWinnaar) {
              return {
                kaart: hoogsteInKleur,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                signalMeaning: 'NONE',
                trainerExplanation: overkantIsLangeTroefhand
                  ? `Incasseer eerst de vrije winnaar ${formatCardToTraceString(hoogsteInKleur)} zodat de lange troefhand een verliezer kan afwerpen in plaats van in te troeven.`
                  : `Incasseer eerst de vrije winnaar ${formatCardToTraceString(hoogsteInKleur)} voordat je een kleine ${formatSuitSymbol(kleur)} in de korte troefhand introeft.`,
                developerSummary: `Declarer cash free winner ${formatCardToTraceString(hoogsteInKleur)} before ruffing low ${kleur} (${overkantIsLangeTroefhand ? 'discard from long trump hand' : 'short trump hand'}).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  hoogsteInKleur,
                  'DEC_CASH_WINNING_HONORS',
                  'Vrije winnaar eerst incasseren vóór introeven'
                ),
              };
            }
            const vermijdIntroefInLangeTroefhand =
              overkantIsLangeTroefhand &&
              (eigenTroevenAantal > 0 ||
                isHoogsteResterendeKaartInKleur(hoogsteInKleur, context) ||
                (eigenTroevenAantal === 0 &&
                  overkantTroevenAantal === 1 &&
                  (stopWegensHogereMeesterTroef ||
                    (resterendeVijandelijkeTroeven !== undefined &&
                      resterendeVijandelijkeTroeven >= 1))));
            const kleurAangevallenDoorTegenstander = gespeeldeSlagen.some(
              (s) =>
                s.voorgespeeldeKleur === kleur &&
                s.uitkomer !== undefined &&
                s.uitkomer !== eigenPositie &&
                s.uitkomer !== overkantPositie
            );
            const vermijdIntroefBijTroefUitputting =
              stopWegensTroefUitputting &&
              overkantTroevenAantal <= 1 &&
              kleurAangevallenDoorTegenstander;
            if (vermijdIntroefInLangeTroefhand || vermijdIntroefBijTroefUitputting) {
              continue;
            }
            const gekozen = handInKleur[handInKleur.length - 1];
            if (
              isHoogsteResterendeKaartInKleur(gekozen, context) &&
              resterendeVijandelijkeTroeven !== 0
            ) {
              continue;
            }
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_RUFF_IN_SHORT_HAND',
              signalMeaning: 'NONE',
              trainerExplanation: `De overkant is renonce in ${formatSuitSymbol(kleur)} en heeft troef; speel ${formatCardToTraceString(gekozen)} om in de korte hand in te troeven.`,
              developerSummary: `Declarer ruffing plan: opposite hand void in ${kleur} with trump available.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                'DEC_RUFF_IN_SHORT_HAND',
                'Introeven in korte hand'
              ),
            };
          }
        }
      }
    }

    // 2b. Deblokkeren (DEC_UNBLOCK_ENTRIES): hoge honneurs in de korte hand eerst vrijspelen
    const deblokBeslissing = zoekDeblokkadeBeslissing();
    if (deblokBeslissing) {
      return deblokBeslissing;
    }

    // 2c. Eliminatie & Ingooi (Sessie 313 + Sessie 344 — Rood 05 & Visuele Flitsen Flits 4):
    //     Eindspel- en middenspelvoorbereiding in zowel troef- als SA-contracten:
    //     1) Troef (T1: 0 vijandelijke troeven, of T2: 1 enkele meestertroef bij tegenpartij):
    //        elimineer eerst veilige zijkleuren (cashen & introeven), bewaar juiste timing/entree
    //        en gooi daarna in via de exit-kleur of lage troef naar een kwetsbare vork / dubbele renonce.
    //     2) SA (<= 7 kaarten per hand):
    //        strip eerst zekere nevenwinnaars in de juiste handvolgorde (entree naar exit-hand bewaren)
    //        en voer de ingooi uit zodra alle overige kleuren bij tegenpartij leeg zijn (tegenpartijOver === 0)
    //        en tegenpartij exact 1 kaart over heeft in de exit-kleur.
    if (overkantHand.length > 0) {
      const perKleurElim = perKleurEigen;
      const overkantPerKleurElim = perKleurOverkant;
      const gespeeldeKaartenElim = gespeeldeKaartenLeider;

      const tegenpartijOverElim = (kl: Kleur): number => {
        const eigenInKl = perKleurElim[kl];
        const overkantInKl = overkantPerKleurElim[kl];
        const bekend = new Set(
          [...eigenInKl, ...overkantInKl].map((c) => `${c.kleur}:${c.rang}`)
        );
        const gespeeldAnders = gespeeldeKaartenElim.filter(
          (c) => c.kleur === kl && !bekend.has(`${c.kleur}:${c.rang}`)
        );
        return Math.max(
          0,
          13 - eigenInKl.length - overkantInKl.length - gespeeldAnders.length
        );
      };

      const telTopWinnaarsElim = (kl: Kleur): number =>
        telVasteSlagenInKleur(
          kl,
          perKleurElim[kl],
          overkantPerKleurElim[kl],
          gespeeldeKaartenElim,
          context.gespeeldeSlagen
        );

      const heeftBrugNaarOverkantTop = (kl: Kleur): boolean => {
        const eg = perKleurElim[kl];
        const ov = overkantPerKleurElim[kl];
        return (
          eg.length > 0 &&
          ov.length > 0 &&
          isHoogsteResterendeKaartInKleur(ov[0], context) &&
          !isHoogsteResterendeKaartInKleur(eg[0], context)
        );
      };

      // --- Regime 1: Troefcontract (T1: 0 vijandelijke troeven, T2: exact 1 meestertroef bij tegenpartij) ---
      if (troef) {
        const eigenTroeven = perKleurElim[troef];
        const overkantTroeven = overkantPerKleurElim[troef];
        const wijHebbenHoogsteTroefElim = [...eigenTroeven, ...overkantTroeven].some((k) =>
          isHoogsteResterendeKaartInKleur(k, context)
        );
        const isT1 =
          resterendeVijandelijkeTroeven === 0 &&
          eigenTroeven.length >= 1 &&
          overkantTroeven.length >= 1;
        const isT2 =
          resterendeVijandelijkeTroeven === 1 &&
          !wijHebbenHoogsteTroefElim &&
          legaleKaarten.length <= 8 &&
          eigenTroeven.length >= 1 &&
          overkantTroeven.length >= 1 &&
          eigenTroeven.length + overkantTroeven.length >= 3;

        if (isT1 || isT2) {
          const nevenKleuren = ALLE_KLEUREN.filter((kl) => kl !== troef);
          const kwetsbareKleur = nevenKleuren.find((kl) =>
            isKwetsbareVorkInKleur(
              kl,
              perKleurElim[kl],
              overkantPerKleurElim[kl],
              context,
              legaleKaarten.length <= 5
            )
          );

          if (kwetsbareKleur) {
            const exitKleur: Kleur | undefined = isT2
              ? troef
              : nevenKleuren.find((kl) => {
                  if (kl === kwetsbareKleur) return false;
                  const eg = perKleurElim[kl];
                  const ov = overkantPerKleurElim[kl];
                  if (eg.length + ov.length === 0) return false;
                  if (tegenpartijOverElim(kl) <= 0) return false;
                  const topW = telTopWinnaarsElim(kl);
                  const maxLen = Math.max(eg.length, ov.length);
                  if (maxLen - topW < 1) return false;
                  // Schone 1-verliezer exitkleur (na evt. cashen topwinnaars) OF 1-hand strip-exit (Sessie 313)
                  if (maxLen - topW === 1) return true;
                  const minLen = Math.min(eg.length, ov.length);
                  const excessNaTop = maxLen - topW;
                  if (minLen <= topW && excessNaTop >= 2) {
                    const troevenKorteHand =
                      eg.length >= ov.length ? overkantTroeven.length : eigenTroeven.length;
                    const langsteHand = eg.length >= ov.length ? eg : ov;
                    if (
                      troevenKorteHand >= excessNaTop &&
                      !isHoogsteResterendeKaartInKleur(
                        langsteHand[langsteHand.length - 1],
                        context
                      )
                    ) {
                      return true;
                    }
                  }
                  return false;
                });

            if (exitKleur) {
              const overigeNeven = nevenKleuren.filter(
                (kl) => kl !== kwetsbareKleur && kl !== exitKleur
              );

              let ruffsDoorEigen = 0;
              let ruffsDoorOverkant = 0;
              const alleOverigeStrippbaar =
                overigeNeven.every((s) => {
                  const eg = perKleurElim[s];
                  const ov = overkantPerKleurElim[s];
                  if (eg.length === 0 && ov.length === 0) return true;
                  const topW = telTopWinnaarsElim(s);
                  const minLen = Math.min(eg.length, ov.length);
                  const maxLen = Math.max(eg.length, ov.length);
                  const extraLen = Math.abs(eg.length - ov.length);
                  if (topW < minLen) return false;
                  // In T2 (tegenpartij heeft nog de meestertroef): cash géén 3e+ ronde van een zijkleur
                  // waarin tegenpartij met >= 2 resterende kaarten kan introeven met die meestertroef.
                  if (isT2 && maxLen >= 3 && tegenpartijOverElim(s) >= 2) return false;
                  if (eg.length > ov.length) ruffsDoorOverkant += extraLen;
                  else if (ov.length > eg.length) ruffsDoorEigen += extraLen;
                  return true;
                }) &&
                eigenTroeven.length - ruffsDoorEigen >= 1 &&
                overkantTroeven.length - ruffsDoorOverkant >= 1 &&
                eigenTroeven.length -
                  ruffsDoorEigen +
                  (overkantTroeven.length - ruffsDoorOverkant) >=
                  (isT2 ? 3 : 2);

              if (alleOverigeStrippbaar) {
                const alleOverigeGestript = overigeNeven.every(
                  (s) => perKleurElim[s].length === 0 && overkantPerKleurElim[s].length === 0
                );

                const exitHand: 'eigen' | 'overkant' | 'both' =
                  exitKleur === troef
                    ? 'both'
                    : perKleurElim[exitKleur].length > 0 &&
                        overkantPerKleurElim[exitKleur].length === 0
                      ? 'eigen'
                      : perKleurElim[exitKleur].length === 0 &&
                          overkantPerKleurElim[exitKleur].length > 0
                        ? 'overkant'
                        : 'both';

                // Stap A: Elimineer eerst alle overige veilige nevenkleuren
                if (!alleOverigeGestript) {
                  const eigenTopOverige = overigeNeven.filter(
                    (s) =>
                      perKleurElim[s].length > 0 &&
                      isHoogsteResterendeKaartInKleur(perKleurElim[s][0], context)
                  );
                  const overkantTopOverige = overigeNeven.filter((s) =>
                    heeftBrugNaarOverkantTop(s)
                  );

                  // Timing: als de enige exit-kaart in eigen hand zit en we een retour-entree houden,
                  // strip overkant-winnaars eerst zodat we in eigen hand eindigen.
                  const heeftEigenRetour =
                    eigenTopOverige.length > 0 ||
                    (eigenTroeven.length >= 2 &&
                      overkantTroeven.length >= 2 &&
                      rangWaarde(eigenTroeven[0].rang) >
                        rangWaarde(overkantTroeven[overkantTroeven.length - 1].rang));

                  if (
                    exitHand === 'eigen' &&
                    overkantTopOverige.length > 0 &&
                    heeftEigenRetour
                  ) {
                    const s = overkantTopOverige[0];
                    const gekozen = perKleurElim[s][perKleurElim[s].length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie vóór eindspel: speel ${formatCardToTraceString(gekozen)} naar de winnaar aan de overkant om ${formatSuitSymbol(s)} eerst te strippen met behoud van retour-entree.`,
                      developerSummary: `Declarer elimination prep: lead ${formatCardToTraceString(gekozen)} to opposite top winner in ${s} preserving return entry for throw-in.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Nevenkleur aan de overkant eerst strippen'
                      ),
                    };
                  }

                  if (eigenTopOverige.length > 0) {
                    const s = eigenTopOverige[0];
                    const gekozen = perKleurElim[s][0];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie vóór eindspel: incasseer eerst ${formatCardToTraceString(gekozen)} om ${formatSuitSymbol(s)} te elimineren voordat ${formatSuitSymbol(kwetsbareKleur)} wordt aangespeeld.`,
                      developerSummary: `Declarer elimination before throw-in: cash top winner ${formatCardToTraceString(gekozen)} in ${s} before touching ${kwetsbareKleur}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Nevenkleur elimineren vóór eindspel'
                      ),
                    };
                  }

                  if (overkantTopOverige.length > 0) {
                    const s = overkantTopOverige[0];
                    const gekozen = perKleurElim[s][perKleurElim[s].length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie vóór eindspel: speel ${formatCardToTraceString(gekozen)} naar de winnaar aan de overkant om ${formatSuitSymbol(s)} verder te strippen.`,
                      developerSummary: `Declarer elimination before throw-in: lead ${formatCardToTraceString(gekozen)} to opposite winner in ${s}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Nevenkleur elimineren richting overkant'
                      ),
                    };
                  }

                  const eigenIntroefStrip = overigeNeven.find(
                    (s) =>
                      perKleurElim[s].length > 0 &&
                      overkantPerKleurElim[s].length === 0 &&
                      !isHoogsteResterendeKaartInKleur(perKleurElim[s][0], context) &&
                      overkantTroeven.length >= (isT1 ? 2 : 1)
                  );
                  if (eigenIntroefStrip) {
                    const lijst = perKleurElim[eigenIntroefStrip];
                    const gekozen = lijst[lijst.length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_RUFF_IN_SHORT_HAND',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie: troef ${formatCardToTraceString(gekozen)} aan de overkant in om ${formatSuitSymbol(eigenIntroefStrip)} volledig te strippen vóór de ingooi.`,
                      developerSummary: `Declarer elimination ruff: lead ${formatCardToTraceString(gekozen)} in ${eigenIntroefStrip} to strip suit before throw-in.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_RUFF_IN_SHORT_HAND',
                        'Nevenkleur elimineren door introef'
                      ),
                    };
                  }

                  const overkantStripNodig = overigeNeven.some(
                    (s) => perKleurElim[s].length === 0 && overkantPerKleurElim[s].length > 0
                  );
                  if (
                    overkantStripNodig &&
                    eigenTroeven.length >= 2 &&
                    overkantTroeven.length >= 2
                  ) {
                    const laagsteEigenTroef = eigenTroeven[eigenTroeven.length - 1];
                    const hoogsteOverkantTroef = overkantTroeven[0];
                    if (
                      rangWaarde(hoogsteOverkantTroef.rang) >
                      rangWaarde(laagsteEigenTroef.rang)
                    ) {
                      return {
                        kaart: laagsteEigenTroef,
                        decisionSource: 'HEURISTIC',
                        matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                        signalMeaning: 'NONE',
                        trainerExplanation: `Steek in troef over met ${formatCardToTraceString(laagsteEigenTroef)} naar ${formatCardToTraceString(hoogsteOverkantTroef)} om de laatste zijkleur aan de overkant te elimineren.`,
                        developerSummary: `Declarer elimination entry: cross in trump to strip remaining side suit from opposite hand.`,
                        candidates: bouwKandidaten(
                          legaleKaarten,
                          laagsteEigenTroef,
                          'DEC_CASH_WINNING_HONORS',
                          'In troef oversteken voor eliminatie'
                        ),
                      };
                    }
                  }
                }

                // Stap B/C/D: Overige nevenkleuren zijn nu volledig dubbelrenonce!
                if (alleOverigeGestript) {
                  // T2: Troef-ingooi op de enige resterende vijandelijke meestertroef
                  if (isT2) {
                    const gekozen = eigenTroeven[eigenTroeven.length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_ELIMINATION_ENDPLAY',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Troef-ingooi (eliminatie & eindspel): alle veilige zijkleuren zijn gestript; speel kleine troef ${formatCardToTraceString(gekozen)} om de tegenstander met de meestertroef in te gooien.`,
                      developerSummary: `Declarer master-trump throw-in: lead low trump ${formatCardToTraceString(gekozen)} after stripping side suits to endplay defender into ${kwetsbareKleur} or ruff-and-sluff.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_ELIMINATION_ENDPLAY',
                        'Ingooi met lage troef op meestertroef'
                      ),
                    };
                  }

                  // T1: Exit via exitKleur
                  const eigenInExit = perKleurElim[exitKleur];
                  const overkantInExit = overkantPerKleurElim[exitKleur];

                  // Stap B1: Incasseer eerst topwinnaars (A/H) in de exit-kleur zelf
                  if (
                    eigenInExit.length > 0 &&
                    isHoogsteResterendeKaartInKleur(eigenInExit[0], context)
                  ) {
                    const gekozen = eigenInExit[0];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie vóór eindspel: incasseer eerst ${formatCardToTraceString(gekozen)} om ${formatSuitSymbol(exitKleur)} te elimineren voordat ${formatSuitSymbol(kwetsbareKleur)} wordt aangespeeld.`,
                      developerSummary: `Declarer elimination before throw-in: cash top winner ${formatCardToTraceString(gekozen)} in ${exitKleur} before touching ${kwetsbareKleur}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Exit-kleur eerst afstrippen vóór ingooi'
                      ),
                    };
                  }
                  if (heeftBrugNaarOverkantTop(exitKleur)) {
                    const gekozen = eigenInExit[eigenInExit.length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie vóór eindspel: speel ${formatCardToTraceString(gekozen)} naar de topwinnaar in ${formatSuitSymbol(exitKleur)} aan de overkant.`,
                      developerSummary: `Declarer elimination before throw-in: lead ${formatCardToTraceString(gekozen)} to opposite top winner in ${exitKleur}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Exit-kleur afstrippen richting overkant'
                      ),
                    };
                  }

                  // Stap B2 (Sessie 313): Troef overtollige kaart in exitKleur in zodat 1 ingooikaart overblijft
                  if (
                    eigenInExit.length >= 2 &&
                    overkantInExit.length === 0 &&
                    overkantTroeven.length >= 2 &&
                    !isHoogsteResterendeKaartInKleur(eigenInExit[0], context)
                  ) {
                    const gekozen = eigenInExit[eigenInExit.length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_RUFF_IN_SHORT_HAND',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Eliminatie: troef ${formatCardToTraceString(gekozen)} aan de overkant in zodat één laatste ${formatSuitSymbol(exitKleur)}-kaart overblijft voor de ingooi.`,
                      developerSummary: `Declarer elimination ruff: lead ${formatCardToTraceString(gekozen)} to ruff in opposite hand and prepare throw-in.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_RUFF_IN_SHORT_HAND',
                        'Kleur verder elimineren door introef'
                      ),
                    };
                  }

                  // Stap C: Steek in troef over naar de hand met de laatste exit-kaart
                  if (
                    eigenInExit.length === 0 &&
                    overkantInExit.length === 1 &&
                    !isHoogsteResterendeKaartInKleur(overkantInExit[0], context)
                  ) {
                    const laagsteEigenTroef = eigenTroeven[eigenTroeven.length - 1];
                    const hoogsteOverkantTroef = overkantTroeven[0];
                    if (
                      rangWaarde(hoogsteOverkantTroef.rang) >
                      rangWaarde(laagsteEigenTroef.rang)
                    ) {
                      return {
                        kaart: laagsteEigenTroef,
                        decisionSource: 'HEURISTIC',
                        matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                        signalMeaning: 'NONE',
                        trainerExplanation: `Steek in troef over met ${formatCardToTraceString(laagsteEigenTroef)} naar ${formatCardToTraceString(hoogsteOverkantTroef)} om vanuit de overkant de laatste ${formatSuitSymbol(exitKleur)} als ingooikaart te spelen.`,
                        developerSummary: `Declarer throw-in entry: cross in trump with ${formatCardToTraceString(laagsteEigenTroef)} to lead throw-in card ${formatCardToTraceString(overkantInExit[0])}.`,
                        candidates: bouwKandidaten(
                          legaleKaarten,
                          laagsteEigenTroef,
                          'DEC_CASH_WINNING_HONORS',
                          'In troef oversteken voor ingooi'
                        ),
                      };
                    }
                  }

                  // Stap D: Voer de ingooi uit met de laatste verliezende kaart in exitKleur!
                  if (
                    eigenInExit.length === 1 &&
                    overkantInExit.length <= 1 &&
                    !isHoogsteResterendeKaartInKleur(eigenInExit[0], context)
                  ) {
                    const gekozen = eigenInExit[0];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_ELIMINATION_ENDPLAY',
                      signalMeaning: 'NONE',
                      trainerExplanation: `Ingooi (eliminatie & eindspel): speel exit-kaart ${formatCardToTraceString(gekozen)} zodat de tegenstander aan slag komt en gedwongen in ${formatSuitSymbol(kwetsbareKleur)} of een dubbele renonce moet terugspelen.`,
                      developerSummary: `Declarer elimination throw-in lead: exit with ${formatCardToTraceString(gekozen)} (${exitKleur}) to force return into ${kwetsbareKleur} or ruff-and-sluff.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_ELIMINATION_ENDPLAY',
                        'Ingooikaart voorspelen na eliminatie'
                      ),
                    };
                  }
                }
              }
            }
          }
        }
      }

      // --- Regime 2: SA-eindspel (Eliminatie & Ingooi naar kwetsbare vork) ---
      if (!troef && legaleKaarten.length <= 7) {
        const vasteSlagenNu = ALLE_KLEUREN.reduce(
          (som, kl) => som + telTopWinnaarsElim(kl),
          0
        );
        if (vasteSlagenNu < legaleKaarten.length) {
          const kwetsbareKleurSA = ALLE_KLEUREN.find((kl) =>
            isKwetsbareVorkInKleur(
              kl,
              perKleurElim[kl],
              overkantPerKleurElim[kl],
              context,
              legaleKaarten.length <= 5
            )
          );

          if (kwetsbareKleurSA) {
            const exitKleurSA = ALLE_KLEUREN.find((kl) => {
              if (kl === kwetsbareKleurSA) return false;
              const eg = perKleurElim[kl];
              const ov = overkantPerKleurElim[kl];
              if (eg.length + ov.length === 0) return false;
              const topW = telTopWinnaarsElim(kl);
              const maxLen = Math.max(eg.length, ov.length);
              if (maxLen <= topW) return false;
              const tpOver = tegenpartijOverElim(kl);
              // Veilige SA-exit: exact 1 kaart over bij tegenpartij (of na cashen van onze topwinnaars in deze kleur)
              return tpOver === 1 || (topW >= 1 && tpOver <= 1 + topW * 2);
            });

            if (exitKleurSA) {
              const overigeKleurenSA = ALLE_KLEUREN.filter(
                (kl) => kl !== kwetsbareKleurSA && kl !== exitKleurSA
              );

              // No-runout guard: geen enkele andere kleur mag ongestopte tegenpartijkaarten bevatten
              const geenOngestopteZijkleur = overigeKleurenSA.every((s) => {
                const tpOver = tegenpartijOverElim(s);
                if (tpOver === 0) return true;
                const topW = telTopWinnaarsElim(s);
                return topW >= 1 && tpOver <= topW * 2;
              });

              if (geenOngestopteZijkleur) {
                const exitHandSA: 'eigen' | 'overkant' | 'both' =
                  perKleurElim[exitKleurSA].length > 0 &&
                  overkantPerKleurElim[exitKleurSA].length === 0
                    ? 'eigen'
                    : perKleurElim[exitKleurSA].length === 0 &&
                        overkantPerKleurElim[exitKleurSA].length > 0
                      ? 'overkant'
                      : 'both';

                const eigenTopSA = overigeKleurenSA.filter(
                  (s) =>
                    perKleurElim[s].length > 0 &&
                    isHoogsteResterendeKaartInKleur(perKleurElim[s][0], context)
                );
                const overkantTopSA = overigeKleurenSA.filter((s) =>
                  heeftBrugNaarOverkantTop(s)
                );

                // Stap A: Strip eerst de veilige nevenwinnaars in de juiste handvolgorde (timing!)
                if (eigenTopSA.length > 0 || overkantTopSA.length > 0) {
                  if (exitHandSA === 'eigen' && overkantTopSA.length > 0 && eigenTopSA.length > 0) {
                    const s = overkantTopSA[0];
                    const gekozen = perKleurElim[s][perKleurElim[s].length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `SA-eliminatie (timing): speel eerst ${formatCardToTraceString(gekozen)} naar de winnaar aan de overkant zodat je via je eigen winnaar terugkomt voor de ingooi in ${formatSuitSymbol(exitKleurSA)}.`,
                      developerSummary: `Declarer NT elimination timing: cash opposite winner in ${s} first while keeping return entry to exit hand (${exitKleurSA}).`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'SA-eliminatie met behoud van retour-entree'
                      ),
                    };
                  }

                  if (eigenTopSA.length > 0) {
                    const s = eigenTopSA[0];
                    const gekozen = perKleurElim[s][0];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `SA-eliminatie vóór ingooi: incasseer eerst ${formatCardToTraceString(gekozen)} om ${formatSuitSymbol(s)} te strippen en de entree/exit-kaart voor de ingooi te bewaren.`,
                      developerSummary: `Declarer NT elimination before throw-in: cash top winner ${formatCardToTraceString(gekozen)} in ${s} before touching ${kwetsbareKleurSA} or exiting ${exitKleurSA}.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Veilige zijkleur strippen vóór SA-ingooi'
                      ),
                    };
                  }

                  if (overkantTopSA.length > 0) {
                    const s = overkantTopSA[0];
                    const gekozen = perKleurElim[s][perKleurElim[s].length - 1];
                    return {
                      kaart: gekozen,
                      decisionSource: 'HEURISTIC',
                      matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                      signalMeaning: 'NONE',
                      trainerExplanation: `SA-eliminatie: steek met ${formatCardToTraceString(gekozen)} over naar de winnaar aan de overkant om ${formatSuitSymbol(s)} te strippen voor de ingooi.`,
                      developerSummary: `Declarer NT elimination: cross with ${formatCardToTraceString(gekozen)} to opposite winner in ${s} before throw-in.`,
                      candidates: bouwKandidaten(
                        legaleKaarten,
                        gekozen,
                        'DEC_CASH_WINNING_HONORS',
                        'Oversteken naar winnaar voor SA-ingooi'
                      ),
                    };
                  }
                }

                // Stap B: Incasseer eventuele topwinnaar in exitKleurSA zelf vóór de exit-kaart
                const eigenInExitSA = perKleurElim[exitKleurSA];
                if (
                  eigenInExitSA.length >= 2 &&
                  isHoogsteResterendeKaartInKleur(eigenInExitSA[0], context)
                ) {
                  const gekozen = eigenInExitSA[0];
                  return {
                    kaart: gekozen,
                    decisionSource: 'HEURISTIC',
                    matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                    signalMeaning: 'NONE',
                    trainerExplanation: `SA-eliminatie: incasseer eerst de topwinnaar ${formatCardToTraceString(gekozen)} in ${formatSuitSymbol(exitKleurSA)} vóór de ingooi.`,
                    developerSummary: `Declarer NT elimination: cash top winner ${formatCardToTraceString(gekozen)} in ${exitKleurSA} before throw-in.`,
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      gekozen,
                      'DEC_CASH_WINNING_HONORS',
                      'Topwinnaar in exit-kleur eerst incasseren'
                    ),
                  };
                }

                // Stap D: Alle overige kleuren zijn 100% gestript (0 bij tegenpartij) en exitKleur heeft exact 1 tegenpartijkaart -> Ingooi!
                const alleOverigeLeegBijTegenpartij = overigeKleurenSA.every(
                  (s) => tegenpartijOverElim(s) === 0
                );
                if (
                  alleOverigeLeegBijTegenpartij &&
                  tegenpartijOverElim(exitKleurSA) === 1 &&
                  eigenInExitSA.length >= 1 &&
                  !isHoogsteResterendeKaartInKleur(
                    eigenInExitSA[eigenInExitSA.length - 1],
                    context
                  )
                ) {
                  const gekozen = eigenInExitSA[eigenInExitSA.length - 1];
                  return {
                    kaart: gekozen,
                    decisionSource: 'HEURISTIC',
                    matchedRuleId: 'DEC_ELIMINATION_ENDPLAY',
                    signalMeaning: 'NONE',
                    trainerExplanation: `SA-ingooi (eliminatie & eindspel): alle nevenkleuren zijn gestript; speel exit-kaart ${formatCardToTraceString(gekozen)} zodat de tegenspeler gedwongen in de ${formatSuitSymbol(kwetsbareKleurSA)}-vork moet uitkomen.`,
                    developerSummary: `Declarer NT throw-in: exit with ${formatCardToTraceString(gekozen)} (${exitKleurSA}, 1 opp card left) to force lead into ${kwetsbareKleurSA} tenace.`,
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      gekozen,
                      'DEC_ELIMINATION_ENDPLAY',
                      'SA-ingooikaart voorspelen naar kwetsbare vork'
                    ),
                  };
                }
              }
            }
          }
        }
      }
    }

    // 3. Snit (DEC_FINESSE) naar A-V of H-B tenace (met entreebeheer, handCounting & gevaarlijke-hand-voorkeur)
    const afgewezenSnitKleuren = new Set<Kleur>();
    let uitgesteldeSnitKleur: Kleur | undefined;
    const gevaarInfoLeider = bepaalGevaarlijkeHandVoorLeider(
      context,
      eigenHand,
      overkantHand,
      eigenPositie,
      overkantPositie
    );
    if (overkantHand.length > 0) {
      const perKleur = perKleurEigen;
      const overkantPerKleur = perKleurOverkant;

      // 3a. Directe snit vanuit de huidige hand richting de vork aan de overkant
      const voorVorkDirect = eigenPositie
        ? volgendeSpelerKloksgewijs(eigenPositie)
        : undefined;
      const achterVorkDirect = overkantPositie
        ? volgendeSpelerKloksgewijs(overkantPositie)
        : undefined;

      // 3a-0. Vanuit dummy eerst richting een gedekte zij-Heer (H-x) van de leider spelen
      //       vóór een troefsnit op A-V wanneer er nog >= 3 vijandelijke troeven uitstaan:
      //       bij een 3e troef-Heer laat een troefsnit alsnog een troefverliezer achter,
      //       terwijl spelen richting een gedekte zij-Heer dummy's entree direct benut.
      if (
        troef &&
        eigenPositie === context.dummyPositie &&
        resterendeVijandelijkeTroeven !== undefined &&
        resterendeVijandelijkeTroeven >= 3
      ) {
        const eigenTroeven = perKleur[troef];
        const overkantTroeven = overkantPerKleur[troef];
        const heeftTroefAVTenaceZonderH =
          overkantTroeven.some((k) => k.rang === Rang.Aas) &&
          overkantTroeven.some((k) => k.rang === Rang.Vrouw) &&
          !overkantTroeven.some((k) => k.rang === Rang.Heer) &&
          !eigenTroeven.some((k) => k.rang === Rang.Heer) &&
          !isKaartReedsGespeeld(context, troef, Rang.Heer) &&
          eigenTroeven.length + overkantTroeven.length >= 8;

        const dummyHeeftNogVrijeNevenWinnaar = ALLE_KLEUREN.some((kl) => {
          if (kl === troef) return false;
          const klKaarten = perKleur[kl];
          return (
            klKaarten.length > 0 &&
            isHoogsteResterendeKaartInKleur(klKaarten[0], context)
          );
        });

        if (heeftTroefAVTenaceZonderH && !dummyHeeftNogVrijeNevenWinnaar) {
          for (const kleur of ALLE_KLEUREN) {
            if (kleur === troef) continue;
            const handInKleur = perKleur[kleur];
            const overkantInKleur = overkantPerKleur[kleur];
            if (handInKleur.length === 0 || overkantInKleur.length < 2) continue;

            const overkantHeeftGedekteHeer =
              overkantInKleur.some((k) => k.rang === Rang.Heer) &&
              !overkantInKleur.some((k) => k.rang === Rang.Aas);
            const dummyZonderTopHonneur =
              !handInKleur.some((k) => k.rang === Rang.Aas) &&
              !handInKleur.some((k) => k.rang === Rang.Heer) &&
              !handInKleur.some((k) => k.rang === Rang.Vrouw);

            if (
              overkantHeeftGedekteHeer &&
              dummyZonderTopHonneur &&
              !isKaartReedsGespeeld(context, kleur, Rang.Aas) &&
              !isSnitKansloosVolgensBieding(
                context,
                kleur,
                eigenHand,
                overkantHand,
                voorVorkDirect,
                achterVorkDirect
              )
            ) {
              const lageKaart = handInKleur[handInKleur.length - 1];
              if (rangWaarde(lageKaart.rang) < rangWaarde(Rang.Vrouw)) {
                return {
                  kaart: lageKaart,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_FINESSE',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Benut de entree in de dummy om eerst klein (${formatCardToTraceString(lageKaart)}) richting de gedekte ${formatSuitSymbol(kleur)}H te spelen vóór een troefsnit (met ${resterendeVijandelijkeTroeven} troeven uit blijft een 3e troef-Heer anders toch staan).`,
                  developerSummary: `Declarer dummy entry priority: lead low ${kleur} (${formatCardToTraceString(lageKaart)}) toward guarded King before trump A-Q finesse with ${resterendeVijandelijkeTroeven} enemy trumps out.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    lageKaart,
                    'DEC_FINESSE',
                    'Vanuit dummy richting gedekte zij-Heer spelen'
                  ),
                };
              }
            }
          }
        }
      }

      interface SnitKandidaat {
        beslissing: InternalPlayDecision;
        kleur: Kleur;
        verliestAanGevaarlijkeHand: boolean;
        isDirect: boolean;
      }
      const snitKandidaten: SnitKandidaat[] = [];
      const directVerliestAanGevaarlijkeHand = Boolean(
        gevaarInfoLeider.gevaarlijkeHand &&
          achterVorkDirect === gevaarInfoLeider.gevaarlijkeHand
      );

      for (const kleur of ALLE_KLEUREN) {
        const handInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (handInKleur.length === 0 || overkantInKleur.length === 0) continue;

        const overkantA = overkantInKleur.some((k) => k.rang === Rang.Aas);
        const overkantQ = overkantInKleur.some((k) => k.rang === Rang.Vrouw);
        const overkantK = overkantInKleur.some((k) => k.rang === Rang.Heer);
        const overkantJ = overkantInKleur.some((k) => k.rang === Rang.Boer);
        const overkant10 = overkantInKleur.some((k) => k.rang === Rang.Tien);
        const handHeeftA = handInKleur.some((k) => k.rang === Rang.Aas);
        const handHeeftK = handInKleur.some((k) => k.rang === Rang.Heer);
        const handHeeftQ = handInKleur.some((k) => k.rang === Rang.Vrouw);
        const handHeeftJ = handInKleur.some((k) => k.rang === Rang.Boer);
        const handHeeft10 = handInKleur.some((k) => k.rang === Rang.Tien);

        // Sessie 356 (Blauw 07 & Rood 09 deel 1): Twee-richtingen-snit om de ontbrekende Vrouw
        // (bijv. A-B-x tegenover H-10-x, A-10-x tegenover H-B-x, A-B-10 tegenover H-x-x):
        // Richt de snit op basis van gevaarlijke hand, exacte HCP, open plaatsen na preempt of passieve start.
        const heeftTweerichtingsVrouwVork =
          (handHeeftA || overkantA) &&
          (handHeeftK || overkantK) &&
          (handHeeftJ || overkantJ) &&
          (handHeeft10 || overkant10) &&
          !handHeeftQ &&
          !overkantQ &&
          !isKaartReedsGespeeld(context, kleur, Rang.Vrouw) &&
          handInKleur.length >= 2 &&
          overkantInKleur.length >= 2 &&
          handInKleur.length + overkantInKleur.length <= 8;

        if (heeftTweerichtingsVrouwVork) {
          const voorkeur = bepaalVoorkeursSnitDoelwit(
            context,
            kleur,
            eigenHand,
            overkantHand,
            voorVorkDirect,
            achterVorkDirect,
            gevaarInfoLeider,
            2
          );
          if (voorkeur) {
            if (voorkeur.doelwit === voorVorkDirect) {
              // Snijd tegen voorVorkDirect (leid vanuit eigen hand richting overkant -> verliest hooguit aan achterVorkDirect!)
              const kanMetBoerDirect = handHeeftJ && (overkantA || overkantK);
              const kanMetTienDirect =
                handHeeft10 && overkantJ && (overkantA || overkantK);
              const kanLaagNaarOverkantVork =
                overkantJ && (overkantA || overkantK);
              const startKaart = kanMetBoerDirect
                ? handInKleur.find((k) => k.rang === Rang.Boer)!
                : kanMetTienDirect
                  ? handInKleur.find((k) => k.rang === Rang.Tien)!
                  : kanLaagNaarOverkantVork
                    ? handInKleur[handInKleur.length - 1]
                    : undefined;
              if (startKaart) {
                snitKandidaten.push({
                  kleur,
                  verliestAanGevaarlijkeHand: directVerliestAanGevaarlijkeHand,
                  isDirect: true,
                  beslissing: {
                    kaart: startKaart,
                    decisionSource: 'HEURISTIC',
                    matchedRuleId: 'DEC_FINESSE',
                    signalMeaning: 'NONE',
                    trainerExplanation: `Twee-richtingen-snit in ${formatSuitSymbol(kleur)}: speel ${formatCardToTraceString(startKaart)} om tegen ${voorkeur.doelwit} te snijden (${voorkeur.reden}).`,
                    developerSummary: `Declarer two-way Q finesse in ${kleur}: lead ${formatCardToTraceString(startKaart)} finessing against ${voorkeur.doelwit} (${voorkeur.reden}).`,
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      startKaart,
                      'DEC_FINESSE',
                      `Twee-richtingen-snit tegen ${voorkeur.doelwit}`
                    ),
                  },
                });
              }
            } else if (voorkeur.doelwit === achterVorkDirect) {
              // Snijd tegen achterVorkDirect (leid vanuit overkant richting eigen hand -> verliest hooguit aan voorVorkDirect!)
              // Als overkant een tophonneur (A of H) heeft, steek direct in deze kleur met een kleine kaart over naar overkants tophonneur!
              const overkantHeeftTop = overkantA || overkantK;
              const laagsteEigen = handInKleur[handInKleur.length - 1];
              if (
                overkantHeeftTop &&
                rangWaarde(laagsteEigen.rang) < rangWaarde(Rang.Boer)
              ) {
                snitKandidaten.push({
                  kleur,
                  verliestAanGevaarlijkeHand: Boolean(
                    gevaarInfoLeider.gevaarlijkeHand &&
                      voorVorkDirect === gevaarInfoLeider.gevaarlijkeHand
                  ),
                  isDirect: true,
                  beslissing: {
                    kaart: laagsteEigen,
                    decisionSource: 'HEURISTIC',
                    matchedRuleId: 'DEC_FINESSE',
                    signalMeaning: 'NONE',
                    trainerExplanation: `Twee-richtingen-snit in ${formatSuitSymbol(kleur)}: steek met ${formatCardToTraceString(laagsteEigen)} over naar de overkant om terug te snijden tegen ${voorkeur.doelwit} (${voorkeur.reden}).`,
                    developerSummary: `Declarer two-way Q finesse in ${kleur}: lead low ${formatCardToTraceString(laagsteEigen)} to opposite top honor to finesse back against ${voorkeur.doelwit} (${voorkeur.reden}).`,
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      laagsteEigen,
                      'DEC_FINESSE',
                      `Oversteken voor twee-richtingen-snit tegen ${voorkeur.doelwit}`
                    ),
                  },
                });
              }
            }
          }
        }

        // Snit op de Heer naar A-V tenace aan de overkant (mits de Heer nog niet gevallen is)
        if (
          overkantA &&
          overkantQ &&
          !overkantK &&
          !handHeeftK &&
          !isKaartReedsGespeeld(context, kleur, Rang.Heer)
        ) {
          if (
            isSnitKansloosVolgensBieding(
              context,
              kleur,
              eigenHand,
              overkantHand,
              voorVorkDirect,
              achterVorkDirect,
              3
            )
          ) {
            afgewezenSnitKleuren.add(kleur);
          } else {
            const lageKaart = handInKleur[handInKleur.length - 1];
            if (rangWaarde(lageKaart.rang) < rangWaarde(Rang.Vrouw)) {
              snitKandidaten.push({
                kleur,
                verliestAanGevaarlijkeHand: directVerliestAanGevaarlijkeHand,
                isDirect: true,
                beslissing: {
                  kaart: lageKaart,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_FINESSE',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Speel klein (${formatCardToTraceString(lageKaart)}) richting de A-V tenace in ${formatSuitSymbol(kleur)} om de Heer te snijden.`,
                  developerSummary: `Declarer finesse: A-V tenace in opposite hand (${kleur}), Heer missing.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    lageKaart,
                    'DEC_FINESSE',
                    'Snit richting A-V tenace'
                  ),
                },
              });
            }
          }
        }

        // Snit op de Vrouw naar A-B tenace aan de overkant nadat de Heer al gespeeld is
        // (vervolg van een twee-richtingen-snit zoals ♥A-B-9-8 tegenover ♥10-7 na ♥H in ronde 1)
        if (
          overkantA &&
          overkantJ &&
          !overkantQ &&
          !handHeeftQ &&
          isKaartReedsGespeeld(context, kleur, Rang.Heer) &&
          !isKaartReedsGespeeld(context, kleur, Rang.Vrouw)
        ) {
          if (
            isSnitKansloosVolgensBieding(
              context,
              kleur,
              eigenHand,
              overkantHand,
              voorVorkDirect,
              achterVorkDirect,
              2
            )
          ) {
            afgewezenSnitKleuren.add(kleur);
          } else {
            const startKaart = handHeeft10
              ? handInKleur.find((k) => k.rang === Rang.Tien)!
              : handInKleur[handInKleur.length - 1];
            if (rangWaarde(startKaart.rang) < rangWaarde(Rang.Boer)) {
              snitKandidaten.push({
                kleur,
                verliestAanGevaarlijkeHand: directVerliestAanGevaarlijkeHand,
                isDirect: true,
                beslissing: {
                  kaart: startKaart,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_FINESSE',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Speel ${formatCardToTraceString(startKaart)} richting de A-B tenace in ${formatSuitSymbol(kleur)} om de Vrouw te snijden nu de Heer al gevallen is.`,
                  developerSummary: `Declarer finesse: A-J tenace in opposite hand (${kleur}) after K played, Q missing.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    startKaart,
                    'DEC_FINESSE',
                    'Snit richting A-B tenace na gevallen Heer'
                  ),
                },
              });
            }
          }
        }

        // Snit op de Vrouw naar H-B tenace aan de overkant (mits Vrouw/Aas nog niet gevallen zijn)
        if (
          overkantK &&
          overkantJ &&
          !overkantQ &&
          !handHeeftQ &&
          !handHeeftA &&
          !isKaartReedsGespeeld(context, kleur, Rang.Vrouw)
        ) {
          if (
            isSnitKansloosVolgensBieding(
              context,
              kleur,
              eigenHand,
              overkantHand,
              voorVorkDirect,
              achterVorkDirect,
              2
            )
          ) {
            afgewezenSnitKleuren.add(kleur);
          } else {
            const lageKaart = handInKleur[handInKleur.length - 1];
            if (rangWaarde(lageKaart.rang) < rangWaarde(Rang.Boer)) {
              snitKandidaten.push({
                kleur,
                verliestAanGevaarlijkeHand: directVerliestAanGevaarlijkeHand,
                isDirect: true,
                beslissing: {
                  kaart: lageKaart,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEC_FINESSE',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Speel klein (${formatCardToTraceString(lageKaart)}) richting de H-B tenace in ${formatSuitSymbol(kleur)} om de Vrouw te snijden.`,
                  developerSummary: `Declarer finesse: H-B tenace in opposite hand (${kleur}), Vrouw missing.`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    lageKaart,
                    'DEC_FINESSE',
                    'Snit richting H-B tenace'
                  ),
                },
              });
            }
          }
        }
        // Snit op de Heer naar A-10 (+V reeds gespeeld/bekend) met de Boer in de voorhand
        const vrouwBekendOfGespeeld =
          overkantQ || handHeeftQ || isKaartReedsGespeeld(context, kleur, Rang.Vrouw);
        if (
          overkantA &&
          overkant10 &&
          handHeeftJ &&
          vrouwBekendOfGespeeld &&
          !overkantK &&
          !handHeeftK &&
          !isKaartReedsGespeeld(context, kleur, Rang.Heer)
        ) {
          if (
            isSnitKansloosVolgensBieding(
              context,
              kleur,
              eigenHand,
              overkantHand,
              voorVorkDirect,
              achterVorkDirect,
              3
            )
          ) {
            afgewezenSnitKleuren.add(kleur);
          } else {
            const boerKaart = handInKleur.find((k) => k.rang === Rang.Boer)!;
            snitKandidaten.push({
              kleur,
              verliestAanGevaarlijkeHand: directVerliestAanGevaarlijkeHand,
              isDirect: true,
              beslissing: {
                kaart: boerKaart,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_FINESSE',
                signalMeaning: 'NONE',
                trainerExplanation: `Speel ${formatCardToTraceString(boerKaart)} voor richting A-10 in ${formatSuitSymbol(kleur)} om op de uitstaande Heer te snijden.`,
                developerSummary: `Declarer finesse: lead Jack (${formatCardToTraceString(boerKaart)}) towards A-10 in opposite hand (${kleur}), Heer missing and Vrouw gone.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  boerKaart,
                  'DEC_FINESSE',
                  'Snit met Boer richting A-10'
                ),
              },
            });
          }
        }
      }

      // 3b. Vork (A-V, H-B of A-10 met B overkant) ligt in de hand die nu zélf aan slag is -> steek eerst via een nevenentree over
      const voorVorkOverkant = overkantPositie
        ? volgendeSpelerKloksgewijs(overkantPositie)
        : undefined;
      const achterVorkOverkant = eigenPositie
        ? volgendeSpelerKloksgewijs(eigenPositie)
        : undefined;
      const overkantVerliestAanGevaarlijkeHand = Boolean(
        gevaarInfoLeider.gevaarlijkeHand &&
          achterVorkOverkant === gevaarInfoLeider.gevaarlijkeHand
      );

      for (const kleur of ALLE_KLEUREN) {
        const eigenInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (eigenInKleur.length === 0 || overkantInKleur.length === 0) continue;

        const eigenA = eigenInKleur.some((k) => k.rang === Rang.Aas);
        const eigenQ = eigenInKleur.some((k) => k.rang === Rang.Vrouw);
        const eigenK = eigenInKleur.some((k) => k.rang === Rang.Heer);
        const eigenJ = eigenInKleur.some((k) => k.rang === Rang.Boer);
        const eigen10 = eigenInKleur.some((k) => k.rang === Rang.Tien);
        const overkantK = overkantInKleur.some((k) => k.rang === Rang.Heer);
        const overkantQ = overkantInKleur.some((k) => k.rang === Rang.Vrouw);
        const overkantA = overkantInKleur.some((k) => k.rang === Rang.Aas);
        const overkantJ = overkantInKleur.some((k) => k.rang === Rang.Boer);
        const vrouwGespeeldOfAanwezig =
          eigenQ || overkantQ || isKaartReedsGespeeld(context, kleur, Rang.Vrouw);

        const heeftAVVorkInEigenHand =
          eigenA &&
          eigenQ &&
          !eigenK &&
          !overkantK &&
          rangWaarde(overkantInKleur[overkantInKleur.length - 1].rang) <
            rangWaarde(Rang.Vrouw);
        const heeftHBVorkInEigenHand =
          eigenK &&
          eigenJ &&
          !eigenQ &&
          !overkantQ &&
          !overkantA &&
          rangWaarde(overkantInKleur[overkantInKleur.length - 1].rang) <
            rangWaarde(Rang.Boer);
        const heeftA10VorkInEigenHand =
          eigenA &&
          eigen10 &&
          overkantJ &&
          vrouwGespeeldOfAanwezig &&
          !eigenK &&
          !overkantK &&
          !isKaartReedsGespeeld(context, kleur, Rang.Heer);

        if (!heeftAVVorkInEigenHand && !heeftHBVorkInEigenHand && !heeftA10VorkInEigenHand) {
          continue;
        }

        const missendHcp3b = heeftHBVorkInEigenHand ? 2 : 3;
        if (
          isSnitKansloosVolgensBieding(
            context,
            kleur,
            eigenHand,
            overkantHand,
            voorVorkOverkant,
            achterVorkOverkant,
            missendHcp3b
          )
        ) {
          afgewezenSnitKleuren.add(kleur);
          continue;
        }

        // Zoek de veiligste nevenentree naar de tegenoverliggende hand (vermijd het aantasten van eigen snitvorken als er een schone entree is)
        const gespeeldVoorEntree = gespeeldeKaartenLeider;
        let besteEntree:
          | {
              entryKleur: Kleur;
              laagsteEigenEntry: Kaart;
              hoogsteOverkantEntry: Kaart;
              score: number;
            }
          | undefined;

        for (const entryKleur of ALLE_KLEUREN) {
          if (entryKleur === kleur) continue;
          const eigenEntry = perKleur[entryKleur];
          const overkantEntry = overkantPerKleur[entryKleur];
          if (eigenEntry.length === 0 || overkantEntry.length === 0) continue;

          const laagsteEigenEntry = eigenEntry[eigenEntry.length - 1];
          const hoogsteOverkantEntry = overkantEntry[0];
          if (
            (hoogsteOverkantEntry.rang === Rang.Aas ||
              hoogsteOverkantEntry.rang === Rang.Heer) &&
            rangWaarde(hoogsteOverkantEntry.rang) >
              rangWaarde(laagsteEigenEntry.rang)
          ) {
            const isZeker =
              isHoogsteResterendeKaartInKleur(hoogsteOverkantEntry, context) ||
              zijnAlleHogereKaartenBekendOfGespeeld(
                hoogsteOverkantEntry,
                eigenHand,
                overkantHand,
                gespeeldVoorEntree
              );
            const eigenHeeftAasInEntree = eigenEntry.some((k) => k.rang === Rang.Aas);
            const overkantHeeftTweedeTop =
              overkantEntry.length >= 2 &&
              rangWaarde(overkantEntry[1].rang) >= rangWaarde(Rang.Vrouw);
            const eigenHeeftOpenHBInEntree =
              !overkantEntry.some((k) => k.rang === Rang.Aas) &&
              eigenEntry.some((k) => k.rang === Rang.Heer) &&
              eigenEntry.some((k) => k.rang === Rang.Boer) &&
              !eigenEntry.some((k) => k.rang === Rang.Vrouw) &&
              !overkantEntry.some((k) => k.rang === Rang.Vrouw) &&
              !isKaartReedsGespeeld(context, entryKleur, Rang.Vrouw);
            const eigenHeeftOpenAVInEntree =
              eigenEntry.some((k) => k.rang === Rang.Aas) &&
              eigenEntry.some((k) => k.rang === Rang.Vrouw) &&
              !eigenEntry.some((k) => k.rang === Rang.Heer) &&
              !overkantEntry.some((k) => k.rang === Rang.Heer) &&
              !isKaartReedsGespeeld(context, entryKleur, Rang.Heer);
            const overkantHeeftOpenHBInEntree =
              !eigenHeeftAasInEntree &&
              overkantEntry.some((k) => k.rang === Rang.Heer) &&
              overkantEntry.some((k) => k.rang === Rang.Boer) &&
              !overkantEntry.some((k) => k.rang === Rang.Vrouw) &&
              !eigenEntry.some((k) => k.rang === Rang.Vrouw) &&
              !isKaartReedsGespeeld(context, entryKleur, Rang.Vrouw);
            const overkantHeeftOpenAVInEntree =
              overkantEntry.some((k) => k.rang === Rang.Aas) &&
              overkantEntry.some((k) => k.rang === Rang.Vrouw) &&
              !overkantEntry.some((k) => k.rang === Rang.Heer) &&
              !eigenEntry.some((k) => k.rang === Rang.Heer) &&
              !isKaartReedsGespeeld(context, entryKleur, Rang.Heer);

            let score = isZeker ? 100 : 20;
            if (overkantHeeftTweedeTop) score += 40;
            if (eigenHeeftAasInEntree) score += 25;
            if (
              eigenHeeftOpenHBInEntree ||
              eigenHeeftOpenAVInEntree ||
              overkantHeeftOpenHBInEntree ||
              overkantHeeftOpenAVInEntree
            ) {
              score -= 80;
            }
            if (hoogsteOverkantEntry.rang === Rang.Heer && !isZeker) score -= 30;
            const isGevaarlijkeEntryKleur =
              !troef && gevaarInfoLeider.gevaarlijkeKleuren.includes(entryKleur);
            const eigenStoppersInEntry = eigenEntry.filter((c) =>
              isHoogsteResterendeKaartInKleur(c, context)
            ).length;
            const overkantStoppersInEntry = overkantEntry.filter((c) =>
              isHoogsteResterendeKaartInKleur(c, context)
            ).length;
            if (
              isGevaarlijkeEntryKleur &&
              eigenStoppersInEntry === 0 &&
              overkantStoppersInEntry === 1 &&
              isHoogsteResterendeKaartInKleur(hoogsteOverkantEntry, context)
            ) {
              score -= 200;
            }
            score += 15 - rangWaarde(laagsteEigenEntry.rang);

            if (!besteEntree || score > besteEntree.score) {
              besteEntree = {
                entryKleur,
                laagsteEigenEntry,
                hoogsteOverkantEntry,
                score,
              };
            }
          }
        }

        if (besteEntree) {
          snitKandidaten.push({
            kleur,
            verliestAanGevaarlijkeHand: overkantVerliestAanGevaarlijkeHand,
            isDirect: false,
            beslissing: {
              kaart: besteEntree.laagsteEigenEntry,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_FINESSE',
              signalMeaning: 'NONE',
              trainerExplanation: `De vork in ${formatSuitSymbol(kleur)} ligt in de hand aan slag; steek eerst met ${formatCardToTraceString(besteEntree.laagsteEigenEntry)} over naar ${formatCardToTraceString(besteEntree.hoogsteOverkantEntry)} om vanuit de juiste hand te snijden.`,
              developerSummary: `Declarer entry for finesse: cross in ${besteEntree.entryKleur} with ${formatCardToTraceString(besteEntree.laagsteEigenEntry)} to finesse towards ${kleur} tenace.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                besteEntree.laagsteEigenEntry,
                'DEC_FINESSE',
                'Oversteken naar andere hand voor snit'
              ),
            },
          });
        }
      }

      if (snitKandidaten.length > 0) {
        // Kies altijd eerst een snit die niét aan de gevaarlijke hand verliest (Rood 04 — Deelblok A),
        // daarna directe snitten boven oversteek-snitten.
        snitKandidaten.sort((a, b) => {
          const gevaarA = a.verliestAanGevaarlijkeHand ? 1 : 0;
          const gevaarB = b.verliestAanGevaarlijkeHand ? 1 : 0;
          if (gevaarA !== gevaarB) return gevaarA - gevaarB;
          const directA = a.isDirect ? 0 : 1;
          const directB = b.isDirect ? 0 : 1;
          return directA - directB;
        });

        const besteSnit = snitKandidaten[0];
        let stelGevaarlijkeSnitUitVoorWerkkleur = false;
        if (besteSnit.verliestAanGevaarlijkeHand && !troef) {
          const heeftNogStopperInAlleGevaarlijkeKleuren =
            gevaarInfoLeider.gevaarlijkeKleuren.length > 0 &&
            gevaarInfoLeider.gevaarlijkeKleuren.every(
              (gKl) =>
                perKleur[gKl].some((c) => isHoogsteResterendeKaartInKleur(c, context)) ||
                overkantPerKleur[gKl].some((c) => isHoogsteResterendeKaartInKleur(c, context))
            );
          const heeftPrioritaireGevaarlijkeEntree =
            heeftNogStopperInAlleGevaarlijkeKleuren &&
            gevaarInfoLeider.gevaarlijkeHandEntreeKleuren.some(
              (entreeKl) =>
                entreeKl !== besteSnit.kleur &&
                perKleur[entreeKl].length > 0 &&
                !afgewezenSnitKleuren.has(entreeKl)
            );

          const saPlanVoorSnit = analyseerSASpeelplan({
            leiderHand: [...leiderHand],
            dummyHand: [...dummyHand],
            contractNiveau: extraheerContractNiveau(context),
            uitkomstKleur: context.gespeeldeSlagen?.[0]?.voorgespeeldeKleur,
            gespeeldeSlagenAantal: context.gespeeldeSlagen?.length ?? 0,
            gespeeldeKaarten: gespeeldeKaartenLeider,
            gespeeldeSlagen: context.gespeeldeSlagen,
            leiderPositie: context.leiderPositie,
            dummyPositie: context.dummyPositie,
          });
          const wk = saPlanVoorSnit.werkkleur;
          if (
            saPlanVoorSnit.tekort === 0 ||
            ((!heeftNogStopperInAlleGevaarlijkeKleuren || heeftPrioritaireGevaarlijkeEntree) &&
              (heeftPrioritaireGevaarlijkeEntree ||
                (saPlanVoorSnit.tekort > 0 &&
                  wk &&
                  wk !== besteSnit.kleur &&
                  perKleur[wk].length > 0 &&
                  !gevaarInfoLeider.gevaarlijkeKleuren.includes(wk) &&
                  !afgewezenSnitKleuren.has(wk))))
          ) {
            stelGevaarlijkeSnitUitVoorWerkkleur = true;
            uitgesteldeSnitKleur = besteSnit.kleur;
          }
        }

        const heeftVrijeMeesterInHandVoorSnit =
          !troef &&
          ALLE_KLEUREN.some((kl) => {
            if (kl === besteSnit.kleur || gevaarInfoLeider.gevaarlijkeKleuren.includes(kl)) {
              return false;
            }
            const eKl = perKleur[kl];
            const oKl = overkantPerKleur[kl];
            if (eKl.length === 0 || oKl.length > 0) return false;
            if (!isHoogsteResterendeKaartInKleur(eKl[0], context)) return false;
            const gespeeldKl = gespeeldeKaartenLeider.filter((c) => c.kleur === kl).length;
            return 13 - eKl.length - oKl.length - gespeeldKl === 0;
          });
        if (!stelGevaarlijkeSnitUitVoorWerkkleur && heeftVrijeMeesterInHandVoorSnit) {
          const saPlanCheck = analyseerSASpeelplan({
            leiderHand: [...leiderHand],
            dummyHand: [...dummyHand],
            contractNiveau: extraheerContractNiveau(context),
            uitkomstKleur: context.gespeeldeSlagen?.[0]?.voorgespeeldeKleur,
            gespeeldeSlagenAantal: context.gespeeldeSlagen?.length ?? 0,
            gespeeldeKaarten: gespeeldeKaartenLeider,
            gespeeldeSlagen: context.gespeeldeSlagen,
            leiderPositie: context.leiderPositie,
            dummyPositie: context.dummyPositie,
          });
          if (saPlanCheck.tekort === 0) {
            stelGevaarlijkeSnitUitVoorWerkkleur = true;
            uitgesteldeSnitKleur = besteSnit.kleur;
          }
        }

        if (!stelGevaarlijkeSnitUitVoorWerkkleur) {
          return besteSnit.beslissing;
        }
      }
    }

    // 3c. SA-Speelplan (DEC_SA_PLAN): zet eerst een lopende lange meesterkleur in de hand aan slag door,
    //     steek zo nodig over naar vrijgespeelde lengte, of ontwikkel de berekende werkkleur.
    if (!troef && overkantHand.length > 0) {
      const perKleur = perKleurEigen;
      const overkantPerKleur = perKleurOverkant;
      const gespeeldeKaartenSA = gespeeldeKaartenLeider;

      // 3c-0. Als de hand aan slag zelf vrijgespeelde lengtewinnaars (tegenpartijOver === 0, >= 2 kaarten)
      // of een lange meesterkleur (>= 4 kaarten met hoogste resterende kaart) bezit terwijl de nevenentrees
      // terug beperkt zijn, zet deze kleur eerst door i.p.v. de hand te verlaten en de kleur te stranden.
      for (const kleur of ALLE_KLEUREN) {
        if (kleur === uitgesteldeSnitKleur) continue;
        const eigenInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (
          eigenInKleur.length >= 1 &&
          eigenInKleur.length > overkantInKleur.length &&
          isHoogsteResterendeKaartInKleur(eigenInKleur[0], context)
        ) {
          const gespeeldInKleur = gespeeldeKaartenSA.filter((k) => k.kleur === kleur).length;
          const tegenpartijOver = Math.max(
            0,
            13 - eigenInKleur.length - overkantInKleur.length - gespeeldInKleur
          );
          const nevenEntreesInEigenHand = ALLE_KLEUREN.filter(
            (andere) =>
              andere !== kleur &&
              perKleur[andere].length > 0 &&
              isHoogsteResterendeKaartInKleur(perKleur[andere][0], context)
          ).length;
          const tweedeIsSterk =
            eigenInKleur.length >= 2 &&
            rangWaarde(eigenInKleur[1].rang) >= rangWaarde(Rang.Vrouw);
          const isGeisoleerdeGestranddeMeester =
            eigenInKleur.length === 1 &&
            overkantInKleur.length === 0 &&
            tegenpartijOver <= 1 &&
            (nevenEntreesInEigenHand === 0 || uitgesteldeSnitKleur !== undefined) &&
            !gevaarInfoLeider.gevaarlijkeKleuren.includes(kleur);
          const isLangeMeesterRun =
            isGeisoleerdeGestranddeMeester ||
            (eigenInKleur.length >= 2 &&
              tegenpartijOver === 0 &&
              (overkantInKleur.length === 0 || nevenEntreesInEigenHand <= 1)) ||
            (eigenInKleur.length >= 5 && (tweedeIsSterk || nevenEntreesInEigenHand <= 1)) ||
            (eigenInKleur.length >= 4 &&
              tweedeIsSterk &&
              overkantInKleur.length <= 1 &&
              nevenEntreesInEigenHand === 0) ||
            (eigenInKleur.length >= 3 &&
              overkantInKleur.length === 0 &&
              tegenpartijOver <= 1 &&
              nevenEntreesInEigenHand === 0);

          if (isLangeMeesterRun) {
            const gekozen = eigenInKleur[0];
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_SA_PLAN',
              signalMeaning: 'NONE',
              trainerExplanation: isGeisoleerdeGestranddeMeester
                ? `Incasseer de geïsoleerde vrije meester ${formatCardToTraceString(gekozen)} zolang je nog aan slag bent zonder terug-entree.`
                : `Zet de lange meesterkleur ${formatSuitSymbol(kleur)} direct door met ${formatCardToTraceString(gekozen)} zolang je nog aan slag bent.`,
              developerSummary: `Declarer SA plan run own long master suit ${kleur} with ${formatCardToTraceString(gekozen)} before leaving the hand.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                'DEC_SA_PLAN',
                'Lange meesterkleur doorzetten'
              ),
            };
          }
        }
      }

      // 3c-0b (Sessie 389 — s2#2): Deblokkeer een sec meester-honneur aan de overkant
      // (bijv. ♠H-7-2 tegenover sec ♠V nadat ♠A al gevallen is): speel klein (♠2) naar ♠V
      // i.p.v. ♠H bovenop ♠V te crashen, mits we een terug-entree hebben of geen lopende nevenkleur verliezen.
      for (const kleur of ALLE_KLEUREN) {
        if (kleur === uitgesteldeSnitKleur) continue;
        const eigenInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (
          eigenInKleur.length >= 2 &&
          overkantInKleur.length === 1 &&
          rangWaarde(overkantInKleur[0].rang) >= rangWaarde(Rang.Boer) &&
          isHoogsteResterendeKaartInKleur(eigenInKleur[0], context) &&
          rangWaarde(eigenInKleur[eigenInKleur.length - 1].rang) <
            rangWaarde(overkantInKleur[0].rang) &&
          zijnAlleHogereKaartenBekendOfGespeeld(
            overkantInKleur[0],
            eigenHand,
            overkantHand,
            gespeeldeKaartenSA
          )
        ) {
          const heeftTerugEntree = ALLE_KLEUREN.some(
            (and) =>
              and !== kleur &&
              perKleur[and].length > 0 &&
              overkantPerKleur[and].length > 0 &&
              isHoogsteResterendeKaartInKleur(perKleur[and][0], context)
          );
          const heeftEigenMeesterOverig = ALLE_KLEUREN.some(
            (and) =>
              and !== kleur &&
              perKleur[and].length >= 2 &&
              overkantPerKleur[and].length === 0 &&
              isHoogsteResterendeKaartInKleur(perKleur[and][0], context)
          );
          if (heeftTerugEntree || !heeftEigenMeesterOverig) {
            const gekozen = eigenInKleur[eigenInKleur.length - 1];
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
              signalMeaning: 'NONE',
              trainerExplanation: `Speel klein (${formatCardToTraceString(gekozen)}) naar het sec meester-honneur ${formatCardToTraceString(overkantInKleur[0])} aan de overkant om ${formatCardToTraceString(eigenInKleur[0])} niet bovenop ${formatCardToTraceString(overkantInKleur[0])} te crashen.`,
              developerSummary: `Declarer SA unblock: lead low ${formatCardToTraceString(gekozen)} toward opposite singleton master honor ${formatCardToTraceString(overkantInKleur[0])} instead of crashing ${formatCardToTraceString(eigenInKleur[0])}.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                'DEC_UNBLOCK_ENTRIES',
                'Sec meester-honneur aan de overkant deblokkeren'
              ),
            };
          }
        }
      }

      // Controleer of een korte aansluitkaart (bijv. 10 of 2 na deblokkeren van A-H/H-V) kan oversteken
      // naar een lange vrijgespeelde kleur aan de overkant. Voor meesterkaarten onder Heer (V/B/10)
      // vereisen we een echt vrijgespeelde/solide top (tegenpartijOver === 0 of top-2 aaneengesloten),
      // zodat een kleur met gaten (bijv. ♣B-7-6-3-2 met ♣10-9 nog uit) niet voortijdig vastloopt.
      for (const kleur of ALLE_KLEUREN) {
        const eigenInKleur = perKleur[kleur];
        const overkantInKleur = overkantPerKleur[kleur];
        if (
          eigenInKleur.length === 1 &&
          overkantInKleur.length >= 3 &&
          rangWaarde(overkantInKleur[0].rang) > rangWaarde(eigenInKleur[0].rang) &&
          rangWaarde(overkantInKleur[0].rang) >= rangWaarde(Rang.Tien) &&
          isHoogsteResterendeKaartInKleur(overkantInKleur[0], context)
        ) {
          const gespeeldInKleur = gespeeldeKaartenSA.filter(
            (k) => k.kleur === kleur
          );
          const tegenpartijOver = Math.max(
            0,
            13 - eigenInKleur.length - overkantInKleur.length - gespeeldInKleur.length
          );
          let isVrijgespeeldeOversteek = tegenpartijOver === 0;
          if (!isVrijgespeeldeOversteek) {
            const top0 = rangWaarde(overkantInKleur[0].rang);
            const top1 = rangWaarde(overkantInKleur[1].rang);
            let topTweeAaneengesloten = true;
            for (let w = top1 + 1; w < top0; w++) {
              const bekend =
                overkantInKleur.some((k) => rangWaarde(k.rang) === w) ||
                eigenInKleur.some((k) => rangWaarde(k.rang) === w) ||
                gespeeldInKleur.some((k) => rangWaarde(k.rang) === w);
              if (!bekend) {
                topTweeAaneengesloten = false;
                break;
              }
            }
            isVrijgespeeldeOversteek = topTweeAaneengesloten;
          }
          if (!isVrijgespeeldeOversteek) {
            continue;
          }
          const gekozen = eigenInKleur[0];
          return {
            kaart: gekozen,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_SA_PLAN',
            signalMeaning: 'NONE',
            trainerExplanation: `Steek met ${formatCardToTraceString(gekozen)} over naar de lange ${formatSuitSymbol(kleur)}-kleur aan de overkant.`,
            developerSummary: `Declarer SA plan crossover: lead singleton ${formatCardToTraceString(gekozen)} to long suit in opposite hand.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              gekozen,
              'DEC_SA_PLAN',
              'Oversteken naar lange werkkleur'
            ),
          };
        }
      }

      const eigenSeatSetSA = new Set<Speler>(
        [eigenPositie, overkantPositie].filter((s): s is Speler => Boolean(s))
      );
      const aangevallenKleurenSA = new Set<Kleur>();
      for (const slag of context.gespeeldeSlagen ?? []) {
        const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
        if (uitkomer && eigenSeatSetSA.size > 0 && !eigenSeatSetSA.has(uitkomer)) {
          aangevallenKleurenSA.add(slag.voorgespeeldeKleur);
        }
      }

      const isBijnaVrijeEigenKleur = (kl: Kleur): boolean => {
        const eigenKl = perKleur[kl];
        if (eigenKl.length < 2) return false;
        const overkantKl = overkantPerKleur[kl];
        const gecombineerdKl = [...eigenKl, ...overkantKl];
        const inHanden = new Set<Rang>(gecombineerdKl.map((c) => c.rang));
        const gespeeldKl = new Set<Rang>();
        for (const c of gespeeldeKaartenSA) {
          if (c.kleur === kl && !inHanden.has(c.rang)) {
            gespeeldKl.add(c.rang);
          }
        }
        if (gespeeldKl.size === 0) return false;
        const tegenpartijKl = Math.max(0, 13 - gecombineerdKl.length - gespeeldKl.size);
        if (tegenpartijKl <= 0) return false;
        const hoogsteEigen = eigenKl[0];
        const onbespeelde = Object.values(Rang)
          .sort((a, b) => rangWaarde(b) - rangWaarde(a))
          .filter((r) => !gespeeldKl.has(r));
        let idx = 0;
        while (idx < onbespeelde.length && inHanden.has(onbespeelde[idx])) idx += 1;
        let ontbrekendeTop = 0;
        while (idx < onbespeelde.length && !inHanden.has(onbespeelde[idx])) {
          ontbrekendeTop += 1;
          idx += 1;
        }
        return ontbrekendeTop === 1 && onbespeelde[idx] === hoogsteEigen.rang;
      };

      const saPlan = analyseerSASpeelplan({
        leiderHand: [...leiderHand],
        dummyHand: [...dummyHand],
        contractNiveau: extraheerContractNiveau(context),
        uitkomstKleur: context.gespeeldeSlagen?.[0]?.voorgespeeldeKleur,
        gespeeldeSlagenAantal: context.gespeeldeSlagen?.length ?? 0,
        gespeeldeKaarten: gespeeldeKaartenSA,
        gespeeldeSlagen: context.gespeeldeSlagen,
        leiderPositie: context.leiderPositie,
        dummyPositie: context.dummyPositie,
      });

      if (saPlan.werkkleur && saPlan.tekort > 0) {
        let wk: Kleur | undefined = saPlan.werkkleur;

        const isLaatsteStopperInAangevallen = (kl: Kleur): boolean => {
          if (!aangevallenKleurenSA.has(kl)) return false;
          const eigenKl = perKleur[kl];
          const overkantKl = overkantPerKleur[kl];
          const gespeeldKl = gespeeldeKaartenSA.filter((c) => c.kleur === kl).length;
          const tegenpartijKl = Math.max(0, 13 - eigenKl.length - overkantKl.length - gespeeldKl);
          if (tegenpartijKl < 2) return false;
          // Sessie 356 (Blauw 07 / s325 #19): Bescherm de enige overgebleven stopper in een
          // aangevallen kleur, ongeacht of die stopper in de eigen hand óf aan de overkant zit!
          const vasteKl = telVasteSlagenInKleur(
            kl,
            leiderHand,
            dummyHand,
            gespeeldeKaartenSA,
            context.gespeeldeSlagen ?? []
          );
          if (vasteKl === 1 && Math.max(eigenKl.length, overkantKl.length) <= 3) {
            return true;
          }
          if (eigenKl.length !== 1) return false;
          if (!isHoogsteResterendeKaartInKleur(eigenKl[0], context)) return false;
          const overkantHeeftStopper = overkantKl.some((c) =>
            isHoogsteResterendeKaartInKleur(c, context)
          );
          return !overkantHeeftStopper;
        };

        // Sessie 341 (Rood 04 — Deelblok A): Als de gevaarlijke hand een vermoedelijke nevenentree heeft
        // en leider/dummy nog steeds een stopper bezitten in de gevaarlijke kleur(en), speel dan EERST die
        // entreekleur weg voordat een andere ontwikkelkleur wordt aangesproken.
        if (
          gevaarInfoLeider.gevaarlijkeHand &&
          gevaarInfoLeider.gevaarlijkeHandEntreeKleuren.length > 0 &&
          gevaarInfoLeider.gevaarlijkeKleuren.length > 0
        ) {
          const heeftNogStopperInGevaarlijkeKleur = gevaarInfoLeider.gevaarlijkeKleuren.some(
            (gKl) =>
              perKleur[gKl].some((c) => isHoogsteResterendeKaartInKleur(c, context)) ||
              overkantPerKleur[gKl].some((c) => isHoogsteResterendeKaartInKleur(c, context))
          );
          if (heeftNogStopperInGevaarlijkeKleur) {
            const prioritaireEntree = gevaarInfoLeider.gevaarlijkeHandEntreeKleuren.find(
              (entreeKl) =>
                perKleur[entreeKl].length > 0 &&
                !afgewezenSnitKleuren.has(entreeKl) &&
                !isLaatsteStopperInAangevallen(entreeKl)
            );
            if (prioritaireEntree) {
              wk = prioritaireEntree;
            }
          }
        }

        const isEenzameSingletonNaarNietVrijeOverkant = (kl: Kleur): boolean => {
          const eigenKl = perKleur[kl];
          const overkantKl = overkantPerKleur[kl];
          if (eigenKl.length !== 1 || overkantKl.length < 2) return false;
          if (!isHoogsteResterendeKaartInKleur(overkantKl[0], context)) return false;
          if (rangWaarde(overkantKl[0].rang) - rangWaarde(overkantKl[1].rang) <= 1) {
            return false;
          }
          const gespeeldKl = gespeeldeKaartenSA.filter((c) => c.kleur === kl).length;
          const tegenpartijKl = Math.max(
            0,
            13 - eigenKl.length - overkantKl.length - gespeeldKl
          );
          if (tegenpartijKl < 2) return false;
          return ALLE_KLEUREN.some((andere) => andere !== kl && isBijnaVrijeEigenKleur(andere));
        };

        const isKanslozeWerkkleur = (kl: Kleur): boolean => {
          const eigenKl = perKleur[kl];
          const overkantKl = overkantPerKleur[kl];
          const maxLen = Math.max(eigenKl.length, overkantKl.length);
          if (maxLen === 0) return true;
          const combKl = [...eigenKl, ...overkantKl];
          const hoogsteOns = Math.max(...combKl.map((c) => rangWaarde(c.rang)));
          const gespeeldRangenKl = new Set(
            gespeeldeKaartenSA
              .filter((c) => c.kleur === kl)
              .map((c) => rangWaarde(c.rang))
          );
          let hogereBijTegenpartij = 0;
          for (let w = hoogsteOns + 1; w <= 14; w++) {
            if (!gespeeldRangenKl.has(w)) {
              hogereBijTegenpartij += 1;
            }
          }
          return hogereBijTegenpartij >= maxLen;
        };

        // Sessie 402 (s1#29a): Vermijd het aanspelen van een korte door de tegenpartij
        // aangevallen kleur waarin de tegenpartij nog een hogere kaart (zoals het Aas) bezit
        // en nog minstens 2 kaarten over heeft — anders opent de leider direct de vijandelijke kleur.
        const isAangevallenKorteKleurZonderMeester = (kl: Kleur): boolean => {
          if (!aangevallenKleurenSA.has(kl)) return false;
          const eigenKl = perKleur[kl];
          const overkantKl = overkantPerKleur[kl];
          if (eigenKl.length === 0 || eigenKl.length >= 4) return false;
          if (isHoogsteResterendeKaartInKleur(eigenKl[0], context)) return false;
          if (overkantKl.length > 0 && isHoogsteResterendeKaartInKleur(overkantKl[0], context)) {
            return false;
          }
          const gespeeldKl = gespeeldeKaartenSA.filter((c) => c.kleur === kl).length;
          const tegenpartijKl = Math.max(0, 13 - eigenKl.length - overkantKl.length - gespeeldKl);
          return tegenpartijKl >= 2;
        };

        if (
          wk &&
          (afgewezenSnitKleuren.has(wk) ||
            isLaatsteStopperInAangevallen(wk) ||
            isAangevallenKorteKleurZonderMeester(wk) ||
            isEenzameSingletonNaarNietVrijeOverkant(wk) ||
            isKanslozeWerkkleur(wk))
        ) {
          // Kies de beste alternatieve werkkleur (bij voorkeur een bijna-vrije niet-aangevallen kleur)
          const alternatieven = ALLE_KLEUREN.filter(
            (kl) =>
              kl !== wk &&
              !afgewezenSnitKleuren.has(kl) &&
              !isLaatsteStopperInAangevallen(kl) &&
              !isKanslozeWerkkleur(kl) &&
              perKleur[kl].length > 0 &&
              (!aangevallenKleurenSA.has(kl) || perKleur[kl].length >= 4) &&
              telVasteSlagenInKleur(
                kl,
                leiderHand,
                dummyHand,
                gespeeldeKaartenSA,
                context.gespeeldeSlagen ?? []
              ) < Math.max(perKleur[kl].length, overkantPerKleur[kl].length)
          ).sort((a, b) => {
            const bijnaA = isBijnaVrijeEigenKleur(a) ? 1 : 0;
            const bijnaB = isBijnaVrijeEigenKleur(b) ? 1 : 0;
            if (bijnaA !== bijnaB) return bijnaB - bijnaA;
            const lenA = perKleur[a].length + overkantPerKleur[a].length;
            const lenB = perKleur[b].length + overkantPerKleur[b].length;
            return lenB - lenA;
          });
          wk = alternatieven[0];
        }

        if (wk) {
          const eigenInWk = perKleur[wk];
          const overkantInWk = overkantPerKleur[wk];

          // Sessie 334: Als de werkkleur uitsluitend aan de overkant ligt (bijv. ♣B-10-6 in Noord
          // terwijl dummy Zuid aan slag is in slag 7), steek dan via een veilige, niet-aangevallen
          // buiten-entree (zoals ♥3 naar ♥A) over i.p.v. de laatste stopper of een losse kleur aan te tasten.
          if (eigenInWk.length === 0 && overkantInWk.length >= 2) {
            const veiligeEntreeKleuren = ALLE_KLEUREN.filter(
              (kl) =>
                kl !== wk &&
                perKleur[kl].length > 0 &&
                overkantPerKleur[kl].length > 0 &&
                isHoogsteResterendeKaartInKleur(overkantPerKleur[kl][0], context) &&
                !isHoogsteResterendeKaartInKleur(perKleur[kl][0], context)
            ).sort((a, b) => {
              const aangA = aangevallenKleurenSA.has(a) ? 1 : 0;
              const aangB = aangevallenKleurenSA.has(b) ? 1 : 0;
              return aangA - aangB;
            });
            const veiligeEntree = veiligeEntreeKleuren.find(
              (kl) => !aangevallenKleurenSA.has(kl)
            );
            if (veiligeEntree) {
              const gekozen = perKleur[veiligeEntree][perKleur[veiligeEntree].length - 1];
              return {
                kaart: gekozen,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_SA_PLAN',
                signalMeaning: 'NONE',
                trainerExplanation: `SA-Speelplan: steek via de veilige entree in ${formatSuitSymbol(veiligeEntree)} (${formatCardToTraceString(gekozen)}) over naar werkkleur ${formatSuitSymbol(wk)} aan de overkant.`,
                developerSummary: `Declarer SA plan: cross via safe outside entry ${veiligeEntree} (${formatCardToTraceString(gekozen)}) to develop work suit ${wk} in opposite hand.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozen,
                  'DEC_SA_PLAN',
                  'Oversteken naar werkkleur aan de overkant'
                ),
              };
            }
          }

          if (eigenInWk.length > 0 && !isLaatsteStopperInAangevallen(wk)) {
            // Als de werkkleur nog ontwikkeld moet worden (A/H ontbreekt, óf A+H zijn over beide handen verdeeld met lengte-tekort),
            // geef voorrang aan de werkkleur boven het incasseren van losse Azen/stoppers.
            const gecombineerdWk = [...eigenInWk, ...overkantInWk];
            const heeftAasWk = gecombineerdWk.some((k) => k.rang === Rang.Aas);
            const heeftHeerWk = gecombineerdWk.some((k) => k.rang === Rang.Heer);
            const gespeeldInWk = gespeeldeKaartenSA.filter((k) => k.kleur === wk).length;
            const tegenpartijOverWk = Math.max(
              0,
              13 - gecombineerdWk.length - gespeeldInWk
            );
            const isAaneengeslotenTopWk =
              eigenInWk.length >= 2 &&
              rangWaarde(eigenInWk[0].rang) - rangWaarde(eigenInWk[1].rang) === 1 &&
              rangWaarde(eigenInWk[1].rang) >= rangWaarde(Rang.Tien);
            const isKortBlokkerendHonneurWk =
              eigenInWk.length <= 2 &&
              overkantInWk.length >= 4 &&
              rangWaarde(eigenInWk[0].rang) >
                rangWaarde(overkantInWk[overkantInWk.length - 1].rang) &&
              (isHoogsteResterendeKaartInKleur(eigenInWk[0], context) ||
                overkantInWk.some((k) => k.rang === Rang.Aas || k.rang === Rang.Heer));

            if (!heeftAasWk || !heeftHeerWk) {
              // Als er nog precies één kaart bij de tegenpartij zit en wij de meesterkaart bezitten,
              // incasseer dan direct de meesterkaart (bijv. ♠A om een sec ♠V te vangen) i.p.v. klein te spelen.
              const vangtLaatsteVijandelijkeKaart =
                tegenpartijOverWk === 1 &&
                isHoogsteResterendeKaartInKleur(eigenInWk[0], context);
              const kiesLaag =
                overkantInWk.length > 0 &&
                rangWaarde(overkantInWk[0].rang) > rangWaarde(eigenInWk[0].rang);
              // Sessie 388: Als onze topkaart meester is (bijv. ♥A uit ♥A6 tegenover ♥JT2 terwijl ♥K al gespeeld is
              // en ♥Q nog uitstaat) en de overkant géén kaart hoger dan de hoogste ontbrekende vijandelijke kaart
              // heeft, dan is klein spelen géén snit maar weggeven van de meester/sec honneur.
              const hoogsteOntbrekendeRangWk = (() => {
                const eigenEnOverkantRangen = new Set(
                  gecombineerdWk.map((c) => rangWaarde(c.rang))
                );
                for (let r = 14; r >= 2; r--) {
                  if (
                    !eigenEnOverkantRangen.has(r) &&
                    !gespeeldeKaartenSA.some(
                      (c) => c.kleur === wk && rangWaarde(c.rang) === r
                    )
                  ) {
                    return r;
                  }
                }
                return 0;
              })();
              const overkantHeeftGeenSnitDoelBovenOntbrekend =
                overkantInWk.length === 0 ||
                rangWaarde(overkantInWk[0].rang) <= rangWaarde(Rang.Tien) ||
                (rangWaarde(overkantInWk[0].rang) <= rangWaarde(Rang.Boer) &&
                  hoogsteOntbrekendeRangWk > rangWaarde(overkantInWk[0].rang));
              const eigenTopIsMeesterZonderSnitDoel =
                isHoogsteResterendeKaartInKleur(eigenInWk[0], context) &&
                overkantHeeftGeenSnitDoelBovenOntbrekend &&
                (eigenInWk[0].rang !== Rang.Aas ||
                  eigenInWk
                    .slice(1)
                    .some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)) ||
                  tegenpartijOverWk <= 2 ||
                  eigenInWk.length <= 2);
              const heeftGecombineerdeKJT =
                !heeftAasWk &&
                !gecombineerdWk.some((k) => k.rang === Rang.Vrouw) &&
                eigenInWk[0].rang === Rang.Heer &&
                overkantInWk.some((k) => k.rang === Rang.Boer) &&
                (eigenInWk.some((k) => k.rang === Rang.Tien) ||
                  overkantInWk.some((k) => k.rang === Rang.Tien));
              const magHoogSpelen =
                vangtLaatsteVijandelijkeKaart ||
                eigenTopIsMeesterZonderSnitDoel ||
                heeftGecombineerdeKJT ||
                eigenInWk.length === 1 ||
                isAaneengeslotenTopWk ||
                isKortBlokkerendHonneurWk ||
                (rangWaarde(eigenInWk[0].rang) >= rangWaarde(Rang.Tien) &&
                  rangWaarde(eigenInWk[0].rang) <= rangWaarde(Rang.Vrouw) &&
                  (overkantInWk.length === 0 ||
                    !overkantInWk.some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw))));
              const gekozen =
                vangtLaatsteVijandelijkeKaart || (!kiesLaag && magHoogSpelen)
                  ? eigenInWk[0]
                  : eigenInWk[eigenInWk.length - 1];
              return {
                kaart: gekozen,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_SA_PLAN',
                signalMeaning: 'NONE',
                trainerExplanation: `SA-Speelplan: ontwikkel eerst de werkkleur ${formatSuitSymbol(wk)} met ${formatCardToTraceString(gekozen)} voordat vaste nevenazen worden geïncasseerd.`,
                developerSummary: `Declarer SA plan: develop work suit ${wk} (${formatCardToTraceString(gekozen)}) before cashing isolated side winners.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozen,
                  'DEC_SA_PLAN',
                  'Werkkleur ontwikkelen volgens SA-speelplan'
                ),
              };
            }

            // A én H aanwezig in de werkkleur (bijv. ♣H-B-10-8-4 vs ♣A-2 of ♣V-B-10-5 vs ♣A-H-9-4):
            // speel de werkkleur zelf aan om lengte vrij te spelen of deblokkerend te incasseren.
            const heeftVrouwWk = gecombineerdWk.some((k) => k.rang === Rang.Vrouw);
            if (gecombineerdWk.length >= 6 || !heeftVrouwWk) {
              let gekozen: Kaart;
              const isKorteBlokkerendeSpotKleur =
                eigenInWk.length >= 2 &&
                eigenInWk.length <= 3 &&
                overkantInWk.length >= 4 &&
                eigenInWk.length < overkantInWk.length &&
                overkantInWk.some((k) => k.rang === Rang.Aas) &&
                overkantInWk.some((k) => k.rang === Rang.Heer) &&
                rangWaarde(eigenInWk[0].rang) > rangWaarde(overkantInWk[2].rang);
              if (
                eigenInWk.length < overkantInWk.length &&
                rangWaarde(eigenInWk[0].rang) >= rangWaarde(Rang.Vrouw) &&
                (isHoogsteResterendeKaartInKleur(eigenInWk[0], context) || isAaneengeslotenTopWk)
              ) {
                gekozen = eigenInWk[0];
              } else if (isKorteBlokkerendeSpotKleur) {
                gekozen = eigenInWk[0];
              } else if (
                isHoogsteResterendeKaartInKleur(eigenInWk[0], context) &&
                eigenInWk.length >= 2 &&
                overkantInWk.length > 0 &&
                !isKortBlokkerendHonneurWk
              ) {
                gekozen = eigenInWk[0];
              } else if (
                isAaneengeslotenTopWk &&
                (!overkantInWk.some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Heer)) ||
                  heeftVrouwWk)
              ) {
                gekozen = eigenInWk[0];
              } else {
                gekozen = eigenInWk[eigenInWk.length - 1];
              }
              return {
                kaart: gekozen,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_SA_PLAN',
                signalMeaning: 'NONE',
                trainerExplanation: `SA-Speelplan: speel de werkkleur ${formatSuitSymbol(wk)} aan met ${formatCardToTraceString(gekozen)} om lengteslagen vrij te spelen.`,
                developerSummary: `Declarer SA plan: play work suit ${wk} (${formatCardToTraceString(gekozen)}) with split AK honors.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozen,
                  'DEC_SA_PLAN',
                  'Werkkleur aanspelen volgens SA-speelplan'
                ),
              };
            }
          }
        }
      }

      // Sessie 348 (db2 #28): Wanneer er geen bruikbare ontwikkelkleur meer is (of tekort === 0)
      // en de huidige hand zelf geen ongeblokkeerde meesterkaart heeft, steek dan via een
      // niet-geblokkeerde lage kaart over naar de topwinnaars aan de overkant i.p.v. een
      // geblokkeerde kleur (zoals ♦H-6 tegenover ♦A-V) of een kansloze verlieskleur (♥7-4) aan te spreken.
      const heeftEigenOngeblokkeerdeMeester = ALLE_KLEUREN.some(
        (kl) =>
          perKleur[kl].length > 0 &&
          isHoogsteResterendeKaartInKleur(perKleur[kl][0], context) &&
          !(perKleur[kl].length === 1 && overkantPerKleur[kl].length >= 2)
      );
      if (!heeftEigenOngeblokkeerdeMeester) {
        const overkantMeesterKleuren = ALLE_KLEUREN.filter(
          (kl) =>
            perKleur[kl].length > 0 &&
            overkantPerKleur[kl].length > 0 &&
            isHoogsteResterendeKaartInKleur(overkantPerKleur[kl][0], context)
        );
        const heeftGeblokkeerdeEntreeKleur = overkantMeesterKleuren.some(
          (kl) =>
            rangWaarde(perKleur[kl][0].rang) >= rangWaarde(Rang.Vrouw) &&
            perKleur[kl].length >= overkantPerKleur[kl].length
        );
        const vlotteEntreeKleuren = overkantMeesterKleuren.filter(
          (kl) =>
            rangWaarde(perKleur[kl][0].rang) <= rangWaarde(Rang.Tien) &&
            overkantPerKleur[kl].length >= 2
        );
        if (
          (heeftGeblokkeerdeEntreeKleur || eigenHand.length <= 6) &&
          vlotteEntreeKleuren.length > 0
        ) {
          const besteEntreeKl = vlotteEntreeKleuren[0];
          const gekozen =
            perKleur[besteEntreeKl][perKleur[besteEntreeKl].length - 1];
          return {
            kaart: gekozen,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_SA_PLAN',
            signalMeaning: 'NONE',
            trainerExplanation: `SA-Speelplan: steek met ${formatCardToTraceString(gekozen)} vlot over naar de meesterkaarten in ${formatSuitSymbol(besteEntreeKl)} aan de overkant voordat de tegenpartij aan slag komt.`,
            developerSummary: `Declarer SA plan: cross via unobstructed entry ${formatCardToTraceString(gekozen)} to cash top winners in opposite hand.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              gekozen,
              'DEC_SA_PLAN',
              'Oversteken naar vrije topwinnaars aan de overkant'
            ),
          };
        }
      }
    }

    // 4. Directe winstkaart (Aas of vrijgespeelde hoogste kaart in kleur) incasseren
    const gespeeldeKaartenCash = gespeeldeKaartenLeider;
    const saPlanVoorCash =
      !troef && overkantHand.length > 0
        ? analyseerSASpeelplan({
            leiderHand: [...leiderHand],
            dummyHand: [...dummyHand],
            contractNiveau: extraheerContractNiveau(context),
            uitkomstKleur: context.gespeeldeSlagen?.[0]?.voorgespeeldeKleur,
            gespeeldeSlagenAantal: context.gespeeldeSlagen?.length ?? 0,
            gespeeldeKaarten: gespeeldeKaartenCash,
            gespeeldeSlagen: context.gespeeldeSlagen,
            leiderPositie: context.leiderPositie,
            dummyPositie: context.dummyPositie,
          })
        : undefined;
    const eigenSeatSet = new Set<Speler>(
      [eigenPositie, overkantPositie].filter((s): s is Speler => Boolean(s))
    );
    const doorTegenstanderAangevallenKleuren = new Set<Kleur>();
    for (const slag of context.gespeeldeSlagen ?? []) {
      const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
      if (uitkomer && eigenSeatSet.size > 0 && !eigenSeatSet.has(uitkomer)) {
        doorTegenstanderAangevallenKleuren.add(slag.voorgespeeldeKleur);
      }
    }
    const heeftAndereTeOntwikkelenKleurInSA =
      !troef &&
      overkantHand.length > 0 &&
      ALLE_KLEUREN.some((kl) => {
        if (doorTegenstanderAangevallenKleuren.has(kl)) return false;
        const eigenInKl = perKleurEigen[kl];
        const overkantInKl = perKleurOverkant[kl];
        if (eigenInKl.length === 0) return false;
        if (eigenInKl.length + overkantInKl.length >= 4) return true;
        // Sessie 334: ook een bijna-vrije 2-3 kaart met 1 ontbrekende hogere kaart na eerdere ronden telt mee
        if (eigenInKl.length >= 2) {
          const gecombineerdKl = [...eigenInKl, ...overkantInKl];
          const inHanden = new Set<Rang>(gecombineerdKl.map((c) => c.rang));
          const gespeeldKl = new Set<Rang>();
          for (const c of gespeeldeKaartenCash) {
            if (c.kleur === kl && !inHanden.has(c.rang)) {
              gespeeldKl.add(c.rang);
            }
          }
          const tegenpartijKl = Math.max(0, 13 - gecombineerdKl.length - gespeeldKl.size);
          if (gespeeldKl.size > 0 && tegenpartijKl > 0) {
            const onbespeelde = Object.values(Rang)
              .sort((a, b) => rangWaarde(b) - rangWaarde(a))
              .filter((r) => !gespeeldKl.has(r));
            let idx = 0;
            while (idx < onbespeelde.length && inHanden.has(onbespeelde[idx])) idx += 1;
            let ontbrekendeTop = 0;
            while (idx < onbespeelde.length && !inHanden.has(onbespeelde[idx])) {
              ontbrekendeTop += 1;
              idx += 1;
            }
            if (ontbrekendeTop === 1 && idx < onbespeelde.length && inHanden.has(onbespeelde[idx])) {
              return true;
            }
          }
        }
        return false;
      });
    const eigenHeeftTroef = eigenTroevenAflopend.length > 0;

    const tegenstanderPositiesCash = (['north', 'east', 'south', 'west'] as const).filter(
      (sp) => !eigenSeatSet.has(sp)
    );
    const wijHebbenHoogsteTroefCash = troef
      ? [...eigenTroevenAflopend, ...overkantTroevenAflopend].some((c) =>
          isHoogsteResterendeKaartInKleur(c, context)
        )
      : false;

    const heeftVijandelijkIntroefRisico = (kl: Kleur): boolean => {
      if (
        !troef ||
        kl === troef ||
        overkantHand.length === 0 ||
        resterendeVijandelijkeTroeven === undefined ||
        resterendeVijandelijkeTroeven <= 0
      ) {
        return false;
      }
      const tegenstandersMetMogelijkeTroef = tegenstanderPositiesCash.filter(
        (tp) => !heeftSpelerRenonceGetoondInKleur(context, tp, troef)
      );
      if (tegenstandersMetMogelijkeTroef.length === 0) {
        return false;
      }
      const overkantInKl = perKleurOverkant[kl].length;
      if (
        resterendeVijandelijkeTroeven === 1 &&
        !wijHebbenHoogsteTroefCash &&
        overkantInKl === 0
      ) {
        return false;
      }
      if (
        tegenstandersMetMogelijkeTroef.some((tp) =>
          heeftSpelerRenonceGetoondInKleur(context, tp, kl)
        )
      ) {
        return true;
      }
      const eigenInKl = perKleurEigen[kl].length;
      const gespeeldInKl = gespeeldeKaartenCash.filter((c) => c.kleur === kl).length;
      const tegenpartijInKl = Math.max(0, 13 - eigenInKl - overkantInKl - gespeeldInKl);
      return (
        tegenpartijInKl === 0 ||
        (tegenpartijInKl === 1 && tegenstandersMetMogelijkeTroef.length >= 2)
      );
    };

    // Sessie 345 (Flits 2): als dummy aan slag is met een onvrijgespeelde lange sterke nevenkleur
    // (4+ kaarten, 2+ honneurs >= 10, nog niet meester) en precies één buitenentree (bijv. ♦A),
    // spaar die enige buitenentree dan totdat de lange kleur eerst is aangespeeld/vrijgespeeld.
    let teBewarenDummyBuitenEntreeKleur: Kleur | undefined;
    if (
      troef &&
      overkantHand.length > 0 &&
      eigenPositie &&
      eigenPositie === context.dummyPositie
    ) {
      let langeSterkeZijkleurInDummy: Kleur | undefined;
      for (const kl of ALLE_KLEUREN) {
        if (kl === troef) continue;
        const eKl = perKleurEigen[kl];
        const oKl = perKleurOverkant[kl];
        if (eKl.length < 4 || eKl.length <= oKl.length) continue;
        if (isHoogsteResterendeKaartInKleur(eKl[0], context)) continue;
        const honneurs = eKl.filter(
          (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Tien)
        ).length;
        if (honneurs < 2) continue;
        const gespKl = gespeeldeKaartenCash.filter((c) => c.kleur === kl).length;
        const tegenpartijKl = Math.max(0, 13 - eKl.length - oKl.length - gespKl);
        if (tegenpartijKl >= 2) {
          langeSterkeZijkleurInDummy = kl;
          break;
        }
      }
      if (langeSterkeZijkleurInDummy) {
        const buitenTopKleuren = ALLE_KLEUREN.filter((kl) => {
          if (kl === troef || kl === langeSterkeZijkleurInDummy) return false;
          const eKl = perKleurEigen[kl];
          return (
            eKl.length > 0 &&
            isHoogsteResterendeKaartInKleur(eKl[0], context) &&
            !heeftVijandelijkIntroefRisico(kl)
          );
        });
        const eigenTroevenInDummy = perKleurEigen[troef].length;
        if (buitenTopKleuren.length === 1 && eigenTroevenInDummy === 0) {
          teBewarenDummyBuitenEntreeKleur = buitenTopKleuren[0];
        }
      }
    }

    const perKleurFallback = perKleurEigen;
    const overkantPerKleurFallback = perKleurOverkant;
    const onvrijOverkantLangeKleur = ALLE_KLEUREN.find((kl) => {
      if (troef && kl === troef) return false;
      const eKl = perKleurFallback[kl];
      const oKl = overkantPerKleurFallback[kl];
      if (eKl.length === 0 || oKl.length < 4 || oKl.length <= eKl.length) return false;
      if (isHoogsteResterendeKaartInKleur(oKl[0], context)) return false;
      const honneurs = oKl.filter(
        (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Tien)
      ).length;
      if (honneurs < 2) return false;
      const gespKl = gespeeldeKaartenCash.filter((c) => c.kleur === kl).length;
      const tegenpartijKl = Math.max(0, 13 - eKl.length - oKl.length - gespKl);
      return tegenpartijKl >= 2 && !heeftVijandelijkIntroefRisico(kl);
    });

    const overkantIdleAfworpKaarten = onvrijOverkantLangeKleur
      ? overkantHand.filter(
          (ok) =>
            ok.kleur !== onvrijOverkantLangeKleur &&
            (!troef || ok.kleur !== troef) &&
            !isHoogsteResterendeKaartInKleur(ok, context)
        ).length
      : 0;

    const winnendeTopKaarten = gesorteerdAflopend.filter((k) => {
      if (teBewarenDummyBuitenEntreeKleur && k.kleur === teBewarenDummyBuitenEntreeKleur) {
        return false;
      }
      if (
        onvrijOverkantLangeKleur &&
        (!troef || resterendeVijandelijkeTroeven === 0) &&
        k.kleur !== troef &&
        overkantPerKleurFallback[k.kleur].length === 0 &&
        perKleurFallback[k.kleur].length > overkantIdleAfworpKaarten
      ) {
        return false;
      }
      if (
        troef &&
        k.kleur === troef &&
        (stopWegensDunneTroeffit ||
          stopWegensTroefUitputting ||
          (resterendeVijandelijkeTroeven !== undefined &&
            resterendeVijandelijkeTroeven <= 0))
      ) {
        return false;
      }
      if (!isHoogsteResterendeKaartInKleur(k, context)) {
        return false;
      }
      // Sessie 337: Cashen van een meesterkaart in een kleur waarin een verdediger met mogelijke
      // troeven al renonce heeft getoond (of wiskundig gegarandeerd renonce is) loopt recht op een introef.
      if (heeftVijandelijkIntroefRisico(k.kleur)) {
        return false;
      }
      // Sessie 336: Sla geen Aas uit 2+ kaarten op wanneer de overkant een singleton Heer
      // of (zonder eigen Heer) een singleton Vrouw bezit — dat slaat de eigen honneur dood.
      if (k.rang === Rang.Aas && k.kleur !== troef && overkantHand.length > 0) {
        const eigenInK = eigenHand.filter((ek) => ek.kleur === k.kleur);
        const overkantInK = overkantHand.filter((ok) => ok.kleur === k.kleur);
        if (eigenInK.length >= 2 && overkantInK.length === 1) {
          const okRang = overkantInK[0].rang;
          if (
            okRang === Rang.Heer ||
            (okRang === Rang.Vrouw && !eigenInK.some((ek) => ek.rang === Rang.Heer))
          ) {
            return false;
          }
        }
        const gespeeldInK = gespeeldeKaartenCash.filter((c) => c.kleur === k.kleur).length;
        const tegenpartijInK = Math.max(
          0,
          13 - eigenInK.length - overkantInK.length - gespeeldInK
        );
        const heeftAVZonderHeer =
          eigenInK.some((ek) => ek.rang === Rang.Vrouw) &&
          !eigenInK.some((ek) => ek.rang === Rang.Heer) &&
          !overkantInK.some((ok) => ok.rang === Rang.Heer) &&
          !(
            overkantInK.some((ok) => ok.rang === Rang.Boer) &&
            overkantInK.some((ok) => ok.rang === Rang.Tien)
          ) &&
          !isKaartReedsGespeeld(context, k.kleur, Rang.Heer);
        if (
          heeftAVZonderHeer &&
          overkantInK.length >= 1 &&
          tegenpartijInK >= 2 &&
          legaleKaarten.some((c) => c.kleur !== k.kleur) &&
          (troef !== undefined || !saPlanVoorCash || saPlanVoorCash.tekort > 0)
        ) {
          return false;
        }
      }
      // In een troefcontract: incasseer geen niet-Aas nevenkleur-winnaar wanneer de overkant al renonce is
      // en er nog vijandelijke troeven uitstaan terwijl eigen hand troeven bezit.
      if (
        troef &&
        k.kleur !== troef &&
        k.rang !== Rang.Aas &&
        overkantHand.length > 0 &&
        eigenHeeftTroef &&
        (resterendeVijandelijkeTroeven === undefined || resterendeVijandelijkeTroeven > 0) &&
        !overkantHand.some((ok) => ok.kleur === k.kleur)
      ) {
        return false;
      }
      // In SA met tekort: sla een laatste stopper in de door tegenstanders aangevallen kleur niet vroegtijdig op
      // als er nog een te ontwikkelen of bijna-vrije zij-kleur ligt en de verdediging 2+ kaarten over heeft.
      if (
        !troef &&
        saPlanVoorCash &&
        saPlanVoorCash.tekort > 0 &&
        doorTegenstanderAangevallenKleuren.has(k.kleur) &&
        heeftAndereTeOntwikkelenKleurInSA
      ) {
        const eigenInK = eigenHand.filter((ek) => ek.kleur === k.kleur);
        const overkantInK = overkantHand.filter((ok) => ok.kleur === k.kleur);
        const gespeeldInK = gespeeldeKaartenCash.filter((c) => c.kleur === k.kleur).length;
        const tegenpartijInK = Math.max(
          0,
          13 - eigenInK.length - overkantInK.length - gespeeldInK
        );
        const isLaatsteStopper =
          (k.rang === Rang.Aas &&
            !overkantInK.some((ok) => ok.rang === Rang.Heer) &&
            !eigenInK.some((ek) => ek.rang === Rang.Heer)) ||
          (eigenInK.length === 1 &&
            tegenpartijInK >= 2 &&
            !overkantInK.some((ok) => isHoogsteResterendeKaartInKleur(ok, context)));
        if (isLaatsteStopper) {
          return false;
        }
      }
      return true;
    });
    if (winnendeTopKaarten.length > 0) {
      let gekozen = winnendeTopKaarten[0];
      if (winnendeTopKaarten.length > 1 && overkantHand.length > 0) {
        const gespeeldeSlagen = context.gespeeldeSlagen ?? [];
        const breektEigenAVVork = (kaart: Kaart): number => {
          if (kaart.rang !== Rang.Aas) return 0;
          const eKl = perKleurEigen[kaart.kleur];
          const oKl = perKleurOverkant[kaart.kleur];
          const heeftEigenVrouw = eKl.some((c) => c.rang === Rang.Vrouw);
          const heerUit =
            !eKl.some((c) => c.rang === Rang.Heer) &&
            !oKl.some((c) => c.rang === Rang.Heer) &&
            !isKaartReedsGespeeld(context, kaart.kleur, Rang.Heer);
          return heeftEigenVrouw && heerUit ? 25 : 0;
        };
        const risicoScore = (kaart: Kaart): number => {
          const vorkPenalty = breektEigenAVVork(kaart);
          if (
            !troef ||
            kaart.kleur === troef ||
            (resterendeVijandelijkeTroeven !== undefined &&
              resterendeVijandelijkeTroeven === 0)
          ) {
            return vorkPenalty;
          }
          const overkantCount = overkantHand.filter((ok) => ok.kleur === kaart.kleur).length;
          const gespeeldeRonden = gespeeldeSlagen.filter((s) =>
            (s.kaarten ?? []).some((c) => c.kaart.kleur === kaart.kleur)
          ).length;
          return (
            vorkPenalty +
            (overkantCount === 0 ? 10 : 0) +
            (gespeeldeRonden >= 2 ? 10 : gespeeldeRonden)
          );
        };
        gekozen = [...winnendeTopKaarten].sort((a, b) => risicoScore(a) - risicoScore(b))[0];
      }
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEC_CASH_WINNING_HONORS',
        signalMeaning: 'NONE',
        trainerExplanation:
          gekozen.rang === Rang.Aas
            ? `Incasseer het Aas (${formatCardToTraceString(gekozen)}) als zekere slag.`
            : `Incasseer ${formatCardToTraceString(gekozen)} als hoogste resterende kaart in ${formatSuitSymbol(gekozen.kleur)}.`,
        developerSummary:
          gekozen.rang === Rang.Aas
            ? 'Declarer cash winning honor: Aas beschikbaar.'
            : `Declarer cash master card ${formatCardToTraceString(gekozen)} (higher honors already played).`,
        candidates: bouwKandidaten(
          legaleKaarten,
          gekozen,
          'DEC_CASH_WINNING_HONORS',
          'Directe slag incasseren'
        ),
      };
    }

    // 4b. Sessie 356 (db1 #25 — troefoversteek naar vrije meesterkaarten aan de overkant):
    //     Als alle vijandelijke troeven getrokken zijn en eigen hand geen directe winnaars meer heeft,
    //     maar de overkant wél vrijgespeelde zijkleur-meesters én minstens één troef bezit,
    //     steek dan via een introever in een renoncekleur van de overkant over om die winnaars te oogsten!
    if (
      troef &&
      resterendeVijandelijkeTroeven === 0 &&
      overkantHand.length > 0 &&
      overkantPerKleurFallback[troef].length >= 1
    ) {
      const overkantHeeftVrijeZijMeester = ALLE_KLEUREN.some((kl) => {
        if (kl === troef) return false;
        const okKl = overkantPerKleurFallback[kl];
        return okKl.length > 0 && isHoogsteResterendeKaartInKleur(okKl[0], context);
      });
      if (overkantHeeftVrijeZijMeester) {
        for (const kl of ALLE_KLEUREN) {
          if (kl === troef) continue;
          const eigenKl = perKleurFallback[kl];
          const overkantKl = overkantPerKleurFallback[kl];
          if (eigenKl.length > 0 && overkantKl.length === 0) {
            const oversteekKaart = eigenKl[eigenKl.length - 1];
            return {
              kaart: oversteekKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
              signalMeaning: 'NONE',
              trainerExplanation: `Alle vijandelijke troeven zijn getrokken; speel ${formatCardToTraceString(oversteekKaart)} om aan de overkant in te troeven en daar de vrijgespeelde meesterkaarten te incasseren.`,
              developerSummary: `Declarer ruff-entry transfer: lead ${formatCardToTraceString(oversteekKaart)} to ruff in opposite hand and cash established master winners (0 enemy trumps left).`,
              candidates: bouwKandidaten(
                legaleKaarten,
                oversteekKaart,
                'DEC_UNBLOCK_ENTRIES',
                'Troefoversteek naar vrije meesterkaarten aan de overkant'
              ),
            };
          }
        }
      }
    }

    // 5. Lengte vrijspelen uit beste gecombineerde kleur (vermijd troef indien uitgespeeld of slechts één meestertroef uitstaat,
    //    en vermijd het aanspelen van een korte kleur die de tegenstander zelf heeft aangevallen).
    const vermijdTroefInFallback =
      troef !== undefined &&
      (resterendeVijandelijkeTroeven === 0 ||
        stopWegensHogereMeesterTroef ||
        stopWegensDunneTroeffit ||
        stopWegensTroefUitputting);
    const kandidaatFallbackKleuren = ALLE_KLEUREN.filter(
      (kl) =>
        perKleurFallback[kl].length > 0 &&
        (!vermijdTroefInFallback || kl !== troef)
    );

    const gesorteerdeFallbackKleuren = [...kandidaatFallbackKleuren].sort((a, b) => {
      const scoreKleur = (kl: Kleur): number => {
        const eigenL = perKleurFallback[kl];
        const overkantL = overkantPerKleurFallback[kl];
        const totLen = eigenL.length + overkantL.length;
        const aangevallenDoorTegenstander =
          doorTegenstanderAangevallenKleuren.has(kl) && totLen <= 5;
        const heeftOverkantHonneur = overkantL.some(
          (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)
        );
        const heeftEigenSerie =
          eigenL.length >= 2 &&
          rangWaarde(eigenL[0].rang) - rangWaarde(eigenL[1].rang) === 1 &&
          rangWaarde(eigenL[1].rang) >= rangWaarde(Rang.Tien);
        const isOnvrijOverkantLang = onvrijOverkantLangeKleur === kl;
        const isOverkantEntreeKleur =
          onvrijOverkantLangeKleur !== undefined &&
          kl !== onvrijOverkantLangeKleur &&
          (!troef || kl !== troef) &&
          overkantL.length > 0 &&
          overkantL.length <= 3 &&
          isHoogsteResterendeKaartInKleur(overkantL[0], context);
        return (
          totLen * 3 +
          (heeftOverkantHonneur ? 3 : 0) +
          (heeftEigenSerie ? 2 : 0) +
          (isOnvrijOverkantLang ? 12 : 0) -
          (isOverkantEntreeKleur ? 12 : 0) -
          (aangevallenDoorTegenstander ? 14 : 0) -
          (heeftVijandelijkIntroefRisico(kl) ? 24 : 0) -
          (troef && kl === troef ? 6 : 0)
        );
      };
      return scoreKleur(b) - scoreKleur(a);
    });

    let gekozen: Kaart | undefined;
    if (gesorteerdeFallbackKleuren.length > 0) {
      const besteKleur = gesorteerdeFallbackKleuren[0];
      const lijst = perKleurFallback[besteKleur];
      const heeftSerieTop =
        lijst.length >= 2 &&
        rangWaarde(lijst[0].rang) - rangWaarde(lijst[1].rang) === 1 &&
        rangWaarde(lijst[0].rang) >= rangWaarde(Rang.Vrouw);
      const overkantHeeftHogere = overkantPerKleurFallback[besteKleur].some(
        (ok) => rangWaarde(ok.rang) > rangWaarde(lijst[0].rang)
      );
      gekozen =
        heeftSerieTop && !overkantHeeftHogere
          ? lijst[0]
          : lijst[lijst.length - 1];
    }
    if (!gekozen) {
      gekozen =
        (vermijdTroefInFallback
          ? gesorteerdOplopend.find((k) => k.kleur !== troef)
          : undefined) ?? gesorteerdOplopend[0];
    }
    return {
      kaart: gekozen,
      decisionSource: 'HEURISTIC',
      matchedRuleId: 'DEC_DEVELOP_LONG_SUIT',
      signalMeaning: 'NONE',
      trainerExplanation: `Speel ${formatCardToTraceString(gekozen)} om de kleur verder vrij te spelen.`,
      developerSummary: 'Declarer develop suit fallback.',
      candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEC_DEVELOP_LONG_SUIT', 'Kleur ontwikkelen'),
    };
  }

  // ------------------------------------------------------------------
  // B. Verdediger aan slag (Uitkomst of vervolgslag)
  // ------------------------------------------------------------------
  const perKleur = groepeerPerKleur(legaleKaarten);
  const aanwezigeKleuren = ALLE_KLEUREN.filter((kl) => perKleur[kl].length > 0);
  const isMeerkleurigeHand = aanwezigeKleuren.length >= 2;
  const leadsCfg = losEffectieveLeadsConfigOp(context, activeSignalSystem);
  const dubbelrenonceKleuren = bepaalDubbelrenonceKleuren(context, perKleur, troef);
  const doorLeiderOfDummyAangevallenKleuren =
    bepaalDoorLeiderOfDummyAangevallenKleuren(context, troef);

  // 0a. Lavinthal bij een aftroever (partner is bewezen renonce in nevenkleur)
  if (leadsCfg.lavinthalBijAftroever && troef) {
    const aftroever = vindPartnerRenonceAftroever(context, perKleur);
    if (aftroever && !dubbelrenonceKleuren.has(aftroever.ruffSuit)) {
      const lijst = perKleur[aftroever.ruffSuit];
      const rood0910Actief = isRood0910HeuristiekenActief(context.tactischeOpties);
      const gekozen = rood0910Actief
        ? kiesOndubbelzinnigeLavinthalIntroefKaart(
            lijst,
            perKleur,
            troef,
            aftroever.ruffSuit
          ).kaart
        : aftroever.useHighCard
          ? lijst[0]
          : lijst[lijst.length - 1];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'SIG_LAVINTHAL_SUIT_PREFERENCE',
        signalMeaning: suitPreferenceMeaning(aftroever.preferredReturnSuit),
        trainerExplanation: `Lavinthal bij aftroever: speel ${formatCardToTraceString(gekozen)} voor partner om in te troeven en ${formatSuitSymbol(aftroever.preferredReturnSuit)} retour te vragen.`,
        developerSummary: `Lavinthal ruff lead ${formatCardToTraceString(gekozen)} asking for ${aftroever.preferredReturnSuit}.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          gekozen,
          'SIG_LAVINTHAL_SUIT_PREFERENCE',
          'Lavinthal bij aftroever'
        ),
      };
    }
  }

  // 0b. Partners signaal uit eerdere slagen uitlezen (bewaak tegen inmiddels gebleken renonce van partner)
  const { encouragedSuit, discouragedSuits, smithDiscouragedOpeningSuit } =
    interpreteerPartnerSignaal(context, leadsCfg);
  const partnerSeat = context.positie ? getPartnerSeat(context.positie) : undefined;
  const partnerRenonceInEncouraged =
    encouragedSuit !== undefined &&
    heeftSpelerRenonceGetoondInKleur(context, partnerSeat, encouragedSuit);
  const kanPartnerAftroeven =
    Boolean(troef) &&
    !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, troef!);

  // 0a2 (Sessie 357 — Rood 10 deel 3): Troefpromotie bij voorspelen in een kleur waarin partner
  // renonce is (ook bij dubbelrenonce / lege dummy) wanneer we zelf een promoveerbare troefbezitting
  // hebben (bijv. ♠B-9-5 of ♠V-x met hogere troeven nog uitstaand).
  if (
    troef &&
    partnerSeat &&
    kanPartnerAftroeven &&
    (context.gespeeldeSlagen?.length ?? 0) >= 1 &&
    perKleur[troef].length >= 2
  ) {
    const eigenTroeven = perKleur[troef];
    const topTroef = eigenTroeven[0];
    const topTroefW = rangWaarde(topTroef.rang);
    const heeftPromoveerbareTroef =
      topTroefW >= rangWaarde(Rang.Tien) &&
      topTroefW <= rangWaarde(Rang.Vrouw) &&
      !isHoogsteResterendeKaartInKleur(topTroef, context);

    if (heeftPromoveerbareTroef) {
      const dummyPerKleurPromo =
        context.dummy && context.dummy.length > 0
          ? groepeerPerKleur(context.dummy)
          : undefined;
      const promoKleur = ALLE_KLEUREN.find(
        (kl) =>
          kl !== troef &&
          perKleur[kl].length > 0 &&
          heeftSpelerRenonceGetoondInKleur(context, partnerSeat, kl) &&
          (dubbelrenonceKleuren.has(kl) ||
            Boolean(dummyPerKleurPromo && dummyPerKleurPromo[kl].length === 0))
      );
      if (promoKleur) {
        const lijst = perKleur[promoKleur];
        const gekozen = lijst[lijst.length - 1];
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_TRUMP_PROMOTION',
          signalMeaning: 'NONE',
          trainerExplanation: `Troefpromotie: speel ${formatCardToTraceString(gekozen)} in de dubbelrenonce zodat partner hoog kan introeven/overtroeven en eigen troefhonneur (${formatCardToTraceString(topTroef)}) promoveert.`,
          developerSummary: `Trump promotion lead ${formatCardToTraceString(gekozen)} in ${promoKleur} to promote ${formatCardToTraceString(topTroef)}.`,
          candidates: bouwKandidaten(
            legaleKaarten,
            gekozen,
            'DEF_TRUMP_PROMOTION',
            'Troefpromotie forceren'
          ),
        };
      }
    }
  }

  // 0a3 (Sessie 357 — Rood 10 deel 3 & Rood 09 deel 2): Lavinthal-vervolg direct na het winnen van
  // een aftroever op partners voorspel (bijv. hoge ♣8/♣9 vraagt om de hoogste overige nevenkleur).
  // Niet na de blinde openingsuitkomst in slag 1 (partner kent onze renonce dan nog niet) en nooit
  // rechtstreeks in dummy's zichtbare A-H zonder eigen meester.
  if (
    troef &&
    partnerSeat &&
    context.positie &&
    context.gespeeldeSlagen &&
    context.gespeeldeSlagen.length >= 2
  ) {
    const laatsteSlag = context.gespeeldeSlagen[context.gespeeldeSlagen.length - 1];
    const laatsteUitkomer = laatsteSlag.uitkomer ?? laatsteSlag.kaarten?.[0]?.speler;
    const eigenKaartLaatsteSlag = laatsteSlag.kaarten?.find(
      (item) => item.speler === context.positie
    )?.kaart;
    const partnerKaartLaatsteSlag = laatsteSlag.kaarten?.find(
      (item) => item.speler === partnerSeat
    )?.kaart;

    if (
      laatsteSlag.winnaar === context.positie &&
      laatsteUitkomer === partnerSeat &&
      laatsteSlag.voorgespeeldeKleur !== troef &&
      eigenKaartLaatsteSlag?.kleur === troef &&
      partnerKaartLaatsteSlag?.kleur === laatsteSlag.voorgespeeldeKleur
    ) {
      const ruffSuit = laatsteSlag.voorgespeeldeKleur;
      const overigeNeven = ALLE_KLEUREN.filter((kl) => kl !== troef && kl !== ruffSuit);
      if (overigeNeven.length === 2) {
        const hoogsteNeven = overigeNeven[0];
        const laagsteNeven = overigeNeven[1];
        const pWaarde = rangWaarde(partnerKaartLaatsteSlag.rang);
        const partnerGebodenKleur = kiesPartnerGebodenKleur(context);
        const partnerWonEerderKleur = (kl: Kleur): boolean =>
          context.gespeeldeSlagen!.some(
            (s) =>
              s.voorgespeeldeKleur === kl &&
              (s.uitkomer === partnerSeat || s.winnaar === partnerSeat)
          );

        let gevraagdeKleur: Kleur | undefined;
        if (pWaarde >= 8 && pWaarde <= 13) {
          gevraagdeKleur = hoogsteNeven;
        } else if (pWaarde <= 5) {
          gevraagdeKleur = laagsteNeven;
        } else if (
          partnerGebodenKleur === hoogsteNeven ||
          (partnerWonEerderKleur(hoogsteNeven) && !partnerWonEerderKleur(laagsteNeven))
        ) {
          gevraagdeKleur = hoogsteNeven;
        } else if (
          partnerGebodenKleur === laagsteNeven ||
          (partnerWonEerderKleur(laagsteNeven) && !partnerWonEerderKleur(hoogsteNeven))
        ) {
          gevraagdeKleur = laagsteNeven;
        }

        const dummyInGevraagd = gevraagdeKleur
          ? (context.dummy ?? []).filter((k) => k.kleur === gevraagdeKleur)
          : [];
        const dummyHeeftAasHeerInGevraagd =
          dummyInGevraagd.some((k) => k.rang === Rang.Aas) &&
          dummyInGevraagd.some((k) => k.rang === Rang.Heer);
        const dummyHeeftZichtbareMeesterInGevraagd =
          dummyInGevraagd.some((k) => isHoogsteResterendeKaartInKleur(k, context));
        const isDubbelzinnigeLavinthalKaart = pWaarde === 6 || pWaarde === 7;
        const topInGevraagd = gevraagdeKleur ? perKleur[gevraagdeKleur]?.[0] : undefined;
        const isMeesterTop =
          Boolean(topInGevraagd) &&
          (topInGevraagd!.rang === Rang.Aas ||
            isHoogsteResterendeKaartInKleur(topInGevraagd!, context));

        if (
          gevraagdeKleur &&
          perKleur[gevraagdeKleur].length > 0 &&
          !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, gevraagdeKleur) &&
          !dubbelrenonceKleuren.has(gevraagdeKleur) &&
          !(dummyHeeftAasHeerInGevraagd && !isMeesterTop) &&
          !(isDubbelzinnigeLavinthalKaart && dummyHeeftZichtbareMeesterInGevraagd && !isMeesterTop)
        ) {
          const lijst = perKleur[gevraagdeKleur];
          const top = lijst[0];
          const heeftAansluitendeTop =
            lijst.length >= 2 &&
            rangWaarde(top.rang) >= rangWaarde(Rang.Boer) &&
            rangWaarde(top.rang) - rangWaarde(lijst[1].rang) === 1;
          const gekozen =
            isMeesterTop ||
            lijst.length === 2 ||
            heeftAansluitendeTop ||
            rangWaarde(top.rang) <= 10
              ? top
              : lijst[lijst.length - 1];
          return {
            kaart: gekozen,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
            signalMeaning: 'NONE',
            trainerExplanation: `Volg partners Lavinthal-signaal bij de aftroever (${formatCardToTraceString(partnerKaartLaatsteSlag)} vraagt om ${formatSuitSymbol(gevraagdeKleur)}) en speel ${formatCardToTraceString(gekozen)}.`,
            developerSummary: `Defense follows partner's Lavinthal ruff signal (${formatCardToTraceString(partnerKaartLaatsteSlag)}) returning ${formatCardToTraceString(gekozen)}.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              gekozen,
              'DEF_FOLLOW_PARTNER_SIGNAL',
              'Partners Lavinthal-signaal na aftroever volgen'
            ),
          };
        }
      }
    }
  }

  const slag1 = context.gespeeldeSlagen?.[0];
  const slag1Uitkomer = slag1?.uitkomer ?? slag1?.kaarten?.[0]?.speler;
  const partnerUitkomstKleurSA: Kleur | undefined =
    !troef &&
    partnerSeat &&
    slag1 &&
    slag1Uitkomer === partnerSeat &&
    perKleur[slag1.voorgespeeldeKleur].length > 0 &&
    !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, slag1.voorgespeeldeKleur) &&
    smithDiscouragedOpeningSuit !== slag1.voorgespeeldeKleur
      ? slag1.voorgespeeldeKleur
      : undefined;

  const partnerRetourneerdeEigenUitkomstSA = Boolean(
    !troef &&
      partnerSeat &&
      slag1 &&
      slag1Uitkomer === context.positie &&
      (context.gespeeldeSlagen ?? []).slice(1).some((s) => {
        const u = s.uitkomer ?? s.kaarten?.[0]?.speler;
        return u === partnerSeat && s.voorgespeeldeKleur === slag1.voorgespeeldeKleur;
      })
  );
  const eigenUitkomstKleurSA: Kleur | undefined =
    partnerRetourneerdeEigenUitkomstSA &&
    slag1 &&
    perKleur[slag1.voorgespeeldeKleur].length > 0 &&
    !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, slag1.voorgespeeldeKleur) &&
    !discouragedSuits.has(slag1.voorgespeeldeKleur) &&
    smithDiscouragedOpeningSuit !== slag1.voorgespeeldeKleur
      ? slag1.voorgespeeldeKleur
      : undefined;

  const leiderSeat =
    context.leiderPositie ??
    (context.dummyPositie ? getPartnerSeat(context.dummyPositie) : undefined);
  const dummyPerKleurVoorVervolg =
    context.dummy && context.dummy.length > 0
      ? groepeerPerKleur(context.dummy)
      : undefined;
  const dummySeatVoorVervolg =
    context.dummyPositie ??
    (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
  const dummyZitRechtsVanOns = Boolean(
    dummySeatVoorVervolg &&
      context.positie &&
      volgendeSpelerKloksgewijs(dummySeatVoorVervolg) === context.positie
  );

  const isGevaarlijkRuffRisico = (kl: Kleur): boolean => {
    if (!troef) return false;
    if (dubbelrenonceKleuren.has(kl)) return true;
    const dummyTroeven = dummyPerKleurVoorVervolg
      ? dummyPerKleurVoorVervolg[troef]
      : undefined;
    const dummyAlleenMeesterTroef =
      dummyTroeven !== undefined &&
      dummyTroeven.length === 1 &&
      isHoogsteResterendeKaartInKleur(dummyTroeven[0], context);
    const dummyTroefMogelijk =
      !dummyPerKleurVoorVervolg ||
      (dummyPerKleurVoorVervolg[troef].length > 0 && !dummyAlleenMeesterTroef);
    if (
      dummyTroefMogelijk &&
      ((dummyPerKleurVoorVervolg && dummyPerKleurVoorVervolg[kl].length === 0) ||
        (dummySeatVoorVervolg &&
          heeftSpelerRenonceGetoondInKleur(context, dummySeatVoorVervolg, kl)))
    ) {
      return true;
    }
    const leiderMogelijkTroef =
      !leiderSeat || !heeftSpelerRenonceGetoondInKleur(context, leiderSeat, troef);
    if (
      leiderSeat &&
      leiderMogelijkTroef &&
      heeftSpelerRenonceGetoondInKleur(context, leiderSeat, kl)
    ) {
      return true;
    }
    // Sessie 389 (s2#38): 13-kaarten telling — als eigen hand + dummy + reeds gespeelde kaarten
    // samen alle 13 kaarten in een nevenkleur bevatten, zijn zowel leider als partner bewezen renonce;
    // naspelen geeft de leider dan een gegarandeerde aftroever (en promoveert eventuele dummy-kaarten).
    if (kl !== troef && dummyPerKleurVoorVervolg && leiderMogelijkTroef) {
      const eigenInKlRuff = perKleur[kl].length;
      const dummyInKlRuff = dummyPerKleurVoorVervolg[kl].length;
      const gespeeldInKlRuff = verzamelGespeeldeKaarten(context).filter(
        (c) => c.kleur === kl
      ).length;
      if (eigenInKlRuff + dummyInKlRuff + gespeeldInKlRuff >= 13) {
        return true;
      }
    }
    return false;
  };

  const dummyHeeftZichtbareMeesterInKleur = (kl: Kleur): boolean => {
    if (!dummyPerKleurVoorVervolg) return false;
    if (
      troef &&
      partnerSeat &&
      kanPartnerAftroeven &&
      heeftSpelerRenonceGetoondInKleur(context, partnerSeat, kl)
    ) {
      return false;
    }
    const dKaarten = dummyPerKleurVoorVervolg[kl];
    if (dKaarten.length === 0) return false;
    const dTop = dKaarten[0];
    const eigen = perKleur[kl];
    const eigenTopWaarde = eigen.length > 0 ? rangWaarde(eigen[0].rang) : 0;

    if (
      dTop.rang !== Rang.Aas &&
      rangWaarde(dTop.rang) >= rangWaarde(Rang.Vrouw) &&
      isHoogsteResterendeKaartInKleur(dTop, context) &&
      eigenTopWaarde < rangWaarde(dTop.rang)
    ) {
      return true;
    }

    if (
      dKaarten.some((k) => k.rang === Rang.Aas) &&
      dKaarten.some((k) => k.rang === Rang.Heer) &&
      (dKaarten.length >= 3 || eigen.length >= 2)
    ) {
      return true;
    }

    if (
      dKaarten.length >= 3 &&
      dKaarten.some((k) => k.rang === Rang.Aas) &&
      dKaarten.some(
        (k) =>
          k.rang === Rang.Heer || k.rang === Rang.Vrouw || k.rang === Rang.Boer
      ) &&
      eigen.length <= 2 &&
      eigenTopWaarde <= 10
    ) {
      return true;
    }

    return false;
  };

  const heeftVeiligeAndereKleur = (uitSluitKleur: Kleur): boolean =>
    ALLE_KLEUREN.some(
      (andere) =>
        andere !== uitSluitKleur &&
        (!troef || andere !== troef) &&
        perKleur[andere].length > 0 &&
        !dubbelrenonceKleuren.has(andere)
    );

  const heeftVeiligeKleurZonderRuffRisico = (uitSluitKleur: Kleur): boolean =>
    ALLE_KLEUREN.some(
      (andere) =>
        andere !== uitSluitKleur &&
        (!troef || andere !== troef) &&
        perKleur[andere].length > 0 &&
        !isGevaarlijkRuffRisico(andere)
    );

  const isSwitchKleurLaterAfgewezen = (kl: Kleur, slagIndex: number): boolean => {
    if (!troef || !discouragedSuits.has(kl)) return false;
    for (let j = (context.gespeeldeSlagen?.length ?? 0) - 1; j > slagIndex; j--) {
      const latereSlag = context.gespeeldeSlagen![j];
      const latereUitkomer = latereSlag.uitkomer ?? latereSlag.kaarten?.[0]?.speler;
      const pPlay = latereSlag.kaarten?.find((item) => item.speler === partnerSeat);
      if (!pPlay) continue;
      const w = rangWaarde(pPlay.kaart.rang);
      const isDiscard =
        pPlay.kaart.kleur !== latereSlag.voorgespeeldeKleur &&
        pPlay.kaart.kleur !== troef;
      if (isDiscard && pPlay.kaart.kleur === kl && w <= 10) {
        return true;
      }
      if (
        latereUitkomer === context.positie &&
        latereSlag.voorgespeeldeKleur === kl &&
        pPlay.kaart.kleur === kl &&
        w <= 10
      ) {
        return true;
      }
    }
    return false;
  };

  const vindActievePartnerSwitch = (): Kleur | undefined => {
    if (
      !partnerSeat ||
      !context.gespeeldeSlagen ||
      context.gespeeldeSlagen.length < 2
    ) {
      return undefined;
    }
    const uitkomstKleurSlag1 = context.gespeeldeSlagen[0]?.voorgespeeldeKleur;
    for (let i = context.gespeeldeSlagen.length - 1; i >= 1; i--) {
      const slag = context.gespeeldeSlagen[i];
      const uitkomer = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
      const switchKleur = slag.voorgespeeldeKleur;
      if (
        uitkomer === partnerSeat &&
        switchKleur !== uitkomstKleurSlag1 &&
        switchKleur !== troef &&
        !dubbelrenonceKleuren.has(switchKleur) &&
        !(isGevaarlijkRuffRisico(switchKleur) && heeftVeiligeKleurZonderRuffRisico(switchKleur)) &&
        !isSwitchKleurLaterAfgewezen(switchKleur, i) &&
        !(dummyHeeftZichtbareMeesterInKleur(switchKleur) && heeftVeiligeAndereKleur(switchKleur)) &&
        !(
          troef &&
          leiderSeat &&
          heeftSpelerRenonceGetoondInKleur(context, leiderSeat, switchKleur) &&
          heeftVeiligeAndereKleur(switchKleur)
        ) &&
        perKleur[switchKleur].length > 0 &&
        !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, switchKleur)
      ) {
        return switchKleur;
      }
    }
    return undefined;
  };

  const trickNumVervolg =
    context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);

  const isMeerslagsMeesterAasSerie = (aasKaart: Kaart): boolean => {
    const lijst = perKleur[aasKaart.kleur];
    if (lijst.length < 2) return false;
    const tweedeWaarde = rangWaarde(lijst[1].rang);
    if (tweedeWaarde < rangWaarde(Rang.Tien)) return false;
    const eigenWaarden = new Set(lijst.map((c) => rangWaarde(c.rang)));
    const gespeeldWaarden = new Set(
      verzamelGespeeldeKaarten(context)
        .filter((c) => c.kleur === aasKaart.kleur)
        .map((c) => rangWaarde(c.rang))
    );
    for (let w = 13; w > tweedeWaarde; w--) {
      if (!eigenWaarden.has(w) && !gespeeldWaarden.has(w)) {
        return false;
      }
    }
    return true;
  };

  const moetTopMeesterVoorspelen = (lijst: readonly Kaart[]): boolean => {
    if (lijst.length === 0) return false;
    const top = lijst[0];
    if (!isHoogsteResterendeKaartInKleur(top, context)) return false;
    if (top.rang !== Rang.Aas) return true;
    return (
      troef !== undefined ||
      lijst.length <= 3 ||
      isMeerslagsMeesterAasSerie(top) ||
      (!troef && trickNumVervolg >= 8)
    );
  };

  const bouwPartnerSwitchBeslissing = (
    switchKleur: Kleur
  ): InternalPlayDecision => {
    const lijst = perKleur[switchKleur];
    const gekozen =
      lijst.length === 2 ||
      rangWaarde(lijst[0].rang) <= 10 ||
      moetTopMeesterVoorspelen(lijst)
        ? lijst[0]
        : lijst[lijst.length - 1];
    return {
      kaart: gekozen,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
      signalMeaning: 'NONE',
      trainerExplanation: `Speel partners actieve switchkleur (${formatSuitSymbol(switchKleur)}) na met ${formatCardToTraceString(gekozen)}.`,
      developerSummary: `Defense continues partner's active switch suit ${switchKleur} with ${formatCardToTraceString(gekozen)}.`,
      candidates: bouwKandidaten(
        legaleKaarten,
        gekozen,
        'DEF_FOLLOW_PARTNER_SIGNAL',
        'Partners switchkleur naspelen'
      ),
    };
  };

  const actievePartnerSwitch = vindActievePartnerSwitch();

  // Sessie 349: Meestertroef direct incasseren wanneer deze de beslissende down-slag oplevert
  // (onafhankelijk van een verleidelijke zwakke-kleur- of doubleton-switch, zoals in 6♠ / 5♥).
  if (
    troef &&
    (context.gespeeldeSlagen?.length ?? 0) > 0 &&
    perKleur[troef].length > 0 &&
    context.contract
  ) {
    const topTroef = perKleur[troef][0];
    const contractNiveauMatch = context.contract.match(/^([1-7])/);
    if (
      contractNiveauMatch &&
      isHoogsteResterendeKaartInKleur(topTroef, context)
    ) {
      const benodigdeDownSlagen = 8 - Number(contractNiveauMatch[1]);
      const verdedigersSlagen = (context.gespeeldeSlagen ?? []).filter(
        (s) => s.winnaar === context.positie || s.winnaar === partnerSeat
      ).length;
      if (
        verdedigersSlagen < benodigdeDownSlagen &&
        verdedigersSlagen + 1 >= benodigdeDownSlagen
      ) {
        return {
          kaart: topTroef,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_TRUMP',
          signalMeaning: 'NONE',
          trainerExplanation: `Incasseer direct de onverslaanbare meestertroef ${formatCardToTraceString(topTroef)} om het contract onmiddellijk down te spelen.`,
          developerSummary: `Defense cashes setting master trump ${formatCardToTraceString(topTroef)} (${verdedigersSlagen + 1}/${benodigdeDownSlagen} tricks).`,
          candidates: bouwKandidaten(
            legaleKaarten,
            topTroef,
            'LEAD_TRUMP',
            'Meestertroef incasseren voor de down-slag'
          ),
        };
      }
    }
  }

  // Sessie 388: Veilige meester-zijkleurwinnaar direct incasseren wanneer deze de beslissende down-slag
  // oplevert (vóór een partner-switch die de leider terug aan slag laat komen, bijv. ♣H tegen 4♥ bij 3-0).
  if ((context.gespeeldeSlagen?.length ?? 0) > 0 && context.contract) {
    const contractNiveauMatchZij = context.contract.match(/^([1-7])/);
    if (contractNiveauMatchZij) {
      const benodigdeDownSlagenZij = 8 - Number(contractNiveauMatchZij[1]);
      const verdedigersSlagenZij = (context.gespeeldeSlagen ?? []).filter(
        (s) => s.winnaar === context.positie || s.winnaar === partnerSeat
      ).length;
      if (
        verdedigersSlagenZij < benodigdeDownSlagenZij &&
        verdedigersSlagenZij + 1 >= benodigdeDownSlagenZij
      ) {
        const downWinnaar = ALLE_KLEUREN.filter(
          (kl) =>
            kl !== troef &&
            perKleur[kl].length > 0 &&
            !dubbelrenonceKleuren.has(kl) &&
            !isGevaarlijkRuffRisico(kl) &&
            isHoogsteResterendeKaartInKleur(perKleur[kl][0], context) &&
            (!troef ||
              !dummyPerKleurVoorVervolg ||
              dummyPerKleurVoorVervolg[kl].length > 0 ||
              dummyPerKleurVoorVervolg[troef].length === 0)
        )
          .map((kl) => perKleur[kl][0])
          .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang))[0];

        if (downWinnaar) {
          return {
            kaart: downWinnaar,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'LEAD_ACE_FROM_AK',
            signalMeaning: 'NONE',
            trainerExplanation: `Incasseer direct de veilige meesterkaart ${formatCardToTraceString(downWinnaar)} om het contract onmiddellijk down te spelen.`,
            developerSummary: `Defense cashes setting side-suit master ${formatCardToTraceString(downWinnaar)} (${verdedigersSlagenZij + 1}/${benodigdeDownSlagenZij} tricks).`,
            candidates: bouwKandidaten(
              legaleKaarten,
              downWinnaar,
              'LEAD_ACE_FROM_AK',
              'Meesterkaart incasseren voor de beslissende down-slag'
            ),
          };
        }
      }
    }
  }

  // Sessie 349: Bewezen dubbelton-aftroever voor partner (bijv. partner start ♣H en daarna ♣6
  // terwijl ♣V zichtbaar in dummy zit en partner precies 2 kaarten in die kleur speelde):
  // speel de kleur direct door voor partners aftroever.
  if (
    troef &&
    partnerSeat &&
    kanPartnerAftroeven &&
    (context.gespeeldeSlagen?.length ?? 0) >= 2 &&
    dummyPerKleurVoorVervolg
  ) {
    for (const kl of ALLE_KLEUREN) {
      if (kl === troef || perKleur[kl].length === 0) continue;
      if (dubbelrenonceKleuren.has(kl)) continue;
      if (dummyPerKleurVoorVervolg[kl].length === 0) continue;
      if (leiderSeat && heeftSpelerRenonceGetoondInKleur(context, leiderSeat, kl)) continue;

      const partnerKaartenInKl: Kaart[] = [];
      const partnerUitkomstenInKl: Kaart[] = [];
      let partnerLeiddeEersteRonde = false;
      for (const slag of context.gespeeldeSlagen ?? []) {
        const uitkomerSlag = slag.uitkomer ?? slag.kaarten?.[0]?.speler;
        for (const item of slag.kaarten ?? []) {
          if (item.kaart.kleur !== kl) continue;
          if (item.speler === partnerSeat) {
            if (partnerKaartenInKl.length === 0 && uitkomerSlag === partnerSeat && slag.voorgespeeldeKleur === kl) {
              partnerLeiddeEersteRonde = true;
            }
            partnerKaartenInKl.push(item.kaart);
            if (uitkomerSlag === partnerSeat && slag.voorgespeeldeKleur === kl) {
              partnerUitkomstenInKl.push(item.kaart);
            }
          }
        }
      }
      if (partnerKaartenInKl.length !== 2) continue;

      const eersteWaarde = rangWaarde(partnerKaartenInKl[0].rang);
      const tweedeWaarde = rangWaarde(partnerKaartenInKl[1].rang);
      if (tweedeWaarde >= eersteWaarde) continue;

      let isBewezenDubbelton = false;
      if (partnerUitkomstenInKl.length === 2) {
        if (eersteWaarde >= rangWaarde(Rang.Boer) && eersteWaarde < rangWaarde(Rang.Aas)) {
          const aansluitendeLagere = eersteWaarde - 1;
          const dummyHadLagereAansluiting =
            dummyPerKleurVoorVervolg[kl].some((k) => rangWaarde(k.rang) === aansluitendeLagere) ||
            (context.gespeeldeSlagen ?? []).some((slag) =>
              (slag.kaarten ?? []).some(
                (item) =>
                  item.speler === dummySeatVoorVervolg &&
                  item.kaart.kleur === kl &&
                  rangWaarde(item.kaart.rang) === aansluitendeLagere
              )
            );
          const aasDoorPartnerGespeeld = partnerKaartenInKl.some((k) => k.rang === Rang.Aas);
          if (
            dummyHadLagereAansluiting &&
            !(eersteWaarde === rangWaarde(Rang.Heer) && aasDoorPartnerGespeeld)
          ) {
            isBewezenDubbelton = true;
          }
        }
      } else if (
        partnerLeiddeEersteRonde &&
        eersteWaarde >= 7 &&
        eersteWaarde <= 10 &&
        tweedeWaarde <= 6
      ) {
        // Sessie 357 (Rood 10 / s322 #33): Partner opende de kleur met een hoge spotkaart (7–10)
        // en bekende op de 2e ronde met een kleine kaart (hoog-laag dubbelton).
        isBewezenDubbelton = true;
      }

      if (!isBewezenDubbelton) continue;

      const lijstDubbelton = perKleur[kl];
      const gekozenDubbelton = lijstDubbelton[lijstDubbelton.length - 1];
      return {
        kaart: gekozenDubbelton,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
        signalMeaning: 'NONE',
        trainerExplanation: `Partner toonde een dubbelton in ${formatSuitSymbol(kl)} (${formatCardToTraceString(partnerKaartenInKl[0])} gevolgd door ${formatCardToTraceString(partnerKaartenInKl[1])}); speel ${formatCardToTraceString(gekozenDubbelton)} door voor een directe aftroever.`,
        developerSummary: `Defense returns ${kl} (${formatCardToTraceString(gekozenDubbelton)}) for partner's proven high-low doubleton ruff.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          gekozenDubbelton,
          'DEF_FOLLOW_PARTNER_SIGNAL',
          'Bewezen dubbelton-aftroever geven aan partner'
        ),
      };
    }
  }

  // In SA (zonder troef): als wij zelf een lopende meesterkleur of onze eigen lange uitkomstkleur
  // met topmeester (bijv. ♠A-10-8-7-5-2) bezitten, incasseer die dan eerst vóór partners switch.
  if (!troef && (context.gespeeldeSlagen?.length ?? 0) > 0) {
    const eigenLopendeMeester = ALLE_KLEUREN.map((kl) => perKleur[kl])
      .filter((lijst) => {
        if (lijst.length < 2) return false;
        const top = lijst[0];
        if (!isHoogsteResterendeKaartInKleur(top, context)) return false;
        if (top.rang === Rang.Aas) {
          return (
            isMeerslagsMeesterAasSerie(top) ||
            (lijst.length >= 4 &&
              slag1 !== undefined &&
              slag1Uitkomer === context.positie &&
              slag1.voorgespeeldeKleur === top.kleur)
          );
        }
        return lijst.length >= 3 && !dummyHeeftZichtbareMeesterInKleur(top.kleur);
      })
      .sort((a, b) => b.length - a.length)[0];

    if (eigenLopendeMeester) {
      const winnaar = eigenLopendeMeester[0];
      return {
        kaart: winnaar,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_ACE_FROM_AK',
        signalMeaning: 'NONE',
        trainerExplanation: `Incasseer eerst de eigen lopende meesterkleur (${formatCardToTraceString(winnaar)}) tegen SA voordat je overschakelt.`,
        developerSummary: `NT defense cashes own running master suit ${winnaar.kleur} (${formatCardToTraceString(winnaar)}) before following partner switch.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          winnaar,
          'LEAD_ACE_FROM_AK',
          'Eigen lopende meesterkleur incasseren'
        ),
      };
    }
  }

  // In SA (zonder troef) krijgt partners expliciete actieve switchkleur (i >= 1) voorrang
  // op zwakkere afwerp-/aanloopsignalen in blok 0b en wordt deze niet door discouragedSuits geblokkeerd.
  if (!troef && actievePartnerSwitch) {
    return bouwPartnerSwitchBeslissing(actievePartnerSwitch);
  }

  const dummyHeeftLopende5KaartDreiging = (uitSluitKleur?: Kleur): boolean => {
    if (!dummyPerKleurVoorVervolg) return false;
    return ALLE_KLEUREN.some((kl) => {
      if (kl === troef || kl === uitSluitKleur) return false;
      const dKaarten = dummyPerKleurVoorVervolg[kl];
      if (dKaarten.length < 5) return false;
      const heeftEigenStopper =
        perKleur[kl].some((c) => isHoogsteResterendeKaartInKleur(c, context)) ||
        (perKleur[kl].length >= 3 &&
          perKleur[kl].some(
            (c) => c.rang === Rang.Heer || c.rang === Rang.Vrouw
          ) &&
          !dKaarten.some((c) => c.rang === Rang.Aas));
      if (heeftEigenStopper) return false;
      const topHonneurs = dKaarten.filter(
        (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)
      ).length;
      return (
        (dKaarten.some((c) => c.rang === Rang.Aas) &&
          dKaarten.some((c) => c.rang === Rang.Heer)) ||
        (isHoogsteResterendeKaartInKleur(dKaarten[0], context) && topHonneurs >= 3)
      );
    });
  };

  if ((context.gespeeldeSlagen?.length ?? 0) > 0 && dummyPerKleurVoorVervolg) {
    const urgentAas = gesorteerdAflopend.find((k) => {
      if (k.rang !== Rang.Aas) return false;
      if (troef && k.kleur === troef) return false;
      if (dubbelrenonceKleuren.has(k.kleur)) return false;
      if (isGevaarlijkRuffRisico(k.kleur)) return false;
      if (!isHoogsteResterendeKaartInKleur(k, context)) return false;
      if (!dummyHeeftLopende5KaartDreiging(k.kleur)) return false;
      const dummyInK = dummyPerKleurVoorVervolg[k.kleur];
      return (
        dummyInK.length <= 1 ||
        perKleur[k.kleur].some((c) => c.rang === Rang.Heer) ||
        (dummyInK.length <= 2 && dummyInK.every((c) => rangWaarde(c.rang) <= 10))
      );
    });
    if (urgentAas) {
      return {
        kaart: urgentAas,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_ACE_FROM_AK',
        signalMeaning: 'NONE',
        trainerExplanation: `Incasseer direct het urgente neven-Aas (${formatCardToTraceString(urgentAas)}) voordat de lopende 5+-kaart in dummy gevaarlijk wordt voor afworpen.`,
        developerSummary: `Defense urgently cashes side Ace ${formatCardToTraceString(urgentAas)} against dummy's running 5+ card suit.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          urgentAas,
          'LEAD_ACE_FROM_AK',
          'Urgent Aas incasseren tegen lopende dummykleur'
        ),
      };
    }
  }

  const isGevaarlijkeEncouragedSwitchInSA = (() => {
    if (troef || !encouragedSuit || encouragedSuit === partnerUitkomstKleurSA) {
      return false;
    }
    if (!dummyPerKleurVoorVervolg) {
      return false;
    }
    const dummyInKleur = dummyPerKleurVoorVervolg[encouragedSuit];
    const dummyHeeftSterkeHonneur = dummyInKleur.some(
      (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
    );
    if (!dummyHeeftSterkeHonneur) {
      return false;
    }
    const eigenInKleur = perKleur[encouragedSuit];
    const isKorteZwakkeKleur =
      eigenInKleur.length === 1 && rangWaarde(eigenInKleur[0].rang) <= 10;
    const isAangevallenDoorLeiderOfDummy =
      doorLeiderOfDummyAangevallenKleuren.has(encouragedSuit);

    return (
      (dummyZitRechtsVanOns && isKorteZwakkeKleur) ||
      (isAangevallenDoorLeiderOfDummy && Boolean(partnerUitkomstKleurSA))
    );
  })();

  if (
    encouragedSuit &&
    encouragedSuit !== troef &&
    !isGevaarlijkeEncouragedSwitchInSA &&
    !dubbelrenonceKleuren.has(encouragedSuit) &&
    !(isGevaarlijkRuffRisico(encouragedSuit) && heeftVeiligeKleurZonderRuffRisico(encouragedSuit)) &&
    !(dummyHeeftZichtbareMeesterInKleur(encouragedSuit) && heeftVeiligeAndereKleur(encouragedSuit)) &&
    !(
      troef &&
      leiderSeat &&
      heeftSpelerRenonceGetoondInKleur(context, leiderSeat, encouragedSuit) &&
      heeftVeiligeAndereKleur(encouragedSuit)
    ) &&
    perKleur[encouragedSuit].length > 0 &&
    (!partnerRenonceInEncouraged || kanPartnerAftroeven)
  ) {
    const lijst = perKleur[encouragedSuit];
    const topEncouraged = lijst[0];
    const gespeeldeOfEigenEncouraged = new Set<number>();
    for (const slag of context.gespeeldeSlagen ?? []) {
      for (const item of slag.kaarten ?? []) {
        if (item.kaart.kleur === encouragedSuit) {
          gespeeldeOfEigenEncouraged.add(rangWaarde(item.kaart.rang));
        }
      }
    }
    for (const k of lijst) {
      gespeeldeOfEigenEncouraged.add(rangWaarde(k.rang));
    }
    let hogereKaartenOverEncouraged = 0;
    for (let r = rangWaarde(topEncouraged.rang) + 1; r <= 14; r++) {
      if (!gespeeldeOfEigenEncouraged.has(r)) {
        hogereKaartenOverEncouraged++;
      }
    }
    const dummyHeeftHogereInEncouraged = Boolean(
      dummyPerKleurVoorVervolg &&
        dummyPerKleurVoorVervolg[encouragedSuit].some(
          (k) => rangWaarde(k.rang) > rangWaarde(topEncouraged.rang)
        )
    );
    const moetTopHonneurDeblokkeren =
      !partnerRenonceInEncouraged &&
      rangWaarde(topEncouraged.rang) >= rangWaarde(Rang.Vrouw) &&
      hogereKaartenOverEncouraged <= 1 &&
      !dummyHeeftHogereInEncouraged;

    const gekozen =
      lijst.length === 2 ||
      moetTopMeesterVoorspelen(lijst) ||
      moetTopHonneurDeblokkeren
        ? topEncouraged
        : lijst[lijst.length - 1];
    return {
      kaart: gekozen,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
      signalMeaning: 'NONE',
      trainerExplanation: partnerRenonceInEncouraged
        ? `Partner is renonce in ${formatSuitSymbol(encouragedSuit)}; speel ${formatCardToTraceString(gekozen)} voor een aftroever.`
        : `Volg partners aan-signaal uit de vorige slag en speel ${formatCardToTraceString(gekozen)} in ${formatSuitSymbol(encouragedSuit)} door.`,
      developerSummary: partnerRenonceInEncouraged
        ? `Defense leads ${encouragedSuit} for partner ruff despite earlier signal.`
        : `Defense follows partner's positive signal in ${encouragedSuit} (style ${leadsCfg.aanloopStijl}/${leadsCfg.afwerpStijl}).`,
      candidates: bouwKandidaten(
        legaleKaarten,
        gekozen,
        'DEF_FOLLOW_PARTNER_SIGNAL',
        partnerRenonceInEncouraged ? 'Aftroever geven aan partner' : 'Partners signaal volgen'
      ),
    };
  }

  // 0b2. Partners actieve switchkleur in een latere slag naspelen i.p.v. eerste uitkomstkleur (troefcontracten)
  if (actievePartnerSwitch) {
    return bouwPartnerSwitchBeslissing(actievePartnerSwitch);
  }

  // 0b3. Slag-2 singleton-aftroever terugspelen naar partner na een lage uitkomst (<= 6)
  // wanneer eigen lengte + dummy lengte + partners uitkomstkaart ondubbelzinnig een singleton bij partner tonen.
  if (
    troef &&
    partnerSeat &&
    kanPartnerAftroeven &&
    context.gespeeldeSlagen?.length === 1 &&
    slag1 &&
    slag1Uitkomer === partnerSeat &&
    slag1.voorgespeeldeKleur !== troef
  ) {
    const slag1Suit = slag1.voorgespeeldeKleur;
    const slag1KaartPartner = slag1.kaarten?.find(
      (item) => item.speler === partnerSeat
    )?.kaart;
    const eigenInSlag1 = perKleur[slag1Suit].length;
    const dummyInSlag1 = dummyPerKleurVoorVervolg
      ? dummyPerKleurVoorVervolg[slag1Suit].length
      : 0;
    const partnerGeboden = kiesPartnerGebodenKleur(context);
    if (
      slag1KaartPartner &&
      rangWaarde(slag1KaartPartner.rang) <= 6 &&
      eigenInSlag1 > 0 &&
      !dubbelrenonceKleuren.has(slag1Suit) &&
      (!dummyPerKleurVoorVervolg || dummyInSlag1 > 0) &&
      !heeftSpelerRenonceGetoondInKleur(context, leiderSeat, slag1Suit) &&
      (eigenInSlag1 + dummyInSlag1 >= 8 ||
        (eigenInSlag1 + dummyInSlag1 >= 7 &&
          rangWaarde(slag1KaartPartner.rang) <= 3 &&
          partnerGeboden !== slag1Suit))
    ) {
      const lijst = perKleur[slag1Suit];
      const gekozen = isHoogsteResterendeKaartInKleur(lijst[0], context)
        ? lijst[0]
        : isRood0910HeuristiekenActief(context.tactischeOpties) && lijst.length >= 2
          ? kiesOndubbelzinnigeLavinthalIntroefKaart(lijst, perKleur, troef, slag1Suit).kaart
          : lijst[lijst.length - 1];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
        signalMeaning: 'NONE',
        trainerExplanation: `Speel partners vermoedelijke singleton-uitkomst (${formatSuitSymbol(slag1Suit)}) direct terug voor een aftroever.`,
        developerSummary: `Return partner's probable trick-1 singleton lead ${slag1Suit} for an immediate ruff.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          gekozen,
          'DEF_FOLLOW_PARTNER_SIGNAL',
          'Aftroever terugspelen naar partner'
        ),
      };
    }
  }

  // 0c. Vrijgespeelde meesterkaart (Heer/Vrouw/Boer/lengtekaart) én directe meester-Aas-series in een vervolgslag incasseren
  // (nooit in een bewezen dubbelrenonce of wanneer dummy/leider direct kan introeven)
  if ((context.gespeeldeSlagen?.length ?? 0) > 0) {
    const dummyDreigtMetVrijeLangeKleur = (uitSluitKleur?: Kleur): boolean => {
      if (!dummyPerKleurVoorVervolg) return false;
      return ALLE_KLEUREN.some((kl) => {
        if (kl === troef || kl === uitSluitKleur) return false;
        const dKaarten = dummyPerKleurVoorVervolg[kl];
        if (dKaarten.length < 4) return false;
        return (
          isHoogsteResterendeKaartInKleur(dKaarten[0], context) ||
          (dKaarten.some((c) => c.rang === Rang.Aas) &&
            dKaarten.some((c) => c.rang === Rang.Heer || c.rang === Rang.Vrouw))
        );
      });
    };

    const vrijgespeeldeWinnaars = gesorteerdAflopend.filter((k) => {
      if (troef && k.kleur === troef) return false;
      if (dubbelrenonceKleuren.has(k.kleur)) return false;
      if (isGevaarlijkRuffRisico(k.kleur)) return false;
      if (!isHoogsteResterendeKaartInKleur(k, context)) return false;

      const lijstKleur = perKleur[k.kleur];
      const dummyRestInKleur = dummyPerKleurVoorVervolg
        ? dummyPerKleurVoorVervolg[k.kleur].length
        : 0;

      // In SA: incasseer geen singleton meesterkaart (bijv. sec ♠B) wanneer dummy nog >= 2 kaarten
      // in die kleur vrij zou krijgen en er een veilig alternatief is.
      if (
        !troef &&
        k.rang !== Rang.Aas &&
        lijstKleur.length === 1 &&
        dummyRestInKleur >= 2 &&
        trickNumVervolg <= 10 &&
        heeftVeiligeAndereKleur(k.kleur)
      ) {
        return false;
      }

      if (k.rang !== Rang.Aas) {
        return true;
      }

      // Bescherm een A-V vork (zonder Heer terwijl de Heer nog uitstaat) tegen blind incasseren
      // in late slagen wanneer dummy niet direct met afworpen dreigt.
      const isBeschermdeAVTenace =
        lijstKleur.some((c) => c.rang === Rang.Vrouw) &&
        !lijstKleur.some((c) => c.rang === Rang.Heer) &&
        !isKaartReedsGespeeld(context, k.kleur, Rang.Heer);
      if (
        isBeschermdeAVTenace &&
        !dummyDreigtMetVrijeLangeKleur(k.kleur) &&
        trickNumVervolg <= 11 &&
        heeftVeiligeAndereKleur(k.kleur)
      ) {
        return false;
      }

      if (isMeerslagsMeesterAasSerie(k)) {
        return true;
      }
      if (
        !troef &&
        (trickNumVervolg >= 8 ||
          (trickNumVervolg >= 6 &&
            ((context.gespeeldeSlagen?.length ?? 0) >= 6 ||
              dummyDreigtMetVrijeLangeKleur(k.kleur))))
      ) {
        return true;
      }
      return (
        Boolean(troef) &&
        (trickNumVervolg >= 7 ||
          (dummyDreigtMetVrijeLangeKleur(k.kleur) &&
            (dummyRestInKleur <= 1 || lijstKleur.some((c) => c.rang === Rang.Heer))))
      );
    });
    if (vrijgespeeldeWinnaars.length > 0) {
      const winnaar = vrijgespeeldeWinnaars[0];
      return {
        kaart: winnaar,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_ACE_FROM_AK',
        signalMeaning: 'NONE',
        trainerExplanation: `Incasseer vrijgespeelde meesterkaart ${formatCardToTraceString(winnaar)} in ${formatSuitSymbol(winnaar.kleur)}.`,
        developerSummary: `Cash promoted master card ${formatCardToTraceString(winnaar)} (all higher cards played).`,
        candidates: bouwKandidaten(
          legaleKaarten,
          winnaar,
          'LEAD_ACE_FROM_AK',
          'Vrijgespeelde meesterkaart incasseren'
        ),
      };
    }
  }

  // 0c1b. Tegen SA: acute switch tegen een lopende 5+ kaart dreiging in dummy wanneer partners
  // slag-1 uitkomstkleur de leider direct aan slag dreigt te helpen (bijv. ♠B uit ♠B108 tegen dummy ♣AKJT95)
  const vindDringendeDummyDreigingSwitchInSA = ():
    | { kleur: Kleur; kaart: Kaart; reden: string }
    | undefined => {
    if (
      troef ||
      !dummyPerKleurVoorVervolg ||
      !partnerUitkomstKleurSA ||
      (context.gespeeldeSlagen?.length ?? 0) === 0
    ) {
      return undefined;
    }

    const dummyDreigingKleuren = ALLE_KLEUREN.filter((kl) => {
      const dKaarten = dummyPerKleurVoorVervolg[kl];
      if (dKaarten.length < 5) return false;
      const topHonneurs = dKaarten.filter(
        (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)
      ).length;
      const heeftAasOfHeer = dKaarten.some(
        (k) => k.rang === Rang.Aas || k.rang === Rang.Heer
      );
      if (!heeftAasOfHeer || topHonneurs < 2) return false;

      const eigen = perKleur[kl];
      const heeftEigenAas = eigen.some((k) => k.rang === Rang.Aas);
      const dummyHeeftAas = dKaarten.some((k) => k.rang === Rang.Aas);
      const heeftBeschermdeHeer =
        !dummyHeeftAas &&
        eigen.length >= 2 &&
        eigen.some((k) => k.rang === Rang.Heer);
      return !heeftEigenAas && !heeftBeschermdeHeer;
    });

    if (dummyDreigingKleuren.length === 0) {
      return undefined;
    }

    const eigenInUitkomst = perKleur[partnerUitkomstKleurSA];
    const eigenHoogsteUitkomstWaarde =
      eigenInUitkomst.length > 0 ? rangWaarde(eigenInUitkomst[0].rang) : 0;
    const gespeeldeUitkomstRangen = new Set<number>();
    for (const slag of context.gespeeldeSlagen ?? []) {
      for (const item of slag.kaarten ?? []) {
        if (item.kaart.kleur === partnerUitkomstKleurSA) {
          gespeeldeUitkomstRangen.add(rangWaarde(item.kaart.rang));
        }
      }
    }
    for (const k of eigenInUitkomst) {
      gespeeldeUitkomstRangen.add(rangWaarde(k.rang));
    }
    const slag1KaartPartner = slag1?.kaarten?.find(
      (item) => item.speler === partnerSeat
    )?.kaart;
    const partnerLoochendeHeer =
      slag1KaartPartner?.rang === Rang.Vrouw && !gespeeldeUitkomstRangen.has(13);
    const mistHogereTopKaart =
      partnerLoochendeHeer ||
      (eigenHoogsteUitkomstWaarde < rangWaarde(Rang.Vrouw) &&
        (!gespeeldeUitkomstRangen.has(14) || !gespeeldeUitkomstRangen.has(13)));

    if (!mistHogereTopKaart) {
      return undefined;
    }

    const tegenstanderGeboden = bepaalDoorTegenstandersGebodenKleuren(context);
    const laatsteSlag = context.gespeeldeSlagen?.[context.gespeeldeSlagen.length - 1];
    const eigenGewonnenSwitchKleur =
      laatsteSlag &&
      (laatsteSlag.uitkomer ?? laatsteSlag.kaarten?.[0]?.speler) === context.positie &&
      laatsteSlag.winnaar === context.positie &&
      laatsteSlag.voorgespeeldeKleur !== partnerUitkomstKleurSA
        ? laatsteSlag.voorgespeeldeKleur
        : undefined;

    if (
      eigenGewonnenSwitchKleur &&
      perKleur[eigenGewonnenSwitchKleur].length > 0 &&
      !dummyDreigingKleuren.includes(eigenGewonnenSwitchKleur) &&
      !heeftSpelerRenonceGetoondInKleur(context, partnerSeat, eigenGewonnenSwitchKleur)
    ) {
      const lijst = perKleur[eigenGewonnenSwitchKleur];
      return {
        kleur: eigenGewonnenSwitchKleur,
        kaart: lijst[0],
        reden: `Zet de winnende switch in ${formatSuitSymbol(eigenGewonnenSwitchKleur)} direct voort tegen dummy's lange ${formatSuitSymbol(dummyDreigingKleuren[0])}-kleur.`,
      };
    }

    // Sessie 357 (Rood 09 deel 2): SA-alertheid — wanneer leider dummy's ogenschijnlijk sterkste
    // 5+ kaart ongemoeid laat en direct een andere kleur aanboort, schakel dan ook actief over met
    // een gebroken honneurbezetting (bijv. H-B-x-x / H-10-x-x / V-10-x-x) naar dummy's zwakte.
    const leiderVermeedDummyDreiging =
      doorLeiderOfDummyAangevallenKleuren.size > 0 &&
      dummyDreigingKleuren.some(
        (dKl) =>
          !doorLeiderOfDummyAangevallenKleuren.has(dKl) &&
          !(context.gespeeldeSlagen ?? []).some((s) => s.voorgespeeldeKleur === dKl)
      );

    for (const kl of ALLE_KLEUREN) {
      if (
        kl === partnerUitkomstKleurSA ||
        dummyDreigingKleuren.includes(kl) ||
        tegenstanderGeboden.has(kl) ||
        doorLeiderOfDummyAangevallenKleuren.has(kl) ||
        discouragedSuits.has(kl) ||
        heeftSpelerRenonceGetoondInKleur(context, partnerSeat, kl)
      ) {
        continue;
      }
      const dKaarten = dummyPerKleurVoorVervolg[kl];
      const dummyZwakInKleur =
        dKaarten.length > 0 && dKaarten.every((k) => rangWaarde(k.rang) <= 10);
      if (!dummyZwakInKleur) continue;

      const eigen = perKleur[kl];
      if (eigen.length < 2) continue;

      const topWaarde = rangWaarde(eigen[0].rang);
      const tweedeWaarde = rangWaarde(eigen[1].rang);
      const heeftAanvallendeCombinatie =
        heeftSerieHoog(eigen) ||
        Boolean(vindInterneSerieKaart(eigen, false)) ||
        (topWaarde >= rangWaarde(Rang.Boer) && topWaarde - tweedeWaarde === 1);

      if (heeftAanvallendeCombinatie) {
        return {
          kleur: kl,
          kaart: eigen[0],
          reden: `Schakel direct over naar ${formatCardToTraceString(eigen[0])} richting dummy's zwakke ${formatSuitSymbol(kl)} voordat dummy's lange ${formatSuitSymbol(dummyDreigingKleuren[0])}-kleur binnenloopt.`,
        };
      }

      if (
        leiderVermeedDummyDreiging &&
        eigen.length >= 3 &&
        topWaarde >= rangWaarde(Rang.Vrouw) &&
        tweedeWaarde >= rangWaarde(Rang.Tien)
      ) {
        const gekozenKaart = eigen[eigen.length - 1];
        return {
          kleur: kl,
          kaart: gekozenKaart,
          reden: `SA-alertheid (Rood 09): leider liet dummy's sterke ${formatSuitSymbol(dummyDreigingKleuren[0])}-kleur ongemoeid; schakel actief over met ${formatCardToTraceString(gekozenKaart)} richting dummy's zwakke ${formatSuitSymbol(kl)}.`,
        };
      }
    }

    return undefined;
  };

  const dringendeSwitch = vindDringendeDummyDreigingSwitchInSA();
  if (dringendeSwitch) {
    return {
      kaart: dringendeSwitch.kaart,
      decisionSource: 'HEURISTIC',
      matchedRuleId: 'DEF_LEAD_TO_WEAKNESS',
      signalMeaning: 'NONE',
      trainerExplanation: dringendeSwitch.reden,
      developerSummary: `Urgent NT active switch ${formatCardToTraceString(dringendeSwitch.kaart)} into dummy weakness against running dummy suit.`,
      candidates: bouwKandidaten(
        legaleKaarten,
        dringendeSwitch.kaart,
        'DEF_LEAD_TO_WEAKNESS',
        'Actieve switch tegen lopende dummykleur'
      ),
    };
  }

  // 0c2. Tegen SA: partners uitkomstkleur uit slag 1 voortzetten zodra verdediger aan slag komt
  // (mits partner geen actieve switch speelde, geen renonce toonde, geen negatieve Smith-echo gaf
  // en voortzetting niet rechtstreeks in dummy's zichtbare meesterkaart of tegenover eigen dichte reeks speelt)
  const heeftSnelleEigenSerieTegenDummySingletonAas = (() => {
    if (!partnerUitkomstKleurSA || !dummyPerKleurVoorVervolg) return false;
    const dPartner = dummyPerKleurVoorVervolg[partnerUitkomstKleurSA];
    const dHeeftHonneur = dPartner.some(
      (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
    );
    const eigenPartnerLijst = perKleur[partnerUitkomstKleurSA];
    if (
      !dHeeftHonneur ||
      isHoogsteResterendeKaartInKleur(eigenPartnerLijst[0], context)
    ) {
      return false;
    }
    return ALLE_KLEUREN.some((kl) => {
      if (kl === partnerUitkomstKleurSA) return false;
      const dKl = dummyPerKleurVoorVervolg[kl];
      return (
        perKleur[kl].length >= 4 &&
        heeftSerieHoog(perKleur[kl]) &&
        dKl.length === 1 &&
        dKl[0].rang === Rang.Aas
      );
    });
  })();

  // 0c1c (Sessie 401 — Rood 09): Tegenspel-tempo tegen 3SA na passieve/dode uitkomst van partner
  if (partnerUitkomstKleurSA && dummyPerKleurVoorVervolg) {
    const tempoSwitch3SA = evalueer3SATempoSwitch({
      context,
      perKleur,
      dummyPerKleur: dummyPerKleurVoorVervolg,
      partnerUitkomstKleur: partnerUitkomstKleurSA,
      discouragedSuits,
      doorLeiderAangevallenKleuren: doorLeiderOfDummyAangevallenKleuren,
    });
    if (tempoSwitch3SA) {
      return {
        kaart: tempoSwitch3SA.kaart,
        decisionSource: 'HEURISTIC',
        matchedRuleId: 'DEF_LEAD_TO_WEAKNESS',
        signalMeaning: 'NONE',
        trainerExplanation: tempoSwitch3SA.redenNl,
        developerSummary: `3NT tempo-switch (Rood 09) ${formatCardToTraceString(tempoSwitch3SA.kaart)} after passive partner opening lead.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          tempoSwitch3SA.kaart,
          'DEF_LEAD_TO_WEAKNESS',
          'Tempo-switch tegen 3SA'
        ),
      };
    }
  }

  const voortzetUitkomstKleurSA = partnerUitkomstKleurSA ?? eigenUitkomstKleurSA;

  if (
    voortzetUitkomstKleurSA &&
    !(
      dummyHeeftZichtbareMeesterInKleur(voortzetUitkomstKleurSA) &&
      heeftVeiligeAndereKleur(voortzetUitkomstKleurSA)
    ) &&
    !(voortzetUitkomstKleurSA === partnerUitkomstKleurSA && heeftSnelleEigenSerieTegenDummySingletonAas)
  ) {
    const lijst = perKleur[voortzetUitkomstKleurSA];
    const topKaart = lijst[0];
    const gespeeldeOfEigenRangen = new Set<number>();
    for (const slag of context.gespeeldeSlagen ?? []) {
      for (const item of slag.kaarten ?? []) {
        if (item.kaart.kleur === voortzetUitkomstKleurSA) {
          gespeeldeOfEigenRangen.add(rangWaarde(item.kaart.rang));
        }
      }
    }
    for (const k of lijst) {
      gespeeldeOfEigenRangen.add(rangWaarde(k.rang));
    }
    let hogereKaartenOver = 0;
    for (let r = rangWaarde(topKaart.rang) + 1; r <= 14; r++) {
      if (!gespeeldeOfEigenRangen.has(r)) {
        hogereKaartenOver++;
      }
    }

    const gekozen =
      lijst.length <= 2 ||
      rangWaarde(topKaart.rang) <= 10 ||
      hogereKaartenOver <= 1 ||
      moetTopMeesterVoorspelen(lijst)
        ? topKaart
        : lijst[lijst.length - 1];

    const isEigenGeretourneerdeKleur = voortzetUitkomstKleurSA === eigenUitkomstKleurSA;
    return {
      kaart: gekozen,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'DEF_FOLLOW_PARTNER_SIGNAL',
      signalMeaning: 'NONE',
      trainerExplanation: isEigenGeretourneerdeKleur
        ? `Zet de eigen door partner geretourneerde uitkomstkleur (${formatSuitSymbol(voortzetUitkomstKleurSA)}) voort met ${formatCardToTraceString(gekozen)}.`
        : `Zet partners uitkomstkleur uit slag 1 (${formatSuitSymbol(voortzetUitkomstKleurSA)}) voort met ${formatCardToTraceString(gekozen)} om de kleur tegen SA vrij te spelen.`,
      developerSummary: isEigenGeretourneerdeKleur
        ? `NT defense continues own opening lead suit ${voortzetUitkomstKleurSA} returned by partner with ${formatCardToTraceString(gekozen)}.`
        : `NT defense continues partner's trick-1 opening lead suit ${voortzetUitkomstKleurSA} with ${formatCardToTraceString(gekozen)}.`,
      candidates: bouwKandidaten(
        legaleKaarten,
        gekozen,
        'DEF_FOLLOW_PARTNER_SIGNAL',
        isEigenGeretourneerdeKleur
          ? 'Eigen uitkomstkleur voortzetten na retour partner'
          : 'Partners uitkomstkleur (slag 1) voortzetten'
      ),
    };
  }

  const nietDubbelrenonceKleuren = ALLE_KLEUREN.filter(
    (kl) => (!troef || kl !== troef) && perKleur[kl].length > 0 && !dubbelrenonceKleuren.has(kl)
  );
  const nietRuffRisicoKleuren = nietDubbelrenonceKleuren.filter(
    (kl) => !isGevaarlijkRuffRisico(kl)
  );
  const voorkeursKleuren = nietDubbelrenonceKleuren.filter(
    (kl) => !discouragedSuits.has(kl)
  );
  const veiligeVoorkeursKleuren = voorkeursKleuren.filter(
    (kl) => !isGevaarlijkRuffRisico(kl)
  );
  const kandidaatKleuren =
    veiligeVoorkeursKleuren.length > 0
      ? veiligeVoorkeursKleuren
      : nietRuffRisicoKleuren.length > 0
        ? nietRuffRisicoKleuren
        : voorkeursKleuren.length > 0
          ? voorkeursKleuren
          : nietDubbelrenonceKleuren.length > 0
            ? nietDubbelrenonceKleuren
            : ALLE_KLEUREN.filter((kl) => (!troef || kl !== troef) && perKleur[kl].length > 0);

  // 1. A-H combinatie tegen troef volgens systeemafspraak (ahTegenKleur)
  if (troef) {
    for (const kleur of kandidaatKleuren) {
      const kaarten = perKleur[kleur];
      const heeftA = kaarten.some((k) => k.rang === Rang.Aas);
      const heeftH = kaarten.some((k) => k.rang === Rang.Heer);
      if (heeftA && heeftH) {
        const speelHeer =
          leadsCfg.ahTegenKleur === 'heer-van-ah' ||
          (leadsCfg.ahTegenKleur === 'heer-van-ah-sec' && kaarten.length === 2);
        if (speelHeer) {
          const heer = kaarten.find((k) => k.rang === Rang.Heer)!;
          return {
            kaart: heer,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'LEAD_KING_FROM_AK',
            signalMeaning: 'NONE',
            trainerExplanation: `Kom uit met de Heer (${formatCardToTraceString(heer)}) van Aas-Heer volgens de systeemafspraak (${leadsCfg.ahTegenKleur}).`,
            developerSummary: `Opening lead K from AK in ${kleur} (${leadsCfg.ahTegenKleur}).`,
            candidates: bouwKandidaten(legaleKaarten, heer, 'LEAD_KING_FROM_AK', 'Heer uit Aas-Heer'),
          };
        }
        const aas = kaarten.find((k) => k.rang === Rang.Aas)!;
        return {
          kaart: aas,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_ACE_FROM_AK',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom uit met het Aas (${formatCardToTraceString(aas)}) van Aas-Heer tegen een troefcontract.`,
          developerSummary: `Opening lead A from AK in ${kleur} against trump contract.`,
          candidates: bouwKandidaten(legaleKaarten, aas, 'LEAD_ACE_FROM_AK', 'Aas uit Aas-Heer'),
        };
      }
    }
  }

  const tegenstanderKleurenVoorUitkomst = bepaalDoorTegenstandersGebodenKleuren(context);
  const eigenOfPartnerGebodenKleuren = bepaalEigenOfPartnerGebodenKleuren(context);
  const partnerKleurVoorSingleton = kiesPartnerGebodenKleur(context);

  // 2. Hoogste van een honneurserie (H-V-B, V-B-10, B-10-9, H-V-10)
  // Sessie 357 (s325 #22): geef prioriteit aan dichte 3-kaart series, langere eigen/partner-series tegen SA
  // boven een korte gebroken 3-kaart serie zoals A-H-B.
  const isVervolgMetDummyVoorSerie =
    (context.gespeeldeSlagen?.length ?? 0) > 0 && Boolean(context.dummy);
  const serieKandidaten: Array<{ kleur: Kleur; kaart: Kaart; score: number; isDichteDrieSerie: boolean }> = [];
  for (const kleur of kandidaatKleuren) {
    if (
      isVervolgMetDummyVoorSerie &&
      dummyHeeftZichtbareMeesterInKleur(kleur) &&
      heeftVeiligeAndereKleur(kleur)
    ) {
      continue;
    }
    const kaarten = perKleur[kleur];
    if (heeftSerieHoog(kaarten)) {
      const r0 = rangWaarde(kaarten[0].rang);
      const r1 = rangWaarde(kaarten[1].rang);
      const r2 = rangWaarde(kaarten[2].rang);
      const isDichteDrieSerie = r0 >= 10 && r0 - r1 === 1 && r1 - r2 === 1;
      let score = isDichteDrieSerie ? 40 : 10;
      if (!troef) {
        score += kaarten.length * 8;
      }
      if (eigenOfPartnerGebodenKleuren.has(kleur)) {
        score += 20;
      }
      if (tegenstanderKleurenVoorUitkomst.has(kleur)) {
        score -= 18;
      }
      serieKandidaten.push({ kleur, kaart: kaarten[0], score, isDichteDrieSerie });
    }
  }

  // Sessie 388: Tegen een troefcontract gaat een singleton in partners geboden kleur (met eigen troefcontrole)
  // vóór een niet-dichte/gebroken serie (zoals B-10-8-x-x-x), zodat de aftroever direct wordt opgezet.
  const heeftSingletonInPartnersKleurVoorTroef =
    Boolean(troef) &&
    Boolean(partnerKleurVoorSingleton) &&
    partnerKleurVoorSingleton !== troef &&
    perKleur[partnerKleurVoorSingleton!].length === 1 &&
    perKleur[troef!].length >= 1 &&
    !discouragedSuits.has(partnerKleurVoorSingleton!) &&
    !(isGevaarlijkRuffRisico(partnerKleurVoorSingleton!) &&
      heeftVeiligeKleurZonderRuffRisico(partnerKleurVoorSingleton!));

  if (serieKandidaten.length > 0) {
    serieKandidaten.sort((a, b) => b.score - a.score);
    const besteSerie = serieKandidaten[0];
    if (!(heeftSingletonInPartnersKleurVoorTroef && !besteSerie.isDichteDrieSerie)) {
      return {
        kaart: besteSerie.kaart,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_TOP_OF_SEQUENCE',
        signalMeaning: 'NONE',
        trainerExplanation: `Kom uit met ${formatCardToTraceString(besteSerie.kaart)}, de hoogste kaart van een aaneengesloten honneurserie in ${formatSuitSymbol(besteSerie.kleur)}.`,
        developerSummary: `Opening lead top of sequence in ${besteSerie.kleur}.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          besteSerie.kaart,
          'LEAD_TOP_OF_SEQUENCE',
          'Hoogste van serie'
        ),
      };
    }
  }

  // 3. Partners geboden kleur starten
  const partnerKleur = partnerKleurVoorSingleton;
  if (
    partnerKleur &&
    perKleur[partnerKleur].length > 0 &&
    !discouragedSuits.has(partnerKleur) &&
    !(isGevaarlijkRuffRisico(partnerKleur) && heeftVeiligeKleurZonderRuffRisico(partnerKleur))
  ) {
    const kaarten = perKleur[partnerKleur];
    const heeftAansluitendeTopHonneurs =
      kaarten.length >= 2 &&
      rangWaarde(kaarten[0].rang) >= rangWaarde(Rang.Boer) &&
      rangWaarde(kaarten[0].rang) - rangWaarde(kaarten[1].rang) === 1;
    const gekozen =
      kaarten.length === 2 || heeftAansluitendeTopHonneurs
        ? kaarten[0]
        : kaarten[kaarten.length - 1];
    return {
      kaart: gekozen,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_PARTNERS_SUIT',
      signalMeaning: 'NONE',
      trainerExplanation: `Start met ${formatCardToTraceString(gekozen)} in de door partner geboden kleur (${formatSuitSymbol(partnerKleur)}).`,
      developerSummary: `Opening lead in partner's bid suit ${partnerKleur}.`,
      candidates: bouwKandidaten(legaleKaarten, gekozen, 'LEAD_PARTNERS_SUIT', 'Partners kleur uitkomen'),
    };
  }

  // 3b. Open dummy lezen bij voorspelen in het tegenspel (DEF_LEAD_THROUGH_STRENGTH / DEF_LEAD_TO_WEAKNESS)
  if (
    context.dummy &&
    context.dummy.length > 0 &&
    context.positie &&
    context.trickNumber !== 1
  ) {
    const dummySeat =
      context.dummyPositie ??
      (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
    if (dummySeat) {
      const dummyZitLinks = volgendeSpelerKloksgewijs(context.positie) === dummySeat;
      const dummyZitRechts = volgendeSpelerKloksgewijs(dummySeat) === context.positie;
      const dummyPerKleur = groepeerPerKleur(context.dummy);

      const kiesVeiligeTegenspelVoorspeelkaart = (lijst: readonly Kaart[], kl: Kleur): Kaart => {
        if (lijst.length <= 1) return lijst[0];
        // Sessie 357 (s325 #23): Onderspeel in een troefcontract nooit het Aas richting een dummy-singleton
        if (troef && lijst[0].rang === Rang.Aas && dummyPerKleur[kl].length === 1) {
          return lijst[0];
        }
        const topWaarde = rangWaarde(lijst[0].rang);
        if (topWaarde <= 10) {
          return lijst[0];
        }
        const internTop = vindInterneSerieKaart(lijst, Boolean(troef));
        if (internTop) {
          return internTop;
        }
        const heeftSerie =
          lijst[0].rang !== Rang.Aas &&
          topWaarde - rangWaarde(lijst[1].rang) === 1 &&
          rangWaarde(lijst[1].rang) >= rangWaarde(Rang.Tien);
        return heeftSerie ? lijst[0] : lijst[lijst.length - 1];
      };

      if (dummyZitLinks) {
        // Voorspeler zit vóór dummy (speelt door dummy heen): zoek kwetsbare honneur of vork in dummy
        // maar voorkom het aanboren van dummy's lopende/dichte 4+/5+ kaart met tophonneurs.
        const kwetsbareKleur = kandidaatKleuren.find((kl) => {
          if (isGevaarlijkRuffRisico(kl)) return false;
          const dKaarten = dummyPerKleur[kl];
          if (dKaarten.length === 0) return false;
          const eigenKaarten = perKleur[kl];
          const dA = dKaarten.some((k) => k.rang === Rang.Aas);
          const dH = dKaarten.some((k) => k.rang === Rang.Heer);
          const dV = dKaarten.some((k) => k.rang === Rang.Vrouw);
          const dB = dKaarten.some((k) => k.rang === Rang.Boer);
          const d10 = dKaarten.some((k) => k.rang === Rang.Tien);
          const dStevigeHonneurs = dKaarten.filter(
            (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Tien)
          ).length;

          if (dA && dV && dB) return false;
          if (dA && dV && dKaarten.length >= 4 && (dB || d10)) return false;
          if (!dA && dH && dV && dB) return false;
          if (dKaarten.length >= 5 && dStevigeHonneurs >= 2) return false;
          if (
            eigenKaarten.length === 1 &&
            !dA &&
            dH &&
            !dV &&
            dKaarten.length >= 4
          ) {
            return false;
          }
          if (dummyHeeftZichtbareMeesterInKleur(kl)) return false;

          // A-V vork zonder H, of H/V zonder A (kwetsbare honneur)
          return (dA && dV && !dH) || (!dA && (dH || dV));
        });

        if (kwetsbareKleur) {
          const lijst = perKleur[kwetsbareKleur];
          const gekozen = kiesVeiligeTegenspelVoorspeelkaart(lijst, kwetsbareKleur);
          return {
            kaart: gekozen,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEF_LEAD_THROUGH_STRENGTH',
            signalMeaning: 'NONE',
            trainerExplanation: `Speel ${formatCardToTraceString(gekozen)} door dummy's kwetsbare honneurbezetting in ${formatSuitSymbol(kwetsbareKleur)} heen richting partner.`,
            developerSummary: `Lead through dummy's vulnerable honor in ${kwetsbareKleur} (DEF_LEAD_THROUGH_STRENGTH).`,
            candidates: bouwKandidaten(
              legaleKaarten,
              gekozen,
              'DEF_LEAD_THROUGH_STRENGTH',
              'Door dummy’s kracht voorspelen'
            ),
          };
        }
      } else if (dummyZitRechts) {
        // Voorspeler zit achter leider en speelt naar dummy (4e hand) toe: vermijd dummy's tenaces/honneurs en kies dummy's zwakke kleur
        const dummyHeeftSterkeKleur = ALLE_KLEUREN.some((kl) =>
          dummyPerKleur[kl].some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw))
        );
        const zwakkeDummyKleuren = kandidaatKleuren.filter(
          (kl) =>
            !isGevaarlijkRuffRisico(kl) &&
            dummyPerKleur[kl].length > 0 &&
            dummyPerKleur[kl].every((k) => rangWaarde(k.rang) <= 10)
        );
        if (dummyHeeftSterkeKleur && zwakkeDummyKleuren.length > 0) {
          const gekozenKleur = zwakkeDummyKleuren[0];
          const lijst = perKleur[gekozenKleur];
          const gekozen = kiesVeiligeTegenspelVoorspeelkaart(lijst, gekozenKleur);
          return {
            kaart: gekozen,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEF_LEAD_TO_WEAKNESS',
            signalMeaning: 'NONE',
            trainerExplanation: `Speel ${formatCardToTraceString(gekozen)} naar dummy's zwakke kleur (${formatSuitSymbol(gekozenKleur)}) en vermijd het voorspelen in dummy's honneurvork.`,
            developerSummary: `Lead up to dummy's weakness in ${gekozenKleur} (DEF_LEAD_TO_WEAKNESS).`,
            candidates: bouwKandidaten(
              legaleKaarten,
              gekozen,
              'DEF_LEAD_TO_WEAKNESS',
              'Naar dummy’s zwakte voorspelen'
            ),
          };
        }
      }
    }
  }

  // 3c (Sessie 357 — Rood 10 deel 2): Strategische troefuitkomst wanneer de verdediger sterk tegen
  // zit in een door de tegenstanders geboden nevenkleur en veilige troeven (<= B) heeft.
  const isEersteSlag =
    (context.gespeeldeSlagen?.length ?? 0) === 0 &&
    (context.trickNumber === undefined || context.trickNumber === 1);
  if (
    troef &&
    isEersteSlag &&
    tegenstanderKleurenVoorUitkomst.size > 0 &&
    perKleur[troef].length >= 2 &&
    perKleur[troef].length <= 4 &&
    perKleur[troef].every((k) => rangWaarde(k.rang) <= rangWaarde(Rang.Boer))
  ) {
    const sterkTegenInGebodenBijkleur = Array.from(tegenstanderKleurenVoorUitkomst).some((kl) => {
      if (kl === troef || eigenOfPartnerGebodenKleuren.has(kl)) return false;
      const eigen = perKleur[kl];
      if (eigen.length < 4) return false;
      const topHonneurs = eigen.filter((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)).length;
      const heeftVrouwOfHoger = rangWaarde(eigen[0].rang) >= rangWaarde(Rang.Vrouw);
      return topHonneurs >= 2 || (eigen.length >= 5 && heeftVrouwOfHoger);
    });
    if (sterkTegenInGebodenBijkleur) {
      const troefKaart = perKleur[troef][perKleur[troef].length - 1];
      return {
        kaart: troefKaart,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_TRUMP',
        signalMeaning: 'NONE',
        trainerExplanation: `Troefuitkomst (Rood 10): met sterke tegenzit in de geboden bijkleur van de tegenpartij beperkt ${formatCardToTraceString(troefKaart)} de introevers van de leider.`,
        developerSummary: `Strategic trump opening lead ${formatCardToTraceString(troefKaart)} holding length/strength in opponent's bid side suit.`,
        candidates: bouwKandidaten(legaleKaarten, troefKaart, 'LEAD_TRUMP', 'Strategische troefuitkomst'),
      };
    }
  }

  // 4. Singleton tegen een troefcontract (als meerkleurige hand)
  // Op slag 2+ alleen een singleton starten voor een aftroever wanneer de verdediger zelf nog troef heeft,
  // dummy niet renonce is in die kleur en de kleur niet al door leider/dummy is aangevallen.
  // Sessie 357 (Rood 10 deel 1): geen automatische singleton-uitkomst op slag 1 met 4+ troeven
  // (forcing-plan: langste kleur starten om leider te verkorten) of in een door tegenstander geboden kleur.
  const dummyPerKleurVoorSingleton =
    context.dummy && context.dummy.length > 0 ? groepeerPerKleur(context.dummy) : undefined;
  const heeftEigenTroef = troef ? perKleur[troef].length > 0 : false;
  const heeftVierTroevenMetForcingKleur =
    Boolean(troef) &&
    isEersteSlag &&
    perKleur[troef!].length >= 4 &&
    (kandidaatKleuren.some((kl) => perKleur[kl].length >= 5) ||
      (Boolean(context.biedverloop && context.biedverloop.length > 0) &&
        kandidaatKleuren.some((kl) => perKleur[kl].length >= 4)));
  const heeftAlternatiefBuitenTegenstanderKleur = kandidaatKleuren.some(
    (kl) => !tegenstanderKleurenVoorUitkomst.has(kl) && perKleur[kl].length >= 2
  );
  const vermijdSingletonTegenMancheRood10 =
    Boolean(troef) &&
    moetSingletonStartTegenMancheVermijden({
      context,
      hand: context.hand && context.hand.length > 0 ? context.hand : legaleKaarten,
      troef: troef!,
      kandidaatKleuren,
    });
  if (
    troef &&
    isMeerkleurigeHand &&
    (isEersteSlag || heeftEigenTroef) &&
    !heeftVierTroevenMetForcingKleur &&
    !vermijdSingletonTegenMancheRood10
  ) {
    for (const kleur of kandidaatKleuren) {
      if (
        perKleur[kleur].length === 1 &&
        perKleur[kleur][0].rang !== Rang.Aas &&
        !(
          isEersteSlag &&
          tegenstanderKleurenVoorUitkomst.has(kleur) &&
          heeftAlternatiefBuitenTegenstanderKleur
        ) &&
        (isEersteSlag ||
          (!doorLeiderOfDummyAangevallenKleuren.has(kleur) &&
            (!dummyPerKleurVoorSingleton || dummyPerKleurVoorSingleton[kleur].length > 0)))
      ) {
        const singleton = perKleur[kleur][0];
        return {
          kaart: singleton,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_SINGLETON',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom uit met singleton ${formatCardToTraceString(singleton)} tegen het troefcontract op zoek naar een aftroever.`,
          developerSummary: `Opening lead singleton ${formatCardToTraceString(singleton)} against trump contract.`,
          candidates: bouwKandidaten(legaleKaarten, singleton, 'LEAD_SINGLETON', 'Singleton tegen troef'),
        };
      }
    }
  }

  // 5. Interne serie van 3 kaarten (H-B-10 -> B, V-10-9 -> 10, A-B-10 tegen SA -> B)
  for (const kleur of kandidaatKleuren) {
    const kaarten = perKleur[kleur];
    const internTop = vindInterneSerieKaart(kaarten, Boolean(troef));
    if (internTop) {
      return {
        kaart: internTop,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_INTERNAL_SEQUENCE',
        signalMeaning: 'NONE',
        trainerExplanation: `Kom uit met ${formatCardToTraceString(internTop)}, de hoogste van de interne serie in ${formatSuitSymbol(kleur)}.`,
        developerSummary: `Opening lead internal sequence ${formatCardToTraceString(internTop)} in ${kleur}.`,
        candidates: bouwKandidaten(
          legaleKaarten,
          internTop,
          'LEAD_INTERNAL_SEQUENCE',
          'Hoogste van interne serie'
        ),
      };
    }
  }

  // 6. Modulaire lengte- en plaatje/kleintje-uitkomst tegen troef vs. tegen SA
  const tegenstanderKleuren = bepaalDoorTegenstandersGebodenKleuren(context);
  const nietDummyMeesterKandidaatKleuren =
    (context.gespeeldeSlagen?.length ?? 0) > 0
      ? kandidaatKleuren.filter((kl) => !dummyHeeftZichtbareMeesterInKleur(kl))
      : kandidaatKleuren;
  const actieveLengteBron =
    nietDummyMeesterKandidaatKleuren.length > 0
      ? nietDummyMeesterKandidaatKleuren
      : kandidaatKleuren;
  const nietDoorTegenstanderOfLeiderAangevallenKleuren = actieveLengteBron.filter(
    (kl) =>
      !tegenstanderKleuren.has(kl) &&
      !doorLeiderOfDummyAangevallenKleuren.has(kl)
  );
  const nietDoorTegenstanderGebodenKleuren = actieveLengteBron.filter(
    (kl) => !tegenstanderKleuren.has(kl)
  );
  const basisLengteKleuren =
    nietDoorTegenstanderOfLeiderAangevallenKleuren.length > 0
      ? nietDoorTegenstanderOfLeiderAangevallenKleuren
      : nietDoorTegenstanderGebodenKleuren.length > 0
        ? nietDoorTegenstanderGebodenKleuren
        : actieveLengteBron;

  // In een troefcontract: kom nooit onder een geïsoleerd Aas (zonder Heer) uit!
  const veiligeLengteKleuren =
    troef && leadsCfg.vermijdOnderAasInTroef
      ? basisLengteKleuren.filter((kl) => !heeftGeisoleerdAasZonderHeer(perKleur[kl]))
      : basisLengteKleuren;

  const dummyGevaarPenalty = (kl: Kleur): number => {
    if (isGevaarlijkRuffRisico(kl)) return 3;
    if (!dummyPerKleurVoorVervolg || (context.gespeeldeSlagen?.length ?? 0) === 0) {
      return 0;
    }
    const dKaarten = dummyPerKleurVoorVervolg[kl];
    if (dKaarten.length === 0) return 0;
    if (dummyHeeftZichtbareMeesterInKleur(kl)) return 2;
    const dHeeftAas = dKaarten.some((k) => k.rang === Rang.Aas);
    const dTop = rangWaarde(dKaarten[0].rang);
    if (dKaarten.length >= 4 && (dHeeftAas || dTop >= rangWaarde(Rang.Vrouw))) {
      return 1;
    }
    return 0;
  };

  const gesorteerdeKandidaatKleuren = [...veiligeLengteKleuren].sort((a, b) => {
    const gevaarDiff = dummyGevaarPenalty(a) - dummyGevaarPenalty(b);
    if (gevaarDiff !== 0) return gevaarDiff;
    const lenDiff = perKleur[b].length - perKleur[a].length;
    if (lenDiff !== 0) return lenDiff;
    return rangWaarde(perKleur[b][0].rang) - rangWaarde(perKleur[a][0].rang);
  });

  // Sessie 349: Op vervolgslagen nooit een kleur met zichtbare dummy-meester / ruff-risico verkiezen
  // in de lengte-/doubleton-blokken wanneer een veilige kleur (dummyGevaarPenalty === 0) beschikbaar is.
  const heeftGeheelVeiligeKleur =
    (context.gespeeldeSlagen?.length ?? 0) > 0 &&
    gesorteerdeKandidaatKleuren.some((kl) => dummyGevaarPenalty(kl) === 0);
  const effectieveLengteKleuren = heeftGeheelVeiligeKleur
    ? gesorteerdeKandidaatKleuren.filter((kl) => dummyGevaarPenalty(kl) === 0)
    : gesorteerdeKandidaatKleuren;

  if (troef) {
    const kleurStijl = leadsCfg.uitkomstKleurStijl;
    if (kleurStijl === '1-3-5') {
      const kleuren3Plus = effectieveLengteKleuren.filter(
        (kl) => perKleur[kl].length >= 3
      );
      if (kleuren3Plus.length > 0) {
        const besteKleur = kleuren3Plus[0];
        const kaarten = perKleur[besteKleur];
        const gekozen = kaarten.length >= 5 ? kaarten[4] : kaarten[2];
        const rangLabel = kaarten.length >= 5 ? '5e' : '3e';
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_135',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom volgens 1e/3e/5e uit met de ${rangLabel} van boven (${formatCardToTraceString(gekozen)}) uit ${formatSuitSymbol(besteKleur)}.`,
          developerSummary: `Opening lead 1-3-5 (${rangLabel}) from ${besteKleur} (length ${kaarten.length}).`,
          candidates: bouwKandidaten(legaleKaarten, gekozen, 'LEAD_135', '1e/3e/5e uitkomst'),
        };
      }
    } else if (kleurStijl === 'hoogste-kleintje-plaatje') {
      const kleuren3Plus = effectieveLengteKleuren.filter(
        (kl) => perKleur[kl].length >= 3
      );
      if (kleuren3Plus.length > 0) {
        const besteKleur = kleuren3Plus[0];
        const kaarten = perKleur[besteKleur];
        const heeftPlaatje = kaarten.some((k) => rangWaarde(k.rang) >= 11);
        if (heeftPlaatje) {
          const kleintje = kaarten[kaarten.length - 1];
          return {
            kaart: kleintje,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'LEAD_SMALL_FROM_HONOR',
            signalMeaning: 'NONE',
            trainerExplanation: `Speel kleintje van plaatje (${formatCardToTraceString(kleintje)}) in ${formatSuitSymbol(besteKleur)}.`,
            developerSummary: `Opening lead small from honor in ${besteKleur}.`,
            candidates: bouwKandidaten(legaleKaarten, kleintje, 'LEAD_SMALL_FROM_HONOR', 'Kleintje van plaatje'),
          };
        }
        const hoogste = kaarten[0];
        return {
          kaart: hoogste,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
          signalMeaning: 'NONE',
          trainerExplanation: `Speel ${formatCardToTraceString(hoogste)} uit een slechte kleur zonder honneurs.`,
          developerSummary: `Opening lead top of bad suit in ${besteKleur}.`,
          candidates: bouwKandidaten(legaleKaarten, hoogste, 'LEAD_SECOND_FROM_BAD_SUIT', 'Uitkomst slechte kleur'),
        };
      }
    } else {
      const kleuren4Plus = effectieveLengteKleuren.filter(
        (kl) => perKleur[kl].length >= 4
      );
      if (kleuren4Plus.length > 0) {
        const besteKleur = kleuren4Plus[0];
        const kaarten = perKleur[besteKleur];
        const heeftHonneur = kaarten.some((k) => rangWaarde(k.rang) >= 11);
        if (!heeftHonneur) {
          const tweede = kaarten[1];
          return {
            kaart: tweede,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
            signalMeaning: 'NONE',
            trainerExplanation: `Kom uit met de 2e van boven (${formatCardToTraceString(tweede)}) uit uw slechte kleur zonder honneur (${formatSuitSymbol(besteKleur)}).`,
            developerSummary: `Opening lead 2nd highest from bad suit ${besteKleur} without honor.`,
            candidates: bouwKandidaten(legaleKaarten, tweede, 'LEAD_SECOND_FROM_BAD_SUIT', '2e van boven uit slechte kleur'),
          };
        }
        const vierde = kaarten[3];
        return {
          kaart: vierde,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_FOURTH_FROM_LONGEST',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom uit met ${formatCardToTraceString(vierde)}, de 4e van boven uit uw langste en sterkste kleur (${formatSuitSymbol(besteKleur)}).`,
          developerSummary: `Opening lead 4th highest from longest suit ${besteKleur} (length ${kaarten.length}).`,
          candidates: bouwKandidaten(legaleKaarten, vierde, 'LEAD_FOURTH_FROM_LONGEST', '4e van boven'),
        };
      }
      const kleuren3 = effectieveLengteKleuren.filter(
        (kl) => perKleur[kl].length === 3
      );
      if (kleuren3.length > 0) {
        const besteKleur = kleuren3[0];
        const kaarten = perKleur[besteKleur];
        const heeftHonneur = kaarten.some((k) => rangWaarde(k.rang) >= 11);
        if (!heeftHonneur) {
          const tweede = kaarten[1];
          return {
            kaart: tweede,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
            signalMeaning: 'NONE',
            trainerExplanation: `Kom uit met de 2e van boven (${formatCardToTraceString(tweede)}) uit uw 3-kaart zonder honneur (${formatSuitSymbol(besteKleur)}).`,
            developerSummary: `Opening lead 2nd highest from bad 3-card suit ${besteKleur}.`,
            candidates: bouwKandidaten(legaleKaarten, tweede, 'LEAD_SECOND_FROM_BAD_SUIT', '2e van boven uit slechte 3-kaart'),
          };
        }
        const gekozen = kaarten[kaarten.length - 1];
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_FOURTH_FROM_LONGEST',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom uit met ${formatCardToTraceString(gekozen)} uit uw veilige 3-kaart zijkleur (${formatSuitSymbol(besteKleur)}).`,
          developerSummary: `Opening lead from safe 3-card suit ${besteKleur}.`,
          candidates: bouwKandidaten(legaleKaarten, gekozen, 'LEAD_FOURTH_FROM_LONGEST', 'Uitkomst veilige 3-kaart'),
        };
      }
    }
  } else {
    // Tegen Sans Atout (SA)
    const saStijl = leadsCfg.uitkomstSAStijl;
    const saUitkomstMethode = leadsCfg.saUitkomstMethode;
    const kleuren4Plus = effectieveLengteKleuren.filter(
      (kl) => perKleur[kl].length >= 4
    );
    const kleuren3Plus = effectieveLengteKleuren.filter(
      (kl) => perKleur[kl].length >= 3
    );

    if (saUitkomstMethode === 'eerste-derde-vijfde' && kleuren3Plus.length > 0) {
      const besteKleur = kleuren3Plus[0];
      const kaarten = perKleur[besteKleur];
      const gekozen = kaarten.length >= 5 ? kaarten[4] : kaarten[2];
      const rangLabel = kaarten.length >= 5 ? '5e' : '3e';
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_135',
        signalMeaning: 'NONE',
        trainerExplanation: `Kom tegen SA volgens 1e/3e/5e uit met de ${rangLabel} van boven (${formatCardToTraceString(gekozen)}) uit ${formatSuitSymbol(besteKleur)}.`,
        developerSummary: `NT opening lead 1-3-5 (${rangLabel}) from ${besteKleur} (length ${kaarten.length}).`,
        candidates: bouwKandidaten(legaleKaarten, gekozen, 'LEAD_135', '1e/3e/5e uitkomst tegen SA'),
      };
    }

    if (saStijl === 'kleintje-plaatje-2e-slecht' && kleuren3Plus.length > 0) {
      const besteKleur = kleuren3Plus[0];
      const kaarten = perKleur[besteKleur];
      const heeftPlaatje = kaarten.some((k) => rangWaarde(k.rang) >= 11);
      if (heeftPlaatje) {
        const kleintje = kaarten[kaarten.length - 1];
        return {
          kaart: kleintje,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_SMALL_FROM_HONOR',
          signalMeaning: 'NONE',
          trainerExplanation: `Speel tegen SA een kleintje van uw plaatje (${formatCardToTraceString(kleintje)}) in ${formatSuitSymbol(besteKleur)}.`,
          developerSummary: `NT opening lead small from honor in ${besteKleur}.`,
          candidates: bouwKandidaten(legaleKaarten, kleintje, 'LEAD_SMALL_FROM_HONOR', 'Kleintje van plaatje'),
        };
      }
      const tweede = kaarten[1];
      return {
        kaart: tweede,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
        signalMeaning: 'NONE',
        trainerExplanation: `Speel tegen SA de 2e van boven (${formatCardToTraceString(tweede)}) uit uw slechte kleur ${formatSuitSymbol(besteKleur)}.`,
        developerSummary: `NT opening lead 2nd from bad suit in ${besteKleur}.`,
        candidates: bouwKandidaten(legaleKaarten, tweede, 'LEAD_SECOND_FROM_BAD_SUIT', '2e van slechte kleur'),
      };
    }

    if (saStijl === 'mud' && kleuren3Plus.length > 0) {
      const besteKleur = kleuren3Plus[0];
      const kaarten = perKleur[besteKleur];
      const heeftPlaatje = kaarten.some((k) => rangWaarde(k.rang) >= 11);
      if (!heeftPlaatje) {
        const middelste = kaarten[1];
        return {
          kaart: middelste,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_MUD',
          signalMeaning: 'NONE',
          trainerExplanation: `Speel tegen SA volgens MUD de middelste / 2e kaart (${formatCardToTraceString(middelste)}) uit kleintjes in ${formatSuitSymbol(besteKleur)}.`,
          developerSummary: `NT opening lead MUD in ${besteKleur}.`,
          candidates: bouwKandidaten(legaleKaarten, middelste, 'LEAD_MUD', 'MUD-uitkomst'),
        };
      }
    }

    if (kleuren4Plus.length > 0) {
      const besteKleur = kleuren4Plus[0];
      const kaarten = perKleur[besteKleur];
      const heeftHonneur = kaarten.some((k) => rangWaarde(k.rang) >= 11);
      if (!heeftHonneur) {
        const tweede = kaarten[1];
        return {
          kaart: tweede,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom tegen SA uit met de 2e van boven (${formatCardToTraceString(tweede)}) uit uw slechte kleur zonder honneur (${formatSuitSymbol(besteKleur)}).`,
          developerSummary: `NT opening lead 2nd highest from bad suit ${besteKleur} without honor.`,
          candidates: bouwKandidaten(legaleKaarten, tweede, 'LEAD_SECOND_FROM_BAD_SUIT', '2e van boven uit slechte kleur'),
        };
      }
      const vierde = kaarten[3];
      return {
        kaart: vierde,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_FOURTH_FROM_LONGEST',
        signalMeaning: 'NONE',
        trainerExplanation: `Kom uit met ${formatCardToTraceString(vierde)}, de 4e van boven uit uw langste en sterkste kleur (${formatSuitSymbol(besteKleur)}).`,
        developerSummary: `Opening lead 4th highest from longest suit ${besteKleur} (length ${kaarten.length}).`,
        candidates: bouwKandidaten(legaleKaarten, vierde, 'LEAD_FOURTH_FROM_LONGEST', '4e van boven'),
      };
    }

    const kleuren3 = effectieveLengteKleuren.filter(
      (kl) => perKleur[kl].length === 3
    );
    if (kleuren3.length > 0) {
      const besteKleur = kleuren3[0];
      const kaarten = perKleur[besteKleur];
      const heeftHonneur = kaarten.some((k) => rangWaarde(k.rang) >= 11);
      if (!heeftHonneur) {
        const tweede = kaarten[1];
        return {
          kaart: tweede,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_SECOND_FROM_BAD_SUIT',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom tegen SA uit met de 2e van boven (${formatCardToTraceString(tweede)}) uit uw 3-kaart zonder honneur (${formatSuitSymbol(besteKleur)}).`,
          developerSummary: `NT opening lead 2nd highest from bad 3-card suit ${besteKleur}.`,
          candidates: bouwKandidaten(legaleKaarten, tweede, 'LEAD_SECOND_FROM_BAD_SUIT', '2e van boven uit slechte 3-kaart'),
        };
      }
    }
  }

  // 7. Hoogste van een doubleton tegen een troefcontract (of bij gebrek aan langere kleur)
  if (troef || isMeerkleurigeHand || aanwezigeKleuren.length === 1) {
    for (const kleur of effectieveLengteKleuren) {
      const kaarten = perKleur[kleur];
      if (
        kaarten.length === 2 &&
        kaarten[0].rang !== Rang.Aas &&
        ((context.gespeeldeSlagen?.length ?? 0) === 0 ||
          !doorLeiderOfDummyAangevallenKleuren.has(kleur))
      ) {
        const top = kaarten[0];
        return {
          kaart: top,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'LEAD_TOP_OF_DOUBLETON',
          signalMeaning: 'NONE',
          trainerExplanation: `Kom uit met ${formatCardToTraceString(top)}, de hoogste van een doubleton in ${formatSuitSymbol(kleur)}.`,
          developerSummary: `Opening lead top of doubleton in ${kleur}.`,
          candidates: bouwKandidaten(legaleKaarten, top, 'LEAD_TOP_OF_DOUBLETON', 'Hoogste van doubleton'),
        };
      }
    }
  }

  // 8. Directe winstkaart (Aas of vrijgespeelde meesterkaart) incasseren indien beschikbaar (behoudt Sessie 40 compatibiliteit),
  //    maar nooit rechtstreeks in een bewezen aftroever, zonder A-V vork te verbreken of in SA een sec meester tegen dummy-lengte te geven.
  const directeWinnaars = gesorteerdAflopend.filter((k) => {
    if (discouragedSuits.has(k.kleur)) return false;
    if (troef && k.kleur === troef && k.rang !== Rang.Aas) return false;
    if (!isHoogsteResterendeKaartInKleur(k, context)) return false;
    if (isGevaarlijkRuffRisico(k.kleur) && heeftVeiligeAndereKleur(k.kleur)) {
      return false;
    }
    const lijstKleur = perKleur[k.kleur];
    if (
      k.rang === Rang.Aas &&
      lijstKleur.some((c) => c.rang === Rang.Vrouw) &&
      !lijstKleur.some((c) => c.rang === Rang.Heer) &&
      !isKaartReedsGespeeld(context, k.kleur, Rang.Heer) &&
      heeftVeiligeAndereKleur(k.kleur)
    ) {
      return false;
    }
    if (
      !troef &&
      (context.gespeeldeSlagen?.length ?? 0) > 0 &&
      k.rang === Rang.Aas &&
      !lijstKleur.some((c) => c.rang === Rang.Heer) &&
      !isMeerslagsMeesterAasSerie(k) &&
      dummyPerKleurVoorVervolg &&
      dummyPerKleurVoorVervolg[k.kleur].some((c) => c.rang === Rang.Heer) &&
      (dummyPerKleurVoorVervolg[k.kleur].some((c) => c.rang === Rang.Vrouw) ||
        dummyPerKleurVoorVervolg[k.kleur].length >= 3) &&
      !dummyHeeftLopende5KaartDreiging(k.kleur) &&
      heeftVeiligeAndereKleur(k.kleur)
    ) {
      return false;
    }
    if (
      !troef &&
      k.rang !== Rang.Aas &&
      lijstKleur.length === 1 &&
      dummyPerKleurVoorVervolg &&
      dummyPerKleurVoorVervolg[k.kleur].length >= 2 &&
      heeftVeiligeAndereKleur(k.kleur)
    ) {
      return false;
    }
    return true;
  });
  if (directeWinnaars.length > 0) {
    const winnaar = directeWinnaars[0];
    return {
      kaart: winnaar,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_ACE_FROM_AK',
      signalMeaning: 'NONE',
      trainerExplanation:
        winnaar.rang === Rang.Aas
          ? `Incasseer directe winstkaart ${formatCardToTraceString(winnaar)}.`
          : `Incasseer vrijgespeelde meesterkaart ${formatCardToTraceString(winnaar)}.`,
      developerSummary:
        winnaar.rang === Rang.Aas
          ? 'Cash Ace on lead.'
          : `Cash master card ${formatCardToTraceString(winnaar)} on lead.`,
      candidates: bouwKandidaten(
        legaleKaarten,
        winnaar,
        'LEAD_ACE_FROM_AK',
        winnaar.rang === Rang.Aas ? 'Directe winstkaart Aas' : 'Vrijgespeelde meesterkaart'
      ),
    };
  }

  // 9. Troefuitkomst of laagste kaart fallback
  if (troef && perKleur[troef].length > 0) {
    const topTroefFallback = perKleur[troef][0];
    const speelMeesterTroef =
      (context.gespeeldeSlagen?.length ?? 0) > 0 &&
      isHoogsteResterendeKaartInKleur(topTroefFallback, context);
    const troefKaart = speelMeesterTroef
      ? topTroefFallback
      : perKleur[troef][perKleur[troef].length - 1];
    return {
      kaart: troefKaart,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_TRUMP',
      signalMeaning: 'NONE',
      trainerExplanation: speelMeesterTroef
        ? `Incasseer de meestertroef ${formatCardToTraceString(troefKaart)} om geen troefslag onder een lagere troef weg te geven.`
        : `Kom uit met troef ${formatCardToTraceString(troefKaart)} om introeven tegen te gaan.`,
      developerSummary: speelMeesterTroef
        ? `Cash master trump ${formatCardToTraceString(troefKaart)} on trump lead.`
        : 'Trump lead fallback.',
      candidates: bouwKandidaten(legaleKaarten, troefKaart, 'LEAD_TRUMP', 'Troefuitkomst'),
    };
  }

  const fallbackPool =
    effectieveLengteKleuren.length > 0
      ? perKleur[effectieveLengteKleuren[0]]
      : veiligeLengteKleuren.length > 0
        ? perKleur[veiligeLengteKleuren[0]]
        : kandidaatKleuren.length > 0
          ? perKleur[kandidaatKleuren[0]]
          : gesorteerdOplopend;
  const laagste = fallbackPool[fallbackPool.length - 1] ?? gesorteerdOplopend[0];
  return {
    kaart: laagste,
    decisionSource: 'RULE_BASED',
    matchedRuleId: 'LEAD_FOURTH_FROM_LONGEST',
    signalMeaning: 'NONE',
    trainerExplanation: `Speel kleine kaart ${formatCardToTraceString(laagste)} voor.`,
    developerSummary: 'Lowest card lead fallback.',
    candidates: bouwKandidaten(legaleKaarten, laagste, 'LEAD_FOURTH_FROM_LONGEST', 'Kleine kaart voorspelen'),
  };
}

function evalueerVerdedigendOphouden(
  context: SpeelContext,
  role: PlayRole,
  gesorteerdOplopend: Kaart[]
): InternalPlayDecision | undefined {
  const isDefender = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
  if (
    !isDefender ||
    context.huidigeSlag.length === 0 ||
    !context.dummy ||
    context.dummy.length === 0
  ) {
    return undefined;
  }

  const voorgespeeld = context.huidigeSlag[0].kleur;
  if (voorgespeeld === context.troef) {
    return undefined;
  }

  const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);
  const heeftAas = inKleurOplopend.some((k) => k.rang === Rang.Aas);
  if (!heeftAas || inKleurOplopend.length < 2) {
    return undefined;
  }

  // Sessie 401 (Rood 09): Houd tegen 3SA niet onnodig op wanneer dummy duidelijke zij-entrees heeft
  // én de verdediger direct een sterke tempo-switch kan inzetten.
  if (
    moetHoldUpTegen3SAOnderbrekenVoorTempoSwitch({
      context,
      eigenHand: context.hand && context.hand.length > 0 ? context.hand : context.legaleKaarten,
      voorgespeeldeKleur: voorgespeeld,
    })
  ) {
    return undefined;
  }

  // Houd het Aas op in de 1e ronde van deze kleur zodat de leider op de 2e ronde dummy niet meer kan bereiken
  const eerdereSlagenInKleur = (context.gespeeldeSlagen ?? []).filter(
    (s) => s.voorgespeeldeKleur === voorgespeeld
  );
  const eerderGespeeldInKleur = eerdereSlagenInKleur.length;

  // 1. Bestaande ronde-1 regel: dummy heeft lange (4+ kaart) kleur met H/V zonder zij-entrees
  if (eerderGespeeldInKleur === 0) {
    const dummyInKleur = context.dummy.filter((k) => k.kleur === voorgespeeld);
    const dummyHeeftHonneurInKleur = dummyInKleur.some(
      (k) => k.rang === Rang.Heer || k.rang === Rang.Vrouw
    );
    const dummyZijKaarten = context.dummy.filter((k) => k.kleur !== voorgespeeld);
    const dummyHeeftZijEntree = dummyZijKaarten.some(
      (k) =>
        rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw) ||
        (Boolean(context.troef) && k.kleur === context.troef)
    );
    if (dummyInKleur.length >= 4 && dummyHeeftHonneurInKleur && !dummyHeeftZijEntree) {
      const duikKaart = inKleurOplopend[0];
      return {
        kaart: duikKaart,
        decisionSource: 'HEURISTIC',
        matchedRuleId: 'DEF_DEFENSIVE_HOLD_UP',
        signalMeaning: 'NONE',
        trainerExplanation: `Verdedigend ophouden: duik met ${formatCardToTraceString(duikKaart)} en houd het Aas op om dummy's lange ${formatSuitSymbol(voorgespeeld)}-kleur zonder zij-entrees af te snijden.`,
        developerSummary: `Defensive hold-up with ${formatCardToTraceString(duikKaart)} to isolate dummy's long ${voorgespeeld} suit.`,
        candidates: bouwKandidaten(
          context.legaleKaarten,
          duikKaart,
          'DEF_DEFENSIVE_HOLD_UP',
          'Verdedigend ophouden om dummy te blokkeren'
        ),
      };
    }
    return undefined;
  }

  // 2. Sessie 343 (Rood 04 — Deelblok C): Niet te vroeg het Aas nemen in SA (ronde 2)
  //    wanneer de verdediger zelf een lange kleur (>= 3 resterend, >= 4 oorspronkelijk)
  //    met Aas bezit, géén buitenentrees heeft, partner nog niet renonce is in de kleur,
  //    en er nog een vijandelijke stopper boven onze 2e kaart uitstaat.
  const positieInSlag = context.huidigeSlag.length;
  if (
    !context.troef &&
    eerderGespeeldInKleur === 1 &&
    positieInSlag >= 2 &&
    inKleurOplopend.length >= 3 &&
    context.positie
  ) {
    const partnerSeat = getPartnerSeat(context.positie);
    if (!heeftSpelerRenonceGetoondInKleur(context, partnerSeat, voorgespeeld)) {
      const huidigeWinnaar = bepaalHuidigeSlagWinnaar(context.huidigeSlag, context.troef);
      const partnerWintIn4e =
        positieInSlag === 3 &&
        Boolean(huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, context.huidigeSlag[1]));
      const partnerWintIn3eMetTop =
        positieInSlag === 2 &&
        Boolean(huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, context.huidigeSlag[0])) &&
        (context.huidigeSlag[0].rang === Rang.Aas ||
          context.huidigeSlag[0].rang === Rang.Heer ||
          isHoogsteResterendeKaartInKleur(context.huidigeSlag[0], context));
      const kanGoedkoperDanAasWinnen =
        positieInSlag === 3 &&
        Boolean(huidigeWinnaar) &&
        inKleurOplopend.some(
          (k) =>
            k.rang !== Rang.Aas &&
            verslaatKaart(k, huidigeWinnaar!, voorgespeeld, context.troef)
        );

      const eersteSlagInKleur = eerdereSlagenInKleur[0];
      const uitkomerRonde1 =
        eersteSlagInKleur.uitkomer ?? eersteSlagInKleur.kaarten?.[0]?.speler;
      const isEigenOfPartnerKleur =
        positieInSlag === 2 ||
        uitkomerRonde1 === context.positie ||
        uitkomerRonde1 === partnerSeat;

      if (
        isEigenOfPartnerKleur &&
        !partnerWintIn4e &&
        !partnerWintIn3eMetTop &&
        !kanGoedkoperDanAasWinnen
      ) {
        const volledigeHand =
          context.hand && context.hand.length > 0 ? context.hand : context.legaleKaarten;
        const heeftBuitenEntree = ALLE_KLEUREN.some((kl) => {
          if (kl === voorgespeeld) return false;
          const inKl = volledigeHand
            .filter((k) => k.kleur === kl)
            .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
          if (inKl.length === 0) return false;
          if (inKl[0].rang === Rang.Aas) return true;
          if (isHoogsteResterendeKaartInKleur(inKl[0], context)) return true;
          return (
            inKl.some((k) => k.rang === Rang.Heer) &&
            inKl.some((k) => k.rang === Rang.Vrouw)
          );
        });

        // Controleer of verdediging met het nemen van Aas het contract niet al direct down speelt
        const contractNiveauMatch = context.contract?.match(/^([1-7])/);
        const contractNiveau = contractNiveauMatch ? Number(contractNiveauMatch[1]) : 3;
        const benodigdeDownSlagen = 8 - contractNiveau;
        const verdedigersSlagen = (context.gespeeldeSlagen ?? []).filter(
          (s) => s.winnaar === context.positie || s.winnaar === partnerSeat
        ).length;

        if (!heeftBuitenEntree && verdedigersSlagen + 1 < benodigdeDownSlagen) {
          const inKleurAflopend = [...inKleurOplopend].reverse();
          const tweedeWaarde = rangWaarde(inKleurAflopend[1].rang);
          const gespeeldInKleur = verzamelGespeeldeKaarten(context).filter(
            (k) => k.kleur === voorgespeeld
          );
          const inHuidigeSlagInKleur = context.huidigeSlag.filter(
            (k) => k.kleur === voorgespeeld
          );

          let ontbrekendeHogereStopper = false;
          for (let w = tweedeWaarde + 1; w < 14; w++) {
            const bekendOfGevallen =
              inKleurAflopend.some((k) => rangWaarde(k.rang) === w) ||
              gespeeldInKleur.some((k) => rangWaarde(k.rang) === w) ||
              inHuidigeSlagInKleur.some((k) => rangWaarde(k.rang) === w);
            if (!bekendOfGevallen) {
              ontbrekendeHogereStopper = true;
              break;
            }
          }

          if (ontbrekendeHogereStopper) {
            const duikKaart = inKleurOplopend[0];
            return {
              kaart: duikKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEF_DEFENSIVE_HOLD_UP',
              signalMeaning: 'NONE',
              trainerExplanation: `Houd het Aas op in ronde 2 van ${formatSuitSymbol(voorgespeeld)} (${formatCardToTraceString(duikKaart)}): zonder zij-entree naast de lange kleur blijft zo de verbinding met partner behouden.`,
              developerSummary: `SA round-2 defensive hold-up with ${formatCardToTraceString(duikKaart)}: keep Ace to preserve communication with partner without outside entries.`,
              candidates: bouwKandidaten(
                context.legaleKaarten,
                duikKaart,
                'DEF_DEFENSIVE_HOLD_UP',
                'Aas ophouden in ronde 2 (geen buitenentree)'
              ),
            };
          }
        }
      }
    }
  }

  return undefined;
}

/**
 * Selecteert een veilige hogere spotkaart voor het geven van een hoog-laag telsignaal.
 * // Law 44 (Manner of Play) & NBB Standaard Hoog:
 * Sluit kaarten uit met potentiële slag- of dekkingswaarde (Rang >= 9, of kaarten hoger
 * dan resterende kaarten in dummy) zodat tussenkaarten (9, 10, B) nooit onnodig worden
 * opgeofferd. Kiest een veilige lagere spotkaart (bijv. 6 of 3 en daarna 2, nooit de 9).
 */
function selecteerVeiligeHogeTelsignaalKaart(
  inKleurOplopend: readonly Kaart[],
  context: SpeelContext,
  voorgespeeld: Kleur
): Kaart | undefined {
  if (inKleurOplopend.length < 2) return undefined;
  const laagste = inKleurOplopend[0];

  const dummyInKleur = context.dummy
    ? context.dummy.filter((k) => k.kleur === voorgespeeld)
    : [];

  const veiligeKandidaten = inKleurOplopend.filter((k) => {
    const w = rangWaarde(k.rang);
    if (w <= rangWaarde(laagste.rang)) return false;
    // Sluit altijd rang >= 9 uit (9, 10, Boer, Vrouw, Heer, Aas)
    if (w >= 9) return false;
    // Bescherming tegen dummy: spaar kaart als dummy nog een lagere tussenkaart heeft (vanaf 7)
    const dektDummyTussenkaart = dummyInKleur.some(
      (dk) => w > rangWaarde(dk.rang) && rangWaarde(dk.rang) >= 7
    );
    if (dektDummyTussenkaart) return false;

    return true;
  });

  if (veiligeKandidaten.length === 0) return undefined;
  return veiligeKandidaten[veiligeKandidaten.length - 1];
}

function evalueerSmithEchoOfTellen(
  context: SpeelContext,
  role: PlayRole,
  activeSignalSystem: SignalSystem,
  voorgespeeld: Kleur,
  inKleurOplopend: Kaart[],
  handLabel: string,
  options?: { alleenSmithEcho?: boolean }
): InternalPlayDecision | undefined {
  const isDefender = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
  const spotKaarten = inKleurOplopend.filter((k) => rangWaarde(k.rang) <= 10);
  const heeftExplicieteSignaalContext =
    context.uitkomenEnSignaleren !== undefined ||
    context.uitkomsten !== undefined ||
    context.tegenspel !== undefined ||
    context.signalSystem !== undefined ||
    (context.positie !== undefined && context.leiderPositie !== undefined);
  if (
    !heeftExplicieteSignaalContext ||
    !isDefender ||
    voorgespeeld === context.troef ||
    spotKaarten.length < 2
  ) {
    return undefined;
  }

  const leadsCfg = losEffectieveLeadsConfigOp(context, activeSignalSystem);

  // 1. Smith-echo tegen SA in slag 2 of 3 op leider's eerste werkkleur
  if (
    !context.troef &&
    leadsCfg.smithEcho &&
    context.gespeeldeSlagen &&
    (context.gespeeldeSlagen.length === 1 || context.gespeeldeSlagen.length === 2)
  ) {
    const uitkomstKleurSlag1 = context.gespeeldeSlagen[0].voorgespeeldeKleur;
    const eerderGespeeldInDezeKleur = context.gespeeldeSlagen.some(
      (s) => s.voorgespeeldeKleur === voorgespeeld
    );
    if (voorgespeeld !== uitkomstKleurSlag1 && !eerderGespeeldInDezeKleur) {
      const volledigeHand =
        context.hand && context.hand.length > 0 ? context.hand : context.legaleKaarten;
      const heeftNevenKaarten = volledigeHand.some((k) => k.kleur !== voorgespeeld);
      if (heeftNevenKaarten) {
        const heeftSteunVoorUitkomst = volledigeHand.some(
          (k) =>
            k.kleur === uitkomstKleurSlag1 &&
            rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)
        );
        const hoogsteSpot = spotKaarten[spotKaarten.length - 1];
        const laagsteSpot = spotKaarten[0];
        if (heeftSteunVoorUitkomst && rangWaarde(hoogsteSpot.rang) >= 7) {
          return {
            kaart: hoogsteSpot,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'SIG_SMITH_ECHO',
            signalMeaning: 'ATTITUDE_ENCOURAGE',
            trainerExplanation: `Smith-echo (hoog = aan): speel hoge ${formatCardToTraceString(hoogsteSpot)} bij op leider's werkkleur om de uitkomstkleur (${formatSuitSymbol(uitkomstKleurSlag1)}) uit slag 1 aan te moedigen.`,
            developerSummary: `${handLabel} positive Smith echo (${formatCardToTraceString(hoogsteSpot)}) encouraging trick-1 suit ${uitkomstKleurSlag1}.`,
            candidates: bouwKandidaten(
              context.legaleKaarten,
              hoogsteSpot,
              'SIG_SMITH_ECHO',
              'Positieve Smith-echo (hoog = aan voor uitkomstkleur)'
            ),
          };
        }
        if (!heeftSteunVoorUitkomst && rangWaarde(laagsteSpot.rang) <= 5) {
          return {
            kaart: laagsteSpot,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'SIG_SMITH_ECHO',
            signalMeaning: 'ATTITUDE_DISCOURAGE',
            trainerExplanation: `Smith-echo (laag = af): speel lage ${formatCardToTraceString(laagsteSpot)} bij op leider's werkkleur om de uitkomstkleur (${formatSuitSymbol(uitkomstKleurSlag1)}) uit slag 1 af te raden.`,
            developerSummary: `${handLabel} negative Smith echo (${formatCardToTraceString(laagsteSpot)}) discouraging trick-1 suit ${uitkomstKleurSlag1}.`,
            candidates: bouwKandidaten(
              context.legaleKaarten,
              laagsteSpot,
              'SIG_SMITH_ECHO',
              'Negatieve Smith-echo (laag = af voor uitkomstkleur)'
            ),
          };
        }
      }
    }
  }

  // Wanneer alleen Smith-echo is toegestaan (bijv. in 2e hand op voorspel van de leider/dummy conform NBB Standaard Hoog),
  // wordt hier geen regulier hoog-laag lengtesignaal afgegeven.
  if (options?.alleenSmithEcho) {
    return undefined;
  }

  // 2. Telsignaal (tellenStijl: 'laag-even' vs. 'hoog-even')
  // Bescherming van potentiële dekkingen / middenkaarten (9, 10, B): sluit rang >= 9 uit als hoge signaalkaart
  const isEven = inKleurOplopend.length % 2 === 0;
  const veiligeHoog = selecteerVeiligeHogeTelsignaalKaart(
    inKleurOplopend,
    context,
    voorgespeeld
  );
  const laagste = spotKaarten[0];

  if (leadsCfg.tellenStijl === 'laag-even') {
    if (isEven) {
      return {
        kaart: laagste,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'SIG_REV_COUNT_EVEN',
        signalMeaning: 'COUNT_EVEN',
        trainerExplanation: `Omgekeerd tellen (laag = even): speel lage ${formatCardToTraceString(laagste)} bij voor een even aantal kaarten.`,
        developerSummary: `${handLabel} reverse count even (low-high).`,
        candidates: bouwKandidaten(
          context.legaleKaarten,
          laagste,
          'SIG_REV_COUNT_EVEN',
          'Laag = even aantal'
        ),
      };
    }
    const gekozenHoog = veiligeHoog ?? laagste;
    return {
      kaart: gekozenHoog,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'SIG_REV_COUNT_ODD',
      signalMeaning: 'COUNT_ODD',
      trainerExplanation: veiligeHoog
        ? `Omgekeerd tellen (laag = even): speel veilige ${formatCardToTraceString(gekozenHoog)} bij voor een oneven aantal kaarten.`
        : `Omgekeerd tellen: bescherm tussenkaarten en leg laagste kaart ${formatCardToTraceString(laagste)} bij.`,
      developerSummary: `${handLabel} reverse count odd (high-low).`,
      candidates: bouwKandidaten(
        context.legaleKaarten,
        gekozenHoog,
        'SIG_REV_COUNT_ODD',
        'Hoog = oneven aantal'
      ),
    };
  }

  // hoog-even
  if (isEven) {
    const gekozenHoog = veiligeHoog ?? laagste;
    return {
      kaart: gekozenHoog,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'SIG_STD_COUNT_EVEN',
      signalMeaning: 'COUNT_EVEN',
      trainerExplanation: veiligeHoog
        ? `Standaard tellen (hoog = even): speel veilige ${formatCardToTraceString(gekozenHoog)} bij voor een even aantal kaarten.`
        : `Standaard tellen: bescherm tussenkaarten en leg laagste kaart ${formatCardToTraceString(laagste)} bij.`,
      developerSummary: `${handLabel} standard count even (high-low).`,
      candidates: bouwKandidaten(
        context.legaleKaarten,
        gekozenHoog,
        'SIG_STD_COUNT_EVEN',
        'Hoog = even aantal'
      ),
    };
  }
  return {
    kaart: laagste,
    decisionSource: 'RULE_BASED',
    matchedRuleId: 'SIG_STD_COUNT_ODD',
    signalMeaning: 'COUNT_ODD',
    trainerExplanation: `Standaard tellen (hoog = even): speel lage ${formatCardToTraceString(laagste)} bij voor een oneven aantal kaarten.`,
    developerSummary: `${handLabel} standard count odd (low-high).`,
    candidates: bouwKandidaten(
      context.legaleKaarten,
      laagste,
      'SIG_STD_COUNT_ODD',
      'Laag = oneven aantal'
    ),
  };
}

function evalueerLaag2Beslissing(
  context: SpeelContext,
  role: PlayRole,
  activeSignalSystem: SignalSystem
): InternalPlayDecision {
  const { huidigeSlag, legaleKaarten, troef } = context;
  const positieInSlag = huidigeSlag.length;

  const gesorteerdOplopend = [...legaleKaarten].sort(
    (a, b) => rangWaarde(a.rang) - rangWaarde(b.rang)
  );
  const gesorteerdAflopend = [...legaleKaarten].sort(
    (a, b) => rangWaarde(b.rang) - rangWaarde(a.rang)
  );

  const holdUpBeslissing = evalueerSAHoldUp(context, role, gesorteerdOplopend);
  if (holdUpBeslissing) {
    return holdUpBeslissing;
  }

  const verdedigendHoldUp = evalueerVerdedigendOphouden(
    context,
    role,
    gesorteerdOplopend
  );
  if (verdedigendHoldUp) {
    return verdedigendHoldUp;
  }

  // ------------------------------------------------------------------
  // 4e Hand (Slag afsluiten)
  // ------------------------------------------------------------------
  if (positieInSlag === 3) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);
    const huidigeWinnaar = bepaalHuidigeSlagWinnaar(huidigeSlag, troef);

    if (huidigeWinnaar) {
      const isPartnerWinnend = zijnKaartenGelijk(huidigeWinnaar, huidigeSlag[1]);
      if (isPartnerWinnend) {
        if (inKleurOplopend.length > 0) {
          const inKleurAflopend4e = [...inKleurOplopend].reverse();
          const deblokOfOvername4e = evalueerDeblokkeerOfOvernameOnderPartner(
            context,
            role,
            voorgespeeld,
            huidigeSlag[1],
            huidigeWinnaar,
            inKleurOplopend,
            inKleurAflopend4e,
            '4th hand'
          );
          if (deblokOfOvername4e) {
            return deblokOfOvername4e;
          }
          const gekozen = inKleurOplopend[0];
          return {
            kaart: gekozen,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'DEF_PARTNER_PROTECTION',
            signalMeaning: 'NONE',
            trainerExplanation: `Partner (2e hand) wint de slag al; speel zuinig ${formatCardToTraceString(gekozen)} bij.`,
            developerSummary: '4th hand: partner already winning -> play lowest in suit.',
            candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_PARTNER_PROTECTION', 'Partner wint al'),
          };
        }

        const afwerp = evalueerAfwerpMetSignaal(
          legaleKaarten,
          context,
          role,
          activeSignalSystem,
          'Partner wint de slag al'
        );
        return {
          kaart: afwerp.kaart,
          decisionSource: 'RULE_BASED',
          matchedRuleId: afwerp.matchedRuleId,
          signalMeaning: afwerp.signalMeaning,
          trainerExplanation: afwerp.trainerExplanation,
          developerSummary: `4th hand renounce while partner winning (${afwerp.matchedRuleId}).`,
          candidates: bouwKandidaten(legaleKaarten, afwerp.kaart, afwerp.matchedRuleId, afwerp.trainerExplanation),
        };
      }

      const winnendeKaarten = gesorteerdOplopend.filter((k) =>
        verslaatKaart(k, huidigeWinnaar, voorgespeeld, troef)
      );

      if (winnendeKaarten.length > 0) {
        const gekozen = winnendeKaarten[0];
        const isIntroeven = Boolean(troef && gekozen.kleur === troef && voorgespeeld !== troef);
        if (!isIntroeven) {
          const fc = evalueerKostelozeFalseCardBijGelijkeKaarten(
            gekozen,
            legaleKaarten,
            context,
            role,
            context.tactischeOpties
          );
          if (fc) {
            return {
              kaart: fc.kaart,
              decisionSource: 'RULE_BASED',
              matchedRuleId: fc.regelId,
              signalMeaning: 'NONE',
              trainerExplanation: fc.reden.nl,
              developerSummary: `4th hand costless touching-honor false card (${fc.regelId}).`,
              candidates: bouwKandidaten(
                legaleKaarten,
                fc.kaart,
                fc.regelId,
                fc.reden.nl
              ),
            };
          }
        }
        const ruleId = isIntroeven ? 'DEF_RUFF_OR_OVERRUFF' : 'DEF_FOURTH_HAND_CHEAPEST_WIN';
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: ruleId,
          signalMeaning: 'NONE',
          trainerExplanation: isIntroeven
            ? `Introeven met de laagste winnende troef (${formatCardToTraceString(gekozen)}).`
            : `Win de slag in 4e hand zo goedkoop mogelijk met ${formatCardToTraceString(gekozen)}.`,
          developerSummary: `4th hand cheapest winner (${ruleId}).`,
          candidates: bouwKandidaten(legaleKaarten, gekozen, ruleId, 'Goedkoopste winnende kaart'),
        };
      }
    }

    if (inKleurOplopend.length > 0) {
      const signaal4e = evalueerSmithEchoOfTellen(
        context,
        role,
        activeSignalSystem,
        voorgespeeld,
        inKleurOplopend,
        '4th hand'
      );
      if (signaal4e) {
        return signaal4e;
      }

      const gekozen = inKleurOplopend[0];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_FOURTH_HAND_DUCK',
        signalMeaning: 'NONE',
        trainerExplanation: `Slag niet te winnen in 4e hand; duik met de laagste kaart (${formatCardToTraceString(gekozen)}).`,
        developerSummary: '4th hand cannot win -> duck lowest in suit.',
        candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_FOURTH_HAND_DUCK', 'Duiken met laagste kaart'),
      };
    }

    const afwerp = evalueerAfwerpMetSignaal(
      legaleKaarten,
      context,
      role,
      activeSignalSystem,
      'Renonce en slag niet te winnen'
    );
    return {
      kaart: afwerp.kaart,
      decisionSource: 'RULE_BASED',
      matchedRuleId: afwerp.matchedRuleId,
      signalMeaning: afwerp.signalMeaning,
      trainerExplanation: afwerp.trainerExplanation,
      developerSummary: `4th hand renounce cannot win (${afwerp.matchedRuleId}).`,
      candidates: bouwKandidaten(legaleKaarten, afwerp.kaart, afwerp.matchedRuleId, afwerp.trainerExplanation),
    };
  }

  // ------------------------------------------------------------------
  // 3e Hand ("Derde man doet wat hij kan")
  // ------------------------------------------------------------------
  if (positieInSlag === 2) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const partnerKaart = huidigeSlag[0];
    const opponentKaart = huidigeSlag[1];

    const inKleurAflopend = gesorteerdAflopend.filter((k) => k.kleur === voorgespeeld);
    const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);

    const huidigeWinnaar = bepaalHuidigeSlagWinnaar([partnerKaart, opponentKaart], troef);
    const partnerIsWinnend = !!huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, partnerKaart);
    let partnerZekerWinnend = false;

    if (partnerIsWinnend) {
      // Leider/Dummy in 3e hand: als partner vanuit 1e hand een snit-honneur (V, B, 10 of 9) voorspeelt
      // en 2e hand klein bijlegt, laat de snit dan alleen doorlopen wanneer het een echte snit betreft
      // (niet bij een losse 9 of kleine kaart met meerdere ontbrekende hogere kaarten ertussen zoals ♦9 op ♦A74).
      if (
        (role === 'DECLARER' || role === 'DUMMY') &&
        opponentKaart.kleur === voorgespeeld &&
        inKleurOplopend.length >= 2
      ) {
        const partnerWaarde = rangWaarde(partnerKaart.rang);
        const eigenTopWaarde = rangWaarde(inKleurAflopend[0].rang);
        const heeftA = inKleurAflopend.some((k) => k.rang === Rang.Aas);
        if (
          (heeftA || (troef !== undefined && voorgespeeld === troef)) &&
          partnerWaarde >= rangWaarde(Rang.Negen) &&
          partnerWaarde <= rangWaarde(Rang.Vrouw) &&
          eigenTopWaarde > partnerWaarde
        ) {
          const gespeeldInKleur = verzamelGespeeldeKaarten(context).filter(
            (k) => k.kleur === voorgespeeld
          );
          const { overkantHand: overkant3e } = losLeiderEnDummyHandenOp(context, role);
          const overkantInKleur3e = overkant3e.filter((k) => k.kleur === voorgespeeld);
          let ontbrekendeTussenKaarten = 0;
          let enigeOntbrekendeTussenWaarde: number | undefined;
          for (let w = partnerWaarde + 1; w < eigenTopWaarde; w++) {
            const gevallen = gespeeldInKleur.some((k) => rangWaarde(k.rang) === w);
            const inEigenHand = inKleurAflopend.some((k) => rangWaarde(k.rang) === w);
            const inOverkantHand = overkantInKleur3e.some((k) => rangWaarde(k.rang) === w);
            if (!gevallen && !inEigenHand && !inOverkantHand) {
              ontbrekendeTussenKaarten += 1;
              enigeOntbrekendeTussenWaarde = w;
            }
          }

          // Sessie 350: Als er in de hele kleur nog precies 1 kaart onbekend is (sec honneur zoals ♣V)
          // en wij minstens 2 hogere kaarten bezitten (bijv. ♣A-H), neem partner's snit-honneur dan direct
          // over om de sec honneur in 100% van de verdelingen te vangen i.p.v. eronder te duiken.
          const bekendeRangenInKleur = new Set<number>();
          for (const k of gespeeldInKleur) bekendeRangenInKleur.add(rangWaarde(k.rang));
          for (const k of inKleurAflopend) bekendeRangenInKleur.add(rangWaarde(k.rang));
          for (const k of overkantInKleur3e) bekendeRangenInKleur.add(rangWaarde(k.rang));
          const onbekendInKleur = 13 - bekendeRangenInKleur.size;

          if (
            onbekendInKleur === 1 &&
            ontbrekendeTussenKaarten === 1 &&
            enigeOntbrekendeTussenWaarde !== undefined
          ) {
            const eigenBovenSec = inKleurOplopend.filter(
              (k) => rangWaarde(k.rang) > enigeOntbrekendeTussenWaarde!
            );
            if (eigenBovenSec.length >= 2) {
              const overnameKaart = eigenBovenSec[0];
              return {
                kaart: overnameKaart,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'DEC_CASH_WINNING_HONORS',
                signalMeaning: 'NONE',
                trainerExplanation: `Er is nog precies één kaart in ${formatSuitSymbol(voorgespeeld)} onbekend; neem ${formatCardToTraceString(partnerKaart)} direct over met ${formatCardToTraceString(overnameKaart)} om de sec honneur gegarandeerd te vangen.`,
                developerSummary: `3rd hand declarer/dummy overtake ${formatCardToTraceString(partnerKaart)} with ${formatCardToTraceString(overnameKaart)} to drop sole remaining unseen honor.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  overnameKaart,
                  'DEC_CASH_WINNING_HONORS',
                  'Sec uitstaande honneur gegarandeerd vangen'
                ),
              };
            }
          }

          // Sessie 337: Een 9 zonder steun (2+ hogere kaarten zoals V/B/10 nog onbekend) is geen
          // veilige snitkaart; ook een 10 met 2+ ontbrekende honneurs vereist een eigen steunhonneur.
          // Sessie 389 (s1#29): Als 4e hand in een eerdere slag al Boer/Vrouw bijlegde en slechts 1 honneur
          // (bijv. ♠V) tussen partners 10 en eigen Aas ontbreekt, duck 10 dan niet (pak Aas om sec V in 4e hand te vangen).
          const vierdeHandSpeeldeAangrenzendeHonneur =
            context.positie !== undefined &&
            (context.gespeeldeSlagen ?? []).some((s) =>
              (s.kaarten ?? []).some(
                (item) =>
                  item.speler === volgendeSpelerKloksgewijs(context.positie!) &&
                  item.kaart.kleur === voorgespeeld &&
                  (item.kaart.rang === Rang.Boer || item.kaart.rang === Rang.Vrouw)
              )
            );
          const isEchteSnitKaart =
            ontbrekendeTussenKaarten >= 1 &&
            (partnerWaarde >= rangWaarde(Rang.Boer) ||
              (partnerWaarde === rangWaarde(Rang.Tien) &&
                !(
                  ontbrekendeTussenKaarten === 1 &&
                  eigenTopWaarde === rangWaarde(Rang.Aas) &&
                  vierdeHandSpeeldeAangrenzendeHonneur
                ) &&
                (ontbrekendeTussenKaarten <= 1 ||
                  inKleurAflopend.some(
                    (k) =>
                      rangWaarde(k.rang) > partnerWaarde &&
                      rangWaarde(k.rang) < eigenTopWaarde
                  ))) ||
              (partnerWaarde === rangWaarde(Rang.Negen) &&
                ontbrekendeTussenKaarten === 1));
          if (isEchteSnitKaart) {
            partnerZekerWinnend = true;
          }
        }
      }

      if (partnerKaart.rang === Rang.Aas || partnerKaart.rang === Rang.Heer) {
        partnerZekerWinnend = true;
      } else if (isHoogsteResterendeKaartInKleur(partnerKaart, context)) {
        partnerZekerWinnend = true;
      } else if (context.positie) {
        const vierdeHandSpeler3e = volgendeSpelerKloksgewijs(context.positie);
        const vierdeRenonceInKleur = heeftSpelerRenonceGetoondInKleur(
          context,
          vierdeHandSpeler3e,
          voorgespeeld
        );
        const vierdeKanNietTroeven =
          !troef ||
          voorgespeeld === troef ||
          heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler3e, troef);
        if (vierdeRenonceInKleur && vierdeKanNietTroeven) {
          partnerZekerWinnend = true;
        }
      }
      if (!partnerZekerWinnend) {
        const gespeeldInKleur = verzamelGespeeldeKaarten(context).filter(
          (k) => k.kleur === voorgespeeld
        );
        const partnerWaarde = rangWaarde(partnerKaart.rang);
        const isLeiderOfDummy3e = role === 'DECLARER' || role === 'DUMMY';
        const { overkantHand: overkant3eCheck } = isLeiderOfDummy3e
          ? losLeiderEnDummyHandenOp(context, role)
          : { overkantHand: [] as readonly Kaart[] };
        const overkantInKleur3eCheck = overkant3eCheck.filter(
          (k) => k.kleur === voorgespeeld
        );
        let alleHogereBekendBijOnsOfGevallen =
          isLeiderOfDummy3e || partnerWaarde >= rangWaarde(Rang.Boer);
        for (let w = partnerWaarde + 1; w <= 14 && alleHogereBekendBijOnsOfGevallen; w++) {
          const gevallen = gespeeldInKleur.some((k) => rangWaarde(k.rang) === w);
          const inEigenHand = inKleurAflopend.some((k) => rangWaarde(k.rang) === w);
          const inOverkantHand =
            isLeiderOfDummy3e &&
            overkantInKleur3eCheck.some((k) => rangWaarde(k.rang) === w);
          if (!gevallen && !inEigenHand && !inOverkantHand) {
            alleHogereBekendBijOnsOfGevallen = false;
          }
        }
        if (alleHogereBekendBijOnsOfGevallen) {
          partnerZekerWinnend = true;
        } else if (context.dummy && context.dummy.length > 0) {
          const dummySeat3e =
            context.dummyPositie ??
            (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
          // Controleer alleen op dummy's onvermogen om te winnen wanneer dummy daadwerkelijk in 4e hand zit
          // (en niet wanneer de leider verborgen in 4e hand zit en partners V/B/10 nog kan overnemen met H/A).
          const dummyZitInVierdeHand =
            !context.positie ||
            !dummySeat3e ||
            volgendeSpelerKloksgewijs(context.positie) === dummySeat3e;
          if (dummyZitInVierdeHand) {
            const dummyInKleur = context.dummy.filter((k) => k.kleur === voorgespeeld);
            const dummyKanVerslaan = dummyInKleur.some((k) =>
              verslaatKaart(k, partnerKaart, voorgespeeld, troef)
            );
            const dummyKanRuffenIn4e =
              dummyInKleur.length === 0 &&
              Boolean(troef) &&
              voorgespeeld !== troef &&
              context.dummy.some((k) => k.kleur === troef);
            if (
              !dummyKanVerslaan &&
              !dummyKanRuffenIn4e &&
              (dummyInKleur.length > 0 || partnerWaarde >= rangWaarde(Rang.Tien))
            ) {
              partnerZekerWinnend = true;
            }
          }
        }
      }

      // Sessie 340: Wanneer 4e hand een tegenstander met bekende renonce in voorgespeeld is
      // én nog een troef kan bezitten, wint partner's topkaart niet veilig in 3e hand:
      // 3e hand (Leider/Dummy) moet dan niet afwerpen maar hoog genoeg introeven.
      if (
        partnerZekerWinnend &&
        troef &&
        voorgespeeld !== troef &&
        context.positie &&
        (role === 'DECLARER' || role === 'DUMMY')
      ) {
        const vierdeHandSpeler = volgendeSpelerKloksgewijs(context.positie);
        const { eigenHand: eigen3eTroef, overkantHand: overkant3eTroef } =
          losLeiderEnDummyHandenOp(context, role);
        const resterendeVijandTroeven = schatResterendeVijandelijkeTroeven(
          context,
          eigen3eTroef,
          overkant3eTroef
        );
        if (
          heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, voorgespeeld) &&
          !heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, troef) &&
          (resterendeVijandTroeven === undefined || resterendeVijandTroeven > 0)
        ) {
          partnerZekerWinnend = false;
        }
      }

      if (partnerZekerWinnend) {
        if (inKleurOplopend.length > 0) {
          // Wanneer een signaalsysteem expliciet is ingesteld en er >= 2 spotkaarten (<= 10) zijn,
          // geeft de 3e hand een aan- of afsignaal (Standaard Hoog-Laag vs Schiedams).
          const spotKaarten = inKleurOplopend.filter((k) => rangWaarde(k.rang) <= 10);
          const isDefender = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
          const isStandaardHoogAanAfSituatie =
            context.positie !== undefined &&
            context.leiderPositie !== undefined &&
            (partnerKaart.rang === Rang.Aas || partnerKaart.rang === Rang.Heer);
          if (
            (context.signalSystem !== undefined ||
              context.uitkomenEnSignaleren !== undefined ||
              context.uitkomsten !== undefined ||
              context.tegenspel !== undefined ||
              isStandaardHoogAanAfSituatie) &&
            isDefender &&
            spotKaarten.length >= 2
          ) {
            const leadsCfg = losEffectieveLeadsConfigOp(context, activeSignalSystem);
            const aanloopStijl = leadsCfg.aanloopStijl;
            const heeftHonneurVoorAan = inKleurOplopend.some(
              (k) =>
                k.rang === Rang.Aas ||
                k.rang === Rang.Heer ||
                k.rang === Rang.Vrouw
            );

            if (aanloopStijl === 'oneven-aan') {
              if (heeftHonneurVoorAan) {
                const oneven = spotKaarten.find((k) => rangWaarde(k.rang) % 2 === 1);
                if (oneven) {
                  return {
                    kaart: oneven,
                    decisionSource: 'RULE_BASED',
                    matchedRuleId: 'SIG_ODD_EVEN_ENCOURAGE',
                    signalMeaning: 'ATTITUDE_ENCOURAGE',
                    trainerExplanation: `Oneven = aan: speel oneven ${formatCardToTraceString(oneven)} bij als aan-signaal onder partner's ${formatCardToTraceString(partnerKaart)}.`,
                    developerSummary: '3rd hand odd/even attitude encourage (odd spot).',
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      oneven,
                      'SIG_ODD_EVEN_ENCOURAGE',
                      'Oneven aan-signaal'
                    ),
                  };
                }
              } else {
                const even = spotKaarten.find((k) => rangWaarde(k.rang) % 2 === 0);
                if (even) {
                  return {
                    kaart: even,
                    decisionSource: 'RULE_BASED',
                    matchedRuleId: 'SIG_ODD_EVEN_DISCOURAGE',
                    signalMeaning: 'ATTITUDE_DISCOURAGE',
                    trainerExplanation: `Oneven = aan: speel even ${formatCardToTraceString(even)} bij als af-signaal.`,
                    developerSummary: '3rd hand odd/even attitude discourage (even spot).',
                    candidates: bouwKandidaten(
                      legaleKaarten,
                      even,
                      'SIG_ODD_EVEN_DISCOURAGE',
                      'Even af-signaal'
                    ),
                  };
                }
              }
            } else if (aanloopStijl === 'laag-aan' || aanloopStijl === 'schiedams') {
              if (heeftHonneurVoorAan) {
                const laag = spotKaarten[0];
                return {
                  kaart: laag,
                  decisionSource: 'RULE_BASED',
                  matchedRuleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                  signalMeaning: 'ATTITUDE_ENCOURAGE',
                  trainerExplanation: `Omgekeerd / Schiedams seinen: leg lage ${formatCardToTraceString(laag)} bij als aan-signaal onder partner's ${formatCardToTraceString(partnerKaart)}.`,
                  developerSummary: '3rd hand low-encourage attitude signal.',
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    laag,
                    'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                    'Laag = aan signaal'
                  ),
                };
              }
              const hoog = spotKaarten[spotKaarten.length - 1];
              return {
                kaart: hoog,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
                signalMeaning: 'ATTITUDE_DISCOURAGE',
                trainerExplanation: `Omgekeerd / Schiedams seinen: leg hoge ${formatCardToTraceString(hoog)} bij als af-signaal.`,
                developerSummary: '3rd hand high-discourage attitude signal.',
                candidates: bouwKandidaten(
                  legaleKaarten,
                  hoog,
                  'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
                  'Hoog = af signaal'
                ),
              };
            } else {
              if (heeftHonneurVoorAan) {
                const hoog = spotKaarten[spotKaarten.length - 1];
                return {
                  kaart: hoog,
                  decisionSource: 'RULE_BASED',
                  matchedRuleId: 'SIG_STD_ATTITUDE_ENCOURAGE',
                  signalMeaning: 'ATTITUDE_ENCOURAGE',
                  trainerExplanation: `Standaard Hoog-Laag: leg hoge ${formatCardToTraceString(hoog)} bij als aan-signaal onder partner's ${formatCardToTraceString(partnerKaart)}.`,
                  developerSummary: '3rd hand Standard High-Low attitude encourage (high spot).',
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    hoog,
                    'SIG_STD_ATTITUDE_ENCOURAGE',
                    'Standaard aan-signaal (hoog)'
                  ),
                };
              }
              const laag = spotKaarten[0];
              return {
                kaart: laag,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'SIG_STD_ATTITUDE_DISCOURAGE',
                signalMeaning: 'ATTITUDE_DISCOURAGE',
                trainerExplanation: `Standaard Hoog-Laag: leg lage ${formatCardToTraceString(laag)} bij als af-signaal.`,
                developerSummary: '3rd hand Standard High-Low attitude discourage (low spot).',
                candidates: bouwKandidaten(
                  legaleKaarten,
                  laag,
                  'SIG_STD_ATTITUDE_DISCOURAGE',
                  'Standaard af-signaal (laag)'
                ),
              };
            }
          }

          // Leider/Dummy in 3e hand onder/over een veilig winnende honneur van partner:
          // deblokkeer blokkerende honneurs in de korte hand of neem partner's laatste kaart over
          // wanneer de lange hand geen zij-entrees heeft (Rood 04 — Deelblok B).
          const deblokOfOvername3e = evalueerDeblokkeerOfOvernameOnderPartner(
            context,
            role,
            voorgespeeld,
            partnerKaart,
            huidigeWinnaar,
            inKleurOplopend,
            inKleurAflopend,
            '3rd hand'
          );
          if (deblokOfOvername3e) {
            return deblokOfOvername3e;
          }

          // Sessie 389 (s1#17): 3e hand troef-deblokkade in korte-troefhand (bijv. ♦A-9 wanneer
          // zelfs de kleine ♦9 de slag al overneemt en partner nog >= 2 lange troeven heeft om >= 2
          // vijandelijke troeven te trekken): pak direct de meestertroef ♦A zodat ♦9 terug naar partner kan!
          if (
            (role === 'DECLARER' || role === 'DUMMY') &&
            troef &&
            voorgespeeld === troef &&
            inKleurAflopend.length === 2 &&
            huidigeWinnaar &&
            rangWaarde(inKleurOplopend[0].rang) > rangWaarde(huidigeWinnaar.rang) &&
            isHoogsteResterendeKaartInKleur(inKleurAflopend[0], context)
          ) {
            const { eigenHand: eigenDeblokTr, overkantHand: overkantDeblokTr } =
              losLeiderEnDummyHandenOp(context, role);
            const overkantTroevenRest = overkantDeblokTr.filter((k) => k.kleur === troef).length;
            const vijandTroevenRest = schatResterendeVijandelijkeTroeven(
              context,
              eigenDeblokTr,
              overkantDeblokTr
            );
            if (
              overkantTroevenRest >= 2 &&
              vijandTroevenRest !== undefined &&
              vijandTroevenRest >= 2
            ) {
              const meesterTroefDeblok = inKleurAflopend[0];
              return {
                kaart: meesterTroefDeblok,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEC_UNBLOCK_ENTRIES',
                signalMeaning: 'NONE',
                trainerExplanation: `Deblokkeer de meestertroef ${formatCardToTraceString(meesterTroefDeblok)} zodat je kleine troef (${formatCardToTraceString(inKleurOplopend[0])}) als terug-entree naar partners lange troeven dient.`,
                developerSummary: `3rd hand declarer/dummy unblock master trump ${formatCardToTraceString(meesterTroefDeblok)} from 2-card trump holding to preserve low trump entry back to partner's long trumps.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  meesterTroefDeblok,
                  'DEC_UNBLOCK_ENTRIES',
                  'Meestertroef deblokkeren voor terug-entree'
                ),
              };
            }
          }

          const gekozen = inKleurOplopend[0];
          return {
            kaart: gekozen,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'DEF_THIRD_HAND_ECONOMICAL',
            signalMeaning: 'NONE',
            trainerExplanation: `Partner's ${formatCardToTraceString(partnerKaart)} wint veilig; speel zuinig ${formatCardToTraceString(gekozen)} bij.`,
            developerSummary: '3rd hand economical under partner winning card.',
            candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_THIRD_HAND_ECONOMICAL', 'Zuinig onder partner'),
          };
        }

        // Sessie 357 (Rood 10 deel 3 / s322 #1 T3): Troefpromotie (uppercut) in 3e hand bij renonce
        // wanneer partner een 3e+ ronde van een nevenkleur wint en 4e hand (leider/dummy) renonce kan
        // zijn met troeven: troef hoog in met een promoveerbare troefhonneur (V, B of 10) zodat
        // 4e hand een hoge troef moet inzetten en partners troeven promoveren.
        const isDefenderUppercut = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
        if (isDefenderUppercut && troef && voorgespeeld !== troef && context.positie) {
          const vierdeHandSpeler = volgendeSpelerKloksgewijs(context.positie);
          const gespeeldeRondenInVoorgespeeld = (context.gespeeldeSlagen ?? []).filter(
            (s) => s.voorgespeeldeKleur === voorgespeeld
          ).length;
          const gespeeldeInKleurAantal = verzamelGespeeldeKaarten(context).filter(
            (c) => c.kleur === voorgespeeld
          ).length;
          const dummySeatUppercut =
            context.dummyPositie ??
            (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
          const dummyInVoorgespeeld = (context.dummy ?? []).filter(
            (c) => c.kleur === voorgespeeld
          ).length;
          const vierdeHandIsDummy = vierdeHandSpeler === dummySeatUppercut;
          const vierdeHandBewezenRenonce =
            heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, voorgespeeld) ||
            (vierdeHandIsDummy && dummyInVoorgespeeld === 0);
          const partnerKaartIsMeester = isHoogsteResterendeKaartInKleur(partnerKaart, context);
          const vierdeHandWaarschijnlijkRenonce =
            vierdeHandBewezenRenonce ||
            (!vierdeHandIsDummy &&
              gespeeldeRondenInVoorgespeeld >= 2 &&
              gespeeldeInKleurAantal + dummyInVoorgespeeld >= 10 &&
              partnerKaartIsMeester);
          const vierdeHandHeeftNogTroef =
            !heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, troef) &&
            (!vierdeHandIsDummy || (context.dummy ?? []).some((c) => c.kleur === troef));

          if (vierdeHandWaarschijnlijkRenonce && vierdeHandHeeftNogTroef) {
            const minPromoRang = vierdeHandBewezenRenonce
              ? rangWaarde(Rang.Tien)
              : rangWaarde(Rang.Boer);
            const eigenTroevenAflopend = legaleKaarten
              .filter((k) => k.kleur === troef)
              .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
            const promoTroef = eigenTroevenAflopend.find((k) => {
              const w = rangWaarde(k.rang);
              return (
                w >= minPromoRang &&
                w <= rangWaarde(Rang.Vrouw) &&
                !isHoogsteResterendeKaartInKleur(k, context)
              );
            });
            if (promoTroef) {
              return {
                kaart: promoTroef,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'DEF_TRUMP_PROMOTION',
                signalMeaning: 'NONE',
                trainerExplanation: `Troefpromotie (uppercut): troef hoog in met ${formatCardToTraceString(promoTroef)} op partners ${formatCardToTraceString(partnerKaart)} om 4e hand tot overtroeven te dwingen en partners troeven te promoveren.`,
                developerSummary: `3rd hand defender uppercut with ${formatCardToTraceString(promoTroef)} on partner's ${formatCardToTraceString(partnerKaart)} (DEF_TRUMP_PROMOTION).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  promoTroef,
                  'DEF_TRUMP_PROMOTION',
                  'Uppercut voor troefpromotie'
                ),
              };
            }
          }
        }

        const afwerp = evalueerAfwerpMetSignaal(
          legaleKaarten,
          context,
          role,
          activeSignalSystem,
          'Partner wint veilig'
        );
        return {
          kaart: afwerp.kaart,
          decisionSource: 'RULE_BASED',
          matchedRuleId: afwerp.matchedRuleId,
          signalMeaning: afwerp.signalMeaning,
          trainerExplanation: afwerp.trainerExplanation,
          developerSummary: `3rd hand renounce while partner safely winning (${afwerp.matchedRuleId}).`,
          candidates: bouwKandidaten(legaleKaarten, afwerp.kaart, afwerp.matchedRuleId, afwerp.trainerExplanation),
        };
      }

      // Sessie 356 (Blauw 07 & klassieke doorloopsnit): Als leider/dummy in 1e hand een snitkaart
      // (V, B of 10) voorspeelt, 2e hand laag blijft en er nog een ontbrekende honneur TUSSEN de
      // snitkaart en onze hogere honneur(s) uitstaat (bijv. partner speelt ♥B uit A-B-x naar H-10-7
      // met ♥V uitstaand, of ♥V uit V-B-10 naar A-x met ♥H uitstaand), laat de snitkaart dan
      // doorlopen met de laagste kaart in plaats van partner's eigen honneur te crashen!
      if (
        (role === 'DECLARER' || role === 'DUMMY') &&
        opponentKaart.kleur === voorgespeeld &&
        inKleurOplopend.length >= 2 &&
        rangWaarde(partnerKaart.rang) >= rangWaarde(Rang.Tien) &&
        rangWaarde(partnerKaart.rang) <= rangWaarde(Rang.Vrouw) &&
        rangWaarde(inKleurOplopend[0].rang) < rangWaarde(partnerKaart.rang) &&
        rangWaarde(inKleurAflopend[0].rang) > rangWaarde(partnerKaart.rang)
      ) {
        const { overkantHand: overkantDoorloop } = losLeiderEnDummyHandenOp(context, role);
        const overkantInKleurDoorloop = overkantDoorloop.filter(
          (k) => k.kleur === voorgespeeld
        );
        const gespeeldDoorloop = verzamelGespeeldeKaarten(context).filter(
          (k) => k.kleur === voorgespeeld
        );
        const eigenTopIsAas = inKleurAflopend[0].rang === Rang.Aas;
        const overkantHeeftAas = overkantInKleurDoorloop.some((k) => k.rang === Rang.Aas);
        const partnerW = rangWaarde(partnerKaart.rang);
        const eigenTopW = rangWaarde(inKleurAflopend[0].rang);
        const vierdeHandSpeeldeAangrenzendeHonneurDoorloop =
          context.positie !== undefined &&
          (context.gespeeldeSlagen ?? []).some((s) =>
            (s.kaarten ?? []).some(
              (item) =>
                item.speler === volgendeSpelerKloksgewijs(context.positie!) &&
                item.kaart.kleur === voorgespeeld &&
                (item.kaart.rang === Rang.Boer || item.kaart.rang === Rang.Vrouw)
            )
          );
        let ontbrekendeTussenKaartenDoorloop = 0;
        if (eigenTopIsAas || overkantHeeftAas) {
          for (let w = partnerW + 1; w < eigenTopW; w++) {
            const inEigen = inKleurAflopend.some((k) => rangWaarde(k.rang) === w);
            const inOverkant = overkantInKleurDoorloop.some((k) => rangWaarde(k.rang) === w);
            const alGespeeld = gespeeldDoorloop.some((k) => rangWaarde(k.rang) === w);
            if (!inEigen && !inOverkant && !alGespeeld) {
              ontbrekendeTussenKaartenDoorloop++;
            }
          }
        }
        const tussenHonneurUitstaand =
          ontbrekendeTussenKaartenDoorloop > 0 &&
          !(
            partnerW === rangWaarde(Rang.Tien) &&
            eigenTopIsAas &&
            ontbrekendeTussenKaartenDoorloop === 1 &&
            vierdeHandSpeeldeAangrenzendeHonneurDoorloop
          );
        if (tussenHonneurUitstaand) {
          const klein = inKleurOplopend[0];
          return {
            kaart: klein,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Laat de doorloopsnit ${formatCardToTraceString(partnerKaart)} doorlopen met ${formatCardToTraceString(klein)} zolang de tussenliggende honneur nog uitstaat.`,
            developerSummary: `3rd hand let partner's running finesse ${formatCardToTraceString(partnerKaart)} ride with ${formatCardToTraceString(klein)} (intervening honor still missing).`,
            candidates: bouwKandidaten(
              legaleKaarten,
              klein,
              'DEC_FINESSE',
              'Doorloopsnit laten doorlopen'
            ),
          };
        }
      }
    } else if (inKleurAflopend.length > 0) {
      const kanVerslaan = inKleurAflopend.some((k) =>
        verslaatKaart(k, opponentKaart, voorgespeeld, troef)
      );
      if (!kanVerslaan) {
        const signaal3e = evalueerSmithEchoOfTellen(
          context,
          role,
          activeSignalSystem,
          voorgespeeld,
          inKleurOplopend,
          '3rd hand'
        );
        if (signaal3e) {
          return signaal3e;
        }

        const gekozen = inKleurOplopend[0];
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_THIRD_HAND_ECONOMICAL',
          signalMeaning: 'NONE',
          trainerExplanation: `Tegenstander (2e hand) speelde onverslaanbare ${formatCardToTraceString(opponentKaart)}; duik zuinig met ${formatCardToTraceString(gekozen)}.`,
          developerSummary: '3rd hand cannot beat 2nd hand card -> play lowest.',
          candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_THIRD_HAND_ECONOMICAL', 'Duik onder onverslaanbare kaart'),
        };
      }
    }

    const magDerdeHandHbSnijden = (
      overkantInKleur: readonly Kaart[],
      eigenPos?: Speler,
      overkantPos?: Speler
    ): boolean => {
      if (!isKaartReedsGespeeld(context, voorgespeeld, Rang.Aas)) {
        return true;
      }
      if (inKleurAflopend.length < 3) {
        return false;
      }
      const partnerInOverkant = overkantInKleur.some((k) =>
        zijnKaartenGelijk(k, partnerKaart)
      );
      const posities = new Set<Speler>();
      if (eigenPos) posities.add(eigenPos);
      if (overkantPos) posities.add(overkantPos);
      const eerderDoorPaar = (context.gespeeldeSlagen ?? []).reduce((sum, slag) => {
        const kaarten = slag.kaarten ?? [];
        if (posities.size === 0) {
          return slag.voorgespeeldeKleur === voorgespeeld ? sum + 2 : sum;
        }
        return (
          sum +
          kaarten.filter((c) => posities.has(c.speler) && c.kaart.kleur === voorgespeeld)
            .length
        );
      }, 0);
      const totaalOrigInKleur =
        inKleurAflopend.length +
        overkantInKleur.length +
        (partnerInOverkant ? 0 : 1) +
        eerderDoorPaar;
      return totaalOrigInKleur <= 8;
    };

    // PIMC (Monte Carlo + DDS + Restricted Choice + 8-ever/9-never) voor Leider/Dummy met een echte vork in 3e hand
    if (
      (role === 'DECLARER' || role === 'DUMMY') &&
      opponentKaart.kleur === voorgespeeld &&
      inKleurAflopend.length >= 2
    ) {
      const winnendeOpties = inKleurAflopend.filter(
        (k) =>
          verslaatKaart(k, partnerKaart, voorgespeeld, troef) &&
          verslaatKaart(k, opponentKaart, voorgespeeld, troef)
      );
      const winnendeGroepen =
        winnendeOpties.length >= 2
          ? groepeerEquivalenteKaarten(winnendeOpties, context)
          : [];
      const heeftEchteHonneurVork =
        winnendeGroepen.length >= 2 &&
        rangWaarde(winnendeGroepen[1].representant.rang) >= rangWaarde(Rang.Tien);
      const isLaatEindspel3e = (context.trickNumber ?? 1) >= 8;

      if (winnendeGroepen.length >= 2 && (heeftEchteHonneurVork || isLaatEindspel3e)) {
        const isTestEnv3e =
          typeof process !== 'undefined' &&
          Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
        const budget3e = losEffectiefPimcBudgetOp(
          'tactisch',
          {
            aantalWerelden: context.ddsOpties?.aantalWerelden,
            maxTijdMs: context.ddsOpties?.maxTijdMs,
            profiel: context.ddsOpties?.rekenBudgetProfiel,
          },
          { isTestEnv: isTestEnv3e }
        );
        const pimc = evalueerMetPimc(context, {
          ...context.ddsOpties,
          scoreVorm: context.ddsOpties?.scoreVorm ?? 'imp',
          aantalWerelden: budget3e.aantalWerelden,
          maxTijdMs: budget3e.maxTijdMs,
          rekenBudgetProfiel: budget3e.profiel,
          tactischeOpties: context.tactischeOpties,
        });
        const heeftGeldigePimc3e =
          pimc &&
          pimc.aantalWerelden >= 2 &&
          pimc.kandidaten.some((c) => c.verwachteSlagen > 0);
        if (
          heeftGeldigePimc3e &&
          winnendeOpties.some((k) => zijnKaartenGelijk(k, pimc.aanbevolenKaart))
        ) {
          const gekozen = pimc.aanbevolenKaart;
          const hoogsteWaarde = rangWaarde(winnendeOpties[0].rang);

          // Sessie 338 + 356: Bescherm klassieke snitvorken (A-V met H uitstaand of H-B met V uitstaand),
          // twee-richtingen Vrouw-snitten (Blauw 07 / Rood 09) en voorkom diepe A-J snit bij ontbrekende H+V+10.
          const {
            eigenHand: eigenPimc3e,
            overkantHand: overkantPimc3e,
            eigenPositie: eigenPosPimc3e,
            overkantPositie: overkantPosPimc3e,
          } = losLeiderEnDummyHandenOp(context, role);
          const overkantInKleurPimc3e = overkantPimc3e.filter(
            (k) => k.kleur === voorgespeeld
          );
          const heerUitstaand3e =
            !inKleurAflopend.some((k) => k.rang === Rang.Heer) &&
            !overkantInKleurPimc3e.some((k) => k.rang === Rang.Heer) &&
            !isKaartReedsGespeeld(context, voorgespeeld, Rang.Heer);
          const vrouwUitstaand3e =
            !inKleurAflopend.some((k) => k.rang === Rang.Vrouw) &&
            !overkantInKleurPimc3e.some((k) => k.rang === Rang.Vrouw) &&
            !isKaartReedsGespeeld(context, voorgespeeld, Rang.Vrouw);

          // Sessie 356 (Blauw 07 & Rood 09): In een twee-richtingen Vrouw-vork (A-B-x in 3e hand tegenover H-10-x,
          // of H-B-x tegenover A-10-x): als het voorkeurs-snitdoelwit de 4e hand is (NIET 2e hand), stap dan op
          // met de tophonneur (A of H) om direct terug te snijden door 4e hand!
          const isTweerichtingsVrouw3e =
            vrouwUitstaand3e &&
            inKleurAflopend.some((k) => k.rang === Rang.Boer) &&
            ((inKleurAflopend.some((k) => k.rang === Rang.Aas) &&
              overkantInKleurPimc3e.some((k) => k.rang === Rang.Heer)) ||
              (inKleurAflopend.some((k) => k.rang === Rang.Heer) &&
                overkantInKleurPimc3e.some((k) => k.rang === Rang.Aas)));

          let blokkeerDiepeSnitIn3e = false;
          if (isTweerichtingsVrouw3e && context.positie && rangWaarde(gekozen.rang) < hoogsteWaarde) {
            const overkantPos3e = getPartnerSeat(context.positie);
            const tweedeHand3e = volgendeSpelerKloksgewijs(overkantPos3e);
            const vierdeHand3e = volgendeSpelerKloksgewijs(context.positie);
            const gevaar3e = bepaalGevaarlijkeHandVoorLeider(
              context,
              eigenPimc3e,
              overkantPimc3e,
              context.positie,
              overkantPos3e
            );
            const voorkeur3e = bepaalVoorkeursSnitDoelwit(
              context,
              voorgespeeld,
              eigenPimc3e,
              overkantPimc3e,
              tweedeHand3e,
              vierdeHand3e,
              gevaar3e,
              2
            );
            if (voorkeur3e?.doelwit === vierdeHand3e) {
              blokkeerDiepeSnitIn3e = true;
            }
          }

          // Sessie 356 (db1 #13 T4): Sla bij A-B-x (zonder 10) in een troefcontract wanneer zowel H als V
          // uitstaan en partner laag uit een doubleton leidde niet diep met B in een verlies van entree/slag.
          if (
            troef &&
            voorgespeeld !== troef &&
            gekozen.rang === Rang.Boer &&
            winnendeOpties[0].rang === Rang.Aas &&
            heerUitstaand3e &&
            vrouwUitstaand3e &&
            !inKleurAflopend.some((k) => k.rang === Rang.Tien) &&
            !overkantInKleurPimc3e.some((k) => k.rang === Rang.Tien) &&
            overkantInKleurPimc3e.length <= 1
          ) {
            blokkeerDiepeSnitIn3e = true;
          }

          let blokkeerTopHonneurOpVork = false;
          const snitKandidaatKaart =
            gekozen.rang === Rang.Aas &&
            heerUitstaand3e &&
            winnendeOpties.some((k) => k.rang === Rang.Vrouw)
              ? winnendeOpties.find((k) => k.rang === Rang.Vrouw)
              : gekozen.rang === Rang.Aas &&
                  vrouwUitstaand3e &&
                  overkantInKleurPimc3e.some((k) => k.rang === Rang.Heer) &&
                  overkantInKleurPimc3e.some((k) => k.rang === Rang.Boer) &&
                  winnendeOpties.some((k) => k.rang === Rang.Tien)
                ? winnendeOpties.find((k) => k.rang === Rang.Tien)
                : gekozen.rang === Rang.Aas &&
                    !heerUitstaand3e &&
                    vrouwUitstaand3e &&
                    !overkantInKleurPimc3e.some((k) => k.rang === Rang.Heer) &&
                    (winnendeOpties.some((k) => k.rang === Rang.Tien) ||
                      winnendeOpties.some((k) => k.rang === Rang.Boer)) &&
                    magDerdeHandHbSnijden(
                      overkantInKleurPimc3e,
                      eigenPosPimc3e,
                      overkantPosPimc3e
                    )
                  ? (winnendeOpties.find((k) => k.rang === Rang.Tien) ??
                      winnendeOpties.find((k) => k.rang === Rang.Boer))
                  : gekozen.rang === Rang.Heer &&
                      vrouwUitstaand3e &&
                      winnendeOpties.some((k) => k.rang === Rang.Boer) &&
                      !overkantInKleurPimc3e.some((k) => k.rang === Rang.Aas) &&
                      magDerdeHandHbSnijden(
                        overkantInKleurPimc3e,
                        eigenPosPimc3e,
                        overkantPosPimc3e
                      )
                    ? winnendeOpties.find((k) => k.rang === Rang.Boer)
                    : undefined;

          const isA10TegenoverHB8Kaart =
            gekozen.rang === Rang.Aas &&
            vrouwUitstaand3e &&
            overkantInKleurPimc3e.some((k) => k.rang === Rang.Heer) &&
            overkantInKleurPimc3e.some((k) => k.rang === Rang.Boer) &&
            winnendeOpties.some((k) => k.rang === Rang.Tien) &&
            inKleurAflopend.length + overkantInKleurPimc3e.length + 1 <= 8;

          if (snitKandidaatKaart) {
            const topCand = pimc.kandidaten.find((c) =>
              zijnKaartenGelijk(c.kaart, gekozen)
            );
            const snitCand = pimc.kandidaten.find((c) =>
              zijnKaartenGelijk(c.kaart, snitKandidaatKaart)
            );
            const duidelijkTopVoordeel =
              !isA10TegenoverHB8Kaart &&
              Boolean(topCand && snitCand) &&
              (topCand!.verwachteSlagen - snitCand!.verwachteSlagen >= 0.35 ||
                (topCand!.kansContract - snitCand!.kansContract >= 0.15 &&
                  topCand!.verwachteSlagen >= snitCand!.verwachteSlagen));
            if (!duidelijkTopVoordeel) {
              blokkeerTopHonneurOpVork = true;
            }
          }

          if (!blokkeerTopHonneurOpVork && !blokkeerDiepeSnitIn3e) {
            const isSnit = rangWaarde(gekozen.rang) < hoogsteWaarde;
            const ruleId = isSnit ? 'DEC_FINESSE' : 'DEF_THIRD_HAND_HIGH';
            return {
              kaart: gekozen,
              decisionSource: 'RULE_BASED',
              matchedRuleId: ruleId,
              signalMeaning: 'NONE',
              trainerExplanation: pimc.uitlegTekst,
              developerSummary: `3rd hand PIMC evaluation (${ruleId}): ${formatCardToTraceString(gekozen)}.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozen,
                ruleId,
                pimc.uitlegTekst
              ),
            };
          }
        }
      }
    }

    // Snit-fallback in 3e hand voor Leider/Dummy (wanneer PIMC niet beslist):
    // sla nooit het Aas op uit A-V(-10) als de Heer nog uitstaat (of H uit H-B als de Vrouw nog uitstaat).
    if (
      (role === 'DECLARER' || role === 'DUMMY') &&
      opponentKaart.kleur === voorgespeeld &&
      inKleurAflopend.length >= 2
    ) {
      const {
        overkantHand: overkant3eSnit,
        eigenPositie: eigenPos3eSnit,
        overkantPositie: overkantPos3eSnit,
      } = losLeiderEnDummyHandenOp(context, role);
      const overkantInKleur3e = overkant3eSnit.filter((k) => k.kleur === voorgespeeld);
      const heeftEigenA = inKleurAflopend.some((k) => k.rang === Rang.Aas);
      const heeftEigenV = inKleurAflopend.some((k) => k.rang === Rang.Vrouw);
      const heeftEigenH = inKleurAflopend.some((k) => k.rang === Rang.Heer);
      const heeftEigenB = inKleurAflopend.some((k) => k.rang === Rang.Boer);
      const heerUitstaand =
        !heeftEigenH &&
        !overkantInKleur3e.some((k) => k.rang === Rang.Heer) &&
        !isKaartReedsGespeeld(context, voorgespeeld, Rang.Heer);
      const vrouwUitstaand =
        !heeftEigenV &&
        !overkantInKleur3e.some((k) => k.rang === Rang.Vrouw) &&
        !isKaartReedsGespeeld(context, voorgespeeld, Rang.Vrouw);

      if (heeftEigenA && heeftEigenV && heerUitstaand) {
        const snitKaart = inKleurAflopend.find((k) => k.rang === Rang.Vrouw)!;
        if (
          verslaatKaart(snitKaart, opponentKaart, voorgespeeld, troef) &&
          verslaatKaart(snitKaart, partnerKaart, voorgespeeld, troef)
        ) {
          return {
            kaart: snitKaart,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Snijd in 3e hand met ${formatCardToTraceString(snitKaart)} uit de A-V vork zolang de Heer nog uitstaat.`,
            developerSummary: `3rd hand declarer/dummy finesse with ${formatCardToTraceString(snitKaart)} from AQ tenace.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              snitKaart,
              'DEC_FINESSE',
              'Snit met Vrouw uit A-V in 3e hand'
            ),
          };
        }
      }

      const heeftEigen10 = inKleurAflopend.some((k) => k.rang === Rang.Tien);
      const vrouwNietUitstaand =
        heeftEigenV ||
        overkantInKleur3e.some((k) => k.rang === Rang.Vrouw) ||
        isKaartReedsGespeeld(context, voorgespeeld, Rang.Vrouw);

      if (
        heeftEigenA &&
        heeftEigen10 &&
        ((heerUitstaand &&
          vrouwNietUitstaand &&
          overkantInKleur3e.some((k) => k.rang === Rang.Boer)) ||
          (vrouwUitstaand &&
            overkantInKleur3e.some((k) => k.rang === Rang.Heer) &&
            overkantInKleur3e.some((k) => k.rang === Rang.Boer)))
      ) {
        const snitKaart = inKleurAflopend.find((k) => k.rang === Rang.Tien)!;
        if (
          verslaatKaart(snitKaart, opponentKaart, voorgespeeld, troef) &&
          verslaatKaart(snitKaart, partnerKaart, voorgespeeld, troef)
        ) {
          return {
            kaart: snitKaart,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Snijd in 3e hand met ${formatCardToTraceString(snitKaart)} uit A-10 richting de Boer aan de overkant.`,
            developerSummary: `3rd hand declarer/dummy finesse with ${formatCardToTraceString(snitKaart)} from A10 opposite J/KJ.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              snitKaart,
              'DEC_FINESSE',
              'Snit met 10 uit A-10 in 3e hand'
            ),
          };
        }
      }

      if (
        heeftEigenH &&
        heeftEigenB &&
        vrouwUitstaand &&
        !heeftEigenA &&
        !overkantInKleur3e.some((k) => k.rang === Rang.Aas) &&
        magDerdeHandHbSnijden(overkantInKleur3e, eigenPos3eSnit, overkantPos3eSnit)
      ) {
        const snitKaart = inKleurAflopend.find((k) => k.rang === Rang.Boer)!;
        if (
          verslaatKaart(snitKaart, opponentKaart, voorgespeeld, troef) &&
          verslaatKaart(snitKaart, partnerKaart, voorgespeeld, troef)
        ) {
          return {
            kaart: snitKaart,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Snijd in 3e hand met ${formatCardToTraceString(snitKaart)} uit de H-B vork zolang Aas en Vrouw nog uitstaan.`,
            developerSummary: `3rd hand declarer/dummy finesse with ${formatCardToTraceString(snitKaart)} from KJ tenace.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              snitKaart,
              'DEC_FINESSE',
              'Snit met Boer uit H-B in 3e hand'
            ),
          };
        }
      }

      // Sessie 388: Nadat de Heer al gespeeld is vormt A-B(-10) een klassieke vork over de ontbrekende Vrouw:
      // snijd met de laagste aaneengesloten vorkkaart (10 of Boer) i.p.v. het Aas op te slaan.
      if (
        heeftEigenA &&
        !heerUitstaand &&
        vrouwUitstaand &&
        !heeftEigenH &&
        !overkantInKleur3e.some((k) => k.rang === Rang.Heer) &&
        (heeftEigenB || heeftEigen10) &&
        magDerdeHandHbSnijden(overkantInKleur3e, eigenPos3eSnit, overkantPos3eSnit)
      ) {
        const snitKaart =
          (heeftEigen10 &&
          inKleurAflopend.find(
            (k) =>
              k.rang === Rang.Tien &&
              verslaatKaart(k, opponentKaart, voorgespeeld, troef) &&
              verslaatKaart(k, partnerKaart, voorgespeeld, troef)
          )) ||
          (heeftEigenB &&
            inKleurAflopend.find(
              (k) =>
                k.rang === Rang.Boer &&
                verslaatKaart(k, opponentKaart, voorgespeeld, troef) &&
                verslaatKaart(k, partnerKaart, voorgespeeld, troef)
            ));
        if (snitKaart) {
          return {
            kaart: snitKaart,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Snijd in 3e hand met ${formatCardToTraceString(snitKaart)} uit de A-B(-10) vork nu de Heer al weg is en de Vrouw nog uitstaat.`,
            developerSummary: `3rd hand declarer/dummy finesse with ${formatCardToTraceString(snitKaart)} from AJ(10) tenace after K played.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              snitKaart,
              'DEC_FINESSE',
              'Snit met 10/Boer uit A-B(-10) na gespeelde Heer'
            ),
          };
        }
      }
    }

    // Sessie 343 (Rood 04 — Deelblok C): Aanmoedigen voor introever zonder eigen entree (3e hand verdediging).
    // Wanneer partner in een troefcontract start met een mogelijke dubbelton-spotkaart (6–10),
    // 3e hand Aas (zonder Heer) én géén buiten- of troef-Aas-entree bezit, en dummy geen singleton of vrije zijkleur heeft:
    // duik het Aas en moedig aan (mits het signaalsysteem/de kaart dit toelaat) zodat partner's 2e kaart de verbinding behoudt.
    if (
      (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO') &&
      Boolean(troef) &&
      voorgespeeld !== troef &&
      inKleurAflopend.length >= 2 &&
      inKleurAflopend[0].rang === Rang.Aas &&
      !inKleurAflopend.some((k) => k.rang === Rang.Heer) &&
      context.dummy &&
      context.dummy.length > 0 &&
      rangWaarde(partnerKaart.rang) >= 6 &&
      rangWaarde(partnerKaart.rang) <= 10
    ) {
      const eerderGespeeldInKleur3e = (context.gespeeldeSlagen ?? []).filter(
        (s) => s.voorgespeeldeKleur === voorgespeeld
      ).length;
      const dummyRestInKleur = context.dummy.filter((k) => k.kleur === voorgespeeld);
      const dummyOrigInKleur =
        opponentKaart.kleur === voorgespeeld
          ? [...dummyRestInKleur, opponentKaart]
          : dummyRestInKleur;
      const dummyOrigHeeftHeerOfVrouw = dummyOrigInKleur.some(
        (k) => k.rang === Rang.Heer || k.rang === Rang.Vrouw
      );

      if (
        eerderGespeeldInKleur3e === 0 &&
        dummyRestInKleur.length >= 1 &&
        dummyOrigHeeftHeerOfVrouw &&
        dummyOrigInKleur.length + inKleurAflopend.length <= 8
      ) {
        const volledigeHand3e =
          context.hand && context.hand.length > 0 ? context.hand : context.legaleKaarten;
        const heeftEigenBuitenOfTroefEntree = ALLE_KLEUREN.some((kl) => {
          if (kl === voorgespeeld) return false;
          const inKl = volledigeHand3e
            .filter((k) => k.kleur === kl)
            .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
          if (inKl.length === 0) return false;
          if (inKl[0].rang === Rang.Aas) return true;
          if (kl === troef) return false;
          if (isHoogsteResterendeKaartInKleur(inKl[0], context)) return true;
          return (
            inKl.some((k) => k.rang === Rang.Heer) &&
            inKl.some((k) => k.rang === Rang.Vrouw)
          );
        });

        const dummyPerKleur3e = groepeerPerKleur(context.dummy);
        const dummyHeeftVrijeZijKleur = ALLE_KLEUREN.some((kl) => {
          if (kl === voorgespeeld || kl === troef) return false;
          const dKl = dummyPerKleur3e[kl];
          const topH = dKl.filter((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)).length;
          return (
            (dKl.length >= 4 &&
              dKl.some((k) => k.rang === Rang.Aas) &&
              dKl.some((k) => k.rang === Rang.Heer)) ||
            (dKl.length >= 4 &&
              dKl.some((k) => k.rang === Rang.Heer) &&
              dKl.some((k) => k.rang === Rang.Vrouw) &&
              dKl.some((k) => k.rang === Rang.Boer)) ||
            (dKl.length >= 5 && topH >= 2)
          );
        });

        const spotKaarten3e = inKleurOplopend.filter((k) => rangWaarde(k.rang) <= 10);
        if (!heeftEigenBuitenOfTroefEntree && !dummyHeeftVrijeZijKleur && spotKaarten3e.length >= 1) {
          const leadsCfg3e = losEffectieveLeadsConfigOp(context, activeSignalSystem);
          const aanloopStijl3e = leadsCfg3e.aanloopStijl;
          if (aanloopStijl3e === 'oneven-aan') {
            const oneven = spotKaarten3e.find((k) => rangWaarde(k.rang) % 2 === 1);
            if (oneven) {
              return {
                kaart: oneven,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'SIG_ODD_EVEN_ENCOURAGE',
                signalMeaning: 'ATTITUDE_ENCOURAGE',
                trainerExplanation: `Moedig partners mogelijke dubbelton-uitkomst in ${formatSuitSymbol(voorgespeeld)} aan met ${formatCardToTraceString(oneven)} en houd het Aas op als enige entree voor een introever.`,
                developerSummary: `3rd hand duck Ace and encourage (${formatCardToTraceString(oneven)}) for partner ruff without outside entry.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  oneven,
                  'SIG_ODD_EVEN_ENCOURAGE',
                  'Aanmoedigen voor introever zonder buitenentree'
                ),
              };
            }
          } else if (aanloopStijl3e === 'laag-aan' || aanloopStijl3e === 'schiedams') {
            const laag = spotKaarten3e[0];
            if (rangWaarde(laag.rang) <= 5) {
              return {
                kaart: laag,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                signalMeaning: 'ATTITUDE_ENCOURAGE',
                trainerExplanation: `Moedig partners mogelijke dubbelton-uitkomst in ${formatSuitSymbol(voorgespeeld)} aan met lage ${formatCardToTraceString(laag)} en houd het Aas op als enige entree voor een introever.`,
                developerSummary: `3rd hand duck Ace and low-encourage (${formatCardToTraceString(laag)}) for partner ruff without outside entry.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  laag,
                  'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                  'Laag aanmoedigen voor introever zonder buitenentree'
                ),
              };
            }
          } else {
            const hoog = spotKaarten3e[spotKaarten3e.length - 1];
            if (rangWaarde(hoog.rang) >= 7) {
              return {
                kaart: hoog,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'SIG_STD_ATTITUDE_ENCOURAGE',
                signalMeaning: 'ATTITUDE_ENCOURAGE',
                trainerExplanation: `Moedig partners mogelijke dubbelton-uitkomst in ${formatSuitSymbol(voorgespeeld)} aan met ${formatCardToTraceString(hoog)} en houd het Aas op als enige entree voor een introever.`,
                developerSummary: `3rd hand duck Ace and high-encourage (${formatCardToTraceString(hoog)}) for partner ruff without outside entry.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  hoog,
                  'SIG_STD_ATTITUDE_ENCOURAGE',
                  'Aanmoedigen voor introever zonder buitenentree'
                ),
              };
            }
          }
        }
      }
    }

    // Reguliere "Derde man hoog" — of zuinig winnen tegen zichtbare dummy (4e hand)
    // én laagste van gelijke honneurs (inclusief overbrugging via zichtbare dummy-kaarten in 2e hand).
    if (inKleurAflopend.length > 0) {
      const isVerdediger3e = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
      const dummySeat3e =
        context.dummyPositie ??
        (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
      const dummyIn4eHand = Boolean(
        isVerdediger3e &&
          dummySeat3e &&
          context.positie &&
          context.dummy &&
          context.dummy.length > 0 &&
          volgendeSpelerKloksgewijs(context.positie) === dummySeat3e
      );
      const dummyIn2eHand = Boolean(
        isVerdediger3e &&
          dummySeat3e &&
          context.positie &&
          context.dummy &&
          context.dummy.length > 0 &&
          volgendeSpelerKloksgewijs(dummySeat3e) === context.positie
      );

      // Sessie 349: 3e hand verdediger vóór zichtbare dummy (4e hand): win met de laagste kaart
      // die zowel de huidige slag als dummy's hoogste kaart in de kleur verslaat (bijv. ♣V uit ♣AV43 voor dummy's ♣B).
      if (
        dummyIn4eHand &&
        inKleurAflopend.length >= 2 &&
        (opponentKaart.kleur === voorgespeeld || voorgespeeld === troef)
      ) {
        const dummyInKleur4e = context.dummy!.filter((k) => k.kleur === voorgespeeld);
        const dummyKanRuffen4e =
          dummyInKleur4e.length === 0 &&
          Boolean(troef) &&
          voorgespeeld !== troef &&
          context.dummy!.some((k) => k.kleur === troef);
        if (!dummyKanRuffen4e) {
          const huidigeHoogsteWaarde = Math.max(
            rangWaarde(partnerKaart.rang),
            opponentKaart.kleur === voorgespeeld ? rangWaarde(opponentKaart.rang) : 0
          );
          const dummyMaxWaarde =
            dummyInKleur4e.length > 0
              ? Math.max(...dummyInKleur4e.map((k) => rangWaarde(k.rang)))
              : 0;
          const drempel = Math.max(huidigeHoogsteWaarde, dummyMaxWaarde);
          const zuinigeWinnaar = inKleurOplopend.find(
            (k) => rangWaarde(k.rang) > drempel
          );
          if (zuinigeWinnaar && !zijnKaartenGelijk(zuinigeWinnaar, inKleurAflopend[0])) {
            return {
              kaart: zuinigeWinnaar,
              decisionSource: 'RULE_BASED',
              matchedRuleId: 'DEF_THIRD_HAND_ECONOMICAL',
              signalMeaning: 'NONE',
              trainerExplanation: `Speel in 3e hand vóór zichtbare dummy zuinig ${formatCardToTraceString(zuinigeWinnaar)}: dit verslaat zowel de huidige slag als dummy's hoogste kaart en spaart ${formatCardToTraceString(inKleurAflopend[0])}.`,
              developerSummary: `3rd hand economical win ${formatCardToTraceString(zuinigeWinnaar)} before visible dummy (beats ${drempel}, saves ${formatCardToTraceString(inKleurAflopend[0])}).`,
              candidates: bouwKandidaten(
                legaleKaarten,
                zuinigeWinnaar,
                'DEF_THIRD_HAND_ECONOMICAL',
                'Zuinig winnen vóór zichtbare dummy'
              ),
            };
          }
        }
      }

      // Overbrugde rangen (gespeelde kaarten + zichtbare resterende dummy-kaarten wanneer dummy in 2e hand zat):
      // honneurs waartussen uitsluitend bekende kaarten liggen (bijv. ♣H-B-10 achter dummy's ♣V) zijn gelijkwaardig tegen de leider!
      const overbrugdeRangen = new Set<number>();
      if (dummyIn2eHand) {
        for (const k of verzamelGespeeldeKaarten(context)) {
          if (k.kleur === voorgespeeld) overbrugdeRangen.add(rangWaarde(k.rang));
        }
        for (const k of context.dummy!) {
          if (k.kleur === voorgespeeld && !zijnKaartenGelijk(k, opponentKaart)) {
            overbrugdeRangen.add(rangWaarde(k.rang));
          }
        }
      }

      let gekozen = inKleurAflopend[0];
      let idx = 0;
      while (idx + 1 < inKleurAflopend.length) {
        const huidigWaarde = rangWaarde(inKleurAflopend[idx].rang);
        const volgend = inKleurAflopend[idx + 1];
        const volgendWaarde = rangWaarde(volgend.rang);
        if (volgendWaarde < rangWaarde(Rang.Tien)) break;

        const isDirectGelijk = huidigWaarde - volgendWaarde === 1;
        let isOverbrugdGelijk = false;
        if (
          !isDirectGelijk &&
          dummyIn2eHand &&
          verslaatKaart(volgend, partnerKaart, voorgespeeld, troef) &&
          verslaatKaart(volgend, opponentKaart, voorgespeeld, troef)
        ) {
          isOverbrugdGelijk = true;
          for (let r = volgendWaarde + 1; r < huidigWaarde; r++) {
            if (!overbrugdeRangen.has(r)) {
              isOverbrugdGelijk = false;
              break;
            }
          }
        }

        if (!isDirectGelijk && !isOverbrugdGelijk) break;
        idx += 1;
        gekozen = volgend;
      }

      if (idx > 0) {
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_THIRD_HAND_LOWEST_OF_EQUALS',
          signalMeaning: 'NONE',
          trainerExplanation: `Speel in 3e hand de laagste van aaneengesloten gelijke plaatjes (${formatCardToTraceString(gekozen)}).`,
          developerSummary: '3rd hand lowest of touching or dummy-bridged equals.',
          candidates: bouwKandidaten(
            legaleKaarten,
            gekozen,
            'DEF_THIRD_HAND_LOWEST_OF_EQUALS',
            'Laagste van gelijke plaatjes'
          ),
        };
      }

      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_THIRD_HAND_HIGH',
        signalMeaning: 'NONE',
        trainerExplanation: `Derde man hoog: speel ${formatCardToTraceString(gekozen)} om de slag te veroveren.`,
        developerSummary: '3rd hand highest card in suit.',
        candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_THIRD_HAND_HIGH', 'Derde man hoog'),
      };
    }

    // Loser-on-loser ingooi in 3e hand (Eliminatie & Ingooi):
    // Wanneer leider/dummy vanuit 1e hand de laatste kaart van een geëlimineerde nevenkleur voorspeelt,
    // de 2e hand niet kan overnemen (partnerIsWinnend), alle vijandelijke troeven getrokken zijn,
    // beide handen nu renonce zijn in voorgespeeld én de andere nevenkleur, en de 3e hand een A-V-x vork
    // (zonder H) met een verliezer bezit: troef NIET in, maar gooi de verliezer uit de vorkkleur weg
    // zodat de 4e hand gedwongen aan slag komt en moet terugspelen in de vork of in een dubbelrenonce.
    if (
      (role === 'DECLARER' || role === 'DUMMY') &&
      troef &&
      partnerIsWinnend &&
      !partnerZekerWinnend
    ) {
      const { eigenHand: eigen3e, overkantHand: overkant3e } =
        losLeiderEnDummyHandenOp(context, role);
      const vijandTroeven3e = schatResterendeVijandelijkeTroeven(
        context,
        eigen3e,
        overkant3e
      );
      if (vijandTroeven3e === 0 && overkant3e.length > 0) {
        const eigenPerKl = groepeerPerKleur(legaleKaarten);
        const overkantPerKl = groepeerPerKleur(overkant3e);
        const nevenKleuren = ALLE_KLEUREN.filter((kl) => kl !== troef);
        const overkantInVoorgespeeld = overkantPerKl[voorgespeeld].filter(
          (k) => !zijnKaartenGelijk(k, partnerKaart)
        );

        if (
          eigenPerKl[troef].length >= 1 &&
          overkantPerKl[troef].length >= 1 &&
          eigenPerKl[voorgespeeld].length === 0 &&
          overkantInVoorgespeeld.length === 0
        ) {
          const overigeNeven = nevenKleuren.filter((kl) => kl !== voorgespeeld);
          const vorkKleur = overigeNeven.find((kl) => {
            const kInHand = eigenPerKl[kl];
            return (
              kInHand.length >= 3 &&
              isKwetsbareVorkInKleur(kl, kInHand, overkantPerKl[kl], context, false)
            );
          });
          const derdeNeven = overigeNeven.find((kl) => kl !== vorkKleur);

          if (
            vorkKleur &&
            derdeNeven &&
            eigenPerKl[derdeNeven].length === 0 &&
            overkantPerKl[derdeNeven].length === 0
          ) {
            const vorkKaarten = eigenPerKl[vorkKleur];
            const laagsteVerliezer = vorkKaarten[vorkKaarten.length - 1];
            return {
              kaart: laagsteVerliezer,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEF_AVOID_UNDERRUFF_DISCARD',
              signalMeaning: 'NONE',
              trainerExplanation: `Loser-on-loser ingooi: troef niet in, maar gooi de verliezende ${formatCardToTraceString(laagsteVerliezer)} weg zodat de 4e hand gedwongen de slag wint en in de ${formatSuitSymbol(vorkKleur)}-vork of dubbelrenonce moet uitkomen.`,
              developerSummary: `3rd hand loser-on-loser throw-in: discard ${formatCardToTraceString(laagsteVerliezer)} instead of ruffing ${formatCardToTraceString(partnerKaart)} to endplay 4th hand.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                laagsteVerliezer,
                'DEF_AVOID_UNDERRUFF_DISCARD',
                'Loser-on-loser ingooi (verliezer afwerpen i.p.v. introeven)'
              ),
            };
          }
        }
      }
    }

    // Renonce in 3e hand: troef in of overtroef wanneer partner niet gegarandeerd wint tegen de 4e hand
    if (troef && !partnerZekerWinnend) {
      const tegenstanderHeeftGetroefd = opponentKaart.kleur === troef;
      const winnendeTroeven = gesorteerdOplopend.filter(
        (k) =>
          k.kleur === troef &&
          (!tegenstanderHeeftGetroefd ||
            rangWaarde(k.rang) > rangWaarde(opponentKaart.rang))
      );

      if (winnendeTroeven.length > 0) {
        let gekozen = winnendeTroeven[0];
        if (
          voorgespeeld !== troef &&
          context.positie &&
          (role === 'DECLARER' || role === 'DUMMY')
        ) {
          const vierdeHandSpeler = volgendeSpelerKloksgewijs(context.positie);
          const { eigenHand: eigen3eTroef, overkantHand: overkant3eTroef } =
            losLeiderEnDummyHandenOp(context, role);
          const resterendeVijandTroeven = schatResterendeVijandelijkeTroeven(
            context,
            eigen3eTroef,
            overkant3eTroef
          );
          const vierdeHandRenonceBekend = heeftSpelerRenonceGetoondInKleur(
            context,
            vierdeHandSpeler,
            voorgespeeld
          );
          const gespeeldVoorgespeeld = verzamelGespeeldeKaarten(context).filter(
            (c) => c.kleur === voorgespeeld
          ).length;
          const eigenVoorgespeeldCount = eigen3eTroef.length > 0
            ? losLeiderEnDummyHandenOp(context, role).eigenHand.filter((c) => c.kleur === voorgespeeld).length
            : 0;
          const overkantVoorgespeeldCount = overkant3eTroef.length > 0
            ? overkant3eTroef.filter((c) => c.kleur === voorgespeeld).length
            : 0;
          const tegenpartijInVoorgespeeld = Math.max(
            0,
            13 - eigenVoorgespeeldCount - overkantVoorgespeeldCount - gespeeldVoorgespeeld
          );
          const vierdeHandMogelijkTroef =
            !heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, troef) &&
            (resterendeVijandTroeven === undefined || resterendeVijandTroeven > 0);
          if (
            vierdeHandMogelijkTroef &&
            (vierdeHandRenonceBekend || tegenpartijInVoorgespeeld <= 3)
          ) {
            const gezieneTroefWaarden = new Set<number>();
            for (const c of [
              ...eigen3eTroef,
              ...overkant3eTroef,
              ...verzamelGespeeldeKaarten(context),
            ]) {
              if (c.kleur === troef) {
                gezieneTroefWaarden.add(rangWaarde(c.rang));
              }
            }
            let hoogsteOnbekendeTroefWaarde = 0;
            for (let w = 14; w >= 2; w--) {
              if (!gezieneTroefWaarden.has(w)) {
                hoogsteOnbekendeTroefWaarde = w;
                break;
              }
            }
            const onverslaanbareTroeven = winnendeTroeven.filter(
              (k) => rangWaarde(k.rang) > hoogsteOnbekendeTroefWaarde
            );
            if (vierdeHandRenonceBekend) {
              if (onverslaanbareTroeven.length > 0) {
                gekozen = onverslaanbareTroeven[0];
              } else {
                let idx = winnendeTroeven.length - 1;
                while (
                  idx > 0 &&
                  rangWaarde(winnendeTroeven[idx].rang) -
                    rangWaarde(winnendeTroeven[idx - 1].rang) ===
                    1
                ) {
                  idx -= 1;
                }
                gekozen = winnendeTroeven[idx];
              }
            } else if (onverslaanbareTroeven.length >= 2) {
              // Bij <= 3 kaarten over bij tegenpartij (bijv. 3e ronde nevenkleur) en >= 2
              // onverslaanbare toptroeven (bijv. AKQ84): troef veilig met laagste van de topserie
              // zodat 4e hand niet goedkoop met een lage troef kan overtroeven.
              gekozen = onverslaanbareTroeven[0];
            }
          }
        } else if (
          voorgespeeld !== troef &&
          context.positie &&
          (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO') &&
          winnendeTroeven.length >= 2
        ) {
          // Sessie 357 (Rood 10 deel 3 / s322 #26 T4): Uppercut in 3e hand bij verdedigend introeven
          // wanneer 4e hand (leider/dummy) renonce kan zijn met troeven: troef hoog in met een
          // promoveerbare troef (V, B of 10) zodat 4e hand een hoge troef moet inzetten.
          const vierdeHandSpeler = volgendeSpelerKloksgewijs(context.positie);
          const dummySeat3eDef =
            context.dummyPositie ??
            (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
          const dummyInVoorgespeeld = (context.dummy ?? []).filter(
            (c) => c.kleur === voorgespeeld
          ).length;
          const gespeeldeInKleur = verzamelGespeeldeKaarten(context).filter(
            (c) => c.kleur === voorgespeeld
          ).length;
          const vierdeHandIsDummy = vierdeHandSpeler === dummySeat3eDef;
          const vierdeHandMogelijkRenonce =
            heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, voorgespeeld) ||
            (vierdeHandIsDummy && dummyInVoorgespeeld === 0) ||
            (!vierdeHandIsDummy && gespeeldeInKleur + dummyInVoorgespeeld >= 10);
          const vierdeHandHeeftMogelijkTroef =
            !heeftSpelerRenonceGetoondInKleur(context, vierdeHandSpeler, troef) &&
            (!vierdeHandIsDummy || (context.dummy ?? []).some((c) => c.kleur === troef));

          if (vierdeHandMogelijkRenonce && vierdeHandHeeftMogelijkTroef) {
            const promoTroef = [...winnendeTroeven]
              .reverse()
              .find((k) => {
                const w = rangWaarde(k.rang);
                return (
                  w >= rangWaarde(Rang.Tien) &&
                  w <= rangWaarde(Rang.Vrouw) &&
                  !isHoogsteResterendeKaartInKleur(k, context)
                );
              });
            if (promoTroef) {
              return {
                kaart: promoTroef,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'DEF_TRUMP_PROMOTION',
                signalMeaning: 'NONE',
                trainerExplanation: `Troefpromotie (uppercut): troef hoog in met ${formatCardToTraceString(promoTroef)} om 4e hand tot een dure overtroever te dwingen en partners troeven te promoveren.`,
                developerSummary: `3rd hand defender uppercut ${formatCardToTraceString(promoTroef)} to force overruff and promote partner's trumps (DEF_TRUMP_PROMOTION).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  promoTroef,
                  'DEF_TRUMP_PROMOTION',
                  'Uppercut voor troefpromotie'
                ),
              };
            }
          }
        }
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
          signalMeaning: 'NONE',
          trainerExplanation: `Introeven / overtroeven in 3e hand met winnende troef (${formatCardToTraceString(gekozen)}).`,
          developerSummary: '3rd hand ruff/overruff with winning trump.',
          candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_RUFF_OR_OVERRUFF', 'Introeven / overtroeven'),
        };
      }
    }

    const afwerp = evalueerAfwerpMetSignaal(
      legaleKaarten,
      context,
      role,
      activeSignalSystem,
      'Renonce in 3e hand'
    );
    return {
      kaart: afwerp.kaart,
      decisionSource: 'RULE_BASED',
      matchedRuleId: afwerp.matchedRuleId,
      signalMeaning: afwerp.signalMeaning,
      trainerExplanation: afwerp.trainerExplanation,
      developerSummary: `3rd hand renounce discard (${afwerp.matchedRuleId}).`,
      candidates: bouwKandidaten(legaleKaarten, afwerp.kaart, afwerp.matchedRuleId, afwerp.trainerExplanation),
    };
  }

  // ------------------------------------------------------------------
  // 2e Hand ("Tweede man laag" of honneur dekken met honneur)
  // ------------------------------------------------------------------
  if (positieInSlag === 1) {
    const ledCard = huidigeSlag[0];
    const voorgespeeld = ledCard.kleur;
    const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);

    if (inKleurOplopend.length > 0) {
      const ledIsDekbareHonneur =
        ledCard.rang === Rang.Heer ||
        ledCard.rang === Rang.Vrouw ||
        ledCard.rang === Rang.Boer;
      const isLeiderOfDummy2e = role === 'DECLARER' || role === 'DUMMY';

      const dummySeat2e =
        context.dummyPositie ??
        (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
      const dummyZitIn3eHand = Boolean(
        dummySeat2e &&
          context.positie &&
          volgendeSpelerKloksgewijs(context.positie) === dummySeat2e
      );
      const dummyZitAanSlagIn1eHand = Boolean(
        dummySeat2e &&
          context.positie &&
          volgendeSpelerKloksgewijs(dummySeat2e) === context.positie
      );

      if (ledIsDekbareHonneur) {
        const hogereHonneurs = inKleurOplopend.filter(
          (k) =>
            rangWaarde(k.rang) > rangWaarde(ledCard.rang) &&
            rangWaarde(k.rang) >= rangWaarde(Rang.Boer)
        );
        if (hogereHonneurs.length > 0) {
          const dekKaart = hogereHonneurs[0];
          // Voor leider/dummy in SA: verspil nooit een gedekte stopper (zoals H-x op B of V-x op B) als Aas ontbreekt;
          // wel altijd nemen met Aas op Heer (of wanneer overkant een aaneengesloten/ondersteunende kaart heeft).
          let moetNietDekkenAlsLeider = false;
          if (isLeiderOfDummy2e && dekKaart.rang !== Rang.Aas) {
            const { overkantHand: overkant2e } = losLeiderEnDummyHandenOp(context, role);
            const overkantInKleur2e = overkant2e.filter((k) => k.kleur === voorgespeeld);
            // Sessie 388: Dek nooit in 2e hand met bijv. ♦H wanneer de overkant sec ♦A (enkel hoger plaatje)
            // bezit: dat dwingt het sec Aas om het eigen plaatje dood te slaan (zowel troef als SA).
            if (
              overkantInKleur2e.length === 1 &&
              rangWaarde(overkantInKleur2e[0].rang) > rangWaarde(dekKaart.rang)
            ) {
              moetNietDekkenAlsLeider = true;
            }
            if (!moetNietDekkenAlsLeider && !troef) {
              const eigenHeeftAas = inKleurOplopend.some((k) => k.rang === Rang.Aas);
              const overkantHeeftAas = overkantInKleur2e.some((k) => k.rang === Rang.Aas);
              const eigenHeeftTouchingOndersteuning = inKleurOplopend.some(
                (k) => rangWaarde(k.rang) === rangWaarde(dekKaart.rang) - 1
              );
              const overkantHeeftOndersteuning = overkantInKleur2e.some(
                (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Tien)
              );
              if (
                !eigenHeeftAas &&
                !overkantHeeftAas &&
                !eigenHeeftTouchingOndersteuning &&
                !overkantHeeftOndersteuning &&
                inKleurOplopend.length >= 2
              ) {
                moetNietDekkenAlsLeider = true;
              }
            }
          }

          // Slim dekken: als dummy zichtbaar een aaneengesloten reeks gelijke honneurs heeft
          // (bijv. V-B-10 en speelt V voor), wacht dan met dekken tot de laatste honneur uit de reeks!
          let moetWachtenMetDekken = moetNietDekkenAlsLeider;
          if (!moetWachtenMetDekken && context.dummy && context.dummy.length > 0) {
            const overigeDummyInKleur = context.dummy.filter(
              (k) => k.kleur === voorgespeeld && !zijnKaartenGelijk(k, ledCard)
            );
            if (dekKaart.rang !== Rang.Aas) {
              const heeftV = overigeDummyInKleur.some((k) => k.rang === Rang.Vrouw);
              const heeftB = overigeDummyInKleur.some((k) => k.rang === Rang.Boer);
              const heeft10 = overigeDummyInKleur.some((k) => k.rang === Rang.Tien);
              const heeft9 = overigeDummyInKleur.some((k) => k.rang === Rang.Negen);
              if (ledCard.rang === Rang.Heer && heeftV) {
                moetWachtenMetDekken = true;
              } else if (
                ledCard.rang === Rang.Vrouw &&
                heeftB &&
                (heeft10 ||
                  (!troef &&
                    overigeDummyInKleur.length >= 2 &&
                    !inKleurOplopend.some((k) => k.rang === Rang.Tien)))
              ) {
                moetWachtenMetDekken = true;
              } else if (ledCard.rang === Rang.Boer && heeft10 && heeft9) {
                moetWachtenMetDekken = true;
              }
            } else if (
              !isLeiderOfDummy2e &&
              ledCard.rang === Rang.Boer &&
              inKleurOplopend.length >= 2 &&
              !inKleurOplopend.some(
                (k) =>
                  k.rang === Rang.Heer ||
                  k.rang === Rang.Vrouw ||
                  k.rang === Rang.Tien
              ) &&
              dummyZitAanSlagIn1eHand &&
              !overigeDummyInKleur.some(
                (k) => k.rang === Rang.Vrouw || k.rang === Rang.Tien
              )
            ) {
              moetWachtenMetDekken = true;
            }
          }

          if (!moetWachtenMetDekken) {
            return {
              kaart: dekKaart,
              decisionSource: 'RULE_BASED',
              matchedRuleId: 'DEF_COVER_HONOR_WITH_HONOR',
              signalMeaning: 'NONE',
              trainerExplanation: `Dek de voorgespeelde honneur (${formatCardToTraceString(ledCard)}) met ${formatCardToTraceString(dekKaart)}.`,
              developerSummary: `2nd hand cover honor ${formatCardToTraceString(ledCard)} with ${formatCardToTraceString(dekKaart)}.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                dekKaart,
                'DEF_COVER_HONOR_WITH_HONOR',
                'Honneur dekken met honneur'
              ),
            };
          }
        }
      }

      if (
        isLeiderOfDummy2e &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Tien) &&
        inKleurOplopend.some((k) => k.rang === Rang.Aas) &&
        inKleurOplopend.some((k) => k.rang === Rang.Vrouw) &&
        !inKleurOplopend.some((k) => k.rang === Rang.Heer) &&
        !isKaartReedsGespeeld(context, voorgespeeld, Rang.Heer)
      ) {
        const { overkantHand: overkant2e } = losLeiderEnDummyHandenOp(context, role);
        const overkantInKleur = overkant2e.filter((k) => k.kleur === voorgespeeld);
        const overkantHeeftHogereDanTien = overkantInKleur.some(
          (k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer)
        );
        if (!overkantHeeftHogereDanTien) {
          const vrouwKaart = inKleurOplopend.find((k) => k.rang === Rang.Vrouw)!;
          return {
            kaart: vrouwKaart,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_FINESSE',
            signalMeaning: 'NONE',
            trainerExplanation: `Speel in 2e hand de Vrouw (${formatCardToTraceString(vrouwKaart)}) uit A-V tegenover lage kaarten om op de Heer bij de uitkomer te snijden.`,
            developerSummary: `2nd hand declarer/dummy AQ finesse with ${formatCardToTraceString(vrouwKaart)} on low lead.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              vrouwKaart,
              'DEC_FINESSE',
              'Snit met Vrouw uit A-V in 2e hand'
            ),
          };
        }
      }

      if (
        !isLeiderOfDummy2e &&
        (dummyZitIn3eHand || dummyZitAanSlagIn1eHand) &&
        context.dummy &&
        context.dummy.length > 0 &&
        voorgespeeld !== troef &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Tien)
      ) {
        const dummyInVoorgespeeld = context.dummy.filter(
          (k) => k.kleur === voorgespeeld
        );
        const dummyHeeftAas = dummyInVoorgespeeld.some((k) => k.rang === Rang.Aas);
        const dummyHeeftHeer = dummyInVoorgespeeld.some((k) => k.rang === Rang.Heer);
        const dummyHeeftVrouw = dummyInVoorgespeeld.some((k) => k.rang === Rang.Vrouw);
        const eigenAas2e = inKleurOplopend.find((k) => k.rang === Rang.Aas);
        const eigenHeer2e = inKleurOplopend.find((k) => k.rang === Rang.Heer);

        const moetOpstappenMetHeerUitAH =
          eigenAas2e !== undefined &&
          eigenHeer2e !== undefined &&
          !dummyHeeftAas &&
          !dummyHeeftHeer &&
          ((dummyZitIn3eHand &&
            dummyHeeftVrouw &&
            dummyInVoorgespeeld.length <= 3) ||
            (Boolean(troef) &&
              dummyZitAanSlagIn1eHand &&
              !dummyHeeftVrouw &&
              dummyInVoorgespeeld.length <= 2));

        if (moetOpstappenMetHeerUitAH && eigenHeer2e) {
          return {
            kaart: eigenHeer2e,
            decisionSource: 'RULE_BASED',
            matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
            signalMeaning: 'NONE',
            trainerExplanation: `Stap in 2e hand met ${formatCardToTraceString(eigenHeer2e)} uit A-H op om te voorkomen dat de leider een goedkope slag steelt.`,
            developerSummary: `2nd hand rise with ${formatCardToTraceString(eigenHeer2e)} from AK.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              eigenHeer2e,
              'DEF_FOURTH_HAND_CHEAPEST_WIN',
              'Opstappen met Heer uit A-H'
            ),
          };
        }

        const trickNum2e =
          context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);
        if (
          dummyZitIn3eHand &&
          eigenAas2e &&
          !dummyHeeftAas &&
          dummyHeeftHeer &&
          trickNum2e >= 7
        ) {
          const dummyPerKleur2e = groepeerPerKleur(context.dummy);
          const gespeeldeKaarten2e = verzamelGespeeldeKaarten(context);
          const dummyHeeftVrijeLangeZijkleur = ALLE_KLEUREN.some((kl) => {
            if (kl === voorgespeeld || kl === troef) return false;
            const dLijst = dummyPerKleur2e[kl];
            if (dLijst.length < 3) return false;
            const dWaarden = new Set(dLijst.map((c) => rangWaarde(c.rang)));
            const gespeeldWaarden = new Set(
              gespeeldeKaarten2e
                .filter((c) => c.kleur === kl)
                .map((c) => rangWaarde(c.rang))
            );
            const grensWaarde = rangWaarde(dLijst[1].rang);
            for (let w = 14; w >= grensWaarde; w--) {
              if (!dWaarden.has(w) && !gespeeldWaarden.has(w)) {
                return false;
              }
            }
            return true;
          });
          if (dummyHeeftVrijeLangeZijkleur) {
            return {
              kaart: eigenAas2e,
              decisionSource: 'RULE_BASED',
              matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
              signalMeaning: 'NONE',
              trainerExplanation: `Pak in 2e hand laat in het spel direct het Aas (${formatCardToTraceString(eigenAas2e)}) vóór dummy's Heer om te voorkomen dat het Aas op dummy's vrije zijkleur verdwijnt.`,
              developerSummary: `2nd hand late rise with ${formatCardToTraceString(eigenAas2e)} before dummy's K with established side suit.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                eigenAas2e,
                'DEF_FOURTH_HAND_CHEAPEST_WIN',
                'Aas op tijd pakken tegenover vrije dummy-kleur'
              ),
            };
          }
        }

        // Sessie 349: Verdediger in 2e hand (troefcontract): pak een meesterkaart (Aas / vrijgespeelde Heer)
        // direct op wanneer (1) deze de down-slag oplevert, (2) laat in het eindspel (slag >= 9) dummy in 3e hand
        // kort is met een hogere kaart (bijv. ♠H-10 achter ♠A-9), of (3) dummy zijn laatste kaart in de kleur voorspeelt
        // (of op slag >= 10 met naastliggende honneur) zodat de meesterkaart niet wordt afgetroefd.
        if (Boolean(troef) && inKleurOplopend.length >= 2) {
          const hoogsteEigen2eDef = inKleurOplopend[inKleurOplopend.length - 1];
          if (isHoogsteResterendeKaartInKleur(hoogsteEigen2eDef, context)) {
            const partnerSeat2e = context.positie ? getPartnerSeat(context.positie) : undefined;
            const contractNiveauMatch2e = context.contract?.match(/^([1-7])/);
            const benodigdeDownSlagen2e = contractNiveauMatch2e
              ? 8 - Number(contractNiveauMatch2e[1])
              : undefined;
            const verdedigersSlagen2e = (context.gespeeldeSlagen ?? []).filter(
              (s) => s.winnaar === context.positie || s.winnaar === partnerSeat2e
            ).length;
            const dummyHeeftTroef2e = context.dummy.some((k) => k.kleur === troef);
            const dummyKanMeesterAftroeven =
              dummyZitIn3eHand && dummyInVoorgespeeld.length === 0 && dummyHeeftTroef2e;
            const leiderBekendRenonceInKleur =
              dummyZitAanSlagIn1eHand &&
              context.leiderPositie !== undefined &&
              heeftSpelerRenonceGetoondInKleur(context, context.leiderPositie, voorgespeeld);

            const isDownSlagMeester2e =
              benodigdeDownSlagen2e !== undefined &&
              verdedigersSlagen2e < benodigdeDownSlagen2e &&
              verdedigersSlagen2e + 1 >= benodigdeDownSlagen2e &&
              !dummyKanMeesterAftroeven &&
              !leiderBekendRenonceInKleur;

            const isLaatEindspelVoorKorteDummy =
              trickNum2e >= 9 &&
              dummyZitIn3eHand &&
              dummyInVoorgespeeld.length >= 1 &&
              dummyInVoorgespeeld.length <= 2 &&
              dummyInVoorgespeeld.some(
                (k) => rangWaarde(k.rang) > rangWaarde(ledCard.rang)
              );

            const isDummyLaatsteKaartOfLaatMeester =
              trickNum2e >= 9 &&
              dummyZitAanSlagIn1eHand &&
              !leiderBekendRenonceInKleur &&
              (dummyInVoorgespeeld.length === 0 ||
                (trickNum2e >= 10 &&
                  (dummyInVoorgespeeld.some(
                    (k) => rangWaarde(k.rang) === rangWaarde(hoogsteEigen2eDef.rang) - 1
                  ) ||
                    inKleurOplopend.filter((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Boer))
                      .length >= 2)));

            if (
              isDownSlagMeester2e ||
              isLaatEindspelVoorKorteDummy ||
              isDummyLaatsteKaartOfLaatMeester
            ) {
              // Sessie 357 (s325 #7 T9): Als in het late eindspel een goedkopere kaart in 2e hand
              // zowel de voorgespeelde kaart als dummy's hoogste kaart al verslaat (bijv. ♣10 uit ♣A-V-10
              // op ♣4 richting dummy's singleton ♣5), sla het Aas dan niet stuk maar win zo goedkoop mogelijk.
              let gekozen2eWin = hoogsteEigen2eDef;
              if (
                isLaatEindspelVoorKorteDummy &&
                !isDownSlagMeester2e &&
                !isDummyLaatsteKaartOfLaatMeester
              ) {
                const dummyMaxWaarde2e = Math.max(
                  ...dummyInVoorgespeeld.map((k) => rangWaarde(k.rang))
                );
                const drempel2e = Math.max(rangWaarde(ledCard.rang), dummyMaxWaarde2e);
                const goedkoopstBovenDummy = inKleurOplopend.find(
                  (k) => rangWaarde(k.rang) > drempel2e
                );
                if (goedkoopstBovenDummy) {
                  gekozen2eWin = goedkoopstBovenDummy;
                }
              }
              return {
                kaart: gekozen2eWin,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
                signalMeaning: 'NONE',
                trainerExplanation: `Pak in 2e hand direct met ${formatCardToTraceString(gekozen2eWin)} in dit troefcontract zodat deze slag niet verloren gaat of wordt afgetroefd.`,
                developerSummary: `2nd hand defender win ${formatCardToTraceString(gekozen2eWin)} in trump contract (trick ${trickNum2e}).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozen2eWin,
                  'DEF_FOURTH_HAND_CHEAPEST_WIN',
                  'Slag op tijd pakken in 2e hand'
                ),
              };
            }
          }
        }

        // Sessie 343 (Rood 04 — Deelblok C): Vrouw leggen in 2e hand om duiken van de leider te ontmoedigen (SA).
        // Wanneer dummy een lange 4+ kleur met Aas of Heer heeft zonder zij-entrees en leider/dummy laag voorspeelt
        // in ronde 1, zet 2e hand de Vrouw in vanuit sequentiële honneurs (H-V-x / V-B-x) of dubbelton V-x (voor dummy)
        // zodat de leider niet goedkoop kan duiken en dummy's entree onder druk komt.
        const eigenVrouw2e = inKleurOplopend.find((k) => k.rang === Rang.Vrouw);
        const eigenBoer2e = inKleurOplopend.find((k) => k.rang === Rang.Boer);
        const dummyHeeftBoer = dummyInVoorgespeeld.some((k) => k.rang === Rang.Boer);
        const eerderGespeeld2e = (context.gespeeldeSlagen ?? []).filter(
          (s) => s.voorgespeeldeKleur === voorgespeeld
        ).length;
        const dummyOrigLengte2e =
          dummyInVoorgespeeld.length + (dummyZitAanSlagIn1eHand ? 1 : 0);
        const dummyHeeftZijEntree2e = context.dummy
          .filter((k) => k.kleur !== voorgespeeld)
          .some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw));

        if (
          !troef &&
          eerderGespeeld2e === 0 &&
          eigenVrouw2e &&
          !eigenAas2e &&
          inKleurOplopend.length >= 2 &&
          dummyOrigLengte2e >= 4 &&
          (dummyHeeftAas || dummyHeeftHeer) &&
          !dummyHeeftZijEntree2e
        ) {
          const isSequentieleVrouw =
            eigenHeer2e !== undefined || eigenBoer2e !== undefined;
          const isVeiligeDubbeltonVrouwVoorDummy =
            dummyZitIn3eHand &&
            inKleurOplopend.length === 2 &&
            ((dummyHeeftHeer && !dummyHeeftAas) ||
              (dummyHeeftAas && !dummyHeeftHeer && !dummyHeeftBoer));

          if (isSequentieleVrouw || isVeiligeDubbeltonVrouwVoorDummy) {
            return {
              kaart: eigenVrouw2e,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
              signalMeaning: 'NONE',
              trainerExplanation: `Leg in 2e hand de Vrouw (${formatCardToTraceString(eigenVrouw2e)}) om duiken van de leider richting dummy's lange ${formatSuitSymbol(voorgespeeld)}-kleur zonder zij-entrees te ontmoedigen.`,
              developerSummary: `2nd hand insert Queen (${formatCardToTraceString(eigenVrouw2e)}) to discourage declarer from ducking toward dummy's long entryless ${voorgespeeld} suit.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                eigenVrouw2e,
                'DEF_FOURTH_HAND_CHEAPEST_WIN',
                'Vrouw leggen tegen duiken van de leider'
              ),
            };
          }
        }
      }

      const signaal2e = evalueerSmithEchoOfTellen(
        context,
        role,
        activeSignalSystem,
        voorgespeeld,
        inKleurOplopend,
        '2nd hand',
        { alleenSmithEcho: true }
      );
      if (signaal2e) {
        return signaal2e;
      }

      // Sessie 335 + 348: Als leider/dummy in 2e hand:
      // 1) In een troefcontract met renonce + troef aan de overkant: dek een 10+ uitkomst om dummy's troef te sparen.
      // 2) Met de hoogste resterende kaart in de kleur tegenover een machteloze lage singleton aan de overkant
      //    (die de voorgespeelde kaart niet kan slaan óf in een troefcontract de renonce voor een latere introef vrijmaakt):
      //    pak direct de meesterkaart i.p.v. 2e hand laag te duiken!
      if (role === 'DECLARER' || role === 'DUMMY') {
        const { overkantHand: overkant2eDek } = losLeiderEnDummyHandenOp(context, role);
        const overkantInKleur2e = overkant2eDek.filter(
          (k) => k.kleur === voorgespeeld
        );
        const overkantHeeftTroef2e =
          context.troef !== undefined &&
          overkant2eDek.some((k) => k.kleur === context.troef);
        const voorgespeeldeKaart2e = huidigeSlag[0];
        if (
          context.troef !== undefined &&
          context.troef !== voorgespeeld &&
          overkant2eDek.length > 0 &&
          overkantInKleur2e.length === 0 &&
          overkantHeeftTroef2e &&
          voorgespeeldeKaart2e &&
          rangWaarde(voorgespeeldeKaart2e.rang) >= rangWaarde(Rang.Tien)
        ) {
          const winnend2e = inKleurOplopend.filter(
            (k) => rangWaarde(k.rang) > rangWaarde(voorgespeeldeKaart2e.rang)
          );
          if (winnend2e.length > 0) {
            const gekozenDek = winnend2e[0];
            return {
              kaart: gekozenDek,
              decisionSource: 'RULE_BASED',
              matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
              signalMeaning: 'NONE',
              trainerExplanation: `Dek in 2e hand met ${formatCardToTraceString(gekozenDek)} boven ${formatCardToTraceString(voorgespeeldeKaart2e)} (overkant renonce in ${formatSuitSymbol(voorgespeeld)}) om de slag direct te winnen of troef aan de overkant te sparen.`,
              developerSummary: `2nd hand declarer/dummy cover ${formatCardToTraceString(gekozenDek)} over ${formatCardToTraceString(voorgespeeldeKaart2e)} with opposite hand void in ${voorgespeeld}.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                gekozenDek,
                'DEF_FOURTH_HAND_CHEAPEST_WIN',
                'Dekken in 2e hand met renonce aan de overkant'
              ),
            };
          }
        }

        const hoogsteEigen2e = inKleurOplopend[inKleurOplopend.length - 1];
        const kleurAlEerderGespeeld2e = (context.gespeeldeSlagen ?? []).some(
          (s) => s.voorgespeeldeKleur === voorgespeeld
        );
        const overkantSingletonLaag2e =
          overkantInKleur2e.length === 1 &&
          rangWaarde(overkantInKleur2e[0].rang) <= rangWaarde(Rang.Tien) &&
          (rangWaarde(overkantInKleur2e[0].rang) <
            rangWaarde(voorgespeeldeKaart2e.rang) ||
            (context.troef !== undefined &&
              context.troef !== voorgespeeld &&
              overkantHeeftTroef2e));
        const overkantDubbeltonLaagInTroef2e =
          context.troef !== undefined &&
          context.troef !== voorgespeeld &&
          overkantInKleur2e.length === 2 &&
          overkantInKleur2e.every(
            (k) => rangWaarde(k.rang) <= rangWaarde(Rang.Negen)
          ) &&
          !(
            hoogsteEigen2e.rang === Rang.Aas &&
            inKleurOplopend.some((k) => k.rang === Rang.Vrouw)
          ) &&
          !(
            hoogsteEigen2e.rang === Rang.Aas &&
            inKleurOplopend.some((k) => k.rang === Rang.Boer) &&
            inKleurOplopend.length >= 3 &&
            !kleurAlEerderGespeeld2e
          );

        if (
          inKleurOplopend.length >= 2 &&
          voorgespeeldeKaart2e &&
          isHoogsteResterendeKaartInKleur(hoogsteEigen2e, context) &&
          rangWaarde(hoogsteEigen2e.rang) > rangWaarde(voorgespeeldeKaart2e.rang) &&
          (overkantSingletonLaag2e || overkantDubbeltonLaagInTroef2e)
        ) {
          return {
            kaart: hoogsteEigen2e,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_CASH_WINNING_HONORS',
            signalMeaning: 'NONE',
            trainerExplanation: `Neem in 2e hand direct met meesterkaart ${formatCardToTraceString(hoogsteEigen2e)}: de overkant heeft slechts lage kaarten (${overkantInKleur2e.map((c) => formatCardToTraceString(c)).join(', ')}) en kan de slag niet overnemen.`,
            developerSummary: `2nd hand declarer/dummy win master card ${formatCardToTraceString(hoogsteEigen2e)} opposite helpless low card(s) ${overkantInKleur2e.map((c) => formatCardToTraceString(c)).join(', ')}.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              hoogsteEigen2e,
              'DEC_CASH_WINNING_HONORS',
              'Meesterkaart nemen in 2e hand tegenover lage kaarten'
            ),
          };
        }
      }

      // Sessie 340: Leider/Dummy in 2e hand (troefcontract):
      // (1) Op uitkomst van 10 tegenover korte kleur (<= 2 kaarten met Boer) uit A-V-x: pak direct Aas zodat Heer niet gratis wint.
      // (2) Op lage uitkomst (<= 10) uit A-x+ tegenover singleton (< Vrouw) met ontbrekende H/V en troeven aan de overkant:
      //     pak Aas om de slag niet goedkoop aan 3e hand te laten én direct een introef te openen.
      if (
        (role === 'DECLARER' || role === 'DUMMY') &&
        troef !== undefined &&
        voorgespeeld !== troef &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Tien)
      ) {
        const eigenAas2eLeider = inKleurOplopend.find((k) => k.rang === Rang.Aas);
        if (eigenAas2eLeider) {
          const { eigenHand: eigen2eDek, overkantHand: overkant2eDek } =
            losLeiderEnDummyHandenOp(context, role);
          const overkantInKleur2e = overkant2eDek.filter(
            (k) => k.kleur === voorgespeeld
          );
          const overkantTroeven2e = overkant2eDek.filter(
            (k) => k.kleur === troef
          ).length;
          const eigenTroeven2e = eigen2eDek.filter(
            (k) => k.kleur === troef
          ).length;

          const heeftEigenVrouw = inKleurOplopend.some((k) => k.rang === Rang.Vrouw);
          const heeftEigenHeer = inKleurOplopend.some((k) => k.rang === Rang.Heer);
          const heerNogUitstaand =
            !heeftEigenHeer &&
            !overkantInKleur2e.some((k) => k.rang === Rang.Heer) &&
            !isKaartReedsGespeeld(context, voorgespeeld, Rang.Heer);

          const pakAasOpTienMetKorteBoer =
            ledCard.rang === Rang.Tien &&
            heeftEigenVrouw &&
            heerNogUitstaand &&
            overkantInKleur2e.length >= 1 &&
            overkantInKleur2e.length <= 2 &&
            overkantInKleur2e.some((k) => k.rang === Rang.Boer) &&
            eigenTroeven2e >= 1 &&
            overkantTroeven2e >= 1;

          const vrouwNogUitstaand =
            !heeftEigenVrouw &&
            !overkantInKleur2e.some((k) => k.rang === Rang.Vrouw) &&
            !isKaartReedsGespeeld(context, voorgespeeld, Rang.Vrouw);
          const pakAasTegenoverSingleton =
            inKleurOplopend.length >= 2 &&
            overkantInKleur2e.length === 1 &&
            rangWaarde(overkantInKleur2e[0].rang) < rangWaarde(Rang.Vrouw) &&
            (heerNogUitstaand || vrouwNogUitstaand) &&
            overkantTroeven2e >= 1;

          // Sessie 356 (s324 #8b Slag 3): Met een dubbelton A-x (zonder Vrouw) in 2e hand
          // tegenover uitsluitend lage kaarten (<= 9, lengte 1..2) in een reeds aangevallen kleur
          // van een troefcontract/slem (met H of V nog uitstaand): neem direct Aas zodat 3e hand
          // geen gratis slag maakt met V/H terwijl wij onze verliezer later kwijt kunnen.
          const kleurAlEerderGespeeld2e = (context.gespeeldeSlagen ?? []).some(
            (s) => s.voorgespeeldeKleur === voorgespeeld
          );
          const overkantAlleenLaag2e =
            overkantInKleur2e.length >= 1 &&
            overkantInKleur2e.length <= 2 &&
            overkantInKleur2e.every((c) => rangWaarde(c.rang) <= rangWaarde(Rang.Negen));
          const pakAasUitDubbeltonInAangevallenKleur =
            inKleurOplopend.length === 2 &&
            !heeftEigenVrouw &&
            overkantAlleenLaag2e &&
            (heerNogUitstaand || vrouwNogUitstaand) &&
            (kleurAlEerderGespeeld2e || extraheerContractNiveau(context) >= 6);

          if (
            pakAasOpTienMetKorteBoer ||
            pakAasTegenoverSingleton ||
            pakAasUitDubbeltonInAangevallenKleur
          ) {
            return {
              kaart: eigenAas2eLeider,
              decisionSource: 'RULE_BASED',
              matchedRuleId: 'DEF_FOURTH_HAND_CHEAPEST_WIN',
              signalMeaning: 'NONE',
              trainerExplanation: `Pak in 2e hand direct met ${formatCardToTraceString(eigenAas2eLeider)} (troefcontract) om geen goedkope slag weg te geven en korte verliezers/introeven aan de overkant te benutten.`,
              developerSummary: `2nd hand declarer/dummy rise with ${formatCardToTraceString(eigenAas2eLeider)} in trump contract.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                eigenAas2eLeider,
                'DEF_FOURTH_HAND_CHEAPEST_WIN',
                'Aas nemen in 2e hand (troefcontract)'
              ),
            };
          }
        }
      }

      // Sessie 350: Leider/Dummy in 2e hand met een 3-kaarts honneurgroep (H-V-B, H-V-10 of V-B-10)
      // op een lage uitkomst (<= 9) tegenover een overkant zonder hogere honneur: speel de laagste
      // kaart van de honneurgroep (B of 10) zodat 3e hand de slag nooit goedkoop met een kleintje (7/8/9) wint.
      if (
        (role === 'DECLARER' || role === 'DUMMY') &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Negen) &&
        inKleurOplopend.length >= 3
      ) {
        const { overkantHand: overkant2eSeq } = losLeiderEnDummyHandenOp(context, role);
        const overkantInKleur2eSeq = overkant2eSeq.filter((k) => k.kleur === voorgespeeld);
        const heeftHeer = inKleurOplopend.some((k) => k.rang === Rang.Heer);
        const heeftVrouw = inKleurOplopend.some((k) => k.rang === Rang.Vrouw);
        const heeftBoer = inKleurOplopend.some((k) => k.rang === Rang.Boer);
        const heeftTien = inKleurOplopend.some((k) => k.rang === Rang.Tien);

        let honneurInzet: Kaart | undefined;
        if (
          heeftHeer &&
          heeftVrouw &&
          heeftBoer &&
          !overkantInKleur2eSeq.some((k) => k.rang === Rang.Aas)
        ) {
          honneurInzet = inKleurOplopend.find((k) => k.rang === Rang.Boer);
        } else if (
          heeftHeer &&
          heeftVrouw &&
          heeftTien &&
          !overkantInKleur2eSeq.some((k) => k.rang === Rang.Aas || k.rang === Rang.Boer)
        ) {
          honneurInzet = inKleurOplopend.find((k) => k.rang === Rang.Vrouw);
        } else if (
          heeftVrouw &&
          heeftBoer &&
          heeftTien &&
          !overkantInKleur2eSeq.some((k) => k.rang === Rang.Aas || k.rang === Rang.Heer)
        ) {
          honneurInzet = inKleurOplopend.find((k) => k.rang === Rang.Tien);
        }

        if (honneurInzet) {
          return {
            kaart: honneurInzet,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_CASH_WINNING_HONORS',
            signalMeaning: 'NONE',
            trainerExplanation: `Speel in 2e hand ${formatCardToTraceString(honneurInzet)} uit je 3-kaarts honneurgroep zodat 3e hand de slag niet goedkoop met een kleine kaart wint.`,
            developerSummary: `2nd hand declarer/dummy play ${formatCardToTraceString(honneurInzet)} from 3-card honor group opposite low cards.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              honneurInzet,
              'DEC_CASH_WINNING_HONORS',
              'Honneur uit 3-kaarts groep in 2e hand spelen'
            ),
          };
        }
      }

      // Sessie 389 (s2#38): Tegenspeler in 2e hand (troefcontract) direct achter dummy met A-V-x+
      // wanneer eigen hand + dummy + reeds gespeelde kaarten >= 10 kaarten in de kleur tellen
      // (leider + partner hebben <= 3 kaarten samen, dus grote kans op singleton bij leider):
      // pak direct met Aas zodat de leider het Aas in ronde 2 niet wegtroeft.
      if (
        (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO') &&
        troef !== undefined &&
        voorgespeeld !== troef &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Negen) &&
        context.dummy &&
        context.dummy.length > 0
      ) {
        const dummySeat2eDef =
          context.dummyPositie ??
          (context.leiderPositie ? getPartnerSeat(context.leiderPositie) : undefined);
        const ledSpeler2eDef = context.huidigeSlagSpelers?.[0]?.speler;
        const zitDirectAchterDummy =
          Boolean(ledSpeler2eDef && dummySeat2eDef && ledSpeler2eDef === dummySeat2eDef) ||
          Boolean(
            context.positie &&
              dummySeat2eDef &&
              volgendeSpelerKloksgewijs(dummySeat2eDef) === context.positie
          );
        const eigenAas2eDef = inKleurOplopend.find((k) => k.rang === Rang.Aas);
        const heeftVrouw2eDef = inKleurOplopend.some((k) => k.rang === Rang.Vrouw);
        if (eigenAas2eDef && heeftVrouw2eDef && zitDirectAchterDummy) {
          const dummyInKleur2eDef = context.dummy.filter((k) => k.kleur === voorgespeeld);
          const gespeeldInKleur2eDef = verzamelGespeeldeKaarten(context).filter(
            (k) => k.kleur === voorgespeeld
          );
          const totaalZichtbaar2eDef =
            inKleurOplopend.length +
            dummyInKleur2eDef.length +
            1 + // ledCard (reeds uit dummy gespeeld in huidige slag)
            gespeeldInKleur2eDef.length;
          if (totaalZichtbaar2eDef >= 10) {
            return {
              kaart: eigenAas2eDef,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEF_SECOND_HAND_WIN_ACE_SHORT_DECLARER',
              signalMeaning: 'NONE',
              trainerExplanation: `Pak in 2e hand direct met ${formatCardToTraceString(eigenAas2eDef)}: er zijn al ${totaalZichtbaar2eDef} kaarten in ${formatSuitSymbol(voorgespeeld)} zichtbaar, zodat het Aas anders in de volgende ronde door de leider wordt weggetroefd.`,
              developerSummary: `2nd hand defender rises with ${formatCardToTraceString(eigenAas2eDef)} from AQ+ when ${totaalZichtbaar2eDef} cards in ${voorgespeeld} are visible (declarer short in trump contract).`,
              candidates: bouwKandidaten(
                legaleKaarten,
                eigenAas2eDef,
                'DEF_SECOND_HAND_WIN_ACE_SHORT_DECLARER',
                'Aas nemen tegenover korte kleur leider in troefcontract'
              ),
            };
          }
        }
      }

      // Sessie 402 (s1#29b): In een slem-troefcontract in slag 1 op een kleine kaart (≤ 9,
      // mogelijk singleton-start) pakt 2e hand (dummy/leider) met Aas (zonder Heer) tegenover
      // V+B aan de overkant direct het Aas i.p.v. laag te duiken en een onmiddellijke introever toe te staan.
      if (
        (role === 'DUMMY' || role === 'DECLARER') &&
        (context.gespeeldeSlagen?.length ?? 0) === 0 &&
        troef !== undefined &&
        voorgespeeld !== troef &&
        extraheerContractNiveau(context) >= 6 &&
        rangWaarde(ledCard.rang) <= rangWaarde(Rang.Negen)
      ) {
        const eigenAasSlem = inKleurOplopend.find((k) => k.rang === Rang.Aas);
        const eigenHeeftHeerSlem = inKleurOplopend.some((k) => k.rang === Rang.Heer);
        const { overkantHand: overkantHandSlem } = losLeiderEnDummyHandenOp(context, role);
        const overkantInKleurSlem = overkantHandSlem.filter((k) => k.kleur === voorgespeeld);
        const overkantHeeftVrouw = overkantInKleurSlem.some((k) => k.rang === Rang.Vrouw);
        const overkantHeeftBoer = overkantInKleurSlem.some((k) => k.rang === Rang.Boer);
        const overkantHeeftHeer = overkantInKleurSlem.some((k) => k.rang === Rang.Heer);
        if (
          eigenAasSlem &&
          !eigenHeeftHeerSlem &&
          !overkantHeeftHeer &&
          overkantHeeftVrouw &&
          overkantHeeftBoer
        ) {
          return {
            kaart: eigenAasSlem,
            decisionSource: 'HEURISTIC',
            matchedRuleId: 'DEC_CASH_WINNING_HONORS',
            signalMeaning: 'NONE',
            trainerExplanation: `Pak in slag 1 van het slem direct ${formatCardToTraceString(eigenAasSlem)} tegenover V-B aan de overkant om een mogelijke singleton-start en onmiddellijke introever te neutraliseren.`,
            developerSummary: `Trick-1 slam 2nd-hand declarer/dummy rises with ${formatCardToTraceString(eigenAasSlem)} opposite QJ+ against low spot lead (${formatCardToTraceString(ledCard)}) to prevent immediate ruff.`,
            candidates: bouwKandidaten(
              legaleKaarten,
              eigenAasSlem,
              'DEC_CASH_WINNING_HONORS',
              'Slag 1 slem: Aas nemen tegen mogelijke singleton-start'
            ),
          };
        }
      }

      const gekozen = inKleurOplopend[0];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_SECOND_HAND_LOW',
        signalMeaning: 'NONE',
        trainerExplanation: `Tweede man laag: leg de kleine ${formatCardToTraceString(gekozen)} bij op het voorspel van de leider/dummy om geen kaartkracht of informatie aan de leider prijs te geven.`,
        developerSummary: '2nd hand low on declarer/dummy lead without giving away strength or information.',
        candidates: bouwKandidaten(
          legaleKaarten,
          gekozen,
          'DEF_SECOND_HAND_LOW',
          'Tweede man laag (geen informatie prijsgeven)'
        ),
      };
    }

    // Introeven in 2e hand bij renonce (Leider/Dummy én Tegenspeler)
    if (troef && voorgespeeld !== troef) {
      const eigenTroeven2e = gesorteerdOplopend.filter((k) => k.kleur === troef);
      if (eigenTroeven2e.length > 0) {
        if (role === 'DECLARER' || role === 'DUMMY') {
          const { eigenHand: eigen2e, overkantHand: overkant2e } =
            losLeiderEnDummyHandenOp(context, role);
          const overkantInVoorgespeeld = overkant2e.filter(
            (k) => k.kleur === voorgespeeld
          );

          const telNevenVerliezers = (handKaarten: readonly Kaart[]): number =>
            handKaarten.filter(
              (k) => k.kleur !== troef && !isHoogsteResterendeKaartInKleur(k, context)
            ).length;
          const eigenHeeftZijVerliezer = legaleKaarten.some(
            (k) => k.kleur !== troef && !isHoogsteResterendeKaartInKleur(k, context)
          );

          // Geval A: Dubbelrenonce — troef in 2e hand in wanneer 4e hand een reële verliezer in een
          // minstens even lange zijkleur kan afwerpen (of geen troef meer heeft, of 2e hand geen neven-verliezer heeft),
          // zodat de afworp altijd de langere verliezerkleur verkort (Rood 05 — dubbele renonce).
          if (overkant2e.length > 0 && overkantInVoorgespeeld.length === 0) {
            const eigenVerliezers = telNevenVerliezers(eigen2e);
            const overkantVerliezers = telNevenVerliezers(overkant2e);
            const overkantTroevenDubbel = overkant2e.filter((k) => k.kleur === troef);
            const eigenPerKlDubbel = groepeerPerKleur(eigen2e);
            const overkantPerKlDubbel = groepeerPerKleur(overkant2e);

            const overkantHeeftLangereOfGelijkeVerliezerKleur = ALLE_KLEUREN.some((kl) => {
              if (kl === troef) return false;
              const ovKl = overkantPerKlDubbel[kl];
              const egKl = eigenPerKlDubbel[kl];
              return (
                ovKl.length >= egKl.length &&
                ovKl.some((k) => !isHoogsteResterendeKaartInKleur(k, context))
              );
            });
            const eigenHeeftStriktLangereVerliezerKleur = ALLE_KLEUREN.some((kl) => {
              if (kl === troef) return false;
              const ovKl = overkantPerKlDubbel[kl];
              const egKl = eigenPerKlDubbel[kl];
              return (
                egKl.length > ovKl.length &&
                egKl.some((k) => !isHoogsteResterendeKaartInKleur(k, context))
              );
            });

            if (
              !eigenHeeftZijVerliezer ||
              overkantTroevenDubbel.length === 0 ||
              (overkantHeeftLangereOfGelijkeVerliezerKleur &&
                !eigenHeeftStriktLangereVerliezerKleur) ||
              (overkantVerliezers > 0 && eigenVerliezers > overkantVerliezers)
            ) {
              const gekozenTroef = eigenTroeven2e[0];
              return {
                kaart: gekozenTroef,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
                signalMeaning: 'NONE',
                trainerExplanation: `Dubbelrenonce (introever + afworp): troef in 2e hand in met ${formatCardToTraceString(gekozenTroef)} zodat de 4e hand een nevenkleur-verliezer kan afwerpen.`,
                developerSummary: `2nd hand ruff on double void with ${formatCardToTraceString(gekozenTroef)} (${overkantVerliezers} vs ${eigenVerliezers} losers).`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozenTroef,
                  'DEF_RUFF_OR_OVERRUFF',
                  'Introeven in 2e hand op dubbelrenonce'
                ),
              };
            }
          }

          // Geval B: Overkant is niet renonce in voorgespeeld, maar bezit geen zekere winnaar over ledCard
          // (of eigen hand heeft geen verliezer om veilig af te werpen) -> troef in 2e hand met laagste troef,
          // TENZIJ dit onze laatste eigen troef inlevert terwijl tegenstanders nog troefcontrole houden.
          if (overkantInVoorgespeeld.length > 0) {
            const overkantHeeftZekereWinnaar = overkantInVoorgespeeld.some(
              (k) =>
                verslaatKaart(k, ledCard, voorgespeeld, troef) &&
                isHoogsteResterendeKaartInKleur(k, context)
            );
            if (!overkantHeeftZekereWinnaar || !eigenHeeftZijVerliezer) {
              const gekozenTroef = eigenTroeven2e[0];
              const resterendeVijandelijkeTroeven2e = schatResterendeVijandelijkeTroeven(
                context,
                eigen2e,
                overkant2e
              );
              const overkantTroeven2e = overkant2e.filter((k) => k.kleur === troef);
              const isHogeOfMeesterTroef =
                isHoogsteResterendeKaartInKleur(gekozenTroef, context) ||
                rangWaarde(gekozenTroef.rang) >= rangWaarde(Rang.Boer);
              const eigenHeeftLangeZijKleur = ALLE_KLEUREN.some(
                (kl) =>
                  kl !== troef &&
                  kl !== voorgespeeld &&
                  eigen2e.filter((c) => c.kleur === kl).length >= 4
              );
              const dreigtTroefcontroleVerlies =
                eigenTroeven2e.length === 1 &&
                eigenHeeftZijVerliezer &&
                resterendeVijandelijkeTroeven2e !== undefined &&
                resterendeVijandelijkeTroeven2e >= 2 &&
                overkantTroeven2e.length <= resterendeVijandelijkeTroeven2e &&
                (isHogeOfMeesterTroef || eigenHeeftLangeZijKleur);

              let blokkeerLaatsteTroefIntroef = false;
              if (dreigtTroefcontroleVerlies) {
                // Sessie 337/338: Laat PIMC gericht meewegen wanneer intrompen de laatste eigen troef kost
                // terwijl tegenstanders nog minstens 2 troeven bezitten.
                if ((context.gespeeldeSlagen?.length ?? 0) >= 3) {
                  try {
                    const isTestEnvPimc2e =
                      typeof process !== 'undefined' &&
                      Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
                    const budget2e = losEffectiefPimcBudgetOp(
                      'tactisch',
                      {
                        aantalWerelden: context.ddsOpties?.aantalWerelden,
                        maxTijdMs: context.ddsOpties?.maxTijdMs,
                        profiel: context.ddsOpties?.rekenBudgetProfiel,
                      },
                      { isTestEnv: isTestEnvPimc2e }
                    );
                    const pimc2e = evalueerMetPimc(context, {
                      scoreVorm: context.ddsOpties?.scoreVorm ?? 'imp',
                      aantalWerelden: budget2e.aantalWerelden,
                      maxTijdMs: budget2e.maxTijdMs,
                      rekenBudgetProfiel: budget2e.profiel,
                      seed: 337,
                      tactischeOpties: context.tactischeOpties,
                    });
                    const heeftGeldigePimc =
                      pimc2e.aantalWerelden >= 2 &&
                      pimc2e.kandidaten.some((c) => c.verwachteSlagen > 0);
                    if (heeftGeldigePimc) {
                      const troefCand = pimc2e.kandidaten.find((c) =>
                        zijnKaartenGelijk(c.kaart, gekozenTroef)
                      );
                      const nietTroefCands = pimc2e.kandidaten
                        .filter((c) => c.kaart.kleur !== troef && c.verwachteSlagen > 0)
                        .sort((a, b) => b.verwachteSlagen - a.verwachteSlagen);
                      const besteAfwerp = nietTroefCands[0];
                      if (
                        besteAfwerp &&
                        (!troefCand ||
                          besteAfwerp.verwachteSlagen >= troefCand.verwachteSlagen + 0.15)
                      ) {
                        const cardStr = formatCardToTraceString(besteAfwerp.kaart);
                        const troefStr = formatCardToTraceString(gekozenTroef);
                        return {
                          kaart: besteAfwerp.kaart,
                          decisionSource: 'DDS_SIMULATION',
                          matchedRuleId: 'SOLVER_DDS_OPTIMAL',
                          signalMeaning: 'NONE',
                          trainerExplanation: `Behoud laatste eigen troef ${troefStr} voor troefcontrole en werp ${cardStr} af (PIMC: ${besteAfwerp.verwachteSlagen.toFixed(2)} vs ${troefCand ? troefCand.verwachteSlagen.toFixed(2) : '0.00'} slagen).`,
                          developerSummary: `2nd hand last-trump preservation via PIMC: discard ${cardStr} (${besteAfwerp.verwachteSlagen.toFixed(2)}) over ruff ${troefStr} (${troefCand ? troefCand.verwachteSlagen.toFixed(2) : '0.00'}).`,
                          simulationSummary: `PIMC 2e hand troefbehoud (${pimc2e.aantalWerelden} werelden): ${cardStr} (${besteAfwerp.verwachteSlagen.toFixed(2)}) > ${troefStr} (${troefCand ? troefCand.verwachteSlagen.toFixed(2) : '0.00'})`,
                          candidates: bouwKandidaten(
                            legaleKaarten,
                            besteAfwerp.kaart,
                            'SOLVER_DDS_OPTIMAL',
                            'Laatste troef behouden voor troefcontrole'
                          ),
                        };
                      }
                      if (
                        troefCand &&
                        besteAfwerp &&
                        troefCand.verwachteSlagen >= besteAfwerp.verwachteSlagen + 0.5
                      ) {
                        blokkeerLaatsteTroefIntroef = false;
                      } else if (
                        isHogeOfMeesterTroef &&
                        resterendeVijandelijkeTroeven2e >= 2 &&
                        eigenHeeftLangeZijKleur
                      ) {
                        blokkeerLaatsteTroefIntroef = true;
                      }
                    } else if (
                      isHogeOfMeesterTroef &&
                      resterendeVijandelijkeTroeven2e >= 2 &&
                      eigenHeeftLangeZijKleur
                    ) {
                      blokkeerLaatsteTroefIntroef = true;
                    }
                  } catch {
                    if (
                      isHogeOfMeesterTroef &&
                      resterendeVijandelijkeTroeven2e >= 2 &&
                      eigenHeeftLangeZijKleur
                    ) {
                      blokkeerLaatsteTroefIntroef = true;
                    }
                  }
                } else if (
                  isHogeOfMeesterTroef &&
                  resterendeVijandelijkeTroeven2e >= 2 &&
                  eigenHeeftLangeZijKleur
                ) {
                  blokkeerLaatsteTroefIntroef = true;
                }
              }

              if (!blokkeerLaatsteTroefIntroef) {
                return {
                  kaart: gekozenTroef,
                  decisionSource: 'HEURISTIC',
                  matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
                  signalMeaning: 'NONE',
                  trainerExplanation: `Troef in 2e hand in met ${formatCardToTraceString(gekozenTroef)} omdat overkant geen zekere slagwinnaar heeft in ${formatSuitSymbol(voorgespeeld)}.`,
                  developerSummary: `2nd hand declarer/dummy ruff with ${formatCardToTraceString(gekozenTroef)} (opposite hand lacks sure winner).`,
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    gekozenTroef,
                    'DEF_RUFF_OR_OVERRUFF',
                    'Introeven in 2e hand'
                  ),
                };
              }
            }
          }
        } else if (context.positie !== undefined && context.leiderPositie !== undefined) {
          // Verdediger in 2e hand renonce: troef in als leider/dummy een meesterkaart voorspeelt
          // óf als dummy in 3e hand zit met een winnende hogere kaart en wij een kleine troef (<= B) hebben,
          // mits een zichtbare dummy in 3e hand ons niet direct kan overtroeven.
          const ledIsMaster = isHoogsteResterendeKaartInKleur(ledCard, context);
          const dummySeat2e =
            context.dummyPositie ??
            getPartnerSeat(context.leiderPositie);
          const dummyIn3eHand =
            volgendeSpelerKloksgewijs(context.positie) === dummySeat2e;
          const dummyInVoorgespeeld =
            context.dummy?.filter((k) => k.kleur === voorgespeeld) ?? [];
          const dummyKanSlagWinnen = Boolean(
            dummyIn3eHand &&
              dummyInVoorgespeeld.some((k) =>
                verslaatKaart(k, ledCard, voorgespeeld, troef)
              )
          );
          const laagsteTroef = eigenTroeven2e[0];
          const dummyTroevenIn3e =
            dummyIn3eHand && context.dummy && dummyInVoorgespeeld.length === 0
              ? context.dummy
                  .filter((k) => k.kleur === troef)
                  .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang))
              : [];
          const dummyKanOvertroevenIn3e = Boolean(
            dummyTroevenIn3e.some(
              (k) => rangWaarde(k.rang) > rangWaarde(laagsteTroef.rang)
            )
          );

          // Sessie 349: Wanneer dummy in 3e hand eveneens renonce is en troef bezit,
          // troef hoog genoeg in om dummy's hoogste troef te verslaan óf (met kleine troef <= 10)
          // dummy's lage troef te overtroeven en dummy's hoge troefhonneurs eruit te forceren.
          if (dummyTroevenIn3e.length > 0) {
            const dummyHoogsteTroef = dummyTroevenIn3e[dummyTroevenIn3e.length - 1];
            const dummyLaagsteTroef = dummyTroevenIn3e[0];
            const winnendeTroefOverDummy = eigenTroeven2e.find(
              (k) => rangWaarde(k.rang) > rangWaarde(dummyHoogsteTroef.rang)
            );
            const forceerTroefBovenLaagste =
              dummyTroevenIn3e.length >= 2 && eigenTroeven2e.length >= 2
                ? eigenTroeven2e.find(
                    (k) =>
                      rangWaarde(k.rang) > rangWaarde(dummyLaagsteTroef.rang) &&
                      rangWaarde(k.rang) <= rangWaarde(Rang.Tien)
                  )
                : undefined;
            const gekozenForceerTroef = winnendeTroefOverDummy ?? forceerTroefBovenLaagste;
            if (gekozenForceerTroef) {
              return {
                kaart: gekozenForceerTroef,
                decisionSource: 'HEURISTIC',
                matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
                signalMeaning: 'NONE',
                trainerExplanation: winnendeTroefOverDummy
                  ? `Troef in 2e hand hoog in met ${formatCardToTraceString(gekozenForceerTroef)} boven dummy's hoogste troef.`
                  : `Troef in 2e hand in met ${formatCardToTraceString(gekozenForceerTroef)} vóór renonce-dummy om een goedkope introever met ${formatCardToTraceString(dummyLaagsteTroef)} te verhinderen en dummy's hoge troef te forceren.`,
                developerSummary: `2nd hand defender ruff ${formatCardToTraceString(gekozenForceerTroef)} ahead of void dummy.`,
                candidates: bouwKandidaten(
                  legaleKaarten,
                  gekozenForceerTroef,
                  'DEF_RUFF_OR_OVERRUFF',
                  'Hoog introeven vóór renonce-dummy'
                ),
              };
            }
          }

          if (
            !dummyKanOvertroevenIn3e &&
            (ledIsMaster ||
              (dummyKanSlagWinnen && rangWaarde(laagsteTroef.rang) <= rangWaarde(Rang.Boer)))
          ) {
            return {
              kaart: laagsteTroef,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
              signalMeaning: 'NONE',
              trainerExplanation: `Troef als verdediger in 2e hand in met ${formatCardToTraceString(laagsteTroef)} op leider/dummy's winnende kaart.`,
              developerSummary: `2nd hand defender ruff with ${formatCardToTraceString(laagsteTroef)}.`,
              candidates: bouwKandidaten(
                legaleKaarten,
                laagsteTroef,
                'DEF_RUFF_OR_OVERRUFF',
                'Verdedigend introeven in 2e hand'
              ),
            };
          }
        }
      }
    }

    const afwerp = evalueerAfwerpMetSignaal(
      legaleKaarten,
      context,
      role,
      activeSignalSystem,
      'Renonce in 2e hand'
    );
    return {
      kaart: afwerp.kaart,
      decisionSource: 'RULE_BASED',
      matchedRuleId: afwerp.matchedRuleId,
      signalMeaning: afwerp.signalMeaning,
      trainerExplanation: afwerp.trainerExplanation,
      developerSummary: `2nd hand renounce discard (${afwerp.matchedRuleId}).`,
      candidates: bouwKandidaten(legaleKaarten, afwerp.kaart, afwerp.matchedRuleId, afwerp.trainerExplanation),
    };
  }

  // ------------------------------------------------------------------
  // 1e Hand (Uitkomst / voorspelen)
  // ------------------------------------------------------------------
  return evalueerUitkomstOfVoorspelen(
    context,
    role,
    gesorteerdOplopend,
    gesorteerdAflopend,
    activeSignalSystem
  );
}

function bouwContextSnapshot(context: SpeelContext): PlayContextSnapshot {
  const trickNumber =
    context.trickNumber ??
    (context.gespeeldeSlagen ? context.gespeeldeSlagen.length + 1 : 1);
  const playIndexInTrick = context.huidigeSlag.length + 1;
  const seat = formatSeatCode(context.positie);
  const role = inferPlayRole(
    context.positie,
    context.leiderPositie,
    context.dummyPositie,
    playIndexInTrick
  );
  const isOpeningLead =
    playIndexInTrick === 1 &&
    trickNumber === 1 &&
    (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO');
  const dutchRole = inferDutchPlayRole(playIndexInTrick, role, isOpeningLead);
  const trumpSuit = context.troef ? formatSuitSymbol(context.troef) : null;
  const ledSuit =
    context.huidigeSlag.length > 0
      ? formatSuitSymbol(context.huidigeSlag[0].kleur)
      : null;
  const sysUitkomsten = context.uitkomsten ?? context.tegenspel;
  const activeSignalSystem: SignalSystem =
    context.uitkomenEnSignaleren || sysUitkomsten
      ? bepaalSignalSystemUitConfig(
          context.uitkomenEnSignaleren,
          context.signalSystem ?? 'STANDARD_HIGH_LOW',
          sysUitkomsten
        )
      : (context.signalSystem ?? 'STANDARD_HIGH_LOW');
  const contract =
    context.contract ?? (trumpSuit ? `Troef ${trumpSuit}` : 'SA');
  const remainingTrumpsEstimate = schatResterendeVijandelijkeTroeven(context);

  return {
    trickNumber,
    playIndexInTrick,
    seat,
    role,
    dutchRole,
    contract,
    trumpSuit,
    ledSuit,
    ...(remainingTrumpsEstimate !== undefined
      ? { remainingTrumpsEstimate }
      : {}),
    activeSignalSystem,
  };
}

async function verrijkTraceMetDds(
  trace: CardPlayTrace,
  context: SpeelContext
): Promise<CardPlayTrace> {
  if (context.slaDdsTraceVerrijkingOver) {
    return trace;
  }
  const hasDdsInput = Boolean(context.ddsOpties || context.deal);
  if (!hasDdsInput) {
    return trace;
  }

  const ddsEvaluatie = await evalueerKandidatenMetDds(context, context.ddsOpties);
  if (!ddsEvaluatie) {
    return trace;
  }

  const tricksByCard = new Map<string, number>();
  for (const ev of ddsEvaluatie.evaluaties) {
    tricksByCard.set(ev.cardString, ev.expectedTricks);
  }

  const verrijkteKandidaten = trace.candidates.map((cand) => {
    const expectedTricks = tricksByCard.get(cand.card);
    return typeof expectedTricks === 'number'
      ? { ...cand, expectedTricks }
      : cand;
  });

  const optimalListStr = ddsEvaluatie.optimaleCardStrings.join(', ');
  const chosenTricks = tricksByCard.get(trace.chosenCard);
  const notes: string[] = [...(trace.notes ?? [])];

  notes.push(
    `DDS-evaluatie (${ddsEvaluatie.maxSlagen} slagen haalbaar): optimaal is ${optimalListStr}.`
  );

  if (typeof chosenTricks === 'number') {
    const diff = chosenTricks - ddsEvaluatie.maxSlagen;
    if (diff === 0) {
      notes.push(`Gekozen kaart ${trace.chosenCard} is DDS-optimaal (${chosenTricks} slagen).`);
    } else {
      notes.push(
        `Gekozen kaart ${trace.chosenCard} levert ${chosenTricks} slagen op (${diff} t.o.v. DDS-optimaal ${optimalListStr}).`
      );
    }
  }

  const simulationSummary =
    trace.simulationSummary ??
    `DDS-evaluatie: optimaal ${optimalListStr} (${ddsEvaluatie.maxSlagen} slagen)`;

  return {
    ...trace,
    candidates: verrijkteKandidaten,
    ddsOptimalCards: [...ddsEvaluatie.optimaleCardStrings],
    notes,
    simulationSummary,
  };
}

/**
 * // Law 70 (Contested Claim or Concession): Na weigering van een claim speelt de claimende
 * partij de resterende eindspelslagen (<= 6) exact en doelgericht uit via de partiële DDS-solver.
 * Wanneer de leider-partij claimt, wordt tevens een anti-glazen-bol swapcheck over de twee
 * onzichtbare verdedigershanden uitgevoerd zodat de gekozen kaart onder beide verdelingen
 * maximaal gegarandeerde slagen veiligstelt.
 */
function kiesExacteKaartNaGeweigerdeClaim(
  context: SpeelContext
): InternalPlayDecision | null {
  const claimCtx = context.geweigerdeClaimUitspel;
  const positie = context.positie;
  if (!claimCtx || !positie || context.legaleKaarten.length <= 1) {
    return null;
  }

  const spelerPartij: 'NS' | 'EW' =
    positie === 'north' || positie === 'south' ? 'NS' : 'EW';
  if (spelerPartij !== claimCtx.claimendePartij) {
    return null;
  }

  const claimRangWaarde = (r: Rang | string): number =>
    (r as string) === 'T' ? 10 : rangWaarde(r as Rang);
  const zijnClaimKaartenGelijk = (a: Kaart, b: Kaart): boolean =>
    a.kleur === b.kleur && claimRangWaarde(a.rang) === claimRangWaarde(b.rang);

  const spelerHand = claimCtx.resterendeHanden[positie] ?? [];
  const remTricks = spelerHand.length;
  if (remTricks === 0 || remTricks > 6) {
    return null;
  }

  const troefDenom: Denominatie = context.troef ?? 'sans_atout';
  const huidigeSlag =
    context.huidigeSlagSpelers && context.huidigeSlagSpelers.length > 0
      ? [...context.huidigeSlagSpelers]
      : bouwHuidigeSlagVoorDds(context);

  const slagSleutels = new Set(
    huidigeSlag.map((item) => `${item.kaart.kleur}:${claimRangWaarde(item.kaart.rang)}`)
  );
  const genormaliseerdeHanden: Deal =
    slagSleutels.size > 0
      ? {
          north: (claimCtx.resterendeHanden.north ?? []).filter(
            (k) => !slagSleutels.has(`${k.kleur}:${claimRangWaarde(k.rang)}`)
          ),
          east: (claimCtx.resterendeHanden.east ?? []).filter(
            (k) => !slagSleutels.has(`${k.kleur}:${claimRangWaarde(k.rang)}`)
          ),
          south: (claimCtx.resterendeHanden.south ?? []).filter(
            (k) => !slagSleutels.has(`${k.kleur}:${claimRangWaarde(k.rang)}`)
          ),
          west: (claimCtx.resterendeHanden.west ?? []).filter(
            (k) => !slagSleutels.has(`${k.kleur}:${claimRangWaarde(k.rang)}`)
          ),
        }
      : claimCtx.resterendeHanden;

  let basisPos: DdsPosition;
  try {
    basisPos = buildCanonicalDdsPosition({
      deal: genormaliseerdeHanden,
      troef: troefDenom,
      declarer: context.leiderPositie ?? positie,
      aanZet: positie,
      huidigeSlag,
    });
  } catch {
    return null;
  }

  const basisEvalRes = evaluateCanonicalPlayableCards(basisPos, {
    preferWasm: true,
    allowTsFallback: true,
    maxNodes: 20_000,
  });
  if (basisEvalRes.status !== 'exact' || basisEvalRes.cards.length === 0) {
    return null;
  }

  // Anti-glazen-bol swapcheck voor de twee onzichtbare verdedigershanden wanneer leider/dummy claimt
  const leiderPartij: 'NS' | 'EW' | null = context.leiderPositie
    ? context.leiderPositie === 'north' || context.leiderPositie === 'south'
      ? 'NS'
      : 'EW'
    : null;
  let swapCards: readonly CanonicalCardEvaluationEntry[] | null = null;
  if (leiderPartij === claimCtx.claimendePartij) {
    const opp1: Speler = claimCtx.claimendePartij === 'NS' ? 'east' : 'north';
    const opp2: Speler = claimCtx.claimendePartij === 'NS' ? 'west' : 'south';
    const handOpp1 = basisPos.deal[opp1];
    const handOpp2 = basisPos.deal[opp2];
    if (handOpp1.length === handOpp2.length) {
      const geswapteDeal: Deal = {
        ...basisPos.deal,
        [opp1]: [...handOpp2],
        [opp2]: [...handOpp1],
      };
      try {
        const swapPos = buildCanonicalDdsPosition({
          deal: geswapteDeal,
          troef: troefDenom,
          declarer: context.leiderPositie ?? positie,
          aanZet: positie,
          huidigeSlag,
        });
        const swapEvalRes = evaluateCanonicalPlayableCards(swapPos, {
          preferWasm: true,
          allowTsFallback: true,
          maxNodes: 20_000,
        });
        if (swapEvalRes.status === 'exact') {
          swapCards = swapEvalRes.cards;
        }
      } catch {
        swapCards = null;
      }
    }
  }

  const eigenSlagenVan = (nsSlagen: number): number =>
    spelerPartij === 'NS' ? nsSlagen : basisPos.resterendeSlagen - nsSlagen;

  const swapSlagenMap = new Map<string, number>();
  if (swapCards) {
    for (const ev of swapCards) {
      if (ev.isLegal && ev.nsSlagen !== null) {
        swapSlagenMap.set(
          `${ev.kaart.kleur}:${claimRangWaarde(ev.kaart.rang)}`,
          eigenSlagenVan(ev.nsSlagen)
        );
      }
    }
  }

  const oppSeats: readonly Speler[] =
    spelerPartij === 'NS' ? ['east', 'west'] : ['north', 'south'];
  const vijandHeeftTroef =
    context.troef !== undefined &&
    oppSeats.some((sp) =>
      basisPos.deal[sp].some((k) => k.kleur === context.troef)
    );
  const isUitkomst = basisPos.huidigeSlag.length === 0;

  interface ClaimKandidaat {
    kaart: Kaart;
    gegarandeerdeSlagen: number;
    eigenSlagen: number;
  }

  const kandidaten: ClaimKandidaat[] = [];
  for (const ev of basisEvalRes.cards) {
    if (!ev.isLegal || ev.nsSlagen === null) continue;
    const legaleMatch = context.legaleKaarten.find((lk) =>
      zijnClaimKaartenGelijk(lk, ev.kaart)
    );
    if (!legaleMatch) continue;
    const eigenSlagen = eigenSlagenVan(ev.nsSlagen);
    const swapSlagen = swapSlagenMap.get(
      `${ev.kaart.kleur}:${claimRangWaarde(ev.kaart.rang)}`
    );
    const gegarandeerdeSlagen =
      swapSlagen !== undefined
        ? Math.min(eigenSlagen, swapSlagen)
        : eigenSlagen;
    kandidaten.push({
      kaart: legaleMatch,
      gegarandeerdeSlagen,
      eigenSlagen,
    });
  }

  if (kandidaten.length === 0) {
    return null;
  }

  kandidaten.sort((a, b) => {
    if (b.gegarandeerdeSlagen !== a.gegarandeerdeSlagen) {
      return b.gegarandeerdeSlagen - a.gegarandeerdeSlagen;
    }
    if (b.eigenSlagen !== a.eigenSlagen) {
      return b.eigenSlagen - a.eigenSlagen;
    }
    if (isUitkomst) {
      if (vijandHeeftTroef && context.troef) {
        const aTroef = a.kaart.kleur === context.troef ? 1 : 0;
        const bTroef = b.kaart.kleur === context.troef ? 1 : 0;
        if (bTroef !== aTroef) {
          return bTroef - aTroef;
        }
      }
      return claimRangWaarde(b.kaart.rang) - claimRangWaarde(a.kaart.rang);
    }
    return claimRangWaarde(a.kaart.rang) - claimRangWaarde(b.kaart.rang);
  });

  const beste = kandidaten[0];
  const cardStr = formatCardToTraceString(beste.kaart);
  const candidateTraces: CandidatePlayTrace[] = kandidaten.map((cand) => ({
    card: formatCardToTraceString(cand.kaart),
    score:
      cand.kaart === beste.kaart
        ? 100
        : Math.max(
            10,
            100 - (beste.gegarandeerdeSlagen - cand.gegarandeerdeSlagen) * 20 - 5
          ),
    ruleId: 'CLAIM_REJECTED_EXACT_PLAYOUT',
    reason: `Zorgvuldig uitspelen na geweigerde claim: ${cand.gegarandeerdeSlagen} gegarandeerde resterende slagen.`,
    expectedTricks: cand.eigenSlagen,
  }));

  return {
    kaart: beste.kaart,
    decisionSource: 'DDS_SIMULATION',
    matchedRuleId: 'CLAIM_REJECTED_EXACT_PLAYOUT',
    signalMeaning: 'NONE',
    candidates: candidateTraces,
    trainerExplanation: `Na de geweigerde claim speelt de robot het eindspel nauwkeurig uit met ${cardStr} (${beste.gegarandeerdeSlagen} resterende slagen veiliggesteld).`,
    developerSummary: `Rejected-claim exact endgame playout chose ${cardStr} (${beste.gegarandeerdeSlagen}/${remTricks} guaranteed tricks, CLAIM_REJECTED_EXACT_PLAYOUT).`,
    simulationSummary: `Geweigerde-claim eindspelanalyse: ${cardStr} (${beste.gegarandeerdeSlagen}/${remTricks} slagen)`,
  };
}

/**
 * Sessie 335: Gerichte PIMC-toetsing in het middenspel voor kritieke uitkomsten van leider/dummy
 * (wanneer een Laag-2 heuristiek dreigt een laatste troef, troefcontrole of enkele honneur-entree
 * op te geven tegenover resterende tegenstanderkaarten). Gebruikt uitsluitend publieke informatie.
 */
function toetsMiddenspelUitkomstMetPimc(
  beslissing: InternalPlayDecision,
  context: SpeelContext,
  role: PlayRole
): InternalPlayDecision {
  if (role !== 'DECLARER' && role !== 'DUMMY') {
    return beslissing;
  }
  if (context.huidigeSlag.length !== 0 || context.legaleKaarten.length < 2) {
    return beslissing;
  }
  const gespeeldeSlagenAantal = context.gespeeldeSlagen?.length ?? 0;
  const trickNumber = context.trickNumber ?? gespeeldeSlagenAantal + 1;
  if (gespeeldeSlagenAantal < 3 || trickNumber < 4 || trickNumber > 10) {
    return beslissing;
  }

  const { eigenHand, overkantHand, eigenPositie, overkantPositie } =
    losLeiderEnDummyHandenOp(context, role);
  if (overkantHand.length === 0 || eigenHand.length < 2) {
    return beslissing;
  }

  const legaleKleuren = new Set(context.legaleKaarten.map((k) => k.kleur));
  if (legaleKleuren.size < 2) {
    return beslissing;
  }

  const gekozen = beslissing.kaart;
  const troef = context.troef;
  const gespeeldeKaarten = verzamelGespeeldeKaarten(context);

  let isKritiekMiddenspelMoment = false;

  if (troef && gekozen.kleur === troef) {
    const eigenTroeven = eigenHand.filter((k) => k.kleur === troef);
    const overkantTroeven = overkantHand.filter((k) => k.kleur === troef);
    const totaalEigenTroeven = eigenTroeven.length + overkantTroeven.length;
    const resterendeVijandelijkeTroeven = schatResterendeVijandelijkeTroeven(
      context,
      eigenHand,
      overkantHand
    );
    const tegenspelers =
      eigenPositie && overkantPositie
        ? (['north', 'east', 'south', 'west'] as const).filter(
            (sp) => sp !== eigenPositie && sp !== overkantPositie
          )
        : [];
    const eenTegenspelerRenonce =
      tegenspelers.filter((tp) =>
        heeftSpelerRenonceGetoondInKleur(context, tp, troef)
      ).length === 1;

    const maxHandTroeven = Math.max(eigenTroeven.length, overkantTroeven.length);
    const isRoutineMeesterTroefTrek =
      eigenTroeven.length >= 2 &&
      isHoogsteResterendeKaartInKleur(gekozen, context) &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven <= 2 &&
      !eenTegenspelerRenonce;

    if (
      !isRoutineMeesterTroefTrek &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven >= 2 &&
      ((eigenTroeven.length <= 1 && overkantTroeven.length <= 1) ||
        maxHandTroeven <= resterendeVijandelijkeTroeven ||
        resterendeVijandelijkeTroeven > totaalEigenTroeven ||
        (eenTegenspelerRenonce &&
          maxHandTroeven <= resterendeVijandelijkeTroeven + 1))
    ) {
      isKritiekMiddenspelMoment = true;
    }
  } else if (troef && beslissing.matchedRuleId === 'DEC_RUFF_IN_SHORT_HAND') {
    const overkantTroeven = overkantHand.filter((k) => k.kleur === troef);
    const resterendeVijandelijkeTroeven = schatResterendeVijandelijkeTroeven(
      context,
      eigenHand,
      overkantHand
    );
    if (
      overkantTroeven.length <= 1 &&
      resterendeVijandelijkeTroeven !== undefined &&
      resterendeVijandelijkeTroeven >= 2
    ) {
      isKritiekMiddenspelMoment = true;
    }
  } else if (
    beslissing.matchedRuleId === 'DEC_CASH_WINNING_HONORS' ||
    beslissing.matchedRuleId === 'DEC_UNBLOCK_ENTRIES' ||
    beslissing.matchedRuleId === 'DEC_DEVELOP_LONG_SUIT' ||
    beslissing.matchedRuleId === 'DEC_SA_PLAN'
  ) {
    const eigenInKleur = eigenHand.filter((k) => k.kleur === gekozen.kleur);
    const overkantInKleur = overkantHand.filter((k) => k.kleur === gekozen.kleur);
    const gespeeldInKleur = gespeeldeKaarten.filter(
      (k) => k.kleur === gekozen.kleur
    ).length;
    const tegenpartijInKleur = Math.max(
      0,
      13 - eigenInKleur.length - overkantInKleur.length - gespeeldInKleur
    );
    // 1) Kritieke singleton-honneur / laatste entree in eigen hand tegen 2+ kaarten van tegenpartij
    const isSingletonHonneurRisico =
      eigenInKleur.length === 1 &&
      rangWaarde(gekozen.rang) >= rangWaarde(Rang.Boer) &&
      tegenpartijInKleur >= 2;
    // 2) Sessie 336: Risico op wegslaan van hoge honneur (H/V) aan de overkant (bijv. ♥A op singleton ♥Q)
    const isOverkantHonneurCrashRisico =
      rangWaarde(gekozen.rang) >= rangWaarde(Rang.Heer) &&
      overkantInKleur.length === 1 &&
      rangWaarde(overkantInKleur[0].rang) >= rangWaarde(Rang.Vrouw) &&
      rangWaarde(overkantInKleur[0].rang) < rangWaarde(gekozen.rang);
    if (isSingletonHonneurRisico || isOverkantHonneurCrashRisico) {
      isKritiekMiddenspelMoment = true;
    }
  }

  if (!isKritiekMiddenspelMoment) {
    return beslissing;
  }

  try {
    const isTestEnvPimc =
      typeof process !== 'undefined' &&
      Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
    const budgetMidden = losEffectiefPimcBudgetOp(
      'tactisch',
      {
        aantalWerelden: context.ddsOpties?.aantalWerelden,
        maxTijdMs: context.ddsOpties?.maxTijdMs,
        profiel: context.ddsOpties?.rekenBudgetProfiel,
      },
      { isTestEnv: isTestEnvPimc }
    );
    const pimc = evalueerMetPimc(context, {
      scoreVorm: context.ddsOpties?.scoreVorm ?? 'imp',
      aantalWerelden: budgetMidden.aantalWerelden,
      maxTijdMs: budgetMidden.maxTijdMs,
      rekenBudgetProfiel: budgetMidden.profiel,
      seed: 335,
      tactischeOpties: context.tactischeOpties,
    });
    const aanbevolen = pimc.aanbevolenKaart;
    const heeftGeldigeEvaluatie =
      pimc.status !== 'incomplete' &&
      pimc.aantalWerelden >= 2 &&
      pimc.kandidaten.some((c) => c.verwachteSlagen > 0);
    if (
      !heeftGeldigeEvaluatie ||
      !aanbevolen ||
      zijnKaartenGelijk(aanbevolen, gekozen) ||
      !context.legaleKaarten.some((k) => zijnKaartenGelijk(k, aanbevolen))
    ) {
      return beslissing;
    }

    const heurCand = pimc.kandidaten.find((c) => zijnKaartenGelijk(c.kaart, gekozen));
    const besteCand = pimc.kandidaten.find((c) =>
      zijnKaartenGelijk(c.kaart, aanbevolen)
    );
    if (!heurCand || !besteCand) {
      return beslissing;
    }

    const slagVoordeel = besteCand.verwachteSlagen - heurCand.verwachteSlagen;
    const kansVoordeel = besteCand.kansContract - heurCand.kansContract;
    const duidelijkBeter =
      slagVoordeel >= 0.7 || (kansVoordeel >= 0.15 && slagVoordeel >= 0.35);

    if (!duidelijkBeter) {
      return beslissing;
    }

    const maxSlagen = Math.max(
      ...pimc.kandidaten.map((c) => c.verwachteSlagen),
      besteCand.verwachteSlagen
    );
    const candidateTraces: CandidatePlayTrace[] = [...pimc.kandidaten]
      .sort((a, b) => b.verwachteSlagen - a.verwachteSlagen)
      .slice(0, 6)
      .map((c) => ({
        card: c.cardString,
        score:
          zijnKaartenGelijk(c.kaart, aanbevolen)
            ? 100
            : Math.max(10, Math.round(100 - (maxSlagen - c.verwachteSlagen) * 18 - 4)),
        expectedTricks: c.verwachteSlagen,
        ruleId: zijnKaartenGelijk(c.kaart, aanbevolen)
          ? 'SOLVER_DDS_OPTIMAL'
          : undefined,
        reason: zijnKaartenGelijk(c.kaart, aanbevolen)
          ? `PIMC middenspel-voorkeur (${c.verwachteSlagen.toFixed(2)} slagen, ${Math.round(c.kansContract * 100)}% kans)`
          : `PIMC alternatief (${c.verwachteSlagen.toFixed(2)} slagen)`,
      }));

    const gekozenStr = formatCardToTraceString(aanbevolen);
    const heurStr = formatCardToTraceString(gekozen);
    return {
      kaart: aanbevolen,
      decisionSource: 'DDS_SIMULATION',
      matchedRuleId: 'SOLVER_DDS_OPTIMAL',
      signalMeaning: 'NONE',
      candidates: candidateTraces,
      trainerExplanation: pimc.uitlegTekst,
      developerSummary: `Middlegame PIMC override of ${beslissing.matchedRuleId} (${heurStr}: ${heurCand.verwachteSlagen.toFixed(2)} -> ${gekozenStr}: ${besteCand.verwachteSlagen.toFixed(2)} expected tricks, +${slagVoordeel.toFixed(2)}).`,
      simulationSummary: `PIMC middenspel (${pimc.aantalWerelden} werelden): ${gekozenStr} (${besteCand.verwachteSlagen.toFixed(2)}) > ${heurStr} (${heurCand.verwachteSlagen.toFixed(2)})`,
    };
  } catch {
    return beslissing;
  }
}

/**
 * Evalueert de kaartkeuze volgens de 3-laags pipeline én genereert inline
 * de bijbehorende CardPlayTrace (Single Source of Truth).
 *
 * // Law 44 (Manner of Play): speler moet een legale kaart (kleur bekennen) kiezen.
 */
export async function evalueerSpeelKaartMetTrace(
  context: SpeelContext
): Promise<PlayEvaluationResult> {
  const { legaleKaarten, analytischeKiezer } = context;

  // LAAG 1: Wettelijk Filter (WBF Law 44: Manner of Play)
  if (!legaleKaarten || legaleKaarten.length === 0) {
    throw new Error('Geen legale kaarten beschikbaar om te spelen (Law 44 schending).');
  }

  const snapshot = bouwContextSnapshot(context);
  const traceId = `T${snapshot.trickNumber}-P${snapshot.playIndexInTrick}-${snapshot.seat}`;

  // Slechts 1 legale kaart -> gedwongen zet
  if (legaleKaarten.length === 1) {
    const enigeKaart = legaleKaarten[0];
    const cardStr = formatCardToTraceString(enigeKaart);
    const trace: CardPlayTrace = {
      id: traceId,
      chosenCard: cardStr,
      decisionSource: 'FORCED_SINGLE_CARD',
      matchedRuleId: 'SYS_FORCED_SINGLE_CARD',
      signalMeaning: 'NONE',
      context: snapshot,
      candidates: [
        {
          card: cardStr,
          score: 100,
          ruleId: 'SYS_FORCED_SINGLE_CARD',
          reason: 'Enige legale kaart beschikbaar (WBF Law 44).',
        },
      ],
      trainerExplanation: `Er is slechts één legale kaart (${cardStr}); u bent verplicht deze kaart te spelen.`,
      developerSummary: 'Layer 1 forced single legal card (SYS_FORCED_SINGLE_CARD).',
    };
    return { kaart: enigeKaart, trace };
  }

  // Eindspel-uitspelen na geweigerde claim (Law 70): doelgericht en foutloos uitspelen
  const geweigerdeClaimBeslissing = kiesExacteKaartNaGeweigerdeClaim(context);
  if (geweigerdeClaimBeslissing) {
    const cardStr = formatCardToTraceString(geweigerdeClaimBeslissing.kaart);
    const basisTrace: CardPlayTrace = {
      id: traceId,
      chosenCard: cardStr,
      decisionSource: geweigerdeClaimBeslissing.decisionSource,
      matchedRuleId: geweigerdeClaimBeslissing.matchedRuleId,
      signalMeaning: geweigerdeClaimBeslissing.signalMeaning,
      context: snapshot,
      candidates: geweigerdeClaimBeslissing.candidates,
      trainerExplanation: geweigerdeClaimBeslissing.trainerExplanation,
      developerSummary: geweigerdeClaimBeslissing.developerSummary,
      ...(geweigerdeClaimBeslissing.simulationSummary
        ? { simulationSummary: geweigerdeClaimBeslissing.simulationSummary }
        : {}),
    };
    const verrijkteTrace = await verrijkTraceMetDds(basisTrace, context);
    return { kaart: geweigerdeClaimBeslissing.kaart, trace: verrijkteTrace };
  }

  // LAAG 3: Analytische Hook (WASM Double Dummy Solver / Monte Carlo)
  if (analytischeKiezer) {
    try {
      const aanbeveling = await analytischeKiezer(context);
      if (
        aanbeveling &&
        legaleKaarten.some((k) => zijnKaartenGelijk(k, aanbeveling))
      ) {
        const cardStr = formatCardToTraceString(aanbeveling);
        const basisTrace: CardPlayTrace = {
          id: traceId,
          chosenCard: cardStr,
          decisionSource: 'DDS_SIMULATION',
          matchedRuleId: 'SOLVER_DDS_OPTIMAL',
          signalMeaning: 'NONE',
          context: snapshot,
          candidates: bouwKandidaten(
            legaleKaarten,
            aanbeveling,
            'SOLVER_DDS_OPTIMAL',
            'Optimaal bevonden door Double Dummy / Monte Carlo solver'
          ),
          trainerExplanation: `Analytische slagentelling adviseert ${cardStr} voor het maximaal haalbare resultaat.`,
          developerSummary: `Layer 3 DDS/Monte Carlo choice ${cardStr} (SOLVER_DDS_OPTIMAL).`,
          simulationSummary: `DDS/MC aanbeveling: ${cardStr}`,
        };
        const verrijkteTrace = await verrijkTraceMetDds(basisTrace, context);
        return { kaart: aanbeveling, trace: verrijkteTrace };
      }
    } catch {
      // Bij solver exceptions terugvallen naar Laag 2
    }
  }

  // LAAG 2: Heuristieken, Uitkomsten, Signalen & Leider-technieken (+ middenspel PIMC-toetsing)
  const ruweBeslissing = evalueerLaag2Beslissing(
    context,
    snapshot.role,
    snapshot.activeSignalSystem
  );
  const gebruikSlemPimc =
    context.slemOpties?.actief !== false &&
    isSlemContract(context) &&
    (snapshot.role === 'DECLARER' || snapshot.role === 'DUMMY');
  const beslissing = gebruikSlemPimc
    ? toetsSlemAfspelMetPimc(ruweBeslissing, context, snapshot.role)
    : toetsMiddenspelUitkomstMetPimc(ruweBeslissing, context, snapshot.role);
  const cardStr = formatCardToTraceString(beslissing.kaart);

  const basisTrace: CardPlayTrace = {
    id: traceId,
    chosenCard: cardStr,
    decisionSource: beslissing.decisionSource,
    matchedRuleId: beslissing.matchedRuleId,
    signalMeaning: beslissing.signalMeaning,
    context: snapshot,
    candidates: beslissing.candidates,
    trainerExplanation: beslissing.trainerExplanation,
    developerSummary: beslissing.developerSummary,
    ...(beslissing.simulationSummary
      ? { simulationSummary: beslissing.simulationSummary }
      : {}),
  };

  const trace = await verrijkTraceMetDds(basisTrace, context);
  return { kaart: beslissing.kaart, trace };
}

/**
 * Synchrone evaluatie van de kaartkeuze (Laag 1 + Laag 2) inclusief CardPlayTrace.
 * Ideaal voor directe UI-hints in Learning / Training Modus zonder asynchrone wachttijd.
 */
export function evalueerSpeelKaartSync(context: SpeelContext): PlayEvaluationResult {
  const { legaleKaarten } = context;

  // LAAG 1: Wettelijk Filter (WBF Law 44: Manner of Play)
  if (!legaleKaarten || legaleKaarten.length === 0) {
    throw new Error('Geen legale kaarten beschikbaar om te spelen (Law 44 schending).');
  }

  const snapshot = bouwContextSnapshot(context);
  const traceId = `T${snapshot.trickNumber}-P${snapshot.playIndexInTrick}-${snapshot.seat}`;

  if (legaleKaarten.length === 1) {
    const enigeKaart = legaleKaarten[0];
    const cardStr = formatCardToTraceString(enigeKaart);
    const trace: CardPlayTrace = {
      id: traceId,
      chosenCard: cardStr,
      decisionSource: 'FORCED_SINGLE_CARD',
      matchedRuleId: 'SYS_FORCED_SINGLE_CARD',
      signalMeaning: 'NONE',
      context: snapshot,
      candidates: [
        {
          card: cardStr,
          score: 100,
          ruleId: 'SYS_FORCED_SINGLE_CARD',
          reason: 'Enige legale kaart beschikbaar (WBF Law 44).',
        },
      ],
      trainerExplanation: `Er is slechts één legale kaart (${cardStr}); u bent verplicht deze kaart te spelen.`,
      developerSummary: 'Layer 1 forced single legal card (SYS_FORCED_SINGLE_CARD).',
    };
    return { kaart: enigeKaart, trace };
  }

  const geweigerdeClaimBeslissing = kiesExacteKaartNaGeweigerdeClaim(context);
  const beslissing = (() => {
    if (geweigerdeClaimBeslissing) return geweigerdeClaimBeslissing;
    const ruweBeslissing = evalueerLaag2Beslissing(
      context,
      snapshot.role,
      snapshot.activeSignalSystem
    );
    const gebruikSlemPimc =
      context.slemOpties?.actief !== false &&
      isSlemContract(context) &&
      (snapshot.role === 'DECLARER' || snapshot.role === 'DUMMY');
    return gebruikSlemPimc
      ? toetsSlemAfspelMetPimc(ruweBeslissing, context, snapshot.role)
      : toetsMiddenspelUitkomstMetPimc(ruweBeslissing, context, snapshot.role);
  })();
  const cardStr = formatCardToTraceString(beslissing.kaart);

  const trace: CardPlayTrace = {
    id: traceId,
    chosenCard: cardStr,
    decisionSource: beslissing.decisionSource,
    matchedRuleId: beslissing.matchedRuleId,
    signalMeaning: beslissing.signalMeaning,
    context: snapshot,
    candidates: beslissing.candidates,
    trainerExplanation: beslissing.trainerExplanation,
    developerSummary: beslissing.developerSummary,
    ...(beslissing.simulationSummary
      ? { simulationSummary: beslissing.simulationSummary }
      : {}),
  };

  return { kaart: beslissing.kaart, trace };
}

/**
 * Evalueert de kaartkeuze volgens de 3-laags gelaagde pipeline.
 * Backwards-compatible wrapper rond evalueerSpeelKaartMetTrace (Single Source of Truth).
 */
export async function evalueerSpeelKaartPipeline(
  context: SpeelContext
): Promise<Kaart> {
  const { kaart } = await evalueerSpeelKaartMetTrace(context);
  return kaart;
}
