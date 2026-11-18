import type { Deal } from '../../types/cards';
import type { PbnPlayers, PbnScoreTableRow, SpelState } from '../../types/pbn';
import {
  parseRRS,
  importeerVanRrs,
  type RrsFrequencyRow,
} from '../../utils/importers/rrsImporter';
import {
  parseLIN,
  importeerAlleVanLin,
} from '../../utils/importers/linImporter';
import { importeerVanDlm } from '../../utils/importers/dlmImporter';
import {
  detecteerBestandsFormaat,
  type BestandsFormaat,
} from '../../utils/importers/detectImporter';
import {
  parsePBN,
  parseHandNaarKaarten,
  berekenScoreUitContractEnSlagen,
  importeerAlleVanPbn,
} from '../pbn';
import { berekenMatchpoints } from '../tournament';
import { bepaalOptimaalContractVanDeal } from '../ddsOptimalContract';

export interface ScoreFrequencyResult {
  scoreNs: number;
  scoreEw: number;
  matchpointPctNs: number; // e.g. 48.1 (%)
  matchpointPctEw: number; // e.g. 51.9 (%)
  matchedRow: RrsFrequencyRow | null;
  rankSummary: string; // e.g. "Gelijk aan 131 paren (48,1% NS)"
  nsDimp?: number;
  ewDimp?: number;
  nsPimp?: number;
  ewPimp?: number;
  educationalHint: string;
  isDdsFallback?: boolean;
  ddsParScoreNs?: number;
  ddsOptimumText?: string;
}

export interface HistoricalBoard {
  boardNumber: number;
  deal: Deal;
  dealer: 'N' | 'S' | 'E' | 'W';
  vulnerability: 'None' | 'NS' | 'EW' | 'All';
  bids: string[];
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricksMade?: number;
  scoreNs?: number;
  commentFr?: string;
  commentNl?: string;
  players?: PbnPlayers;
  tableResults?: PbnScoreTableRow[];
  frequencies: RrsFrequencyRow[];
}

export interface HistoricalTournament {
  id: string;
  title: string;
  event: string;
  date?: string;
  numBoards: number;
  pairsCount?: number;
  sourceFormat?: BestandsFormaat;
  heeftResultaten?: boolean;
  totalResultRows?: number;
  scoringType?: 'matchpoints' | 'imp';
  boards: HistoricalBoard[];
}

export interface GeimporteerdBestandResultaat {
  formaat: BestandsFormaat;
  bestandsnaam?: string;
  heeftResultaten: boolean;
  aantalSpellen: number;
  aantalUitslagen: number;
  eersteSpelState: SpelState;
  alleSpelStates: SpelState[];
  tournament: HistoricalTournament;
}

/**
 * Vertaalt Franse suit-symbolen (!, @, #, $) naar bridge-symbolen (♣, ♦, ♥, ♠)
 * en maakt alinea-overgangen netjes op.
 */
export function opmakenEducatiefCommentaar(rawComment?: string): string {
  if (!rawComment) return 'Geen educatief commentaar beschikbaar voor dit bord.';

  const formatted = rawComment
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/!/g, '♣')
    .replace(/\^/g, '\n\n');

  return formatted.trim();
}

/**
 * Bouwt een RrsFrequencyRow-lijst op basis van zaalresultaten (bijv. uit PBN [ScoreTable] of BBO .lin).
 * Gebruikt de opgegeven Percentage_NS indien aanwezig, of berekent exacte matchpoint-percentages conform WBF Law 78A.
 */
