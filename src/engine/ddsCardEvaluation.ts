/**
 * Double Dummy Solver (DDS) Kaart-evaluatie & Dynamische Markering.
 *
 * Berekent voor een gegeven spelstand en een legale kaartoptie uit de hand van
 * de speler aan zet het eindoordeel van de DDS (slagenverwachting en min-max slagen).
 *
 * Wettelijke kaders:
 * - WBF Laws of Duplicate Bridge 2017:
 *   - Law 44: Sequence and Procedure of Play (volgorde van spelen)
 *   - Law 44C: Lead to a Trick (openingsuitkomst / voorspelen)
 *   - Law 44D: Subsequent Play to a Trick (kleur bekennen)
 *   - Law 45: Card Played (speelbare kaarten)
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Denominatie } from '../types/double-dummy';
import { berekenDDSSync, berekenVerdedigersTopSlagenNT } from './double-dummy';
import {
  berekenTotaalSlagenVoorLeider,
  buildCanonicalDdsPosition,
  type DdsPosition,
} from './dds/canonicalDdsPosition';
import {
  evaluateCanonicalPlayableCards,
  solveCanonicalPosition,
  type CanonicalDdsSource,
  type CanonicalDdsStatus,
} from './dds/canonicalDdsSolver';
import { getLoadedDdsWasmModuleSync } from './wasm/ddsLoader';
import { RANG_VOLGORDE } from '../ui/bridgeConstants';
import { t, STANDAARD_TAAL, type OndersteundeTaal } from '../i18n';

export interface GespeeldeSlagKaart {
  speler: Speler;
  kaart: Kaart;
}

export interface DdsKaartEvaluatieOpties {
  deal: Deal;
  troef: Denominatie;
  spelerAanZet: Speler;
  leadKleur?: Kleur | null;
  huidigeSlag?: GespeeldeSlagKaart[];
  contractDoelSlagen?: number;
  reedsBehaaldLeider?: number;
  declarer?: Speler;
  nogTeGaanBaseline?: number;
  exactDdsToestaan?: boolean;
}

export interface DdsKaartEvaluatie {
  kaart: Kaart;
  isLegaal: boolean;
  minSlagen: number;
  maxSlagen: number;
  slagen: number;
  isOptimaal: boolean;
  slagenVerschil: number; // 0 bij optimaal, negatief bij verlies (bijv. -1)
  isUitschot: boolean;
  slagenverwachting: string; // bijv. "Min-Max: 8-9 slagen" of "9 slagen"
  badgeTekst: string; // bijv. "=", "+1", "-1" bij actief contract of "=9" zonder contract
  tooltip: string; // bijv. "10 slagen totaal (=, optimaal)"
  totaalSlagenLeider?: number;
  contractVerschil?: number | null;
}

/**
 * Formatteert de DDS-kaarttooltip volledig drietalig (`nl`, `en`, `fr`) op basis van
 * de numerieke evaluatievelden in `DdsKaartEvaluatie`.
 */
export function formatDdsKaartTooltip(
  evalItem: DdsKaartEvaluatie,
  taal: OndersteundeTaal = STANDAARD_TAAL
): string {
  if (taal === 'nl' && evalItem.tooltip) {
    return evalItem.tooltip;
  }
  if (!evalItem.isLegaal) {
    return t('ddsKaartTooltip.nietSpeelbaar', undefined, taal);
  }
  const totaal = evalItem.totaalSlagenLeider ?? evalItem.slagen;
  const verlies = Math.max(0, Math.abs(evalItem.slagenVerschil));
  const maxTotaal = totaal + verlies;
  if (evalItem.isOptimaal || verlies === 0) {
    return t('ddsKaartTooltip.optimaal', { totaal }, taal);
  }
  if (verlies === 1) {
    return t('ddsKaartTooltip.suboptimaalEnkel', { totaal, max: maxTotaal }, taal);
  }
  return t('ddsKaartTooltip.foutMeervoud', { totaal, verlies, max: maxTotaal }, taal);
}

/**
 * Formatteert de korte DDS-slagenverwachting volledig drietalig (`nl`, `en`, `fr`).
 */
export function formatDdsSlagenverwachting(
  evalItem: DdsKaartEvaluatie,
  taal: OndersteundeTaal = STANDAARD_TAAL
): string {
  if (!evalItem.isLegaal) {
    return t('ddsKaartTooltip.nietSpeelbaar', undefined, taal);
  }
  const totaal = evalItem.totaalSlagenLeider ?? evalItem.slagen;
  const verlies = Math.max(0, Math.abs(evalItem.slagenVerschil));
  const eenheid =
    verlies === 1
      ? t('ddsKaartTooltip.slagEnkel', undefined, taal)
      : t('ddsKaartTooltip.slagMeervoud', undefined, taal);
  return t('ddsKaartTooltip.slagenVerwachting', { totaal, verlies, eenheid }, taal);
}

export interface HandDdsEvaluatie {
  speler: Speler;
  spelerWindrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
  troef: Denominatie;
  basisSlagen: number;
  optimaleSlagen: number;
  legaleKaarten: Kaart[];
  evaluaties: DdsKaartEvaluatie[];
  ddsStatus?: CanonicalDdsStatus;
  ddsBron?: CanonicalDdsSource | 'heuristic-baseline';
}

export interface AnalyseDdsSlagenOpties {
  actieveDeal: Deal;
  displayDeal: Deal;
  troef: Denominatie;
  declarer: Speler;
  contractLevel?: number | null;
  reedsBehaaldLeider: number;
  reedsBehaaldVerdediging: number;
  currentTrickCards?: GespeeldeSlagKaart[];
  leadKleur?: Kleur | null;
  spelerAanZet?: Speler;
}

export interface AnalyseDdsSlagenStatus {
  reedsBehaaldLeider: number;
  reedsBehaaldVerdediging: number;
  resterendeSlagen: number;
  nogTeGaanDds: number;
  totaalVerwachtLeider: number;
  contractDoel: number | null;
  contractVerschil: number | null;
  contractResultaatLabel: string | null;
  ddsStatus?: CanonicalDdsStatus;
  ddsBron?: CanonicalDdsSource | 'heuristic-baseline';
}

const SPELER_TO_NL: Record<Speler, 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  north: 'Noord',
  south: 'Zuid',
  east: 'Oost',
  west: 'West',
};

const PARTNER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const SPELER_VOLGORDE: readonly Speler[] = ['north', 'east', 'south', 'west'];

function getRangWaarde(rang: Rang | string): number {
  if (rang === 'T') return 10;
  return RANG_VOLGORDE[rang as Rang] ?? 0;
}

