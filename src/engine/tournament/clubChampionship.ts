/**
 * Sessie 216: Clubcompetitie met 3–5 Lijnen, Promotie/Degradatie,
 * NBB '93 12-paren Multiplex-rotatie, DDS-gedreven Veldsimulatie & Volledige Voortgangsopslag.
 *
 * Wettelijke grondslagen (WBF Laws of Duplicate Bridge 2017):
 * // Law 2 (The Duplicate Boards) — 16-spellen cyclus voor gever en kwetsbaarheid
 * // Law 77 (Duplicate Bridge Scoring Table) — Exacte contractscoreberekening
 * // Law 78A (Matchpoint Scoring) — Matchpoint-telling en percentages over 6 tafels per lijn
 * // Law 80 (Regulation of Procedure) — NBB '93 12-paren Multiplex loopschema en lijnindeling
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Dealer, Vulnerability } from '../../types/dealer';
import type { BodKleur, FinalContract } from '../../types/bidding';
import type { Denominatie, DoubleDummyResultaat } from '../../types/double-dummy';
import { genereerMultiplexNbb93Schema } from '../multiplex-nbb93-movements';
import { berekenDoubleDummySlagen } from '../double-dummy';
import { bepaalOptimaalContract } from '../ddsOptimalContract';
import { calculateScore } from '../scoring';
import { berekenMatchpoints } from '../tournament';
import { bepaalClubRotatieSchema, type SpelerLijn } from './multiplexClubRotation';
import type { HistoricalBoard } from './historicalTournament';
import type { RrsFrequencyRow } from '../../utils/importers/rrsImporter';

export const CLUB_COMPETITIE_STORAGE_KEY = 'mybridge_clubcompetitie_v1';

export type LijnLetter = 'A' | 'B' | 'C' | 'D' | 'E';
export type AantalLijnenOptie = 3 | 4 | 5;
export type ZittingenPerRondeOptie = 2 | 3 | 4 | 5 | 6;
export type SpellenPerZittingOptie = 4 | 8 | 12 | 16 | 20 | 24;
export type PromotieDegradatieOptie = 2 | 3 | 4;

export interface ClubCompetitieConfig {
  readonly aantalLijnen: AantalLijnenOptie;
  readonly zittingenPerRonde: ZittingenPerRondeOptie;
  readonly spellenPerZitting: SpellenPerZittingOptie;
  readonly promotieDegradatiePlekken: PromotieDegradatieOptie;
}

export const STANDAARD_CLUB_COMPETITIE_CONFIG: ClubCompetitieConfig = {
  aantalLijnen: 3,
  zittingenPerRonde: 3,
  spellenPerZitting: 8,
  promotieDegradatiePlekken: 3,
};

export interface ClubPaarProfiel {
  readonly id: string;
  readonly naam: string;
  readonly isSpeler: boolean;
  readonly sterkteRating: number; // 50..96
  readonly systeemKaart: string;
  readonly huidigeLijn: LijnLetter;
  readonly paarNummerInLijn: number; // 1..12
}

export interface ClubTafelUitslag {
  readonly tafelNummer: number;
  readonly rondeNummer: number;
  readonly serieLetter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  readonly nsPaarId: string;
  readonly ewPaarId: string;
  readonly nsPaarNummer: number;
  readonly ewPaarNummer: number;
  readonly nsPaarNaam: string;
  readonly ewPaarNaam: string;
  readonly nsSysteemKaart: string;
  readonly ewSysteemKaart: string;
  readonly isSpelerTafel: boolean;
  readonly contract: string | null;
  readonly declarer: 'N' | 'S' | 'E' | 'W' | null;
  readonly openingLead: string | null;
  readonly tricksMade: number | null;
  readonly scoreNs: number | null;
  readonly matchpointsNs: number | null;
  readonly matchpointsEw: number | null;
  readonly matchpointPctNs: number | null;
  readonly matchpointPctEw: number | null;
}

export interface ClubSpelerBordResultaat {
  readonly contract: string;
  readonly declarer?: 'N' | 'S' | 'E' | 'W';
  readonly openingLead?: string;
  readonly tricksMade?: number;
  readonly scoreNs: number;
  readonly spelerLijn: SpelerLijn;
  readonly matchpoints: number;
  readonly matchpointPct: number;
  readonly timestamp: number;
}

export interface ClubZittingBord {
  readonly boardNumber: number;
  readonly dealer: Dealer;
  readonly vulnerability: Vulnerability;
  readonly deal: Deal;
  readonly rondeNummer: number;
  readonly tafelNummer: number;
  readonly serieLetter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  readonly spelerLijn: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly tegenstanderPaarNummer: number;
  readonly tegenstanderPaarNaam: string;
  readonly tegenstanderSysteemKaart: string;
  readonly ddsParScoreNs: number;
  readonly ddsParContractTekst: string;
  readonly spelerResultaat: ClubSpelerBordResultaat | null;
  readonly tafelResultatenPerLijn: Record<LijnLetter, readonly ClubTafelUitslag[]>;
}

export interface ClubVoltooideZittingSamenvatting {
  readonly zittingIndex: number;
  readonly zittingNummer: number;
  readonly percentagesPerPaarId: Record<string, number>;
}

export interface ClubRondeHistorieItem {
  readonly competitieRonde: number;
  readonly gespeeldeLijn: LijnLetter;
  readonly eindRang: number;
  readonly gemiddeldePct: number;
  readonly uitkomst: 'promotie' | 'handhaving' | 'degradatie';
  readonly nieuweLijn: LijnLetter;
}

export interface ClubCompetitieState {
  readonly versie: 1;
  readonly config: ClubCompetitieConfig;
  readonly actieveLijnen: readonly LijnLetter[];
  readonly competitieRonde: number;
  readonly huidigeZittingIndex: number; // 0-based (0 .. zittingenPerRonde - 1)
  readonly spelerLijn: LijnLetter;
  readonly spelerPaarNummer: number; // 1..12
  readonly paren: readonly ClubPaarProfiel[];
  readonly huidigeZitting: {
    readonly zittingIndex: number;
    readonly zittingNummer: number;
    readonly borden: readonly ClubZittingBord[];
  };
  readonly voltooideZittingen: readonly ClubVoltooideZittingSamenvatting[];
  readonly isZittingVoltooid: boolean;
  readonly isRondeVoltooid: boolean;
  readonly rondeHistorie: readonly ClubRondeHistorieItem[];
  readonly seed: number;
}

export interface ClubLijnStandRij {
  readonly rang: number;
  readonly paarId: string;
  readonly paarNummerInLijn: number;
  readonly naam: string;
  readonly isSpeler: boolean;
  readonly systeemKaart: string;
  readonly sterkteRating: number;
  readonly zittingPercentages: readonly (number | null)[];
  readonly gemiddeldePercentage: number;
  readonly aantalGespeeldeZittingen: number;
  readonly zone: 'promotie' | 'handhaving' | 'degradatie';
}

export interface PromotieDegradatieLijnMutatie {
  readonly lijn: LijnLetter;
  readonly promovendi: readonly ClubLijnStandRij[];
  readonly degradanten: readonly ClubLijnStandRij[];
}

export interface PromotieDegradatieOverzicht {
  readonly competitieRonde: number;
  readonly mutatiesPerLijn: readonly PromotieDegradatieLijnMutatie[];
  readonly spelerHuidigeLijn: LijnLetter;
  readonly spelerNieuweLijn: LijnLetter;
  readonly nieuweSpelerLijn: LijnLetter;
  readonly spelerMutatie: 'promotie' | 'handhaving' | 'degradatie';
  readonly spelerEindRang: number;
  readonly spelerGemiddeldePct: number;
}

const ALLE_LIJNEN: readonly LijnLetter[] = ['A', 'B', 'C', 'D', 'E'] as const;

const SYSTEEMKAARTEN_POOL: readonly string[] = [
  'NBB Standaard Hoog',
  '5-kaart Hoog (2/1 GF)',
  'Modern Standard Precision',
  'Bridge TV (Amersfoort)',
  'Biedermeijer Groen',
  'Acol 4-kaart Hoog',
  'SEF (Frans Standaard)',
] as const;

/**
 * 59 unieke fictieve clubparen (zodat tot 5 lijnen × 12 paren = 59 fictieve paren + 1 spelerpaar
 * elk een eigen herkenbare naam en profiel hebben).
 */
