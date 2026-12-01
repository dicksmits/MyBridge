import type { PbnScoreTableRow } from '../../types/pbn';
import type { RrsFrequencyRow } from '../../utils/importers/rrsImporter';
import {
  bouwFrequentiestaatUitZaalResultaten,
  type HistoricalBoard,
  type HistoricalTournament,
} from './historicalTournament';
import {
  haalSpelerPositieVoorBord,
  type SpelerLijn,
} from './multiplexClubRotation';
import {
  createInitialTournamentStanding,
  recordBoardResult,
  type RollingTournamentStanding,
} from './rollingScore';

export interface ClubavondOrigineelResultaat {
  readonly contract?: string;
  readonly declarer?: 'N' | 'S' | 'E' | 'W';
  readonly tricksMade?: number;
  readonly scoreNs?: number;
  readonly scoreEw?: number;
  readonly eigenScore?: number;
  readonly percentageNs?: number;
  readonly percentageEw?: number;
  readonly eigenPct?: number;
  readonly lead?: string;
}

export interface ClubavondBordToewijzing {
  readonly board: HistoricalBoard;
  readonly boardIndex: number;
  readonly boardNumber: number;
  readonly richting: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly tegenstanderPaar?: string;
  readonly tegenstanderNamen?: string;
  readonly tafelNummer?: number;
  readonly origineelResultaat?: ClubavondOrigineelResultaat;
  readonly frequenties: readonly RrsFrequencyRow[];
}

export interface ClubavondPaarOptie {
  readonly id: string;
  readonly paarLabel: string;
  readonly paarNummer?: number;
  readonly lijn?: string;
  readonly namen?: string;
  readonly borden: readonly ClubavondBordToewijzing[];
  readonly aantalNz: number;
  readonly aantalOw: number;
}

export interface ClubavondOverzicht {
  readonly heeftExplicieteParen: boolean;
  readonly lijnen: readonly string[];
  readonly paren: readonly ClubavondPaarOptie[];
}

export interface ClubavondSpeelContext {
  readonly boardNumber: number;
  readonly boardIndex: number;
  readonly spelerPaarId: string;
  readonly spelerPaarLabel: string;
  readonly spelerPaarNummer?: number;
  readonly spelerNamen?: string;
  readonly lijn?: string;
  readonly richting: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly toernooiTitel: string;
  readonly tegenstanderPaar?: string;
  readonly origineelResultaat?: ClubavondOrigineelResultaat;
  readonly frequenties: readonly RrsFrequencyRow[];
}

export interface ClubavondSpelReferentie {
  readonly toernooiTitel: string;
  readonly boardNumber: number;
  readonly spelerPaarLabel: string;
  readonly spelerPaarNummer?: number;
  readonly spelerNamen?: string;
  readonly lijn?: string;
  readonly richting: SpelerLijn;
  readonly origineelResultaat?: ClubavondOrigineelResultaat;
  readonly frequenties: readonly RrsFrequencyRow[];
}

export type ClubavondVergelijkingStatus = 'beter' | 'gelijk' | 'minder' | 'onbekend';

export interface ClubavondPlaatsing {
  readonly eigenScore: number;
  readonly scoreNs: number;
  readonly eigenPct: number;
  readonly rangNummer: number;
  readonly totaalParen: number;
  readonly gedeeldAantal: number;
}

export interface ClubavondEigenResultaatInvoer {
  readonly contract?: string;
  readonly declarer?: 'N' | 'S' | 'E' | 'W';
  readonly tricksMade?: number;
  readonly scoreNs: number;
}

export interface ClubavondResultaatVergelijking {
  readonly richting: SpelerLijn;
  readonly spelerPaarLabel: string;
  readonly lijn?: string;
  readonly eigenResultaat: {
    readonly contract?: string;
    readonly declarer?: 'N' | 'S' | 'E' | 'W';
    readonly tricksMade?: number;
    readonly scoreNs: number;
    readonly eigenScore: number;
    readonly eigenPct?: number;
  };
  readonly clubavondResultaat?: ClubavondOrigineelResultaat;
  readonly eigenPlaatsing?: ClubavondPlaatsing;
  readonly clubavondPlaatsing?: ClubavondPlaatsing;
  readonly verschilScore?: number;
  readonly verschilPct?: number;
  readonly status: ClubavondVergelijkingStatus;
}

