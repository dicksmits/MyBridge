/**
 * Sessie 117 — Hand- en Spelrotaties & Zitplaatswissels
 * WBF Laws of Duplicate Bridge 2017: Law 2 (Duplicate Boards) & Law 6E4 (Dealing Procedures).
 *
 * Biedt pure, deterministische functies voor het roteren en spiegelen van handen,
 * spelers, gevers (dealer) en leiders (declarer).
 */

import type { Deal, Hand, Speler } from '../types/cards';
import type { SpelState } from '../types/pbn';

export type DutchSeatInitial = 'N' | 'O' | 'Z' | 'W';
export type EnglishSeatInitial = 'N' | 'E' | 'S' | 'W';
export type DutchSeatFullName = 'Noord' | 'Oost' | 'Zuid' | 'West';

export type HandenVerdelingNOZW = Record<DutchSeatInitial, Hand>;
export type HandenVerdelingNESW = Record<EnglishSeatInitial, Hand>;

/**
 * Type guard die controleert of het object een typed Deal is (met 'north', 'south', 'east', 'west').
 */
function isDealObject(obj: unknown): obj is Deal {
  if (!obj || typeof obj !== 'object') return false;
  const cand = obj as Partial<Deal>;
  return (
    Array.isArray(cand.north) &&
    Array.isArray(cand.south) &&
    Array.isArray(cand.east) &&
    Array.isArray(cand.west)
  );
}

/**
 * Roteert een speler / windrichting 90° met de klok mee:
 * N -> O / E, O / E -> Z / S, Z / S -> W, W -> N.
 */
export function roteerSpelerKlokgewijs<T extends string>(speler: T): T {
  switch (speler) {
    case 'N':
      return 'O' as T;
    case 'O':
      return 'Z' as T;
    case 'Z':
      return 'W' as T;
    case 'W':
      return 'N' as T;

    case 'E':
      return 'S' as T;
    case 'S':
      return 'W' as T;

    case 'north':
      return 'east' as T;
    case 'east':
      return 'south' as T;
    case 'south':
      return 'west' as T;
    case 'west':
      return 'north' as T;

    case 'Noord':
      return 'Oost' as T;
    case 'Oost':
      return 'Zuid' as T;
    case 'Zuid':
      return 'West' as T;
    case 'West':
      return 'Noord' as T;

    default:
      return speler;
  }
}

/**
 * Roteert een speler / windrichting 90° tegen de klok in:
 * N -> W, W -> Z / S, Z / S -> O / E, O / E -> N.
 */
export function roteerSpelerTegenKlok<T extends string>(speler: T): T {
  switch (speler) {
    case 'N':
      return 'W' as T;
    case 'W':
      return 'Z' as T;
    case 'Z':
      return 'O' as T;
    case 'O':
      return 'N' as T;

    case 'S':
      return 'E' as T;
    case 'E':
      return 'N' as T;

    case 'north':
      return 'west' as T;
    case 'west':
      return 'south' as T;
    case 'south':
      return 'east' as T;
    case 'east':
      return 'north' as T;

    case 'Noord':
      return 'West' as T;
    case 'West':
      return 'Zuid' as T;
    case 'Zuid':
      return 'Oost' as T;
    case 'Oost':
      return 'Noord' as T;

    default:
      return speler;
  }
}

/**
 * Roteert een speler / windrichting 180°:
 * N <-> Z / S en O / E <-> W.
 */
export function draaiSpeler180<T extends string>(speler: T): T {
  switch (speler) {
    case 'N':
      return 'Z' as T;
    case 'Z':
      return 'N' as T;
    case 'O':
      return 'W' as T;
    case 'W':
      return 'O' as T;

    case 'S':
      return 'N' as T;
    case 'E':
      return 'W' as T;

    case 'north':
      return 'south' as T;
    case 'south':
      return 'north' as T;
    case 'east':
      return 'west' as T;
    case 'west':
      return 'east' as T;

    case 'Noord':
      return 'Zuid' as T;
    case 'Zuid':
      return 'Noord' as T;
    case 'Oost':
      return 'West' as T;
    case 'West':
      return 'Oost' as T;

    default:
      return speler;
  }
}

