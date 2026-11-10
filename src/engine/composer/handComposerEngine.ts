/**
 * Sessie 90 — Hand & Scenario Composer Engine & Constraint Solver
 * WBF Laws of Duplicate Bridge 2017: Law 6E4 (Dealing Procedures) & Law 2 (Duplicate Boards).
 *
 * Genereert valide bridgehanden en volledige spellen op basis van:
 * - Punten marges (HCP) per windrichting
 * - Kaartlengten per kleur (minimale/maximale kleurlengte)
 * - Vaste sleutelkaarten per speler (fixed cards)
 * - Garandeert een unieke 52-kaarten verdeling over Noord, Oost, Zuid, West.
 */

import {
  Deal,
  Kaart,
  Kleur,
  Rang,
  Speler,
} from '../../types/cards';
import { berekenHcp, berekenKleurlengtes } from '../evaluator';
import { maakStandaardDeck, shuffle } from '../shuffle';

export interface PlayerHcpConstraint {
  min?: number;
  max?: number;
}

export interface PlayerSuitConstraint {
  min?: number;
  max?: number;
}

export type PlayerSuitConstraints = {
  [kleur in Kleur]?: PlayerSuitConstraint;
};

export interface PlayerConstraints {
  hcpRange?: PlayerHcpConstraint;
  suitLength?: PlayerSuitConstraints;
}

export type CardInput = Kaart | string;

export interface FixedCardAssignment {
  player: Speler | string;
  card: CardInput;
}

export interface ComposerConstraints {
  players?: {
    [speler in Speler]?: PlayerConstraints;
  };
  fixedCards?: FixedCardAssignment[];
  maxAttempts?: number;
}

const SPELERS: readonly Speler[] = ['north', 'south', 'east', 'west'];

const KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const KLEUR_VOLGORDE: Record<Kleur, number> = {
  [Kleur.Schoppen]: 1,
  [Kleur.Harten]: 2,
  [Kleur.Ruiten]: 3,
  [Kleur.Klaveren]: 4,
};