const SECTIE_KOLOM_REGEX = /^(SECTION|LIJN|LINE|GROUP|GROEP|REEKS)$/i;
const PAAR_PREFIX_REGEX = /^([A-Za-z]{1,2})[\s-]?(\d+)$/;

function schoonTekst(waarde?: string): string | undefined {
  if (!waarde) return undefined;
  const trimmed = waarde.trim();
  if (!trimmed || trimmed === '-' || trimmed === '?' || trimmed === '#') {
    return undefined;
  }
  return trimmed;
}

function leesLijnUitScoreRij(
  row: PbnScoreTableRow,
  boardSection?: string
): string | undefined {
  if (row.rawColumns) {
    for (const [key, val] of Object.entries(row.rawColumns)) {
      if (SECTIE_KOLOM_REGEX.test(key.trim())) {
        const schoon = schoonTekst(val);
        if (schoon) return schoon;
      }
    }
  }
  return schoonTekst(boardSection);
}

function normaliseerPaarEnLijn(
  rawPair: string | undefined,
  explicieteLijn: string | undefined
): { paarLabel: string; paarNummer?: number; lijn?: string } | null {
  const schoon = schoonTekst(rawPair);
  if (!schoon) return null;

  if (!explicieteLijn) {
    const match = PAAR_PREFIX_REGEX.exec(schoon);
    if (match) {
      const lijn = match[1].toUpperCase();
      const nrStr = String(parseInt(match[2], 10));
      return {
        paarLabel: nrStr,
        paarNummer: parseInt(match[2], 10),
        lijn,
      };
    }
  }

  const enkelGetal = /^0*(\d+)$/.exec(schoon);
  if (enkelGetal) {
    const nr = parseInt(enkelGetal[1], 10);
    return {
      paarLabel: String(nr),
      paarNummer: nr,
      lijn: explicieteLijn,
    };
  }

  return {
    paarLabel: schoon,
    paarNummer: undefined,
    lijn: explicieteLijn,
  };
}

function bouwPaarId(lijn: string | undefined, paarLabel: string): string {
  return lijn ? `${lijn}::${paarLabel}` : paarLabel;
}

function sorteerPaarOpties(a: ClubavondPaarOptie, b: ClubavondPaarOptie): number {
  const lijnA = a.lijn ?? '';
  const lijnB = b.lijn ?? '';
  if (lijnA !== lijnB) {
    return lijnA.localeCompare(lijnB, 'nl', { numeric: true });
  }
  if (a.paarNummer !== undefined && b.paarNummer !== undefined) {
    return a.paarNummer - b.paarNummer;
  }
  return a.paarLabel.localeCompare(b.paarLabel, 'nl', { numeric: true });
}

/**
 * Bouwt de frequentietabel voor een clubavond-bord, bij voorkeur gescoped op de gekozen lijn
 * wanneer het PBN-bestand meerdere lijnen/secties in [ScoreTable] bevat.
 */
export function bouwClubavondFrequentiestaat(
  board: HistoricalBoard,
  lijn?: string
): RrsFrequencyRow[] {
  const rows = board.tableResults;
  if (rows && rows.length > 0) {
    if (lijn) {
      const lijnRijen = rows.filter((row) => {
        const rijLijn =
          leesLijnUitScoreRij(row, board.section) ??
          normaliseerPaarEnLijn(row.pairNs, undefined)?.lijn ??
          normaliseerPaarEnLijn(row.pairEw, undefined)?.lijn;
        return rijLijn === lijn;
      });
      if (lijnRijen.length > 0) {
        return bouwFrequentiestaatUitZaalResultaten(lijnRijen);
      }
    }
    return bouwFrequentiestaatUitZaalResultaten(rows);
  }
  return board.frequencies ? [...board.frequencies] : [];
}

/**
 * Berekent de plaatsing (rangnummer, totaal paren en matchpoint-percentage conform Law 78A)
 * van een score in een gegeven frequentietabel vanuit het perspectief van NS of EW.
 * // Law 78A (Matchpoint Scoring)
 */
