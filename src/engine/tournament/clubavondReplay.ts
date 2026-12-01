import type { PbnScoreTableRow } from '../../types/pbn';
import type { HistoricalBoard, HistoricalTournament } from './historicalTournament';
import {
  haalSpelerPositieVoorBord,
  type SpelerLijn,
} from './multiplexClubRotation';

export interface ClubavondBordToewijzing {
  readonly board: HistoricalBoard;
  readonly boardIndex: number;
  readonly boardNumber: number;
  readonly richting: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly tegenstanderPaar?: string;
  readonly tegenstanderNamen?: string;
  readonly tafelNummer?: number;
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
  readonly lijn?: string;
  readonly richting: SpelerLijn;
  readonly spelerPositieNl: 'Zuid' | 'West';
  readonly toernooiTitel: string;
  readonly tegenstanderPaar?: string;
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
 * Extraheert alle beschikbare lijnen, paren/spelers en bijbehorende borden + NZ/OW-richting
 * uit een geladen clubavond-/toernooibestand. Pure engine-functie (Grondregel B10).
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

    for (const row of rows) {
      const lijn = leesLijnUitScoreRij(row, board.section);
      const nsInfo = normaliseerPaarEnLijn(row.pairNs, lijn);
      const ewInfo = normaliseerPaarEnLijn(row.pairEw, lijn);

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
      return {
        board,
        boardIndex,
        boardNumber: board.boardNumber,
        richting: pos.lijn,
        spelerPositieNl: pos.spelerPositieNl,
        tegenstanderPaar:
          pos.tegenstanderPaar !== undefined ? String(pos.tegenstanderPaar) : undefined,
        tafelNummer: pos.tafelNummer,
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
    lijn: paar.lijn,
    richting: bordToewijzing.richting,
    spelerPositieNl: bordToewijzing.spelerPositieNl,
    toernooiTitel: tournament.title,
    tegenstanderPaar: bordToewijzing.tegenstanderPaar,
  };
}
