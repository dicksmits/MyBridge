/**
 * Sessie 372 — Slem-afspel Module (6- en 7-niveau)
 *
 * Modulaire, schakelbare leider-/dummy-begeleiding voor klein slem (6-niveau) en groot slem
 * (7-niveau), zowel in troef- als SA-contracten.
 *
 * Vaste ontwerpprincipes:
 * 1. Strikte scope: uitsluitend actief voor leider/dummy bij contracten op 6- of 7-niveau;
 *    deelscores, manches, verdedigers en bieden blijven 100% ongemoeid.
 * 2. Ruisluwe drempels op vroege slagen (slag 2–3): overrulet nooit op toevallige slagruis
 *    bij gelijke contractkans; stuurt scherp bij op contractkanswinst en in het eindspel (t >= 9).
 * 3. Eerlijke informatie & adaptief rekentijdbudget: gebruikt uitsluitend publieke informatie
 *    via `evalueerMetPimc` met strakke per-zet tijdslimieten en directe skip bij 1 equivalente groep.
 */

import { Kleur, Rang, type Kaart, type Speler } from '../../types/cards';
import type {
  CandidatePlayTrace,
  DecisionSource,
  PlayRole,
  SignalMeaning,
} from '../../types/cardPlayTracing';
import {
  formatCardToTraceString,
  formatSuitSymbol,
  getPartnerSeat,
} from '../bridge/playTracing';
import { evalueerMetPimc, groepeerEquivalenteKaarten } from './ddsStrategy';
import {
  begrensPimcBudget,
  haalRobotRekenBudgetConfig,
  type RobotRekenBudgetProfiel,
} from './robotRekenBudget';
import { getLoadedDdsWasmModuleSync } from '../wasm/ddsLoader';
import type { SpeelContext } from './playPipeline';

export interface SlemAfspelOpties {
  /** Hoofdschakelaar voor slem-afspelbegeleiding (standaard: true). */
  actief?: boolean;
  /** Eerste slag waarop slem-PIMC mag toetsen (standaard: 3). */
  minSlagPimc?: number;
  /** Laatste slag waarop slem-PIMC mag toetsen (standaard: 12). */
  maxSlagPimc?: number;
  /** Schakelaar voor Laag-2 slem-troefveiligheid (standaard: true). */
  troefVeiligheid?: boolean;
  /** Maximaal budget (ms) per zet in vroege slagen (slag 2–3). */
  maxTijdMsVroeg?: number;
  /** Maximaal budget (ms) per zet in het middenspel (slag 4–8). */
  maxTijdMsMidden?: number;
  /** Maximaal budget (ms) per zet in het eindspel (slag 9–12). */
  maxTijdMsEindspel?: number;
}

export const STANDAARD_SLEM_OPTIES: Required<SlemAfspelOpties> = {
  actief: true,
  minSlagPimc: 3,
  maxSlagPimc: 12,
  troefVeiligheid: true,
  maxTijdMsVroeg: 90,
  maxTijdMsMidden: 55,
  maxTijdMsEindspel: 30,
};

export interface SlemOverruleInput {
  trickNumber: number;
  slemNiveau: 6 | 7;
  kansVoordeel: number;
  slagVoordeel: number;
}

export interface SlemPimcBudget {
  aantalWerelden: number;
  maxTijdMs: number;
}

export interface SlemTroefVeiligheidResultaat {
  kaart: Kaart;
  regelId: 'SLAM_TRUMP_SAFETY';
  trainerExplanation: string;
  developerSummary: string;
}

export interface SlemBeslissingLike {
  kaart: Kaart;
  decisionSource: DecisionSource;
  matchedRuleId: string;
  signalMeaning: SignalMeaning;
  trainerExplanation: string;
  developerSummary: string;
  simulationSummary?: string;
  candidates: CandidatePlayTrace[];
}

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

function normaliseerRang(rang: Rang | string): Rang {
  return (rang as string) === 'T' ? Rang.Tien : (rang as Rang);
}

function rangWaarde(rang: Rang | string): number {
  return RANG_WAARDEN[normaliseerRang(rang)] ?? 0;
}

function kaartSleutel(kaart: Kaart): string {
  return `${kaart.kleur}:${rangWaarde(kaart.rang)}`;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && rangWaarde(a.rang) === rangWaarde(b.rang);
}

