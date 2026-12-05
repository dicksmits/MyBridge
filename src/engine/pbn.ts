import type { PbnDeal, PbnPlayers, PbnScoreTableRow, PbnTag, SpelState } from '../types/pbn';
import { Kleur, Rang, type Deal, type Kaart } from '../types/cards';
import type {
  CompletedGame,
  CompletedTrick,
  CompletedTrickCard,
  SpelerWindrichting,
} from '../types/gameHistory';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type FinalContract as BiddingFinalContract,
  type Speler as BiddingSpeler,
} from '../types/bidding';
import { calculateScore } from './scoring';
import type { FinalContract, Speler as ScoringSpeler } from '../types/scoring';
import type { Vulnerability } from '../types/dealer';
import { getStoredPreferences } from '../utils/playerPreferences';

/**
 * Normaliseert rang-aanduidingen (zoals "10" naar "T").
 */
function normaliseerRang(rang: string): string {
  if (rang === '10') {
    return 'T';
  }
  return rang.toUpperCase();
}

/**
 * Parset een handstring naar gesplitste kleuren { s, h, d, c }.
 *
 * Ondersteunt:
 * 1. Lege handen: "-" of "" -> { s: '', h: '', d: '', c: '' }
 * 2. Gespecificeerde kaarten met kleursymbool: bijv. "SK.SQ.HA.HK.DA.CA" of "SA SK SQ ..."
 * 3. PBN standaard dot-separated 4 kleuren: bijv. "AKQJ.T98.76.543" (S.H.D.C)
 */
export function parseHand(handString: string): { s: string; h: string; d: string; c: string } {
  const trimmed = handString.trim();
  if (trimmed === '' || trimmed === '-') {
    return { s: '', h: '', d: '', c: '' };
  }

  const result = { s: '', h: '', d: '', c: '' };

  // Detecteer of het de standaard PBN notatie is: 4 delen gescheiden door punten zonder kleurletters
  const dotParts = trimmed.split('.');
  const heeftKleurLetters = /[SHDCshdc]/.test(trimmed);

  if (dotParts.length === 4 && !heeftKleurLetters) {
    result.s = dotParts[0].replace(/10/g, 'T').toUpperCase();
    result.h = dotParts[1].replace(/10/g, 'T').toUpperCase();
    result.d = dotParts[2].replace(/10/g, 'T').toUpperCase();
    result.c = dotParts[3].replace(/10/g, 'T').toUpperCase();
    return result;
  }

  // Tokens gescheiden door punten of spaties: bijv. "SK.SQ.HA" of "SA SK SQ" of "D10 D9"
  const tokens = trimmed.split(/[\s.]+/).filter((t) => t.length > 0);

  for (const token of tokens) {
    const raw = token.toUpperCase();
    const kleurLetter = raw[0];
    const rangRaw = raw.slice(1);
    const rang = normaliseerRang(rangRaw);

    if (kleurLetter === 'S') {
      result.s += rang;
    } else if (kleurLetter === 'H') {
      result.h += rang;
    } else if (kleurLetter === 'D') {
      result.d += rang;
    } else if (kleurLetter === 'C') {
      result.c += rang;
    }
  }

  return result;
}

/**
 * Extraheert metadata-tags (dealer, vulnerable, board, result) uit een PbnDeal.
 */
export function extractTags(deal: PbnDeal): {
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerable?: 'None' | 'NS' | 'EW' | 'All';
  board?: number;
  result?: string;
} {
  const extracted: {
    dealer?: 'N' | 'S' | 'E' | 'W';
    vulnerable?: 'None' | 'NS' | 'EW' | 'All';
    board?: number;
    result?: string;
  } = {};

  for (const tag of deal.tags) {
    const name = tag.name.toUpperCase();
    const val = tag.value.trim();

    if (name === 'DEALER') {
      const d = val.toUpperCase()[0];
      if (d === 'N' || d === 'S' || d === 'E' || d === 'W') {
        extracted.dealer = d;
      }
    } else if (name === 'VULNERABLE') {
      const v = val.toUpperCase();
      if (v === 'NONE' || v === 'LOVE' || v === '-') {
        extracted.vulnerable = 'None';
      } else if (v === 'NS' || v === 'N-S' || v === 'NORTH-SOUTH') {
        extracted.vulnerable = 'NS';
      } else if (v === 'EW' || v === 'E-W' || v === 'EAST-WEST') {
        extracted.vulnerable = 'EW';
      } else if (v === 'ALL' || v === 'BOTH') {
        extracted.vulnerable = 'All';
      }
    } else if (name === 'BOARD') {
      const num = parseInt(val, 10);
      if (!Number.isNaN(num)) {
        extracted.board = num;
      }
    } else if (name === 'RESULT') {
      extracted.result = val;
    }
  }

  return extracted;
}

/**
 * Valideert een PbnDeal volgens basisintegriteitsregels:
 * - Handen moeten (indien gevuld) 13 kaarten bevatten
 * - Geen dubbele kaarten binnen dezelfde deal
 * - Geldige dealer en kwetsbaarheid
 */
export function validatePbnDeal(deal: PbnDeal): string[] {
  const errors: string[] = [];

  if (deal.dealer && !['N', 'S', 'E', 'W'].includes(deal.dealer)) {
    errors.push(`Invalid dealer: ${deal.dealer}`);
  }

  if (deal.vulnerable && !['None', 'NS', 'EW', 'All'].includes(deal.vulnerable)) {
    errors.push(`Invalid vulnerable: ${deal.vulnerable}`);
  }

  const richtingen: Array<'north' | 'south' | 'east' | 'west'> = ['north', 'south', 'east', 'west'];
  const gezieneKaarten = new Set<string>();

  for (const dir of richtingen) {
    const rawHand = deal.hands[dir];
    if (!rawHand || rawHand.trim() === '' || rawHand.trim() === '-') {
      continue;
    }

    const hand = parseHand(rawHand);
    const kaartAantal = hand.s.length + hand.h.length + hand.d.length + hand.c.length;

    if (kaartAantal !== 13) {
      errors.push(`Hand ${dir} has ${kaartAantal} cards, expected 13`);
    }

    // Controleer dubbelen
    const suits = [
      { letter: 'S', ranks: hand.s },
      { letter: 'H', ranks: hand.h },
      { letter: 'D', ranks: hand.d },
      { letter: 'C', ranks: hand.c },
    ];

    for (const { letter, ranks } of suits) {
      for (const r of ranks) {
        const kaartId = `${letter}${r}`;
        if (gezieneKaarten.has(kaartId)) {
          errors.push(`Duplicate card: ${kaartId}`);
        } else {
          gezieneKaarten.add(kaartId);
        }
      }
    }
  }

  return errors;
}

/**
 * Hulpfunctie om een Deal-tagwaarde ("N:s.h.d.c ...") om te zetten naar de 4 windrichtingen.
 */
function vulHandenUitDealTag(
  dealValue: string,
  hands: { north: string; south: string; east: string; west: string }
): void {
  const colonIdx = dealValue.indexOf(':');
  if (colonIdx === -1) return;

  const firstPlayer = dealValue.slice(0, colonIdx).trim().toUpperCase();
  const rest = dealValue.slice(colonIdx + 1).trim();
  const handStrings = rest.split(/\s+/).filter(Boolean);

  const players: Array<'north' | 'east' | 'south' | 'west'> = ['north', 'east', 'south', 'west'];
  const startIdx = players.findIndex((p) => p[0].toUpperCase() === firstPlayer);
  if (startIdx === -1) return;

  for (let i = 0; i < handStrings.length && i < 4; i++) {
    const targetPlayer = players[(startIdx + i) % 4];
    hands[targetPlayer] = handStrings[i];
  }
}

const DEFAULT_SCORETABLE_COLUMNS = [
  'PairId_NS',
  'PairId_EW',
  'Contract',
  'Declarer',
  'Result',
  'Score_NS',
  'Score_EW',
  'MP_NS',
  'MP_EW',
  'Percentage_NS',
  'Percentage_EW',
];

function parseScoreTableColumns(tagValue: string): string[] {
  const trimmed = tagValue.trim();
  if (!trimmed) return [...DEFAULT_SCORETABLE_COLUMNS];

  const cols = trimmed
    .split(';')
    .map((part) => part.split('\\')[0].trim())
    .filter((name) => name.length > 0);

  return cols.length > 0 ? cols : [...DEFAULT_SCORETABLE_COLUMNS];
}

function tokenizeScoreTableLine(line: string): string[] {
  const tokens: string[] = [];
  const regex = /"([^"]*)"|([^\s;]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    tokens.push((match[1] ?? match[2] ?? '').trim());
  }
  return tokens;
}

