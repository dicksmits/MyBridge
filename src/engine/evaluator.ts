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

/**
 * Pure evaluatiefunctie voor bridgehanden.
 *
 * Berekent:
 * - Milton Work HCP (A=4, K=3, Q=2, J=1)
 * - Lengtepunten (+1 voor elke kaart boven de 4 in een kleur)
 * - Kortepunten (placeholder: 0)
 * - Vorm (gesorteerde kleurlengtes als string, bijv. "5332")
 * - Evenwichtigheid (4333, 4432, 5332)
 * - ZAR punten volgens Zar Petkov: HCP + Controls (A=2, K=1) + (L1 + L2) + (L1 - L4)
 *
 * @param hand De te evalueren kaarten (max 13, immutabel behandeld)
 * @returns HandBeoordeling met alle berekende metrieken
 */
export function evaluerenHand(hand: Hand): HandBeoordeling {
  let hcp = 0;
  let controls = 0;

  const kleurlengtes: Record<Kleur, number> = {
    [Kleur.Schoppen]: 0,
    [Kleur.Harten]: 0,
    [Kleur.Ruiten]: 0,
    [Kleur.Klaveren]: 0,
  };

  for (const kaart of hand) {
    hcp += HCP_WAARDEN[kaart.rang];
    controls += CONTROLS_WAARDEN[kaart.rang];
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

  const kortepunten = 0;

  const evenwichtig = EVENWICHTIGE_VORMEN.has(vorm);

  // Zar Petkov formule: HCP + Controls + (L1 + L2) + (L1 - L4)
  const l1 = gesorteerdeLengtes[0] ?? 0;
  const l2 = gesorteerdeLengtes[1] ?? 0;
  const l4 = gesorteerdeLengtes[3] ?? 0;

  const zarDistributie = hand.length === 0 ? 0 : (l1 + l2) + (l1 - l4);
  const zarPunten = hcp + controls + zarDistributie;

  return {
    hcp,
    lengtepunten,
    kortepunten,
    evenwichtig,
    vorm,
    zarPunten,
  };
}
