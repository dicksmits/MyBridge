/**
 * Canonieke DdsPosition-adapter (Single Point of Translation) voor alle DDS-aanroepers:
 * Analysetafel, PIMC / Monte Carlo, Claim Engine en PBN-replay.
 *
 * Garandeert:
 * 1. Canonieke stoelen ('N' | 'E' | 'S' | 'W') en Speler ('north' | 'east' | 'south' | 'west')
 *    via één centrale normalizer (ondersteunt NL N/O/Z/W én EN N/E/S/W).
 * 2. Canonieke rangen ('2'..'9', '10', 'J', 'Q', 'K', 'A' — 'T' altijd genormaliseerd naar '10')
 *    en kleuren ('S' | 'H' | 'D' | 'C').
 * 3. Runtime-invarianten op elke aanroep:
 *    - Geen dubbele kaarten over de 4 handen + huidigeSlag + gespeeldeSlagen
 *    - Kaarten uit huidigeSlag zijn verwijderd uit resterendeHanden
 *    - Handgroottes kloppen exact met huidigeSlag en gespeelde slagen (totaal = 52 indien gegeven)
 *    - slagUitkomer en aanZet zijn eenduidig afgeleid en gecontroleerd
 *    - Eén centrale optel-helper: berekenTotaalSlagenVoorLeider
 *
 * // WBF Laws of Duplicate Bridge 2017:
 * // Law 44C (Lead to a Trick), Law 44D (Subsequent Play to a Trick), Law 44E/F (Trick Winner)
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';

export type CanonicalSeat = 'N' | 'E' | 'S' | 'W';
export type CanonicalSuit = 'S' | 'H' | 'D' | 'C';
export type CanonicalDenomination = CanonicalSuit | 'NT';
export type CanonicalRank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export interface CanonicalCard {
  readonly suit: CanonicalSuit;
  readonly rank: CanonicalRank;
  readonly suitIndex: 0 | 1 | 2 | 3; // Bo Haglund: 0=S, 1=H, 2=D, 3=C
  readonly rankValue: number; // 2..14
  readonly kleur: Kleur;
  readonly rang: Rang;
  readonly id: string;
}

export interface CanonicalTrickCard {
  readonly seat: CanonicalSeat;
  readonly seatIndex: 0 | 1 | 2 | 3; // 0=N, 1=E, 2=S, 3=W
  readonly speler: Speler;
  readonly card: CanonicalCard;
}

export interface DdsInputTrickCard {
  speler: Speler | CanonicalSeat | string;
  kaart: Kaart;
}

export interface DdsInputPlayedTrick {
  winnaar?: Speler | CanonicalSeat | string;
  winnendeKaart?: Kaart;
  voorgespeeldeKleur?: Kleur;
  troef?: Denominatie | Kleur;
  kaarten?: ReadonlyArray<{ speler: Speler | CanonicalSeat | string; kaart: Kaart }>;
}

export interface BuildCanonicalDdsPositionInput {
  deal: Deal;
  troef: Denominatie;
  declarer?: Speler | CanonicalSeat | string;
  aanZet?: Speler | CanonicalSeat | string;
  huidigeSlag?: ReadonlyArray<DdsInputTrickCard>;
  gespeeldeSlagen?: ReadonlyArray<DdsInputPlayedTrick>;
  reedsBehaaldLeider?: number;
  reedsBehaaldVerdediging?: number;
}

export interface DdsPosition {
  readonly hands: Readonly<Record<Speler, readonly CanonicalCard[]>>;
  readonly deal: Deal;
  readonly pbn: string;
  readonly trump: Denominatie;
  readonly trumpDenomination: CanonicalDenomination;
  readonly trumpIndex: 0 | 1 | 2 | 3 | 4;
  readonly declarer: Speler;
  readonly declarerSeat: CanonicalSeat;
  readonly aanZet: Speler;
  readonly aanZetSeat: CanonicalSeat;
  readonly aanZetIndex: 0 | 1 | 2 | 3;
  readonly slagUitkomer: Speler;
  readonly slagUitkomerSeat: CanonicalSeat;
  readonly slagUitkomerIndex: 0 | 1 | 2 | 3;
  readonly huidigeSlag: readonly CanonicalTrickCard[];
  readonly resterendeSlagen: number;
  readonly reedsBehaaldLeider: number;
  readonly reedsBehaaldVerdediging: number;
  readonly reedsBehaaldNs: number;
  readonly reedsBehaaldEw: number;
  readonly totaalGespeeldeKaarten: number;
}

export const CANONICAL_SEATS: readonly CanonicalSeat[] = ['N', 'E', 'S', 'W'];
export const CANONICAL_PLAYERS: readonly Speler[] = ['north', 'east', 'south', 'west'];
const CANONICAL_SUITS_ORDERED: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const SEAT_TO_SPELER: Readonly<Record<CanonicalSeat, Speler>> = {
  N: 'north',
  E: 'east',
  S: 'south',
  W: 'west',
};

const SPELER_TO_SEAT: Readonly<Record<Speler, CanonicalSeat>> = {
  north: 'N',
  east: 'E',
  south: 'S',
  west: 'W',
};

const SPELER_TO_INDEX: Readonly<Record<Speler, 0 | 1 | 2 | 3>> = {
  north: 0,
  east: 1,
  south: 2,
  west: 3,
};

const KLEUR_TO_SUIT: Readonly<Record<Kleur, CanonicalSuit>> = {
  [Kleur.Schoppen]: 'S',
  [Kleur.Harten]: 'H',
  [Kleur.Ruiten]: 'D',
  [Kleur.Klaveren]: 'C',
};

const KLEUR_TO_SUIT_INDEX: Readonly<Record<Kleur, 0 | 1 | 2 | 3>> = {
  [Kleur.Schoppen]: 0,
  [Kleur.Harten]: 1,
  [Kleur.Ruiten]: 2,
  [Kleur.Klaveren]: 3,
};

const RANK_TO_VALUE: Readonly<Record<CanonicalRank, number>> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const RANK_TO_PBN_CHAR: Readonly<Record<CanonicalRank, string>> = {
  A: 'A',
  K: 'K',
  Q: 'Q',
  J: 'J',
  '10': 'T',
  '9': '9',
  '8': '8',
  '7': '7',
  '6': '6',
  '5': '5',
  '4': '4',
  '3': '3',
  '2': '2',
};

/**
 * Normaliseert iedere ondersteunde stoelaanduiding (NL: N/O/Z/W/Noord/Oost/Zuid/West,
 * EN: N/E/S/W/north/east/south/west) naar een canonieke stoel ('N' | 'E' | 'S' | 'W').
 */