function getHcpWaarde(rang: Rang | string): number {
  const w = getRangWaarde(rang);
  if (w === 14) return 4;
  if (w === 13) return 3;
  if (w === 12) return 2;
  if (w === 11) return 1;
  return 0;
}

function isZelfdePartij(s1: Speler, s2: Speler): boolean {
  return s1 === s2 || PARTNER_MAP[s1] === s2;
}

/**
 * Formateert een contractverschil (totaal - doel) naar bridge-notatie ('=', '+1', '-1').
 */
export function formateerContractVerschil(verschil: number): string {
  if (verschil === 0) return '=';
  if (verschil > 0) return `+${verschil}`;
  return `${verschil}`;
}

/**
 * Bepaalt of een gespeelde kaart een andere kaart slaat conform Law 44.
 */
function isKaartHoger(k1: Kaart, k2: Kaart, leadKleur: Kleur, troef: Denominatie): boolean {
  const isK1Troef = troef !== 'sans_atout' && k1.kleur === troef;
  const isK2Troef = troef !== 'sans_atout' && k2.kleur === troef;

  if (isK1Troef && !isK2Troef) return true;
  if (!isK1Troef && isK2Troef) return false;
  if (isK1Troef && isK2Troef) {
    return getRangWaarde(k1.rang) > getRangWaarde(k2.rang);
  }

  // Geen troeven: alleen kaarten in de lead-kleur kunnen winnen
  const isK1Lead = k1.kleur === leadKleur;
  const isK2Lead = k2.kleur === leadKleur;

  if (isK1Lead && !isK2Lead) return true;
  if (!isK1Lead && isK2Lead) return false;
  if (isK1Lead && isK2Lead) {
    return getRangWaarde(k1.rang) > getRangWaarde(k2.rang);
  }

  return false;
}

function isZelfdeKaart(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && getRangWaarde(a.rang) === getRangWaarde(b.rang);
}

/**
 * Bepaalt de winnaar van een voltooide of lopende slag conform WBF Laws of Duplicate Bridge 2017.
 */
// Law 44E (Tricks Containing Trumps) & Law 44F (Tricks Not Containing Trumps) & Law 44G (Lead to Next Trick)
export function bepaalSlagWinnaarVoorDds(
  slag: readonly GespeeldeSlagKaart[],
  troef: Denominatie
): Speler | undefined {
  if (slag.length === 0) return undefined;
  const effLead = slag[0].kaart.kleur;
  let winnaar = slag[0].speler;
  let winnendeKaart = slag[0].kaart;

  for (let i = 1; i < slag.length; i++) {
    if (isKaartHoger(slag[i].kaart, winnendeKaart, effLead, troef)) {
      winnendeKaart = slag[i].kaart;
      winnaar = slag[i].speler;
    }
  }

  return winnaar;
}

export interface DdsVerdedigerInvariantCheckOpties {
  vorigeTotaalLeider: number;
  nieuweTotaalLeider: number;
  gespeeldeSpeler: Speler;
  declarer: Speler;
  isDevMode?: boolean;
  throwOnViolation?: boolean;
}

export interface DdsVerdedigerInvariantResultaat {
  isGeldig: boolean;
  isVerdedigerZet: boolean;
  delta: number;
  foutmelding: string | null;
}

/**
 * Controleert de Double Dummy monotoniciteits-invariant in debug-/developer-modus:
 * na een zet van een tegenspeler mag het optimale aantal slagen voor de leider nooit dalen
 * (het kan alleen gelijk blijven of stijgen bij een fout van de tegenspeler).
 */
export function controleerDdsVerdedigerInvariant(
  opties: DdsVerdedigerInvariantCheckOpties
): DdsVerdedigerInvariantResultaat {
  const {
    vorigeTotaalLeider,
    nieuweTotaalLeider,
    gespeeldeSpeler,
    declarer,
    isDevMode = false,
    throwOnViolation = false,
  } = opties;

  const isVerdedigerZet = !isZelfdePartij(gespeeldeSpeler, declarer);
  const delta = nieuweTotaalLeider - vorigeTotaalLeider;

  if (isVerdedigerZet && delta < 0) {
    const spelerNl = SPELER_TO_NL[gespeeldeSpeler];
    const foutmelding = `DDS-invariant geschonden na zet van tegenspeler ${spelerNl}: leider-verwachting daalde van ${vorigeTotaalLeider} naar ${nieuweTotaalLeider} (${delta}).`;
    if (isDevMode && throwOnViolation) {
      throw new Error(foutmelding);
    }
    return {
      isGeldig: false,
      isVerdedigerZet: true,
      delta,
      foutmelding,
    };
  }

  return {
    isGeldig: true,
    isVerdedigerZet,
    delta,
    foutmelding: null,
  };
}

/**
 * Herstelt de handverdeling aan het begin van de huidige slag door reeds gespeelde
 * kaarten in de lopende slag terug te plaatsen bij hun eigenaar (indien nog niet aanwezig).
 */
function herstelSlagStartDeal(
  displayDeal: Deal,
  currentTrickCards: GespeeldeSlagKaart[]
): Deal {
  const slagStartDeal: Deal = {
    north: [...displayDeal.north],
    east: [...displayDeal.east],
    south: [...displayDeal.south],
    west: [...displayDeal.west],
  };

  for (const item of currentTrickCards) {
    const hand = slagStartDeal[item.speler];
    const alAanwezig = hand.some((k) => isZelfdeKaart(k, item.kaart));
    if (!alAanwezig) {
      hand.push(item.kaart);
    }
  }

  return slagStartDeal;
}

/**
 * Berekent de verwachte resterende slagen voor de leider aan het begin van een slag
 * (waarbij alle 4 spelers exact `resterendeSlagen` kaarten hebben).
 */
