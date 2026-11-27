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

/**
 * Berekent effectieve HCP door Zar-punten mee te wegen voor ongebalanceerde handen
 * met minstens 8 HCP (26 Zar = 12 HCP, elke +2 Zar = +1 virtuele HCP).
 * Evenwichtige handen (SA-bereiken) en handen onder 8 HCP behouden strikt hun zuivere HCP.
 */
export function berekenEffectieveHcp(beoord: HandBeoordeling): number {
  if (beoord.evenwichtig || beoord.hcp < 11 || beoord.zarPunten < 28) {
    return beoord.hcp;
  }
  const zarEquivalentHcp = 12 + Math.floor((beoord.zarPunten - 28) / 2);
  return Math.max(beoord.hcp, zarEquivalentHcp);
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

/**
 * Berekent het aantal verliezers (Losing Trick Count / LTC) van een hand:
 * - Renonce (0 kaarten): 0 verliezers
 * - Singleton (1 kaart): 0 verliezers met Aas, anders 1 verliezer
 * - Doubleton (2 kaarten): 0 met AK, 1 met A of K, anders 2 verliezers
 * - 3+ kaarten: 3 minus het aantal aanwezige top-3 honneurs (A, K, Q) in die kleur
 */
export function berekenVerliezers(hand: Hand): number {
  if (hand.length === 0) return 0;

  let verliezers = 0;
  for (const kleur of ALLE_KLEUREN) {
    const kaarten = hand.filter((k) => k.kleur === kleur);
    const len = kaarten.length;
    if (len === 0) continue;

    const rangen = new Set(kaarten.map((k) => normalizeRang(k.rang)));
    const heeftA = rangen.has(Rang.Aas);
    const heeftK = rangen.has(Rang.Heer);
    const heeftQ = rangen.has(Rang.Vrouw);

    if (len === 1) {
      verliezers += heeftA ? 0 : 1;
    } else if (len === 2) {
      if (heeftA && heeftK) verliezers += 0;
      else if (heeftA || heeftK) verliezers += 1;
      else verliezers += 2;
    } else {
      const top3Aantal = (heeftA ? 1 : 0) + (heeftK ? 1 : 0) + (heeftQ ? 1 : 0);
      verliezers += 3 - top3Aantal;
    }
  }
  return verliezers;
}

function berekenSpeelslagenVoorTroef(hand: Hand, troefkleur: Kleur): number {
  let slagen = 0;
  for (const kleur of ALLE_KLEUREN) {
    const kaarten = hand.filter((k) => k.kleur === kleur);
    const len = kaarten.length;
    if (len === 0) continue;

    const rangen = new Set(kaarten.map((k) => normalizeRang(k.rang)));
    const hasA = rangen.has(Rang.Aas);
    const hasK = rangen.has(Rang.Heer);
    const hasQ = rangen.has(Rang.Vrouw);
    const hasJ = rangen.has(Rang.Boer);
    const has10 = rangen.has(Rang.Tien);

    let kleurSlagen = 0;
    if (hasA && hasK && hasQ) kleurSlagen = 3;
    else if (hasA && hasK && hasJ) kleurSlagen = 2.5;
    else if (hasA && hasK) kleurSlagen = 2;
    else if (hasA && hasQ && hasJ) kleurSlagen = 2.5;
    else if (hasA && hasQ) kleurSlagen = 2;
    else if (hasK && hasQ && (hasJ || has10)) kleurSlagen = 2;
    else if (hasK && hasQ) kleurSlagen = 1;
    else if (hasA) kleurSlagen = 1;
    else if (hasK && len >= 2) kleurSlagen = 0.5;
    else if (hasQ && hasJ && len >= 3) kleurSlagen = 0.5;

    if (kleur === troefkleur && len > 3 && (hasA || hasK || hasQ || (hasJ && has10))) {
      kleurSlagen += len - 3;
    }

    slagen += kleurSlagen;
  }
  return slagen;
}

/**
 * Berekent de speelslagenkracht (playing tricks) van een hand met de langste (beste) kleur als troefkleur.
 */
export function berekenSpeelslagen(hand: Hand): number {
  if (hand.length === 0) return 0;

  const lengtes = berekenKleurlengtes(hand);
  const maxLengte = Math.max(...ALLE_KLEUREN.map((k) => lengtes[k]));
  let maxSlagen = 0;

  for (const kleur of ALLE_KLEUREN) {
    if (lengtes[kleur] === maxLengte) {
      const slagen = berekenSpeelslagenVoorTroef(hand, kleur);
      if (slagen > maxSlagen) {
        maxSlagen = slagen;
      }
    }
  }
  return maxSlagen;
}