export function berekenScoreUitContractEnSlagen(
  contractRaw?: string,
  declarerRaw?: 'N' | 'S' | 'E' | 'W',
  tricksMade?: number,
  vulnerability: 'None' | 'NS' | 'EW' | 'All' = 'None'
): number | undefined {
  if (!contractRaw) return undefined;
  const cleaned = contractRaw.trim().toUpperCase();
  if (cleaned === 'PASS' || cleaned === 'P' || cleaned === 'ALL PASS' || cleaned === 'AP') {
    return 0;
  }
  if (!declarerRaw || tricksMade === undefined || Number.isNaN(tricksMade)) {
    return undefined;
  }

  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)(XX|X|R|D)?$/i.exec(cleaned);
  if (!m) return undefined;

  const level = parseInt(m[1], 10);
  const strainRaw = m[2].toUpperCase();
  const dblRaw = (m[3] ?? '').toUpperCase();

  const suit: FinalContract['suit'] =
    strainRaw === 'NT' || strainRaw === 'SA' || strainRaw === 'N'
      ? 'notrump'
      : strainRaw === 'S' || strainRaw === '♠'
      ? 'spades'
      : strainRaw === 'H' || strainRaw === '♥'
      ? 'hearts'
      : strainRaw === 'D' || strainRaw === '♦'
      ? 'diamonds'
      : 'clubs';

  const declarerMap: Record<'N' | 'S' | 'E' | 'W', ScoringSpeler> = {
    N: 'north',
    E: 'east',
    S: 'south',
    W: 'west',
  };

  const declarer = declarerMap[declarerRaw];
  const contractObj: FinalContract = {
    bod: {
      bieder: declarer,
      niveau: level as 1 | 2 | 3 | 4 | 5 | 6 | 7,
      kleur: suit,
    },
    level,
    suit,
    declarer,
    isDouble: dblRaw === 'X' || dblRaw === 'D',
    isRedouble: dblRaw === 'XX' || dblRaw === 'R',
  };

  try {
    // Law 77 (Duplicate Bridge Scoring Table)
    const res = calculateScore(contractObj, tricksMade, vulnerability);
    return res.nsScore;
  } catch {
    return undefined;
  }
}

function parseScoreTableRow(
  line: string,
  columns: string[],
  vulnerability?: 'None' | 'NS' | 'EW' | 'All'
): PbnScoreTableRow | null {
  const tokens = tokenizeScoreTableLine(line);
  if (tokens.length === 0) return null;

  const rawColumns: Record<string, string> = {};
  const row: PbnScoreTableRow = { rawColumns };

  for (let i = 0; i < columns.length && i < tokens.length; i++) {
    const colKey = columns[i];
    const colUpper = colKey.toUpperCase();
    const val = tokens[i];
    rawColumns[colKey] = val;

    if (val === '-' || val === '') continue;

    const numVal = parseFloat(val.replace(',', '.'));

    if (colUpper === 'TABLE' || colUpper === 'TAFEL') {
      if (!Number.isNaN(numVal)) row.table = Math.round(numVal);
    } else if (colUpper === 'PAIRID_NS' || colUpper === 'PAIR_NS' || colUpper === 'NS') {
      row.pairNs = val;
    } else if (colUpper === 'PAIRID_EW' || colUpper === 'PAIR_EW' || colUpper === 'EW') {
      row.pairEw = val;
    } else if (colUpper === 'NAMES_NS' || colUpper === 'NAME_NS') {
      row.namesNs = val;
    } else if (colUpper === 'NAMES_EW' || colUpper === 'NAME_EW') {
      row.namesEw = val;
    } else if (colUpper === 'CONTRACT') {
      row.contract = val.toUpperCase().replace(/SA$/i, 'NT').replace(/^P$/i, 'Pass');
    } else if (colUpper === 'DECLARER' || colUpper === 'BY') {
      const d = val.toUpperCase()[0];
      if (d === 'N' || d === 'S' || d === 'E' || d === 'W') {
        row.declarer = d;
      }
    } else if (colUpper === 'RESULT' || colUpper === 'TRICKS') {
      if (val === '=') {
        const level = row.contract ? parseInt(row.contract[0], 10) : NaN;
        if (!Number.isNaN(level)) row.result = level + 6;
      } else if ((val.startsWith('+') || val.startsWith('-')) && row.contract) {
        const level = parseInt(row.contract[0], 10);
        const delta = parseInt(val, 10);
        if (!Number.isNaN(level) && !Number.isNaN(delta)) {
          row.result = level + 6 + delta;
        }
      } else if (!Number.isNaN(numVal)) {
        row.result = Math.round(numVal);
      }
    } else if (colUpper === 'SCORE_NS' || colUpper === 'SCORENS') {
      if (!Number.isNaN(numVal)) row.scoreNs = Math.round(numVal);
    } else if (colUpper === 'SCORE_EW' || colUpper === 'SCOREEW') {
      if (!Number.isNaN(numVal)) row.scoreEw = Math.round(numVal);
    } else if (colUpper === 'SCORE') {
      const ewMatch = /^(?:EW|OW)\s*([+-]?\d+)$/i.exec(val);
      const nsMatch = /^(?:NS|NZ)\s*([+-]?\d+)$/i.exec(val);
      if (ewMatch) {
        const ewScore = parseInt(ewMatch[1], 10);
        row.scoreEw = ewScore;
        row.scoreNs = -ewScore;
      } else if (nsMatch) {
        const nsScore = parseInt(nsMatch[1], 10);
        row.scoreNs = nsScore;
        row.scoreEw = -nsScore;
      } else if (!Number.isNaN(numVal)) {
        row.scoreNs = Math.round(numVal);
      }
    } else if (colUpper === 'MP_NS' || colUpper === 'MPNS') {
      if (!Number.isNaN(numVal)) row.mpNs = numVal;
    } else if (colUpper === 'MP_EW' || colUpper === 'MPEW') {
      if (!Number.isNaN(numVal)) row.mpEw = numVal;
    } else if (colUpper === 'IMP_NS' || colUpper === 'IMPNS') {
      if (!Number.isNaN(numVal)) row.impNs = numVal;
    } else if (colUpper === 'IMP_EW' || colUpper === 'IMPEW') {
      if (!Number.isNaN(numVal)) row.impEw = numVal;
    } else if (
      colUpper === 'PERCENTAGE_NS' ||
      colUpper === 'PCT_NS' ||
      colUpper === 'PERC_NS'
    ) {
      if (!Number.isNaN(numVal)) row.percentageNs = numVal;
    } else if (
      colUpper === 'PERCENTAGE_EW' ||
      colUpper === 'PCT_EW' ||
      colUpper === 'PERC_EW'
    ) {
      if (!Number.isNaN(numVal)) row.percentageEw = numVal;
    } else if (colUpper === 'LEAD') {
      row.lead = val;
    }
  }

  // Normaliseer ontbrekende of tweekoloms-scoreNs / scoreEw (bijv. Score_NS=0, Score_EW=50 -> scoreNs=-50, scoreEw=50)
  if (row.scoreNs === 0 && row.scoreEw !== undefined && row.scoreEw !== 0) {
    row.scoreNs = -row.scoreEw;
  } else if (row.scoreEw === 0 && row.scoreNs !== undefined && row.scoreNs !== 0) {
    row.scoreEw = -row.scoreNs;
  } else if (row.scoreNs === undefined && row.scoreEw !== undefined) {
    row.scoreNs = -row.scoreEw;
  } else if (row.scoreEw === undefined && row.scoreNs !== undefined) {
    row.scoreEw = -row.scoreNs;
  }

  if (row.scoreNs === undefined && row.contract && vulnerability !== undefined) {
    const berekend = berekenScoreUitContractEnSlagen(
      row.contract,
      row.declarer,
      row.result,
      vulnerability
    );
    if (berekend !== undefined) {
      row.scoreNs = berekend;
      row.scoreEw = -berekend;
    }
  }

  if (row.percentageNs !== undefined && row.percentageEw === undefined) {
    row.percentageEw = Math.round((100 - row.percentageNs) * 10) / 10;
  } else if (row.percentageEw !== undefined && row.percentageNs === undefined) {
    row.percentageNs = Math.round((100 - row.percentageEw) * 10) / 10;
  }

  return row;
}

/**
 * Parset PBN 2.1 tekst met één of meerdere deals.
 *
 * @param pbnText De volledige PBN invoertekst
 * @returns Array van PbnDeal objecten
 */
