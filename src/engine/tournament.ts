/**
 * Toernooiscoring conform WBF Laws of Duplicate Bridge 2017.
 * Law 78: Methods of Scoring and Conditions of Contest.
 */

import { MatchpointUitslag } from '../types/tournament';

// Law 78B (International Matchpoint Scoring): The difference in points shall be converted into
// International Matchpoints according to the schedule in the Laws of Duplicate Bridge.
// Drempeltabel met bovengrenzen van de puntenverschil-intervallen voor 0 t/m 23 IMPs.
export const IMP_DREMPELS: readonly number[] = [
  10, 40, 80, 120, 160, 210, 260, 310, 360, 420, 490, 590,
  740, 890, 1090, 1290, 1490, 1740, 1990, 2240, 2490, 2990, 3490, 3990
] as const;

/**
 * Converteert een niet-negatief puntenverschil naar International Match Points (IMPs)
 * conform WBF Law 78B (International Matchpoint Scoring).
 *
 * @param verschil Het niet-negatieve absolute puntenverschil
 * @returns Het aantal IMPs (0 t/m 24)
 * @throws {RangeError} Indien verschil < 0
 */
export function puntenNaarImp(verschil: number): number {
  // Law 78B (International Matchpoint Scoring): schedule conversion
  if (verschil < 0) {
    throw new RangeError(`Puntenverschil mag niet negatief zijn: ${verschil}`);
  }

  for (let i = 0; i < IMP_DREMPELS.length; i++) {
    if (verschil <= IMP_DREMPELS[i]) {
      return i;
    }
  }

  // Verschillen van 3991 of meer leveren de maximale schaalwaarde van 24 IMPs op
  return 24;
}

/**
 * Berekent het gesigneerde IMP-resultaat tussen twee scores conform WBF Law 78B.
 *
 * @param eerste De score van de eerste partij/tafel
 * @param tweede De score van de tweede partij/tafel
 * @returns Positieve IMPs als eerste > tweede, negatief indien eerste < tweede, 0 bij gelijkspel.
 */
export function impVerschil(eerste: number, tweede: number): number {
  // Law 78B (International Matchpoint Scoring): comparison between two scores
  const diff = eerste - tweede;
  if (diff === 0) {
    return 0;
  }
  if (diff > 0) {
    return puntenNaarImp(diff);
  }
  const imp = puntenNaarImp(-diff);
  return imp === 0 ? 0 : -imp;
}

/**
 * Berekent de matchpoints en percentages voor een reeks scores conform WBF Law 78A.
 *
 * Law 78A (Matchpoint Scoring):
 * In matchpoint scoring on each board for each contestant whose score is:
 * (a) higher than another contestant's score, two units are awarded;
 * (b) equal to another contestant's score, one unit is awarded;
 * (c) lower than another contestant's score, zero units are awarded.
 *
 * @param scores Reeks scores over dezelfde deal in het toernooiveld
 * @returns Array met MatchpointUitslag objecten in de exacte volgorde van de invoer
 * @throws {RangeError} Indien de scores-array leeg is
 */
export function berekenMatchpoints(scores: readonly number[]): MatchpointUitslag[] {
  // Law 78A (Matchpoint Scoring): validation
  if (scores.length === 0) {
    throw new RangeError('Scores-array mag niet leeg zijn bij matchpoint-berekening');
  }

  const n = scores.length;
  // Law 78A: maximaal aantal matchpoints is 2 * (N - 1)
  const maxMatchpoints = 2 * (n - 1);

  return scores.map((score, i) => {
    let matchpoints = 0;
    let scoresHoger = 0;

    for (let j = 0; j < n; j++) {
      if (i === j) {
        continue;
      }
      const andereScore = scores[j];
      if (score > andereScore) {
        // Law 78A(a): higher than another contestant's score, two units
        matchpoints += 2;
      } else if (score === andereScore) {
        // Law 78A(b): equal to another contestant's score, one unit
        matchpoints += 1;
      } else {
        // Law 78A(c): lower than another contestant's score, zero units
        scoresHoger += 1;
      }
    }

    // Randgeval: als N = 1 is maxMatchpoints 0; percentage is gedefinieerd als 0% ter voorkoming van NaN
    const percentage = maxMatchpoints > 0 ? (matchpoints / maxMatchpoints) * 100 : 0;

    return {
      score,
      matchpoints,
      maxMatchpoints,
      percentage,
      positie: scoresHoger
    };
  });
}

/**
 * Converteert een PBN [Score] string (bijv. "NS 650", "NS -450", "EW 450", "400", "Pass")
 * naar een numerieke score vanuit het perspectief van Noord-Zuid (NS).
 *
 * @param scoreString De PBN score tagwaarde
 * @returns Numerieke score voor NS
 * @throws {Error} Indien de score-string niet herkenbaar is conform B10
 */
export function parseScoreString(scoreString: string): number {
  const trimmed = scoreString.trim();
  if (!trimmed || trimmed.toLowerCase() === 'pass') {
    return 0;
  }

  // Check op NS prefix: "NS 650", "NS -450", "NS +550"
  const nsMatch = /^NS\s*([+-]?\d+)$/i.exec(trimmed);
  if (nsMatch) {
    const val = parseInt(nsMatch[1], 10);
    return Object.is(val, -0) ? 0 : val;
  }

  // Check op EW prefix: "EW 450" (-450 NS), "EW -450" (+450 NS)
  const ewMatch = /^EW\s*([+-]?\d+)$/i.exec(trimmed);
  if (ewMatch) {
    const rawVal = parseInt(ewMatch[1], 10);
    const val = -rawVal;
    return Object.is(val, -0) ? 0 : val;
  }

  // Direct getal (bijv. "400", "+550" of "-110")
  const numMatch = /^([+-]?\d+)$/.exec(trimmed);
  if (numMatch) {
    const val = parseInt(numMatch[1], 10);
    return Object.is(val, -0) ? 0 : val;
  }

  throw new Error(`Ongeldig score-formaat: "${scoreString}"`);
}

