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
import { calculateScore } from '../scoring';
import { berekenMatchpoints } from '../tournament';
import { bepaalClubRotatieSchema, type SpelerLijn } from './multiplexClubRotation';
import type { HistoricalBoard } from './historicalTournament';
import type { RrsFrequencyRow } from '../../utils/importers/rrsImporter';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../../data/bidding';
import { userBiddingSystemStore } from '../../storage/userBiddingSystemStore';
import { getActiefSysteemIdNZ } from '../biddingEngine';
import { resolveBiedTekst, type BiedSysteemProfiel } from '../biddingSchema';
import type { OndersteundeTaal } from '../../i18n';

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
  readonly systeemId?: string;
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
  readonly nsSysteemId?: string;
  readonly ewSysteemId?: string;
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
  readonly pctNs?: number;
  readonly impNs?: number;
  readonly playerSeat?: 'N' | 'S' | 'E' | 'W';
  readonly playedLine?: SpelerLijn;
  readonly playerScore?: number;
  readonly playerPct?: number;
  readonly playerImp?: number;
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
  readonly tegenstanderSysteemId?: string;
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
  readonly systeemId?: string;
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

const INGEBOUWDE_SYSTEEM_IDS = new Set(INGEBOUWDE_JSON_SYSTEMEN.map((s) => s.id));

const LEGACY_SYSTEEM_NAAM_NAAR_ID: Readonly<Record<string, string>> = {
  'NBB Standaard Hoog': 'standaard-vijfkaart-hoog',
  '5-kaart Hoog (2/1 GF)': 'nbb-biedermeijer-blauw',
  'Biedermeijer Groen': 'nbb-biedermeijer-groen',
  'Acol 4-kaart Hoog': 'acol-standaard',
  'NBB Standaard Hoog voor clubspelers': 'nbb-standaard-hoog-clubspelers',
};

function vindIngebouwdSysteemOpId(id?: string): BiedSysteemProfiel | undefined {
  if (!id) return undefined;
  return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === id);
}

/**
 * Geeft het actieve biedsysteemprofiel van de menselijke speler (zoals gekozen in het
 * Biedsysteemscherm / userBiddingSystemStore), met veilige fallback op Biedermeijer Groen.
 */
export function haalActiefSpelerBiedSysteem(): BiedSysteemProfiel {
  const actiefId = getActiefSysteemIdNZ();
  const gevonden = userBiddingSystemStore.haalSysteemOp(actiefId);
  if (gevonden) {
    return gevonden;
  }
  return INGEBOUWDE_JSON_SYSTEMEN[0];
}

/**
 * Geeft de meertalige (NL / EN / FR) systeemnaam voor een systeem-ID (of fallbacknaam).
 */
export function haalClubSysteemNaam(
  systeemIdOfNaam: string | undefined,
  taal: OndersteundeTaal = 'nl',
  fallbackNaam?: string | Parameters<typeof resolveBiedTekst>[0]
): string {
  if (systeemIdOfNaam) {
    const profiel =
      userBiddingSystemStore.haalSysteemOp(systeemIdOfNaam) ??
      vindIngebouwdSysteemOpId(systeemIdOfNaam);
    if (profiel) {
      return (profiel.ingebouwd || profiel.isStandaard) && profiel.naamI18n
        ? resolveBiedTekst(profiel.naamI18n, taal)
        : resolveBiedTekst(profiel.naam, taal);
    }
  }
  return resolveBiedTekst(fallbackNaam ?? systeemIdOfNaam ?? INGEBOUWDE_JSON_SYSTEMEN[0].naam, taal);
}

function kiesWillekeurigIngebouwdSysteem(rng: () => number): BiedSysteemProfiel {
  const idx = Math.floor(rng() * INGEBOUWDE_JSON_SYSTEMEN.length);
  return INGEBOUWDE_JSON_SYSTEMEN[idx] ?? INGEBOUWDE_JSON_SYSTEMEN[0];
}

function migreerRobotSysteemProfiel(
  paar: ClubPaarProfiel,
  fallbackRng: () => number
): BiedSysteemProfiel {
  const opId = vindIngebouwdSysteemOpId(paar.systeemId);
  if (opId) {
    return opId;
  }
  const gemaptId = LEGACY_SYSTEEM_NAAM_NAAR_ID[paar.systeemKaart];
  const gemaptProfiel = vindIngebouwdSysteemOpId(gemaptId);
  if (gemaptProfiel) {
    return gemaptProfiel;
  }
  return kiesWillekeurigIngebouwdSysteem(fallbackRng);
}

/**
 * Synchroniseert uitsluitend het menselijk paar (`speler-paar`) naar het huidige actieve
 * biedsysteem uit het Biedsysteemscherm, zonder ooit de vaste robotsystemen te wijzigen.
 */
export function synchroniseerSpelerSysteemInClubState(
  state: ClubCompetitieState
): ClubCompetitieState {
  const spelerSys = haalActiefSpelerBiedSysteem();
  const huidigeSpelerPaar = state.paren.find((p) => p.isSpeler);
  const paarOngewijzigd =
    huidigeSpelerPaar &&
    huidigeSpelerPaar.systeemId === spelerSys.id &&
    huidigeSpelerPaar.systeemKaart === spelerSys.naam;

  const bordenOngewijzigd = state.huidigeZitting.borden.every((bord) => {
    const tafels = bord.tafelResultatenPerLijn[state.spelerLijn] ?? [];
    return tafels.every((t) => {
      if (!t.isSpelerTafel) return true;
      if (t.nsPaarId === 'speler-paar') {
        return t.nsSysteemId === spelerSys.id && t.nsSysteemKaart === spelerSys.naam;
      }
      if (t.ewPaarId === 'speler-paar') {
        return t.ewSysteemId === spelerSys.id && t.ewSysteemKaart === spelerSys.naam;
      }
      return true;
    });
  });

  if (paarOngewijzigd && bordenOngewijzigd) {
    return state;
  }

  const nieuweParen = state.paren.map((p) =>
    p.isSpeler ? { ...p, systeemId: spelerSys.id, systeemKaart: spelerSys.naam } : p
  );
  const nieuweBorden = state.huidigeZitting.borden.map((bord) => {
    const spelerTafels = bord.tafelResultatenPerLijn[state.spelerLijn];
    if (!spelerTafels) return bord;
    const bijgewerkteTafels = spelerTafels.map((t) => {
      if (!t.isSpelerTafel) return t;
      return {
        ...t,
        nsSysteemId: t.nsPaarId === 'speler-paar' ? spelerSys.id : t.nsSysteemId,
        nsSysteemKaart: t.nsPaarId === 'speler-paar' ? spelerSys.naam : t.nsSysteemKaart,
        ewSysteemId: t.ewPaarId === 'speler-paar' ? spelerSys.id : t.ewSysteemId,
        ewSysteemKaart: t.ewPaarId === 'speler-paar' ? spelerSys.naam : t.ewSysteemKaart,
      };
    });
    return {
      ...bord,
      tafelResultatenPerLijn: {
        ...bord.tafelResultatenPerLijn,
        [state.spelerLijn]: bijgewerkteTafels,
      },
    };
  });

  return {
    ...state,
    paren: nieuweParen,
    huidigeZitting: {
      ...state.huidigeZitting,
      borden: nieuweBorden,
    },
  };
}