export function berekenPlaatsingInFrequentiestaat(
  frequenties: readonly RrsFrequencyRow[],
  scoreNs: number,
  richting: SpelerLijn
): ClubavondPlaatsing | undefined {
  if (!frequenties || frequenties.length === 0) return undefined;

  const totaalParen = frequenties.reduce((sum, r) => sum + Math.max(0, r.freq), 0);
  if (totaalParen <= 0) return undefined;

  const eigenScore = richting === 'EW' ? -scoreNs : scoreNs;

  let beterAantal = 0;
  let gedeeldAantal = 0;
  let slechterAantal = 0;
  let exactMatchRow: RrsFrequencyRow | undefined;

  for (const row of frequenties) {
    const freq = Math.max(0, row.freq);
    if (row.scoreNs === scoreNs) {
      gedeeldAantal += freq;
      exactMatchRow = row;
    } else if (richting === 'NS' ? row.scoreNs > scoreNs : row.scoreNs < scoreNs) {
      beterAantal += freq;
    } else {
      slechterAantal += freq;
    }
  }

  // Law 78A (Matchpoint Scoring):
  // - Exacte match in de frequentietabel: gebruik het officiële percentage van die rij
  // - Tussenliggende of betere/slechtere score: 2 MP per verslagen paar op 2 * totaalParen
  const eigenPct = exactMatchRow
    ? richting === 'EW'
      ? exactMatchRow.pctEw
      : exactMatchRow.pctNs
    : Math.round((slechterAantal / totaalParen) * 1000) / 10;

  return {
    eigenScore,
    scoreNs,
    eigenPct,
    rangNummer: Math.min(beterAantal + 1, totaalParen),
    totaalParen,
    gedeeldAantal,
  };
}

function bouwOrigineelResultaatUitRij(
  row: PbnScoreTableRow,
  richting: SpelerLijn,
  frequenties: readonly RrsFrequencyRow[]
): ClubavondOrigineelResultaat | undefined {
  const genormNs =
    row.scoreNs === 0 && row.scoreEw !== undefined && row.scoreEw !== 0
      ? -row.scoreEw
      : row.scoreNs;
  const genormEw =
    row.scoreEw === 0 && row.scoreNs !== undefined && row.scoreNs !== 0
      ? -row.scoreNs
      : row.scoreEw;

  const scoreNs =
    genormNs !== undefined
      ? genormNs
      : genormEw !== undefined
        ? -genormEw
        : undefined;
  const scoreEw =
    genormEw !== undefined
      ? genormEw
      : scoreNs !== undefined
        ? -scoreNs
        : undefined;

  const heeftEnigeInfo =
    Boolean(row.contract) ||
    row.result !== undefined ||
    scoreNs !== undefined ||
    row.percentageNs !== undefined ||
    row.percentageEw !== undefined;
  if (!heeftEnigeInfo) return undefined;

  const eigenScore =
    scoreNs !== undefined ? (richting === 'EW' ? -scoreNs : scoreNs) : undefined;

  let pctNs = row.percentageNs;
  let pctEw = row.percentageEw;
  if (pctNs === undefined && pctEw !== undefined) {
    pctNs = Math.round((100 - pctEw) * 10) / 10;
  } else if (pctEw === undefined && pctNs !== undefined) {
    pctEw = Math.round((100 - pctNs) * 10) / 10;
  }

  if (pctNs === undefined && scoreNs !== undefined && frequenties.length > 0) {
    const plaatsingNs = berekenPlaatsingInFrequentiestaat(frequenties, scoreNs, 'NS');
    if (plaatsingNs) {
      pctNs = plaatsingNs.eigenPct;
      pctEw = Math.round((100 - pctNs) * 10) / 10;
    }
  }

  const eigenPct = richting === 'EW' ? pctEw : pctNs;

  return {
    contract: row.contract,
    declarer: row.declarer,
    tricksMade: row.result,
    scoreNs,
    scoreEw,
    eigenScore,
    percentageNs: pctNs,
    percentageEw: pctEw,
    eigenPct,
    lead: row.lead,
  };
}

/**
 * Vergelijkt een gespeeld of geanalyseerd resultaat met het echte resultaat van het gekozen paar
 * op de clubavond én met de frequentietabel van dat spel. Pure engine-functie (Grondregel B10).
 */