function losSlemOptiesOp(opties?: SlemAfspelOpties): Required<SlemAfspelOpties> {
  return {
    ...STANDAARD_SLEM_OPTIES,
    ...(opties ?? {}),
  };
}

/**
 * Extraheert het slemniveau (6 of 7) uit contracttekst of PlanVanAanpak.
 * Retourneert `null` voor alle deelscores en manches (niveau 1–5).
 */
export function extraheerSlemNiveau(
  context: Pick<SpeelContext, 'contract' | 'planVanAanpak'>
): 6 | 7 | null {
  if (context.contract) {
    const match = context.contract.trim().match(/^([1-7])/);
    if (match) {
      const niv = Number(match[1]);
      if (niv === 6 || niv === 7) return niv;
      return null;
    }
  }
  const benodigd = context.planVanAanpak?.benodigdeSlagen;
  if (benodigd === 12) return 6;
  if (benodigd === 13) return 7;
  return null;
}

/**
 * Controleert of het actieve contract een klein (6) of groot (7) slem betreft.
 */
export function isSlemContract(
  context: Pick<SpeelContext, 'contract' | 'planVanAanpak'>
): boolean {
  return extraheerSlemNiveau(context) !== null;
}

/**
 * Bepaalt het adaptieve wereldaantal en per-zet tijdbudget voor slem-PIMC.
 */
export function bepaalSlemPimcBudget(
  trickNumber: number,
  opties?: SlemAfspelOpties,
  profiel?: RobotRekenBudgetProfiel
): SlemPimcBudget {
  const eff = losSlemOptiesOp(opties);
  const cfg = haalRobotRekenBudgetConfig(profiel);
  const basisWerelden = trickNumber <= 3 ? 8 : trickNumber <= 8 ? 10 : 12;
  const basisTijdMs =
    trickNumber <= 3
      ? eff.maxTijdMsVroeg
      : trickNumber <= 8
        ? eff.maxTijdMsMidden
        : eff.maxTijdMsEindspel;
  return begrensPimcBudget({
    aantalWerelden: Math.round(basisWerelden * cfg.slemSchaalFactor),
    maxTijdMs: Math.round(basisTijdMs * cfg.slemSchaalFactor),
  });
}

/**
 * Ruisluwe drempelbeoordeling voor slem-PIMC overrules:
 * - Slag 2–3 (vroeg): vereist duidelijke contractkanswinst (>= 14% voor 6-slem / >= 12% voor 7-slem)
 *   en positieve slagverwachting; negeert toevallige slagruis bij gelijke contractkans.
 * - Slag 4–8 (middenspel): contractkanswinst >= 12% (met slagVoordeel >= 0.05) óf
 *   niet-negatieve kans + duidelijke slagwinst (>= 0.25).
 * - Slag 9–12 (eindspel): contractkanswinst >= 8% óf niet-negatieve kans + slagwinst >= 0.15.
 */
export function beoordeelSlemOverrule(input: SlemOverruleInput): boolean {
  const { trickNumber, slemNiveau, kansVoordeel, slagVoordeel } = input;

  if (trickNumber <= 3) {
    const minKansVroeg = slemNiveau === 7 ? 0.12 : 0.14;
    return kansVoordeel >= minKansVroeg && slagVoordeel >= 0.05;
  }

  if (trickNumber >= 9) {
    return (
      (kansVoordeel >= 0.08 && slagVoordeel >= 0) ||
      (kansVoordeel >= -0.005 && slagVoordeel >= 0.15)
    );
  }

  const minKansMidden = slemNiveau === 7 ? 0.09 : 0.1;
  return (
    (kansVoordeel >= minKansMidden && slagVoordeel >= 0.05) ||
    (kansVoordeel >= -0.005 && slagVoordeel >= 0.25)
  );
}

function verzamelGespeeldeSleutels(context: SpeelContext): Set<string> {
  const set = new Set<string>();
  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      for (const item of slag.kaarten) {
        set.add(kaartSleutel(item.kaart));
      }
    } else if (slag.winnendeKaart) {
      set.add(kaartSleutel(slag.winnendeKaart));
    }
  }
  for (const k of context.huidigeSlag ?? []) {
    set.add(kaartSleutel(k));
  }
  return set;
}

