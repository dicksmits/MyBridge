/**
 * Double Dummy Solver (DDS) & Perfect Information Monte Carlo (PIMC) analytische strategie
 * voor Laag 3 van de AI-pipeline (Sessie 229).
 *
 * Combineert:
 * 1. Eerlijke informatie-afbakening (geen "gluren" in de verborgen handen van context.deal).
 * 2. Consistente Monte Carlo handgenerator (genereerConsistenteWerelden) met harde renonce-
 *    en biedconstraints + Vacant Places (Lege Plekken).
 * 3. Kansrekening & Restricted Choice / Monty Hall (berekenWereldGewicht).
 * 4. Groepering van equivalente kaarten (groepeerEquivalenteKaarten) en evaluatie voor
 *    Viertallen/IMP (contractkans) vs. Paren/MP (verwachte slagen) met meertalige uitleg (NL/EN/FR).
 */

import { berekenDDS } from '../double-dummy';
import { evalueerSpeelbareKaartenMetDds, type GespeeldeSlagKaart } from '../ddsCardEvaluation';
import { buildCanonicalDdsPosition, type DdsPosition } from '../dds/canonicalDdsPosition';
import {
  evaluateCanonicalPlayableCards,
  type CanonicalDdsSource,
  type CanonicalDdsStatus,
} from '../dds/canonicalDdsSolver';
import { getLoadedDdsWasmModuleSync } from '../wasm/ddsLoader';
import {
  formatCardToTraceString,
  getPartnerSeat,
  inferPlayRole,
} from '../bridge/playTracing';
import { leidProfielenAfUitBiedverloop } from './handCounting';
import { berekenUitgeteldeVerdeling } from './tactischeVerdeling';
import {
  kiesTactischeTieBreakerVoorPimc,
  STANDAARD_TACTISCHE_OPTIES,
  type TactischeHeuristiekOpties,
  type TactischeRegelId,
} from './tactischeTieBreaker';
import { isRood0910HeuristiekenActief } from './rood0910Heuristieken';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';
import type { OndersteundeTaal } from '../../i18n';
import type { MeertaligeBiedTekst } from '../biddingSchema';
import type { SpeelContext } from './playPipeline';
import {
  losEffectiefPimcBudgetOp,
  type RobotRekenBudgetProfiel,
} from './robotRekenBudget';

export interface DdsStrategieOpties {
  /**
   * Optionele deal-mapper die voor een specifieke zet de resulterende deal retourneert.
   */
  kandidaatDealMapper?: (
    kandidaat: Kaart,
    context: SpeelContext
  ) => Deal | Promise<Deal>;

  /**
   * Optionele directe evaluator voor testdoeleinden of gesimuleerde evaluaties.
   */
  kandidaatEvaluator?: (
    kandidaat: Kaart,
    context: SpeelContext
  ) => number | Promise<number>;

  /**
   * Drempel: roep DDS alleen aan als er minimaal dit aantal legale kaarten is (standaard: 2).
   */
  minimaleOpties?: number;

  /**
   * Scoretactiek voor PIMC: 'imp' (maximaliseer contractkans) of 'mp' (maximaliseer gemiddeld aantal slagen).
   */
  scoreVorm?: 'imp' | 'mp';

  /**
   * Aantal te simuleren Monte Carlo werelden (standaard: 24).
   */
  aantalWerelden?: number;

  /**
   * Maximaal tijdsbudget in milliseconden voor PIMC-simulatie (standaard: via actief robot-rekenbudget).
   */
  maxTijdMs?: number;

  /**
   * Optioneel expliciet rekenbudgetprofiel ('vlot' | 'wedstrijd' | 'doordacht').
   */
  rekenBudgetProfiel?: RobotRekenBudgetProfiel;

  /**
   * Optionele tactische tie-breaker- en Rood 09/10-opties voor PIMC-evaluatie.
   */
  tactischeOpties?: TactischeHeuristiekOpties;
}

export interface DdsKandidaatEvaluatie {
  kaart: Kaart;
  cardString: string;
  expectedTricks: number;
  isOptimal: boolean;
}

export interface DdsKandidatenEvaluatieResultaat {
  optimaleKaarten: Kaart[];
  optimaleCardStrings: string[];
  maxSlagen: number;
  evaluaties: DdsKandidaatEvaluatie[];
}

export interface EquivalenteKaartGroep {
  representant: Kaart;
  groep: Kaart[];
}

export interface PimcOpties {
  aantalWerelden?: number;
  maxTijdMs?: number;
  scoreVorm?: 'imp' | 'mp';
  taal?: OndersteundeTaal;
  seed?: number;
  tactischeOpties?: TactischeHeuristiekOpties;
  rekenBudgetProfiel?: RobotRekenBudgetProfiel;
}

export interface PimcKandidaatScore {
  kaart: Kaart;
  cardString: string;
  verwachteSlagen: number;
  kansContract: number;
  equivalenteKaarten: Kaart[];
  evaluatieStatus?: CanonicalDdsStatus;
}

export interface PimcEvaluatieResultaat {
  aanbevolenKaart: Kaart;
  kandidaten: PimcKandidaatScore[];
  aantalWerelden: number;
  duurMs: number;
  scoreVorm: 'imp' | 'mp';
  uitleg: Required<MeertaligeBiedTekst>;
  uitlegTekst: string;
  status?: CanonicalDdsStatus;
  ddsBron?: CanonicalDdsSource;
  tactischeRegelId?: TactischeRegelId;
  tactischeReden?: Required<MeertaligeBiedTekst>;
}

const ALLE_SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];
const ALLE_RANGEN: readonly Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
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

const VOLGENDE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const VORIGE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'west',
  east: 'north',
  south: 'east',
  west: 'south',
};

function normaliseerRang(rang: Rang | string): Rang {
  return (rang as string) === 'T' ? Rang.Tien : (rang as Rang);
}

function rangWaarde(rang: Rang | string): number {
  return RANG_WAARDEN[normaliseerRang(rang)] ?? 0;
}

function kaartHcp(rang: Rang | string): number {
  switch (normaliseerRang(rang)) {
    case Rang.Aas:
      return 4;
    case Rang.Heer:
      return 3;
    case Rang.Vrouw:
      return 2;
    case Rang.Boer:
      return 1;
    default:
      return 0;
  }
}

function kaartSleutel(kaart: Kaart): string {
  return `${kaart.kleur}:${rangWaarde(kaart.rang)}`;
}

function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && rangWaarde(a.rang) === rangWaarde(b.rang);
}

function isVolledige52KaartDeal(deal?: Deal): deal is Deal {
  if (!deal) return false;
  return (
    deal.north.length === 13 &&
    deal.east.length === 13 &&
    deal.south.length === 13 &&
    deal.west.length === 13
  );
}

export function bouwHuidigeSlagVoorDds(context: SpeelContext): GespeeldeSlagKaart[] {
  if (
    context.huidigeSlagSpelers &&
    context.huidigeSlagSpelers.length === context.huidigeSlag.length
  ) {
    return [...context.huidigeSlagSpelers];
  }
  if (!context.positie || context.huidigeSlag.length === 0) {
    return [];
  }
  const spelers: Speler[] = [];
  let cursor = context.positie;
  for (let i = 0; i < context.huidigeSlag.length; i++) {
    cursor = VORIGE_SPELER_MAP[cursor];
    spelers.unshift(cursor);
  }
  return context.huidigeSlag.map((kaart, idx) => ({
    speler: spelers[idx] ?? VOLGENDE_SPELER_MAP[context.positie!],
    kaart,
  }));
}

/**
 * Deterministische 32-bit PRNG (Mulberry32) gevoed vanuit de publieke spelstaat
 * conform Grondregel B10 (geen impliciete Math.random(), 100% reproduceerbaar).
 */
function maakDeterministischeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Low-discrepancy Halton-reeks voor gestratificeerde Vacant Places plaatsing
 * van de belangrijkste ontbrekende honneurs (elimineert Monte Carlo steekproefruis).
 */
function haltonWaarde(index: number, base: number): number {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

function berekenPubliekeSeed(
  aanZet: Speler,
  bekendeHanden: Partial<Record<Speler, readonly Kaart[]>>,
  huidigeSlag: readonly GespeeldeSlagKaart[],
  gespeeldeSlagenAantal: number
): number {
  let hash = 2166136261 ^ gespeeldeSlagenAantal;
  const mix = (str: string) => {
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
  };
  mix(aanZet);
  for (const sp of ALLE_SPELERS) {
    const hand = bekendeHanden[sp];
    if (hand) {
      mix(sp);
      for (const k of hand) {
        mix(kaartSleutel(k));
      }
    }
  }
  for (const item of huidigeSlag) {
    mix(`${item.speler}:${kaartSleutel(item.kaart)}`);
  }
  return hash >>> 0;
}

/**
 * Groepeert strategisch equivalente kaarten in dezelfde kleur (bijv. H en V uit HV83,
 * of kaarten waarvan alle tussenliggende rangen reeds gespeeld zijn) zodat PIMC
 * geen dubbele DDS-evaluaties uitvoert.
 */
export function groepeerEquivalenteKaarten(
  legaleKaarten: readonly Kaart[],
  context?: SpeelContext
): EquivalenteKaartGroep[] {
  if (!legaleKaarten || legaleKaarten.length === 0) {
    return [];
  }

  const gespeeldeSleutels = new Set<string>();
  if (context) {
    for (const slag of context.gespeeldeSlagen ?? []) {
      for (const item of slag.kaarten ?? []) {
        gespeeldeSleutels.add(kaartSleutel(item.kaart));
      }
      if (slag.winnendeKaart) {
        gespeeldeSleutels.add(kaartSleutel(slag.winnendeKaart));
      }
    }
    // Sessie 388: Kaarten in de huidige (lopende) slag zijn nog actief in het spel en
    // splitsen rank-equivalentie (bijv. ♥B neemt partners ♥10 over terwijl ♥7 duikt).
  }

  const groepen: EquivalenteKaartGroep[] = [];

  for (const kleur of ALLE_KLEUREN) {
    const inKleur = legaleKaarten
      .filter((k) => k.kleur === kleur)
      .sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));

    if (inKleur.length === 0) continue;

    let huidigeGroep: Kaart[] = [inKleur[0]];

    for (let i = 1; i < inKleur.length; i++) {
      const vorige = inKleur[i - 1];
      const huidige = inKleur[i];
      const rVorige = rangWaarde(vorige.rang);
      const rHuidige = rangWaarde(huidige.rang);

      let alleTussenliggendeGespeeld = true;
      for (let r = rHuidige + 1; r < rVorige; r++) {
        if (!gespeeldeSleutels.has(`${kleur}:${r}`)) {
          alleTussenliggendeGespeeld = false;
          break;
        }
      }

      if (alleTussenliggendeGespeeld) {
        huidigeGroep.push(huidige);
      } else {
        groepen.push({
          representant: huidigeGroep[0],
          groep: huidigeGroep,
        });
        huidigeGroep = [huidige];
      }
    }

    groepen.push({
      representant: huidigeGroep[0],
      groep: huidigeGroep,
    });
  }

  return groepen;
}