export function parsePBN(pbnText: string): PbnDeal[] {
  const lines = pbnText.split(/\r?\n/);
  const deals: PbnDeal[] = [];

  let currentTags: PbnTag[] = [];
  let currentHands = { north: '', south: '', east: '', west: '' };
  let currentPlayers: PbnPlayers = {};
  let currentBids: string[] = [];
  let inAuction = false;
  let currentPlayTag: string | undefined;
  let currentPlayLines: string[] = [];
  let inPlay = false;
  let inScoreTable = false;
  let inBraceComment = false;
  let currentBraceBuffer: string[] = [];
  let currentComments: string[] = [];
  let currentNotes: string[] = [];
  let currentScoreTableColumns: string[] = [];
  let currentScoreTableRows: PbnScoreTableRow[] = [];

  let inheritedMeta: Record<string, string> = {};

  function heeftDealInhoud(): boolean {
    const dealSleutelTags = new Set(['BOARD', 'DEALER', 'DEAL', 'NORTH', 'SOUTH', 'EAST', 'WEST']);
    return currentTags.some((t) => dealSleutelTags.has(t.name.toUpperCase()));
  }

  function sluitHuidigeDealAf(): void {
    if (currentTags.length === 0) {
      return;
    }

    // Pas PBN "#" overerving toe en bewaar metadata voor volgende deals
    const resolvedTags = currentTags.map((t) => {
      const upper = t.name.toUpperCase();
      if (t.value.trim().startsWith('#') && inheritedMeta[upper]) {
        return { name: upper, value: inheritedMeta[upper] };
      }
      if (t.value.trim() !== '' && !t.value.trim().startsWith('#')) {
        inheritedMeta[upper] = t.value;
      }
      return { name: upper, value: t.value };
    });

    // Voeg ontbrekende geërfde EVENT/SITE/DATE tags toe indien eerdere deal ze had
    for (const metaKey of ['EVENT', 'SITE', 'DATE']) {
      if (inheritedMeta[metaKey] && !resolvedTags.some((t) => t.name === metaKey)) {
        resolvedTags.unshift({ name: metaKey, value: inheritedMeta[metaKey] });
      }
    }

    const deal: PbnDeal = {
      tags: resolvedTags,
      hands: { ...currentHands },
    };

    if (
      currentPlayers.north ||
      currentPlayers.south ||
      currentPlayers.east ||
      currentPlayers.west
    ) {
      deal.players = { ...currentPlayers };
    }

    if (currentBids.length > 0) {
      deal.bids = [...currentBids];
    }

    if (currentPlayTag) {
      deal.playTag = currentPlayTag;
      deal.playLines = [...currentPlayLines];
    }

    // Extraheer dealer, vulnerable, board, result
    const extracted = extractTags(deal);
    if (extracted.dealer) deal.dealer = extracted.dealer;
    if (extracted.vulnerable) deal.vulnerable = extracted.vulnerable;
    if (extracted.board !== undefined) deal.board = extracted.board;
    if (extracted.result) deal.result = extracted.result;

    if (currentScoreTableRows.length > 0) {
      // Herbereken eventuele ontbrekende scoreNs nu deal.vulnerable bekend is
      const vul = deal.vulnerable ?? 'None';
      for (const r of currentScoreTableRows) {
        if (r.scoreNs === undefined && r.contract) {
          const berekend = berekenScoreUitContractEnSlagen(
            r.contract,
            r.declarer,
            r.result,
            vul
          );
          if (berekend !== undefined) {
            r.scoreNs = berekend;
            r.scoreEw = -berekend;
          }
        }
      }
      deal.scoreTableColumns = [...currentScoreTableColumns];
      deal.scoreTable = [...currentScoreTableRows];
    }

    if (currentNotes.length > 0) {
      deal.notes = [...currentNotes];
    }

    const gecombineerdCommentaar = [...currentComments, ...currentNotes]
      .map((c) => c.trim())
      .filter((c) => c.length > 0)
      .join('\n');
    if (gecombineerdCommentaar) {
      deal.comment = gecombineerdCommentaar;
    }

    deals.push(deal);

    // Reset voor volgende deal
    currentTags = [];
    currentHands = { north: '', south: '', east: '', west: '' };
    currentPlayers = {};
    currentBids = [];
    inAuction = false;
    currentPlayTag = undefined;
    currentPlayLines = [];
    inPlay = false;
    inScoreTable = false;
    inBraceComment = false;
    currentBraceBuffer = [];
    currentComments = [];
    currentNotes = [];
    currentScoreTableColumns = [];
    currentScoreTableRows = [];
  }

  // Regex voor PBN-tag: [TagName "TagValue"]
  const tagRegex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Semicolon comments en % PBN directives negeren conform PBN 2.1 specificatie
    if (trimmed.startsWith(';') || trimmed.startsWith('%')) {
      continue;
    }

    // Witregel scheidt deals af (alleen wanneer al daadwerkelijke deal-tags verzameld zijn)
    if (trimmed === '') {
      if (currentTags.length > 0 && heeftDealInhoud()) {
        sluitHuidigeDealAf();
      }
      continue;
    }

    // Zoek tags op deze regel
    let match: RegExpExecArray | null;
    let foundTagOnLine = false;

    // Reset regex lastIndex voor elke regel
    tagRegex.lastIndex = 0;

    while ((match = tagRegex.exec(trimmed)) !== null) {
      foundTagOnLine = true;
      const tagName = match[1].toUpperCase();
      const tagValue = match[2];

      // Als we een herhaalde sleuteltag tegenkomen zonder witregel (bijv. nieuw board of dealer)
      const isStartTag = tagName === 'EVENT' || tagName === 'BOARD' || tagName === 'DEALER';
      const alAanwezig = currentTags.some((t) => t.name === tagName);

      if (isStartTag && alAanwezig && heeftDealInhoud()) {
        sluitHuidigeDealAf();
      }

      currentTags.push({ name: tagName, value: tagValue });

      if (tagName === 'NORTH' || tagName === 'SOUTH' || tagName === 'EAST' || tagName === 'WEST') {
        const dir = tagName.toLowerCase() as 'north' | 'south' | 'east' | 'west';
        const trimmedVal = tagValue.trim();
        const isDotPbnHand =
          /^[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*$/i.test(trimmedVal);
        if (!currentHands[dir] && isDotPbnHand && trimmedVal.replace(/\./g, '').length === 13) {
          currentHands[dir] = trimmedVal;
        } else if (trimmedVal !== '' && trimmedVal !== '-' && !trimmedVal.startsWith('#')) {
          currentPlayers[dir] = trimmedVal;
        }
      } else if (tagName === 'DEAL') {
        vulHandenUitDealTag(tagValue, currentHands);
      } else if (tagName === 'AUCTION') {
        inAuction = true;
        inPlay = false;
        inScoreTable = false;
      } else if (tagName === 'PLAY') {
        inPlay = true;
        inAuction = false;
        inScoreTable = false;
        currentPlayTag = tagValue;
      } else if (tagName === 'SCORETABLE') {
        inScoreTable = true;
        inAuction = false;
        inPlay = false;
        currentScoreTableColumns = parseScoreTableColumns(tagValue);
      } else if (tagName === 'NOTE') {
        const cleanedNote = tagValue.replace(/^\d+:\s*/, '').trim();
        if (cleanedNote) {
          currentNotes.push(cleanedNote);
        }
        inAuction = false;
        inPlay = false;
        inScoreTable = false;
      } else if (tagName === 'COMMENT') {
        if (tagValue.trim()) {
          currentComments.push(tagValue.trim());
        }
        inAuction = false;
        inPlay = false;
        inScoreTable = false;
      } else {
        inAuction = false;
        inPlay = false;
        inScoreTable = false;
      }
    }

    // Verzamel { ... } PBN-commentaren zonder woorden per ongeluk als biedingen te parsen
    let resterendeRegel = trimmed;
    if (!foundTagOnLine) {
      let geextraheerd = '';
      let idx = 0;
      while (idx < resterendeRegel.length) {
        if (inBraceComment) {
          const sluitIdx = resterendeRegel.indexOf('}', idx);
          if (sluitIdx === -1) {
            currentBraceBuffer.push(resterendeRegel.slice(idx));
            idx = resterendeRegel.length;
          } else {
            currentBraceBuffer.push(resterendeRegel.slice(idx, sluitIdx));
            const tekst = currentBraceBuffer.join(' ').replace(/\s+/g, ' ').trim();
            if (tekst) currentComments.push(tekst);
            currentBraceBuffer = [];
            inBraceComment = false;
            idx = sluitIdx + 1;
          }
        } else {
          const openIdx = resterendeRegel.indexOf('{', idx);
          if (openIdx === -1) {
            geextraheerd += resterendeRegel.slice(idx);
            idx = resterendeRegel.length;
          } else {
            geextraheerd += resterendeRegel.slice(idx, openIdx);
            inBraceComment = true;
            currentBraceBuffer = [];
            idx = openIdx + 1;
          }
        }
      }
      resterendeRegel = geextraheerd.trim();
    }

    // Als de regel geen tags bevatte maar we zijn in auction-modus: verzamel biedingen
    if (!foundTagOnLine && inAuction && resterendeRegel.length > 0) {
      const tokens = resterendeRegel.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (token === '*') {
          inAuction = false;
        } else if (!token.startsWith(';')) {
          currentBids.push(token);
        }
      }
    }

    // Als de regel geen tags bevatte maar we zijn in play-modus: verzamel speelregels
    if (!foundTagOnLine && inPlay && resterendeRegel.length > 0) {
      currentPlayLines.push(resterendeRegel);
      if (resterendeRegel.includes('*')) {
        inPlay = false;
      }
    }

    // Als de regel geen tags bevatte maar we zijn in ScoreTable-modus: parsen als zaalresultaat
    if (!foundTagOnLine && inScoreTable && resterendeRegel.length > 0) {
      if (resterendeRegel === '*') {
        inScoreTable = false;
      } else {
        const parsedRow = parseScoreTableRow(resterendeRegel, currentScoreTableColumns);
        if (parsedRow) {
          currentScoreTableRows.push(parsedRow);
        }
      }
    }
  }

  // Sluit de laatste deal af indien aanwezig
  if (currentTags.length > 0) {
    sluitHuidigeDealAf();
  }

  return deals;
}