function losEigenEnOverkantOp(
  context: SpeelContext,
  role: PlayRole,
  gespeeld: Set<string>
): { eigenHand: Kaart[]; overkantHand: Kaart[]; eigenSeat?: Speler; overkantSeat?: Speler } {
  const filter = (kaarten?: readonly Kaart[]): Kaart[] =>
    (kaarten ?? []).filter((c) => !gespeeld.has(kaartSleutel(c)));

  const eigenSeat =
    context.positie ??
    (role === 'DECLARER' ? context.leiderPositie : context.dummyPositie);
  const overkantSeat = eigenSeat ? getPartnerSeat(eigenSeat) : undefined;

  const eigenHand =
    context.hand && context.hand.length > 0
      ? filter(context.hand)
      : eigenSeat && context.deal?.[eigenSeat]
        ? filter(context.deal[eigenSeat])
        : filter(context.legaleKaarten);

  const eigenSleutels = new Set(eigenHand.map(kaartSleutel));
  let ruweOverkant: readonly Kaart[] | undefined;
  if (role === 'DECLARER') {
    ruweOverkant =
      context.dummy && context.dummy.length > 0
        ? context.dummy
        : overkantSeat
          ? context.deal?.[overkantSeat]
          : undefined;
  } else {
    if (overkantSeat && context.deal?.[overkantSeat]) {
      ruweOverkant = context.deal[overkantSeat];
    } else if (
      context.dummy &&
      context.dummy.some((c) => !eigenSleutels.has(kaartSleutel(c)))
    ) {
      ruweOverkant = context.dummy;
    }
  }

  const overkantHand = filter(ruweOverkant).filter(
    (c) => !eigenSleutels.has(kaartSleutel(c))
  );
  return { eigenHand, overkantHand, eigenSeat, overkantSeat };
}

function hoogsteResterendeWaardeInKleur(kleur: Kleur, gespeeld: Set<string>): number {
  for (let w = 14; w >= 2; w -= 1) {
    if (!gespeeld.has(`${kleur}:${w}`)) {
      return w;
    }
  }
  return 0;
}