interface PubliekeSpeelInformatie {
  aanZet: Speler;
  leiderSeat: Speler;
  dummySeat: Speler;
  isOpeningLead: boolean;
  remTricks: number;
  huidigeSlag: GespeeldeSlagKaart[];
  bekendeHanden: Partial<Record<Speler, Kaart[]>>;
  bekendeSpelers: Speler[];
  onbekendeSpelers: Speler[];
  doelHandGrootte: Record<Speler, number>;
  gespeeldeSleutels: Set<string>;
  bekendeSleutels: Set<string>;
  renonces: Record<Speler, Record<Kleur, boolean>>;
  gespeeldPerSpelerKleur: Record<Speler, Record<Kleur, number>>;
  getoondeHcp: Record<Speler, number>;
}

/**
 * Extraheert uitsluitend de eerlijke, publiek zichtbare informatie voor de speler aan zet:
 * 1. Eigen hand + (na de openingsuitkomst) de open dummy (en voor dummy: de leiderhand).
 * 2. Reeds gespeelde slagen en lopende slag (inclusief gebleken renonces).
 * 3. NOOIT de verborgen handen uit context.deal!
 */
function extraheerPubliekeSpeelInformatie(context: SpeelContext): PubliekeSpeelInformatie {
  const aanZet: Speler = context.positie ?? 'south';
  const huidigeSlag = bouwHuidigeSlagVoorDds(context);
  const trickNumber =
    context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);
  const playIndexInTrick = huidigeSlag.length + 1;
  const role = inferPlayRole(
    aanZet,
    context.leiderPositie,
    context.dummyPositie,
    playIndexInTrick
  );

  const leiderSeat: Speler =
    context.leiderPositie ??
    (role === 'DUMMY'
      ? getPartnerSeat(aanZet)
      : role === 'DECLARER'
        ? aanZet
        : 'south');
  const dummySeat: Speler =
    context.dummyPositie ?? getPartnerSeat(leiderSeat);

  const isOpeningLead =
    trickNumber === 1 &&
    huidigeSlag.length === 0 &&
    (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO');

  const gespeeldeSleutels = new Set<string>();
  const renonces: Record<Speler, Record<Kleur, boolean>> = {
    north: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    east: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    south: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
    west: { [Kleur.Schoppen]: false, [Kleur.Harten]: false, [Kleur.Ruiten]: false, [Kleur.Klaveren]: false },
  };
  const gespeeldPerSpelerKleur: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
  };
  const getoondeHcp: Record<Speler, number> = {
    north: 0,
    east: 0,
    south: 0,
    west: 0,
  };
  const verwerkteSpelerKaart = new Set<string>();

  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      const voorgespeeld = slag.voorgespeeldeKleur ?? slag.kaarten[0].kaart.kleur;
      for (const item of slag.kaarten) {
        const sl = kaartSleutel(item.kaart);
        gespeeldeSleutels.add(sl);
        if (item.kaart.kleur !== voorgespeeld) {
          renonces[item.speler][voorgespeeld] = true;
        }
        const spSl = `${item.speler}:${sl}`;
        if (!verwerkteSpelerKaart.has(spSl)) {
          verwerkteSpelerKaart.add(spSl);
          gespeeldPerSpelerKleur[item.speler][item.kaart.kleur] += 1;
          getoondeHcp[item.speler] += kaartHcp(item.kaart.rang);
        }
      }
    } else if (slag.winnendeKaart) {
      gespeeldeSleutels.add(kaartSleutel(slag.winnendeKaart));
    }
  }

  if (huidigeSlag.length > 0) {
    const voorgespeeld = huidigeSlag[0].kaart.kleur;
    for (const item of huidigeSlag) {
      const sl = kaartSleutel(item.kaart);
      gespeeldeSleutels.add(sl);
      if (item.kaart.kleur !== voorgespeeld) {
        renonces[item.speler][voorgespeeld] = true;
      }
      const spSl = `${item.speler}:${sl}`;
      if (!verwerkteSpelerKaart.has(spSl)) {
        verwerkteSpelerKaart.add(spSl);
        gespeeldPerSpelerKleur[item.speler][item.kaart.kleur] += 1;
        getoondeHcp[item.speler] += kaartHcp(item.kaart.rang);
      }
    }
  }

  const ruweEigenHand =
    context.hand && context.hand.length > 0
      ? context.hand
      : context.deal?.[aanZet] && context.deal[aanZet].length > 0
        ? context.deal[aanZet]
        : aanZet === dummySeat && context.dummy && context.dummy.length > 0
          ? context.dummy
          : context.legaleKaarten;
  const eigenHand = ruweEigenHand.filter(
    (k) => !gespeeldeSleutels.has(kaartSleutel(k))
  );
  const remTricks = Math.max(1, eigenHand.length);

  const gespeeldInHuidigeSlagSpelers = new Set(huidigeSlag.map((s) => s.speler));
  const doelHandGrootte: Record<Speler, number> = {
    north: gespeeldInHuidigeSlagSpelers.has('north') ? Math.max(0, remTricks - 1) : remTricks,
    east: gespeeldInHuidigeSlagSpelers.has('east') ? Math.max(0, remTricks - 1) : remTricks,
    south: gespeeldInHuidigeSlagSpelers.has('south') ? Math.max(0, remTricks - 1) : remTricks,
    west: gespeeldInHuidigeSlagSpelers.has('west') ? Math.max(0, remTricks - 1) : remTricks,
  };
  doelHandGrootte[aanZet] = eigenHand.length;

  const bekendeHanden: Partial<Record<Speler, Kaart[]>> = {
    [aanZet]: eigenHand,
  };
  const bekendeSleutels = new Set<string>(eigenHand.map(kaartSleutel));

  // Na de openingsuitkomst is dummy publiek zichtbaar (en leider kent altijd zowel leider- als dummyhand)
  if (!isOpeningLead) {
    let tweedeBekendeSpeler: Speler | undefined;
    let ruweTweedeHand: readonly Kaart[] | undefined;

    if (aanZet === leiderSeat) {
      tweedeBekendeSpeler = dummySeat;
      ruweTweedeHand = context.dummy;
    } else if (aanZet === dummySeat) {
      // Leider bestuurt dummy en kent dus ook zijn eigen (leider)hand (WBF Law 41/45).
      // Let op: GameTable geeft bij een dummybeurt vaak zowel hand=[...dummy] als dummy=[...dummy]
      // als afzonderlijke array-kopieën mee; controleer daarom eerst context.deal[leiderSeat]
      // en anders of context.dummy daadwerkelijk andere kaarten bevat dan eigenHand.
      tweedeBekendeSpeler = leiderSeat;
      if (context.deal?.[leiderSeat] && context.deal[leiderSeat].length > 0) {
        ruweTweedeHand = context.deal[leiderSeat];
      } else if (
        context.dummy &&
        context.dummy.length > 0 &&
        context.dummy.some((k) => !bekendeSleutels.has(kaartSleutel(k)))
      ) {
        ruweTweedeHand = context.dummy;
      }
    } else if (context.dummy && context.dummy.length > 0) {
      // Tegenspeler ziet na de uitkomst de open dummy op tafel
      tweedeBekendeSpeler = dummySeat;
      ruweTweedeHand = context.dummy;
    }

    if (tweedeBekendeSpeler && ruweTweedeHand && ruweTweedeHand.length > 0) {
      const gefilterdeTweede = ruweTweedeHand.filter(
        (k) =>
          !gespeeldeSleutels.has(kaartSleutel(k)) &&
          !bekendeSleutels.has(kaartSleutel(k))
      );
      const doelTweede = doelHandGrootte[tweedeBekendeSpeler];
      const bijgesnedenTweede =
        gefilterdeTweede.length > doelTweede
          ? gefilterdeTweede.slice(0, doelTweede)
          : gefilterdeTweede;

      if (bijgesnedenTweede.length === doelTweede) {
        bekendeHanden[tweedeBekendeSpeler] = bijgesnedenTweede;
        for (const k of bijgesnedenTweede) {
          bekendeSleutels.add(kaartSleutel(k));
        }
      }
    }
  }

  const bekendeSpelers = ALLE_SPELERS.filter((sp) => bekendeHanden[sp] !== undefined);
  const onbekendeSpelers = ALLE_SPELERS.filter((sp) => bekendeHanden[sp] === undefined);

  return {
    aanZet,
    leiderSeat,
    dummySeat,
    isOpeningLead,
    remTricks,
    huidigeSlag,
    bekendeHanden,
    bekendeSpelers,
    onbekendeSpelers,
    doelHandGrootte,
    gespeeldeSleutels,
    bekendeSleutels,
    renonces,
    gespeeldPerSpelerKleur,
    getoondeHcp,
  };
}

