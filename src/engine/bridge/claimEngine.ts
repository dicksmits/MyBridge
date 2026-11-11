/**
 * WBF Laws of Duplicate Bridge 2017 — Claim & Concession Engine
 *
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * // Law 69 (Concession of Tricks): A concession is an agreement to give remaining tricks to opponents.
 * // Law 70 (Contested Claim): Contested claims are adjudicated objectively by the DDS tournament director.
 * // Law 71 (Concession Cancelled): Concessions made under clear misconception can be cancelled.
 */

import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';

export interface ClaimVerzoek {
  claimendeSpeler: Speler; // 'north' | 'south' | 'east' | 'west'
  geclaimdeSlagen: number; // Aantal geclaimde resterende slagen (0 t/m R)
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie; // 'schoppen' | 'harten' | 'ruiten' | 'klaveren' | 'sans_atout'
  aanZet: Speler;
  resterendeHanden: Deal;
}

export interface ClaimEvaluatieResultaat {
  isGoedgekeurd: boolean;
  claimendeSpeler: Speler;
  geclaimdeSlagen: number;
  geaccepteerdeSlagen: number;
  ddsGarandeertSlagen: number;
  toelichting: string;
  reden: 'watertight_claim' | 'insufficient_tricks' | 'concession_accepted';
  eindSlagenNs: number;
  eindSlagenEw: number;
}