function berekenSlagStartDdsBaseline(
  actieveDeal: Deal,
  slagStartDeal: Deal,
  troef: Denominatie,
  declarer: Speler,
  completedTricks: number,
  resterendeSlagen: number,
  reedsBehaaldLeider = 0
): number {
  if (resterendeSlagen <= 0) {
    return 0;
  }

  const isActieveDealVolledig = SPELER_VOLGORDE.every(
    (sp) => (actieveDeal[sp]?.length ?? 0) === 13
  );

  // Bij slag 1 (completedTricks === 0) is de volledige 13-kaarts DDS-matrix het exacte anker
  if (completedTricks === 0 && isActieveDealVolledig) {
    const dds = berekenDDSSync(actieveDeal, troef);
    return Math.max(0, Math.min(13, dds.volledigeMatrix.slagen[declarer][troef]));
  }

  if (resterendeSlagen === 1) {
    const allHands = SPELER_VOLGORDE.map((sp) => ({
      speler: sp,
      kaart: slagStartDeal[sp][0],
    })).filter((x) => Boolean(x.kaart));

    if (allHands.length === 4) {
      const effLead = allHands[0].kaart.kleur;
      let winK = allHands[0].kaart;
      let winSp = allHands[0].speler;
      for (let i = 1; i < allHands.length; i++) {
        if (isKaartHoger(allHands[i].kaart, winK, effLead, troef)) {
          winK = allHands[i].kaart;
          winSp = allHands[i].speler;
        }
      }
      return isZelfdePartij(winSp, declarer) ? 1 : 0;
    }
    return 0;
  }

  const partner = PARTNER_MAP[declarer];
  const kleuren: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];

  // Wanneer de 13-kaarts uitgangsdeal bekend is, verankeren we de resterende DDS-slagen
  // aan (initieleDdsTotaal - reedsBehaaldLeider), begrensd door de daadwerkelijk nog
  // aanwezige onontkoombare verdedigingsslagen in slagStartDeal.
  if (isActieveDealVolledig) {
    const dds0 = berekenDDSSync(actieveDeal, troef);
    const initieleDdsTotaal = Math.max(
      0,
      Math.min(13, dds0.volledigeMatrix.slagen[declarer][troef])
    );
    const verwachtVanuitInitieel = Math.max(
      0,
      Math.min(resterendeSlagen, initieleDdsTotaal - reedsBehaaldLeider)
    );

    let zekereVerdedigingsSlagenOpRest = 0;
    if (troef !== 'sans_atout') {
      // 1. Aaneengesloten hoogste resterende troeven bij de verdediging
      const alleTroeven = SPELER_VOLGORDE.flatMap((sp) =>
        slagStartDeal[sp]
          .filter((k) => k.kleur === troef)
          .map((k) => ({ sp, w: getRangWaarde(k.rang) }))
      ).sort((a, b) => b.w - a.w);

      for (const item of alleTroeven) {
        if (!isZelfdePartij(item.sp, declarer)) {
          zekereVerdedigingsSlagenOpRest += 1;
        } else {
          break;
        }
      }

      if (zekereVerdedigingsSlagenOpRest === 0) {
        const defSpelers = SPELER_VOLGORDE.filter(
          (sp) => !isZelfdePartij(sp, declarer)
        );
        const declDummyTroeven = [
          ...slagStartDeal[declarer],
          ...slagStartDeal[partner],
        ].filter((k) => k.kleur === troef);
        const declDummyWaarden = new Set(
          declDummyTroeven.map((k) => getRangWaarde(k.rang))
        );
        const maxDeclSideLen = Math.max(
          slagStartDeal[declarer].filter((k) => k.kleur === troef).length,
          slagStartDeal[partner].filter((k) => k.kleur === troef).length
        );
        if (!declDummyWaarden.has(12) && !declDummyWaarden.has(11)) {
          for (const defSp of defSpelers) {
            const defTr = slagStartDeal[defSp].filter((k) => k.kleur === troef);
            const defWaarden = new Set(defTr.map((k) => getRangWaarde(k.rang)));
            if (
              defWaarden.has(12) &&
              defWaarden.has(11) &&
              defTr.length >= 5 &&
              maxDeclSideLen <= 4
            ) {
              zekereVerdedigingsSlagenOpRest = Math.max(
                zekereVerdedigingsSlagenOpRest,
                2
              );
            } else if (defWaarden.has(12) && defTr.length >= 3) {
              zekereVerdedigingsSlagenOpRest = Math.max(
                zekereVerdedigingsSlagenOpRest,
                1
              );
            }
          }
        }
      }

      // 2. Bijkleuren waarin noch leider noch dummy een renonce heeft:
      // Eerst controleren of de verdediging een onontkoombare entree heeft (toptroef of bijkleur-Aas).
      const heeftBijkleurAasEntree = kleuren.some((kl) => {
        if (kl === troef) return false;
        const declLen = slagStartDeal[declarer].filter((k) => k.kleur === kl).length;
        const dummyLen = slagStartDeal[partner].filter((k) => k.kleur === kl).length;
        if (Math.min(declLen, dummyLen) === 0) return false;
        return SPELER_VOLGORDE.some(
          (sp) =>
            !isZelfdePartij(sp, declarer) &&
            slagStartDeal[sp].some((k) => k.kleur === kl && k.rang === Rang.Aas)
        );
      });
      const heeftVerdedigingZekereEntree =
        zekereVerdedigingsSlagenOpRest > 0 || heeftBijkleurAasEntree;

      for (const kl of kleuren) {
        if (kl === troef) continue;
        const declLen = slagStartDeal[declarer].filter((k) => k.kleur === kl).length;
        const dummyLen = slagStartDeal[partner].filter((k) => k.kleur === kl).length;
        const minLen = Math.min(declLen, dummyLen);
        if (minLen === 0) continue;

        const alleInKleur = SPELER_VOLGORDE.flatMap((sp) =>
          slagStartDeal[sp]
            .filter((k) => k.kleur === kl)
            .map((k) => ({ sp, w: getRangWaarde(k.rang), rang: k.rang }))
        ).sort((a, b) => b.w - a.w);

        let defTopInKleur = 0;
        for (const item of alleInKleur) {
          if (!isZelfdePartij(item.sp, declarer)) {
            if (item.rang === Rang.Aas || heeftVerdedigingZekereEntree) {
              defTopInKleur += 1;
            } else {
              break;
            }
          } else {
            break;
          }
        }
        zekereVerdedigingsSlagenOpRest += Math.min(minLen, defTopInKleur);
      }
    } else {
      zekereVerdedigingsSlagenOpRest = berekenVerdedigersTopSlagenNT(
        declarer,
        slagStartDeal
      );
    }

    const maxHaalbaarOpRest = Math.max(
      0,
      resterendeSlagen - zekereVerdedigingsSlagenOpRest
    );
    return Math.max(0, Math.min(maxHaalbaarOpRest, verwachtVanuitInitieel));
  }

  const declKaarten = [
    ...slagStartDeal[declarer],
    ...slagStartDeal[partner],
  ];
  const defSpelers = SPELER_VOLGORDE.filter(
    (sp) => !isZelfdePartij(sp, declarer)
  );
  const defKaarten = defSpelers.flatMap((sp) => slagStartDeal[sp]);

  const declHcp = declKaarten.reduce((s, k) => s + getHcpWaarde(k.rang), 0);
  const defHcp = defKaarten.reduce((s, k) => s + getHcpWaarde(k.rang), 0);
  const totHcp = declHcp + defHcp;

  const hcpAandeel = totHcp > 0 ? declHcp / totHcp : 0.5;
  let schatting = hcpAandeel * resterendeSlagen;

  if (troef !== 'sans_atout') {
    const declTroef = declKaarten.filter((k) => k.kleur === troef).length;
    const defTroef = defKaarten.filter((k) => k.kleur === troef).length;
    schatting += (declTroef - defTroef) * 0.25;
  }

  // Tel directe hoogste kaarten in elke kleur als anker
  let topSlagenDecl = 0;
  for (const kl of kleuren) {
    const alleInKleur = SPELER_VOLGORDE.flatMap((sp) =>
      slagStartDeal[sp]
        .filter((k) => k.kleur === kl)
        .map((k) => ({ sp, w: getRangWaarde(k.rang) }))
    ).sort((a, b) => b.w - a.w);

    for (const item of alleInKleur) {
      if (isZelfdePartij(item.sp, declarer)) {
        topSlagenDecl += 1;
      } else {
        break;
      }
    }
  }

  const maxHandLengte = Math.max(
    slagStartDeal[declarer].length,
    slagStartDeal[partner].length,
    resterendeSlagen
  );
  const begrensdeTop = Math.min(topSlagenDecl, maxHandLengte);
  const toekomstigeSlagen = Math.round(schatting * 0.7 + begrensdeTop * 0.3);
  return Math.max(0, Math.min(resterendeSlagen, toekomstigeSlagen));
}