/**
 * Genereert N consistente Monte Carlo werelden (handverdelingen voor de verborgen handen)
 * met:
 * 1. Harde constraints: exact aantal resterende kaarten, 0 kaarten in gebleken renonce-kleuren,
 *    en biedconstraints uit het biedverloop (HCP-ranges en kleurlengtes).
 * 2. Vacant Places (Lege Plekken): kaarten worden proportioneel verdeeld naar het aantal
 *    vrije kaartplaatsen per verborgen hand.
 */
export function genereerConsistenteWerelden(
  context: SpeelContext,
  opties?: PimcOpties
): Deal[] {
  const isTestEnv =
    typeof process !== 'undefined' &&
    Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
  const aantalWerelden = Math.max(1, opties?.aantalWerelden ?? 24);
  const maxTijdMs = opties?.maxTijdMs ?? (isTestEnv ? Infinity : 150);
  const tStart = performance.now();

  const info = extraheerPubliekeSpeelInformatie(context);
  const {
    aanZet,
    bekendeHanden,
    onbekendeSpelers,
    doelHandGrootte,
    gespeeldeSleutels,
    bekendeSleutels,
    renonces,
    gespeeldPerSpelerKleur,
    getoondeHcp,
  } = info;

  const profielen = leidProfielenAfUitBiedverloop(context.biedverloop ?? []);
  for (const sp of ALLE_SPELERS) {
    for (const kl of ALLE_KLEUREN) {
      if (renonces[sp][kl]) {
        profielen[sp].maxKleurlengtes[kl] = 0;
        profielen[sp].minKleurlengtes[kl] = 0;
      }
    }
  }

  const somDoelOnbekend = onbekendeSpelers.reduce(
    (s, sp) => s + doelHandGrootte[sp],
    0
  );

  // Verzamel alle nog niet gespeelde en niet in bekendeHanden zittende kaarten uit het 52-kaartendek
  const alleOnbekendPerKleur: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };
  for (const kl of ALLE_KLEUREN) {
    for (const r of ALLE_RANGEN) {
      const kaart: Kaart = { kleur: kl, rang: r };
      const sl = kaartSleutel(kaart);
      if (!gespeeldeSleutels.has(sl) && !bekendeSleutels.has(sl)) {
        alleOnbekendPerKleur[kl].push(kaart);
      }
    }
  }

  const totaalOnbekendInDek = ALLE_KLEUREN.reduce(
    (s, kl) => s + alleOnbekendPerKleur[kl].length,
    0
  );

  // Selecteer exact `somDoelOnbekend` kaarten voor de verborgen handen.
  // Bij een volledig 52-kaarten spelverloop is totaalOnbekendInDek === somDoelOnbekend.
  // Bij een synthetische partiële eindspel-test (< 52 kaarten opgegeven) nemen we altijd
  // eerst alle resterende kaarten uit de actieve kleuren (<= 6 onbekende kaarten in die kleur)
  // en vullen we de overige plekken aan met bijpassende kaarten uit de overige kleuren.
  let actievePool: Kaart[] = [];
  if (totaalOnbekendInDek <= somDoelOnbekend) {
    for (const kl of ALLE_KLEUREN) {
      actievePool.push(...alleOnbekendPerKleur[kl]);
    }
  } else {
    const heeftBiedHcpEis = onbekendeSpelers.some(
      (sp) => profielen[sp].minHcp > 0
    );
    const gebruikteSleutels = new Set<string>();
    const voegToe = (kaart: Kaart) => {
      const sl = kaartSleutel(kaart);
      if (actievePool.length < somDoelOnbekend && !gebruikteSleutels.has(sl)) {
        gebruikteSleutels.add(sl);
        actievePool.push(kaart);
      }
    };

    // 1. Actieve kleuren uit het testdiagram (waar >= 7 kaarten bekend/gespeeld zijn)
    for (const kl of ALLE_KLEUREN) {
      const lijst = alleOnbekendPerKleur[kl];
      const iedereenRenonce = onbekendeSpelers.every((sp) => renonces[sp][kl]);
      if (!iedereenRenonce && lijst.length > 0 && lijst.length <= 6) {
        for (const k of lijst) voegToe(k);
      }
    }

    // 2. Indien er een bied-HCP constraint is (bijv. 1SA 15-17 HCP), voeg honneurs toe uit toegestane kleuren
    if (heeftBiedHcpEis && actievePool.length < somDoelOnbekend) {
      for (const kl of ALLE_KLEUREN) {
        if (onbekendeSpelers.every((sp) => renonces[sp][kl])) continue;
        for (const k of alleOnbekendPerKleur[kl]) {
          if (kaartHcp(k.rang) > 0) {
            voegToe(k);
          }
        }
      }
    }

    // 3. Vul resterende plekken aan met lage spotkaarten uit toegestane (bij voorkeur niet-troef) kleuren
    const vulKleuren = [...ALLE_KLEUREN].sort((a, b) => {
      const aIsTroef = a === context.troef ? 1 : 0;
      const bIsTroef = b === context.troef ? 1 : 0;
      if (aIsTroef !== bIsTroef) return aIsTroef - bIsTroef;
      return alleOnbekendPerKleur[b].length - alleOnbekendPerKleur[a].length;
    });

    for (const kl of vulKleuren) {
      if (onbekendeSpelers.every((sp) => renonces[sp][kl])) continue;
      const vanLaagNaarHoog = [...alleOnbekendPerKleur[kl]].reverse();
      for (const k of vanLaagNaarHoog) {
        voegToe(k);
      }
    }
  }

  // Orden actievePool zodat:
  // 1. Kaarten in kleuren waarin een speler renonce heeft eerst worden geplaatst (0 keuzes -> 100% naar niet-renonce speler)
  // 2. Kaarten in de voorgespeelde kleur / troefkleur / actieve kleur (van hoog naar laag) daarna komen
  // 3. Overige honneurs (voor HCP-constraints) en tot slot spotkaarten
  const leadKleur =
    info.huidigeSlag[0]?.kaart.kleur ?? context.troef;

  const geordendePool = [...actievePool].sort((a, b) => {
    const aRenonce = onbekendeSpelers.some((sp) => renonces[sp][a.kleur]) ? 1 : 0;
    const bRenonce = onbekendeSpelers.some((sp) => renonces[sp][b.kleur]) ? 1 : 0;
    if (aRenonce !== bRenonce) return bRenonce - aRenonce;

    const aIsLeadOfTroef =
      a.kleur === leadKleur || a.kleur === context.troef ? 1 : 0;
    const bIsLeadOfTroef =
      b.kleur === leadKleur || b.kleur === context.troef ? 1 : 0;
    if (aIsLeadOfTroef !== bIsLeadOfTroef) return bIsLeadOfTroef - aIsLeadOfTroef;

    const aActief = alleOnbekendPerKleur[a.kleur].length <= 6 ? 1 : 0;
    const bActief = alleOnbekendPerKleur[b.kleur].length <= 6 ? 1 : 0;
    if (aActief !== bActief) return bActief - aActief;

    return rangWaarde(b.rang) - rangWaarde(a.rang);
  });

  // Bereken resterende HCP- en kleurlengte-doelen per onbekende speler
  const restMinHcp: Record<Speler, number> = { north: 0, east: 0, south: 0, west: 0 };
  const restMaxHcp: Record<Speler, number> = { north: 37, east: 37, south: 37, west: 37 };
  const restMinKleur: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
  };
  const restMaxKleur: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 13, [Kleur.Harten]: 13, [Kleur.Ruiten]: 13, [Kleur.Klaveren]: 13 },
    east: { [Kleur.Schoppen]: 13, [Kleur.Harten]: 13, [Kleur.Ruiten]: 13, [Kleur.Klaveren]: 13 },
    south: { [Kleur.Schoppen]: 13, [Kleur.Harten]: 13, [Kleur.Ruiten]: 13, [Kleur.Klaveren]: 13 },
    west: { [Kleur.Schoppen]: 13, [Kleur.Harten]: 13, [Kleur.Ruiten]: 13, [Kleur.Klaveren]: 13 },
  };

  for (const sp of onbekendeSpelers) {
    const prof = profielen[sp];
    const getoond = getoondeHcp[sp];
    restMinHcp[sp] = Math.max(0, prof.minHcp - getoond);
    restMaxHcp[sp] = Math.max(restMinHcp[sp], prof.maxHcp - getoond);
    for (const kl of ALLE_KLEUREN) {
      const alGespeeld = gespeeldPerSpelerKleur[sp][kl];
      restMinKleur[sp][kl] = renonces[sp][kl]
        ? 0
        : Math.max(0, prof.minKleurlengtes[kl] - alGespeeld);
      restMaxKleur[sp][kl] = renonces[sp][kl]
        ? 0
        : Math.max(0, prof.maxKleurlengtes[kl] - alGespeeld);
    }
  }

  // Sessie 371 (Pijler 2 — Uittellen van verdeling): scherpt resterende kleurgrenzen
  // aan via 13-kaarts sluiting wanneer het volledige spelverloop (52 kaarten) zichtbaar is.
  const effTactischeOptiesWereld = opties?.tactischeOpties ?? context.tactischeOpties;
  const gebruikUittellenInWerelden =
    effTactischeOptiesWereld?.actief !== false &&
    effTactischeOptiesWereld?.uittellen !== false;
  if (gebruikUittellenInWerelden && totaalOnbekendInDek === somDoelOnbekend) {
    const verdeling = berekenUitgeteldeVerdeling(context);
    for (const sp of onbekendeSpelers) {
      for (const kl of ALLE_KLEUREN) {
        if (renonces[sp][kl]) continue;
        const b = verdeling.bounds[sp][kl];
        const nieuwMax = Math.min(restMaxKleur[sp][kl], b.max);
        const nieuwMin = Math.max(restMinKleur[sp][kl], b.min);
        if (nieuwMin <= nieuwMax) {
          restMinKleur[sp][kl] = nieuwMin;
          restMaxKleur[sp][kl] = nieuwMax;
        }
      }
    }
  }

  // Sessie 356 (Rood 09 deel 1): Pas exacte 40-HCP-behoudswet toe op de twee onbekende handen (O(1))
  if (onbekendeSpelers.length === 2) {
    const totaalOnbekendHcp = ALLE_KLEUREN.reduce(
      (sum, kl) =>
        sum + alleOnbekendPerKleur[kl].reduce((s, k) => s + kaartHcp(k.rang), 0),
      0
    );
    const [sp1, sp2] = onbekendeSpelers;
    const max1 = Math.min(restMaxHcp[sp1], Math.max(0, totaalOnbekendHcp - restMinHcp[sp2]));
    const min1 = Math.min(max1, Math.max(restMinHcp[sp1], Math.max(0, totaalOnbekendHcp - restMaxHcp[sp2])));
    const max2 = Math.min(restMaxHcp[sp2], Math.max(0, totaalOnbekendHcp - min1));
    const min2 = Math.min(max2, Math.max(restMinHcp[sp2], Math.max(0, totaalOnbekendHcp - max1)));
    restMinHcp[sp1] = min1;
    restMaxHcp[sp1] = max1;
    restMinHcp[sp2] = min2;
    restMaxHcp[sp2] = max2;
  }

  const heeftHcpVerschilUitBieden =
    onbekendeSpelers.length >= 2 &&
    (restMinHcp[onbekendeSpelers[0]] !== restMinHcp[onbekendeSpelers[1]] ||
      restMaxHcp[onbekendeSpelers[0]] !== restMaxHcp[onbekendeSpelers[1]]);

  const basisSeed =
    opties?.seed ??
    berekenPubliekeSeed(
      aanZet,
      bekendeHanden,
      info.huidigeSlag,
      context.gespeeldeSlagen?.length ?? 0
    );
  const rng = maakDeterministischeRng(basisSeed);

  const werelden: Deal[] = [];

  for (let w = 0; w < aantalWerelden; w++) {
    if (w >= 8 && Number.isFinite(maxTijdMs) && performance.now() - tStart > maxTijdMs) {
      break;
    }

    const wereldHanden: Record<Speler, Kaart[]> = {
      north: bekendeHanden.north ? [...bekendeHanden.north] : [],
      east: bekendeHanden.east ? [...bekendeHanden.east] : [],
      south: bekendeHanden.south ? [...bekendeHanden.south] : [],
      west: bekendeHanden.west ? [...bekendeHanden.west] : [],
    };

    const vacantPlaces: Record<Speler, number> = {
      north: onbekendeSpelers.includes('north') ? doelHandGrootte.north : 0,
      east: onbekendeSpelers.includes('east') ? doelHandGrootte.east : 0,
      south: onbekendeSpelers.includes('south') ? doelHandGrootte.south : 0,
      west: onbekendeSpelers.includes('west') ? doelHandGrootte.west : 0,
    };

    // Houd rekening met beloofde minimum kleurlengtes in andere kleuren bij het bepalen
    // van de vrije plaatsen (Vacant Places): als West 6 schoppen beloofde en Oost 0,
    // zijn die schoppen-plekken bij West al gereserveerd en heeft Oost meer vrije plekken voor zijkleuren.
    const gereserveerdPerKleur: Record<Speler, Record<Kleur, number>> = {
      north: { ...restMinKleur.north },
      east: { ...restMinKleur.east },
      south: { ...restMinKleur.south },
      west: { ...restMinKleur.west },
    };

    const huidigeHcp: Record<Speler, number> = {
      north: 0,
      east: 0,
      south: 0,
      west: 0,
    };
    const huidigInKleur: Record<Speler, Record<Kleur, number>> = {
      north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
      east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
      south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
      west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    };

    let vrijeKeuzeTeller = 0;

    for (const kaart of geordendePool) {
      const kl = kaart.kleur;
      const hcp = kaartHcp(kaart.rang);

      // Filter spelers met vrije plek én zonder renonce in deze kleur
      let kandidaten = onbekendeSpelers.filter(
        (sp) =>
          vacantPlaces[sp] > 0 &&
          !renonces[sp][kl] &&
          huidigInKleur[sp][kl] < restMaxKleur[sp][kl]
      );
      if (kandidaten.length === 0) {
        kandidaten = onbekendeSpelers.filter(
          (sp) => vacantPlaces[sp] > 0 && !renonces[sp][kl]
        );
      }
      if (kandidaten.length === 0) {
        kandidaten = onbekendeSpelers.filter((sp) => vacantPlaces[sp] > 0);
      }
      if (kandidaten.length === 0) break;

      let gekozenSpeler: Speler;
      if (kandidaten.length === 1) {
        gekozenSpeler = kandidaten[0];
      } else {
        const gewichten = kandidaten.map((sp) => {
          // Effectieve Vacant Places voor kleur `kl`: totaal vrije plekken minus gereserveerde minimums voor ándere kleuren
          let gereserveerdElders = 0;
          for (const andereKl of ALLE_KLEUREN) {
            if (andereKl !== kl) {
              gereserveerdElders += Math.max(
                0,
                gereserveerdPerKleur[sp][andereKl] - huidigInKleur[sp][andereKl]
              );
            }
          }
          const effVacant = Math.max(0.5, vacantPlaces[sp] - gereserveerdElders);
          let wFactor = effVacant;

          // Beloofde minimumlengte in déze kleur krijgt prioriteit
          const nogNodigInKleur =
            gereserveerdPerKleur[sp][kl] - huidigInKleur[sp][kl];
          if (nogNodigInKleur > 0) {
            wFactor *= 4 + nogNodigInKleur * 2;
          }

          // Honneur-plaatsing volgens biedconstraints (bijv. 1SA 15-17 HCP vs pas 0-11 HCP)
          if (hcp > 0 && heeftHcpVerschilUitBieden) {
            if (huidigeHcp[sp] + hcp > restMaxHcp[sp]) {
              wFactor *= 0.04;
            } else if (huidigeHcp[sp] < restMinHcp[sp]) {
              const tekort = restMinHcp[sp] - huidigeHcp[sp];
              wFactor *= 1.8 + tekort * 0.65;
            }
          }

          return Math.max(0.001, wFactor);
        });

        const somGewicht = gewichten.reduce((a, b) => a + b, 0);

        // Gebruik gestratificeerde kwantielen voor de eerste 2 ongedwongen sleutelkaarten
        // zodat 52.2% vs 47.8% (9-never) en 8-ever exact gerepresenteerd worden zonder MC-ruis.
        let u: number;
        if (vrijeKeuzeTeller === 0) {
          u = (w + 0.5) / aantalWerelden;
        } else if (vrijeKeuzeTeller === 1) {
          u = haltonWaarde(w + 1, 3);
        } else {
          u = rng();
        }
        vrijeKeuzeTeller += 1;

        let drempel = u * somGewicht;
        gekozenSpeler = kandidaten[kandidaten.length - 1];
        for (let i = 0; i < kandidaten.length; i++) {
          drempel -= gewichten[i];
          if (drempel <= 0) {
            gekozenSpeler = kandidaten[i];
            break;
          }
        }
      }

      wereldHanden[gekozenSpeler].push(kaart);
      vacantPlaces[gekozenSpeler] -= 1;
      huidigeHcp[gekozenSpeler] += hcp;
      huidigInKleur[gekozenSpeler][kl] += 1;
    }

    werelden.push(wereldHanden);
  }

  return werelden;
}

