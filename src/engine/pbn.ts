import type { PbnDeal, PbnTag } from '../types/pbn';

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
  let currentBids: string[] = [];
  let inAuction = false;
  let currentPlayTag: string | undefined;
  let currentPlayLines: string[] = [];
  let inPlay = false;

  function sluitHuidigeDealAf(): void {
    if (currentTags.length === 0) {
      return;
    }

    const deal: PbnDeal = {
      tags: [...currentTags],
      hands: { ...currentHands },
    };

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

    deals.push(deal);

    // Reset voor volgende deal
    currentTags = [];
    currentHands = { north: '', south: '', east: '', west: '' };
    currentBids = [];
    inAuction = false;
    currentPlayTag = undefined;
    currentPlayLines = [];
    inPlay = false;
  }

  // Regex voor PBN-tag: [TagName "TagValue"]
  const tagRegex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Semicolon comments negeren conform PBN specificatie
    if (trimmed.startsWith(';')) {
      continue;
    }

    // Witregel scheidt deals af
    if (trimmed === '') {
      if (currentTags.length > 0) {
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

      if (isStartTag && alAanwezig) {
        sluitHuidigeDealAf();
      }

      currentTags.push({ name: tagName, value: tagValue });

      if (tagName === 'NORTH') currentHands.north = tagValue;
      else if (tagName === 'SOUTH') currentHands.south = tagValue;
      else if (tagName === 'EAST') currentHands.east = tagValue;
      else if (tagName === 'WEST') currentHands.west = tagValue;
      else if (tagName === 'DEAL') {
        vulHandenUitDealTag(tagValue, currentHands);
      } else if (tagName === 'AUCTION') {
        inAuction = true;
        inPlay = false;
      } else if (tagName === 'PLAY') {
        inPlay = true;
        inAuction = false;
        currentPlayTag = tagValue;
      } else {
        inAuction = false;
        inPlay = false;
      }
    }

    // Als de regel geen tags bevatte maar we zijn in auction-modus: verzamel biedingen
    if (!foundTagOnLine && inAuction) {
      const tokens = trimmed.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (token === '*') {
          inAuction = false;
        } else if (!token.startsWith('{') && !token.startsWith(';')) {
          currentBids.push(token);
        }
      }
    }

    // Als de regel geen tags bevatte maar we zijn in play-modus: verzamel speelregels
    if (!foundTagOnLine && inPlay) {
      currentPlayLines.push(trimmed);
      if (trimmed.includes('*')) {
        inPlay = false;
      }
    }
  }

  // Sluit de laatste deal af indien aanwezig
  if (currentTags.length > 0) {
    sluitHuidigeDealAf();
  }

  return deals;
}