function heeftSpelerTroefRenonce(
  context: SpeelContext,
  speler: Speler,
  troef: Kleur
): boolean {
  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.voorgespeeldeKleur !== troef || !slag.kaarten) continue;
    for (const item of slag.kaarten) {
      if (item.speler === speler && item.kaart.kleur !== troef) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Gerichte Laag-2 slem-troefveiligheid (`SLAM_TRUMP_SAFETY`):
 * 1. In een 6- of 7-troefslem met 9+ eigen troeven (beide handen >= 3 troeven of 10+ samen)
 *    en >= 2 vijandelijke troeven: stel troefcontrole veilig met de hoogste resterende troef
 *    vóór een kwetsbare zijkleursnit (`DEC_FINESSE`, bijv. s1 #18 in 7♠).
 * 2. Wanneer één tegenspeler renonce heeft getoond in troef en de andere nog precies 1 lagere
 *    troef bezit, trek die laatste troef direct weg voordat zijkleurwinnaars worden afgetroefd.
 */
export function evalueerSlemTroefVeiligheid(
  context: SpeelContext,
  role: PlayRole,
  huidigeKaart: Kaart,
  huidigeRegelId: string
): SlemTroefVeiligheidResultaat | undefined {
  if (role !== 'DECLARER' && role !== 'DUMMY') return undefined;
  const slemNiveau = extraheerSlemNiveau(context);
  if (!slemNiveau) return undefined;
  const troef = context.troef;
  if (!troef || context.huidigeSlag.length !== 0) return undefined;
  if (huidigeKaart.kleur === troef) return undefined;

  const gespeeld = verzamelGespeeldeSleutels(context);
  const { eigenHand, overkantHand, eigenSeat, overkantSeat } = losEigenEnOverkantOp(
    context,
    role,
    gespeeld
  );
  if (eigenHand.length < 2 || overkantHand.length === 0) return undefined;

  const eigenTroeven = eigenHand
    .filter((c) => c.kleur === troef)
    .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
  const overkantTroeven = overkantHand
    .filter((c) => c.kleur === troef)
    .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));

  if (eigenTroeven.length === 0) return undefined;

  let gespeeldTroef = 0;
  for (let w = 14; w >= 2; w -= 1) {
    if (gespeeld.has(`${troef}:${w}`)) gespeeldTroef += 1;
  }
  const totaalEigenTroeven = eigenTroeven.length + overkantTroeven.length;
  const vijandelijkeTroeven = Math.max(0, 13 - totaalEigenTroeven - gespeeldTroef);
  if (vijandelijkeTroeven === 0) return undefined;

  const topWaarde = hoogsteResterendeWaardeInKleur(troef, gespeeld);
  const hoogsteEigenTroef = eigenTroeven[0];
  const eigenHeeftMeesterTroef = rangWaarde(hoogsteEigenTroef.rang) === topWaarde;
  const troefSym = formatSuitSymbol(troef);

  // Regeling 1: 9+/10-kaart troeffit in slem — geen vroege zijkleursnit vóór troefcontrole
  if (
    huidigeRegelId === 'DEC_FINESSE' &&
    eigenHeeftMeesterTroef &&
    eigenTroeven.length >= 2 &&
    vijandelijkeTroeven >= 2 &&
    (totaalEigenTroeven >= 10 ||
      (totaalEigenTroeven >= 9 &&
        eigenTroeven.length >= 3 &&
        overkantTroeven.length >= 3))
  ) {
    const cardStr = formatCardToTraceString(hoogsteEigenTroef);
    return {
      kaart: hoogsteEigenTroef,
      regelId: 'SLAM_TRUMP_SAFETY',
      trainerExplanation: `Slem-troefveiligheid (${slemNiveau}${troefSym}): trek eerst de meestertroef ${cardStr} voor troefcontrole voordat u een kwetsbare zijkleursnit inzet.`,
      developerSummary: `Slam trump safety (${slemNiveau}-level, ${totaalEigenTroeven} trumps): cash master trump ${cardStr} before side-suit finesse (${huidigeRegelId}).`,
    };
  }

  // Regeling 2: Renonce-alarm in troef met precies 1 lagere vijandelijke troef over
  if (
    vijandelijkeTroeven === 1 &&
    eigenHeeftMeesterTroef &&
    (huidigeRegelId === 'DEC_CASH_WINNING_HONORS' ||
      huidigeRegelId === 'DEC_DEVELOP_LONG_SUIT') &&
    eigenSeat &&
    overkantSeat
  ) {
    const tegenspelers = (['north', 'east', 'south', 'west'] as const).filter(
      (s) => s !== eigenSeat && s !== overkantSeat
    );
    const eenRenonce =
      tegenspelers.filter((tp) => heeftSpelerTroefRenonce(context, tp, troef))
        .length === 1;

    // Alleen wegtrekken als het geen laatste troef voor een directe korte-hand introever kost
    const korteHandTroeven = Math.min(eigenTroeven.length, overkantTroeven.length);
    if (eenRenonce && (korteHandTroeven >= 2 || eigenTroeven.length >= 2)) {
      const cardStr = formatCardToTraceString(hoogsteEigenTroef);
      return {
        kaart: hoogsteEigenTroef,
        regelId: 'SLAM_TRUMP_SAFETY',
        trainerExplanation: `Slem-troefveiligheid (${slemNiveau}${troefSym}): trek de laatste vijandelijke troef weg met ${cardStr} zodat zijkleurwinnaars niet worden afgetroefd.`,
        developerSummary: `Slam trump safety (1 enemy trump remaining after trump renonce): draw last trump with ${cardStr}.`,
      };
    }
  }

  return undefined;
}

/**
 * Slem-specifieke PIMC- en troefveiligheidstoets voor leider en dummy op 6- en 7-niveau.
 * Retourneert de oorspronkelijke beslissing ongewijzigd voor deelscores, manches en verdedigers.
 */