const RANG_VOLGORDE: Record<Rang, number> = {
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

const HCP_WAARDEN: Record<Rang, number> = {
  [Rang.Aas]: 4,
  [Rang.Heer]: 3,
  [Rang.Vrouw]: 2,
  [Rang.Boer]: 1,
  [Rang.Tien]: 0,
  [Rang.Negen]: 0,
  [Rang.Acht]: 0,
  [Rang.Zeven]: 0,
  [Rang.Zes]: 0,
  [Rang.Vijf]: 0,
  [Rang.Vier]: 0,
  [Rang.Drie]: 0,
  [Rang.Twee]: 0,
};

/**
 * Normaliseert een speler-naam naar een geldige Speler ('north' | 'south' | 'east' | 'west').
 */
export function normalizePlayer(p: Speler | string): Speler {
  const lower = p.toLowerCase().trim();
  if (lower === 'north' || lower === 'noord' || lower === 'n') return 'north';
  if (lower === 'south' || lower === 'zuid' || lower === 's' || lower === 'z') return 'south';
  if (lower === 'east' || lower === 'oost' || lower === 'e' || lower === 'o') return 'east';
  if (lower === 'west' || lower === 'w') return 'west';
  throw new Error(`Ongeldige windrichting / speler: ${p}`);
}

/**
 * Converteert een kaart-input (Kaart object of kortecodestring zoals 'AS', 'KH', '10D')
 * naar een gecanoniseerde Kaart.
 */
export function parseCardInput(input: CardInput): Kaart {
  if (typeof input !== 'string') {
    return {
      kleur: input.kleur,
      rang: input.rang,
      id: `${input.kleur}-${input.rang}`,
    };
  }

  const str = input.trim().toUpperCase();
  if (str.length < 2) {
    throw new Error(`Ongeldige kaartnotatie: ${input}`);
  }

  const lastChar = str.slice(-1);
  let kleur: Kleur;
  if (lastChar === 'S' || lastChar === '♠') kleur = Kleur.Schoppen;
  else if (lastChar === 'H' || lastChar === '♥') kleur = Kleur.Harten;
  else if (lastChar === 'D' || lastChar === 'R' || lastChar === '♦') kleur = Kleur.Ruiten;
  else if (lastChar === 'C' || lastChar === 'K' || lastChar === '♣') kleur = Kleur.Klaveren;
  else throw new Error(`Onbekende kaartkleur in code: ${input}`);

  const rangStr = str.slice(0, -1);
  let rang: Rang;
  if (rangStr === 'A') rang = Rang.Aas;
  else if (rangStr === 'K' || rangStr === 'H') rang = Rang.Heer;
  else if (rangStr === 'Q' || rangStr === 'V') rang = Rang.Vrouw;
  else if (rangStr === 'J' || rangStr === 'B') rang = Rang.Boer;
  else if (rangStr === '10' || rangStr === 'T') rang = Rang.Tien;
  else if (rangStr === '9') rang = Rang.Negen;
  else if (rangStr === '8') rang = Rang.Acht;
  else if (rangStr === '7') rang = Rang.Zeven;
  else if (rangStr === '6') rang = Rang.Zes;
  else if (rangStr === '5') rang = Rang.Vijf;
  else if (rangStr === '4') rang = Rang.Vier;
  else if (rangStr === '3') rang = Rang.Drie;
  else if (rangStr === '2') rang = Rang.Twee;
  else throw new Error(`Onbekende kaartrang in code: ${input}`);

  return {
    kleur,
    rang,
    id: `${kleur}-${rang}`,
  };
}

/**
 * Sorteert de kaarten van een hand netjes op kleur (Schoppen -> Harten -> Ruiten -> Klaveren)
 * en vervolgens op rang (Aas -> Twee).
 */
export function sortHand(hand: Kaart[]): Kaart[] {
  return [...hand].sort((a, b) => {
    const kleurDiff = KLEUR_VOLGORDE[a.kleur] - KLEUR_VOLGORDE[b.kleur];
    if (kleurDiff !== 0) return kleurDiff;
    return RANG_VOLGORDE[b.rang] - RANG_VOLGORDE[a.rang];
  });
}

/**
 * Controleert of een hand aan de opgegeven speler-constraints (HCP range & suit length) voldoet.
 */
export function matchesPlayerConstraints(hand: Kaart[], constraints?: PlayerConstraints): boolean {
  if (!constraints) return true;

  if (constraints.hcpRange) {
    const hcp = berekenHcp(hand);
    if (constraints.hcpRange.min !== undefined && hcp < constraints.hcpRange.min) {
      return false;
    }
    if (constraints.hcpRange.max !== undefined && hcp > constraints.hcpRange.max) {
      return false;
    }
  }

  if (constraints.suitLength) {
    const kleurlengtes = berekenKleurlengtes(hand);
    for (const k of KLEUREN) {
      const c = constraints.suitLength[k];
      if (c) {
        const lengte = kleurlengtes[k] ?? 0;
        if (c.min !== undefined && lengte < c.min) return false;
        if (c.max !== undefined && lengte > c.max) return false;
      }
    }
  }

  return true;
}

/**
 * Berekent of alle spelers in een deal voldoen aan de opgegeven randvoorwaarden.
 */
export function dealMatchesConstraints(deal: Deal, constraints: ComposerConstraints): boolean {
  if (!constraints.players) return true;
  for (const s of SPELERS) {
    if (!matchesPlayerConstraints(deal[s], constraints.players[s])) {
      return false;
    }
  }
  return true;
}

/**
 * Hoofd constraint solver voor de Hand & Scenario Composer.
 *
 * Gebruikt een combinatie van snelle sampling en intra-suit HCP-swapping
 * om in luttele milliseconden valide bridge-deals te genereren.
 */
export function generateDeal(constraints: ComposerConstraints = {}): Deal {
  const maxAttempts = constraints.maxAttempts ?? 2000;

  // 1. Fixed cards verwerken
  const fixedHands: Record<Speler, Kaart[]> = {
    north: [],
    south: [],
    east: [],
    west: [],
  };

  const fixedKeys = new Set<string>();

  if (constraints.fixedCards && constraints.fixedCards.length > 0) {
    for (const fc of constraints.fixedCards) {
      const player = normalizePlayer(fc.player);
      const card = parseCardInput(fc.card);
      const cardKey = `${card.kleur}-${card.rang}`;

      if (fixedKeys.has(cardKey)) {
        throw new Error(`Dubbele gefixeerde kaart gedetecteerd: ${card.kleur} ${card.rang}`);
      }
      if (fixedHands[player].length >= 13) {
        throw new Error(`Speler ${player} heeft reeds 13 gefixeerde kaarten.`);
      }

      fixedHands[player].push(card);
      fixedKeys.add(cardKey);
    }
  }

  const standaardDeck = maakStandaardDeck();
  const unassignedCards = standaardDeck.filter(
    (k) => !fixedKeys.has(`${k.kleur}-${k.rang}`)
  );

  const neededPerPlayer: Record<Speler, number> = {
    north: 13 - fixedHands.north.length,
    south: 13 - fixedHands.south.length,
    east: 13 - fixedHands.east.length,
    west: 13 - fixedHands.west.length,
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Stage 1: Verdeel de ongebruikte kaarten over de spelers
    const shuffled = shuffle(unassignedCards);
    let idx = 0;
    const currentDeal: Deal = {
      north: [...fixedHands.north],
      south: [...fixedHands.south],
      east: [...fixedHands.east],
      west: [...fixedHands.west],
    };

    for (const s of SPELERS) {
      const n = neededPerPlayer[s];
      for (let i = 0; i < n; i++) {
        currentDeal[s].push(shuffled[idx++]);
      }
    }

    // Controleer of de kleurlengten kloppen voor alle spelers
    let suitLengthsValid = true;
    if (constraints.players) {
      for (const s of SPELERS) {
        const pc = constraints.players[s];
        if (pc?.suitLength) {
          const lengtes = berekenKleurlengtes(currentDeal[s]);
          for (const k of KLEUREN) {
            const sc = pc.suitLength[k];
            if (sc) {
              const l = lengtes[k] ?? 0;
              if ((sc.min !== undefined && l < sc.min) || (sc.max !== undefined && l > sc.max)) {
                suitLengthsValid = false;
                break;
              }
            }
          }
        }
        if (!suitLengthsValid) break;
      }
    }

    if (!suitLengthsValid) {
      continue; // Probeer opnieuw met een andere verdeling
    }

    // Stage 2: Als kleurlengten kloppen, voer intra-suit swaps uit om HCP te balanceren
    let hcpAdjustedDeal = currentDeal;
    if (constraints.players) {
      hcpAdjustedDeal = optimizeHcpWithSwaps(currentDeal, fixedKeys, constraints);
    }

    if (dealMatchesConstraints(hcpAdjustedDeal, constraints)) {
      // Sorteer de kaarten van alle spelers netjes
      return {
        north: sortHand(hcpAdjustedDeal.north),
        south: sortHand(hcpAdjustedDeal.south),
        east: sortHand(hcpAdjustedDeal.east),
        west: sortHand(hcpAdjustedDeal.west),
      };
    }
  }

  throw new Error(
    `Constraint solver kon geen geldige hand genereren binnen ${maxAttempts} pogingen. Controleer de randvoorwaarden.`
  );
}

/**
 * Wisselt kaarten uit van HETZELFDE KLEUR-TYPE tussen spelers om hun HCP te corrigeren
 * zonder de reeds gevalideerde kleurlengtes van de spelers aan te tasten.
 */
function optimizeHcpWithSwaps(
  initialDeal: Deal,
  fixedKeys: Set<string>,
  constraints: ComposerConstraints
): Deal {
  const deal: Deal = {
    north: [...initialDeal.north],
    south: [...initialDeal.south],
    east: [...initialDeal.east],
    west: [...initialDeal.west],
  };

  const maxSwapSteps = 100;
  for (let step = 0; step < maxSwapSteps; step++) {
    if (dealMatchesConstraints(deal, constraints)) {
      return deal;
    }

    // Zoek een speler die te weinig of te veel HCP heeft
    let needyPlayer: Speler | null = null;
    let needsMoreHcp = false;

    if (constraints.players) {
      for (const s of SPELERS) {
        const pc = constraints.players[s];
        if (pc?.hcpRange) {
          const hcp = berekenHcp(deal[s]);
          if (pc.hcpRange.min !== undefined && hcp < pc.hcpRange.min) {
            needyPlayer = s;
            needsMoreHcp = true;
            break;
          }
          if (pc.hcpRange.max !== undefined && hcp > pc.hcpRange.max) {
            needyPlayer = s;
            needsMoreHcp = false;
            break;
          }
        }
      }
    }

    if (!needyPlayer) {
      break; // Geen speler heeft een HCP-afwijking
    }

    // Probeer een gunstige intra-suit swap te vinden tussen needyPlayer en een andere speler
    let swapped = false;
    for (const donorPlayer of SPELERS) {
      if (donorPlayer === needyPlayer) continue;

      // Controleer of donorPlayer ruimte heeft voor HCP verandering
      const donorConstraint = constraints.players?.[donorPlayer]?.hcpRange;
      const donorHcp = berekenHcp(deal[donorPlayer]);

      if (needsMoreHcp && donorConstraint?.min !== undefined && donorHcp <= donorConstraint.min) {
        continue; // donor heeft geen surplus HCP
      }
      if (!needsMoreHcp && donorConstraint?.max !== undefined && donorHcp >= donorConstraint.max) {
        continue;
      }

      // Zoek een gemeenschappelijke kleur om een kaart in te ruilen
      for (const k of KLEUREN) {
        const needyCards = deal[needyPlayer].filter(
          (c) => c.kleur === k && !fixedKeys.has(`${c.kleur}-${c.rang}`)
        );
        const donorCards = deal[donorPlayer].filter(
          (c) => c.kleur === k && !fixedKeys.has(`${c.kleur}-${c.rang}`)
        );

        for (const nc of needyCards) {
          for (const dc of donorCards) {
            const ncHcp = HCP_WAARDEN[nc.rang];
            const dcHcp = HCP_WAARDEN[dc.rang];

            if (needsMoreHcp && dcHcp > ncHcp) {
              // Wissel: needy krijgt hogere HCP kaart van donor
              const idxN = deal[needyPlayer].indexOf(nc);
              const idxD = deal[donorPlayer].indexOf(dc);
              deal[needyPlayer][idxN] = dc;
              deal[donorPlayer][idxD] = nc;
              swapped = true;
              break;
            } else if (!needsMoreHcp && ncHcp > dcHcp) {
              // Wissel: needy geeft hogere HCP kaart aan donor
              const idxN = deal[needyPlayer].indexOf(nc);
              const idxD = deal[donorPlayer].indexOf(dc);
              deal[needyPlayer][idxN] = dc;
              deal[donorPlayer][idxD] = nc;
              swapped = true;
              break;
            }
          }
          if (swapped) break;
        }
        if (swapped) break;
      }
      if (swapped) break;
    }

    if (!swapped) {
      // Geen verdere voordelige swaps mogelijk op deze verdeling
      break;
    }
  }

  return deal;
}

/**
 * Generator-alias voor generateDeal (conform specificatie 'generateHand').
 */
export const generateHand = generateDeal;
