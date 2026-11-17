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
import type { UitkomenEnSignalerenConfig } from '../biddingSchema';
import {
  formatCardToTraceString,
  formatSeatCode,
  formatSuitSymbol,
  getPartnerSeat,
  inferDutchPlayRole,
  inferPlayRole,
} from '../bridge/playTracing';
import type { PlanVanAanpak } from './planVanAanpak';
import {
  evalueerKandidatenMetDds,
  type DdsStrategieOpties,
} from './ddsStrategy';

export type AnalytischeKiezer = (
  context: SpeelContext
) => Promise<Kaart | undefined> | Kaart | undefined;

export interface GespeeldeSlagInfo {
  winnaar: Speler;
  winnendeKaart: Kaart;
  voorgespeeldeKleur: Kleur;
  troef?: Kleur;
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
  contract?: string;
  trickNumber?: number;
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
  return false;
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

function isZwartKleur(kleur: Kleur): boolean {
  return kleur === Kleur.Schoppen || kleur === Kleur.Klaveren;
}

function isRoodKleur(kleur: Kleur): boolean {
  return kleur === Kleur.Harten || kleur === Kleur.Ruiten;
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
    const laagste = kiesLaagsteVuiltje(legaleKaarten, troef);
    return {
      kaart: laagste,
      matchedRuleId: 'DEF_AVOID_UNDERRUFF_DISCARD',
      signalMeaning: 'NONE',
      trainerExplanation: `Gooi een laag kaartje (${formatCardToTraceString(laagste)}) weg.`,
    };
  }

  const perKleur = groepeerPerKleur(nevenKaarten);