/**
 * Bepaalt voor een specifiek clubcompetitie-bord exact welke systeem-ID's op NZ en OW
 * gespeeld moeten worden, rekening houdend met de windrichting van de menselijke speler
 * (Zuid = NZ, West = OW) en het vaste systeem van het tegenstander-robotpaar.
 */
export function bepaalClubTafelSystemen(
  state: ClubCompetitieState,
  boardNumber: number
): {
  systeemIdNZ: string;
  systeemIdOW: string;
  spelerSysteemId: string;
  tegenstanderSysteemId: string;
} {
  const spelerSysteemId = haalActiefSpelerBiedSysteem().id;
  const bord =
    state.huidigeZitting.borden.find((b) => b.boardNumber === boardNumber) ??
    state.huidigeZitting.borden[0];

  if (!bord) {
    return {
      systeemIdNZ: spelerSysteemId,
      systeemIdOW: INGEBOUWDE_JSON_SYSTEMEN[0].id,
      spelerSysteemId,
      tegenstanderSysteemId: INGEBOUWDE_JSON_SYSTEMEN[0].id,
    };
  }

  const tegenstanderPaar = state.paren.find(
    (p) =>
      !p.isSpeler &&
      p.huidigeLijn === state.spelerLijn &&
      p.paarNummerInLijn === bord.tegenstanderPaarNummer
  );
  const tegenstanderSysteemId =
    (bord.tegenstanderSysteemId && INGEBOUWDE_SYSTEEM_IDS.has(bord.tegenstanderSysteemId)
      ? bord.tegenstanderSysteemId
      : undefined) ??
    (tegenstanderPaar?.systeemId && INGEBOUWDE_SYSTEEM_IDS.has(tegenstanderPaar.systeemId)
      ? tegenstanderPaar.systeemId
      : undefined) ??
    INGEBOUWDE_JSON_SYSTEMEN[0].id;

  const isSpelerNs = bord.spelerLijn === 'NS' || bord.spelerPositieNl === 'Zuid';
  return {
    systeemIdNZ: isSpelerNs ? spelerSysteemId : tegenstanderSysteemId,
    systeemIdOW: isSpelerNs ? tegenstanderSysteemId : spelerSysteemId,
    spelerSysteemId,
    tegenstanderSysteemId,
  };
}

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
 * Normaliseert een contracttekst (zoals "3♥ door Oost", "3NT by East", "4♠X par Nord", "Rondgepast")
 * naar het compacte contracttoken ("3♥", "3SA", "4♠X", "Pas") en leidt indien aanwezig de leider af.
 */
export function normaliseerClubContractKort(
  rawContract: string | null | undefined
): {
  contractKort: string;
  afgeleideLeider?: 'N' | 'S' | 'E' | 'W';
} {
  if (!rawContract) {
    return { contractKort: 'Pas' };
  }
  const s = rawContract.trim();
  if (!s || /^(pas|pass|passe|rondgepast|passed\s+out|passe\s+g[eé]n[eé]rale?)$/i.test(s)) {
    return { contractKort: 'Pas' };
  }

  let afgeleideLeider: 'N' | 'S' | 'E' | 'W' | undefined;
  const leiderMatch = s.match(
    /\b(?:door|by|par)\s+(Noord|Oost|Zuid|West|North|East|South|West|Nord|Est|Sud|Ouest|N|O|Z|W|E|S)\b/i
  );
  if (leiderMatch) {
    const lToken = leiderMatch[1].toUpperCase();
    if (lToken === 'NOORD' || lToken === 'NORTH' || lToken === 'NORD' || lToken === 'N') {
      afgeleideLeider = 'N';
    } else if (lToken === 'OOST' || lToken === 'EAST' || lToken === 'EST' || lToken === 'O' || lToken === 'E') {
      afgeleideLeider = 'E';
    } else if (lToken === 'ZUID' || lToken === 'SOUTH' || lToken === 'SUD' || lToken === 'Z' || lToken === 'S') {
      afgeleideLeider = 'S';
    } else if (lToken === 'WEST' || lToken === 'OUEST' || lToken === 'W') {
      afgeleideLeider = 'W';
    }
  }

  // Strip leider-toevoeging ("door Oost", "by East", "par Est") en resultaat-achtervoegsel ("=", "+1", "-2")
  const zonderLeider = s
    .replace(/\s+\b(?:door|by|par)\s+[A-Za-zÀ-ÿ]+\b.*$/i, '')
    .replace(/\s*(?:=|[+-]\d+)\s*$/, '')
    .trim();

  const tokenMatch = zonderLeider.match(
    /^([1-7])\s*(SA|NT|N|♠|♥|♦|♣|S|H|D|C|R|K|P|T)\s*(XX|X{0,2})$/i
  );
  if (!tokenMatch) {
    return { contractKort: zonderLeider, afgeleideLeider };
  }

  const level = tokenMatch[1];
  const rawDenom = tokenMatch[2].toUpperCase();
  const dbl = tokenMatch[3].toUpperCase();

  let canoniekeDenom = rawDenom;
  if (rawDenom === 'NT' || rawDenom === 'SA' || rawDenom === 'N') {
    canoniekeDenom = 'SA';
  } else if (rawDenom === 'S' || rawDenom === '♠' || rawDenom === 'P') {
    canoniekeDenom = '♠';
  } else if (rawDenom === 'H' || rawDenom === '♥') {
    canoniekeDenom = '♥';
  } else if (rawDenom === 'D' || rawDenom === '♦' || rawDenom === 'R') {
    canoniekeDenom = '♦';
  } else if (rawDenom === 'C' || rawDenom === '♣' || rawDenom === 'K' || rawDenom === 'T') {
    canoniekeDenom = '♣';
  }

  return {
    contractKort: `${level}${canoniekeDenom}${dbl}`,
    afgeleideLeider,
  };
}