/**
 * Berekent zuiver hoeveel slagen reeds behaald zijn, hoeveel nog te gaan zijn volgens DDS,
 * en hoe dit optelt tot het verwacht totaal tegenover het contractdoel.
 * Invariant: reedsBehaaldLeider + nogTeGaanDds === totaalVerwachtLeider.
 */
export function berekenAnalyseDdsSlagenStatus(
  opties: AnalyseDdsSlagenOpties
): AnalyseDdsSlagenStatus {
  const {
    actieveDeal,
    displayDeal,
    troef,
    declarer,
    contractLevel = null,
    reedsBehaaldLeider,
    reedsBehaaldVerdediging,
    currentTrickCards = [],
    leadKleur = null,
    spelerAanZet,
  } = opties;

  const completedTricks = reedsBehaaldLeider + reedsBehaaldVerdediging;
  const resterendeSlagen = Math.max(0, 13 - completedTricks);
  const contractDoel =
    contractLevel !== null && contractLevel >= 1 && contractLevel <= 7
      ? 6 + contractLevel
      : null;

  let nogTeGaanDds = 0;
  let ddsStatus: CanonicalDdsStatus = 'exact';
  let ddsBron: CanonicalDdsSource | 'heuristic-baseline' = 'heuristic-baseline';

  if (resterendeSlagen === 0) {
    nogTeGaanDds = 0;
    ddsStatus = 'exact';
    ddsBron = getLoadedDdsWasmModuleSync() ? 'wasm-solve-plays' : 'ts-exact-partial';
  } else {
    // Law 44G: Bij een voltooide 4-kaarts slag is altijd de slagwinnaar aan zet voor de volgende slag
    // Law 44A/44C: Op slag 1 is de openingsuitkomer (links van de leider) aan zet
    // Law 44D: Bij 1, 2 of 3 kaarten op tafel is first = actieveSlag[0].speler (de uitkomer van de lopende slag)
    // en is effAanZet (nextToPlay) = (first + actieveSlag.length) % 4.
    const ruweActieveSlag = currentTrickCards.length === 4 ? [] : currentTrickCards;
    let actieveSlag: GespeeldeSlagKaart[] = ruweActieveSlag;

    if (ruweActieveSlag.length > 0) {
      const firstIdx = SPELER_VOLGORDE.indexOf(ruweActieveSlag[0].speler);
      const bySeat = new Map<number, GespeeldeSlagKaart>();
      for (const item of ruweActieveSlag) {
        bySeat.set(SPELER_VOLGORDE.indexOf(item.speler), item);
      }
      const heeftKlokVolgorde = Array.from(
        { length: ruweActieveSlag.length },
        (_, i) => (firstIdx + i) % 4
      ).every((seatIdx) => bySeat.has(seatIdx));
      if (heeftKlokVolgorde) {
        actieveSlag = Array.from(
          { length: ruweActieveSlag.length },
          (_, i) => bySeat.get((firstIdx + i) % 4)!
        );
      }
    }

    const effAanZet: Speler | undefined =
      currentTrickCards.length === 4
        ? bepaalSlagWinnaarVoorDds(currentTrickCards, troef)
        : actieveSlag.length > 0
          ? SPELER_VOLGORDE[
              (SPELER_VOLGORDE.indexOf(actieveSlag[0].speler) + actieveSlag.length) % 4
            ]
          : spelerAanZet ??
            (completedTricks === 0
              ? SPELER_VOLGORDE[(SPELER_VOLGORDE.indexOf(declarer) + 1) % 4]
              : undefined);

    // Zorg dat reeds gespeelde kaarten in actieveSlag (of een net voltooide 4-kaarts slag)
    // altijd uit remainingHands zijn verwijderd voordat de DDS wordt aangeroepen.
    const teVerwijderenSlagKaarten =
      actieveSlag.length > 0
        ? actieveSlag
        : currentTrickCards.length === 4
          ? currentTrickCards
          : [];
    const remainingHands: Deal =
      teVerwijderenSlagKaarten.length > 0
        ? {
            north: displayDeal.north.filter(
              (k) => !teVerwijderenSlagKaarten.some((s) => isZelfdeKaart(s.kaart, k))
            ),
            east: displayDeal.east.filter(
              (k) => !teVerwijderenSlagKaarten.some((s) => isZelfdeKaart(s.kaart, k))
            ),
            south: displayDeal.south.filter(
              (k) => !teVerwijderenSlagKaarten.some((s) => isZelfdeKaart(s.kaart, k))
            ),
            west: displayDeal.west.filter(
              (k) => !teVerwijderenSlagKaarten.some((s) => isZelfdeKaart(s.kaart, k))
            ),
          }
        : displayDeal;

    let canonicalPos: DdsPosition | null = null;
    if (effAanZet !== undefined) {
      try {
        canonicalPos = buildCanonicalDdsPosition({
          deal: remainingHands,
          troef,
          declarer,
          aanZet: effAanZet,
          huidigeSlag: actieveSlag,
        });
      } catch {
        canonicalPos = null;
      }
    }

    let exactGevonden = false;
    const wasmLoaded = getLoadedDdsWasmModuleSync() !== null;
    if (canonicalPos !== null && (wasmLoaded || canonicalPos.resterendeSlagen <= 10)) {
      const exactMaxNodes =
        canonicalPos.resterendeSlagen <= 8
          ? 350_000
          : canonicalPos.resterendeSlagen === 9
            ? 500_000
            : 600_000;
      const solveRes = solveCanonicalPosition(canonicalPos, {
        preferWasm: true,
        allowTsFallback: canonicalPos.resterendeSlagen <= 10,
        maxNodes: exactMaxNodes,
      });
      if (solveRes.status === 'exact' && solveRes.declarerTricks !== null) {
        nogTeGaanDds = solveRes.declarerTricks;
        ddsStatus = 'exact';
        ddsBron = solveRes.source;
        exactGevonden = true;
      }
    }

    if (!exactGevonden) {
      ddsStatus = 'incomplete';
      ddsBron = 'heuristic-baseline';
      // 1. Bepaal de baseline aan het begin van de huidige slag (0 gespeelde kaarten in de slag)
      const slagStartDeal = herstelSlagStartDeal(remainingHands, actieveSlag);
      const slagStartBaseline = berekenSlagStartDdsBaseline(
        actieveDeal,
        slagStartDeal,
        troef,
        declarer,
        completedTricks,
        resterendeSlagen,
        reedsBehaaldLeider
      );

      // 2. Corrigeer de slagstart-baseline uitsluitend voor eventuele fouten (impact < 0)
      // die tijdens de reeds gespeelde kaarten van de lopende slag zijn gemaakt.
      let leiderSlagDelta = 0;
      if (currentTrickCards.length > 0 && currentTrickCards.length < 4) {
        const lopendeDeal: Deal = {
          north: [...slagStartDeal.north],
          east: [...slagStartDeal.east],
          south: [...slagStartDeal.south],
          west: [...slagStartDeal.west],
        };
        const effLeadKleur = leadKleur ?? currentTrickCards[0].kaart.kleur;

        for (let i = 0; i < currentTrickCards.length; i++) {
          const stap = currentTrickCards[i];
          const slagTotNu = currentTrickCards.slice(0, i);
          const stapLead = i === 0 ? null : effLeadKleur;
          const handVoorStap = lopendeDeal[stap.speler] ?? [];

          const heeftStapLead =
            stapLead !== null && handVoorStap.some((k) => k.kleur === stapLead);
          const legaleVoorStap = handVoorStap.filter((k) =>
            heeftStapLead && stapLead !== null ? k.kleur === stapLead : true
          );

          if (legaleVoorStap.length > 0) {
            const rawImpacts = legaleVoorStap.map((k) =>
              berekenKaartSlagImpact(
                k,
                stap.speler,
                handVoorStap,
                troef,
                slagTotNu,
                stapLead,
                lopendeDeal
              )
            );
            const maxRaw = Math.max(...rawImpacts);
            const gekozenRaw = berekenKaartSlagImpact(
              stap.kaart,
              stap.speler,
              handVoorStap,
              troef,
              slagTotNu,
              stapLead,
              lopendeDeal
            );
            const genormaliseerdeImpact = gekozenRaw - maxRaw; // <= 0
            if (genormaliseerdeImpact < 0) {
              if (isZelfdePartij(stap.speler, declarer)) {
                leiderSlagDelta += genormaliseerdeImpact;
              } else {
                leiderSlagDelta -= genormaliseerdeImpact;
              }
            }
          }

          // Verwijder gespeelde kaart voor de volgende stap in de lopende slag
          lopendeDeal[stap.speler] = handVoorStap.filter(
            (k) => !(k.kleur === stap.kaart.kleur && k.rang === stap.kaart.rang)
          );
        }
      }

      nogTeGaanDds = Math.max(
        0,
        Math.min(resterendeSlagen, slagStartBaseline + leiderSlagDelta)
      );
    }
  }

  const totaalVerwachtLeider = berekenTotaalSlagenVoorLeider(
    { reedsBehaaldLeider, resterendeSlagen },
    nogTeGaanDds
  );
  const contractVerschil =
    contractDoel !== null ? totaalVerwachtLeider - contractDoel : null;
  const contractResultaatLabel =
    contractVerschil !== null ? formateerContractVerschil(contractVerschil) : null;

  return {
    reedsBehaaldLeider,
    reedsBehaaldVerdediging,
    resterendeSlagen,
    nogTeGaanDds,
    totaalVerwachtLeider,
    contractDoel,
    contractVerschil,
    contractResultaatLabel,
    ddsStatus,
    ddsBron,
  };
}