const RANG_WAARDE: Record<Rang, number> = {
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

const VOLGENDE_SPELER_MAP: Record<Speler, Speler> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

function isNsSpeler(speler: Speler): boolean {
  return speler === 'north' || speler === 'south';
}

function bepaalSlagWinnaarLocal(
  slag: { speler: Speler; kaart: Kaart }[],
  troef: Denominatie
): Speler {
  const voorgespeeldeKleur = slag[0].kaart.kleur;
  let beste = slag[0];

  for (let i = 1; i < slag.length; i++) {
    const kandidaat = slag[i];
    const besteIsTroef = troef !== 'sans_atout' && beste.kaart.kleur === troef;
    const kandidaatIsTroef = troef !== 'sans_atout' && kandidaat.kaart.kleur === troef;

    if (kandidaatIsTroef && !besteIsTroef) {
      beste = kandidaat;
    } else if (kandidaatIsTroef && besteIsTroef) {
      if (RANG_WAARDE[kandidaat.kaart.rang] > RANG_WAARDE[beste.kaart.rang]) {
        beste = kandidaat;
      }
    } else if (!besteIsTroef && kandidaat.kaart.kleur === voorgespeeldeKleur) {
      if (RANG_WAARDE[kandidaat.kaart.rang] > RANG_WAARDE[beste.kaart.rang]) {
        beste = kandidaat;
      }
    }
  }

  return beste.speler;
}

function geefLegaleKaartenLocal(hand: Kaart[], voorgespeeldeKleur?: Kleur): Kaart[] {
  if (!voorgespeeldeKleur) return hand;
  const bekennend = hand.filter((k) => k.kleur === voorgespeeldeKleur);
  return bekennend.length > 0 ? bekennend : hand;
}

/**
 * Exacte Double Dummy Solver met Alpha-Beta Pruning voor R resterende slagen.
 * Berekent het exacte aantal resterende slagen dat Noord-Zuid kan garanderen.
 */
export function berekenExacteDoubleDummySlagen(
  handen: Deal,
  troef: Denominatie,
  aanZet: Speler
): number {
  function solve(
    curHanden: Record<Speler, Kaart[]>,
    curAanZet: Speler,
    curSlag: { speler: Speler; kaart: Kaart }[],
    alpha: number,
    beta: number
  ): number {
    if (curSlag.length === 4) {
      const winnaar = bepaalSlagWinnaarLocal(curSlag, troef);
      const nsPunt = isNsSpeler(winnaar) ? 1 : 0;
      const isLeeg = curHanden.north.length === 0;

      if (isLeeg) {
        return nsPunt;
      }

      return nsPunt + solve(curHanden, winnaar, [], alpha - nsPunt, beta - nsPunt);
    }

    const voorgespeeldeKleur = curSlag.length > 0 ? curSlag[0].kaart.kleur : undefined;
    const hand = curHanden[curAanZet] ?? [];
    const legaleKaarten = geefLegaleKaartenLocal(hand, voorgespeeldeKleur);

    if (legaleKaarten.length === 0) {
      return 0;
    }

    const isNs = isNsSpeler(curAanZet);

    if (isNs) {
      let maxVal = alpha;
      for (const k of legaleKaarten) {
        const nextHanden = {
          north: curHanden.north === hand ? hand.filter((c) => c !== k) : curHanden.north,
          east: curHanden.east === hand ? hand.filter((c) => c !== k) : curHanden.east,
          south: curHanden.south === hand ? hand.filter((c) => c !== k) : curHanden.south,
          west: curHanden.west === hand ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          maxVal,
          beta
        );
        if (val > maxVal) maxVal = val;
        if (maxVal >= beta) break;
      }
      return maxVal;
    } else {
      let minVal = beta;
      for (const k of legaleKaarten) {
        const nextHanden = {
          north: curHanden.north === hand ? hand.filter((c) => c !== k) : curHanden.north,
          east: curHanden.east === hand ? hand.filter((c) => c !== k) : curHanden.east,
          south: curHanden.south === hand ? hand.filter((c) => c !== k) : curHanden.south,
          west: curHanden.west === hand ? hand.filter((c) => c !== k) : curHanden.west,
        };
        const val = solve(
          nextHanden,
          VOLGENDE_SPELER_MAP[curAanZet],
          [...curSlag, { speler: curAanZet, kaart: k }],
          alpha,
          minVal
        );
        if (val < minVal) minVal = val;
        if (minVal <= alpha) break;
      }
      return minVal;
    }
  }

  const R = (handen.north ?? []).length;
  return solve(handen, aanZet, [], -1, R + 1);
}

/**
 * Berekent het aantal gegarandeerde slagen voor 'NS' of 'EW' op een partiële deal.
 */
export function berekenGarandeerdeSlagen(
  resterendeHanden: Deal,
  troef: Denominatie,
  claimendePartij: 'NS' | 'EW',
  aanZet: Speler = 'north'
): number {
  const R = (resterendeHanden.north ?? []).length;
  if (R === 0) return 0;

  const ddsNsSlagen = berekenExacteDoubleDummySlagen(resterendeHanden, troef, aanZet);
  return claimendePartij === 'NS' ? ddsNsSlagen : R - ddsNsSlagen;
}

/**
 * Adjudiceert een claim/concessie verzoek conform WBF Law 68-71.
 */
export function evalueerClaim(verzoek: ClaimVerzoek): ClaimEvaluatieResultaat {
  const {
    claimendeSpeler,
    geclaimdeSlagen,
    reedsBehaaldeSlagen,
    troef,
    aanZet,
    resterendeHanden,
  } = verzoek;

  const isNs = isNsSpeler(claimendeSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';
  const R = (resterendeHanden[claimendeSpeler] ?? []).length;

  // Law 69: Concession of Tricks
  if (geclaimdeSlagen <= 0) {
    const eindNs = isNs ? reedsBehaaldeSlagen.ns : reedsBehaaldeSlagen.ns + R;
    const eindEw = isNs ? reedsBehaaldeSlagen.ew + R : reedsBehaaldeSlagen.ew;
    return {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen: 0,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen: 0,
      toelichting: `Concessie geaccepteerd (Law 69): Speler ${claimendeSpeler.toUpperCase()} staat alle resterende ${R} slagen af aan de tegenpartij.`,
      reden: 'concession_accepted',
      eindSlagenNs: eindNs,
      eindSlagenEw: eindEw,
    };
  }

  const ddsGarandeertSlagen = berekenGarandeerdeSlagen(resterendeHanden, troef, claimendePartij, aanZet);

  if (geclaimdeSlagen <= ddsGarandeertSlagen) {
    // Law 68A & Law 70: Waterdichte claim
    const geaccepteerdeSlagen = geclaimdeSlagen;
    const nsBonus = isNs ? geaccepteerdeSlagen : R - geaccepteerdeSlagen;
    const ewBonus = isNs ? R - geaccepteerdeSlagen : geaccepteerdeSlagen;

    return {
      isGoedgekeurd: true,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen,
      ddsGarandeertSlagen,
      toelichting: `Claim goedgekeurd (Law 68A/70): DDS-adjudicator bevestigt dat ${claimendePartij} gegarandeerd minstens ${geclaimdeSlagen} van de ${R} resterende slagen haalt.`,
      reden: 'watertight_claim',
      eindSlagenNs: reedsBehaaldeSlagen.ns + nsBonus,
      eindSlagenEw: reedsBehaaldeSlagen.ew + ewBonus,
    };
  } else {
    // Law 70: Contested claim - insufficient tricks
    return {
      isGoedgekeurd: false,
      claimendeSpeler,
      geclaimdeSlagen,
      geaccepteerdeSlagen: 0,
      ddsGarandeertSlagen,
      toelichting: `Claim afgewezen (Law 70): DDS-adjudicator stelt vast dat de verdediging onder optimale tegenweer nog minstens ${R - ddsGarandeertSlagen} slagen kan incasseren (${claimendePartij} haalt max ${ddsGarandeertSlagen} slagen).`,
      reden: 'insufficient_tricks',
      eindSlagenNs: reedsBehaaldeSlagen.ns,
      eindSlagenEw: reedsBehaaldeSlagen.ew,
    };
  }
}

/**
 * Controleert of een robot-speler op een bepaald moment een automatische claim of concessie kan indienen.
 */
export function detecteerRobotClaim(opties: {
  robotSpeler: Speler;
  reedsBehaaldeSlagen: { ns: number; ew: number };
  troef: Denominatie;
  aanZet: Speler;
  resterendeHanden: Deal;
}): ClaimVerzoek | null {
  const { robotSpeler, reedsBehaaldeSlagen, troef, aanZet, resterendeHanden } = opties;
  const isNs = isNsSpeler(robotSpeler);
  const claimendePartij = isNs ? 'NS' : 'EW';
  const R = (resterendeHanden[robotSpeler] ?? []).length;

  if (R <= 0) return null;

  const ddsGarandeertSlagen = berekenGarandeerdeSlagen(resterendeHanden, troef, claimendePartij, aanZet);

  // 1) Robot-zijde wint 100% van de R resterende slagen
  if (ddsGarandeertSlagen === R) {
    return {
      claimendeSpeler: robotSpeler,
      geclaimdeSlagen: R,
      reedsBehaaldeSlagen,
      troef,
      aanZet,
      resterendeHanden,
    };
  }

  // 2) Robot-zijde wint 0 van de R resterende slagen (concessie) bij R >= 2
  if (ddsGarandeertSlagen === 0 && R >= 2) {
    return {
      claimendeSpeler: robotSpeler,
      geclaimdeSlagen: 0,
      reedsBehaaldeSlagen,
      troef,
      aanZet,
      resterendeHanden,
    };
  }

  return null;
}

/**
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * Berekent het aantal resterende slagen in het spel op basis van reeds voltooide slagen.
 * @param reedsGespeeldeSlagen Aantal reeds voltooide slagen (0 t/m 13) of slagenstand { nz, ow }.
 * @returns Aantal resterende slagen (0 t/m 13).
 */
export function berekenResterendeSlagen(
  reedsGespeeldeSlagen: number | { nz: number; ow: number }
): number {
  const gespeeld =
    typeof reedsGespeeldeSlagen === 'number'
      ? reedsGespeeldeSlagen
      : reedsGespeeldeSlagen.nz + reedsGespeeldeSlagen.ow;
  return Math.max(0, Math.min(13, 13 - gespeeld));
}