export function vergelijkClubavondResultaat(params: {
  richting: SpelerLijn;
  spelerPaarLabel: string;
  lijn?: string;
  eigenResultaat: ClubavondEigenResultaatInvoer;
  clubavondResultaat?: ClubavondOrigineelResultaat;
  frequenties: readonly RrsFrequencyRow[];
}): ClubavondResultaatVergelijking {
  const {
    richting,
    spelerPaarLabel,
    lijn,
    eigenResultaat,
    clubavondResultaat,
    frequenties,
  } = params;

  const eigenScore =
    richting === 'EW' ? -eigenResultaat.scoreNs : eigenResultaat.scoreNs;

  const eigenPlaatsing = berekenPlaatsingInFrequentiestaat(
    frequenties,
    eigenResultaat.scoreNs,
    richting
  );

  const clubavondPlaatsing =
    clubavondResultaat?.scoreNs !== undefined
      ? berekenPlaatsingInFrequentiestaat(
          frequenties,
          clubavondResultaat.scoreNs,
          richting
        )
      : undefined;

  const eigenPct = eigenPlaatsing?.eigenPct;
  const clubEigenScore =
    clubavondResultaat?.eigenScore ??
    (clubavondResultaat?.scoreNs !== undefined
      ? richting === 'EW'
        ? -clubavondResultaat.scoreNs
        : clubavondResultaat.scoreNs
      : undefined);
  const clubPct = clubavondResultaat?.eigenPct ?? clubavondPlaatsing?.eigenPct;

  const verschilScore =
    clubEigenScore !== undefined ? eigenScore - clubEigenScore : undefined;
  const verschilPct =
    eigenPct !== undefined && clubPct !== undefined
      ? Math.round((eigenPct - clubPct) * 10) / 10
      : undefined;

  let status: ClubavondVergelijkingStatus = 'onbekend';
  if (verschilScore !== undefined) {
    if (verschilScore > 0) {
      status = 'beter';
    } else if (verschilScore < 0) {
      status = 'minder';
    } else if (verschilPct !== undefined && Math.abs(verschilPct) >= 0.05) {
      status = verschilPct > 0 ? 'beter' : 'minder';
    } else {
      status = 'gelijk';
    }
  }

  return {
    richting,
    spelerPaarLabel,
    lijn,
    eigenResultaat: {
      contract: eigenResultaat.contract,
      declarer: eigenResultaat.declarer,
      tricksMade: eigenResultaat.tricksMade,
      scoreNs: eigenResultaat.scoreNs,
      eigenScore,
      eigenPct,
    },
    clubavondResultaat,
    eigenPlaatsing,
    clubavondPlaatsing,
    verschilScore,
    verschilPct,
    status,
  };
}

/**
 * Extraheert alle beschikbare lijnen, paren/spelers, originele clubavondresultaten,
 * frequentietabellen en bijbehorende borden + NZ/OW-richting uit een geladen bestand.
 * Pure engine-functie (Grondregel B10).
 */