/**
 * Berekent de relatieve impact op het aantal te behalen slagen wanneer een specifieke
 * kaart wordt uitgespeeld.
 */
function berekenKaartSlagImpact(
  kaart: Kaart,
  speler: Speler,
  hand: Kaart[],
  troef: Denominatie,
  huidigeSlag: GespeeldeSlagKaart[],
  leadKleur: Kleur | null,
  deal?: Deal
): number {
  const partner = PARTNER_MAP[speler];

  // Situatie 1: Meespelen in een geopende slag (2e, 3e of 4e hand)
  if (huidigeSlag.length > 0 && leadKleur) {
    // Bepaal de huidige winnaar van de slag
    let huidigeWinnendeKaart = huidigeSlag[0].kaart;
    let huidigeWinnaar = huidigeSlag[0].speler;

    for (let i = 1; i < huidigeSlag.length; i++) {
      if (isKaartHoger(huidigeSlag[i].kaart, huidigeWinnendeKaart, leadKleur, troef)) {
        huidigeWinnendeKaart = huidigeSlag[i].kaart;
        huidigeWinnaar = huidigeSlag[i].speler;
      }
    }

    const heeftLeadKleur = hand.some((k) => k.kleur === leadKleur);
    const legaleHand = heeftLeadKleur
      ? hand.filter((k) => k.kleur === leadKleur)
      : hand;

    // Specifiek voor 3e hand (huidigeSlag.length === 2): controleer wat 4e hand kan doen
    if (huidigeSlag.length === 2 && deal) {
      const vierdeSpeler =
        SPELER_VOLGORDE[(SPELER_VOLGORDE.indexOf(speler) + 1) % 4];
      const vierdeHand = deal[vierdeSpeler] ?? [];
      if (vierdeHand.length > 0) {
        const vierdeVolgt = vierdeHand.some((k) => k.kleur === leadKleur);
        const vierdeLegaal = vierdeVolgt
          ? vierdeHand.filter((k) => k.kleur === leadKleur)
          : vierdeHand;

        const evalueerDerdeHandOptie = (k: Kaart) => {
          const teKloppen = isKaartHoger(k, huidigeWinnendeKaart, leadKleur, troef)
            ? k
            : huidigeWinnendeKaart;
          const voorlopigeWinnaar = isKaartHoger(
            k,
            huidigeWinnendeKaart,
            leadKleur,
            troef
          )
            ? speler
            : huidigeWinnaar;
          const eigenPartijLigtVoor = isZelfdePartij(voorlopigeWinnaar, speler);

          if (!eigenPartijLigtVoor) {
            return { wintSlag: false, dwangWaardeVierde: 0 };
          }

          const vierdeWinners = vierdeLegaal.filter((vk) =>
            isKaartHoger(vk, teKloppen, leadKleur, troef)
          );
          if (vierdeWinners.length === 0) {
            return { wintSlag: true, dwangWaardeVierde: 99 };
          }
          const goedkoopsteVierdeWinnaar = Math.min(
            ...vierdeWinners.map((vk) =>
               (troef !== 'sans_atout' && vk.kleur === troef ? 20 : 0) +
              getRangWaarde(vk.rang)
            )
          );
          return { wintSlag: false, dwangWaardeVierde: goedkoopsteVierdeWinnaar };
        };

        const alleOpties = legaleHand.map((lk) => ({
          kaart: lk,
          res: evalueerDerdeHandOptie(lk),
        }));
        const kanSlagWinnenInDerdeHand = alleOpties.some((o) => o.res.wintSlag);
        const maxDwangWaarde = Math.max(
          ...alleOpties.map((o) => o.res.dwangWaardeVierde)
        );
        const dezeOptie = evalueerDerdeHandOptie(kaart);

        if (kanSlagWinnenInDerdeHand) {
          if (!dezeOptie.wintSlag) {
            return -1; // Verliest een winbare slag aan 2e of 4e hand
          }
          // Als meerdere kaarten de slag al winnen, verspil geen onnodig hoge honneur boven een reeds winnende partnerkaart
          const vierdeKanPartnerKloppen = vierdeLegaal.some((vk) =>
            isKaartHoger(vk, huidigeWinnendeKaart, leadKleur, troef)
          );
          if (
            huidigeWinnaar === partner &&
            !vierdeKanPartnerKloppen &&
            getRangWaarde(kaart.rang) >= 12 &&
            kaart.kleur === leadKleur
          ) {
            const lagereBeschikbaar = legaleHand.some(
              (lk) =>
                lk.kleur === leadKleur &&
                getRangWaarde(lk.rang) < getRangWaarde(kaart.rang)
            );
            if (lagereBeschikbaar) {
              return -1;
            }
          }
          return 0;
        }

        // Als 4e hand altijd de slag kan winnen, maar 3e hand een hoge honneur van 4e hand kan dwingen (3rd hand high)
        if (dezeOptie.dwangWaardeVierde < maxDwangWaarde) {
          return -1; // Duiken in 3e hand laat 4e hand goedkoop de slag maken
        }
        return 0;
      }
    }

    const partnerWintMomenteel = huidigeWinnaar === partner;
    const kaartWintSlag = isKaartHoger(kaart, huidigeWinnendeKaart, leadKleur, troef);

    if (partnerWintMomenteel) {
      // Partner wint al:
      // Het spelen van een onnodig hoge kaart of het overtroeven van de partner kost een slag.
      const isTroef = troef !== 'sans_atout' && kaart.kleur === troef;
      const partnerHeeftTroef = troef !== 'sans_atout' && huidigeWinnendeKaart.kleur === troef;

      if (kaartWintSlag && isTroef && partnerHeeftTroef) {
        return -1; // Overtroeven van partner verspilt een troef
      }
      if (getRangWaarde(kaart.rang) >= 12 && kaart.kleur === leadKleur) {
        // Hoge honneur weggooien op reeds winnende slag van partner
        const lagereBeschikbaar = hand.some(
          (k) =>
            k.kleur === leadKleur &&
            getRangWaarde(k.rang) < getRangWaarde(kaart.rang)
        );
        if (lagereBeschikbaar) {
          return -1;
        }
      }
      return 0; // Normale lage bijleg (vuiltje wegduwen) is optimaal
    } else {
      // Tegenstander wint momenteel:
      if (kaartWintSlag) {
        return 0; // Slag overnemen is optimaal
      } else {
        // In 4e hand (laatste speler in de slag): als we een legale kaart hebben die de slag
        // wél wint, kost niet-overnemen direct deze slag.
        if (huidigeSlag.length === 3) {
          const handKanSlagWinnen = legaleHand.some((lk) =>
            isKaartHoger(lk, huidigeWinnendeKaart, leadKleur, troef)
          );
          if (handKanSlagWinnen) {
            return -1;
          }
        }
        // Kaart kan de slag niet winnen:
        // Als een speler een hoge honneur (A, K, V) bijlegt onder een nog hogere kaart
        // van de tegenstander terwijl hij een kleinere kaart heeft, is dat uitschot.
        const lagereInKleur = hand.filter(
          (k) =>
            k.kleur === kaart.kleur &&
            getRangWaarde(k.rang) < getRangWaarde(kaart.rang)
        );
        if (getRangWaarde(kaart.rang) >= 11 && lagereInKleur.length > 0) {
          return -1; // Honneur verspild onder tegenstanders slag
        }
        return 0; // Laagste kaart bijleggen / vuiltje wegduwen
      }
    }
  }

  // Situatie 2: Voorspelen / Opening lead (1e hand in slag)
  const kaartenInKleur = hand.filter((k) => k.kleur === kaart.kleur);
  const heeftAas = kaartenInKleur.some((k) => k.rang === Rang.Aas);
  const heeftHeer = kaartenInKleur.some((k) => k.rang === Rang.Heer);

  // Onder het Aas vandaan spelen in een troefcontract tegen de tegenstander kost vaak een slag
  if (troef !== 'sans_atout' && heeftAas && !heeftHeer && kaart.rang !== Rang.Aas) {
    if (kaartenInKleur.length >= 2 && getRangWaarde(kaart.rang) <= 9) {
      return -1; // Underlead van Aas in troef
    }
  }

  return 0;
}