  // Bepaal eventuele gewenste kleur op basis van honneurkracht (A, H, of V-B)
  let gewensteKleur: Kleur | undefined;
  let besteScore = 0;
  for (const kleur of ALLE_KLEUREN) {
    const lijst = perKleur[kleur];
    if (lijst.length === 0) continue;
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

  if (activeSignalSystem === 'SCHIEDAMS_DISCARD') {
    // CARDPLAY_TRACING_ARCHITECTURE §4.2: Zwart vraagt om rood, rood vraagt om zwart.
    if (gewensteKleur) {
      const signaalKaart = nevenKaarten.find((k) => {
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
        const meaningMap: Record<Kleur, SignalMeaning> = {
          [Kleur.Schoppen]: 'SUIT_PREFERENCE_SPADES',
          [Kleur.Harten]: 'SUIT_PREFERENCE_HEARTS',
          [Kleur.Ruiten]: 'SUIT_PREFERENCE_DIAMONDS',
          [Kleur.Klaveren]: 'SUIT_PREFERENCE_CLUBS',
        };
        return {
          kaart: signaalKaart,
          matchedRuleId: 'SIG_SCHIEDAMS_SUIT_PREFERENCE',
          signalMeaning: meaningMap[gewensteKleur],
          trainerExplanation: `Schiedams seinen: met ${formatCardToTraceString(signaalKaart)} vraagt de verdediger om ${formatSuitSymbol(gewensteKleur)}.`,
        };
      }
    }

    // Neutrale 6 indien beschikbaar
    const neutral6 = nevenKaarten.find((k) => k.rang === Rang.Zes);
    if (neutral6) {
      return {
        kaart: neutral6,
        matchedRuleId: 'SIG_SCHIEDAMS_NEUTRAL_6',
        signalMeaning: 'NEUTRAL_6',
        trainerExplanation: `Schiedams seinen: de neutrale ${formatCardToTraceString(neutral6)} geeft geen specifieke kleurvoorkeur aan.`,
      };
    }

    // Omgekeerd af-signaal (hoog = af) op zwakste kleur zonder honneurs
    const zwakkeSpotKaarten = nevenKaarten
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

  // Standaard Hoog-Laag (default)
  if (gewensteKleur) {
    const hogeSpotInGewenst = perKleur[gewensteKleur].find(
      (k) => rangWaarde(k.rang) >= 7 && rangWaarde(k.rang) <= 10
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

  // Standaard: gooi laagste kaart uit een zwakke kleur als af-signaal
  const zwakkeKaarten = nevenKaarten
    .filter((k) => k.kleur !== gewensteKleur)
    .sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
  const gekozenAf = zwakkeKaarten[0] ?? kiesLaagsteVuiltje(legaleKaarten, troef);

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
      reason: 'Alternatieve legale kaart',
    });
    if (kandidaten.length >= 6) break;
  }

  return kandidaten;
}

function evalueerUitkomstOfVoorspelen(
  context: SpeelContext,
  role: PlayRole,
  gesorteerdOplopend: readonly Kaart[],
  gesorteerdAflopend: readonly Kaart[]
): InternalPlayDecision {
  const { legaleKaarten, troef, planVanAanpak, dummy } = context;
  const isLeiderOfDummy = role === 'DECLARER' || role === 'DUMMY';

  // ------------------------------------------------------------------
  // A. Leider / Dummy aan slag (1e hand)
  // ------------------------------------------------------------------
  if (isLeiderOfDummy) {
    // 1. Troef trekken indien Plan van Aanpak dat voorschrijft
    if (planVanAanpak?.troefTrekkenNodig && troef) {
      const troeven = gesorteerdAflopend.filter((k) => k.kleur === troef);
      if (troeven.length > 0) {
        const gekozen = troeven[0];
        return {
          kaart: gekozen,
          decisionSource: 'HEURISTIC',
          matchedRuleId: 'DEC_DRAW_TRUMPS',
          signalMeaning: 'NONE',
          trainerExplanation: `Volgens het Plan van Aanpak eerst troef trekken met ${formatCardToTraceString(gekozen)}.`,
          developerSummary: 'Declarer lead: PlanVanAanpak troefTrekkenNodig=true -> hoogste troef.',
          candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEC_DRAW_TRUMPS', 'Troef trekken'),
        };
      }
    }

    // 2. Introeven in de korte hand (dummy renonce in nevenkleur met beschikbare troef)
    if (troef && dummy && dummy.length > 0) {
      const dummyHeeftTroef = dummy.some((k) => k.kleur === troef);
      if (dummyHeeftTroef) {
        const perKleur = groepeerPerKleur(legaleKaarten);
        for (const kleur of ALLE_KLEUREN) {
          if (kleur === troef) continue;
          const handInKleur = perKleur[kleur];
          const dummyInKleur = dummy.filter((k) => k.kleur === kleur);
          if (handInKleur.length > 0 && dummyInKleur.length === 0) {
            const gekozen = handInKleur[handInKleur.length - 1];
            return {
              kaart: gekozen,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_RUFF_IN_SHORT_HAND',
              signalMeaning: 'NONE',
              trainerExplanation: `Dummy is renonce in ${formatSuitSymbol(kleur)} en heeft troef; speel ${formatCardToTraceString(gekozen)} om in de korte hand in te troeven.`,
              developerSummary: `Declarer ruffing plan: dummy renonce in ${kleur} met troef beschikbaar.`,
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

    // 3. Snit (finesse) naar A-V of H-B tenace in dummy/gecombineerd
    if (dummy && dummy.length > 0) {
      const perKleur = groepeerPerKleur(legaleKaarten);
      for (const kleur of ALLE_KLEUREN) {
        const handInKleur = perKleur[kleur];
        const dummyInKleur = dummy.filter((k) => k.kleur === kleur);
        if (handInKleur.length === 0 || dummyInKleur.length === 0) continue;

        const dummyA = dummyInKleur.some((k) => k.rang === Rang.Aas);
        const dummyQ = dummyInKleur.some((k) => k.rang === Rang.Vrouw);
        const dummyK = dummyInKleur.some((k) => k.rang === Rang.Heer);
        const dummyJ = dummyInKleur.some((k) => k.rang === Rang.Boer);
        const handHeeftK = handInKleur.some((k) => k.rang === Rang.Heer);
        const handHeeftQ = handInKleur.some((k) => k.rang === Rang.Vrouw);

        // Snit op de Heer naar dummy's A-V tenace
        if (dummyA && dummyQ && !dummyK && !handHeeftK) {
          const lageKaart = handInKleur[handInKleur.length - 1];
          if (rangWaarde(lageKaart.rang) < rangWaarde(Rang.Vrouw)) {
            return {
              kaart: lageKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_FINESSE',
              signalMeaning: 'NONE',
              trainerExplanation: `Speel klein (${formatCardToTraceString(lageKaart)}) richting dummy's A-V tenace in ${formatSuitSymbol(kleur)} om de Heer te snijden.`,
              developerSummary: `Declarer finesse: A-V tenace in dummy (${kleur}), Heer ontbreekt.`,
              candidates: bouwKandidaten(legaleKaarten, lageKaart, 'DEC_FINESSE', 'Snit richting A-V tenace'),
            };
          }
        }

        // Snit op de Vrouw naar dummy's H-B tenace
        if (dummyK && dummyJ && !dummyQ && !handHeeftQ) {
          const lageKaart = handInKleur[handInKleur.length - 1];
          if (rangWaarde(lageKaart.rang) < rangWaarde(Rang.Boer)) {
            return {
              kaart: lageKaart,
              decisionSource: 'HEURISTIC',
              matchedRuleId: 'DEC_FINESSE',
              signalMeaning: 'NONE',
              trainerExplanation: `Speel klein (${formatCardToTraceString(lageKaart)}) richting dummy's H-B tenace in ${formatSuitSymbol(kleur)} om de Vrouw te snijden.`,
              developerSummary: `Declarer finesse: H-B tenace in dummy (${kleur}), Vrouw ontbreekt.`,
              candidates: bouwKandidaten(legaleKaarten, lageKaart, 'DEC_FINESSE', 'Snit richting H-B tenace'),
            };
          }
        }
      }
    }

    // 4. Directe winstkaart (Aas) incasseren
    const azen = legaleKaarten.filter((k) => k.rang === Rang.Aas);
    if (azen.length > 0) {
      const gekozen = azen[0];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEC_CASH_WINNING_HONORS',
        signalMeaning: 'NONE',
        trainerExplanation: `Incasseer het Aas (${formatCardToTraceString(gekozen)}) als zekere slag.`,
        developerSummary: 'Declarer cash winning honor: Aas beschikbaar.',
        candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEC_CASH_WINNING_HONORS', 'Directe slag incasseren'),
      };
    }

    // 5. Lengte vrijspelen uit langste kleur
    const gekozen = gesorteerdOplopend[0];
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

  // 1. Aas van Aas-Heer in troefcontract
  if (troef) {
    for (const kleur of ALLE_KLEUREN) {
      if (kleur === troef) continue;
      const kaarten = perKleur[kleur];
      const heeftA = kaarten.some((k) => k.rang === Rang.Aas);
      const heeftH = kaarten.some((k) => k.rang === Rang.Heer);
      if (heeftA && heeftH) {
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

  // 2. Hoogste van een honneurserie (H-V-B, V-B-10, B-10-9, H-V-10)
  for (const kleur of ALLE_KLEUREN) {
    if (troef && kleur === troef) continue;
    const kaarten = perKleur[kleur];
    if (heeftSerieHoog(kaarten)) {
      const top = kaarten[0];
      return {
        kaart: top,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'LEAD_TOP_OF_SEQUENCE',
        signalMeaning: 'NONE',
        trainerExplanation: `Kom uit met ${formatCardToTraceString(top)}, de hoogste kaart van een aaneengesloten honneurserie in ${formatSuitSymbol(kleur)}.`,
        developerSummary: `Opening lead top of sequence in ${kleur}.`,
        candidates: bouwKandidaten(legaleKaarten, top, 'LEAD_TOP_OF_SEQUENCE', 'Hoogste van serie'),
      };
    }
  }

  // 3. Partners geboden kleur starten
  const partnerKleur = kiesPartnerGebodenKleur(context);
  if (partnerKleur && perKleur[partnerKleur].length > 0) {
    const kaarten = perKleur[partnerKleur];
    const gekozen =
      kaarten.length === 2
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

  // 4. Singleton tegen een troefcontract (als meerkleurige hand)
  if (troef && isMeerkleurigeHand) {
    for (const kleur of ALLE_KLEUREN) {
      if (kleur === troef) continue;
      if (perKleur[kleur].length === 1 && perKleur[kleur][0].rang !== Rang.Aas) {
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

  // 5. 4e van boven van de langste (en sterkste) kleur
  const kleurenMet4Plus = ALLE_KLEUREN.filter(
    (kl) => (!troef || kl !== troef) && perKleur[kl].length >= 4
  ).sort((a, b) => {
    const lenDiff = perKleur[b].length - perKleur[a].length;
    if (lenDiff !== 0) return lenDiff;
    return rangWaarde(perKleur[b][0].rang) - rangWaarde(perKleur[a][0].rang);
  });

  if (kleurenMet4Plus.length > 0) {
    const besteKleur = kleurenMet4Plus[0];
    const vierde = perKleur[besteKleur][3];
    return {
      kaart: vierde,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_FOURTH_FROM_LONGEST',
      signalMeaning: 'NONE',
      trainerExplanation: `Kom uit met ${formatCardToTraceString(vierde)}, de 4e van boven uit uw langste en sterkste kleur (${formatSuitSymbol(besteKleur)}).`,
      developerSummary: `Opening lead 4th highest from longest suit ${besteKleur} (length ${perKleur[besteKleur].length}).`,
      candidates: bouwKandidaten(legaleKaarten, vierde, 'LEAD_FOURTH_FROM_LONGEST', '4e van boven'),
    };
  }

  // 6. Hoogste van een doubleton tegen een troefcontract
  if (troef && isMeerkleurigeHand) {
    for (const kleur of ALLE_KLEUREN) {
      if (kleur === troef) continue;
      const kaarten = perKleur[kleur];
      if (kaarten.length === 2 && kaarten[0].rang !== Rang.Aas) {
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

  // 7. Directe winstkaart (Aas) incasseren indien beschikbaar (behoudt Sessie 40 compatibiliteit)
  const azen = legaleKaarten.filter((k) => k.rang === Rang.Aas);
  if (azen.length > 0) {
    const aas = azen[0];
    return {
      kaart: aas,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_ACE_FROM_AK',
      signalMeaning: 'NONE',
      trainerExplanation: `Incasseer directe winstkaart ${formatCardToTraceString(aas)}.`,
      developerSummary: 'Cash Ace on lead.',
      candidates: bouwKandidaten(legaleKaarten, aas, 'LEAD_ACE_FROM_AK', 'Directe winstkaart Aas'),
    };
  }

  // 8. Troefuitkomst of laagste kaart fallback
  if (troef && perKleur[troef].length > 0) {
    const troefKaart = perKleur[troef][perKleur[troef].length - 1];
    return {
      kaart: troefKaart,
      decisionSource: 'RULE_BASED',
      matchedRuleId: 'LEAD_TRUMP',
      signalMeaning: 'NONE',
      trainerExplanation: `Kom uit met troef ${formatCardToTraceString(troefKaart)} om introeven tegen te gaan.`,
      developerSummary: 'Trump lead fallback.',
      candidates: bouwKandidaten(legaleKaarten, troefKaart, 'LEAD_TRUMP', 'Troefuitkomst'),
    };
  }

  const laagste = gesorteerdOplopend[0];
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

    if (partnerIsWinnend) {
      let partnerZekerWinnend = false;
      if (partnerKaart.rang === Rang.Aas || partnerKaart.rang === Rang.Heer) {
        partnerZekerWinnend = true;
      } else if (context.dummy && context.dummy.length > 0) {
        const dummyInKleur = context.dummy.filter((k) => k.kleur === voorgespeeld);
        const dummyKanVerslaan = dummyInKleur.some((k) =>
          verslaatKaart(k, partnerKaart, voorgespeeld, troef)
        );
        if (!dummyKanVerslaan && rangWaarde(partnerKaart.rang) >= rangWaarde(Rang.Tien)) {
          partnerZekerWinnend = true;
        }
      }

      if (partnerZekerWinnend) {
        if (inKleurOplopend.length > 0) {
          // Wanneer een signaalsysteem expliciet is ingesteld en er >= 2 spotkaarten (<= 10) zijn,
          // geeft de 3e hand een aan- of afsignaal (Standaard Hoog-Laag vs Schiedams).
          const spotKaarten = inKleurOplopend.filter((k) => rangWaarde(k.rang) <= 10);
          const isDefender = role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO';
          if (
            (context.signalSystem !== undefined || context.uitkomenEnSignaleren !== undefined) &&
            isDefender &&
            spotKaarten.length >= 2
          ) {
            const heeftHonneurVoorAan = inKleurOplopend.some(
              (k) =>
                k.rang === Rang.Aas ||
                k.rang === Rang.Heer ||
                k.rang === Rang.Vrouw
            );
            if (heeftHonneurVoorAan) {
              if (activeSignalSystem === 'SCHIEDAMS_DISCARD') {
                const laag = spotKaarten[0];
                return {
                  kaart: laag,
                  decisionSource: 'RULE_BASED',
                  matchedRuleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                  signalMeaning: 'ATTITUDE_ENCOURAGE',
                  trainerExplanation: `Schiedams seinen: leg lage ${formatCardToTraceString(laag)} bij als aan-signaal onder partner's ${formatCardToTraceString(partnerKaart)}.`,
                  developerSummary: '3rd hand Schiedams attitude encourage (low card).',
                  candidates: bouwKandidaten(
                    legaleKaarten,
                    laag,
                    'SIG_SCHIEDAMS_ENCOURAGE_LOW',
                    'Schiedams aan-signaal (laag)'
                  ),
                };
              }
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

            // Af-signaal (geen honneur in deze kleur)
            if (activeSignalSystem === 'SCHIEDAMS_DISCARD') {
              const hoog = spotKaarten[spotKaarten.length - 1];
              return {
                kaart: hoog,
                decisionSource: 'RULE_BASED',
                matchedRuleId: 'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
                signalMeaning: 'ATTITUDE_DISCOURAGE',
                trainerExplanation: `Schiedams seinen: leg hoge ${formatCardToTraceString(hoog)} bij als af-signaal.`,
                developerSummary: '3rd hand Schiedams attitude discourage (high spot).',
                candidates: bouwKandidaten(
                  legaleKaarten,
                  hoog,
                  'SIG_SCHIEDAMS_DISCOURAGE_HIGH',
                  'Schiedams af-signaal (hoog)'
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
    } else if (inKleurAflopend.length > 0) {
      const kanVerslaan = inKleurAflopend.some((k) =>
        verslaatKaart(k, opponentKaart, voorgespeeld, troef)
      );
      if (!kanVerslaan) {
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

    // Reguliere "Derde man hoog" — of laagste van aaneengesloten gelijke honneurs
    if (inKleurAflopend.length > 0) {
      let gekozen = inKleurAflopend[0];
      let idx = 0;
      while (
        idx + 1 < inKleurAflopend.length &&
        rangWaarde(inKleurAflopend[idx].rang) - rangWaarde(inKleurAflopend[idx + 1].rang) === 1 &&
        rangWaarde(inKleurAflopend[idx + 1].rang) >= rangWaarde(Rang.Tien)
      ) {
        idx += 1;
        gekozen = inKleurAflopend[idx];
      }

      if (idx > 0) {
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_THIRD_HAND_LOWEST_OF_EQUALS',
          signalMeaning: 'NONE',
          trainerExplanation: `Speel in 3e hand de laagste van aaneengesloten gelijke plaatjes (${formatCardToTraceString(gekozen)}).`,
          developerSummary: '3rd hand lowest of touching equals.',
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

    // Renonce in 3e hand
    if (troef && !partnerIsWinnend) {
      const tegenstanderHeeftGetroefd = opponentKaart.kleur === troef;
      const winnendeTroeven = gesorteerdOplopend.filter(
        (k) =>
          k.kleur === troef &&
          (!tegenstanderHeeftGetroefd ||
            rangWaarde(k.rang) > rangWaarde(opponentKaart.rang))
      );

      if (winnendeTroeven.length > 0) {
        const gekozen = winnendeTroeven[0];
        return {
          kaart: gekozen,
          decisionSource: 'RULE_BASED',
          matchedRuleId: 'DEF_RUFF_OR_OVERRUFF',
          signalMeaning: 'NONE',
          trainerExplanation: `Introeven / overtroeven in 3e hand met laagste winnende troef (${formatCardToTraceString(gekozen)}).`,
          developerSummary: '3rd hand ruff/overruff with lowest winning trump.',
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

      if (ledIsDekbareHonneur) {
        const hogereHonneurs = inKleurOplopend.filter(
          (k) =>
            rangWaarde(k.rang) > rangWaarde(ledCard.rang) &&
            rangWaarde(k.rang) >= rangWaarde(Rang.Boer)
        );
        if (hogereHonneurs.length > 0) {
          const dekKaart = hogereHonneurs[0];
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

      const gekozen = inKleurOplopend[0];
      return {
        kaart: gekozen,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_SECOND_HAND_LOW',
        signalMeaning: 'NONE',
        trainerExplanation: `Tweede man laag: speel ${formatCardToTraceString(gekozen)} op de voorgespeelde ${formatCardToTraceString(ledCard)}.`,
        developerSummary: '2nd hand low in led suit.',
        candidates: bouwKandidaten(legaleKaarten, gekozen, 'DEF_SECOND_HAND_LOW', 'Tweede man laag'),
      };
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
    gesorteerdAflopend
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
  const u = context.uitkomenEnSignaleren;
  const activeSignalSystem: SignalSystem =
    context.signalSystem ??
    (u?.aanloopStijl === 'schiedams' ||
    u?.afwerpStijl === 'schiedams' ||
    u?.aanloopStijl === 'laag-aan'
      ? 'SCHIEDAMS_DISCARD'
      : 'STANDARD_HIGH_LOW');
  const contract =
    context.contract ?? (trumpSuit ? `Troef ${trumpSuit}` : 'SA');

  return {
    trickNumber,
    playIndexInTrick,
    seat,
    role,
    dutchRole,
    contract,
    trumpSuit,
    ledSuit,
    activeSignalSystem,
  };
}

async function verrijkTraceMetDds(
  trace: CardPlayTrace,
  context: SpeelContext
): Promise<CardPlayTrace> {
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

  // LAAG 2: Heuristieken, Uitkomsten, Signalen & Leider-technieken
  const beslissing = evalueerLaag2Beslissing(
    context,
    snapshot.role,
    snapshot.activeSignalSystem
  );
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

  const beslissing = evalueerLaag2Beslissing(
    context,
    snapshot.role,
    snapshot.activeSignalSystem
  );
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