export function bouwFrequentiestaatUitZaalResultaten(
  rows: readonly PbnScoreTableRow[]
): RrsFrequencyRow[] {
  const geldigeRijen = rows.filter((r): r is PbnScoreTableRow & { scoreNs: number } =>
    typeof r.scoreNs === 'number' && !Number.isNaN(r.scoreNs)
  );
  if (geldigeRijen.length === 0) return [];

  const n = geldigeRijen.length;
  // Law 78A (Matchpoint Scoring): maxMatchpoints = 2 * (n - 1)
  const alleScores = geldigeRijen.map((r) => r.scoreNs);
  const mpUitslagen = berekenMatchpoints(alleScores);
  const maxMp = 2 * (n - 1);

  interface Groep {
    scoreNs: number;
    freq: number;
    explicietePctNs: number[];
    berekendPctNs: number;
  }

  const groepen = new Map<number, Groep>();
  for (let i = 0; i < n; i++) {
    const rij = geldigeRijen[i];
    const berekendPct =
      maxMp > 0 ? Math.round((mpUitslagen[i].matchpoints / maxMp) * 1000) / 10 : 50.0;

    const bestaand = groepen.get(rij.scoreNs);
    if (bestaand) {
      bestaand.freq += 1;
      if (rij.percentageNs !== undefined) {
        bestaand.explicietePctNs.push(rij.percentageNs);
      }
    } else {
      groepen.set(rij.scoreNs, {
        scoreNs: rij.scoreNs,
        freq: 1,
        explicietePctNs: rij.percentageNs !== undefined ? [rij.percentageNs] : [],
        berekendPctNs: berekendPct,
      });
    }
  }

  const gesorteerd = Array.from(groepen.values()).sort((a, b) => b.scoreNs - a.scoreNs);

  return gesorteerd.map((g) => {
    const pctNs =
      g.explicietePctNs.length > 0
        ? Math.round(
            (g.explicietePctNs.reduce((acc, v) => acc + v, 0) / g.explicietePctNs.length) * 10
          ) / 10
        : g.berekendPctNs;
    const pctEw = Math.round((100 - pctNs) * 10) / 10;

    return {
      freq: g.freq,
      scoreNs: g.scoreNs,
      scoreEw: -g.scoreNs,
      pctNs,
      pctEw,
    };
  });
}

/**
 * Converteert een RRS tour datastructuur naar een HistoricalTournament model.
 */
export function createHistoricalTournamentFromRrs(
  rrsText: string,
  id = 'rrs-simultaan',
  title?: string
): HistoricalTournament {
  const tourData = parseRRS(rrsText);

  const boards: HistoricalBoard[] = tourData.boards.map((b) => ({
    boardNumber: b.boardNumber,
    deal: b.deal,
    dealer: b.dealer,
    vulnerability: b.vulnerability,
    bids: b.bids,
    contract: b.contract,
    declarer: b.declarer,
    tricksMade: b.nrTricks,
    scoreNs: b.scoreNs,
    commentFr: b.commentFr ?? b.comment,
    commentNl: opmakenEducatiefCommentaar(b.commentFr ?? b.comment),
    frequencies: b.frequencies,
  }));

  const totalResultRows = boards.reduce(
    (sum, b) =>
      sum +
      (b.frequencies.length > 0
        ? b.frequencies.reduce((acc, f) => acc + f.freq, 0)
        : b.scoreNs !== undefined || b.contract
        ? 1
        : 0),
    0
  );
  const heeftResultaten = totalResultRows > 0;

  return {
    id,
    title: title ?? tourData.event ?? 'Historisch Toernooi',
    event: tourData.event ?? 'Simultaan Toernooi',
    date: tourData.date,
    numBoards: tourData.numBoards ?? boards.length,
    pairsCount: tourData.pairs,
    sourceFormat: 'rrs',
    heeftResultaten,
    totalResultRows,
    boards,
  };
}

/**
 * Converteert een PBN tekst-bestand naar een HistoricalTournament model.
 * Ondersteunt zowel pure PBN-handenbestanden als PBN-bestanden met [ScoreTable] en resultaattags.
 */