function berekenHandHcp(hand: readonly Kaart[]): number {
  let hcp = 0;
  for (const k of hand) {
    if (k.rang === Rang.Aas) hcp += 4;
    else if (k.rang === Rang.Heer) hcp += 3;
    else if (k.rang === Rang.Vrouw) hcp += 2;
    else if (k.rang === Rang.Boer) hcp += 1;
  }
  return hcp;
}

interface LijnKleurInfo {
  readonly totaal: number;
  readonly maxHand: number;
  readonly besteLeider: Speler;
}

interface LijnHandAnalyse {
  readonly hcp: number;
  readonly maxEnkeleKleur: number;
  readonly besteSaLeider: Speler;
  readonly kleuren: Record<Kleur, LijnKleurInfo>;
}

function analyseerLijnHanden(
  deal: Deal,
  dd: DoubleDummyResultaat,
  partij: 'NS' | 'EW'
): LijnHandAnalyse {
  const speler1: Speler = partij === 'NS' ? 'north' : 'east';
  const speler2: Speler = partij === 'NS' ? 'south' : 'west';
  const hand1 = deal[speler1];
  const hand2 = deal[speler2];

  const hcp1 = berekenHandHcp(hand1);
  const hcp2 = berekenHandHcp(hand2);
  const hcp = hcp1 + hcp2;

  const saSlagen1 = dd.slagen[speler1].sans_atout;
  const saSlagen2 = dd.slagen[speler2].sans_atout;
  const besteSaLeider: Speler =
    saSlagen1 > saSlagen2
      ? speler1
      : saSlagen2 > saSlagen1
        ? speler2
        : hcp1 >= hcp2
          ? speler1
          : speler2;

  const alleKleuren: readonly Kleur[] = [
    Kleur.Schoppen,
    Kleur.Harten,
    Kleur.Ruiten,
    Kleur.Klaveren,
  ];
  const kleuren = {} as Record<Kleur, LijnKleurInfo>;
  let maxEnkeleKleur = 0;

  for (const kl of alleKleuren) {
    const len1 = hand1.filter((k) => k.kleur === kl).length;
    const len2 = hand2.filter((k) => k.kleur === kl).length;
    const totaal = len1 + len2;
    const maxHand = Math.max(len1, len2);
    if (maxHand > maxEnkeleKleur) {
      maxEnkeleKleur = maxHand;
    }
    const slagen1 = dd.slagen[speler1][kl];
    const slagen2 = dd.slagen[speler2][kl];
    const besteLeider: Speler =
      len1 > len2
        ? speler1
        : len2 > len1
          ? speler2
          : slagen1 >= slagen2
            ? speler1
            : speler2;
    kleuren[kl] = { totaal, maxHand, besteLeider };
  }

  return {
    hcp,
    maxEnkeleKleur,
    besteSaLeider,
    kleuren,
  };
}

interface RealistischKandidaatContract {
  readonly partij: 'NS' | 'EW';
  readonly denom: Denominatie;
  readonly level: number;
  readonly declarer: Speler;
  readonly isDouble: boolean;
  readonly ddsSlagen: number;
  readonly scoreNs: number;
  readonly eigenScore: number;
  readonly contractTekst: string;
  readonly prioriteit: number;
}

/**
 * Genereert voor een gegeven spel een gerangschikte lijst van bridge-realistische kandidaatcontracten:
 * - Kleurcontracten (♣, ♦, ♥, ♠) vereisen minimaal 7 troeven in de spelende lijn (nooit 3-3 of korter).
 * - Een 7-kaart fit (4-3 of 5-2, maxHand < 6) wordt uitsluitend voor deelscores op 1- of 2-niveau gebruikt.
 * - 3SA vereist minimaal 23 HCP (of 20+ HCP met een 6+-kaart kleur).
 * - 4SA en 5SA zijn strikt voorbehouden aan 29+ HCP (gestrand slemonderzoek).
 * // Law 77 (Duplicate Bridge Scoring Table)
 */