/**
 * Berekent het waarschijnlijkheidsgewicht van een gesimuleerde wereld conform:
 * 1. Restricted Choice (Monty Hall): wanneer een tegenspeler in een eerdere slag één van twee
 *    (of meer) aaneengesloten gelijkwaardige honneurs (bijv. V of B uit VB, H of V uit HV, B of 10 uit B10)
 *    speelde zonder gedwongen te zijn beide te spelen, wordt het gewicht van werelden waarin die
 *    speler óók de andere honneur nog bezit gehalveerd (× 0.5).
 * 2. Onlogisch honneur-verlies: werelden waarin een speler een honneur (B/V/H) onder een hogere
 *    kaart liet vallen terwijl die speler nog een kleine spotkaart (<= 9) in die kleur vasthoudt,
 *    krijgen een zware reductie (× 0.02).
 */
export function berekenWereldGewicht(
  wereld: Deal,
  context: SpeelContext
): number {
  let gewicht = 1.0;

  const info = extraheerPubliekeSpeelInformatie(context);
  const { onbekendeSpelers } = info;
  if (onbekendeSpelers.length === 0) {
    return gewicht;
  }

  const alleSlagen: Array<{
    voorgespeeldeKleur: Kleur;
    kaarten: readonly { speler: Speler; kaart: Kaart }[];
  }> = [];

  for (const slag of context.gespeeldeSlagen ?? []) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      alleSlagen.push({
        voorgespeeldeKleur:
          slag.voorgespeeldeKleur ?? slag.kaarten[0].kaart.kleur,
        kaarten: slag.kaarten,
      });
    }
  }
  if (info.huidigeSlag.length > 0) {
    alleSlagen.push({
      voorgespeeldeKleur: info.huidigeSlag[0].kaart.kleur,
      kaarten: info.huidigeSlag,
    });
  }

  for (const slag of alleSlagen) {
    const voorgespeeld = slag.voorgespeeldeKleur;
    let hoogsteInKleurTotNu = 0;
    let alGetroefd = false;

    for (let i = 0; i < slag.kaarten.length; i++) {
      const item = slag.kaarten[i];
      const speler = item.speler;
      const kaart = item.kaart;
      const r = rangWaarde(kaart.rang);

      const konSlagNietWinnen =
        i > 0 &&
        (alGetroefd ||
          (kaart.kleur === voorgespeeld && r < hoogsteInKleurTotNu));

      if (kaart.kleur === voorgespeeld && r > hoogsteInKleurTotNu) {
        hoogsteInKleurTotNu = r;
      }
      if (context.troef && kaart.kleur === context.troef && voorgespeeld !== context.troef) {
        alGetroefd = true;
      }

      if (!onbekendeSpelers.includes(speler)) {
        continue;
      }

      if (kaart.kleur === voorgespeeld && r >= 10) {
        const handInWereld = wereld[speler] ?? [];
        const inZelfdeKleur = handInWereld.filter((k) => k.kleur === voorgespeeld);

        // 1. Restricted Choice (Monty Hall):
        // Als dezelfde speler in deze wereld nog een direct aangrenzende gelijkwaardige honneur
        // (|r_ander - r| === 1 en r_ander >= 10, bijv. V & B, H & V, B & 10) in handen heeft,
        // had die speler oorspronkelijk beide honneurs (bijv. VB doubleton) en koos vrijwillig deze honneur -> factor 0.5!
        const heeftAangrenzendeGelijkeHonneur = inZelfdeKleur.some((k) => {
          const rAnder = rangWaarde(k.rang);
          return rAnder >= 10 && Math.abs(rAnder - r) === 1;
        });

        if (heeftAangrenzendeGelijkeHonneur) {
          gewicht *= 0.5;
        }

        // 2. Als de speler een honneur (B, V, H) liet vallen onder een reeds gespeelde hogere kaart
        // terwijl hij volgens deze wereld nog een lagere spotkaart (<= 9 en < r - 1) bezat:
        if (konSlagNietWinnen && r >= 11) {
          const heeftLagereSpotKaart = inZelfdeKleur.some((k) => {
            const rAnder = rangWaarde(k.rang);
            return rAnder <= 9 && rAnder < r - 1;
          });
          if (heeftLagereSpotKaart) {
            gewicht *= 0.02;
          }
        }
      }
    }
  }

  return Math.max(0.0001, gewicht);
}