const RANG_VOLGORDE_MAP: Record<Rang, number> = {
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

const CHAR_NAAR_RANG: Record<string, Rang> = {
  A: Rang.Aas,
  K: Rang.Heer,
  Q: Rang.Vrouw,
  J: Rang.Boer,
  T: Rang.Tien,
  '10': Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

function rangNaarPbnChar(rang: Rang): string {
  if (rang === Rang.Tien) return 'T';
  return rang;
}

/**
 * Converteert een hand (array van kaarten) naar een canonieke PBN-deelstring.
 * Kleurvolgorde: Schoppen.Harten.Ruiten.Klaveren (S.H.D.C).
 * Binnen elke kleur gesorteerd van hoog naar laag (A..2).
 */
export function formatHandNaarPbn(hand: Kaart[]): string {
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const delen: string[] = [];

  for (const k of kleuren) {
    const kaartenInKleur = hand.filter((c) => c.kleur === k);
    kaartenInKleur.sort(
      (a, b) => (RANG_VOLGORDE_MAP[b.rang] ?? 0) - (RANG_VOLGORDE_MAP[a.rang] ?? 0)
    );
    const chars = kaartenInKleur.map((c) => rangNaarPbnChar(c.rang)).join('');
    delen.push(chars);
  }

  return delen.join('.');
}

/**
 * Converteert een PBN handstring ("AKQJ.T98.76.543") naar een getypeerde Kaart[] array.
 */
export function parseHandNaarKaarten(handString: string): Kaart[] {
  const parsed = parseHand(handString);
  const kaarten: Kaart[] = [];

  const suits: Array<{ kleur: Kleur; chars: string }> = [
    { kleur: Kleur.Schoppen, chars: parsed.s },
    { kleur: Kleur.Harten, chars: parsed.h },
    { kleur: Kleur.Ruiten, chars: parsed.d },
    { kleur: Kleur.Klaveren, chars: parsed.c },
  ];

  for (const { kleur, chars } of suits) {
    for (const ch of chars) {
      const rang = CHAR_NAAR_RANG[ch.toUpperCase()];
      if (rang) {
        kaarten.push({ kleur, rang });
      }
    }
  }

  return kaarten;
}

/**
 * Exporteert een SpelState naar een standaard PBN 2.1 string.
 * Bevat verplichte tags, de Deal tag (N:...), en optioneel bied- en speelhistorie.
 */
export function exportNaarPbn(state: SpelState): string {
  const tags: Array<{ name: string; value: string }> = [];

  tags.push({ name: 'Event', value: state.event ?? 'MyBridge Game' });
  tags.push({ name: 'Site', value: state.site ?? 'MyBridge' });
  tags.push({
    name: 'Date',
    value: state.date ?? new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
  });
  tags.push({ name: 'Board', value: String(state.board ?? 1) });
  tags.push({ name: 'West', value: state.players?.west ?? '-' });
  tags.push({ name: 'North', value: state.players?.north ?? '-' });
  tags.push({ name: 'East', value: state.players?.east ?? '-' });
  const southName =
    state.players?.south && state.players.south !== '-'
      ? state.players.south
      : (getStoredPreferences()?.playerName?.trim() || state.players?.south || '-');
  tags.push({ name: 'South', value: southName });
  tags.push({ name: 'Dealer', value: state.dealer ?? 'N' });
  tags.push({ name: 'Vulnerable', value: state.vulnerable ?? 'None' });

  // Deal tag: N:north east south west
  const nStr = formatHandNaarPbn(state.deal.north ?? []);
  const eStr = formatHandNaarPbn(state.deal.east ?? []);
  const sStr = formatHandNaarPbn(state.deal.south ?? []);
  const wStr = formatHandNaarPbn(state.deal.west ?? []);
  tags.push({ name: 'Deal', value: `N:${nStr} ${eStr} ${sStr} ${wStr}` });

  if (state.declarer) {
    tags.push({ name: 'Declarer', value: state.declarer });
  }
  if (state.contract) {
    tags.push({ name: 'Contract', value: state.contract });
  }
  if (state.result) {
    tags.push({ name: 'Result', value: state.result });
  }
  if (state.notes && state.notes.length > 0) {
    for (const note of state.notes) {
      const cleaned = note.trim();
      if (cleaned.length > 0) {
        tags.push({ name: 'Note', value: cleaned });
      }
    }
  }

  const lines: string[] = [];
  for (const t of tags) {
    lines.push(`[${t.name} "${t.value}"]`);
  }

  // Biedhistorie (Auction)
  if (state.bids && state.bids.length > 0) {
    lines.push(`[Auction "${state.dealer ?? 'N'}"]`);
    for (let i = 0; i < state.bids.length; i += 4) {
      lines.push(state.bids.slice(i, i + 4).join(' '));
    }
    lines.push('*');
  }

  // Speelhistorie (Play)
  if (state.play && state.play.lines && state.play.lines.length > 0) {
    lines.push(`[Play "${state.play.leader ?? 'W'}"]`);
    for (const pl of state.play.lines) {
      lines.push(pl);
    }
    lines.push('*');
  }

  // Spelcommentaar / toelichting
  if (state.comment && state.comment.trim().length > 0) {
    const safeComment = state.comment.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    if (safeComment) {
      lines.push(`{ ${safeComment} }`);
    }
  }

  return lines.join('\n') + '\n';
}

/**
 * Schoont een spelernotitie op zodat deze veilig binnen PBN 2.1 `{ ... }` commentaarregels past
 * zonder accolades te breken.
 */
export function saniteerPbnCommentaar(notitie: string): string {
  return notitie
    .replace(/\{/g, '(')
    .replace(/\}/g, ')')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Voegt een notitie toe als PBN 2.1 commentaarregel (`{ ... }`) aan een PBN-string.
 * Eventuele accolades binnen de notitie worden veilig omgezet naar haakjes zodat de PBN geldig blijft.
 */
export function voegNotitieToeAlsPbnCommentaar(pbn: string, notitie: string): string {
  const basis = pbn.trimEnd();
  const opgeschoond = saniteerPbnCommentaar(notitie);
  if (!opgeschoond) {
    return basis ? `${basis}\n` : '';
  }
  return basis ? `${basis}\n{ ${opgeschoond} }\n` : `{ ${opgeschoond} }\n`;
}

export function exportMeerdereNaarPbn(states: readonly SpelState[]): string {
  return (
    states
      .map((state) => exportNaarPbn(state).trimEnd())
      .filter((block) => block.length > 0)
      .join('\n\n') + '\n'
  );
}

export function converteerPbnDealNaarSpelState(pbnDeal: PbnDeal): SpelState {
  const { north: nRaw, east: eRaw, south: sRaw, west: wRaw } = pbnDeal.hands;

  if (!nRaw && !eRaw && !sRaw && !wRaw) {
    throw new Error('Geen geldige PBN: ontbreekt Deal-tag of kaarten voor de handen.');
  }

  const deal: Deal = {
    north: parseHandNaarKaarten(nRaw),
    east: parseHandNaarKaarten(eRaw),
    south: parseHandNaarKaarten(sRaw),
    west: parseHandNaarKaarten(wRaw),
  };

  const getTag = (name: string): string | undefined => {
    return pbnDeal.tags.find((t) => t.name.toUpperCase() === name.toUpperCase())?.value;
  };

  const boardTag = getTag('BOARD');
  const boardNum = boardTag ? parseInt(boardTag, 10) : pbnDeal.board;

  let play: SpelState['play'];
  if (pbnDeal.playLines && pbnDeal.playLines.length > 0) {
    const cleanedLines = pbnDeal.playLines
      .map((l) => l.replace(/\*/g, '').trim())
      .filter((l) => l.length > 0);
    const rawTag = pbnDeal.playTag ?? getTag('PLAY');
    const leader = (rawTag?.[0]?.toUpperCase() as 'N' | 'S' | 'E' | 'W') || undefined;
    play = {
      leader,
      lines: cleanedLines,
    };
  }

  return {
    event: getTag('EVENT'),
    site: getTag('SITE'),
    date: getTag('DATE'),
    board: boardNum !== undefined && !Number.isNaN(boardNum) ? boardNum : undefined,
    dealer: pbnDeal.dealer,
    vulnerable: pbnDeal.vulnerable,
    deal,
    players: pbnDeal.players,
    declarer: (getTag('DECLARER') as 'N' | 'S' | 'E' | 'W') || undefined,
    contract: getTag('CONTRACT'),
    result: getTag('RESULT') ?? pbnDeal.result,
    bids: pbnDeal.bids,
    play,
    scoreTable: pbnDeal.scoreTable,
    comment: pbnDeal.comment,
    notes: pbnDeal.notes,
  };
}

/**
 * Parset een PBN-string en converteert alle geldige deals naar een array van SpelState.
 */
export function importeerAlleVanPbn(pbnString: string): SpelState[] {
  if (!pbnString || pbnString.trim() === '') {
    throw new Error('Geen geldige PBN-invoer: tekst is leeg.');
  }

  const deals = parsePBN(pbnString);
  if (deals.length === 0) {
    throw new Error('Geen geldige PBN: geen deals gevonden in de tekst.');
  }

  const dealsMetHanden = deals.filter(
    (d) => d.hands.north || d.hands.east || d.hands.south || d.hands.west
  );
  if (dealsMetHanden.length === 0) {
    throw new Error('Geen geldige PBN: ontbreekt Deal-tag of kaarten voor de handen.');
  }

  return dealsMetHanden.map(converteerPbnDealNaarSpelState);
}

/**
 * Parset een PBN-string en converteert deze naar een gestructureerde SpelState.
 * Gooit duidelijke Error indien de tekst leeg of ongeldig is.
 */
export function importeerVanPbn(pbnString: string, boardIndex = 0): SpelState {
  const states = importeerAlleVanPbn(pbnString);
  const idx = Math.max(0, Math.min(boardIndex, states.length - 1));
  return states[idx];
}

export function spelerNaarPbnRichting(speler?: string | null): 'N' | 'E' | 'S' | 'W' {
  if (!speler) return 'N';
  const s = speler.toLowerCase();
  if (s.startsWith('n')) return 'N';
  if (s.startsWith('e') || s.startsWith('o')) return 'E';
  if (s.startsWith('s') || s.startsWith('z')) return 'S';
  if (s.startsWith('w')) return 'W';
  return 'N';
}

export function formatBodNaarPbn(bid: Bid): string {
  if (bid.type === BodType.Pas || (bid.type as string) === 'pas') return 'Pass';
  if (bid.type === BodType.Double || (bid.type as string) === 'double') return 'X';
  if (bid.type === BodType.Redouble || (bid.type as string) === 'redouble') return 'XX';

  if (bid.type === BodType.Bod || (bid.type as string) === 'bod') {
    const niveau = bid.niveau ?? 1;
    let kleur = 'NT';
    if (bid.isSansAtout || (bid.kleur as string) === 'sans_atout') {
      kleur = 'NT';
    } else if (bid.kleur === Kleur.Schoppen || (bid.kleur as string) === 'schoppen') {
      kleur = 'S';
    } else if (bid.kleur === Kleur.Harten || (bid.kleur as string) === 'harten') {
      kleur = 'H';
    } else if (bid.kleur === Kleur.Ruiten || (bid.kleur as string) === 'ruiten') {
      kleur = 'D';
    } else if (bid.kleur === Kleur.Klaveren || (bid.kleur as string) === 'klaveren') {
      kleur = 'C';
    }
    return `${niveau}${kleur}`;
  }
  return 'Pass';
}

export function formatKaartNaarPbn(kaart: Kaart): string {
  let kLetter = 'S';
  if (kaart.kleur === Kleur.Schoppen || (kaart.kleur as string) === 'schoppen') kLetter = 'S';
  else if (kaart.kleur === Kleur.Harten || (kaart.kleur as string) === 'harten') kLetter = 'H';
  else if (kaart.kleur === Kleur.Ruiten || (kaart.kleur as string) === 'ruiten') kLetter = 'D';
  else if (kaart.kleur === Kleur.Klaveren || (kaart.kleur as string) === 'klaveren') kLetter = 'C';

  const rChar = rangNaarPbnChar(kaart.rang);
  return `${kLetter}${rChar}`;
}

/**
 * Exporteert een volwaardig gespeelde game (CompletedGame) naar PBN 2.1 string.
 * Bevat verplichte metadata header tags, mens/AI-robot spelersnamen per windrichting,
 * de [Deal] verdeling, de [Auction] veiling en het [Play] speelverloop van alle slagen.
 */
export function exportCompletedGameNaarPbn(game: CompletedGame): string {
  const dealer = spelerNaarPbnRichting(game.gever);
  let vulnerable: 'None' | 'NS' | 'EW' | 'All' = 'None';
  if (game.vulnerability === 'NS') vulnerable = 'NS';
  else if (game.vulnerability === 'EW') vulnerable = 'EW';
  else if (game.vulnerability === 'All') vulnerable = 'All';

  let contractStr = '-';
  if (game.isRondgepast) {
    contractStr = 'Pass';
  } else if (game.contract) {
    const level = game.contract.level;
    let suitStr = 'NT';
    if (game.contract.suit === 'spades') suitStr = 'S';
    else if (game.contract.suit === 'hearts') suitStr = 'H';
    else if (game.contract.suit === 'diamonds') suitStr = 'D';
    else if (game.contract.suit === 'clubs') suitStr = 'C';
    else if (game.contract.suit === 'notrump') suitStr = 'NT';

    contractStr = `${level}${suitStr}`;
    if (game.contract.isRedouble) contractStr += 'XX';
    else if (game.contract.isDouble) contractStr += 'X';
  } else if (game.contractString) {
    contractStr = game.contractString
      .replace(/♠/g, 'S')
      .replace(/♥/g, 'H')
      .replace(/♦/g, 'D')
      .replace(/♣/g, 'C')
      .replace(/SA/g, 'NT')
      .trim();
  }

  const declarer = game.isRondgepast ? undefined : spelerNaarPbnRichting(game.leider);

  const dateStr = game.timestamp
    ? new Date(game.timestamp).toISOString().slice(0, 10).replace(/-/g, '.')
    : new Date().toISOString().slice(0, 10).replace(/-/g, '.');

  const mensZitplaats = game.mensPositie ?? 'Zuid';
  const robotSet = new Set(
    game.robotPosities ??
      (['Noord', 'Oost', 'Zuid', 'West'] as const).filter((pos) => pos !== mensZitplaats)
  );

  const bepaalSpelerNaam = (
    posNl: 'Noord' | 'Oost' | 'Zuid' | 'West',
    kort: 'N' | 'O' | 'Z' | 'W',
    override?: string
  ): { naam: string; isRobot: boolean } => {
    const isRobot = robotSet.has(posNl);
    if (override && override.trim().length > 0) {
      return { naam: override.trim(), isRobot };
    }
    if (!isRobot) {
      const customNaam = getStoredPreferences()?.playerName?.trim();
      if (customNaam && customNaam.length > 0) {
        return { naam: customNaam, isRobot };
      }
    }
    return {
      naam: isRobot ? `MyBridge Bot (${kort})` : `Speler (${kort})`,
      isRobot,
    };
  };

  const nInfo = bepaalSpelerNaam('Noord', 'N', game.spelers?.north);
  const eInfo = bepaalSpelerNaam('Oost', 'O', game.spelers?.east);
  const sInfo = bepaalSpelerNaam('Zuid', 'Z', game.spelers?.south);
  const wInfo = bepaalSpelerNaam('West', 'W', game.spelers?.west);

  const spelerRollenNote = [
    `Noord=${nInfo.naam} (${nInfo.isRobot ? 'AI-robot' : 'Mens'})`,
    `Oost=${eInfo.naam} (${eInfo.isRobot ? 'AI-robot' : 'Mens'})`,
    `Zuid=${sInfo.naam} (${sInfo.isRobot ? 'AI-robot' : 'Mens'})`,
    `West=${wInfo.naam} (${wInfo.isRobot ? 'AI-robot' : 'Mens'})`,
  ].join(', ');

  const spelState: SpelState = {
    event: 'MyBridge Game',
    site: 'MyBridge',
    date: dateStr,
    board: game.boardNumber ?? 1,
    dealer,
    vulnerable,
    deal: {
      north: game.deal.north ?? [],
      east: game.deal.east ?? [],
      south: game.deal.south ?? [],
      west: game.deal.west ?? [],
    },
    players: {
      north: nInfo.naam,
      east: eInfo.naam,
      south: sInfo.naam,
      west: wInfo.naam,
    },
    declarer,
    contract: contractStr,
    result: String(game.tricksMade ?? 0),
    notes: [`Spelers: ${spelerRollenNote}`],
  };

  if (game.biedverloop && game.biedverloop.length > 0) {
    spelState.bids = game.biedverloop.map(formatBodNaarPbn);
  }

  if (game.slagen && game.slagen.length > 0) {
    // Law 44A: Lead to a Trick (speler links van de leider komt uit op slag 1)
    // Law 44G: Lead to Next Trick (winnaar van de vorige slag komt uit op de volgende slag)
    const nlVolgorde = ['Noord', 'Oost', 'Zuid', 'West'] as const;
    type NlRichting = (typeof nlVolgorde)[number];

    const normaliseerNl = (speler?: string | null): NlRichting | null => {
      if (!speler) return null;
      const lower = speler.toLowerCase();
      if (lower === 'noord' || lower === 'north' || lower === 'n') return 'Noord';
      if (lower === 'oost' || lower === 'east' || lower === 'e' || lower === 'o') return 'Oost';
      if (lower === 'zuid' || lower === 'south' || lower === 's' || lower === 'z') return 'Zuid';
      if (lower === 'west' || lower === 'w') return 'West';
      return null;
    };

    const bepaalOpeningsuitkomerNl = (): NlRichting | null => {
      const leiderNl =
        normaliseerNl(game.leider) ?? normaliseerNl(game.contract?.declarer);
      if (leiderNl) {
        return nlVolgorde[(nlVolgorde.indexOf(leiderNl) + 1) % 4];
      }
      return (
        normaliseerNl(game.slagen[0]?.uitkomst) ??
        normaliseerNl(game.slagen[0]?.kaarten?.[0]?.speler)
      );
    };

    const openingsUitkomer = bepaalOpeningsuitkomerNl();
    const eersteSlag = game.slagen[0];
    const firstTrickLeader =
      normaliseerNl(eersteSlag.uitkomst) ??
      openingsUitkomer ??
      normaliseerNl(eersteSlag.kaarten[0]?.speler);
    const leaderPbn = spelerNaarPbnRichting(firstTrickLeader ?? undefined);

    const lines: string[] = [];
    for (let tIdx = 0; tIdx < game.slagen.length; tIdx++) {
      const trick = game.slagen[tIdx];
      if (!trick.kaarten || trick.kaarten.length === 0) continue;

      const vorigeSlag = tIdx > 0 ? game.slagen[tIdx - 1] : undefined;
      const trickLeader =
        normaliseerNl(trick.uitkomst) ??
        (tIdx === 0 ? openingsUitkomer : normaliseerNl(vorigeSlag?.winnaar)) ??
        normaliseerNl(trick.kaarten[0]?.speler);

      let geordendeKaarten = trick.kaarten;
      if (trickLeader) {
        const startIdx = nlVolgorde.indexOf(trickLeader);
        const verwachteVolgorde: NlRichting[] = [
          nlVolgorde[startIdx],
          nlVolgorde[(startIdx + 1) % 4],
          nlVolgorde[(startIdx + 2) % 4],
          nlVolgorde[(startIdx + 3) % 4],
        ];
        const gebruikt = new Set<number>();
        const geroteerd: typeof trick.kaarten = [];
        for (const richting of verwachteVolgorde) {
          const matchIdx = trick.kaarten.findIndex(
            (c, idx) => !gebruikt.has(idx) && normaliseerNl(c.speler) === richting
          );
          if (matchIdx >= 0) {
            gebruikt.add(matchIdx);
            geroteerd.push(trick.kaarten[matchIdx]);
          }
        }
        for (let i = 0; i < trick.kaarten.length; i++) {
          if (!gebruikt.has(i)) {
            geroteerd.push(trick.kaarten[i]);
          }
        }
        geordendeKaarten = geroteerd;
      }

      const trickCardsFormatted = geordendeKaarten
        .map((c) => formatKaartNaarPbn(c.kaart))
        .join(' ');
      lines.push(trickCardsFormatted);
    }

    spelState.play = {
      leader: leaderPbn,
      lines,
    };
  }

  return exportNaarPbn(spelState);
}

/**
 * Exporteert meerdere CompletedGames (een hele zitting) naar één PBN 2.1 string.
 */
export function exportCompletedGamesNaarPbn(
  games: readonly CompletedGame[]
): string {
  return (
    games
      .map((game) => exportCompletedGameNaarPbn(game).trimEnd())
      .filter((block) => block.length > 0)
      .join('\n\n') + '\n'
  );
}

const PBN_RICHTING_NAAR_NL: Readonly<
  Record<'N' | 'E' | 'S' | 'W', SpelerWindrichting>
> = {
  N: 'Noord',
  E: 'Oost',
  S: 'Zuid',
  W: 'West',
};

const PBN_RICHTING_NAAR_EN: Readonly<
  Record<'N' | 'E' | 'S' | 'W', BiddingSpeler>
> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

const NL_VOLGORDE_KLOK: readonly SpelerWindrichting[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
] as const;

export function parsePbnKaartToken(token: string): Kaart | null {
  const cleaned = token.trim().toUpperCase();
  if (!cleaned || cleaned === '-' || cleaned === '*' || cleaned.length < 2) {
    return null;
  }
  const kLetter = cleaned[0];
  let kleur: Kleur | null = null;
  if (kLetter === 'S' || kLetter === '♠') kleur = Kleur.Schoppen;
  else if (kLetter === 'H' || kLetter === '♥') kleur = Kleur.Harten;
  else if (kLetter === 'D' || kLetter === '♦') kleur = Kleur.Ruiten;
  else if (kLetter === 'C' || kLetter === '♣') kleur = Kleur.Klaveren;
  if (!kleur) return null;

  const rPart = cleaned.slice(1);
  const rang = CHAR_NAAR_RANG[rPart];
  if (!rang) return null;

  return { kleur, rang };
}

function parsePbnBodTokenVoorAnalyse(
  token: string,
  speler: BiddingSpeler
): Bid {
  const clean = token.trim().toUpperCase();
  if (clean === 'PASS' || clean === 'P' || clean === 'PAS' || clean === 'AP') {
    return { type: BodType.Pas, speler };
  }
  if (clean === 'X' || clean === 'DBL' || clean === 'D') {
    return { type: BodType.Double, speler };
  }
  if (clean === 'XX' || clean === 'RDBL' || clean === 'R') {
    return { type: BodType.Redouble, speler };
  }

  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)$/.exec(clean);
  if (!m) {
    return { type: BodType.Pas, speler };
  }

  const niveau = parseInt(m[1], 10);
  const kleurToken = m[2];
  let kleur = BiedKleur.SansAtout;
  let isSansAtout = false;

  if (kleurToken === 'NT' || kleurToken === 'SA' || kleurToken === 'N') {
    kleur = BiedKleur.SansAtout;
    isSansAtout = true;
  } else if (kleurToken === 'S' || kleurToken === '♠') {
    kleur = BiedKleur.Schoppen;
  } else if (kleurToken === 'H' || kleurToken === '♥') {
    kleur = BiedKleur.Harten;
  } else if (kleurToken === 'D' || kleurToken === '♦') {
    kleur = BiedKleur.Ruiten;
  } else if (kleurToken === 'C' || kleurToken === '♣') {
    kleur = BiedKleur.Klaveren;
  }

  return {
    type: BodType.Bod,
    niveau,
    kleur,
    isSansAtout,
    speler,
  };
}

function bepaalSlagWinnaarUitKaarten(
  kaarten: readonly CompletedTrickCard[],
  leadKleur: Kleur,
  troefKleur: Kleur | null
): SpelerWindrichting {
  // Law 44E (Tricks Containing Trumps) & Law 44F (Tricks Not Containing Trumps)
  let beste = kaarten[0];
  for (let i = 1; i < kaarten.length; i++) {
    const kandidaat = kaarten[i];
    const besteIsTroef = troefKleur !== null && beste.kaart.kleur === troefKleur;
    const kandidaatIsTroef =
      troefKleur !== null && kandidaat.kaart.kleur === troefKleur;

    if (kandidaatIsTroef && !besteIsTroef) {
      beste = kandidaat;
    } else if (kandidaatIsTroef && besteIsTroef) {
      if (
        (RANG_VOLGORDE_MAP[kandidaat.kaart.rang] ?? 0) >
        (RANG_VOLGORDE_MAP[beste.kaart.rang] ?? 0)
      ) {
        beste = kandidaat;
      }
    } else if (!besteIsTroef && kandidaat.kaart.kleur === leadKleur) {
      if (
        beste.kaart.kleur !== leadKleur ||
        (RANG_VOLGORDE_MAP[kandidaat.kaart.rang] ?? 0) >
          (RANG_VOLGORDE_MAP[beste.kaart.rang] ?? 0)
      ) {
        beste = kandidaat;
      }
    }
  }
  return beste.speler;
}

/**
 * Reconstrueert de gespeelde slagen (CompletedTrick[]) uit een PBN [Play]-sectie.
 * Werkt zowel voor vaste PBN 2.1 kolomvolgorde als voor chronologisch geroteerde slagregels
 * door elke gespeelde kaart op te zoeken in de 4 handen van de deal.
 */
export function reconstrueerSlagenUitPbnPlay(
  play: SpelState['play'],
  deal: Deal,
  troefKleur: Kleur | null,
  leiderNl: SpelerWindrichting | null
): CompletedTrick[] {
  if (!play || !play.lines || play.lines.length === 0) {
    return [];
  }

  // Kaart-eigenaar tabel op basis van de initiële deal
  const eigenaarPerKaart = new Map<string, SpelerWindrichting>();
  const registreerHand = (kaarten: readonly Kaart[], speler: SpelerWindrichting) => {
    for (const k of kaarten) {
      eigenaarPerKaart.set(`${k.kleur}:${k.rang}`, speler);
    }
  };
  registreerHand(deal.north ?? [], 'Noord');
  registreerHand(deal.east ?? [], 'Oost');
  registreerHand(deal.south ?? [], 'Zuid');
  registreerHand(deal.west ?? [], 'West');

  // Law 44A: speler links van de leider komt uit op slag 1
  const leiderUitkomstNl: SpelerWindrichting = leiderNl
    ? NL_VOLGORDE_KLOK[(NL_VOLGORDE_KLOK.indexOf(leiderNl) + 1) % 4]
    : play.leader
      ? PBN_RICHTING_NAAR_NL[play.leader]
      : 'West';

  const eersteKolomNl: SpelerWindrichting = play.leader
    ? PBN_RICHTING_NAAR_NL[play.leader]
    : leiderUitkomstNl;
  const kolomStartIdx = NL_VOLGORDE_KLOK.indexOf(eersteKolomNl);

  let huidigeUitkomerNl: SpelerWindrichting = play.leader
    ? PBN_RICHTING_NAAR_NL[play.leader]
    : leiderUitkomstNl;

  const slagen: CompletedTrick[] = [];

  for (const rawLine of play.lines) {
    const tokens = rawLine
      .replace(/\{[^}]*\}/g, '')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0 && t !== '*');
    if (tokens.length === 0) continue;

    const ruweKaarten: CompletedTrickCard[] = [];
    const gebruikteSpelers = new Set<SpelerWindrichting>();

    for (let colIdx = 0; colIdx < tokens.length && colIdx < 4; colIdx++) {
      const parsedKaart = parsePbnKaartToken(tokens[colIdx]);
      if (!parsedKaart) continue;

      const key = `${parsedKaart.kleur}:${parsedKaart.rang}`;
      const eigenaar = eigenaarPerKaart.get(key);
      const fallbackSpeler = NL_VOLGORDE_KLOK[(kolomStartIdx + colIdx) % 4];
      const speler =
        eigenaar && !gebruikteSpelers.has(eigenaar) ? eigenaar : fallbackSpeler;

      gebruikteSpelers.add(speler);
      ruweKaarten.push({ speler, kaart: parsedKaart });
    }

    if (ruweKaarten.length === 0) continue;

    // Roteer kaarten chronologisch vanaf huidigeUitkomerNl (Law 44B & Law 44G)
    const uitkomerIdx = NL_VOLGORDE_KLOK.indexOf(huidigeUitkomerNl);
    const verwachteVolgorde: SpelerWindrichting[] = [
      NL_VOLGORDE_KLOK[uitkomerIdx],
      NL_VOLGORDE_KLOK[(uitkomerIdx + 1) % 4],
      NL_VOLGORDE_KLOK[(uitkomerIdx + 2) % 4],
      NL_VOLGORDE_KLOK[(uitkomerIdx + 3) % 4],
    ];

    const geordend: CompletedTrickCard[] = [];
    const gebruiktIdx = new Set<number>();
    for (const verwachteSpeler of verwachteVolgorde) {
      const foundIdx = ruweKaarten.findIndex(
        (c, idx) => !gebruiktIdx.has(idx) && c.speler === verwachteSpeler
      );
      if (foundIdx >= 0) {
        gebruiktIdx.add(foundIdx);
        geordend.push(ruweKaarten[foundIdx]);
      }
    }
    for (let i = 0; i < ruweKaarten.length; i++) {
      if (!gebruiktIdx.has(i)) {
        geordend.push(ruweKaarten[i]);
      }
    }

    const leadKleur = geordend[0].kaart.kleur;
    const winnaar = bepaalSlagWinnaarUitKaarten(geordend, leadKleur, troefKleur);

    slagen.push({
      slagNummer: slagen.length + 1,
      leadKleur,
      troefKleur,
      uitkomst: huidigeUitkomerNl,
      winnaar,
      kaarten: geordend,
    });

    huidigeUitkomerNl = winnaar;
  }

  return slagen;
}