export function createHistoricalTournamentFromPbn(
  pbnText: string,
  id = 'pbn-toernooi',
  title?: string
): HistoricalTournament {
  const rawDeals = parsePBN(pbnText);
  const deals = rawDeals.filter(
    (d) => d.hands.north || d.hands.east || d.hands.south || d.hands.west
  );
  if (deals.length === 0) {
    throw new Error('Geen geldige PBN-tekst ontvangen of geen deals gevonden.');
  }

  let totalResultRows = 0;

  const boards: HistoricalBoard[] = deals.map((d, index) => {
    const getTag = (name: string): string | undefined =>
      d.tags.find((t) => t.name.toUpperCase() === name.toUpperCase())?.value;

    const boardNumber = d.board ?? (getTag('BOARD') ? parseInt(getTag('BOARD')!, 10) : index + 1);
    const dealer = (d.dealer ?? getTag('DEALER')?.[0]?.toUpperCase() ?? 'N') as 'N' | 'S' | 'E' | 'W';
    const vulnerability = (d.vulnerable ?? getTag('VULNERABLE') ?? 'None') as 'None' | 'NS' | 'EW' | 'All';

    const deal: Deal = {
      north: parseHandNaarKaarten(d.hands.north ?? ''),
      east: parseHandNaarKaarten(d.hands.east ?? ''),
      south: parseHandNaarKaarten(d.hands.south ?? ''),
      west: parseHandNaarKaarten(d.hands.west ?? ''),
    };

    const rawContractTag = getTag('CONTRACT');
    const rawResultTag = getTag('RESULT') ?? d.result;
    const rawDeclarerTag = (getTag('DECLARER')?.[0]?.toUpperCase() as 'N' | 'S' | 'E' | 'W') ?? undefined;
    const scoreNsTag = getTag('SCORE');

    let scoreNs: number | undefined;
    if (scoreNsTag) {
      const match = scoreNsTag.match(/NS\s*([+-]?\d+)/i) || scoreNsTag.match(/([+-]?\d+)/);
      if (match) {
        scoreNs = parseInt(match[1], 10);
      }
    }

    const parsedTricks =
      rawResultTag && /^\d+$/.test(rawResultTag.trim())
        ? parseInt(rawResultTag.trim(), 10)
        : undefined;

    if (scoreNs === undefined && rawContractTag && rawContractTag !== '-') {
      scoreNs = berekenScoreUitContractEnSlagen(
        rawContractTag,
        rawDeclarerTag,
        parsedTricks,
        vulnerability
      );
    }

    const tableResults = d.scoreTable && d.scoreTable.length > 0 ? [...d.scoreTable] : undefined;
    const frequencies = tableResults ? bouwFrequentiestaatUitZaalResultaten(tableResults) : [];

    const hoofdRij = tableResults?.[0];
    const contract =
      (rawContractTag && rawContractTag !== '-' ? rawContractTag : undefined) ??
      hoofdRij?.contract;
    const declarer = rawDeclarerTag ?? hoofdRij?.declarer;
    const effectieveScoreNs = scoreNs ?? frequencies[0]?.scoreNs ?? hoofdRij?.scoreNs;
    const tricksMade = parsedTricks ?? hoofdRij?.result;

    if (tableResults && tableResults.length > 0) {
      totalResultRows += tableResults.length;
    } else if (
      (rawContractTag && rawContractTag !== '-') ||
      (rawResultTag && rawResultTag !== '-') ||
      scoreNs !== undefined
    ) {
      totalResultRows += 1;
    }

    const commentTag =
      getTag('COMMENT') ?? d.tags.find((t) => t.name.toLowerCase().includes('comment'))?.value;

    return {
      boardNumber,
      deal,
      dealer,
      vulnerability,
      bids: d.bids ?? [],
      contract,
      declarer,
      tricksMade,
      scoreNs: effectieveScoreNs,
      commentFr: commentTag,
      commentNl: opmakenEducatiefCommentaar(commentTag),
      players: d.players,
      tableResults,
      frequencies,
    };
  });

  const firstEvent =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'EVENT')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'EVENT')?.value;
  const firstDate =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'DATE')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'DATE')?.value;
  const firstScoring =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'SCORING')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'SCORING')?.value;

  const scoringType: 'matchpoints' | 'imp' | undefined =
    firstScoring?.toUpperCase() === 'IMP' ||
    id.toLowerCase().includes('imp') ||
    id.toLowerCase().includes('viertallen') ||
    firstEvent?.toLowerCase().includes('imp') ||
    firstEvent?.toLowerCase().includes('viertallen')
      ? 'imp'
      : undefined;

  return {
    id,
    title: title ?? firstEvent ?? 'PBN Toernooi',
    event: firstEvent ?? 'PBN Handenbestand',
    date: firstDate,
    numBoards: boards.length,
    sourceFormat: 'pbn',
    heeftResultaten: totalResultRows > 0,
    totalResultRows,
    scoringType,
    boards,
  };
}

/**
 * Converteert een BBO .lin tekst naar een HistoricalTournament model.
 */