/**
 * Comprimeert een grote deelstand (> 8 resterende kaarten per speler) naar een
 * representatieve 7-kaarts sub-deal met behoud van alle kaarten in de actieve kleur
 * en de hoogste troeven/zijkleurkaarten, zodat de exacte alpha-beta DDS solver
 * altijd binnen enkele milliseconden het exacte tactische verschil berekent.
 */
function comprimeerWereldVoorExacteDds(
  wereld: Deal,
  huidigeSlag: GespeeldeSlagKaart[],
  troef: Denominatie,
  maxRest = 7,
  aanZet?: Speler,
  verplichteKaarten?: readonly Kaart[]
): Deal {
  const gespeeldInSlag = new Set(huidigeSlag.map((s) => s.speler));
  const actieveKleur =
    huidigeSlag[0]?.kaart.kleur ??
    (troef !== 'sans_atout' ? troef : Kleur.Schoppen);

  const gecomprimeerd: Deal = {
    north: [],
    east: [],
    south: [],
    west: [],
  };

  for (const sp of ALLE_SPELERS) {
    const doelLengte = Math.max(1, gespeeldInSlag.has(sp) ? maxRest - 1 : maxRest);
    const hand = wereld[sp] ?? [];
    if (hand.length <= doelLengte) {
      gecomprimeerd[sp] = [...hand];
      continue;
    }

    const gesorteerd = [...hand].sort((a, b) => {
      const aActief = a.kleur === actieveKleur ? 1 : 0;
      const bActief = b.kleur === actieveKleur ? 1 : 0;
      if (aActief !== bActief) return bActief - aActief;

      const aTroef = troef !== 'sans_atout' && a.kleur === troef ? 1 : 0;
      const bTroef = troef !== 'sans_atout' && b.kleur === troef ? 1 : 0;
      if (aTroef !== bTroef) return bTroef - aTroef;

      return rangWaarde(b.rang) - rangWaarde(a.rang);
    });

    if (aanZet && sp === aanZet) {
      const geselecteerd: Kaart[] = [];

      // 1. Behoud eerst de verplichte kandidaat-representanten van deze evaluatie-batch
      if (verplichteKaarten && verplichteKaarten.length > 0) {
        for (const req of verplichteKaarten) {
          if (geselecteerd.length >= doelLengte) break;
          const match = hand.find((c) => zijnKaartenGelijk(c, req));
          if (match && !geselecteerd.some((g) => zijnKaartenGelijk(g, match))) {
            geselecteerd.push(match);
          }
        }
      }

      // 2. Behoud minstens de hoogste kaart van elke beschikbare kleur (ongeacht huidigeSlag.length)
      if (doelLengte >= 4) {
        const gezienKleur = new Set<Kleur>(geselecteerd.map((g) => g.kleur));
        const perKleurHoog = [...hand].sort(
          (a, b) => rangWaarde(b.rang) - rangWaarde(a.rang)
        );
        for (const kaart of perKleurHoog) {
          if (geselecteerd.length >= doelLengte) break;
          if (!gezienKleur.has(kaart.kleur)) {
            gezienKleur.add(kaart.kleur);
            if (!geselecteerd.some((g) => zijnKaartenGelijk(g, kaart))) {
              geselecteerd.push(kaart);
            }
          }
        }
      }

      // 3. Vul aan tot doelLengte met de hoogst geprioriteerde kaarten uit gesorteerd
      for (const kaart of gesorteerd) {
        if (geselecteerd.length >= doelLengte) break;
        if (!geselecteerd.some((g) => zijnKaartenGelijk(g, kaart))) {
          geselecteerd.push(kaart);
        }
      }
      gecomprimeerd[sp] = geselecteerd;
      continue;
    }

    gecomprimeerd[sp] = gesorteerd.slice(0, doelLengte);
  }

  return gecomprimeerd;
}

function normaliseerSpelerWind(waarde: unknown): Speler | undefined {
  if (typeof waarde !== 'string') return undefined;
  const v = waarde.trim().toLowerCase();
  if (v === 'north' || v === 'noord' || v === 'n') return 'north';
  if (v === 'east' || v === 'oost' || v === 'e' || v === 'o') return 'east';
  if (v === 'south' || v === 'zuid' || v === 's' || v === 'z') return 'south';
  if (v === 'west' || v === 'w') return 'west';
  return undefined;
}

function bepaalSlagWinnaarVoorPimc(
  slag: NonNullable<SpeelContext['gespeeldeSlagen']>[number],
  contractTroef?: Denominatie
): Speler | undefined {
  const expliciet = normaliseerSpelerWind(slag.winnaar);
  if (expliciet) return expliciet;

  const kaarten = slag.kaarten;
  if (!kaarten || kaarten.length === 0) return undefined;

  const voorgespeeld = slag.voorgespeeldeKleur ?? kaarten[0].kaart.kleur;
  const effTroef: Denominatie | undefined = slag.troef ?? contractTroef;

  let beste = kaarten[0];
  for (let i = 1; i < kaarten.length; i++) {
    const kand = kaarten[i];
    const besteIsTroef =
      effTroef !== undefined && effTroef !== 'sans_atout' && beste.kaart.kleur === effTroef;
    const kandIsTroef =
      effTroef !== undefined && effTroef !== 'sans_atout' && kand.kaart.kleur === effTroef;

    if (kandIsTroef && !besteIsTroef) {
      beste = kand;
    } else if (kandIsTroef && besteIsTroef) {
      if (rangWaarde(kand.kaart.rang) > rangWaarde(beste.kaart.rang)) {
        beste = kand;
      }
    } else if (!besteIsTroef && kand.kaart.kleur === voorgespeeld) {
      if (rangWaarde(kand.kaart.rang) > rangWaarde(beste.kaart.rang)) {
        beste = kand;
      }
    }
  }
  return normaliseerSpelerWind(beste.speler) ?? beste.speler;
}

function extraheerContractDoelSlagen(context: SpeelContext): {
  contractDoel: number;
  reedsBehaaldEigenPartij: number;
  isLeiderPartij: boolean;
} {
  const info = extraheerPubliekeSpeelInformatie(context);
  const isLeiderPartij =
    info.aanZet === info.leiderSeat || info.aanZet === info.dummySeat;

  let contractNiveau = 4;
  if (context.contract) {
    const m = context.contract.match(/([1-7])/);
    if (m) contractNiveau = Number(m[1]);
  } else if (context.planVanAanpak?.benodigdeSlagen) {
    contractNiveau = Math.max(1, context.planVanAanpak.benodigdeSlagen - 6);
  }
  const leiderDoel = 6 + contractNiveau;

  let leiderGewonnen = 0;
  let verdedigingGewonnen = 0;
  for (const slag of context.gespeeldeSlagen ?? []) {
    const winnaar = bepaalSlagWinnaarVoorPimc(slag, context.troef);
    if (
      winnaar === info.leiderSeat ||
      winnaar === info.dummySeat
    ) {
      leiderGewonnen += 1;
    } else if (winnaar) {
      verdedigingGewonnen += 1;
    }
  }

  if (isLeiderPartij) {
    return {
      contractDoel: Math.max(1, leiderDoel - leiderGewonnen),
      reedsBehaaldEigenPartij: leiderGewonnen,
      isLeiderPartij: true,
    };
  }

  // Voor verdedigers: doel om het contract down te spelen is (14 - leiderDoel) slagen totaal
  const verdedigingDoelTotaal = 14 - leiderDoel;
  return {
    contractDoel: Math.max(1, verdedigingDoelTotaal - verdedigingGewonnen),
    reedsBehaaldEigenPartij: verdedigingGewonnen,
    isLeiderPartij: false,
  };
}

const PIMC_CACHE_MAX_ENTRIES = 256;
const pimcEvaluatieCache = new Map<string, PimcEvaluatieResultaat>();
let pimcCacheHits = 0;
let pimcCacheMisses = 0;