/**
 * Roteert een Engelse letter (N, E, S, W) 90° klokgewijs.
 */
export function roteerEnglishInitialKlok(init: 'N' | 'E' | 'S' | 'W'): 'N' | 'E' | 'S' | 'W' {
  switch (init) {
    case 'N':
      return 'E';
    case 'E':
      return 'S';
    case 'S':
      return 'W';
    case 'W':
      return 'N';
  }
}

/**
 * Roteert een Engelse letter (N, E, S, W) 90° tegenklok.
 */
export function roteerEnglishInitialTegenKlok(init: 'N' | 'E' | 'S' | 'W'): 'N' | 'E' | 'S' | 'W' {
  switch (init) {
    case 'N':
      return 'W';
    case 'W':
      return 'S';
    case 'S':
      return 'E';
    case 'E':
      return 'N';
  }
}

/**
 * Roteert een Engelse letter (N, E, S, W) 180°.
 */
export function draaiEnglishInitial180(init: 'N' | 'E' | 'S' | 'W'): 'N' | 'E' | 'S' | 'W' {
  switch (init) {
    case 'N':
      return 'S';
    case 'S':
      return 'N';
    case 'E':
      return 'W';
    case 'W':
      return 'E';
  }
}

/**
 * Draait 90° met de klok mee:
 * N -> O, O -> Z, Z -> W, W -> N.
 *
 * Werkt op zowel een typed Deal als een Record<'N'|'O'|'Z'|'W', Hand>.
 */
export function roteerHandenKlokgewijs(handen: HandenVerdelingNOZW): HandenVerdelingNOZW;
export function roteerHandenKlokgewijs(deal: Deal): Deal;
export function roteerHandenKlokgewijs<T extends HandenVerdelingNOZW | Deal>(input: T): T {
  if (isDealObject(input)) {
    const d = input as Deal;
    // N -> E (oude N naar nieuwe E), E -> S, S -> W, W -> N
    const rotated: Deal = {
      north: [...d.west],
      east: [...d.north],
      south: [...d.east],
      west: [...d.south],
    };
    return rotated as T;
  }

  const rec = input as HandenVerdelingNOZW;
  const rotated: HandenVerdelingNOZW = {
    O: [...rec.N],
    Z: [...rec.O],
    W: [...rec.Z],
    N: [...rec.W],
  };
  return rotated as T;
}

/**
 * Draait 90° tegen de klok in:
 * N -> W, W -> Z, Z -> O, O -> N.
 *
 * Werkt op zowel een typed Deal als een Record<'N'|'O'|'Z'|'W', Hand>.
 */
export function roteerHandenTegenKlok(handen: HandenVerdelingNOZW): HandenVerdelingNOZW;
export function roteerHandenTegenKlok(deal: Deal): Deal;
export function roteerHandenTegenKlok<T extends HandenVerdelingNOZW | Deal>(input: T): T {
  if (isDealObject(input)) {
    const d = input as Deal;
    // N -> W, W -> S, S -> E, E -> N
    const rotated: Deal = {
      north: [...d.east],
      east: [...d.south],
      south: [...d.west],
      west: [...d.north],
    };
    return rotated as T;
  }

  const rec = input as HandenVerdelingNOZW;
  const rotated: HandenVerdelingNOZW = {
    W: [...rec.N],
    Z: [...rec.W],
    O: [...rec.Z],
    N: [...rec.O],
  };
  return rotated as T;
}

/**
 * Draait 180° / Wisselt paren:
 * N <-> Z en O <-> W.
 *
 * Werkt op zowel een typed Deal als een Record<'N'|'O'|'Z'|'W', Hand>.
 */