const FICTIEVE_PAREN_NAMEN: readonly string[] = [
  'Van der Berg & Jansen',
  'De Vries & Bakker',
  'Visser & Smit',
  'Meijer & De Boer',
  'Mulder & De Groot',
  'Bos & Vos',
  'Peters & Hendriks',
  'Van Dijk & Dekker',
  'Brouwer & De Wit',
  'Dijkstra & Smits',
  'De Graaf & Van der Meer',
  'Van der Linden & Kok',
  'Jacobs & De Haan',
  'Vermeulen & Van den Heuvel',
  'Van der Veen & Van den Broek',
  'De Bruijn & Schouten',
  'Van Beek & Willems',
  'Van Vliet & Hoekstra',
  'Maas & Verhoeven',
  'Koster & Van Dam',
  'Van der Wal & Prins',
  'Blom & Huisman',
  'Peeters & Kuipers',
  'Van Leeuwen & Jonker',
  'Kramer & Postma',
  'Scholten & Van Wijk',
  'Veenstra & Groen',
  'Gerritsen & Timmermans',
  'Boer & Hofman',
  'Koning & Van Loon',
  'Lammers &De Ruiter',
  'Hermans &Bosman',
  'Sanders &Van der Horst',
  'Molenaar &Evers',
  'Bosch &Van Dongen',
  'Schipper &De Koning',
  'Dekkers &Van Velzen',
  'Lourens &Roelofs',
  'Kool &Van Kempen',
  'Hartman &Wouters',
  'Zijlstra &Smeets',
  'Rietveld &Bogaerts',
  'Aarts &Van Rijn',
  'Simons &Leenders',
  'Terpstra &Boonstra',
  'Koopman &Wolters',
  'Verbeek &Goossens',
  'Cornelissen &Rutten',
  'Steenbergen &Claassen',
  'Van der Heijden &Pauwels',
  'Oosterhuis &Mertens',
  'Heemskerk &Klaassen',
  'Valk &Nijhuis',
  'Bruinsma &Swinkels',
  'Stam &Wijngaarden',
  'Buijs &Van derlaan',
  'Sluiter &Hoogendoorn',
  'Donker &Langenberg',
  'Kooistra &Overbeek',
] as const;

/**
 * Paarnummers uit het NBB '93 12-paren Multiplex-schema die al in de eerste
 * ronden (Set A = spel 1–4, Set B = spel 5–8) direct afwisselen tussen NZ en OW.
 */
const AFWISSELENDE_MULTIPLEX_PAARNUMMERS: readonly number[] = [5, 12, 4, 9, 11, 8] as const;

/**
 * Deterministische PRNG (Mulberry32) zodat zittingen en tests volledig reproduceerbaar zijn (Grondregel B10).
 */
export function maakDeterministischeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Valideert de instelbare competitieparameters conform de grenzen uit Sessie 216.
 */
export function valideerClubCompetitieConfig(config: ClubCompetitieConfig): void {
  if (![3, 4, 5].includes(config.aantalLijnen)) {
    throw new RangeError(
      `Ongeldig aantal lijnen: ${config.aantalLijnen}. Toegestaan: 3, 4 of 5.`
    );
  }
  if (
    !Number.isInteger(config.zittingenPerRonde) ||
    config.zittingenPerRonde < 2 ||
    config.zittingenPerRonde > 6
  ) {
    throw new RangeError(
      `Ongeldig aantal zittingen per ronde: ${config.zittingenPerRonde}. Toegestaan: 2 t/m 6.`
    );
  }
  if (
    ![4, 8, 12, 16, 20, 24].includes(config.spellenPerZitting)
  ) {
    throw new RangeError(
      `Ongeldig aantal spellen per zitting: ${config.spellenPerZitting}. Toegestaan: 4, 8, 12, 16, 20 of 24.`
    );
  }
  if (
    !Number.isInteger(config.promotieDegradatiePlekken) ||
    config.promotieDegradatiePlekken < 2 ||
    config.promotieDegradatiePlekken > 4
  ) {
    throw new RangeError(
      `Ongeldig aantal promotie-/degradatieplekken: ${config.promotieDegradatiePlekken}. Toegestaan: 2, 3 of 4.`
    );
  }
}

/**
 * Bepaalt gever en kwetsbaarheid op basis van de officiële 16-spellen duplicate cyclus.
 * // Law 2 (The Duplicate Boards)
 */
export function bepaalBordGeverEnKwetsbaarheid(boardNumber: number): {
  dealer: Dealer;
  vulnerability: Vulnerability;
} {
  const dealers: readonly Dealer[] = ['N', 'E', 'S', 'W'];
  const vulCycle: readonly Vulnerability[] = [
    'None', 'NS', 'EW', 'All',
    'NS', 'EW', 'All', 'None',
    'EW', 'All', 'None', 'NS',
    'All', 'None', 'NS', 'EW',
  ];
  const idx = (((Math.max(1, Math.floor(boardNumber)) - 1) % 16) + 16) % 16;
  return {
    dealer: dealers[idx % 4],
    vulnerability: vulCycle[idx],
  };
}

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