/**
 * Wist de in-memory PIMC-evaluatiecache en reset de statistieken (voor tests en nieuwe sessies).
 */
export function wisPimcEvaluatieCache(): void {
  pimcEvaluatieCache.clear();
  pimcCacheHits = 0;
  pimcCacheMisses = 0;
}

/**
 * Retourneert actuele cache-statistieken voor PIMC-evaluaties.
 */
export function getPimcCacheStatistieken(): {
  hits: number;
  misses: number;
  grootte: number;
} {
  return {
    hits: pimcCacheHits,
    misses: pimcCacheMisses,
    grootte: pimcEvaluatieCache.size,
  };
}

function kloonPimcResultaat(res: PimcEvaluatieResultaat): PimcEvaluatieResultaat {
  return {
    ...res,
    aanbevolenKaart: { ...res.aanbevolenKaart },
    kandidaten: res.kandidaten.map((c) => ({
      ...c,
      kaart: { ...c.kaart },
      equivalenteKaarten: c.equivalenteKaarten.map((ek) => ({ ...ek })),
    })),
    uitleg: { ...res.uitleg },
    ...(res.tactischeReden ? { tactischeReden: { ...res.tactischeReden } } : {}),
  };
}

function bouwTactischeCacheTag(opties?: TactischeHeuristiekOpties): string {
  const eff = { ...STANDAARD_TACTISCHE_OPTIES, ...(opties ?? {}) };
  const roodFlag = isRood0910HeuristiekenActief(opties) ? 1 : 0;
  if (!eff.actief) return `tac:off:r${roodFlag}`;
  return `tac:${eff.kaartBijspelen ? 1 : 0}${eff.uittellen ? 1 : 0}${eff.falseCards ? 1 : 0}:r${roodFlag}:${eff.maxSlagMarge}:${eff.maxKansMarge}`;
}

function bouwPimcCacheSleutel(
  context: SpeelContext,
  info: ReturnType<typeof extraheerPubliekeSpeelInformatie>,
  troefDenom: Denominatie,
  scoreVorm: 'imp' | 'mp',
  contractDoel: number,
  aantalWerelden: number,
  seed: number | undefined,
  wasmActief: boolean,
  tactischeOpties?: TactischeHeuristiekOpties
): string {
  const bekendeDeel = ALLE_SPELERS.map((sp) => {
    const kaarten = info.bekendeHanden[sp];
    if (!kaarten) return `${sp}:?`;
    return `${sp}:${kaarten.map(kaartSleutel).sort().join(',')}`;
  }).join('|');

  const slagDeel = info.huidigeSlag
    .map((e) => `${e.speler}:${kaartSleutel(e.kaart)}`)
    .join(',');
  const gespeeldDeel = [...info.gespeeldeSleutels].sort().join(',');
  const legaleDeel = (context.legaleKaarten ?? [])
    .map(kaartSleutel)
    .sort()
    .join(',');
  const renonceDeel = ALLE_SPELERS.map((sp) => {
    const kl = ALLE_KLEUREN.filter((c) => info.renonces[sp][c]).join('');
    return kl ? `${sp}:${kl}` : '';
  })
    .filter(Boolean)
    .join(',');
  const biedDeel = (context.biedverloop ?? [])
    .map(
      (b) =>
        `${b.speler ?? ''}:${b.type}${b.niveau !== undefined ? `${b.niveau}${b.kleur ?? ''}` : ''}`
    )
    .join(',');

  return [
    wasmActief ? 'wasm' : 'ts',
    bouwTactischeCacheTag(tactischeOpties),
    info.aanZet,
    troefDenom,
    scoreVorm,
    contractDoel,
    context.contract ?? '',
    context.leiderPositie ?? '',
    context.dummyPositie ?? '',
    aantalWerelden,
    seed ?? 'auto',
    bekendeDeel,
    slagDeel,
    gespeeldDeel,
    legaleDeel,
    renonceDeel,
    biedDeel,
  ].join('#');
}

/**
 * Evalueert alle legale kandidaatkaarten met Perfect Information Monte Carlo (PIMC):
 * 1. Groepeert eerst equivalente kaarten (`groepeerEquivalenteKaarten`).
 * 2. Genereert N consistente werelden (`genereerConsistenteWerelden`) op basis van uitsluitend
 *    publieke informatie en Vacant Places.
 * 3. Weegt elke wereld met `berekenWereldGewicht` (Restricted Choice / Monty Hall).
 * 4. Maximaliseert bij IMP (`scoreVorm: 'imp'`) de gewogen kans op het halen/downspelen van
 *    het contract (met verwachte slagen als tie-breaker) en bij MP (`scoreVorm: 'mp'`) het
 *    gewogen gemiddelde aantal slagen.
 * 5. Genereert een 100% meertalige uitleg (`NL`, `EN`, `FR` conform Grondregel B16).
 */