/**
 * Converteert een geparste SpelState (uit PBN) naar een volledig CompletedGame object
 * voor gebruik in de Analysetafel en gameHistoryStore.
 */
export function converteerSpelStateNaarCompletedGame(
  state: SpelState,
  index = 0
): CompletedGame {
  const boardNumber = state.board ?? index + 1;
  const dealerPbn: 'N' | 'E' | 'S' | 'W' = state.dealer ?? 'N';
  const gever: SpelerWindrichting = PBN_RICHTING_NAAR_NL[dealerPbn];
  const vulnerability: Vulnerability = state.vulnerable ?? 'None';

  const volgordeEn: readonly BiddingSpeler[] = ['north', 'east', 'south', 'west'];
  const dealerEnIdx = volgordeEn.indexOf(PBN_RICHTING_NAAR_EN[dealerPbn]);

  const biedverloop: Bid[] = (state.bids ?? []).map((token, idx) => {
    const speler = volgordeEn[(dealerEnIdx + idx) % 4];
    return parsePbnBodTokenVoorAnalyse(token, speler);
  });

  // Bepaal contract & leider uit tags of uit het biedverloop
  const rawContract = (state.contract ?? '').trim().toUpperCase();
  const isExplicietPas =
    rawContract === 'PASS' ||
    rawContract === 'P' ||
    rawContract === 'ALL PASS' ||
    rawContract === 'AP';

  let contract: BiddingFinalContract | null = null;
  let leider: SpelerWindrichting | null = state.declarer
    ? PBN_RICHTING_NAAR_NL[state.declarer]
    : null;
  let troefKleur: Kleur | null = null;
  let contractString = '';

  const contractMatch =
    /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)(XX|X|R|D)?$/i.exec(rawContract);

  if (!isExplicietPas && contractMatch) {
    const level = parseInt(contractMatch[1], 10) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    const strainToken = contractMatch[2].toUpperCase();
    const dblToken = (contractMatch[3] ?? '').toUpperCase();

    let suit: BiddingFinalContract['suit'] = 'notrump';
    let strain: NonNullable<BiddingFinalContract['strain']> = 'SA';
    let symbool = 'SA';

    if (strainToken === 'S' || strainToken === '♠') {
      suit = 'spades';
      strain = 'schoppen';
      troefKleur = Kleur.Schoppen;
      symbool = '♠';
    } else if (strainToken === 'H' || strainToken === '♥') {
      suit = 'hearts';
      strain = 'harten';
      troefKleur = Kleur.Harten;
      symbool = '♥';
    } else if (strainToken === 'D' || strainToken === '♦') {
      suit = 'diamonds';
      strain = 'ruiten';
      troefKleur = Kleur.Ruiten;
      symbool = '♦';
    } else if (strainToken === 'C' || strainToken === '♣') {
      suit = 'clubs';
      strain = 'klaveren';
      troefKleur = Kleur.Klaveren;
      symbool = '♣';
    }

    const heeftBiedingInPbn = biedverloop.some((b) => b.type === BodType.Bod);
    if (state.declarer || heeftBiedingInPbn) {
      let declarerPbn: 'N' | 'E' | 'S' | 'W' = state.declarer ?? dealerPbn;
      if (!state.declarer && heeftBiedingInPbn) {
        const laatsteBod = [...biedverloop]
          .reverse()
          .find((b) => b.type === BodType.Bod && b.speler);
        if (laatsteBod?.speler) {
          const winnendIsNz =
            laatsteBod.speler === 'north' || laatsteBod.speler === 'south';
          const eersteVanKleur = biedverloop.find((b) => {
            if (b.type !== BodType.Bod || b.kleur !== laatsteBod.kleur || !b.speler) {
              return false;
            }
            const bIsNz = b.speler === 'north' || b.speler === 'south';
            return bIsNz === winnendIsNz;
          });
          const gekozenEn = eersteVanKleur?.speler ?? laatsteBod.speler;
          declarerPbn =
            gekozenEn === 'north'
              ? 'N'
              : gekozenEn === 'east'
                ? 'E'
                : gekozenEn === 'south'
                  ? 'S'
                  : 'W';
        }
      }
      const declarerEn: BiddingSpeler = PBN_RICHTING_NAAR_EN[declarerPbn];
      leider = PBN_RICHTING_NAAR_NL[declarerPbn];

      const isDouble = dblToken === 'X' || dblToken === 'D';
      const isRedouble = dblToken === 'XX' || dblToken === 'R';
      const dblSuffix = isRedouble ? 'XX' : isDouble ? 'X' : '';

      contract = {
        bod: {
          bieder: declarerEn,
          niveau: level,
          kleur: suit,
        },
        declarer: declarerEn,
        isDouble,
        isRedouble,
        level,
        suit,
        strain,
      };

      contractString = `${level}${symbool}${dblSuffix} door ${leider}`;
    }
  } else if (!isExplicietPas && biedverloop.some((b) => b.type === BodType.Bod)) {
    // Leid contract en leider (Law 35: eerste bieder van de denominatie aan winnende zijde) af uit het biedverloop
    let laatsteBodIdx = -1;
    for (let i = biedverloop.length - 1; i >= 0; i--) {
      if (
        biedverloop[i].type === BodType.Bod &&
        biedverloop[i].niveau &&
        biedverloop[i].kleur
      ) {
        laatsteBodIdx = i;
        break;
      }
    }
    const laatsteBod = laatsteBodIdx >= 0 ? biedverloop[laatsteBodIdx] : undefined;
    if (laatsteBod && laatsteBod.niveau && laatsteBod.kleur) {
      const level = laatsteBod.niveau as 1 | 2 | 3 | 4 | 5 | 6 | 7;
      let suit: BiddingFinalContract['suit'] = 'notrump';
      let strain: NonNullable<BiddingFinalContract['strain']> = 'SA';
      let symbool = 'SA';

      if (laatsteBod.kleur === BiedKleur.Schoppen) {
        suit = 'spades';
        strain = 'schoppen';
        troefKleur = Kleur.Schoppen;
        symbool = '♠';
      } else if (laatsteBod.kleur === BiedKleur.Harten) {
        suit = 'hearts';
        strain = 'harten';
        troefKleur = Kleur.Harten;
        symbool = '♥';
      } else if (laatsteBod.kleur === BiedKleur.Ruiten) {
        suit = 'diamonds';
        strain = 'ruiten';
        troefKleur = Kleur.Ruiten;
        symbool = '♦';
      } else if (laatsteBod.kleur === BiedKleur.Klaveren) {
        suit = 'clubs';
        strain = 'klaveren';
        troefKleur = Kleur.Klaveren;
        symbool = '♣';
      }

      const winnendSpeler = laatsteBod.speler ?? 'south';
      const isWinnendNz =
        winnendSpeler === 'north' || winnendSpeler === 'south';
      const eersteVanKleurBijPartij = biedverloop.find((b) => {
        if (b.type !== BodType.Bod || b.kleur !== laatsteBod.kleur || !b.speler) {
          return false;
        }
        const bIsNz = b.speler === 'north' || b.speler === 'south';
        return bIsNz === isWinnendNz;
      });

      const declarerEn: BiddingSpeler =
        (state.declarer
          ? PBN_RICHTING_NAAR_EN[state.declarer]
          : eersteVanKleurBijPartij?.speler ?? laatsteBod.speler) ?? 'south';
      const enNaarNl: Record<BiddingSpeler, SpelerWindrichting> = {
        north: 'Noord',
        east: 'Oost',
        south: 'Zuid',
        west: 'West',
      };
      leider = enNaarNl[declarerEn];

      const naLaatsteBod = biedverloop.slice(laatsteBodIdx + 1);
      const isRedouble = naLaatsteBod.some((b) => b.type === BodType.Redouble);
      const isDouble =
        !isRedouble && naLaatsteBod.some((b) => b.type === BodType.Double);
      const dblSuffix = isRedouble ? 'XX' : isDouble ? 'X' : '';

      contract = {
        bod: {
          bieder: declarerEn,
          niveau: level,
          kleur: suit,
        },
        declarer: declarerEn,
        isDouble,
        isRedouble,
        level,
        suit,
        strain,
      };
      contractString = `${level}${symbool}${dblSuffix} door ${leider}`;
    }
  }

  // Alleen rondgepast als expliciet [Contract "Pass"] of als er een biedverloop met >= 4 passen is
  const isRondgepast =
    contract === null &&
    (isExplicietPas ||
      (biedverloop.length >= 4 &&
        biedverloop.every((b) => b.type === BodType.Pas)));

  if (isRondgepast) {
    contractString = 'Rondgepast';
  }

  const slagen = reconstrueerSlagenUitPbnPlay(
    state.play,
    state.deal,
    troefKleur,
    leider
  );

  const resRaw = (state.result ?? '').trim();
  const heeftResultaatTag = resRaw !== '' && resRaw !== '-' && resRaw !== '?';
  const heeftSlagen = slagen.length > 0;

  // Bepaal tricksMade uit [Result] tag of uit gereconstrueerde slagen (alleen als resultaat of slagen aanwezig zijn)
  let tricksMade = 0;
  if (!isRondgepast && contract && (heeftResultaatTag || heeftSlagen)) {
    const parsedNum = parseInt(resRaw, 10);
    if (resRaw === '=') {
      tricksMade = contract.level + 6;
    } else if (
      (resRaw.startsWith('+') || resRaw.startsWith('-')) &&
      !Number.isNaN(parsedNum)
    ) {
      tricksMade = Math.max(0, Math.min(13, contract.level + 6 + parsedNum));
    } else if (!Number.isNaN(parsedNum) && parsedNum >= 0 && parsedNum <= 13) {
      tricksMade = parsedNum;
    } else if (heeftSlagen) {
      const leiderIsNz = leider === 'Noord' || leider === 'Zuid';
      tricksMade = slagen.filter((s) => {
        const winIsNz = s.winnaar === 'Noord' || s.winnaar === 'Zuid';
        return winIsNz === leiderIsNz;
      }).length;
    }
  }

  let score = 0;
  if (!isRondgepast && contract && (heeftResultaatTag || heeftSlagen)) {
    const declarerPbn: 'N' | 'E' | 'S' | 'W' =
      leider === 'Noord'
        ? 'N'
        : leider === 'Oost'
          ? 'E'
          : leider === 'Zuid'
            ? 'S'
            : 'W';
    const berekend = berekenScoreUitContractEnSlagen(
      `${contract.level}${
        contract.suit === 'notrump'
          ? 'NT'
          : contract.suit === 'spades'
            ? 'S'
            : contract.suit === 'hearts'
              ? 'H'
              : contract.suit === 'diamonds'
                ? 'D'
                : 'C'
      }${contract.isRedouble ? 'XX' : contract.isDouble ? 'X' : ''}`,
      declarerPbn,
      tricksMade,
      vulnerability
    );
    if (berekend !== undefined) {
      score = berekend;
    }
  }

  return {
    id: `pbn-zitting-board-${boardNumber}-${index}`,
    timestamp: Date.now(),
    boardNumber,
    contract,
    contractString,
    leider,
    tricksMade,
    score,
    vulnerability,
    isRondgepast,
    deal: {
      north: [...(state.deal.north ?? [])],
      east: [...(state.deal.east ?? [])],
      south: [...(state.deal.south ?? [])],
      west: [...(state.deal.west ?? [])],
    },
    biedverloop,
    slagen,
    gever,
    spelers: state.players ? { ...state.players } : undefined,
    toernooiNaam: state.event,
  };
}