/**
 * Evalueert alle speelbare kaarten in de hand van de speler aan zet via DDS.
 *
 * Retourneert per kaart de legale status (Law 44), min-max slagenverwachting,
 * contractresultaat ('=', '+1', '-1') indien een contract bekend is,
 * en markeert of een kaart optimaal is of uitschot betreft.
 */
export function evalueerSpeelbareKaartenMetDds(
  opties: DdsKaartEvaluatieOpties
): HandDdsEvaluatie {
  const {
    deal,
    troef,
    spelerAanZet,
    leadKleur = null,
    huidigeSlag = [],
    contractDoelSlagen,
    reedsBehaaldLeider = 0,
    declarer,
    nogTeGaanBaseline,
    exactDdsToestaan = true,
  } = opties;

  const hand = deal[spelerAanZet] ?? [];
  const spelerWindrichting = SPELER_TO_NL[spelerAanZet];
  const effectieveDeclarer = declarer ?? spelerAanZet;
  const isSpelerOpLeiderPartij = isZelfdePartij(spelerAanZet, effectieveDeclarer);

  let canonicalPos: DdsPosition | null = null;
  try {
    canonicalPos = buildCanonicalDdsPosition({
      deal,
      troef,
      declarer: effectieveDeclarer,
      aanZet: spelerAanZet,
      huidigeSlag,
    });
  } catch {
    canonicalPos = null;
  }

  const wasmLoaded = getLoadedDdsWasmModuleSync() !== null;

  // Primaire route: Canonieke solver-pipeline (Bo Haglund WASM SolveBoard op R = 1..13,
  // of begrensde TS Alpha-Beta fallback op R <= 9).
  if (
    exactDdsToestaan &&
    canonicalPos !== null &&
    canonicalPos.resterendeSlagen >= 1 &&
    (wasmLoaded || canonicalPos.resterendeSlagen <= 9)
  ) {
    const canonicalEvals = evaluateCanonicalPlayableCards(canonicalPos, {
      preferWasm: true,
      allowTsFallback: canonicalPos.resterendeSlagen <= 9,
      maxNodes: canonicalPos.resterendeSlagen <= 8 ? 350_000 : 1_200_000,
    });
    if (canonicalEvals.status === 'exact' && canonicalEvals.cards.length > 0) {
      const legaalLeiderSlagen = canonicalEvals.cards
        .filter((e) => e.isLegal && e.declarerTricks !== null)
        .map((e) => e.declarerTricks as number);

      if (legaalLeiderSlagen.length > 0) {
        const optLeiderSlagen = isSpelerOpLeiderPartij
          ? Math.max(...legaalLeiderSlagen)
          : Math.min(...legaalLeiderSlagen);

        if (
          nogTeGaanBaseline === undefined ||
          optLeiderSlagen === nogTeGaanBaseline
        ) {
          const legaleKaarten = canonicalEvals.cards
            .filter((e) => e.isLegal)
            .map((e) => e.kaart);

          const afgewerkteEvaluaties: DdsKaartEvaluatie[] = canonicalEvals.cards.map((e) => {
            if (!e.isLegal || e.declarerTricks === null) {
              return {
                kaart: e.kaart,
                isLegaal: false,
                minSlagen: 0,
                maxSlagen: optLeiderSlagen,
                slagen: 0,
                isOptimaal: false,
                slagenVerschil: -optLeiderSlagen,
                isUitschot: false,
                slagenverwachting: 'Niet speelbaar (kleur bekennen verplicht)',
                badgeTekst: '—',
                tooltip:
                  'Niet speelbaar conform WBF Law 44 (kleur bekennen verplicht)',
                totaalSlagenLeider: reedsBehaaldLeider + optLeiderSlagen,
                contractVerschil: null,
              };
            }

            const leiderSlagen = e.declarerTricks;
            const impact = isSpelerOpLeiderPartij
              ? leiderSlagen - optLeiderSlagen
              : optLeiderSlagen - leiderSlagen;
            const slagen = Math.max(0, Math.min(13, optLeiderSlagen + impact));
            const isOptimaal = impact === 0;
            const isUitschot = impact < 0;
            const totaalSlagenLeider = reedsBehaaldLeider + leiderSlagen;

            if (contractDoelSlagen !== undefined) {
              const contractVerschil = totaalSlagenLeider - contractDoelSlagen;
              const badgeTekst = formateerContractVerschil(contractVerschil);
              const slagenverwachting = `${totaalSlagenLeider} slagen totaal (${badgeTekst})`;
              const statusSuffix = isOptimaal ? 'optimaal' : 'slagverlies';
              const tooltip = `${totaalSlagenLeider} slagen totaal (${badgeTekst}, ${statusSuffix})`;

              return {
                kaart: e.kaart,
                isLegaal: true,
                minSlagen: slagen,
                maxSlagen: optLeiderSlagen,
                slagen,
                isOptimaal,
                slagenVerschil: impact,
                isUitschot,
                slagenverwachting,
                badgeTekst,
                tooltip,
                totaalSlagenLeider,
                contractVerschil,
              };
            }

            const slagenverwachting = `${slagen} slagen`;
            const badgeTekst = isOptimaal ? `=${slagen}` : `${impact}`;
            const verliesTekst =
              Math.abs(impact) === 1
                ? '1 slag'
                : `${Math.abs(impact)} slagen`;
            const tooltip = isOptimaal
              ? `${slagenverwachting} (optimaal)`
              : `${slagenverwachting} (slagverlies, kost ${verliesTekst})`;

            return {
              kaart: e.kaart,
              isLegaal: true,
              minSlagen: slagen,
              maxSlagen: optLeiderSlagen,
              slagen,
              isOptimaal,
              slagenVerschil: impact,
              isUitschot,
              slagenverwachting,
              badgeTekst,
              tooltip,
              totaalSlagenLeider,
              contractVerschil: null,
            };
          });

          return {
            speler: spelerAanZet,
            spelerWindrichting,
            troef,
            basisSlagen: optLeiderSlagen,
            optimaleSlagen: optLeiderSlagen,
            legaleKaarten,
            evaluaties: afgewerkteEvaluaties,
            ddsStatus: 'exact',
            ddsBron: canonicalEvals.source,
          };
        }
      }
    }
  }

  // Bepaal de baseline slagen vanuit de DDS matrix of aangeleverde resterende DDS.
  // Indien nogTeGaanBaseline ontbreekt tijdens een lopende slag, herstel eerst de 4 handen tot gelijke lengte.
  const slagStartDealVoorDds =
    nogTeGaanBaseline === undefined && huidigeSlag.length > 0
      ? herstelSlagStartDeal(deal, huidigeSlag)
      : deal;
  const kanVolledigeDdsDraaien =
    nogTeGaanBaseline === undefined &&
    SPELER_VOLGORDE.every((sp) => (slagStartDealVoorDds[sp]?.length ?? 0) === 13);
  const dds = kanVolledigeDdsDraaien
    ? berekenDDSSync(slagStartDealVoorDds, troef)
    : null;
  const isNoordZuid = spelerAanZet === 'north' || spelerAanZet === 'south';
  const fallbackBaseline =
    nogTeGaanBaseline === undefined && !dds
      ? berekenSlagStartDdsBaseline(
          slagStartDealVoorDds,
          slagStartDealVoorDds,
          troef,
          effectieveDeclarer,
          Math.max(0, 13 - (slagStartDealVoorDds[spelerAanZet]?.length ?? 0)),
          slagStartDealVoorDds[spelerAanZet]?.length ?? 0
        )
      : 0;
  const basisSlagen =
    nogTeGaanBaseline !== undefined
      ? nogTeGaanBaseline
      : dds
      ? declarer !== undefined
        ? dds.volledigeMatrix.slagen[effectieveDeclarer][troef]
        : isNoordZuid
        ? dds.maxSlagenPartij.ns
        : dds.maxSlagenPartij.ew
      : fallbackBaseline;

  const leiderBasisTotaal =
    nogTeGaanBaseline !== undefined
      ? reedsBehaaldLeider + nogTeGaanBaseline
      : dds
      ? reedsBehaaldLeider + dds.volledigeMatrix.slagen[effectieveDeclarer][troef]
      : reedsBehaaldLeider + fallbackBaseline;

  // Kleur bekennen conform WBF Law 44C/44D
  const heeftLeadKleur =
    leadKleur !== null && hand.some((k) => k.kleur === leadKleur);

  const legaleKaarten = hand.filter((k) => {
    if (heeftLeadKleur && leadKleur !== null) {
      return k.kleur === leadKleur;
    }
    return true;
  });

  // Bereken eerst de ruwe relatieve impact per kaart en normaliseer t.o.v. de beste legale kaart
  // zodat de beste legale optie altijd exact de DDS-baseline (impact = 0) behoudt.
  const ruweImpacts = hand.map((kaart) => {
    const isLegaal = legaleKaarten.some(
      (lk) => lk.kleur === kaart.kleur && lk.rang === kaart.rang
    );
    if (!isLegaal) {
      return { kaart, isLegaal: false as const, rawImpact: -99 };
    }
    return {
      kaart,
      isLegaal: true as const,
      rawImpact: berekenKaartSlagImpact(
        kaart,
        spelerAanZet,
        hand,
        troef,
        huidigeSlag,
        leadKleur,
        deal
      ),
    };
  });

  const legaleRawImpacts = ruweImpacts
    .filter((r) => r.isLegaal)
    .map((r) => r.rawImpact);
  const maxLegalRawImpact =
    legaleRawImpacts.length > 0 ? Math.max(...legaleRawImpacts) : 0;

  // Bereken de initiële evaluatie per kaart
  const ruweEvaluaties = ruweImpacts.map((entry) => {
    if (!entry.isLegaal) {
      return {
        kaart: entry.kaart,
        isLegaal: false,
        minSlagen: 0,
        maxSlagen: basisSlagen,
        slagen: 0,
        impact: -99,
        totaalSlagenLeider: leiderBasisTotaal,
      };
    }

    const impact = entry.rawImpact - maxLegalRawImpact;
    const slagen = Math.max(0, Math.min(13, basisSlagen + impact));
    const minSlagen = slagen;
    const maxSlagen = basisSlagen;

    // Voor leider/dummy verlaagt een eigen fout (impact < 0) het leider-totaal;
    // voor tegenspelers verhoogt een fout (impact < 0) het aantal slagen van de leider.
    const leiderDelta = isSpelerOpLeiderPartij ? impact : -impact;
    const totaalSlagenLeider = Math.max(
      reedsBehaaldLeider,
      Math.min(13, leiderBasisTotaal + leiderDelta)
    );

    return {
      kaart: entry.kaart,
      isLegaal: true,
      minSlagen,
      maxSlagen,
      slagen,
      impact,
      totaalSlagenLeider,
    };
  });

  // Bepaal het hoogste aantal slagen dat onder de legale opties bereikt kan worden
  const legaleEvaluaties = ruweEvaluaties.filter((e) => e.isLegaal);
  const optimaleSlagen =
    legaleEvaluaties.length > 0
      ? Math.max(...legaleEvaluaties.map((e) => e.slagen))
      : basisSlagen;

  // Werk de evaluaties af met bridge-jargon, badges en tooltips
  const afgewerkteEvaluaties: DdsKaartEvaluatie[] = ruweEvaluaties.map((e) => {
    if (!e.isLegaal) {
      return {
        kaart: e.kaart,
        isLegaal: false,
        minSlagen: e.minSlagen,
        maxSlagen: e.maxSlagen,
        slagen: e.slagen,
        isOptimaal: false,
        slagenVerschil: -optimaleSlagen,
        isUitschot: false,
        slagenverwachting: 'Niet speelbaar (kleur bekennen verplicht)',
        badgeTekst: '—',
        tooltip: 'Niet speelbaar conform WBF Law 44 (kleur bekennen verplicht)',
        totaalSlagenLeider: e.totaalSlagenLeider,
        contractVerschil: null,
      };
    }

    const slagenVerschil = e.slagen - optimaleSlagen;
    const isOptimaal = slagenVerschil === 0;
    const isUitschot = slagenVerschil < 0;

    if (contractDoelSlagen !== undefined) {
      const contractVerschil = e.totaalSlagenLeider - contractDoelSlagen;
      const badgeTekst = formateerContractVerschil(contractVerschil);
      const slagenverwachting = `${e.totaalSlagenLeider} slagen totaal (${badgeTekst})`;
      const statusSuffix = isOptimaal ? 'optimaal' : 'slagverlies';
      const tooltip = `${e.totaalSlagenLeider} slagen totaal (${badgeTekst}, ${statusSuffix})`;

      return {
        kaart: e.kaart,
        isLegaal: true,
        minSlagen: e.minSlagen,
        maxSlagen: e.maxSlagen,
        slagen: e.slagen,
        isOptimaal,
        slagenVerschil,
        isUitschot,
        slagenverwachting,
        badgeTekst,
        tooltip,
        totaalSlagenLeider: e.totaalSlagenLeider,
        contractVerschil,
      };
    }

    const slagenverwachting =
      e.minSlagen === e.maxSlagen
        ? `${e.slagen} slagen`
        : `Min-Max: ${e.minSlagen}-${e.maxSlagen} slagen`;

    const badgeTekst = isOptimaal ? `=${e.slagen}` : `${slagenVerschil}`;

    let tooltip = '';
    if (isOptimaal) {
      tooltip = `${slagenverwachting} (optimaal)`;
    } else {
      const verliesTekst =
        Math.abs(slagenVerschil) === 1
          ? '1 slag'
          : `${Math.abs(slagenVerschil)} slagen`;
      tooltip = `${slagenverwachting} (slagverlies, kost ${verliesTekst})`;
    }

    return {
      kaart: e.kaart,
      isLegaal: true,
      minSlagen: e.minSlagen,
      maxSlagen: e.maxSlagen,
      slagen: e.slagen,
      isOptimaal,
      slagenVerschil,
      isUitschot,
      slagenverwachting,
      badgeTekst,
      tooltip,
      totaalSlagenLeider: e.totaalSlagenLeider,
      contractVerschil: null,
    };
  });

  return {
    speler: spelerAanZet,
    spelerWindrichting,
    troef,
    basisSlagen,
    optimaleSlagen,
    legaleKaarten,
    evaluaties: afgewerkteEvaluaties,
    ddsStatus: 'incomplete',
    ddsBron: 'heuristic-baseline',
  };
}