export function extraheerClubavondOverzicht(
  tournament: HistoricalTournament
): ClubavondOverzicht {
  interface MutablePaar {
    id: string;
    paarLabel: string;
    paarNummer?: number;
    lijn?: string;
    namen?: string;
    bordenMap: Map<number, ClubavondBordToewijzing>;
  }

  const parenMap = new Map<string, MutablePaar>();
  const lijnenSet = new Set<string>();

  const voegToewijzingToe = (
    paarInfo: { paarLabel: string; paarNummer?: number; lijn?: string },
    namen: string | undefined,
    toewijzing: ClubavondBordToewijzing
  ) => {
    const id = bouwPaarId(paarInfo.lijn, paarInfo.paarLabel);
    if (paarInfo.lijn) {
      lijnenSet.add(paarInfo.lijn);
    }
    let entry = parenMap.get(id);
    if (!entry) {
      entry = {
        id,
        paarLabel: paarInfo.paarLabel,
        paarNummer: paarInfo.paarNummer,
        lijn: paarInfo.lijn,
        namen: schoonTekst(namen),
        bordenMap: new Map<number, ClubavondBordToewijzing>(),
      };
      parenMap.set(id, entry);
    } else if (!entry.namen && schoonTekst(namen)) {
      entry.namen = schoonTekst(namen);
    }

    if (!entry.bordenMap.has(toewijzing.boardNumber)) {
      entry.bordenMap.set(toewijzing.boardNumber, toewijzing);
    }
  };

  for (let boardIndex = 0; boardIndex < tournament.boards.length; boardIndex++) {
    const board = tournament.boards[boardIndex];
    const rows = board.tableResults;
    if (!rows || rows.length === 0) continue;

    // Cache frequentietabel per lijn op dit bord
    const freqCache = new Map<string, RrsFrequencyRow[]>();
    const haalFreq = (lijn?: string): RrsFrequencyRow[] => {
      const key = lijn ?? '__ALL__';
      const cached = freqCache.get(key);
      if (cached) return cached;
      const computed = bouwClubavondFrequentiestaat(board, lijn);
      freqCache.set(key, computed);
      return computed;
    };

    for (const row of rows) {
      const lijn = leesLijnUitScoreRij(row, board.section);
      const nsInfo = normaliseerPaarEnLijn(row.pairNs, lijn);
      const ewInfo = normaliseerPaarEnLijn(row.pairEw, lijn);
      const effectieveLijn = nsInfo?.lijn ?? ewInfo?.lijn ?? lijn;
      const frequenties = haalFreq(effectieveLijn);

      if (nsInfo) {
        voegToewijzingToe(nsInfo, row.namesNs, {
          board,
          boardIndex,
          boardNumber: board.boardNumber,
          richting: 'NS',
          spelerPositieNl: 'Zuid',
          tegenstanderPaar: ewInfo?.paarLabel,
          tegenstanderNamen: schoonTekst(row.namesEw),
          tafelNummer: row.table,
          origineelResultaat: bouwOrigineelResultaatUitRij(row, 'NS', frequenties),
          frequenties,
        });
      }

      if (ewInfo) {
        voegToewijzingToe(ewInfo, row.namesEw, {
          board,
          boardIndex,
          boardNumber: board.boardNumber,
          richting: 'EW',
          spelerPositieNl: 'West',
          tegenstanderPaar: nsInfo?.paarLabel,
          tegenstanderNamen: schoonTekst(row.namesNs),
          tafelNummer: row.table,
          origineelResultaat: bouwOrigineelResultaatUitRij(row, 'EW', frequenties),
          frequenties,
        });
      }
    }
  }

  if (parenMap.size > 0) {
    const paren: ClubavondPaarOptie[] = Array.from(parenMap.values())
      .map((item) => {
        const borden = Array.from(item.bordenMap.values()).sort(
          (a, b) => a.boardNumber - b.boardNumber
        );
        const aantalNz = borden.filter((b) => b.richting === 'NS').length;
        const aantalOw = borden.length - aantalNz;
        return {
          id: item.id,
          paarLabel: item.paarLabel,
          paarNummer: item.paarNummer,
          lijn: item.lijn,
          namen: item.namen,
          borden,
          aantalNz,
          aantalOw,
        };
      })
      .sort(sorteerPaarOpties);

    const lijnen = Array.from(lijnenSet).sort((a, b) =>
      a.localeCompare(b, 'nl', { numeric: true })
    );

    return {
      heeftExplicieteParen: true,
      lijnen,
      paren,
    };
  }

  // Fallback wanneer het bestand geen [ScoreTable] met paarnummers bevat (bijv. losse PBN/RRS/DLM-spellen)
  const fallbackAantal = Math.min(12, Math.max(2, tournament.pairsCount ?? 12));
  const eersteSpelers = tournament.boards[0]?.players;
  const nsNamen =
    eersteSpelers?.north && eersteSpelers?.south
      ? `${eersteSpelers.north} - ${eersteSpelers.south}`
      : undefined;
  const ewNamen =
    eersteSpelers?.east && eersteSpelers?.west
      ? `${eersteSpelers.east} - ${eersteSpelers.west}`
      : undefined;

  const fallbackParen: ClubavondPaarOptie[] = [];
  for (let nr = 1; nr <= fallbackAantal; nr++) {
    const borden: ClubavondBordToewijzing[] = tournament.boards.map((board, boardIndex) => {
      const pos = haalSpelerPositieVoorBord(nr, board.boardNumber);
      const frequenties = bouwClubavondFrequentiestaat(board);
      const origineelResultaat: ClubavondOrigineelResultaat | undefined =
        board.scoreNs !== undefined || board.contract
          ? {
              contract: board.contract,
              declarer: board.declarer,
              tricksMade: board.tricksMade,
              scoreNs: board.scoreNs,
              scoreEw: board.scoreNs !== undefined ? -board.scoreNs : undefined,
              eigenScore:
                board.scoreNs !== undefined
                  ? pos.lijn === 'EW'
                    ? -board.scoreNs
                    : board.scoreNs
                  : undefined,
            }
          : undefined;
      return {
        board,
        boardIndex,
        boardNumber: board.boardNumber,
        richting: pos.lijn,
        spelerPositieNl: pos.spelerPositieNl,
        tegenstanderPaar:
          pos.tegenstanderPaar !== undefined ? String(pos.tegenstanderPaar) : undefined,
        tafelNummer: pos.tafelNummer,
        origineelResultaat,
        frequenties,
      };
    });
    const aantalNz = borden.filter((b) => b.richting === 'NS').length;
    fallbackParen.push({
      id: String(nr),
      paarLabel: String(nr),
      paarNummer: nr,
      namen: nr === 1 ? nsNamen : nr === 2 ? ewNamen : undefined,
      borden,
      aantalNz,
      aantalOw: borden.length - aantalNz,
    });
  }

  return {
    heeftExplicieteParen: false,
    lijnen: [],
    paren: fallbackParen,
  };
}