/**
 * Parset een PBN-bestand (enkel spel of volledige multi-board zitting) en geeft
 * een gevalideerde lijst van CompletedGame-objecten terug voor de Analysetafel.
 * Gooit een duidelijke Error wanneer het bestand leeg of ongeldig is.
 */
export function importeerPbnZittingVoorAnalyse(
  pbnString: string
): CompletedGame[] {
  const states = importeerAlleVanPbn(pbnString);

  const geldigeStates = states.filter((st) => {
    const n = st.deal.north?.length ?? 0;
    const e = st.deal.east?.length ?? 0;
    const s = st.deal.south?.length ?? 0;
    const w = st.deal.west?.length ?? 0;
    return n === 13 && e === 13 && s === 13 && w === 13;
  });

  if (geldigeStates.length === 0) {
    throw new Error(
      'Ongeldig PBN-bestand of geen geldige spellen met 4×13 kaarten gevonden.'
    );
  }

  return geldigeStates.map((st, idx) =>
    converteerSpelStateNaarCompletedGame(st, idx)
  );
}

export type HandmatigContractTroef =
  | 'klaveren'
  | 'ruiten'
  | 'harten'
  | 'schoppen'
  | 'SA';

export type HandmatigContractDoublering = '-' | 'X' | 'XX';