export function createHistoricalTournamentFromLin(
  linText: string,
  id = 'lin-toernooi',
  title?: string
): HistoricalTournament {
  const linDeals = parseLIN(linText);
  if (linDeals.length === 0) {
    throw new Error('Geen geldige LIN: geen spellen gevonden in BBO-bestand.');
  }

  // Groepeer op spelnummer zodat Open/Closed kamer of meerdere tafels per spel gecombineerd worden
  const perBord = new Map<number, typeof linDeals>();
  for (let i = 0; i < linDeals.length; i++) {
    const ld = linDeals[i];
    const bNum = ld.board ?? i + 1;
    const lijst = perBord.get(bNum);
    if (lijst) {
      lijst.push(ld);
    } else {
      perBord.set(bNum, [ld]);
    }
  }

  let totalResultRows = 0;
  const boards: HistoricalBoard[] = [];

  for (const [boardNumber, groep] of perBord.entries()) {
    const eerste = groep[0];
    const tableResults: PbnScoreTableRow[] = [];

    for (let idx = 0; idx < groep.length; idx++) {
      const item = groep[idx];
      const heeftUitslag =
        item.scoreNs !== undefined ||
        item.tricksMade !== undefined ||
        Boolean(item.resultCode);

      if (heeftUitslag) {
        tableResults.push({
          table: idx + 1,
          pairNs: item.room === 'open' ? 'Open NZ' : item.room === 'closed' ? 'Gesloten NZ' : `Tafel ${idx + 1} NZ`,
          pairEw: item.room === 'open' ? 'Open OW' : item.room === 'closed' ? 'Gesloten OW' : `Tafel ${idx + 1} OW`,
          namesNs:
            item.players?.north && item.players?.south
              ? `${item.players.north} - ${item.players.south}`
              : undefined,
          namesEw:
            item.players?.east && item.players?.west
              ? `${item.players.east} - ${item.players.west}`
              : undefined,
          contract: item.contract,
          declarer: item.declarer,
          result: item.tricksMade,
          scoreNs: item.scoreNs,
          scoreEw: item.scoreNs !== undefined ? -item.scoreNs : undefined,
        });
      }
    }

    totalResultRows += tableResults.length;
    const frequencies = bouwFrequentiestaatUitZaalResultaten(tableResults);

    boards.push({
      boardNumber,
      deal: eerste.deal,
      dealer: eerste.dealer ?? 'N',
      vulnerability: eerste.vulnerability ?? 'None',
      bids: eerste.bids,
      contract: eerste.contract,
      declarer: eerste.declarer,
      tricksMade: eerste.tricksMade,
      scoreNs: eerste.scoreNs,
      commentNl: 'Geen educatief commentaar beschikbaar voor dit bord.',
      players: eerste.players,
      tableResults: tableResults.length > 0 ? tableResults : undefined,
      frequencies,
    });
  }

  const eventName = linDeals[0]?.event ?? 'BBO LIN Toernooi';

  return {
    id,
    title: title ?? eventName,
    event: eventName,
    numBoards: boards.length,
    sourceFormat: 'lin',
    heeftResultaten: totalResultRows > 0,
    totalResultRows,
    boards,
  };
}