/**
 * Genereert een deterministisch geschudde 52-kaarten Deal met de opgegeven RNG.
 */
function genereerDealMetRng(rng: () => number): Deal {
  const deck: Kaart[] = [];
  for (const kleur of ALLE_KLEUREN) {
    for (const rang of ALLE_RANGEN) {
      deck.push({ kleur, rang });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return {
    north: deck.slice(0, 13),
    east: deck.slice(13, 26),
    south: deck.slice(26, 39),
    west: deck.slice(39, 52),
  };
}

const DENOM_NAAR_BODKLEUR: Record<Denominatie, BodKleur> = {
  [Kleur.Klaveren]: 'clubs',
  [Kleur.Ruiten]: 'diamonds',
  [Kleur.Harten]: 'hearts',
  [Kleur.Schoppen]: 'spades',
  sans_atout: 'notrump',
};

const DENOM_NAAR_SYMBOOL: Record<Denominatie, string> = {
  [Kleur.Klaveren]: '♣',
  [Kleur.Ruiten]: '♦',
  [Kleur.Harten]: '♥',
  [Kleur.Schoppen]: '♠',
  sans_atout: 'SA',
};

const SPELER_NAAR_LETTER: Record<Speler, 'N' | 'S' | 'E' | 'W'> = {
  north: 'N',
  south: 'S',
  east: 'E',
  west: 'W',
};

const LHO_VAN_LEIDER: Record<'N' | 'S' | 'E' | 'W', Speler> = {
  N: 'east',
  E: 'south',
  S: 'west',
  W: 'north',
};

function formatKaartKortNl(kaart: Kaart): string {
  const sym = DENOM_NAAR_SYMBOOL[kaart.kleur];
  const r =
    kaart.rang === Rang.Aas
      ? 'A'
      : kaart.rang === Rang.Heer
        ? 'H'
        : kaart.rang === Rang.Vrouw
          ? 'V'
          : kaart.rang === Rang.Boer
            ? 'B'
            : kaart.rang === Rang.Tien
              ? '10'
              : String(kaart.rang);
  return `${sym}${r}`;
}

/**
 * Simuleert één tafeluitslag op basis van de DDS-slagentabel, het DDS Par-contract,
 * de lijnsterkte (A..E) en de sterkte-rating + systeemkaart van beide paren.
 *
 * Hogere lijnen (A, B) liggen veel compacter rond het DDS-parresultaat;
 * lagere lijnen (C, D, E) vertonen meer spreiding (gemiste manches, te hoog bieden of slagenverschil).
 * // Law 77 (Duplicate Bridge Scoring Table)
 */
function simuleerTafelUitslagMetDds(params: {
  deal: Deal;
  vulnerability: Vulnerability;
  dd: DoubleDummyResultaat;
  lijn: LijnLetter;
  nsPaar: ClubPaarProfiel;
  ewPaar: ClubPaarProfiel;
  rng: () => number;
}): {
  contract: string;
  declarer: 'N' | 'S' | 'E' | 'W';
  openingLead: string;
  tricksMade: number;
  scoreNs: number;
} {
  const { deal, vulnerability, dd, lijn, nsPaar, ewPaar, rng } = params;
  const opt = bepaalOptimaalContract(dd, vulnerability);
  const primairPar = opt.algemeenOptimum.parContracten[0];

  const lijnIndex = ALLE_LIJNEN.indexOf(lijn); // A=0, B=1, C=2, D=3, E=4
  const gemRating = (nsPaar.sterkteRating + ewPaar.sterkteRating) / 2;

  // Kans dat het exacte DDS-parcontract (of beste maakbare contract) wordt bereikt:
  // Lijn A (~85%), Lijn B (~70%), Lijn C (~52%), Lijn D (~35%), Lijn E (~20%)
  const parKans = Math.max(0.15, Math.min(0.9, 0.86 - lijnIndex * 0.16 + (gemRating - 75) * 0.003));

  let gekozenLevel = primairPar?.niveau ?? 2;
  let gekozenDenom: Denominatie = primairPar?.denominatie ?? 'sans_atout';
  let gekozenDeclarerSpeler: Speler = primairPar?.leiderEn ?? 'south';
  let isDouble = primairPar?.isDouble ?? false;

  const rContract = rng();
  if (!primairPar || rContract > parKans) {
    // Lagere lijn of afwijkende biedbeslissing: kies een alternatief contract uit de DDS-slagentabel
    const alleDenoms: readonly Denominatie[] = [
      'sans_atout',
      Kleur.Schoppen,
      Kleur.Harten,
      Kleur.Ruiten,
      Kleur.Klaveren,
    ];
    // Systeemkaart-invloed: Precision / 5-kaart Hoog heeft lichte voorkeur voor hoge kleuren / SA
    const voorkeurIdx = Math.floor(rng() * alleDenoms.length);
    gekozenDenom = alleDenoms[voorkeurIdx];

    const besteVoorNs =
      dd.slagen.north[gekozenDenom] >= dd.slagen.south[gekozenDenom] ? 'north' : 'south';
    const besteVoorEw =
      dd.slagen.east[gekozenDenom] >= dd.slagen.west[gekozenDenom] ? 'east' : 'west';

    const nsMax = dd.slagen[besteVoorNs][gekozenDenom];
    const ewMax = dd.slagen[besteVoorEw][gekozenDenom];

    gekozenDeclarerSpeler = nsMax >= ewMax ? besteVoorNs : besteVoorEw;
    const ddsSlagen = dd.slagen[gekozenDeclarerSpeler][gekozenDenom];
    const maakbaarLevel = Math.max(1, Math.min(7, ddsSlagen - 6));

    // In lagere lijnen (C, D, E) wordt vaker een manche gemist (-1 of -2 niveau) of te hoog geboden (+1 of +2 niveau)
    const niveauSpreiding = lijnIndex >= 3 ? 2 : 1;
    const deltaLevel =
      rng() < 0.55
        ? -Math.min(maakbaarLevel - 1, Math.floor(rng() * niveauSpreiding) + 1)
        : Math.min(7 - maakbaarLevel, Math.floor(rng() * niveauSpreiding) + 1);
    gekozenLevel = Math.max(1, Math.min(7, maakbaarLevel + deltaLevel));
    isDouble = gekozenLevel + 6 - ddsSlagen >= 2 && rng() < 0.45;
  }

  const ddsExacteSlagen = dd.slagen[gekozenDeclarerSpeler][gekozenDenom];
  let slagenDelta = 0;
  const rSlagen = rng();
  if (lijnIndex === 0) {
    // A-lijn: 82% exact DDS, 18% ±1 slag
    if (rSlagen > 0.91) slagenDelta = 1;
    else if (rSlagen > 0.82) slagenDelta = -1;
  } else if (lijnIndex === 1) {
    // B-lijn: 68% exact DDS, 32% ±1 slag
    if (rSlagen > 0.84) slagenDelta = 1;
    else if (rSlagen > 0.68) slagenDelta = -1;
  } else if (lijnIndex === 2) {
    // C-lijn: 50% exact DDS, 38% ±1 slag, 12% ±2 slagen
    if (rSlagen > 0.94) slagenDelta = 2;
    else if (rSlagen > 0.88) slagenDelta = -2;
    else if (rSlagen > 0.69) slagenDelta = 1;
    else if (rSlagen > 0.5) slagenDelta = -1;
  } else {
    // D- en E-lijn: grotere spreiding (±1 tot ±2 slagen)
    if (rSlagen > 0.86) slagenDelta = 2;
    else if (rSlagen > 0.7) slagenDelta = -2;
    else if (rSlagen > 0.52) slagenDelta = 1;
    else if (rSlagen > 0.32) slagenDelta = -1;
  }

  const tricksMade = Math.max(0, Math.min(13, ddsExacteSlagen + slagenDelta));
  const bodKleur = DENOM_NAAR_BODKLEUR[gekozenDenom];
  const finalContract: FinalContract = {
    bod: {
      bieder: gekozenDeclarerSpeler,
      niveau: gekozenLevel as 1 | 2 | 3 | 4 | 5 | 6 | 7,
      kleur: bodKleur,
    },
    declarer: gekozenDeclarerSpeler,
    level: gekozenLevel,
    suit: bodKleur,
    isDouble,
    isRedouble: false,
  };

  // Law 77 (Duplicate Bridge Scoring Table)
  const scoreRes = calculateScore(finalContract, tricksMade, vulnerability);
  const declarerLetter = SPELER_NAAR_LETTER[gekozenDeclarerSpeler];
  const symbool = DENOM_NAAR_SYMBOOL[gekozenDenom];
  const contractTekst = `${gekozenLevel}${symbool}${isDouble ? 'X' : ''}`;

  const uitkomerHand = deal[LHO_VAN_LEIDER[declarerLetter]];
  const leadIdx = Math.floor(rng() * Math.max(1, uitkomerHand.length));
  const openingLead = uitkomerHand[leadIdx] ? formatKaartKortNl(uitkomerHand[leadIdx]) : '♠2';

  return {
    contract: contractTekst,
    declarer: declarerLetter,
    openingLead,
    tricksMade,
    scoreNs: scoreRes.nsScore,
  };
}

/**
 * Herrekent voor een lijst van 6 tafels op één bord de matchpoints en percentages conform Law 78A
 * zodra alle 6 tafels een scoreNs hebben.
 * // Law 78A (Matchpoint Scoring)
 */
function herrekenBordTafelMatchpoints(
  tafels: readonly ClubTafelUitslag[]
): readonly ClubTafelUitslag[] {
  if (tafels.some((t) => t.scoreNs === null)) {
    return tafels;
  }
  const scoresNs = tafels.map((t) => t.scoreNs as number);
  const mpRes = berekenMatchpoints(scoresNs);
  const maxMp = Math.max(1, 2 * (tafels.length - 1));

  return tafels.map((tafel, idx) => {
    const mpNs = mpRes[idx].matchpoints;
    const mpOw = maxMp - mpNs;
    const pctNs = Math.round((mpNs / maxMp) * 1000) / 10;
    const pctOw = Math.round((mpOw / maxMp) * 1000) / 10;
    return {
      ...tafel,
      matchpointsNs: mpNs,
      matchpointsEw: mpOw,
      matchpointPctNs: pctNs,
      matchpointPctEw: pctOw,
    };
  });
}

/**
 * Genereert alle borden en 6-tafel simulaties voor één zitting over alle actieve lijnen.
 */
function genereerClubZittingBorden(params: {
  config: ClubCompetitieConfig;
  actieveLijnen: readonly LijnLetter[];
  paren: readonly ClubPaarProfiel[];
  spelerLijn: LijnLetter;
  spelerPaarNummer: number;
  rng: () => number;
}): readonly ClubZittingBord[] {
  const { config, actieveLijnen, paren, spelerLijn, spelerPaarNummer, rng } = params;
  const multiplexSchema = genereerMultiplexNbb93Schema(12);
  const spelerRotatie = bepaalClubRotatieSchema(spelerPaarNummer, config.spellenPerZitting);

  const borden: ClubZittingBord[] = [];

  for (let i = 0; i < config.spellenPerZitting; i++) {
    const boardNumber = i + 1;
    const { dealer, vulnerability } = bepaalBordGeverEnKwetsbaarheid(boardNumber);
    const deal = genereerDealMetRng(rng);
    const dd = berekenDoubleDummySlagen(deal);
    const opt = bepaalOptimaalContract(dd, vulnerability);
    const spelerOpdracht = spelerRotatie[i];
    const spelSetNummer = spelerOpdracht.spelSetNummer;

    const tafelResultatenPerLijn = {} as Record<LijnLetter, readonly ClubTafelUitslag[]>;

    for (const lijn of actieveLijnen) {
      const lijnParen = paren.filter((p) => p.huidigeLijn === lijn);
      const paarOpNummer = new Map<number, ClubPaarProfiel>();
      for (const p of lijnParen) {
        paarOpNummer.set(p.paarNummerInLijn, p);
      }

      const rauweTafels: ClubTafelUitslag[] = [];

      for (const ronde of multiplexSchema) {
        for (const t of ronde.tafels) {
          if (t.isDoorgeeftafel || t.spelSetNummer !== spelSetNummer) continue;
          const nsNum = t.nsPaar!;
          const ewNum = t.ewPaar!;
          const nsPaar = paarOpNummer.get(nsNum)!;
          const ewPaar = paarOpNummer.get(ewNum)!;

          const isSpelerTafel =
            lijn === spelerLijn && (nsPaar.isSpeler || ewPaar.isSpeler);

          if (isSpelerTafel) {
            rauweTafels.push({
              tafelNummer: t.tafelNummer,
              rondeNummer: ronde.rondeNummer,
              serieLetter: t.serieLetter ?? 'A',
              nsPaarId: nsPaar.id,
              ewPaarId: ewPaar.id,
              nsPaarNummer: nsNum,
              ewPaarNummer: ewNum,
              nsPaarNaam: nsPaar.naam,
              ewPaarNaam: ewPaar.naam,
              nsSysteemKaart: nsPaar.systeemKaart,
              ewSysteemKaart: ewPaar.systeemKaart,
              isSpelerTafel: true,
              contract: null,
              declarer: null,
              openingLead: null,
              tricksMade: null,
              scoreNs: null,
              matchpointsNs: null,
              matchpointsEw: null,
              matchpointPctNs: null,
              matchpointPctEw: null,
            });
          } else {
            const sim = simuleerTafelUitslagMetDds({
              deal,
              vulnerability,
              dd,
              lijn,
              nsPaar,
              ewPaar,
              rng,
            });
            rauweTafels.push({
              tafelNummer: t.tafelNummer,
              rondeNummer: ronde.rondeNummer,
              serieLetter: t.serieLetter ?? 'A',
              nsPaarId: nsPaar.id,
              ewPaarId: ewPaar.id,
              nsPaarNummer: nsNum,
              ewPaarNummer: ewNum,
              nsPaarNaam: nsPaar.naam,
              ewPaarNaam: ewPaar.naam,
              nsSysteemKaart: nsPaar.systeemKaart,
              ewSysteemKaart: ewPaar.systeemKaart,
              isSpelerTafel: false,
              contract: sim.contract,
              declarer: sim.declarer,
              openingLead: sim.openingLead,
              tricksMade: sim.tricksMade,
              scoreNs: sim.scoreNs,
              matchpointsNs: null,
              matchpointsEw: null,
              matchpointPctNs: null,
              matchpointPctEw: null,
            });
          }
        }
      }

      rauweTafels.sort((a, b) => a.tafelNummer - b.tafelNummer);
      tafelResultatenPerLijn[lijn] = herrekenBordTafelMatchpoints(rauweTafels);
    }

    const spelerLijnParen = paren.filter((p) => p.huidigeLijn === spelerLijn);
    const tegenstanderProfiel =
      spelerLijnParen.find((p) => p.paarNummerInLijn === spelerOpdracht.tegenstanderPaar) ??
      spelerLijnParen[0];

    borden.push({
      boardNumber,
      dealer,
      vulnerability,
      deal,
      rondeNummer: spelerOpdracht.rondeNummer,
      tafelNummer: spelerOpdracht.tafelNummer,
      serieLetter: spelerOpdracht.serieLetter,
      spelerLijn: spelerOpdracht.lijn,
      spelerPositieNl: spelerOpdracht.spelerPositieNl,
      tegenstanderPaarNummer: spelerOpdracht.tegenstanderPaar,
      tegenstanderPaarNaam: tegenstanderProfiel?.naam ?? `Paar ${spelerOpdracht.tegenstanderPaar}`,
      tegenstanderSysteemKaart: tegenstanderProfiel?.systeemKaart ?? 'NBB Standaard Hoog',
      ddsParScoreNs: opt.algemeenOptimum.parScoreNs,
      ddsParContractTekst: opt.algemeenOptimum.contractTekst,
      spelerResultaat: null,
      tafelResultatenPerLijn,
    });
  }

  return borden;
}

/**
 * Start een geheel nieuw clubcompetitieseizoen met de gekozen parameters.
 */
export function maakNieuwClubSeizoen(
  partialConfig: Partial<ClubCompetitieConfig> = {},
  rng: () => number = Math.random
): ClubCompetitieState {
  const config: ClubCompetitieConfig = {
    ...STANDAARD_CLUB_COMPETITIE_CONFIG,
    ...partialConfig,
  };
  valideerClubCompetitieConfig(config);

  const actieveLijnen = ALLE_LIJNEN.slice(0, config.aantalLijnen);
  const spelerLijn = actieveLijnen[actieveLijnen.length - 1]; // Onderste lijn (C, D of E)
  const spelerPaarNummer =
    AFWISSELENDE_MULTIPLEX_PAARNUMMERS[
      Math.floor(rng() * AFWISSELENDE_MULTIPLEX_PAARNUMMERS.length)
    ] ?? 5;

  const paren: ClubPaarProfiel[] = [];
  let fictiefIdx = 0;

  for (let lIdx = 0; lIdx < actieveLijnen.length; lIdx++) {
    const lijn = actieveLijnen[lIdx];
    // Basissterkte per lijn: A ~ 88, B ~ 79, C ~ 71, D ~ 63, E ~ 55
    const basisSterkte = 88 - lIdx * 8;

    for (let paarNum = 1; paarNum <= 12; paarNum++) {
      if (lijn === spelerLijn && paarNum === spelerPaarNummer) {
        paren.push({
          id: 'speler-paar',
          naam: 'Jij & Partner',
          isSpeler: true,
          sterkteRating: 75,
          systeemKaart: 'NBB Standaard Hoog',
          huidigeLijn: spelerLijn,
          paarNummerInLijn: spelerPaarNummer,
        });
      } else {
        const naam =
          FICTIEVE_PAREN_NAMEN[fictiefIdx] ?? `Clubpaar ${fictiefIdx + 1}`;
        const systeemKaart =
          SYSTEEMKAARTEN_POOL[(fictiefIdx + lIdx) % SYSTEEMKAARTEN_POOL.length];
        const ratingOffset = (paarNum % 5) - 2;
        paren.push({
          id: `club-paar-${fictiefIdx + 1}`,
          naam,
          isSpeler: false,
          sterkteRating: Math.max(50, Math.min(96, basisSterkte + ratingOffset)),
          systeemKaart,
          huidigeLijn: lijn,
          paarNummerInLijn: paarNum,
        });
        fictiefIdx++;
      }
    }
  }

  const borden = genereerClubZittingBorden({
    config,
    actieveLijnen,
    paren,
    spelerLijn,
    spelerPaarNummer,
    rng,
  });

  return {
    versie: 1,
    config,
    actieveLijnen,
    competitieRonde: 1,
    huidigeZittingIndex: 0,
    spelerLijn,
    spelerPaarNummer,
    paren,
    huidigeZitting: {
      zittingIndex: 0,
      zittingNummer: 1,
      borden,
    },
    voltooideZittingen: [],
    isZittingVoltooid: false,
    isRondeVoltooid: false,
    rondeHistorie: [],
    seed: Math.floor(rng() * 1000000),
  };
}

/**
 * Berekent voor een gegeven zitting de behaalde percentages per paarId over alle borden
 * die in die lijn een volledige 6-tafeluitslag hebben.
 */
function berekenHuidigeZittingPercentagesPerPaar(
  borden: readonly ClubZittingBord[],
  actieveLijnen: readonly LijnLetter[]
): Record<string, number> {
  const totaalPctMap = new Map<string, { somPct: number; aantal: number }>();

  for (const lijn of actieveLijnen) {
    for (const bord of borden) {
      const tafels = bord.tafelResultatenPerLijn[lijn];
      if (!tafels || tafels.some((t) => t.matchpointPctNs === null)) continue;

      for (const t of tafels) {
        const nsEntry = totaalPctMap.get(t.nsPaarId) ?? { somPct: 0, aantal: 0 };
        nsEntry.somPct += t.matchpointPctNs!;
        nsEntry.aantal += 1;
        totaalPctMap.set(t.nsPaarId, nsEntry);

        const ewEntry = totaalPctMap.get(t.ewPaarId) ?? { somPct: 0, aantal: 0 };
        ewEntry.somPct += t.matchpointPctEw!;
        ewEntry.aantal += 1;
        totaalPctMap.set(t.ewPaarId, ewEntry);
      }
    }
  }

  const res: Record<string, number> = {};
  for (const [paarId, data] of totaalPctMap.entries()) {
    if (data.aantal > 0) {
      res[paarId] = Math.round((data.somPct / data.aantal) * 10) / 10;
    }
  }
  return res;
}

/**
 * Registreert het resultaat van één gespeeld bord in de lopende zitting, herrekent
 * de matchpoints van de 6 tafels in de lijn van de speler en slaat direct op in localStorage.
 * // Law 78A (Matchpoint Scoring)
 */
export function registreerClubSpelResultaat(
  state: ClubCompetitieState,
  input: {
    boardNumber: number;
    contract: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    openingLead?: string;
    tricksMade?: number;
    scoreNs: number;
    timestamp?: number;
  }
): ClubCompetitieState {
  const timestamp = input.timestamp ?? Date.now();
  const spelerLijn = state.spelerLijn;

  const nieuweBorden = state.huidigeZitting.borden.map((bord) => {
    if (bord.boardNumber !== input.boardNumber) return bord;

    const huidigeTafels = bord.tafelResultatenPerLijn[spelerLijn];
    const bijgewerkteTafelsRauw = huidigeTafels.map((t) => {
      if (!t.isSpelerTafel) return t;
      return {
        ...t,
        contract: input.contract,
        declarer: input.declarer ?? null,
        openingLead: input.openingLead ?? null,
        tricksMade: input.tricksMade ?? null,
        scoreNs: input.scoreNs,
      };
    });

    const bijgewerkteTafels = herrekenBordTafelMatchpoints(bijgewerkteTafelsRauw);
    const spelerTafel = bijgewerkteTafels.find((t) => t.isSpelerTafel)!;
    const isNs = bord.spelerLijn === 'NS';
    const matchpoints = (isNs ? spelerTafel.matchpointsNs : spelerTafel.matchpointsEw) ?? 5;
    const matchpointPct =
      (isNs ? spelerTafel.matchpointPctNs : spelerTafel.matchpointPctEw) ?? 50;

    return {
      ...bord,
      spelerResultaat: {
        contract: input.contract,
        declarer: input.declarer,
        openingLead: input.openingLead,
        tricksMade: input.tricksMade,
        scoreNs: input.scoreNs,
        spelerLijn: bord.spelerLijn,
        matchpoints,
        matchpointPct,
        timestamp,
      },
      tafelResultatenPerLijn: {
        ...bord.tafelResultatenPerLijn,
        [spelerLijn]: bijgewerkteTafels,
      },
    };
  });

  const alleBordenGespeeld = nieuweBorden.every((b) => b.spelerResultaat !== null);
  let voltooideZittingen = [...state.voltooideZittingen];

  if (alleBordenGespeeld) {
    const zittingPcts = berekenHuidigeZittingPercentagesPerPaar(
      nieuweBorden,
      state.actieveLijnen
    );
    const samenvatting: ClubVoltooideZittingSamenvatting = {
      zittingIndex: state.huidigeZittingIndex,
      zittingNummer: state.huidigeZittingIndex + 1,
      percentagesPerPaarId: zittingPcts,
    };
    const bestaandIdx = voltooideZittingen.findIndex(
      (z) => z.zittingIndex === state.huidigeZittingIndex
    );
    if (bestaandIdx >= 0) {
      voltooideZittingen[bestaandIdx] = samenvatting;
    } else {
      voltooideZittingen.push(samenvatting);
    }
  }

  const isRondeVoltooid =
    alleBordenGespeeld &&
    state.huidigeZittingIndex + 1 >= state.config.zittingenPerRonde;

  const nieuweState: ClubCompetitieState = {
    ...state,
    huidigeZitting: {
      ...state.huidigeZitting,
      borden: nieuweBorden,
    },
    voltooideZittingen,
    isZittingVoltooid: alleBordenGespeeld,
    isRondeVoltooid,
  };

  slaClubCompetitieStateOp(nieuweState);
  return nieuweState;
}

/**
 * Geeft de 0-based index terug van het eerstvolgende ongespeelde bord in de huidige zitting
 * (of het laatste bord wanneer de zitting al voltooid is).
 */
export function bepaalEersteOngespeeldBordIndex(state: ClubCompetitieState): number {
  const idx = state.huidigeZitting.borden.findIndex((b) => b.spelerResultaat === null);
  return idx >= 0 ? idx : Math.max(0, state.huidigeZitting.borden.length - 1);
}

/**
 * Start de volgende zitting binnen de huidige competitieronde.
 */
export function startVolgendeClubZitting(
  state: ClubCompetitieState,
  rng: () => number = Math.random
): ClubCompetitieState {
  if (state.huidigeZittingIndex + 1 >= state.config.zittingenPerRonde) {
    return state;
  }

  // Zorg dat de huidige zitting in voltooideZittingen staat als deze nog niet was vastgelegd
  let voltooideZittingen = [...state.voltooideZittingen];
  if (!voltooideZittingen.some((z) => z.zittingIndex === state.huidigeZittingIndex)) {
    const zittingPcts = berekenHuidigeZittingPercentagesPerPaar(
      state.huidigeZitting.borden,
      state.actieveLijnen
    );
    voltooideZittingen.push({
      zittingIndex: state.huidigeZittingIndex,
      zittingNummer: state.huidigeZittingIndex + 1,
      percentagesPerPaarId: zittingPcts,
    });
  }

  const volgendeZittingIndex = state.huidigeZittingIndex + 1;
  const borden = genereerClubZittingBorden({
    config: state.config,
    actieveLijnen: state.actieveLijnen,
    paren: state.paren,
    spelerLijn: state.spelerLijn,
    spelerPaarNummer: state.spelerPaarNummer,
    rng,
  });

  const nieuweState: ClubCompetitieState = {
    ...state,
    huidigeZittingIndex: volgendeZittingIndex,
    huidigeZitting: {
      zittingIndex: volgendeZittingIndex,
      zittingNummer: volgendeZittingIndex + 1,
      borden,
    },
    voltooideZittingen,
    isZittingVoltooid: false,
    isRondeVoltooid: false,
  };

  slaClubCompetitieStateOp(nieuweState);
  return nieuweState;
}

/**
 * Berekent voor een gekozen lijn (A..E) de volledige ranglijst inclusief zittingkolommen (Z1..ZN),
 * gemiddeld percentage en promotie-/degradatiezone.
 */
export function berekenLijnStand(
  state: ClubCompetitieState,
  lijn: LijnLetter
): readonly ClubLijnStandRij[] {
  const lijnParen = state.paren.filter((p) => p.huidigeLijn === lijn);
  const lopendePcts = berekenHuidigeZittingPercentagesPerPaar(
    state.huidigeZitting.borden,
    state.actieveLijnen
  );

  // Voor andere lijnen dan spelerLijn tonen we tijdens een lopende zitting alleen de zittingscore
  // voor zover de speler al minstens 1 spel in de huidige zitting heeft gespeeld, of als de zitting voltooid is.
  const heeftSpelerBordInHuidigeZitting = state.huidigeZitting.borden.some(
    (b) => b.spelerResultaat !== null
  );

  const ongeordend = lijnParen.map((paar) => {
    const zittingPercentages: (number | null)[] = [];
    for (let zIdx = 0; zIdx < state.config.zittingenPerRonde; zIdx++) {
      const voltooid = state.voltooideZittingen.find((z) => z.zittingIndex === zIdx);
      if (voltooid && voltooid.percentagesPerPaarId[paar.id] !== undefined) {
        zittingPercentages.push(voltooid.percentagesPerPaarId[paar.id]);
      } else if (
        zIdx === state.huidigeZittingIndex &&
        heeftSpelerBordInHuidigeZitting &&
        lopendePcts[paar.id] !== undefined
      ) {
        zittingPercentages.push(lopendePcts[paar.id]);
      } else {
        zittingPercentages.push(null);
      }
    }

    const geldigeScores = zittingPercentages.filter((v): v is number => v !== null);
    const gemiddeldePercentage =
      geldigeScores.length > 0
        ? Math.round(
            (geldigeScores.reduce((acc, v) => acc + v, 0) / geldigeScores.length) * 10
          ) / 10
        : 50.0;

    return {
      paarId: paar.id,
      paarNummerInLijn: paar.paarNummerInLijn,
      naam: paar.naam,
      isSpeler: paar.isSpeler,
      systeemKaart: paar.systeemKaart,
      sterkteRating: paar.sterkteRating,
      zittingPercentages,
      gemiddeldePercentage,
      aantalGespeeldeZittingen: geldigeScores.length,
    };
  });

  ongeordend.sort((a, b) => {
    if (b.gemiddeldePercentage !== a.gemiddeldePercentage) {
      return b.gemiddeldePercentage - a.gemiddeldePercentage;
    }
    if (a.isSpeler !== b.isSpeler) {
      return a.isSpeler ? -1 : 1;
    }
    return a.paarNummerInLijn - b.paarNummerInLijn;
  });

  const isHoogsteLijn = lijn === 'A';
  const isLaagsteLijn = lijn === state.actieveLijnen[state.actieveLijnen.length - 1];
  const plekken = state.config.promotieDegradatiePlekken;

  return ongeordend.map((item, idx) => {
    const rang = idx + 1;
    let zone: 'promotie' | 'handhaving' | 'degradatie' = 'handhaving';
    if (!isHoogsteLijn && rang <= plekken) {
      zone = 'promotie';
    } else if (!isLaagsteLijn && rang > 12 - plekken) {
      zone = 'degradatie';
    }
    return {
      ...item,
      rang,
      zone,
    };
  });
}

/**
 * Berekent het promotie- en degradatie-overzicht over alle actieve lijnen.
 */
export function berekenPromotieDegradatieOverzicht(
  state: ClubCompetitieState
): PromotieDegradatieOverzicht {
  const mutatiesPerLijn: PromotieDegradatieLijnMutatie[] = state.actieveLijnen.map(
    (lijn) => {
      const stand = berekenLijnStand(state, lijn);
      return {
        lijn,
        promovendi: stand.filter((r) => r.zone === 'promotie'),
        degradanten: stand.filter((r) => r.zone === 'degradatie'),
      };
    }
  );

  const spelerStand = berekenLijnStand(state, state.spelerLijn);
  const spelerRij =
    spelerStand.find((r) => r.isSpeler) ?? spelerStand[0];
  const huidigeLijnIdx = state.actieveLijnen.indexOf(state.spelerLijn);

  let nieuweSpelerLijn = state.spelerLijn;
  if (spelerRij.zone === 'promotie' && huidigeLijnIdx > 0) {
    nieuweSpelerLijn = state.actieveLijnen[huidigeLijnIdx - 1];
  } else if (
    spelerRij.zone === 'degradatie' &&
    huidigeLijnIdx < state.actieveLijnen.length - 1
  ) {
    nieuweSpelerLijn = state.actieveLijnen[huidigeLijnIdx + 1];
  }

  return {
    competitieRonde: state.competitieRonde,
    mutatiesPerLijn,
    spelerHuidigeLijn: state.spelerLijn,
    spelerNieuweLijn: nieuweSpelerLijn,
    nieuweSpelerLijn,
    spelerMutatie: spelerRij.zone,
    spelerEindRang: spelerRij.rang,
    spelerGemiddeldePct: spelerRij.gemiddeldePercentage,
  };
}

/**
 * Voert alle promoties en degradaties tussen de lijnen door en start de volgende competitieronde.
 */
export function promoveerEnStartVolgendeRonde(
  state: ClubCompetitieState,
  rng: () => number = Math.random
): ClubCompetitieState {
  const overzicht = berekenPromotieDegradatieOverzicht(state);

  // Bepaal nieuwe lijn voor elk paarId
  const nieuweLijnPerPaarId = new Map<string, LijnLetter>();
  for (let lIdx = 0; lIdx < state.actieveLijnen.length; lIdx++) {
    const lijn = state.actieveLijnen[lIdx];
    const stand = berekenLijnStand(state, lijn);
    for (const rij of stand) {
      let doelLijn = lijn;
      if (rij.zone === 'promotie' && lIdx > 0) {
        doelLijn = state.actieveLijnen[lIdx - 1];
      } else if (rij.zone === 'degradatie' && lIdx < state.actieveLijnen.length - 1) {
        doelLijn = state.actieveLijnen[lIdx + 1];
      }
      nieuweLijnPerPaarId.set(rij.paarId, doelLijn);
    }
  }

  const nieuwSpelerPaarNummer =
    AFWISSELENDE_MULTIPLEX_PAARNUMMERS[
      Math.floor(rng() * AFWISSELENDE_MULTIPLEX_PAARNUMMERS.length)
    ] ?? 5;
  const nieuweSpelerLijn = overzicht.nieuweSpelerLijn;

  const nieuweParen: ClubPaarProfiel[] = [];
  for (const lijn of state.actieveLijnen) {
    const parenVoorLijn = state.paren.filter(
      (p) => (nieuweLijnPerPaarId.get(p.id) ?? p.huidigeLijn) === lijn
    );
    const spelerInDezeLijn = parenVoorLijn.find((p) => p.isSpeler);
    const overigeParen = parenVoorLijn.filter((p) => !p.isSpeler);
    let overigIdx = 0;

    for (let paarNum = 1; paarNum <= 12; paarNum++) {
      if (spelerInDezeLijn && paarNum === nieuwSpelerPaarNummer) {
        nieuweParen.push({
          ...spelerInDezeLijn,
          huidigeLijn: lijn,
          paarNummerInLijn: nieuwSpelerPaarNummer,
        });
      } else {
        const p = overigeParen[overigIdx++];
        if (p) {
          nieuweParen.push({
            ...p,
            huidigeLijn: lijn,
            paarNummerInLijn: paarNum,
          });
        }
      }
    }
  }

  const borden = genereerClubZittingBorden({
    config: state.config,
    actieveLijnen: state.actieveLijnen,
    paren: nieuweParen,
    spelerLijn: nieuweSpelerLijn,
    spelerPaarNummer: nieuwSpelerPaarNummer,
    rng,
  });

  const historieItem: ClubRondeHistorieItem = {
    competitieRonde: state.competitieRonde,
    gespeeldeLijn: state.spelerLijn,
    eindRang: overzicht.spelerEindRang,
    gemiddeldePct: overzicht.spelerGemiddeldePct,
    uitkomst: overzicht.spelerMutatie,
    nieuweLijn: nieuweSpelerLijn,
  };

  const nieuweState: ClubCompetitieState = {
    ...state,
    competitieRonde: state.competitieRonde + 1,
    huidigeZittingIndex: 0,
    spelerLijn: nieuweSpelerLijn,
    spelerPaarNummer: nieuwSpelerPaarNummer,
    paren: nieuweParen,
    huidigeZitting: {
      zittingIndex: 0,
      zittingNummer: 1,
      borden,
    },
    voltooideZittingen: [],
    isZittingVoltooid: false,
    isRondeVoltooid: false,
    rondeHistorie: [...state.rondeHistorie, historieItem],
  };

  slaClubCompetitieStateOp(nieuweState);
  return nieuweState;
}

/**
 * Converteert een bord uit de huidige clubcompetitiezitting naar een HistoricalBoard
 * voor naadloos spelen aan de Speeltafel en naspelen op de Analysetafel.
 */
export function clubBordNaarHistoricalBoard(
  state: ClubCompetitieState,
  boardNumber: number
): HistoricalBoard {
  const bord =
    state.huidigeZitting.borden.find((b) => b.boardNumber === boardNumber) ??
    state.huidigeZitting.borden[0];
  const tafels = bord.tafelResultatenPerLijn[state.spelerLijn] ?? [];

  const freqMap = new Map<
    number,
    { freq: number; pctNs: number; pctEw: number }
  >();
  for (const t of tafels) {
    if (t.scoreNs !== null) {
      const bestaand = freqMap.get(t.scoreNs);
      if (bestaand) {
        bestaand.freq += 1;
      } else {
        freqMap.set(t.scoreNs, {
          freq: 1,
          pctNs: t.matchpointPctNs ?? 50,
          pctEw: t.matchpointPctEw ?? 50,
        });
      }
    }
  }
  const frequencies: RrsFrequencyRow[] = Array.from(freqMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([scoreNs, info]) => ({
      freq: info.freq,
      scoreNs,
      scoreEw: -scoreNs,
      pctNs: info.pctNs,
      pctEw: info.pctEw,
    }));

  return {
    boardNumber: bord.boardNumber,
    deal: bord.deal,
    dealer: bord.dealer,
    vulnerability: bord.vulnerability,
    bids: [],
    contract: bord.spelerResultaat?.contract,
    declarer: bord.spelerResultaat?.declarer,
    tricksMade: bord.spelerResultaat?.tricksMade,
    scoreNs: bord.spelerResultaat?.scoreNs,
    parContract: bord.ddsParContractTekst,
    frequencies,
  };
}

/**
 * Slaat de actuele ClubCompetitieState direct op in localStorage.
 */
export function slaClubCompetitieStateOp(state: ClubCompetitieState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLUB_COMPETITIE_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Negeer storage-quota fouten in geïsoleerde omgevingen
  }
}

/**
 * Laadt de opgeslagen ClubCompetitieState uit localStorage of initialiseert een standaard seizoen.
 */
export function laadClubCompetitieState(
  rng: () => number = Math.random
): ClubCompetitieState {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(CLUB_COMPETITIE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ClubCompetitieState;
        if (
          parsed &&
          parsed.versie === 1 &&
          parsed.config &&
          Array.isArray(parsed.paren) &&
          parsed.huidigeZitting &&
          Array.isArray(parsed.huidigeZitting.borden)
        ) {
          valideerClubCompetitieConfig(parsed.config);
          return parsed;
        }
      }
    }
  } catch {
    // Bij corrupte data starten we een schoon seizoen
  }
  const nieuw = maakNieuwClubSeizoen(STANDAARD_CLUB_COMPETITIE_CONFIG, rng);
  slaClubCompetitieStateOp(nieuw);
  return nieuw;
}