function bepaalRealistischeKandidaatContracten(
  deal: Deal,
  vulnerability: Vulnerability,
  dd: DoubleDummyResultaat
): readonly RealistischKandidaatContract[] {
  const nsAnalyse = analyseerLijnHanden(deal, dd, 'NS');
  const ewAnalyse = analyseerLijnHanden(deal, dd, 'EW');

  const kandidaten: RealistischKandidaatContract[] = [];
  const gezien = new Set<string>();

  const voegKandidaatToe = (
    partij: 'NS' | 'EW',
    denom: Denominatie,
    level: number,
    declarer: Speler,
    isDouble: boolean,
    bonusPrioriteit: number
  ) => {
    if (level < 1 || level > 7) return;
    const analyse = partij === 'NS' ? nsAnalyse : ewAnalyse;

    if (denom !== 'sans_atout') {
      const klInfo = analyse.kleuren[denom];
      // Eis 1a: minimaal 7 troeven vereist voor elk kleurcontract (geen 3-3 of 4-2 fits)
      if (klInfo.totaal < 7) return;
      // Eis 1b: 7-kaart fit zonder 6+-kaart in één hand alleen op 1- of 2-niveau
      if (klInfo.totaal === 7 && klInfo.maxHand < 6 && level > 2) return;
      // Slem op 6- of 7-niveau alleen bij 27+ HCP (of 25+ HCP met 9+ kaart fit en 12+ slagen)
      if (level >= 6 && analyse.hcp < 27 && !(analyse.hcp >= 25 && klInfo.totaal >= 9)) return;
    } else {
      // Eis 1c: 4SA en 5SA uitsluitend bij 29+ HCP
      if ((level === 4 || level === 5) && analyse.hcp < 29) return;
      // Eis 1d: 3SA alleen bij >= 23 HCP of (>= 20 HCP met een 6+-kaart kleur)
      if (level === 3 && !(analyse.hcp >= 23 || (analyse.hcp >= 20 && analyse.maxEnkeleKleur >= 6))) {
        return;
      }
      // 6SA / 7SA alleen bij >= 29 HCP
      if (level >= 6 && analyse.hcp < 29) return;
    }

    const key = `${partij}-${denom}-${level}-${isDouble ? 'X' : ''}`;
    if (gezien.has(key)) return;
    gezien.add(key);

    const ddsSlagen = dd.slagen[declarer][denom];
    const bodKleur = DENOM_NAAR_BODKLEUR[denom];
    const finalContract: FinalContract = {
      bod: {
        bieder: declarer,
        niveau: level as 1 | 2 | 3 | 4 | 5 | 6 | 7,
        kleur: bodKleur,
      },
      declarer,
      level,
      suit: bodKleur,
      isDouble,
      isRedouble: false,
    };
    const scoreRes = calculateScore(finalContract, ddsSlagen, vulnerability);
    const scoreNs = scoreRes.nsScore;
    const eigenScore = partij === 'NS' ? scoreNs : -scoreNs;
    const symbool = DENOM_NAAR_SYMBOOL[denom];
    const contractTekst = `${level}${symbool}${isDouble ? 'X' : ''}`;

    kandidaten.push({
      partij,
      denom,
      level,
      declarer,
      isDouble,
      ddsSlagen,
      scoreNs,
      eigenScore,
      contractTekst,
      prioriteit: eigenScore + bonusPrioriteit,
    });
  };

  const evalueerPartij = (partij: 'NS' | 'EW', isDominanteLijn: boolean) => {
    const analyse = partij === 'NS' ? nsAnalyse : ewAnalyse;
    const hcp = analyse.hcp;
    if (!isDominanteLijn && hcp < 14) return;

    const alleKleuren: readonly Kleur[] = [
      Kleur.Schoppen,
      Kleur.Harten,
      Kleur.Ruiten,
      Kleur.Klaveren,
    ];

    for (const kl of alleKleuren) {
      const info = analyse.kleuren[kl];
      if (info.totaal < 7) continue;

      const isHoog = kl === Kleur.Schoppen || kl === Kleur.Harten;
      const maxToegestaanLevel = info.totaal === 7 && info.maxHand < 6 ? 2 : 7;
      const fitPunten = hcp + Math.max(0, info.totaal - 7) * 2;
      const ddsSlagen = dd.slagen[info.besteLeider][kl];
      const maakbaarLevel = Math.max(1, Math.min(maxToegestaanLevel, ddsSlagen - 6));

      // Natuurlijke biedniveaus op basis van gezamenlijke kracht en troeflengte
      const kandidaatLevels = new Set<number>();

      if (info.totaal === 7 && info.maxHand < 6) {
        // 7-kaart fit (4-3 of 5-2): enkel deelscore op 1- of 2-niveau
        if (hcp >= 18) {
          kandidaatLevels.add(2);
          kandidaatLevels.add(1);
        } else {
          kandidaatLevels.add(1);
          if (ddsSlagen >= 8) kandidaatLevels.add(2);
        }
      } else {
        // 8+-kaart fit (of 6+-kaart kleur met steun)
        if (fitPunten >= 31 && ddsSlagen >= 12) {
          kandidaatLevels.add(6);
        }
        if (isHoog) {
          if (fitPunten >= 24) {
            kandidaatLevels.add(4); // Manche 4H / 4S
            kandidaatLevels.add(3); // Gemiste manche / invite 3H / 3S
            kandidaatLevels.add(2); // Voorzichtige deelscore
          } else if (fitPunten >= 20) {
            kandidaatLevels.add(2);
            kandidaatLevels.add(3);
            if (ddsSlagen >= 10) kandidaatLevels.add(4);
          } else {
            kandidaatLevels.add(2);
            if (info.totaal >= 9) kandidaatLevels.add(3);
          }
        } else {
          // Lage kleur (♣ / ♦)
          if (fitPunten >= 26) {
            kandidaatLevels.add(5); // Manche 5K / 5R
            kandidaatLevels.add(3);
            kandidaatLevels.add(4);
          } else if (fitPunten >= 21) {
            kandidaatLevels.add(3);
            kandidaatLevels.add(2);
            kandidaatLevels.add(4);
          } else {
            kandidaatLevels.add(2);
            if (info.totaal >= 9) kandidaatLevels.add(3);
          }
        }
        kandidaatLevels.add(Math.min(maxToegestaanLevel, maakbaarLevel));
      }

      for (const lvl of kandidaatLevels) {
        if (lvl < 1 || lvl > maxToegestaanLevel) continue;
        // Voorkom onrealistisch hoge biedingen die 4+ down gaan zonder fit-rechtvaardiging
        const verwachtVerschil = ddsSlagen - (lvl + 6);
        if (verwachtVerschil < -3 && info.totaal < 9) continue;

        let bonus = 0;
        if (info.totaal >= 8) bonus += 90;
        if (isHoog && info.totaal >= 8) bonus += 75;
        if (isHoog && lvl === 4 && fitPunten >= 24) bonus += 140;
        if (!isHoog && lvl === 5 && fitPunten >= 26) bonus += 80;
        if (info.totaal === 7 && info.maxHand < 6) bonus -= 80;
        if (!isDominanteLijn) bonus -= 120;

        const isRedelijkeUitneemDouble =
          !isDominanteLijn && info.totaal >= 8 && verwachtVerschil <= -1 && verwachtVerschil >= -3;

        voegKandidaatToe(
          partij,
          kl,
          lvl,
          info.besteLeider,
          isRedelijkeUitneemDouble,
          bonus
        );
      }
    }

    // Sans Atout (SA) kandidaten voor deze lijn
    if (isDominanteLijn || hcp >= 19) {
      const saLeider = analyse.besteSaLeider;
      const saSlagen = dd.slagen[saLeider].sans_atout;

      if (hcp >= 32 && saSlagen >= 12) {
        voegKandidaatToe(partij, 'sans_atout', 6, saLeider, false, 180);
      }
      if (hcp >= 29) {
        // Bij 29+ HCP zijn 3SA, 4SA (kwantitatief), 5SA en 6SA toegestaan
        voegKandidaatToe(partij, 'sans_atout', 3, saLeider, false, 150);
        voegKandidaatToe(partij, 'sans_atout', 4, saLeider, false, 70);
        if (saSlagen >= 11) {
          voegKandidaatToe(partij, 'sans_atout', 5, saLeider, false, 40);
        }
        if (saSlagen >= 12) {
          voegKandidaatToe(partij, 'sans_atout', 6, saLeider, false, 170);
        }
      } else if (hcp >= 23 || (hcp >= 20 && analyse.maxEnkeleKleur >= 6)) {
        // Manche-kracht (23–28 HCP of 20+ met 6+-kaart): 3SA of invite 2SA / 1SA (GEEN 4SA of 5SA!)
        const heeft8KaartHoog =
          analyse.kleuren[Kleur.Schoppen].totaal >= 8 ||
          analyse.kleuren[Kleur.Harten].totaal >= 8;
        const saBonus = heeft8KaartHoog ? 65 : 155;
        voegKandidaatToe(partij, 'sans_atout', 3, saLeider, false, saBonus);
        voegKandidaatToe(partij, 'sans_atout', 2, saLeider, false, 30);
        voegKandidaatToe(partij, 'sans_atout', 1, saLeider, false, -10);
      } else if (hcp >= 18) {
        // Deelscore kracht (18–22 HCP zonder 6-kaart): 1SA of 2SA
        voegKandidaatToe(partij, 'sans_atout', 1, saLeider, false, 50);
        voegKandidaatToe(partij, 'sans_atout', 2, saLeider, false, 35);
      }
    }
  };

  const nsDominant =
    nsAnalyse.hcp > ewAnalyse.hcp ||
    (nsAnalyse.hcp === ewAnalyse.hcp &&
      dd.slagen[nsAnalyse.besteSaLeider].sans_atout >=
        dd.slagen[ewAnalyse.besteSaLeider].sans_atout);

  const dominantePartij: 'NS' | 'EW' = nsDominant ? 'NS' : 'EW';
  const anderePartij: 'NS' | 'EW' = nsDominant ? 'EW' : 'NS';

  evalueerPartij(dominantePartij, true);
  evalueerPartij(anderePartij, false);

  // Vangnet indien een 20-20 spel zonder 7-kaart fit nog weinig kandidaten heeft: 1SA door dominante partij
  if (kandidaten.length === 0) {
    const domAnalyse = dominantePartij === 'NS' ? nsAnalyse : ewAnalyse;
    voegKandidaatToe(dominantePartij, 'sans_atout', 1, domAnalyse.besteSaLeider, false, 0);
    voegKandidaatToe(dominantePartij, 'sans_atout', 2, domAnalyse.besteSaLeider, false, -20);
  }

  kandidaten.sort((a, b) => b.prioriteit - a.prioriteit);
  return kandidaten;
}