/**
 * Filtert de lijst met clubavond-paren op de geselecteerde lijn (indien gekozen).
 */
export function filterClubavondParenOpLijn(
  paren: readonly ClubavondPaarOptie[],
  lijn?: string | null
): ClubavondPaarOptie[] {
  if (!lijn) return [...paren];
  return paren.filter((p) => p.lijn === lijn);
}

/**
 * Genereert een stabiele data-testid suffix voor een paaroptie.
 */
export function maakClubavondPaarTestId(
  paar: Pick<ClubavondPaarOptie, 'lijn' | 'paarLabel'>
): string {
  const schoon = (val: string) => val.replace(/[^A-Za-z0-9_-]+/g, '-');
  return paar.lijn
    ? `clubavond-paar-optie-${schoon(paar.lijn)}-${schoon(paar.paarLabel)}`
    : `clubavond-paar-optie-${schoon(paar.paarLabel)}`;
}

/**
 * Bouwt de volledige tafelcontext voor het naspelen van een clubavond-bord vanuit het gekozen paar,
 * waarbij de tafel automatisch in de juiste richting NZ (Zuid) of OW (West) wordt geplaatst.
 */
export function maakClubavondSpeelContext(
  tournament: Pick<HistoricalTournament, 'title'>,
  paar: ClubavondPaarOptie,
  bordToewijzing: ClubavondBordToewijzing
): ClubavondSpeelContext {
  return {
    boardNumber: bordToewijzing.boardNumber,
    boardIndex: bordToewijzing.boardIndex,
    spelerPaarId: paar.id,
    spelerPaarLabel: paar.paarLabel,
    spelerPaarNummer: paar.paarNummer,
    spelerNamen: paar.namen,
    lijn: paar.lijn,
    richting: bordToewijzing.richting,
    spelerPositieNl: bordToewijzing.spelerPositieNl,
    toernooiTitel: tournament.title,
    tegenstanderPaar: bordToewijzing.tegenstanderPaar,
    origineelResultaat: bordToewijzing.origineelResultaat,
    frequenties: bordToewijzing.frequenties,
  };
}

/**
 * Converteert een ClubavondSpeelContext naar een serialiseerbare ClubavondSpelReferentie
 * voor opslag op CompletedGame (Speeltafel-resultaat en Analysetafel).
 */
export function maakClubavondReferentie(
  context: ClubavondSpeelContext
): ClubavondSpelReferentie {
  return {
    toernooiTitel: context.toernooiTitel,
    boardNumber: context.boardNumber,
    spelerPaarLabel: context.spelerPaarLabel,
    spelerPaarNummer: context.spelerPaarNummer,
    spelerNamen: context.spelerNamen,
    lijn: context.lijn,
    richting: context.richting,
    origineelResultaat: context.origineelResultaat,
    frequenties: context.frequenties,
  };
}

export interface GescheidenToernooiSessie {
  readonly tournament: HistoricalTournament | null;
  readonly standing?: RollingTournamentStanding;
  readonly activeBoardIndex: number;
}

export interface ClubzittingSessie extends GescheidenToernooiSessie {
  readonly selectedLijn: string | null;
  readonly selectedPaarId: string | null;
}

export interface ToernooiModusSessies {
  readonly historisch: GescheidenToernooiSessie;
  readonly clubzitting: ClubzittingSessie;
}

/**
 * Maakt de initiële gescheiden staat voor Historische Toernooien en Clubzitting Naspelen.
 */
export function maakInitieleToernooiSessies(): ToernooiModusSessies {
  return {
    historisch: {
      tournament: null,
      standing: undefined,
      activeBoardIndex: 0,
    },
    clubzitting: {
      tournament: null,
      standing: undefined,
      activeBoardIndex: 0,
      selectedLijn: null,
      selectedPaarId: null,
    },
  };
}