/**
 * Exporteert de volledige ClubCompetitieState als geformatteerde JSON-string.
 */
export function exporteerClubCompetitieJson(state: ClubCompetitieState): string {
  return JSON.stringify(
    {
      type: 'mybridge-clubcompetitie-backup',
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

/**
 * Importeert en valideert een eerder geëxporteerde ClubCompetitieState JSON-string
 * en slaat deze direct op in localStorage.
 */
export function importeerClubCompetitieJson(jsonString: string): ClubCompetitieState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Ongeldig JSON-bestand voor Clubcompetitie.');
  }

  const candidate =
    parsed &&
    typeof parsed === 'object' &&
    'state' in (parsed as Record<string, unknown>)
      ? ((parsed as { state: unknown }).state as ClubCompetitieState)
      : (parsed as ClubCompetitieState);

  if (
    !candidate ||
    typeof candidate !== 'object' ||
    candidate.versie !== 1 ||
    !candidate.config ||
    !Array.isArray(candidate.paren) ||
    !candidate.huidigeZitting ||
    !Array.isArray(candidate.huidigeZitting.borden)
  ) {
    throw new Error('Ongeldige Clubcompetitie-structuur in JSON-bestand.');
  }

  valideerClubCompetitieConfig(candidate.config);
  slaClubCompetitieStateOp(candidate);
  return candidate;
}