export function evalueerMetPimc(
  context: SpeelContext,
  opties?: PimcOpties
): PimcEvaluatieResultaat {
  const t0 = performance.now();
  const scoreVorm = opties?.scoreVorm ?? 'imp';
  const taal: OndersteundeTaal = opties?.taal ?? 'nl';
  const isTestEnv =
    typeof process !== 'undefined' &&
    Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
  const effectiefBudget = losEffectiefPimcBudgetOp(
    'hoofd',
    {
      aantalWerelden: opties?.aantalWerelden,
      maxTijdMs: opties?.maxTijdMs,
      profiel: opties?.rekenBudgetProfiel,
    },
    { isTestEnv }
  );
  const maxTijdMs = effectiefBudget.maxTijdMs;
  const gewenstAantalWerelden = effectiefBudget.aantalWerelden;

  const legaleKaarten = context.legaleKaarten ?? [];
  if (legaleKaarten.length === 0) {
    throw new Error('Geen legale kaarten beschikbaar voor PIMC-evaluatie (WBF Law 44).');
  }

  const info = extraheerPubliekeSpeelInformatie(context);
  const troefDenom: Denominatie = context.troef ?? 'sans_atout';
  const isAanZetNs = info.aanZet === 'north' || info.aanZet === 'south';
  const { contractDoel } = extraheerContractDoelSlagen(context);

  const effTactischeOpties: TactischeHeuristiekOpties | undefined =
    opties?.tactischeOpties ?? context.tactischeOpties;

  const wasmLoaded = getLoadedDdsWasmModuleSync() !== null;
  const cacheSleutel = bouwPimcCacheSleutel(
    context,
    info,
    troefDenom,
    scoreVorm,
    contractDoel,
    gewenstAantalWerelden,
    opties?.seed,
    wasmLoaded,
    effTactischeOpties
  );
  const gecacht = pimcEvaluatieCache.get(cacheSleutel);
  if (gecacht) {
    pimcCacheHits += 1;
    // LRU-verversing: plaats sleutel achteraan
    pimcEvaluatieCache.delete(cacheSleutel);
    pimcEvaluatieCache.set(cacheSleutel, gecacht);
    const gekloond = kloonPimcResultaat(gecacht);
    gekloond.uitlegTekst = gekloond.uitleg[taal];
    return gekloond;
  }
  pimcCacheMisses += 1;

  const groepen = groepeerEquivalenteKaarten(legaleKaarten, context);

  const werelden = genereerConsistenteWerelden(context, {
    aantalWerelden: gewenstAantalWerelden,
    maxTijdMs: Number.isFinite(maxTijdMs) ? Math.max(20, maxTijdMs * 0.4) : Infinity,
    seed: opties?.seed,
    tactischeOpties: effTactischeOpties,
  });

  const gewogenSlagenSom = new Map<string, number>();
  const gewogenContractSom = new Map<string, number>();
  const gewogenGewichtPerRep = new Map<string, number>();
  for (const gr of groepen) {
    const key = kaartSleutel(gr.representant);
    gewogenSlagenSom.set(key, 0);
    gewogenContractSom.set(key, 0);
    gewogenGewichtPerRep.set(key, 0);
  }

  let totaalGewicht = 0;
  let geëvalueerdeWerelden = 0;
  let gebruikteBron: CanonicalDdsSource = wasmLoaded
    ? 'wasm-solve-plays'
    : 'ts-incomplete';

  const evalueerDealCanoniek = (
    dealVoorDds: Deal,
    optiesSolve: { preferWasm: boolean; allowTsFallback: boolean; maxNodes?: number }
  ) => {
    let pos: DdsPosition;
    try {
      pos = buildCanonicalDdsPosition({
        deal: dealVoorDds,
        troef: troefDenom,
        declarer: info.leiderSeat,
        aanZet: info.aanZet,
        huidigeSlag: info.huidigeSlag,
      });
    } catch {
      return null;
    }
    const res = evaluateCanonicalPlayableCards(pos, optiesSolve);
    if (res.status !== 'exact' || res.cards.length === 0) {
      return null;
    }
    return res;
  };

  const verwerkCanoniekeEvaluaties = (
    res: NonNullable<ReturnType<typeof evalueerDealCanoniek>>,
    gewicht: number,
    doelGroepen: readonly EquivalenteKaartGroep[],
    telWereld = true
  ) => {
    if (telWereld) {
      totaalGewicht += gewicht;
      geëvalueerdeWerelden += 1;
      gebruikteBron = res.source;
    }

    const effRemTricks = res.resterendeSlagen;
    for (const gr of doelGroepen) {
      const rep = gr.representant;
      const repKey = kaartSleutel(rep);
      const match = res.cards.find(
        (e) => e.isLegal && e.nsSlagen !== null && zijnKaartenGelijk(e.kaart, rep)
      );
      if (!match || match.nsSlagen === null) {
        continue;
      }
      const eigenSlagen = isAanZetNs
        ? match.nsSlagen
        : effRemTricks - match.nsSlagen;
      const schaalBonus = Math.max(0, info.remTricks - effRemTricks);
      const totaalResterendVoorPartij = eigenSlagen + schaalBonus;

      gewogenGewichtPerRep.set(
        repKey,
        (gewogenGewichtPerRep.get(repKey) ?? 0) + gewicht
      );
      gewogenSlagenSom.set(
        repKey,
        (gewogenSlagenSom.get(repKey) ?? 0) + gewicht * totaalResterendVoorPartij
      );
      if (totaalResterendVoorPartij >= contractDoel) {
        gewogenContractSom.set(
          repKey,
          (gewogenContractSom.get(repKey) ?? 0) + gewicht
        );
      }
    }
  };

  if (wasmLoaded) {
    // Primaire engine: Bo Haglund WASM SolveBoard evalueert volledige werelden (tot R=13)
    // in één aanroep per wereld zonder compressie of kunstmatige batching.
    for (let w = 0; w < werelden.length; w++) {
      if (w >= 6 && Number.isFinite(maxTijdMs) && performance.now() - t0 > maxTijdMs) {
        break;
      }
      const wereld = werelden[w];
      const gewicht = berekenWereldGewicht(wereld, context);
      const wasmEval = evalueerDealCanoniek(wereld, {
        preferWasm: true,
        allowTsFallback: false,
      });
      if (wasmEval) {
        verwerkCanoniekeEvaluaties(wasmEval, gewicht, groepen, true);
      }
    }
  } else {
    // Begrensde TS-fallback wanneer WASM niet geladen is (bijv. koude Node-testomgeving):
    // behoud 7/6-kaarts compressie en strikt begrensde node-budgetten.
    const maakBatchGedeeld = (
      wereld: Deal,
      maxRest: number,
      batchGroepen: readonly EquivalenteKaartGroep[]
    ): Deal =>
      info.remTricks <= maxRest
        ? wereld
        : comprimeerWereldVoorExacteDds(
            wereld,
            info.huidigeSlag,
            troefDenom,
            maxRest,
            info.aanZet,
            batchGroepen.map((g) => g.representant)
          );

    const bouwBatches = (maxRest: number): EquivalenteKaartGroep[][] => {
      if (info.remTricks <= maxRest || groepen.length <= maxRest) {
        return [groepen];
      }
      const batches: EquivalenteKaartGroep[][] = [];
      for (let i = 0; i < groepen.length; i += maxRest) {
        batches.push(groepen.slice(i, i + maxRest));
      }
      return batches;
    };

    const basisMaxNodes = info.remTricks <= 6 ? 15_000 : 6_000;
    const basisBatches = bouwBatches(7);
    const ongelosteWereldIndices: number[] = [];

    for (let w = 0; w < werelden.length; w++) {
      if (w >= 6 && Number.isFinite(maxTijdMs) && performance.now() - t0 > maxTijdMs) {
        break;
      }

      const wereld = werelden[w];
      const gewicht = berekenWereldGewicht(wereld, context);
      let wereldGeteld = false;

      for (let b = 0; b < basisBatches.length; b++) {
        const batch = basisBatches[b];
        const dealVoorDds = maakBatchGedeeld(wereld, 7, batch);

        const exactEvals = evalueerDealCanoniek(dealVoorDds, {
          preferWasm: false,
          allowTsFallback: true,
          maxNodes: basisMaxNodes,
        });

        if (exactEvals) {
          verwerkCanoniekeEvaluaties(exactEvals, gewicht, batch, !wereldGeteld);
          wereldGeteld = true;
        } else if (b === 0) {
          break;
        }
      }

      if (!wereldGeteld) {
        ongelosteWereldIndices.push(w);
      }

      if (!wereldGeteld && info.remTricks >= 8 && geëvalueerdeWerelden === 0 && w >= 2) {
        break;
      }
    }

    const gewenstMinimumWerelden = Math.min(werelden.length, 3);
    if (geëvalueerdeWerelden < gewenstMinimumWerelden && werelden.length > 0) {
      const kandidaatIndices: number[] = [...ongelosteWereldIndices];
      for (let i = 0; i < werelden.length && kandidaatIndices.length < 4; i++) {
        if (!kandidaatIndices.includes(i) && (ongelosteWereldIndices.includes(i) || i > 2)) {
          kandidaatIndices.push(i);
        }
      }
      const vervolgIndices =
        geëvalueerdeWerelden === 0
          ? werelden.slice(0, 4).map((_, idx) => idx)
          : kandidaatIndices.slice(0, 4);
      const totaalVervolgNodePlafond = 200_000;
      const vervolgTijdPlafondMs = Number.isFinite(maxTijdMs)
        ? Math.max(maxTijdMs, 65)
        : Infinity;
      let verbruikteVervolgNodes = 0;
      let deal7Mislukt = false;
      const batches6 = bouwBatches(6);

      for (let wi = 0; wi < vervolgIndices.length; wi++) {
        if (geëvalueerdeWerelden >= 4) break;
        if (
          verbruikteVervolgNodes >= totaalVervolgNodePlafond ||
          (Number.isFinite(vervolgTijdPlafondMs) &&
            wi >= 1 &&
            geëvalueerdeWerelden > 0 &&
            performance.now() - t0 > vervolgTijdPlafondMs)
        ) {
          break;
        }

        const w = vervolgIndices[wi];
        const wereld = werelden[w];
        const gewicht = berekenWereldGewicht(wereld, context);

        let wereldGeteld = false;

        if (!deal7Mislukt || info.remTricks <= 6) {
          for (let b = 0; b < basisBatches.length; b++) {
            const batch = basisBatches[b];
            const deal7 = maakBatchGedeeld(wereld, 7, batch);
            const restBudget7 = Math.min(
              30_000,
              totaalVervolgNodePlafond - verbruikteVervolgNodes
            );
            if (restBudget7 < 10_000) break;
            const exactEvals7 = evalueerDealCanoniek(deal7, {
              preferWasm: false,
              allowTsFallback: true,
              maxNodes: restBudget7,
            });
            verbruikteVervolgNodes += restBudget7;
            if (exactEvals7) {
              verwerkCanoniekeEvaluaties(exactEvals7, gewicht, batch, !wereldGeteld);
              wereldGeteld = true;
            } else {
              if (b === 0 && info.remTricks > 6) {
                deal7Mislukt = true;
              }
              break;
            }
          }
        }

        if (!wereldGeteld && info.remTricks > 6) {
          for (let b = 0; b < batches6.length; b++) {
            const batch = batches6[b];
            const deal6 = maakBatchGedeeld(wereld, 6, batch);
            const restBudget6 = Math.min(
              20_000,
              totaalVervolgNodePlafond - verbruikteVervolgNodes
            );
            if (restBudget6 < 8_000) break;
            const exactEvals6 = evalueerDealCanoniek(deal6, {
              preferWasm: false,
              allowTsFallback: true,
              maxNodes: restBudget6,
            });
            verbruikteVervolgNodes += restBudget6;
            if (exactEvals6) {
              verwerkCanoniekeEvaluaties(exactEvals6, gewicht, batch, !wereldGeteld);
              wereldGeteld = true;
            } else if (b === 0) {
              break;
            }
          }
        }
      }
    }
  }

  const globaleDeler = totaalGewicht > 0 ? totaalGewicht : 1;

  const kandidaten: PimcKandidaatScore[] = [];
  for (const gr of groepen) {
    const repKey = kaartSleutel(gr.representant);
    const repGewicht = gewogenGewichtPerRep.get(repKey) ?? 0;
    const isOpgelost = repGewicht > 0;
    const deler = isOpgelost ? repGewicht : globaleDeler;
    const verwachteSlagen = isOpgelost
      ? Math.round(((gewogenSlagenSom.get(repKey) ?? 0) / deler) * 100) / 100
      : 0;
    const kansContract = isOpgelost
      ? Math.round(((gewogenContractSom.get(repKey) ?? 0) / deler) * 1000) / 1000
      : 0;
    const evaluatieStatus: CanonicalDdsStatus = isOpgelost ? 'exact' : 'incomplete';

    for (const kaart of gr.groep) {
      kandidaten.push({
        kaart,
        cardString: formatCardToTraceString(kaart),
        verwachteSlagen,
        kansContract,
        equivalenteKaarten: gr.groep,
        evaluatieStatus,
      });
    }
  }

  const gesorteerd = [...kandidaten].sort((a, b) => {
    const aOpgelost = a.evaluatieStatus !== 'incomplete' ? 1 : 0;
    const bOpgelost = b.evaluatieStatus !== 'incomplete' ? 1 : 0;
    if (aOpgelost !== bOpgelost) {
      return bOpgelost - aOpgelost;
    }
    if (scoreVorm === 'imp') {
      if (Math.abs(b.kansContract - a.kansContract) > 0.015) {
        return b.kansContract - a.kansContract;
      }
    }
    if (Math.abs(b.verwachteSlagen - a.verwachteSlagen) > 0.005) {
      return b.verwachteSlagen - a.verwachteSlagen;
    }
    return b.kansContract - a.kansContract;
  });

  let beste = gesorteerd[0] ?? {
    kaart: legaleKaarten[0],
    cardString: formatCardToTraceString(legaleKaarten[0]),
    verwachteSlagen: 0,
    kansContract: 0,
    equivalenteKaarten: [legaleKaarten[0]],
    evaluatieStatus: 'incomplete' as CanonicalDdsStatus,
  };

  let tactischeRegelId: TactischeRegelId | undefined;
  let tactischeReden: Required<MeertaligeBiedTekst> | undefined;
  if (
    gesorteerd.length >= 2 &&
    effTactischeOpties?.actief !== false
  ) {
    const verdelingVoorTieBreak = berekenUitgeteldeVerdeling(context);
    const tieBreak = kiesTactischeTieBreakerVoorPimc(
      gesorteerd,
      context,
      verdelingVoorTieBreak,
      effTactischeOpties,
      scoreVorm
    );
    beste = tieBreak.gekozen;
    if (tieBreak.toegepasteRegelId) {
      tactischeRegelId = tieBreak.toegepasteRegelId;
      tactischeReden = tieBreak.reden;
    }
  }

  const overallStatus: CanonicalDdsStatus =
    geëvalueerdeWerelden > 0 ? 'exact' : 'incomplete';
  const duurMs = Math.round((performance.now() - t0) * 100) / 100;
  const kansPct = Math.round(beste.kansContract * 100);
  const slagenStr = beste.verwachteSlagen.toFixed(2);
  const nWerelden = Math.max(1, geëvalueerdeWerelden);

  const uitleg: Required<MeertaligeBiedTekst> = {
    nl: `PIMC Monte Carlo (${nWerelden} werelden, ${scoreVorm.toUpperCase()}): ${beste.cardString} geeft ${slagenStr} verwachte slagen (${kansPct}% kans op doel) met Vacant Places & Restricted Choice.${tactischeReden ? ` ${tactischeReden.nl}` : ''}`,
    en: `PIMC Monte Carlo (${nWerelden} worlds, ${scoreVorm.toUpperCase()}): ${beste.cardString} yields ${slagenStr} expected tricks (${kansPct}% target probability) using Vacant Places & Restricted Choice.${tactischeReden ? ` ${tactischeReden.en}` : ''}`,
    fr: `PIMC Monte Carlo (${nWerelden} mondes, ${scoreVorm.toUpperCase()}) : ${beste.cardString} donne ${slagenStr} levées attendues (${kansPct}% de réussite) avec Places Vacantes & Choix Restreint.${tactischeReden ? ` ${tactischeReden.fr}` : ''}`,
  };

  const resultaat: PimcEvaluatieResultaat = {
    aanbevolenKaart: beste.kaart,
    kandidaten,
    aantalWerelden: nWerelden,
    duurMs,
    scoreVorm,
    uitleg,
    uitlegTekst: uitleg[taal] ?? uitleg.nl,
    status: overallStatus,
    ddsBron: geëvalueerdeWerelden > 0 ? gebruikteBron : 'ts-incomplete',
    ...(tactischeRegelId ? { tactischeRegelId } : {}),
    ...(tactischeReden ? { tactischeReden } : {}),
  };

  if (pimcEvaluatieCache.size >= PIMC_CACHE_MAX_ENTRIES) {
    const oudsteSleutel = pimcEvaluatieCache.keys().next().value;
    if (oudsteSleutel !== undefined) {
      pimcEvaluatieCache.delete(oudsteSleutel);
    }
  }
  pimcEvaluatieCache.set(cacheSleutel, kloonPimcResultaat(resultaat));

  return resultaat;
}

