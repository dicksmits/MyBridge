import { Kleur, Rang, type Hand, type HandBeoordeling } from '../types/cards';

const HCP_WAARDEN: Readonly<Record<Rang, number>> = {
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

const CONTROLS_WAARDEN: Readonly<Record<Rang, number>> = {
  [Rang.Aas]: 2,
  [Rang.Heer]: 1,
  [Rang.Vrouw]: 0,
  [Rang.Boer]: 0,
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

const EVENWICHTIGE_VORMEN: ReadonlySet<string> = new Set(['4333', '4432', '5332', '0000']);

function normalizeRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

/**
 * Berekent de Milton Work High Card Points (HCP) van een hand.
 * A = 4, K = 3, Q = 2, J = 1.
 */
export function berekenHcp(hand: Hand): number {
  let hcp = 0;
  for (const kaart of hand) {
    hcp += HCP_WAARDEN[normalizeRang(kaart.rang)] ?? 0;
  }
  return hcp;
}

/**
 * Berekent de Zar / Work controles van een hand.
 * Aas = 2 controles, Heer = 1 controle.
 */
export function berekenControls(hand: Hand): number {
  let controls = 0;
  for (const kaart of hand) {
    controls += CONTROLS_WAARDEN[normalizeRang(kaart.rang)] ?? 0;
  }
  return controls;
}

/**
 * Berekent het aantal kaarten per kleur in een hand.
 */
export function berekenKleurlengtes(hand: Hand): Record<Kleur, number> {
  const kleurlengtes: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };
  for (const kaart of hand) {
    kleurlengtes[kaart.kleur] += 1;
  }
  return kleurlengtes;
}

/**
 * Berekent Goren distributiepunten bij een bekende fit in troefkleur:
 * - Renonce (0 kaarten in een zijkleur): +3 punten
 * - Singleton (1 kaart in een zijkleur): +2 punten
 * - Doubleton (2 kaarten in een zijkleur): +1 punt
 * De fit-kleur zelf telt niet mee voor korte-kleur punten.
 */
export function berekenGorenFitPunten(hand: Hand, fitKleur: Kleur): number {
  if (hand.length === 0) {
    return 0;
  }
  const kleurlengtes = berekenKleurlengtes(hand);
  let punten = 0;
  const kleuren: Kleur[] = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  for (const k of kleuren) {
    if (k === fitKleur) {
      continue;
    }
    const lengte = kleurlengtes[k];
    if (lengte === 0) {
      punten += 3;
    } else if (lengte === 1) {
      punten += 2;
    } else if (lengte === 2) {
      punten += 1;
    }
  }
  return punten;
}

/**
 * Berekent de ZAR punten volgens de formule van Zar Petkov:
 * HCP + Controls + (L1 + L2) + (L1 - L4)
 */
export function berekenZarPunten(hand: Hand): number {
  if (hand.length === 0) {
    return 0;
  }
  const hcp = berekenHcp(hand);
  const controls = berekenControls(hand);
  const kleurlengtes = berekenKleurlengtes(hand);
  const gesorteerdeLengtes = Object.values(kleurlengtes).sort((a, b) => b - a);

  const l1 = gesorteerdeLengtes[0] ?? 0;
  const l2 = gesorteerdeLengtes[1] ?? 0;
  const l4 = gesorteerdeLengtes[3] ?? 0;

  const zarDistributie = (l1 + l2) + (l1 - l4);
  return hcp + controls + zarDistributie;
}

export interface EvaluatieOpties {
  fitKleur?: Kleur;
}

/**
 * Pure evaluatiefunctie voor bridgehanden.
 *
 * Berekent:
 * - Milton Work HCP (A=4, K=3, Q=2, J=1)
 * - Lengtepunten (+1 voor elke kaart boven de 4 in een kleur)
 * - Kortepunten / Goren distributiepunten bij fit (doubleton=+1, singleton=+2, renonce=+3)
 * - Vorm (gesorteerde kleurlengtes als string, bijv. "5332")
 * - Evenwichtigheid (4333, 4432, 5332)
 * - ZAR punten volgens Zar Petkov: HCP + Controls (A=2, K=1) + (L1 + L2) + (L1 - L4)
 *
 * @param hand De te evalueren kaarten (max 13, immutabel behandeld)
 * @param opties Optionele context (zoals bekende fitKleur)
 * @returns HandBeoordeling met alle berekende metrieken
 */
export function evaluerenHand(
  hand: Hand,
  opties?: EvaluatieOpties
): HandBeoordeling {
  let hcp = 0;
  let controls = 0;

  const kleurlengtes: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };

  for (const kaart of hand) {
    const norm = normalizeRang(kaart.rang);
    hcp += HCP_WAARDEN[norm] ?? 0;
    controls += CONTROLS_WAARDEN[norm] ?? 0;
    kleurlengtes[kaart.kleur] += 1;
  }

  const gesorteerdeLengtes = Object.values(kleurlengtes).sort((a, b) => b - a);
  const vorm = gesorteerdeLengtes.join('');

  let lengtepunten = 0;
  for (const lengte of gesorteerdeLengtes) {
    if (lengte > 4) {
      lengtepunten += lengte - 4;
    }
  }

  let kortepunten = 0;
  if (opties?.fitKleur) {
    kortepunten = berekenGorenFitPunten(hand, opties.fitKleur);
  }

  const evenwichtig = EVENWICHTIGE_VORMEN.has(vorm);

  // Zar Petkov formule: HCP + Controls + (L1 + L2) + (L1 - L4)
  const l1 = gesorteerdeLengtes[0] ?? 0;
  const l2 = gesorteerdeLengtes[1] ?? 0;
  const l4 = gesorteerdeLengtes[3] ?? 0;

  const zarDistributie = hand.length === 0 ? 0 : (l1 + l2) + (l1 - l4);
  const zarPunten = hcp + controls + zarDistributie;

  const gorenPunten = hcp + (opties?.fitKleur ? kortepunten : lengtepunten);

  return {
    hcp,
    lengtepunten,
    kortepunten,
    distributiepunten: kortepunten,
    gorenPunten,
    controls,
    evenwichtig,
    vorm,
    zarPunten,
    kleurlengtes,
  };
}