/**
 * Laadt een historisch toernooi zonder de actieve clubzitting aan te raken.
 */
export function laadHistorischToernooiInSessies(
  sessies: ToernooiModusSessies,
  tournament: HistoricalTournament,
  spelerPaarNummer?: number
): ToernooiModusSessies {
  const initialCount = Math.min(24, Math.max(1, tournament.boards.length));
  return {
    ...sessies,
    historisch: {
      tournament,
      standing: createInitialTournamentStanding(initialCount, tournament.id, {
        spelerPaarNummer,
      }),
      activeBoardIndex: 0,
    },
  };
}

/**
 * Sluit uitsluitend het actieve historische toernooi; de clubzitting blijft ongemoeid.
 */
export function sluitHistorischToernooiInSessies(
  sessies: ToernooiModusSessies
): ToernooiModusSessies {
  return {
    ...sessies,
    historisch: {
      tournament: null,
      standing: undefined,
      activeBoardIndex: 0,
    },
  };
}

/**
 * Laadt een clubzitting zonder het actieve historische toernooi aan te raken.
 */
export function laadClubzittingInSessies(
  sessies: ToernooiModusSessies,
  tournament: HistoricalTournament
): ToernooiModusSessies {
  const boardCount = Math.max(1, tournament.boards.length);
  return {
    ...sessies,
    clubzitting: {
      tournament,
      standing: createInitialTournamentStanding(boardCount, tournament.id),
      activeBoardIndex: 0,
      selectedLijn: null,
      selectedPaarId: null,
    },
  };
}

/**
 * Sluit uitsluitend de actieve clubzitting; het historische toernooi blijft ongemoeid.
 */
export function sluitClubzittingInSessies(
  sessies: ToernooiModusSessies
): ToernooiModusSessies {
  return {
    ...sessies,
    clubzitting: {
      tournament: null,
      standing: undefined,
      activeBoardIndex: 0,
      selectedLijn: null,
      selectedPaarId: null,
    },
  };
}

/**
 * Registreert een gespeeld bordresultaat strikt in de gekozen wedstrijdsessie
 * ('historisch' of 'clubzitting') zonder de andere wedstrijd te beïnvloeden.
 */
export function registreerBordResultaatInSessies(
  sessies: ToernooiModusSessies,
  doel: 'historisch' | 'clubzitting',
  board: HistoricalBoard,
  scoreNs: number,
  options?: {
    contract?: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    tricks?: number;
    playerSeat?: 'N' | 'E' | 'S' | 'W';
    playedLine?: SpelerLijn;
    fallbackPaarNummer?: number;
  }
): ToernooiModusSessies {
  const doelSessie = doel === 'clubzitting' ? sessies.clubzitting : sessies.historisch;
  const activeTourId = doelSessie.tournament?.id ?? (doel === 'clubzitting' ? 'clubzitting' : 'simultaan-08');
  const defaultCount = doelSessie.tournament
    ? doel === 'clubzitting'
      ? Math.max(1, doelSessie.tournament.boards.length)
      : Math.min(24, Math.max(1, doelSessie.tournament.boards.length))
    : 24;

  const baseStanding =
    doelSessie.standing &&
    (!doelSessie.standing.tournamentId || doelSessie.standing.tournamentId === activeTourId)
      ? doelSessie.standing
      : createInitialTournamentStanding(defaultCount, activeTourId, {
          spelerPaarNummer: options?.fallbackPaarNummer,
        });

  const lijn: SpelerLijn =
    options?.playedLine ??
    haalSpelerPositieVoorBord(baseStanding.spelerPaarNummer, board.boardNumber).lijn;

  const nextStanding = recordBoardResult(baseStanding, board, scoreNs, {
    contract: options?.contract,
    declarer: options?.declarer,
    tricks: options?.tricks,
    playerSeat: options?.playerSeat ?? (lijn === 'EW' ? 'W' : 'S'),
    playedLine: lijn,
  });

  if (doel === 'clubzitting') {
    return {
      ...sessies,
      clubzitting: {
        ...sessies.clubzitting,
        standing: nextStanding,
      },
    };
  }

  return {
    ...sessies,
    historisch: {
      ...sessies.historisch,
      standing: nextStanding,
    },
  };
}