export function toetsSlemAfspelMetPimc<T extends SlemBeslissingLike>(
  beslissing: T,
  context: SpeelContext,
  role: PlayRole
): T {
  const eff = losSlemOptiesOp(context.slemOpties);
  if (!eff.actief) return beslissing;
  if (role !== 'DECLARER' && role !== 'DUMMY') return beslissing;

  const slemNiveau = extraheerSlemNiveau(context);
  if (!slemNiveau) return beslissing;

  const legaleKaarten = context.legaleKaarten ?? [];
  if (legaleKaarten.length < 2) return beslissing;

  // Stap 1: Snelle Laag-2 slem-troefveiligheid (0 ms, werkt ook in slag 1–2)
  let werkBeslissing: T = beslissing;
  if (eff.troefVeiligheid) {
    const troefVeilig = evalueerSlemTroefVeiligheid(
      context,
      role,
      werkBeslissing.kaart,
      werkBeslissing.matchedRuleId
    );
    if (
      troefVeilig &&
      legaleKaarten.some((k) => zijnKaartenGelijk(k, troefVeilig.kaart))
    ) {
      const cardStr = formatCardToTraceString(troefVeilig.kaart);
      werkBeslissing = {
        ...werkBeslissing,
        kaart: troefVeilig.kaart,
        decisionSource: 'HEURISTIC',
        matchedRuleId: troefVeilig.regelId,
        signalMeaning: 'NONE',
        trainerExplanation: troefVeilig.trainerExplanation,
        developerSummary: troefVeilig.developerSummary,
        candidates: [
          {
            card: cardStr,
            score: 100,
            ruleId: troefVeilig.regelId,
            reason: troefVeilig.trainerExplanation,
          },
          ...werkBeslissing.candidates
            .filter((c) => c.card !== cardStr)
            .slice(0, 5),
        ],
      };
    }
  }

  // Stap 2: Adaptieve slem-PIMC op slag minSlagPimc..maxSlagPimc (alle 4 slagposities)
  const gespeeldeSlagenAantal = context.gespeeldeSlagen?.length ?? 0;
  const trickNumber = context.trickNumber ?? gespeeldeSlagenAantal + 1;
  if (trickNumber < eff.minSlagPimc || trickNumber > eff.maxSlagPimc) {
    return werkBeslissing;
  }

  // Sessie 369/372: Slem-PIMC in vroege/middenspelposities vereist exacte Bo Haglund WASM DDS;
  // voorkom dat een begrensde TS-fallback zonder WASM zorgvuldige Laag-2 heuristieken overrulet.
  const resterendeSlagen = Math.max(1, 14 - trickNumber);
  if (getLoadedDdsWasmModuleSync() === null && resterendeSlagen > 4) {
    return werkBeslissing;
  }

  // Behoud expliciete entree-deblokkades uit Laag 2 (bijv. ♦A uit ♦A9 bij 4-0 troef in s1#17)
  // én het vrijtroeven van een 5+/6+ zijkleur in partners renonce (bijv. ♣2 in s3#16),
  // zodat kleinschalige PIMC-steekproeven deze niet vervangen door speculatieve snits.
  if (
    werkBeslissing.matchedRuleId === 'DEC_UNBLOCK_ENTRIES' &&
    context.troef &&
    werkBeslissing.kaart.kleur === context.troef
  ) {
    return werkBeslissing;
  }
  if (
    werkBeslissing.matchedRuleId === 'DEC_DEVELOP_LONG_SUIT' &&
    context.huidigeSlag.length === 0 &&
    context.troef &&
    werkBeslissing.kaart.kleur !== context.troef
  ) {
    const gespeeldKort = verzamelGespeeldeSleutels(context);
    const { eigenHand: eLong, overkantHand: oLong } = losEigenEnOverkantOp(
      context,
      role,
      gespeeldKort
    );
    const doelKl = werkBeslissing.kaart.kleur;
    const eigenInDoel = eLong.filter((c) => c.kleur === doelKl).length;
    const overkantInDoel = oLong.filter((c) => c.kleur === doelKl).length;
    const overkantTroeven = oLong.filter((c) => c.kleur === context.troef).length;
    if (eigenInDoel >= 4 && overkantInDoel === 0 && overkantTroeven >= 2) {
      return werkBeslissing;
    }
  }

  // Directe skip als alle legale kaarten strategisch equivalent zijn (0 ms overhead)
  const groepen = groepeerEquivalenteKaarten(legaleKaarten, context);
  if (groepen.length < 2) {
    return werkBeslissing;
  }

  try {
    const isTestEnv =
      typeof process !== 'undefined' &&
      Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
    const budget = bepaalSlemPimcBudget(
      trickNumber,
      eff,
      context.ddsOpties?.rekenBudgetProfiel
    );
    const pimc = evalueerMetPimc(context, {
      scoreVorm: 'imp',
      aantalWerelden: context.ddsOpties?.aantalWerelden ?? budget.aantalWerelden,
      maxTijdMs:
        context.ddsOpties?.maxTijdMs ?? (isTestEnv ? Infinity : budget.maxTijdMs),
      rekenBudgetProfiel: context.ddsOpties?.rekenBudgetProfiel,
      seed: 372,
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
      zijnKaartenGelijk(aanbevolen, werkBeslissing.kaart) ||
      !legaleKaarten.some((k) => zijnKaartenGelijk(k, aanbevolen))
    ) {
      return werkBeslissing;
    }

    const heurCand = pimc.kandidaten.find((c) =>
      zijnKaartenGelijk(c.kaart, werkBeslissing.kaart)
    );
    const besteCand = pimc.kandidaten.find((c) =>
      zijnKaartenGelijk(c.kaart, aanbevolen)
    );
    if (!heurCand || !besteCand) {
      return werkBeslissing;
    }

    const slagVoordeel = besteCand.verwachteSlagen - heurCand.verwachteSlagen;
    const kansVoordeel = besteCand.kansContract - heurCand.kansContract;

    if (
      !beoordeelSlemOverrule({
        trickNumber,
        slemNiveau,
        kansVoordeel,
        slagVoordeel,
      })
    ) {
      return werkBeslissing;
    }

    const maxSlagen = Math.max(
      ...pimc.kandidaten.map((c) => c.verwachteSlagen),
      besteCand.verwachteSlagen
    );
    const cardStr = formatCardToTraceString(aanbevolen);
    const heurStr = formatCardToTraceString(werkBeslissing.kaart);
    const kansBestPct = Math.round(besteCand.kansContract * 100);
    const kansHeurPct = Math.round(heurCand.kansContract * 100);

    const candidateTraces: CandidatePlayTrace[] = [...pimc.kandidaten]
      .sort((a, b) => {
        if (Math.abs(b.kansContract - a.kansContract) > 0.015) {
          return b.kansContract - a.kansContract;
        }
        return b.verwachteSlagen - a.verwachteSlagen;
      })
      .slice(0, 6)
      .map((c) => ({
        card: c.cardString,
        score: zijnKaartenGelijk(c.kaart, aanbevolen)
          ? 100
          : Math.max(10, Math.round(100 - (maxSlagen - c.verwachteSlagen) * 18 - 4)),
        expectedTricks: c.verwachteSlagen,
        ruleId: zijnKaartenGelijk(c.kaart, aanbevolen)
          ? 'SLAM_PIMC_PLAN_OPTIMAL'
          : werkBeslissing.matchedRuleId,
        reason: `Slem-PIMC (${pimc.aantalWerelden}w): ${c.verwachteSlagen.toFixed(2)} slagen (${Math.round(c.kansContract * 100)}% slemkans)`,
      }));

    return {
      ...werkBeslissing,
      kaart: aanbevolen,
      decisionSource: 'DDS_SIMULATION',
      matchedRuleId: 'SLAM_PIMC_PLAN_OPTIMAL',
      signalMeaning: 'NONE',
      trainerExplanation: `Slem-afspel (${slemNiveau}-niveau): kies ${cardStr} (${kansBestPct}% slemkans, ${besteCand.verwachteSlagen.toFixed(2)} slagen) boven ${heurStr} (${kansHeurPct}%, ${heurCand.verwachteSlagen.toFixed(2)} slagen) op basis van PIMC-simulatie.`,
      developerSummary: `Slam PIMC override (level=${slemNiveau}, T${trickNumber}): ${cardStr} (p=${besteCand.kansContract.toFixed(3)}, exp=${besteCand.verwachteSlagen.toFixed(2)}) > ${heurStr} (p=${heurCand.kansContract.toFixed(3)}, exp=${heurCand.verwachteSlagen.toFixed(2)}).`,
      simulationSummary: `Slem-PIMC (${pimc.aantalWerelden} werelden): ${cardStr} (${kansBestPct}% / ${besteCand.verwachteSlagen.toFixed(2)}) > ${heurStr} (${kansHeurPct}% / ${heurCand.verwachteSlagen.toFixed(2)})`,
      candidates: candidateTraces,
    };
  } catch {
    return werkBeslissing;
  }
}