function maakImportToernooiId(formaat: BestandsFormaat, tekst: string, bestandsnaam?: string): string {
  let hash = 2166136261;
  for (let i = 0; i < tekst.length; i++) {
    hash ^= tekst.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hexHash = (hash >>> 0).toString(16);
  const schoneNaam = bestandsnaam
    ? bestandsnaam
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : formaat;
  return `${formaat}-${schoneNaam || formaat}-${hexHash}`;
}

/**
 * Uniforme detectie en parsing voor PBN, LIN, RRS en DLM bestanden.
 * Bepaalt eenduidig of een bestand uitslagen bevat (`heeftResultaten: boolean`) en levert zowel
 * de Speeltafel-states als het HistoricalTournament-model op.
 */
export function analyseerEnParseImportBestand(
  tekst: string,
  opties?: { formaat?: 'auto' | BestandsFormaat; bestandsnaam?: string }
): GeimporteerdBestandResultaat {
  if (!tekst || tekst.trim() === '') {
    throw new Error('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
  }

  const gekozenFormaat = opties?.formaat ?? 'auto';
  const formaat: BestandsFormaat =
    gekozenFormaat === 'auto' ? detecteerBestandsFormaat(tekst) : gekozenFormaat;
  const uniekId = maakImportToernooiId(formaat, tekst, opties?.bestandsnaam);

  if (formaat === 'rrs') {
    const tournament = createHistoricalTournamentFromRrs(tekst, uniekId);
    if (tournament.boards.length === 0) {
      throw new Error('Geen geldige RRS: geen spellen gevonden in het bestand.');
    }
    const alleSpelStates: SpelState[] = tournament.boards.map((_, idx) =>
      importeerVanRrs(tekst, idx)
    );
    return {
      formaat: 'rrs',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: tournament.heeftResultaten ?? true,
      aantalSpellen: tournament.boards.length,
      aantalUitslagen: tournament.totalResultRows ?? tournament.boards.length,
      eersteSpelState: alleSpelStates[0],
      alleSpelStates,
      tournament,
    };
  }

  if (formaat === 'lin') {
    const alleSpelStates = importeerAlleVanLin(tekst);
    const tournament = createHistoricalTournamentFromLin(tekst, uniekId);
    return {
      formaat: 'lin',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: tournament.heeftResultaten ?? false,
      aantalSpellen: tournament.boards.length,
      aantalUitslagen: tournament.totalResultRows ?? 0,
      eersteSpelState: alleSpelStates[0],
      alleSpelStates,
      tournament,
    };
  }

  if (formaat === 'dlm') {
    const eersteSpelState = importeerVanDlm(tekst);
    const heeftRes = Boolean(eersteSpelState.contract);
    const tournament: HistoricalTournament = {
      id: uniekId,
      title: eersteSpelState.event ?? 'Dealmaster Pro Spel',
      event: eersteSpelState.event ?? 'Dealmaster Pro',
      numBoards: 1,
      sourceFormat: 'dlm',
      heeftResultaten: heeftRes,
      totalResultRows: heeftRes ? 1 : 0,
      boards: [
        {
          boardNumber: eersteSpelState.board ?? 1,
          deal: eersteSpelState.deal,
          dealer: eersteSpelState.dealer ?? 'N',
          vulnerability: eersteSpelState.vulnerable ?? 'None',
          bids: eersteSpelState.bids ?? [],
          contract: eersteSpelState.contract,
          declarer: eersteSpelState.declarer,
          frequencies: [],
        },
      ],
    };
    return {
      formaat: 'dlm',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: heeftRes,
      aantalSpellen: 1,
      aantalUitslagen: heeftRes ? 1 : 0,
      eersteSpelState,
      alleSpelStates: [eersteSpelState],
      tournament,
    };
  }

  // Standaard: PBN
  const alleSpelStates = importeerAlleVanPbn(tekst);
  const tournament = createHistoricalTournamentFromPbn(tekst, uniekId);
  return {
    formaat: 'pbn',
    bestandsnaam: opties?.bestandsnaam,
    heeftResultaten: tournament.heeftResultaten ?? false,
    aantalSpellen: tournament.boards.length,
    aantalUitslagen: tournament.totalResultRows ?? 0,
    eersteSpelState: alleSpelStates[0],
    alleSpelStates,
    tournament,
  };
}

/**
 * Vergelijkt een behaalde score (score NS) met de frequentiestaat van een bord.
 * Bij afwezigheid van RRS-frequentiestaten schakelt de motor automatisch over naar de DDS-benchmark.
 */
export function evaluateScoreAgainstFrequency(
  board: HistoricalBoard,
  scoreNs: number
): ScoreFrequencyResult {
  const scoreEw = -scoreNs;
  const freqs = board.frequencies;

  // ALS er GEEN frequentiestaten zijn (bijv. PBN import), activeer automatisch de DDS-benchmark
  if (!freqs || freqs.length === 0) {
    const ddsOptimum = bepaalOptimaalContractVanDeal(board.deal, board.vulnerability);
    const optimum = ddsOptimum.algemeenOptimum;

    // Bereken par-score vanuit Noord-Zuid perspectief
    let parScoreNs = 0;
    if (optimum.partij === 'Noord-Zuid') {
      parScoreNs = optimum.score;
    } else if (optimum.partij === 'Oost-West') {
      parScoreNs = -optimum.score;
    }

    const diff = scoreNs - parScoreNs;
    let matchpointPctNs = 50.0;

    let rankSummary = '';
    if (diff === 0) {
      matchpointPctNs = 60.0;
      rankSummary = `DDS-Benchmark: Par-score behaald (${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    } else if (diff > 0) {
      matchpointPctNs = Math.min(100.0, Math.round((60.0 + Math.min(40.0, diff / 10)) * 10) / 10);
      rankSummary = `DDS-Benchmark: Par-score overtroffen (+${diff} pt vs Par ${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    } else {
      matchpointPctNs = Math.max(0.0, Math.round(Math.max(0.0, 60.0 + diff / 10) * 10) / 10);
      rankSummary = `DDS-Benchmark: Onder Par-score (${diff} pt vs Par ${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    }

    const matchpointPctEw = Math.round((100.0 - matchpointPctNs) * 10) / 10;

    const educationalHint =
      board.commentNl && board.commentNl !== 'Geen educatief commentaar beschikbaar voor dit bord.'
        ? board.commentNl
        : `DDS-Analyse: Het mathematisch optimale contract op dit spel is ${optimum.contractTekst} (${optimum.samenvatting}).`;

    return {
      scoreNs,
      scoreEw,
      matchpointPctNs,
      matchpointPctEw,
      matchedRow: null,
      rankSummary,
      educationalHint,
      isDdsFallback: true,
      ddsParScoreNs: parScoreNs,
      ddsOptimumText: optimum.contractTekst,
    };
  }

  // Sorteer frequentiestaat van hoogste score NS naar laagste score NS
  const sortedFreqs = [...freqs].sort((a, b) => b.scoreNs - a.scoreNs);

  // 1) Directe exacte match
  const exactMatch = sortedFreqs.find((r) => r.scoreNs === scoreNs);
  if (exactMatch) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: exactMatch.pctNs,
      matchpointPctEw: exactMatch.pctEw,
      matchedRow: exactMatch,
      rankSummary: `Gelijk aan ${exactMatch.freq} ${exactMatch.freq === 1 ? 'paar' : 'paren'} in de uitslag (${exactMatch.pctNs.toFixed(1).replace('.', ',')}% NS)`,
      nsDimp: exactMatch.nsDimp,
      ewDimp: exactMatch.ewDimp,
      nsPimp: exactMatch.nsPimp,
      ewPimp: exactMatch.ewPimp,
      educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
    };
  }

  // 2) Boven hoogste score in de frequentiestaat (Topscore)
  const highestRow = sortedFreqs[0];
  if (scoreNs > highestRow.scoreNs) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: 100.0,
      matchpointPctEw: 0.0,
      matchedRow: highestRow,
      rankSummary: `Topscore! Beter dan het gehele toernooiveld (100.0% NS)`,
      nsDimp: highestRow.nsDimp,
      ewDimp: highestRow.ewDimp,
      nsPimp: highestRow.nsPimp,
      ewPimp: highestRow.ewPimp,
      educationalHint: board.commentNl ?? 'Uitstekende speellijn!',
    };
  }

  // 3) Onder laagste score in de frequentiestaat (Nulscore)
  const lowestRow = sortedFreqs[sortedFreqs.length - 1];
  if (scoreNs < lowestRow.scoreNs) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: 0.0,
      matchpointPctEw: 100.0,
      matchedRow: lowestRow,
      rankSummary: `Nulscore (0.0% NS)`,
      nsDimp: lowestRow.nsDimp,
      ewDimp: lowestRow.ewDimp,
      nsPimp: lowestRow.nsPimp,
      ewPimp: lowestRow.ewPimp,
      educationalHint: board.commentNl ?? 'Onderzoek alternatieve speellijnen in de analysehub.',
    };
  }

  // 4) Tussenliggende score: Lineaire interpolatie tussen omliggende rijen
  let upperRow = sortedFreqs[0];
  let lowerRow = sortedFreqs[sortedFreqs.length - 1];

  for (let i = 0; i < sortedFreqs.length - 1; i++) {
    if (scoreNs <= sortedFreqs[i].scoreNs && scoreNs >= sortedFreqs[i + 1].scoreNs) {
      upperRow = sortedFreqs[i];
      lowerRow = sortedFreqs[i + 1];
      break;
    }
  }

  const scoreDiff = upperRow.scoreNs - lowerRow.scoreNs;
  let interpolatedPctNs = upperRow.pctNs;

  if (scoreDiff !== 0) {
    const fraction = (scoreNs - lowerRow.scoreNs) / scoreDiff;
    interpolatedPctNs = lowerRow.pctNs + fraction * (upperRow.pctNs - lowerRow.pctNs);
  }

  interpolatedPctNs = Math.max(0, Math.min(100, Math.round(interpolatedPctNs * 10) / 10));
  const interpolatedPctEw = Math.round((100 - interpolatedPctNs) * 10) / 10;

  return {
    scoreNs,
    scoreEw,
    matchpointPctNs: interpolatedPctNs,
    matchpointPctEw: interpolatedPctEw,
    matchedRow: upperRow,
    rankSummary: `Geïnterpoleerd resultaat: ${interpolatedPctNs.toFixed(1).replace('.', ',')}% NS`,
    educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
  };
}