export interface HandmatigContractKeuze {
  niveau: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  troef: HandmatigContractTroef;
  doublering: HandmatigContractDoublering;
  leider: SpelerWindrichting;
}

/**
 * Detecteert of een geladen (PBN-)spel ontbrekende of onvolledige bied- en/of contractinformatie heeft.
 * Een expliciet rondgepast spel (isRondgepast === true) is wel compleet.
 */
export function heeftOnvolledigeBiedOfContractInfo(
  game: CompletedGame | null | undefined
): boolean {
  if (!game || game.isRondgepast) {
    return false;
  }
  const heeftContract =
    game.contract !== null &&
    Boolean(
      game.contractString &&
        game.contractString.trim() !== '' &&
        game.contractString.trim() !== '-'
    );
  const heeftLeider = Boolean(game.leider);
  const heeftBiedverloop =
    Array.isArray(game.biedverloop) && game.biedverloop.length > 0;
  return !heeftContract || !heeftLeider || !heeftBiedverloop;
}

/**
 * Past een handmatig gekozen contract (niveau, troefkleur, doublering) en leider puur toe
 * op een CompletedGame zonder het invoerobject te muteren (Grondregel B10).
 */
export function pasHandmatigContractToeOpSpel(
  game: CompletedGame,
  keuze: HandmatigContractKeuze
): CompletedGame {
  const nlNaarEn: Record<SpelerWindrichting, BiddingSpeler> = {
    Noord: 'north',
    Oost: 'east',
    Zuid: 'south',
    West: 'west',
  };
  const troefMap: Record<
    HandmatigContractTroef,
    {
      suit: BiddingFinalContract['suit'];
      troefKleur: Kleur | null;
      symbool: string;
      pbnCode: string;
    }
  > = {
    klaveren: { suit: 'clubs', troefKleur: Kleur.Klaveren, symbool: '♣', pbnCode: 'C' },
    ruiten: { suit: 'diamonds', troefKleur: Kleur.Ruiten, symbool: '♦', pbnCode: 'D' },
    harten: { suit: 'hearts', troefKleur: Kleur.Harten, symbool: '♥', pbnCode: 'H' },
    schoppen: { suit: 'spades', troefKleur: Kleur.Schoppen, symbool: '♠', pbnCode: 'S' },
    SA: { suit: 'notrump', troefKleur: null, symbool: 'SA', pbnCode: 'NT' },
  };

  const info = troefMap[keuze.troef];
  const declarerEn = nlNaarEn[keuze.leider];
  const isDouble = keuze.doublering === 'X';
  const isRedouble = keuze.doublering === 'XX';
  const dblSuffix = isRedouble ? 'XX' : isDouble ? 'X' : '';

  const nieuwContract: BiddingFinalContract = {
    bod: {
      bieder: declarerEn,
      niveau: keuze.niveau,
      kleur: info.suit,
    },
    declarer: declarerEn,
    isDouble,
    isRedouble,
    level: keuze.niveau,
    suit: info.suit,
    strain: keuze.troef,
  };

  const contractString = `${keuze.niveau}${info.symbool}${dblSuffix} door ${keuze.leider}`;

  // Controleer of bestaande slagen nog passen bij het nieuwe contract & de nieuwe uitkomer
  // (Law 41A/44A: uitkomer links van leider; Law 44E–44G: slagwinnaar onder nieuwe troefkleur).
  const volgendeSpelerKloksgewijsNl: Record<SpelerWindrichting, SpelerWindrichting> = {
    Noord: 'Oost',
    Oost: 'Zuid',
    Zuid: 'West',
    West: 'Noord',
  };
  const oudeTroefKleur: Kleur | null | undefined = game.contract
    ? game.contract.suit === 'clubs'
      ? Kleur.Klaveren
      : game.contract.suit === 'diamonds'
        ? Kleur.Ruiten
        : game.contract.suit === 'hearts'
          ? Kleur.Harten
          : game.contract.suit === 'spades'
            ? Kleur.Schoppen
            : null
    : undefined;

  const isTroefOfLeiderGewijzigdTovBestaandContract =
    game.contract !== null &&
    (oudeTroefKleur !== info.troefKleur ||
      (game.leider !== null && game.leider !== keuze.leider));

  let slagenCompatibel = !isTroefOfLeiderGewijzigdTovBestaandContract;
  let verwachteUitkomer: SpelerWindrichting = volgendeSpelerKloksgewijsNl[keuze.leider];
  const herrekendeSlagen: CompletedTrick[] = [];

  if (slagenCompatibel) {
    for (const slag of game.slagen) {
      const kaarten = slag.kaarten.map((c) => ({ ...c, kaart: { ...c.kaart } }));
      if (kaarten.length > 0 && kaarten[0].speler !== verwachteUitkomer) {
        slagenCompatibel = false;
        break;
      }
      let verwachteSpeler = verwachteUitkomer;
      for (const c of kaarten) {
        if (c.speler !== verwachteSpeler) {
          slagenCompatibel = false;
          break;
        }
        verwachteSpeler = volgendeSpelerKloksgewijsNl[verwachteSpeler];
      }
      if (!slagenCompatibel) break;

      const leadKleur = kaarten[0]?.kaart.kleur ?? slag.leadKleur;
      const winnaar =
        kaarten.length > 0
          ? bepaalSlagWinnaarUitKaarten(kaarten, leadKleur, info.troefKleur)
          : slag.winnaar;
      herrekendeSlagen.push({
        ...slag,
        uitkomst: kaarten[0]?.speler ?? slag.uitkomst,
        leadKleur,
        troefKleur: info.troefKleur,
        winnaar,
        kaarten,
      });
      verwachteUitkomer = winnaar;
    }
  }

  const bijgewerkteSlagen: CompletedTrick[] = slagenCompatibel ? herrekendeSlagen : [];

  let tricksMade = 0;
  let score = 0;
  if (bijgewerkteSlagen.length > 0) {
    const leiderIsNz = keuze.leider === 'Noord' || keuze.leider === 'Zuid';
    tricksMade = bijgewerkteSlagen.filter((s) => {
      const winIsNz = s.winnaar === 'Noord' || s.winnaar === 'Zuid';
      return winIsNz === leiderIsNz;
    }).length;
    const declarerPbn: 'N' | 'E' | 'S' | 'W' =
      keuze.leider === 'Noord'
        ? 'N'
        : keuze.leider === 'Oost'
          ? 'E'
          : keuze.leider === 'Zuid'
            ? 'S'
            : 'W';
    const berekend = berekenScoreUitContractEnSlagen(
      `${keuze.niveau}${info.pbnCode}${dblSuffix}`,
      declarerPbn,
      tricksMade,
      game.vulnerability
    );
    if (berekend !== undefined) {
      score = berekend;
    }
  }

  return {
    ...game,
    contract: nieuwContract,
    contractString,
    leider: keuze.leider,
    isRondgepast: false,
    slagen: bijgewerkteSlagen,
    cardPlayTraces: slagenCompatibel ? game.cardPlayTraces : [],
    tricksMade,
    score,
  };
}