/**
 * Simuleert één tafeluitslag op basis van bridge-realistische kandidaatcontracten (7+/8+ troeffit,
 * HCP-verantwoorde SA-niveaus), de DDS-slagentabel, de lijnsterkte (A..E) en de sterkte-rating
 * van beide paren.
 *
 * Hogere lijnen (A, B) liggen veel compacter rond het primaire bridge-optimale contract;
 * lagere lijnen (C, D, E) vertonen meer spreiding over secundaire kandidaatcontracten
 * (gemiste manches, 3SA vs 4H/4S op 5-3 fit, deelscores of slagenverschil).
 * // Law 77 (Duplicate Bridge Scoring Table)
 */
function simuleerTafelUitslagMetDds(params: {
  deal: Deal;
  vulnerability: Vulnerability;
  dd: DoubleDummyResultaat;
  kandidaten: readonly RealistischKandidaatContract[];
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
  const { deal, vulnerability, dd, kandidaten, lijn, nsPaar, ewPaar, rng } = params;
  const primair = kandidaten[0];

  const lijnIndex = ALLE_LIJNEN.indexOf(lijn); // A=0, B=1, C=2, D=3, E=4
  const gemRating = (nsPaar.sterkteRating + ewPaar.sterkteRating) / 2;

  // Kans dat het primaire bridge-optimale contract wordt gekozen:
  // Lijn A (~85%), Lijn B (~70%), Lijn C (~52%), Lijn D (~35%), Lijn E (~20%)
  const parKans = Math.max(
    0.15,
    Math.min(0.9, 0.86 - lijnIndex * 0.16 + (gemRating - 75) * 0.003)
  );

  let gekozen = primair;
  const rContract = rng();
  if (kandidaten.length > 1 && rContract > parKans) {
    // Kies een realistisch alternatief contract op hetzelfde spel (bijv. 2SA i.p.v. 3SA,
    // 3H i.p.v. 4H, 3SA i.p.v. 4M bij 5-3 fit, of een competitieve deelscore).
    const maxAlternatiefIndex =
      lijnIndex <= 1
        ? Math.min(kandidaten.length - 1, 2)
        : Math.min(kandidaten.length - 1, 5);
    const altIdx = 1 + Math.floor(rng() * maxAlternatiefIndex);
    gekozen = kandidaten[altIdx] ?? primair;
  }

  const gekozenLevel = gekozen.level;
  const gekozenDenom = gekozen.denom;
  const gekozenDeclarerSpeler = gekozen.declarer;
  const isDouble = gekozen.isDouble;

  const ddsExacteSlagen = dd.slagen[gekozenDeclarerSpeler][gekozenDenom];
  let slagenDelta = 0;
  const rSlagen = rng();
  if (lijnIndex === 0) {
    // A-lijn: 84% exact DDS, 16% ±1 slag
    if (rSlagen > 0.92) slagenDelta = 1;
    else if (rSlagen > 0.84) slagenDelta = -1;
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
    const kandidaten = bepaalRealistischeKandidaatContracten(deal, vulnerability, dd);
    const primairKandidaat = kandidaten[0];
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
              tafelNummer: ronde.rondeNummer,
              rondeNummer: ronde.rondeNummer,
              serieLetter: t.serieLetter ?? 'A',
              nsPaarId: nsPaar.id,
              ewPaarId: ewPaar.id,
              nsPaarNummer: nsNum,
              ewPaarNummer: ewNum,
              nsPaarNaam: nsPaar.naam,
              ewPaarNaam: ewPaar.naam,
              nsSysteemId: nsPaar.systeemId,
              ewSysteemId: ewPaar.systeemId,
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
              kandidaten,
              lijn,
              nsPaar,
              ewPaar,
              rng,
            });
            rauweTafels.push({
              tafelNummer: ronde.rondeNummer,
              rondeNummer: ronde.rondeNummer,
              serieLetter: t.serieLetter ?? 'A',
              nsPaarId: nsPaar.id,
              ewPaarId: ewPaar.id,
              nsPaarNummer: nsNum,
              ewPaarNummer: ewNum,
              nsPaarNaam: nsPaar.naam,
              ewPaarNaam: ewPaar.naam,
              nsSysteemId: nsPaar.systeemId,
              ewSysteemId: ewPaar.systeemId,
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

      // Sorteer de 6 ontmoetingen op dit bord en nummer de tafels uniek T1 t/m T6 (1..6)
      rauweTafels.sort((a, b) => a.rondeNummer - b.rondeNummer);
      const genummerdeTafels = rauweTafels.map((tafel, idx) => ({
        ...tafel,
        tafelNummer: idx + 1,
      }));
      tafelResultatenPerLijn[lijn] = herrekenBordTafelMatchpoints(genummerdeTafels);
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
      tegenstanderSysteemId:
        tegenstanderProfiel?.systeemId ?? INGEBOUWDE_JSON_SYSTEMEN[0].id,
      tegenstanderSysteemKaart:
        tegenstanderProfiel?.systeemKaart ?? INGEBOUWDE_JSON_SYSTEMEN[0].naam,
      ddsParScoreNs: primairKandidaat.scoreNs,
      ddsParContractTekst: primairKandidaat.contractTekst,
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

  const spelerSys = haalActiefSpelerBiedSysteem();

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
          systeemId: spelerSys.id,
          systeemKaart: spelerSys.naam,
          huidigeLijn: spelerLijn,
          paarNummerInLijn: spelerPaarNummer,
        });
      } else {
        const naam =
          FICTIEVE_PAREN_NAMEN[fictiefIdx] ?? `Clubpaar ${fictiefIdx + 1}`;
        const robotSys = kiesWillekeurigIngebouwdSysteem(rng);
        const ratingOffset = (paarNum % 5) - 2;
        paren.push({
          id: `club-paar-${fictiefIdx + 1}`,
          naam,
          isSpeler: false,
          sterkteRating: Math.max(50, Math.min(96, basisSterkte + ratingOffset)),
          systeemId: robotSys.id,
          systeemKaart: robotSys.naam,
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
  const spelerSys = haalActiefSpelerBiedSysteem();
  const { contractKort, afgeleideLeider } = normaliseerClubContractKort(input.contract);
  const genormaliseerdeLeider = input.declarer ?? afgeleideLeider;

  const bijgewerkteParen = state.paren.map((p) =>
    p.isSpeler ? { ...p, systeemId: spelerSys.id, systeemKaart: spelerSys.naam } : p
  );

  const nieuweBorden = state.huidigeZitting.borden.map((bord) => {
    if (bord.boardNumber !== input.boardNumber) return bord;

    const huidigeTafels = bord.tafelResultatenPerLijn[spelerLijn];
    const bijgewerkteTafelsRauw = huidigeTafels.map((t) => {
      if (!t.isSpelerTafel) return t;
      return {
        ...t,
        nsSysteemId: t.nsPaarId === 'speler-paar' ? spelerSys.id : t.nsSysteemId,
        nsSysteemKaart: t.nsPaarId === 'speler-paar' ? spelerSys.naam : t.nsSysteemKaart,
        ewSysteemId: t.ewPaarId === 'speler-paar' ? spelerSys.id : t.ewSysteemId,
        ewSysteemKaart: t.ewPaarId === 'speler-paar' ? spelerSys.naam : t.ewSysteemKaart,
        contract: contractKort,
        declarer: genormaliseerdeLeider ?? null,
        openingLead: input.openingLead ?? null,
        tricksMade: input.tricksMade ?? null,
        scoreNs: input.scoreNs,
      };
    });

    const bijgewerkteTafels = herrekenBordTafelMatchpoints(bijgewerkteTafelsRauw);
    const spelerTafel = bijgewerkteTafels.find((t) => t.isSpelerTafel)!;
    const isNs = bord.spelerLijn === 'NS';
    const matchpoints = (isNs ? spelerTafel.matchpointsNs : spelerTafel.matchpointsEw) ?? 5;
    const pctNs = spelerTafel.matchpointPctNs ?? 50;
    const matchpointPct =
      (isNs ? spelerTafel.matchpointPctNs : spelerTafel.matchpointPctEw) ?? 50;
    const isEW = !isNs || bord.spelerPositieNl === 'West';
    const playerSeat: 'N' | 'S' | 'E' | 'W' = isEW ? 'W' : 'S';
    const playerScore = isEW ? -input.scoreNs : input.scoreNs;
    const playerPct = isEW ? Number((100 - pctNs).toFixed(1)) : Number(pctNs.toFixed(1));

    return {
      ...bord,
      spelerResultaat: {
        contract: contractKort,
        declarer: genormaliseerdeLeider,
        openingLead: input.openingLead,
        tricksMade: input.tricksMade,
        scoreNs: input.scoreNs,
        pctNs,
        playerSeat,
        playedLine: bord.spelerLijn,
        playerScore: playerScore === 0 ? 0 : playerScore,
        playerPct,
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
    paren: bijgewerkteParen,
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
 * Geeft de 0-based index terug van het laatst gespeelde bord in de huidige zitting
 * (op basis van de hoogste spelerResultaat.timestamp, of bij gelijke timestamp het hoogste bordnummer),
 * of `null` wanneer er nog geen bord gespeeld is.
 */
export function bepaalLaatstGespeeldBordIndex(state: ClubCompetitieState): number | null {
  let besteIdx: number | null = null;
  let hoogsteTs = -Infinity;
  state.huidigeZitting.borden.forEach((bord, idx) => {
    if (!bord.spelerResultaat) return;
    const ts = bord.spelerResultaat.timestamp ?? 0;
    if (besteIdx === null || ts >= hoogsteTs) {
      hoogsteTs = ts;
      besteIdx = idx;
    }
  });
  return besteIdx;
}

/**
 * Bepaalt het initieel te tonen bord op het zittingscherm:
 * - Expliciete `initialBordIndex` krijgt altijd voorrang (geclamped).
 * - Daarna een opgegeven `laatstGespeeldBordNummer` indien dat bord al gespeeld is.
 * - Daarna het laatst gespeelde bord in de zitting zodat de frequentiestaat direct zichtbaar is.
 * - Alleen wanneer nog geen enkel bord gespeeld is, valt dit terug op het eerste ongespeelde bord (0).
 */
export function bepaalInitieelClubBordIndex(
  state: ClubCompetitieState,
  options?: {
    initialBordIndex?: number;
    laatstGespeeldBordNummer?: number;
  }
): number {
  const maxIdx = Math.max(0, state.huidigeZitting.borden.length - 1);
  if (options?.initialBordIndex !== undefined) {
    return Math.max(0, Math.min(maxIdx, options.initialBordIndex));
  }
  if (options?.laatstGespeeldBordNummer !== undefined) {
    const matchIdx = state.huidigeZitting.borden.findIndex(
      (b) =>
        b.boardNumber === options.laatstGespeeldBordNummer &&
        b.spelerResultaat !== null
    );
    if (matchIdx >= 0) return matchIdx;
  }
  const laatstGespeeldIdx = bepaalLaatstGespeeldBordIndex(state);
  if (laatstGespeeldIdx !== null) {
    return laatstGespeeldIdx;
  }
  return bepaalEersteOngespeeldBordIndex(state);
}

/**
 * Sorteert de frequentiestaat-rijen puur (zonder input te muteren) op percentage NZ van hoog naar laag,
 * met bij gelijk percentage achtereenvolgens score NZ (hoog naar laag), eigen tafel eerst en tafelnummer oplopend.
 */
export function sorteerClubTafelsOpPctNz(
  tafels: readonly ClubTafelUitslag[]
): ClubTafelUitslag[] {
  return [...tafels].sort((a, b) => {
    const pctA = a.matchpointPctNs ?? -1;
    const pctB = b.matchpointPctNs ?? -1;
    if (pctB !== pctA) return pctB - pctA;

    const scoreA = a.scoreNs ?? Number.NEGATIVE_INFINITY;
    const scoreB = b.scoreNs ?? Number.NEGATIVE_INFINITY;
    if (scoreB !== scoreA) return scoreB - scoreA;

    if (a.isSpelerTafel !== b.isSpelerTafel) {
      return a.isSpelerTafel ? -1 : 1;
    }
    return a.tafelNummer - b.tafelNummer;
  });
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
  const spelerSys = haalActiefSpelerBiedSysteem();
  const gesynchroniseerdeParen = state.paren.map((p) =>
    p.isSpeler ? { ...p, systeemId: spelerSys.id, systeemKaart: spelerSys.naam } : p
  );
  const borden = genereerClubZittingBorden({
    config: state.config,
    actieveLijnen: state.actieveLijnen,
    paren: gesynchroniseerdeParen,
    spelerLijn: state.spelerLijn,
    spelerPaarNummer: state.spelerPaarNummer,
    rng,
  });

  const nieuweState: ClubCompetitieState = {
    ...state,
    paren: gesynchroniseerdeParen,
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
  lijn: LijnLetter,
  taal: OndersteundeTaal = 'nl'
): readonly ClubLijnStandRij[] {
  const lijnParen = state.paren.filter((p) => p.huidigeLijn === lijn);
  const spelerSys = haalActiefSpelerBiedSysteem();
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

    const actieveSysteemId = paar.isSpeler ? spelerSys.id : paar.systeemId;
    const weergaveSysteemNaam = paar.isSpeler
      ? haalClubSysteemNaam(spelerSys.id, taal, spelerSys.naam)
      : haalClubSysteemNaam(paar.systeemId, taal, paar.systeemKaart);

    return {
      paarId: paar.id,
      paarNummerInLijn: paar.paarNummerInLijn,
      naam: paar.naam,
      isSpeler: paar.isSpeler,
      systeemId: actieveSysteemId,
      systeemKaart: weergaveSysteemNaam,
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

  const spelerSys = haalActiefSpelerBiedSysteem();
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
          systeemId: spelerSys.id,
          systeemKaart: spelerSys.naam,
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
 * Migreert en normaliseert bestaande opgeslagen competities deterministisch zodat alle
 * fictieve robotparen een vast ingebouwd `systeemId` hebben en het menselijke paar
 * gekoppeld is aan het actieve profiel uit het Biedsysteemscherm.
 */
function normaliseerEnMigreerClubState(candidate: ClubCompetitieState): {
  state: ClubCompetitieState;
  gemigreerd: boolean;
} {
  const spelerSys = haalActiefSpelerBiedSysteem();
  let gemigreerd = false;
  const seedBasis = typeof candidate.seed === 'number' ? candidate.seed : 23800;

  const parenMap = new Map<string, ClubPaarProfiel>();
  const nieuweParen = candidate.paren.map((p, idx) => {
    if (p.isSpeler) {
      const updated =
        p.systeemId === spelerSys.id && p.systeemKaart === spelerSys.naam
          ? p
          : ((gemigreerd = true),
            { ...p, systeemId: spelerSys.id, systeemKaart: spelerSys.naam });
      parenMap.set(updated.id, updated);
      return updated;
    }

    if (p.systeemId && INGEBOUWDE_SYSTEEM_IDS.has(p.systeemId)) {
      const profiel = vindIngebouwdSysteemOpId(p.systeemId)!;
      const updated =
        p.systeemKaart === profiel.naam
          ? p
          : ((gemigreerd = true), { ...p, systeemKaart: profiel.naam });
      parenMap.set(updated.id, updated);
      return updated;
    }

    gemigreerd = true;
    const paarRng = maakDeterministischeRng(seedBasis + idx * 131 + 17);
    const robotSys = migreerRobotSysteemProfiel(p, paarRng);
    const updated: ClubPaarProfiel = {
      ...p,
      systeemId: robotSys.id,
      systeemKaart: robotSys.naam,
    };
    parenMap.set(updated.id, updated);
    return updated;
  });

  const nieuweBorden = candidate.huidigeZitting.borden.map((bord) => {
    const tegenstanderProfiel = nieuweParen.find(
      (p) =>
        !p.isSpeler &&
        p.huidigeLijn === candidate.spelerLijn &&
        p.paarNummerInLijn === bord.tegenstanderPaarNummer
    );
    const gewenstTegenId =
      tegenstanderProfiel?.systeemId ??
      (bord.tegenstanderSysteemId && INGEBOUWDE_SYSTEEM_IDS.has(bord.tegenstanderSysteemId)
        ? bord.tegenstanderSysteemId
        : INGEBOUWDE_JSON_SYSTEMEN[0].id);
    const gewenstTegenNaam =
      tegenstanderProfiel?.systeemKaart ??
      vindIngebouwdSysteemOpId(gewenstTegenId)?.naam ??
      bord.tegenstanderSysteemKaart;

    let bordGewijzigd =
      bord.tegenstanderSysteemId !== gewenstTegenId ||
      bord.tegenstanderSysteemKaart !== gewenstTegenNaam;

    const nieuweTafelsPerLijn = { ...bord.tafelResultatenPerLijn };
    for (const lijn of candidate.actieveLijnen) {
      const tafels = bord.tafelResultatenPerLijn[lijn];
      if (!tafels) continue;
      let lijnGewijzigd = false;
      const bijgewerkteTafels = tafels.map((t) => {
        const nsPaar = parenMap.get(t.nsPaarId);
        const ewPaar = parenMap.get(t.ewPaarId);
        const targetNsId = nsPaar?.systeemId ?? t.nsSysteemId;
        const targetNsNaam = nsPaar?.systeemKaart ?? t.nsSysteemKaart;
        const targetEwId = ewPaar?.systeemId ?? t.ewSysteemId;
        const targetEwNaam = ewPaar?.systeemKaart ?? t.ewSysteemKaart;

        if (
          t.nsSysteemId !== targetNsId ||
          t.nsSysteemKaart !== targetNsNaam ||
          t.ewSysteemId !== targetEwId ||
          t.ewSysteemKaart !== targetEwNaam
        ) {
          lijnGewijzigd = true;
          return {
            ...t,
            nsSysteemId: targetNsId,
            nsSysteemKaart: targetNsNaam,
            ewSysteemId: targetEwId,
            ewSysteemKaart: targetEwNaam,
          };
        }
        return t;
      });
      if (lijnGewijzigd) {
        bordGewijzigd = true;
        nieuweTafelsPerLijn[lijn] = bijgewerkteTafels;
      }
    }

    if (!bordGewijzigd) {
      return bord;
    }

    gemigreerd = true;
    return {
      ...bord,
      tegenstanderSysteemId: gewenstTegenId,
      tegenstanderSysteemKaart: gewenstTegenNaam,
      tafelResultatenPerLijn: nieuweTafelsPerLijn,
    };
  });

  if (!gemigreerd) {
    return { state: candidate, gemigreerd: false };
  }

  return {
    state: {
      ...candidate,
      paren: nieuweParen,
      huidigeZitting: {
        ...candidate.huidigeZitting,
        borden: nieuweBorden,
      },
    },
    gemigreerd: true,
  };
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
          const { state, gemigreerd } = normaliseerEnMigreerClubState(parsed);
          if (gemigreerd) {
            slaClubCompetitieStateOp(state);
          }
          return state;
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
  const { state } = normaliseerEnMigreerClubState(candidate);
  slaClubCompetitieStateOp(state);
  return state;
}

export interface CompactClubRondeBordResultaat {
  readonly contract: string;
  readonly declarer?: string;
  readonly tricks?: number;
  readonly scoreNs: number;
  readonly pctNs?: number;
  readonly impNs?: number;
  readonly playerSeat?: 'N' | 'S' | 'E' | 'W';
  readonly playedLine?: SpelerLijn;
  readonly spelerLijn?: SpelerLijn;
  readonly playerScore?: number;
  readonly playerPct?: number;
  readonly playerImp?: number;
  readonly matchpointPct?: number;
}

export interface CompactClubRonde {
  readonly rondeNummer: number;
  readonly borden: readonly {
    readonly boardNumber: number;
    readonly spelerLijn?: SpelerLijn;
    readonly spelerPositieNl?: 'Zuid' | 'West';
    readonly spelerResultaat: CompactClubRondeBordResultaat | null;
  }[];
}

export interface CompactClubCompetitie {
  readonly naam: string;
  readonly aantalRondes: number;
  readonly spellenPerRonde: number;
  readonly seed: number;
  readonly rondes: readonly CompactClubRonde[];
}

export function maakNieuweClubCompetitie(opties?: {
  naam?: string;
  aantalRondes?: number;
  spellenPerRonde?: number;
  seed?: number;
}): CompactClubCompetitie {
  const naam = opties?.naam ?? 'Clubcompetitie';
  const aantalRondes = Math.max(1, opties?.aantalRondes ?? 2);
  const spellenPerRonde = Math.max(1, opties?.spellenPerRonde ?? 4);
  const seed = opties?.seed ?? 250;
  let boardCounter = 1;
  const rondes: CompactClubRonde[] = Array.from({ length: aantalRondes }, (_, rIdx) => {
    const isEvenRonde = rIdx % 2 === 1;
    const spelerLijn: SpelerLijn = isEvenRonde ? 'NS' : 'EW';
    const spelerPositieNl: 'Zuid' | 'West' = isEvenRonde ? 'Zuid' : 'West';
    const borden = Array.from({ length: spellenPerRonde }, () => {
      const boardNumber = boardCounter++;
      return {
        boardNumber,
        spelerLijn,
        spelerPositieNl,
        spelerResultaat: null,
      };
    });
    return {
      rondeNummer: rIdx + 1,
      borden,
    };
  });
  return {
    naam,
    aantalRondes,
    spellenPerRonde,
    seed,
    rondes,
  };
}

/**
 * Berekent voor een clubcompetitie (zowel CompactClubCompetitie als ClubCompetitieState)
 * de persoonlijke tussenstand over alle gespeelde borden met wisselende stoelen per ronde.
 * // Law 78A (Matchpoint Scoring)
 */
export function berekenClubCompetitieTussenstand(
  competitie: CompactClubCompetitie | ClubCompetitieState
): {
  gespeeldeBorden: number;
  gemiddeldPct: number;
  totaalImp: number;
  gemiddeldImp: number;
} {
  const resultaten: CompactClubRondeBordResultaat[] = [];
  if ('rondes' in competitie) {
    for (const r of competitie.rondes) {
      for (const b of r.borden) {
        if (b.spelerResultaat) {
          resultaten.push(b.spelerResultaat);
        }
      }
    }
  } else {
    for (const b of competitie.huidigeZitting.borden) {
      if (b.spelerResultaat) {
        resultaten.push(b.spelerResultaat);
      }
    }
  }

  const gespeeldeBorden = resultaten.length;
  if (gespeeldeBorden === 0) {
    return {
      gespeeldeBorden: 0,
      gemiddeldPct: 50.0,
      totaalImp: 0,
      gemiddeldImp: 0,
    };
  }

  let somPct = 0;
  let somImp = 0;
  for (const res of resultaten) {
    const seat: 'N' | 'S' | 'E' | 'W' =
      res.playerSeat ??
      ((res.playedLine ?? res.spelerLijn) === 'EW' ? 'W' : 'S');
    const isEW = seat === 'E' || seat === 'W';
    const pct =
      typeof res.playerPct === 'number'
        ? res.playerPct
        : typeof res.pctNs === 'number'
          ? isEW
            ? Number((100 - res.pctNs).toFixed(1))
            : Number(res.pctNs.toFixed(1))
          : (res.matchpointPct ?? 50);
    const imp =
      typeof res.playerImp === 'number'
        ? res.playerImp
        : typeof res.impNs === 'number'
          ? isEW
            ? -res.impNs
            : res.impNs
          : 0;
    somPct += pct;
    somImp += imp;
  }

  const gemiddeldPct = Number((somPct / gespeeldeBorden).toFixed(1));
  const totaalImp = Number(somImp.toFixed(2));
  const gemiddeldImp = Number((somImp / gespeeldeBorden).toFixed(2));
  return {
    gespeeldeBorden,
    gemiddeldPct,
    totaalImp: totaalImp === 0 ? 0 : totaalImp,
    gemiddeldImp: gemiddeldImp === 0 ? 0 : gemiddeldImp,
  };
}