export function normalizeCanonicalSeat(input: unknown): CanonicalSeat {
  if (typeof input !== 'string') {
    throw new Error(`Ongeldige stoel voor DDS-positie: ${String(input)}`);
  }
  const v = input.trim().toLowerCase();
  if (v === 'n' || v === 'north' || v === 'noord' || v === 'nord') return 'N';
  if (v === 'e' || v === 'o' || v === 'east' || v === 'oost' || v === 'est') return 'E';
  if (v === 's' || v === 'z' || v === 'south' || v === 'zuid' || v === 'sud') return 'S';
  if (v === 'w' || v === 'west' || v === 'ouest') return 'W';
  throw new Error(`Onbekende stoel voor DDS-positie: "${input}"`);
}

export function normalizeCanonicalPlayer(input: unknown): Speler {
  return SEAT_TO_SPELER[normalizeCanonicalSeat(input)];
}

export function canonicalSeatToPlayer(seat: CanonicalSeat): Speler {
  return SEAT_TO_SPELER[seat];
}

export function playerToCanonicalSeat(speler: Speler): CanonicalSeat {
  return SPELER_TO_SEAT[speler];
}

export function playerToSeatIndex(speler: Speler): 0 | 1 | 2 | 3 {
  return SPELER_TO_INDEX[speler];
}

export function isNsPlayer(speler: Speler): boolean {
  return speler === 'north' || speler === 'south';
}