export function draaiHanden180(handen: HandenVerdelingNOZW): HandenVerdelingNOZW;
export function draaiHanden180(deal: Deal): Deal;
export function draaiHanden180<T extends HandenVerdelingNOZW | Deal>(input: T): T {
  if (isDealObject(input)) {
    const d = input as Deal;
    // N <-> S en E <-> W
    const rotated: Deal = {
      north: [...d.south],
      south: [...d.north],
      east: [...d.west],
      west: [...d.east],
    };
    return rotated as T;
  }

  const rec = input as HandenVerdelingNOZW;
  const rotated: HandenVerdelingNOZW = {
    N: [...rec.Z],
    Z: [...rec.N],
    O: [...rec.W],
    W: [...rec.O],
  };
  return rotated as T;
}

/**
 * Past 90° kwetsbaarheid-rotatie toe (bij kwartslag rotatie wisselen NS en EW).
 */
function roteerKwetsbaarheid90(
  vul?: 'None' | 'NS' | 'EW' | 'All'
): 'None' | 'NS' | 'EW' | 'All' | undefined {
  if (vul === 'NS') return 'EW';
  if (vul === 'EW') return 'NS';
  return vul;
}

/**
 * Roteert een volledige SpelState 90° met de klok mee:
 * Handen roteren (N->E, E->S, S->W, W->N), gever en leider draaien mee.
 */
export function roteerSpelStateKlokgewijs(state: SpelState): SpelState {
  return {
    ...state,
    deal: roteerHandenKlokgewijs(state.deal),
    dealer: state.dealer ? roteerEnglishInitialKlok(state.dealer) : undefined,
    declarer: state.declarer ? roteerEnglishInitialKlok(state.declarer) : undefined,
    vulnerable: roteerKwetsbaarheid90(state.vulnerable),
  };
}

/**
 * Roteert een volledige SpelState 90° tegen de klok in:
 * Handen roteren (N->W, W->S, S->E, E->N), gever en leider draaien mee.
 */
export function roteerSpelStateTegenKlok(state: SpelState): SpelState {
  return {
    ...state,
    deal: roteerHandenTegenKlok(state.deal),
    dealer: state.dealer ? roteerEnglishInitialTegenKlok(state.dealer) : undefined,
    declarer: state.declarer ? roteerEnglishInitialTegenKlok(state.declarer) : undefined,
    vulnerable: roteerKwetsbaarheid90(state.vulnerable),
  };
}

/**
 * Roteert een volledige SpelState 180°:
 * Handen wisselen (N<->S, E<->W), gever en leider draaien mee.
 */
export function draaiSpelState180(state: SpelState): SpelState {
  return {
    ...state,
    deal: draaiHanden180(state.deal),
    dealer: state.dealer ? draaiEnglishInitial180(state.dealer) : undefined,
    declarer: state.declarer ? draaiEnglishInitial180(state.declarer) : undefined,
  };
}

/**
 * Roteert een kaartfixatie-map van de HandComposer (Map<"kleur-rang", Speler>) met de klok mee.
 */
export function roteerFixedCardsMapKlokgewijs(
  fixedMap: Map<string, Speler>
): Map<string, Speler> {
  const next = new Map<string, Speler>();
  for (const [key, speler] of fixedMap.entries()) {
    next.set(key, roteerSpelerKlokgewijs(speler));
  }
  return next;
}

/**
 * Roteert een kaartfixatie-map van de HandComposer tegen de klok in.
 */
export function roteerFixedCardsMapTegenKlok(
  fixedMap: Map<string, Speler>
): Map<string, Speler> {
  const next = new Map<string, Speler>();
  for (const [key, speler] of fixedMap.entries()) {
    next.set(key, roteerSpelerTegenKlok(speler));
  }
  return next;
}

/**
 * Roteert een kaartfixatie-map van de HandComposer 180°.
 */
export function draaiFixedCardsMap180(
  fixedMap: Map<string, Speler>
): Map<string, Speler> {
  const next = new Map<string, Speler>();
  for (const [key, speler] of fixedMap.entries()) {
    next.set(key, draaiSpeler180(speler));
  }
  return next;
}