/**
 * Berekent de verwachte slagopbrengst voor een specifieke kandidaat-kaart via DDS.
 */
export async function evalueerKaartMetDds(
  kandidaat: Kaart,
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<number> {
  if (opties?.kandidaatEvaluator) {
    return await opties.kandidaatEvaluator(kandidaat, context);
  }

  let dealToEval: Deal | undefined;
  if (opties?.kandidaatDealMapper) {
    dealToEval = await opties.kandidaatDealMapper(kandidaat, context);
  } else if (context.deal) {
    dealToEval = context.deal;
  }

  if (!dealToEval) {
    throw new Error('Geen deal beschikbaar om DDS-evaluatie uit te voeren.');
  }

  const troefDenom: Denominatie = context.troef ?? 'sans_atout';
  const ddsResultaat = await berekenDDS(dealToEval, troefDenom);

  const positie: Speler = context.positie ?? 'north';
  const isNoordZuid = positie === 'north' || positie === 'south';

  return isNoordZuid
    ? ddsResultaat.maxSlagenPartij.ns
    : ddsResultaat.maxSlagenPartij.ew;
}

/**
 * Evalueert alle legale kandidaatkaarten met de DDS en retourneert per kandidaat
 * het verwachte aantal slagen en welke kaart(en) DDS-optimaal zijn.
 */
export async function evalueerKandidatenMetDds(
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<DdsKandidatenEvaluatieResultaat | undefined> {
  const { legaleKaarten } = context;

  const drempel = opties?.minimaleOpties ?? 2;
  if (!legaleKaarten || legaleKaarten.length < drempel) {
    return undefined;
  }

  const hasCustomOpties = Boolean(opties?.kandidaatEvaluator || opties?.kandidaatDealMapper);
  if (!hasCustomOpties && !isVolledige52KaartDeal(context.deal)) {
    return undefined;
  }

  try {
    const rawEntries: Array<{ kaart: Kaart; expectedTricks: number }> = [];

    if (!hasCustomOpties && isVolledige52KaartDeal(context.deal) && context.positie) {
      const troefDenom: Denominatie = context.troef ?? 'sans_atout';
      const huidigeSlag = bouwHuidigeSlagVoorDds(context);
      const leadKleur = context.huidigeSlag[0]?.kleur ?? null;

      const handEval = evalueerSpeelbareKaartenMetDds({
        deal: context.deal,
        troef: troefDenom,
        spelerAanZet: context.positie,
        leadKleur,
        huidigeSlag,
      });

      for (const kandidaat of legaleKaarten) {
        const match = handEval.evaluaties.find(
          (ev) => ev.kaart.kleur === kandidaat.kleur && ev.kaart.rang === kandidaat.rang
        );
        rawEntries.push({
          kaart: kandidaat,
          expectedTricks: match ? match.slagen : handEval.basisSlagen,
        });
      }
    } else {
      for (const kandidaat of legaleKaarten) {
        const slagen = await evalueerKaartMetDds(kandidaat, context, opties);
        rawEntries.push({ kaart: kandidaat, expectedTricks: slagen });
      }
    }

    if (rawEntries.length === 0) {
      return undefined;
    }

    const maxSlagen = Math.max(...rawEntries.map((e) => e.expectedTricks));
    const evaluaties: DdsKandidaatEvaluatie[] = rawEntries.map((entry) => ({
      kaart: entry.kaart,
      cardString: formatCardToTraceString(entry.kaart),
      expectedTricks: entry.expectedTricks,
      isOptimal: entry.expectedTricks === maxSlagen,
    }));

    const optimaleEvaluaties = evaluaties.filter((e) => e.isOptimal);

    return {
      optimaleKaarten: optimaleEvaluaties.map((e) => e.kaart),
      optimaleCardStrings: optimaleEvaluaties.map((e) => e.cardString),
      maxSlagen,
      evaluaties,
    };
  } catch {
    return undefined;
  }
}

/**
 * Laag 3 Analytische Kiezer:
 * - Met custom `kandidaatEvaluator` of `kandidaatDealMapper` (test-hooks): evalueert via de opgegeven hook.
 * - Anders: gebruikt eerlijke PIMC-simulatie (`evalueerMetPimc`) ZONDER in de verborgen handen van `context.deal`
 *   te gluren, en laat op de directe openingsuitkomst (slag 1, kaart 1) de systeemgebonden uitkomstregels
 *   uit Sessie 228 voorgaan.
 */
export async function ddsAnalytischeKiezer(
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<Kaart | undefined> {
  const { legaleKaarten } = context;

  // Slimme drempel 1: Bij 0 of 1 opties is er geen afweging nodig (Laag 1 handelt dit sneller af)
  const drempel = opties?.minimaleOpties ?? 2;
  if (!legaleKaarten || legaleKaarten.length < drempel) {
    return undefined;
  }

  const hasCustomHook = Boolean(
    opties?.kandidaatEvaluator || opties?.kandidaatDealMapper
  );

  // Slimme drempel 2: Als er geen deal, dummy of custom evaluator voorhanden is, geruisloos terugvallen op Laag 2
  if (
    !hasCustomHook &&
    !context.deal &&
    (!context.dummy || context.dummy.length === 0)
  ) {
    return undefined;
  }

  try {
    if (hasCustomHook) {
      let besteKaart: Kaart | undefined;
      let hoogsteSlagen = -1;

      for (const kandidaat of legaleKaarten) {
        const slagen = await evalueerKaartMetDds(kandidaat, context, opties);

        if (slagen > hoogsteSlagen) {
          hoogsteSlagen = slagen;
          besteKaart = kandidaat;
        }
      }

      return besteKaart;
    }

    // Directe openingsslag (slag 1, kaart 1): behoud de systeemgebonden uitkomstregels uit Sessie 228
    const trickNumber =
      context.trickNumber ?? ((context.gespeeldeSlagen?.length ?? 0) + 1);
    if (trickNumber === 1 && context.huidigeSlag.length === 0) {
      const role = inferPlayRole(
        context.positie,
        context.leiderPositie,
        context.dummyPositie,
        1
      );
      if (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO') {
        return undefined;
      }
    }

    // Eerlijke PIMC-evaluatie (gluurt nooit in verborgen handen van context.deal)
    const isTestEnv =
      typeof process !== 'undefined' &&
      Boolean(process.env.VITEST || process.env.NODE_ENV === 'test');
    const budget = losEffectiefPimcBudgetOp(
      'hoofd',
      {
        aantalWerelden: opties?.aantalWerelden,
        maxTijdMs: opties?.maxTijdMs,
        profiel: opties?.rekenBudgetProfiel,
      },
      { isTestEnv }
    );
    const pimcRes = evalueerMetPimc(context, {
      scoreVorm: opties?.scoreVorm ?? 'imp',
      aantalWerelden: budget.aantalWerelden,
      maxTijdMs: budget.maxTijdMs,
      rekenBudgetProfiel: budget.profiel,
      tactischeOpties: opties?.tactischeOpties ?? context.tactischeOpties,
    });
    return pimcRes.aanbevolenKaart;
  } catch {
    // Transparante fallback (Punt 1): bij fouten in de solver direct geruisloos terugvallen
    return undefined;
  }
}