export function getPartnerPlayer(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

export function normalizeCanonicalRank(input: unknown): CanonicalRank {
  if (typeof input !== 'string') {
    throw new Error(`Ongeldige kaartrang voor DDS-positie: ${String(input)}`);
  }
  const v = input.trim().toUpperCase();
  switch (v) {
    case 'A':
    case 'AAS':
      return 'A';
    case 'K':
    case 'HEER':
    case 'R':
      return 'K';
    case 'Q':
    case 'VROUW':
    case 'V':
    case 'D':
      return 'Q';
    case 'J':
    case 'BOER':
    case 'B':
      return 'J';
    case 'T':
    case '10':
    case 'TIEN':
      return '10';
    case '9':
    case 'NEGEN':
      return '9';
    case '8':
    case 'ACHT':
      return '8';
    case '7':
    case 'ZEVEN':
      return '7';
    case '6':
    case 'ZES':
      return '6';
    case '5':
    case 'VIJF':
      return '5';
    case '4':
    case 'VIER':
      return '4';
    case '3':
    case 'DRIE':
      return '3';
    case '2':
    case 'TWEE':
      return '2';
    default:
      throw new Error(`Onbekende kaartrang voor DDS-positie: "${input}"`);
  }
}

export function rankToRangEnum(rank: CanonicalRank): Rang {
  return rank as Rang;
}

export function getCanonicalRankValue(rank: Rang | string): number {
  return RANK_TO_VALUE[normalizeCanonicalRank(rank)];
}

export function normalizeCanonicalSuit(input: unknown): Kleur {
  if (typeof input !== 'string') {
    throw new Error(`Ongeldige kaartkleur voor DDS-positie: ${String(input)}`);
  }
  const v = input.trim().toLowerCase();
  if (v === Kleur.Schoppen || v === 's' || v === 'spades' || v === '♠') {
    return Kleur.Schoppen;
  }
  if (v === Kleur.Harten || v === 'h' || v === 'hearts' || v === '♥') {
    return Kleur.Harten;
  }
  if (v === Kleur.Ruiten || v === 'd' || v === 'diamonds' || v === '♦') {
    return Kleur.Ruiten;
  }
  if (v === Kleur.Klaveren || v === 'c' || v === 'clubs' || v === '♣') {
    return Kleur.Klaveren;
  }
  throw new Error(`Onbekende kaartkleur voor DDS-positie: "${input}"`);
}

export function normalizeCanonicalCard(kaart: Kaart): CanonicalCard {
  const kleur = normalizeCanonicalSuit(kaart.kleur);
  const rank = normalizeCanonicalRank(kaart.rang);
  const suit = KLEUR_TO_SUIT[kleur];
  const suitIndex = KLEUR_TO_SUIT_INDEX[kleur];
  const rankValue = RANK_TO_VALUE[rank];
  const rang = rankToRangEnum(rank);
  return Object.freeze({
    suit,
    rank,
    suitIndex,
    rankValue,
    kleur,
    rang,
    id: `${kleur}-${rank}`,
  });
}

export function canonicalCardKey(card: Pick<CanonicalCard, 'suit' | 'rank'>): string {
  return `${card.suit}:${card.rank}`;
}

export function areCardsCanonicallyEqual(a: Kaart, b: Kaart): boolean {
  return (
    normalizeCanonicalSuit(a.kleur) === normalizeCanonicalSuit(b.kleur) &&
    normalizeCanonicalRank(a.rang) === normalizeCanonicalRank(b.rang)
  );
}

function getTrumpMetadata(troef: Denominatie): {
  trumpDenomination: CanonicalDenomination;
  trumpIndex: 0 | 1 | 2 | 3 | 4;
} {
  switch (troef) {
    case Kleur.Schoppen:
      return { trumpDenomination: 'S', trumpIndex: 0 };
    case Kleur.Harten:
      return { trumpDenomination: 'H', trumpIndex: 1 };
    case Kleur.Ruiten:
      return { trumpDenomination: 'D', trumpIndex: 2 };
    case Kleur.Klaveren:
      return { trumpDenomination: 'C', trumpIndex: 3 };
    case 'sans_atout':
      return { trumpDenomination: 'NT', trumpIndex: 4 };
    default:
      throw new Error(`Ongeldige troefdenominatie voor DDS-positie: "${String(troef)}"`);
  }
}

function isCanonicalCardHigher(
  k1: CanonicalCard,
  k2: CanonicalCard,
  leadKleur: Kleur,
  troef: Denominatie
): boolean {
  const isK1Troef = troef !== 'sans_atout' && k1.kleur === troef;
  const isK2Troef = troef !== 'sans_atout' && k2.kleur === troef;
  if (isK1Troef && !isK2Troef) return true;
  if (!isK1Troef && isK2Troef) return false;
  if (isK1Troef && isK2Troef) return k1.rankValue > k2.rankValue;

  const isK1Lead = k1.kleur === leadKleur;
  const isK2Lead = k2.kleur === leadKleur;
  if (isK1Lead && !isK2Lead) return true;
  if (!isK1Lead && isK2Lead) return false;
  if (isK1Lead && isK2Lead) return k1.rankValue > k2.rankValue;
  return false;
}

/**
 * Bepaalt eenduidig de winnaar van een slag (met ondersteuning voor NL/EN-stoelen
 * en ontbrekende expliciete `winnaar` velden via `slag.kaarten`).
 */
export function resolveCanonicalTrickWinner(
  cards: ReadonlyArray<DdsInputTrickCard>,
  troef: Denominatie
): Speler | undefined {
  if (cards.length === 0) return undefined;
  const normalized = cards.map((item) => ({
    speler: normalizeCanonicalPlayer(item.speler),
    card: normalizeCanonicalCard(item.kaart),
  }));
  const leadKleur = normalized[0].card.kleur;
  let winner = normalized[0].speler;
  let winningCard = normalized[0].card;
  for (let i = 1; i < normalized.length; i++) {
    if (isCanonicalCardHigher(normalized[i].card, winningCard, leadKleur, troef)) {
      winningCard = normalized[i].card;
      winner = normalized[i].speler;
    }
  }
  return winner;
}

/**
 * Bepaalt reeds behaalde slagen voor leider en verdediging uit de slaghistorie.
 */
export function extractReedsBehaaldeSlagenUitSlagHistorie(
  gespeeldeSlagen: ReadonlyArray<DdsInputPlayedTrick> | undefined,
  declarer: Speler,
  troef: Denominatie
): { leider: number; verdediging: number; ns: number; ew: number } {
  const declIsNs = isNsPlayer(declarer);
  let ns = 0;
  let ew = 0;

  for (const slag of gespeeldeSlagen ?? []) {
    let winnaar: Speler | undefined;
    if (slag.winnaar !== undefined) {
      winnaar = normalizeCanonicalPlayer(slag.winnaar);
    } else if (slag.kaarten && slag.kaarten.length > 0) {
      const slagTroef: Denominatie = slag.troef ?? troef;
      winnaar = resolveCanonicalTrickWinner(slag.kaarten, slagTroef);
    }
    if (!winnaar) continue;
    if (isNsPlayer(winnaar)) ns += 1;
    else ew += 1;
  }

  return {
    leider: declIsNs ? ns : ew,
    verdediging: declIsNs ? ew : ns,
    ns,
    ew,
  };
}

function buildCanonicalPbn(hands: Readonly<Record<Speler, readonly CanonicalCard[]>>): string {
  const handStrings = CANONICAL_PLAYERS.map((speler) => {
    const cards = hands[speler];
    const suitParts = CANONICAL_SUITS_ORDERED.map((kleur) =>
      cards
        .filter((c) => c.kleur === kleur)
        .sort((a, b) => b.rankValue - a.rankValue)
        .map((c) => RANK_TO_PBN_CHAR[c.rank])
        .join('')
    );
    return suitParts.join('.');
  });
  return `N:${handStrings.join(' ')}`;
}

/**
 * Enige canonieke optel-helper voor het totaal verwachte aantal slagen van de leider.
 * Invariant: reedsBehaaldLeider + resterendeDdsSlagenLeider (geclamped binnen [reedsBehaaldLeider, 13]).
 */
export function berekenTotaalSlagenVoorLeider(
  position: Pick<DdsPosition, 'reedsBehaaldLeider' | 'resterendeSlagen'>,
  resterendeDdsSlagenLeider: number
): number {
  const clampedRest = Math.max(
    0,
    Math.min(position.resterendeSlagen, Math.round(resterendeDdsSlagenLeider))
  );
  return Math.max(
    position.reedsBehaaldLeider,
    Math.min(13, position.reedsBehaaldLeider + clampedRest)
  );
}

/**
 * Bouwt en valideert een onveranderlijke canonieke `DdsPosition`.
 * Voert alle invariant-controles uit (stoelen, `'T'` -> `'10'`, geen duplicaten,
 * `huidigeSlag`-verwijdering, exacte handgroottes en eenduidige `slagUitkomer` / `aanZet`).
 */
export function buildCanonicalDdsPosition(
  input: BuildCanonicalDdsPositionInput
): DdsPosition {
  if (!input.deal || typeof input.deal !== 'object') {
    throw new Error('Ongeldige DdsPosition-invoer: deal ontbreekt');
  }

  const rawSlag = input.huidigeSlag ?? [];
  if (rawSlag.length >= 4) {
    throw new Error(
      `Ongeldige DdsPosition-invoer: huidigeSlag mag maximaal 3 kaarten bevatten (gevonden: ${rawSlag.length})`
    );
  }

  // 1. Normaliseer huidigeSlag en orden strikt met de klok mee vanaf slagUitkomer (Law 44C/D)
  const normalizedRawSlag: CanonicalTrickCard[] = rawSlag.map((item) => {
    const speler = normalizeCanonicalPlayer(item.speler);
    const card = normalizeCanonicalCard(item.kaart);
    return Object.freeze({
      seat: playerToCanonicalSeat(speler),
      seatIndex: playerToSeatIndex(speler),
      speler,
      card,
    });
  });

  let geordendeSlag: CanonicalTrickCard[] = [];
  if (normalizedRawSlag.length > 0) {
    const firstIdx = normalizedRawSlag[0].seatIndex;
    const bySeat = new Map<number, CanonicalTrickCard>();
    for (const item of normalizedRawSlag) {
      if (bySeat.has(item.seatIndex)) {
        throw new Error(
          `DDS-invariant geschonden: speler ${item.seat} komt meermaals voor in huidigeSlag`
        );
      }
      bySeat.set(item.seatIndex, item);
    }

    geordendeSlag = Array.from({ length: normalizedRawSlag.length }, (_, i) => {
      const expectedSeatIdx = (firstIdx + i) % 4;
      const entry = bySeat.get(expectedSeatIdx);
      if (!entry) {
        const expectedSeat = CANONICAL_SEATS[expectedSeatIdx];
        throw new Error(
          `DDS-invariant geschonden: huidigeSlag mist speler ${expectedSeat} in klokvolgorde vanaf ${normalizedRawSlag[0].seat}`
        );
      }
      return entry;
    });
  }

  const gespeeldInSlagKeys = new Set(
    geordendeSlag.map((item) => canonicalCardKey(item.card))
  );
  const gespeeldInSlagSpelers = new Set(geordendeSlag.map((item) => item.speler));

  // 2. Normaliseer 4 handen, verwijder kaarten in huidigeSlag en controleer op duplicaten
  const seenKeys = new Set<string>();
  for (const item of geordendeSlag) {
    const key = canonicalCardKey(item.card);
    if (seenKeys.has(key)) {
      throw new Error(`DDS-invariant geschonden: dubbele kaart in huidigeSlag (${key})`);
    }
    seenKeys.add(key);
  }

  // Controleer eventuele eerdere gespeeldeSlagen op duplicaten t.o.v. huidigeSlag en resterende handen
  const historischeKaartKeys = new Set<string>();
  for (const slag of input.gespeeldeSlagen ?? []) {
    for (const item of slag.kaarten ?? []) {
      const card = normalizeCanonicalCard(item.kaart);
      const key = canonicalCardKey(card);
      if (historischeKaartKeys.has(key)) {
        throw new Error(
          `DDS-invariant geschonden: dubbele kaart in gespeeldeSlagen (${key})`
        );
      }
      if (gespeeldInSlagKeys.has(key)) {
        throw new Error(
          `DDS-invariant geschonden: kaart ${key} staat zowel in gespeeldeSlagen als huidigeSlag`
        );
      }
      historischeKaartKeys.add(key);
    }
  }

  const handsMutable: Record<Speler, CanonicalCard[]> = {
    north: [],
    east: [],
    south: [],
    west: [],
  };

  for (const speler of CANONICAL_PLAYERS) {
    const rawHand = input.deal[speler] ?? [];
    for (const rawCard of rawHand) {
      const card = normalizeCanonicalCard(rawCard);
      const key = canonicalCardKey(card);
      if (gespeeldInSlagKeys.has(key)) {
        // Garandeer dat kaarten die al in huidigeSlag op tafel liggen nooit in resterendeHanden blijven zitten
        continue;
      }
      if (historischeKaartKeys.has(key)) {
        throw new Error(
          `DDS-invariant geschonden: kaart ${key} bij ${playerToCanonicalSeat(speler)} was reeds eerder uitgespeeld`
        );
      }
      if (seenKeys.has(key)) {
        throw new Error(
          `DDS-invariant geschonden: dubbele kaart ${key} in de resterende handen`
        );
      }
      seenKeys.add(key);
      handsMutable[speler].push(card);
    }
  }

  // 3. Bepaal en controleer declarer, slagUitkomer en aanZet
  const declarer: Speler =
    input.declarer !== undefined
      ? normalizeCanonicalPlayer(input.declarer)
      : input.aanZet !== undefined
        ? normalizeCanonicalPlayer(input.aanZet)
        : 'north';

  let slagUitkomer: Speler;
  let aanZet: Speler;

  if (geordendeSlag.length > 0) {
    slagUitkomer = geordendeSlag[0].speler;
    const derivedNextIdx = (playerToSeatIndex(slagUitkomer) + geordendeSlag.length) % 4;
    const derivedAanZet = CANONICAL_PLAYERS[derivedNextIdx];
    if (input.aanZet !== undefined) {
      const explicitAanZet = normalizeCanonicalPlayer(input.aanZet);
      if (explicitAanZet !== derivedAanZet) {
        throw new Error(
          `DDS-invariant geschonden: aanZet (${playerToCanonicalSeat(explicitAanZet)}) wijkt af van klokvolgorde na huidigeSlag (${playerToCanonicalSeat(derivedAanZet)})`
        );
      }
    }
    aanZet = derivedAanZet;
  } else if (input.aanZet !== undefined) {
    aanZet = normalizeCanonicalPlayer(input.aanZet);
    slagUitkomer = aanZet;
  } else {
    // Law 44A: zonder expliciete aanZet op openingsslag begint LHO van declarer
    const lhoIdx = (playerToSeatIndex(declarer) + 1) % 4;
    aanZet = CANONICAL_PLAYERS[lhoIdx];
    slagUitkomer = aanZet;
  }

  if (gespeeldInSlagSpelers.has(aanZet)) {
    throw new Error(
      `DDS-invariant geschonden: aanZet ${playerToCanonicalSeat(aanZet)} heeft al bijgespeeld in huidigeSlag`
    );
  }

  // 4. Controleer exacte handgroottes t.o.v. huidigeSlag en totaal 52 kaarten (indien slagenhistorie meegegeven)
  const R = handsMutable[aanZet].length;
  for (const speler of CANONICAL_PLAYERS) {
    const expectedLen = gespeeldInSlagSpelers.has(speler) ? R - 1 : R;
    const actualLen = handsMutable[speler].length;
    if (actualLen !== expectedLen) {
      throw new Error(
        `DDS-invariant geschonden: ongeldige handgrootte voor ${playerToCanonicalSeat(speler)} (verwacht ${expectedLen}, gevonden ${actualLen}, R=${R}, slag=${geordendeSlag.length})`
      );
    }
  }

  const totalRemainingIncludingCurrentTrick =
    handsMutable.north.length +
    handsMutable.east.length +
    handsMutable.south.length +
    handsMutable.west.length +
    geordendeSlag.length;

  if (totalRemainingIncludingCurrentTrick !== 4 * R) {
    throw new Error(
      `DDS-invariant geschonden: totaal resterende kaarten (${totalRemainingIncludingCurrentTrick}) != 4*R (${4 * R})`
    );
  }

  // 5. Bepaal reeds behaalde slagen
  let reedsBehaaldLeider = input.reedsBehaaldLeider ?? 0;
  let reedsBehaaldVerdediging = input.reedsBehaaldVerdediging ?? 0;
  if (
    input.reedsBehaaldLeider === undefined &&
    input.reedsBehaaldVerdediging === undefined &&
    input.gespeeldeSlagen !== undefined
  ) {
    const hist = extractReedsBehaaldeSlagenUitSlagHistorie(
      input.gespeeldeSlagen,
      declarer,
      input.troef
    );
    reedsBehaaldLeider = hist.leider;
    reedsBehaaldVerdediging = hist.verdediging;
  }

  const completedTricks = reedsBehaaldLeider + reedsBehaaldVerdediging;
  if (
    (input.reedsBehaaldLeider !== undefined ||
      input.reedsBehaaldVerdediging !== undefined ||
      (input.gespeeldeSlagen !== undefined && input.gespeeldeSlagen.length > 0)) &&
    completedTricks + R !== 13
  ) {
    throw new Error(
      `DDS-invariant geschonden: voltooide slagen (${completedTricks}) + resterende slagen (${R}) != 13`
    );
  }

  const declIsNs = isNsPlayer(declarer);
  const reedsBehaaldNs = declIsNs ? reedsBehaaldLeider : reedsBehaaldVerdediging;
  const reedsBehaaldEw = declIsNs ? reedsBehaaldVerdediging : reedsBehaaldLeider;

  const deal: Deal = {
    north: handsMutable.north.map((c) => ({ kleur: c.kleur, rang: c.rang, id: c.id })),
    east: handsMutable.east.map((c) => ({ kleur: c.kleur, rang: c.rang, id: c.id })),
    south: handsMutable.south.map((c) => ({ kleur: c.kleur, rang: c.rang, id: c.id })),
    west: handsMutable.west.map((c) => ({ kleur: c.kleur, rang: c.rang, id: c.id })),
  };

  const hands: Readonly<Record<Speler, readonly CanonicalCard[]>> = Object.freeze({
    north: Object.freeze(handsMutable.north),
    east: Object.freeze(handsMutable.east),
    south: Object.freeze(handsMutable.south),
    west: Object.freeze(handsMutable.west),
  });

  const { trumpDenomination, trumpIndex } = getTrumpMetadata(input.troef);
  const pbn = buildCanonicalPbn(hands);

  return Object.freeze({
    hands,
    deal,
    pbn,
    trump: input.troef,
    trumpDenomination,
    trumpIndex,
    declarer,
    declarerSeat: playerToCanonicalSeat(declarer),
    aanZet,
    aanZetSeat: playerToCanonicalSeat(aanZet),
    aanZetIndex: playerToSeatIndex(aanZet),
    slagUitkomer,
    slagUitkomerSeat: playerToCanonicalSeat(slagUitkomer),
    slagUitkomerIndex: playerToSeatIndex(slagUitkomer),
    huidigeSlag: Object.freeze(geordendeSlag),
    resterendeSlagen: R,
    reedsBehaaldLeider,
    reedsBehaaldVerdediging,
    reedsBehaaldNs,
    reedsBehaaldEw,
    totaalGespeeldeKaarten: completedTricks * 4 + geordendeSlag.length,
  });
}
