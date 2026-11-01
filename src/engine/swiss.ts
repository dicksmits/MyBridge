/**
 * Zwitsers Systeem (Swiss Pairing Engine).
 * Conform Sessie 20 specificatie en WBF Law 80A1 (Conditions of Contest).
 *
 * Pure functies voor:
 * 1. Ronde 1 willekeurige loting (CSPRNG via BigDeal compliant shuffle).
 * 2. Volgende ronden koppeling op actuele stand (VP en IMPs) met strikte no-rematch garantie.
 * 3. Reglementaire Bye-toewijzing bij oneven aantal deelnemers.
 */

import { getUnbiasedRandomInt } from './random';
import type { DeelnemerStand, WedstrijdKoppeling } from '../types/swiss';

/**
 * Shufflet een array via Fisher-Yates.
 * Maakt gebruik van de geïnjecteerde randomFn indien aanwezig, of CSPRNG (Web Crypto).
 * Input array wordt niet gemuteerd.
 */
function shuffleArray<T>(arr: readonly T[], randomFn?: () => number): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    let j: number;
    if (randomFn) {
      j = Math.floor(randomFn() * (i + 1));
      if (j > i) {
        j = i;
      }
    } else {
      j = Number(getUnbiasedRandomInt(BigInt(i + 1)));
    }
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Koppelt deelnemers recursief met backtracking om rematches te voorkomen
 * en de hoogst geplaatste deelnemers zoveel mogelijk aan elkaar te koppelen.
 */
function koppelDeelnemers(deelnemers: readonly DeelnemerStand[]): WedstrijdKoppeling[] | null {
  if (deelnemers.length === 0) {
    return [];
  }

  const p1 = deelnemers[0];
  for (let i = 1; i < deelnemers.length; i++) {
    const p2 = deelnemers[i];
    // Controleer of p1 en p2 al eerder tegen elkaar hebben gespeeld (no-rematch regel)
    const alGespeeld = p1.tegenstanders.includes(p2.id) || p2.tegenstanders.includes(p1.id);
    if (!alGespeeld) {
      const overig = deelnemers.filter((_, idx) => idx !== 0 && idx !== i);
      const subResult = koppelDeelnemers(overig);
      if (subResult !== null) {
        return [{ deelnemer1Id: p1.id, deelnemer2Id: p2.id }, ...subResult];
      }
    }
  }

  return null;
}

/**
 * Genereert de wedstrijden voor de eerste ronde op basis van willekeurige loting.
 *
 * @param deelnemersIds IDs van de deelnemers (minimaal 2).
 * @param randomFn Optionele random-functie voor deterministische tests.
 * @returns Array van WedstrijdKoppeling (bevroren).
 */
export function genereerEersteRonde(
  deelnemersIds: readonly string[],
  randomFn?: () => number
): readonly WedstrijdKoppeling[] {
  if (deelnemersIds.length < 2) {
    throw new RangeError('Minimaal 2 deelnemers vereist voor toernooi-indeling');
  }

  const geschud = shuffleArray(deelnemersIds, randomFn);
  const koppelingen: WedstrijdKoppeling[] = [];

  const aantalNormaleWedstrijden = Math.floor(geschud.length / 2);
  for (let i = 0; i < aantalNormaleWedstrijden; i++) {
    koppelingen.push({
      deelnemer1Id: geschud[i * 2],
      deelnemer2Id: geschud[i * 2 + 1],
    });
  }

  // Bij een oneven aantal ontvangt de laatste deelnemer een Bye
  if (geschud.length % 2 === 1) {
    koppelingen.push({
      deelnemer1Id: geschud[geschud.length - 1],
      deelnemer2Id: null,
    });
  }

  return Object.freeze(koppelingen);
}

/**
 * Genereert de wedstrijden voor een volgende ronde op basis van de actuele tussenstand.
 * Deelnemers worden gesorteerd op totaalVp (aflopend) en totaalImps (aflopend).
 * Rematches worden strikt uitgesloten met behulp van backtracking.
 * Bij een oneven aantal krijgt de laagste deelnemer zonder eerdere Bye een rustronde.
 *
 * @param stand Huidige stand van alle deelnemers (minimaal 2).
 * @returns Array van WedstrijdKoppeling (bevroren).
 */
export function genereerVolgendeRonde(
  stand: readonly DeelnemerStand[]
): readonly WedstrijdKoppeling[] {
  if (stand.length < 2) {
    throw new RangeError('Minimaal 2 deelnemers vereist voor toernooi-indeling');
  }

  // Sorteer kopie op stand: eerst totaalVp aflopend, dan totaalImps aflopend
  const gesorteerd = [...stand].sort((a, b) => {
    if (b.totaalVp !== a.totaalVp) {
      return b.totaalVp - a.totaalVp;
    }
    return b.totaalImps - a.totaalImps;
  });

  // Bij oneven aantal deelnemers: selecteer kandidaat voor Bye (laagste stand zonder eerdere Bye)
  if (gesorteerd.length % 2 === 1) {
    const byeKandidatenIndices: number[] = [];
    for (let i = gesorteerd.length - 1; i >= 0; i--) {
      if (!gesorteerd[i].heeftBye) {
        byeKandidatenIndices.push(i);
      }
    }

    if (byeKandidatenIndices.length === 0) {
      throw new Error('Geen geldige Swiss-indeling mogelijk: geen kandidaat voor Bye');
    }

    for (const byeIdx of byeKandidatenIndices) {
      const byeSpeler = gesorteerd[byeIdx];
      const teKoppelen = gesorteerd.filter((_, idx) => idx !== byeIdx);
      const matches = koppelDeelnemers(teKoppelen);
      if (matches !== null) {
        const resultaat: WedstrijdKoppeling[] = [
          ...matches,
          { deelnemer1Id: byeSpeler.id, deelnemer2Id: null },
        ];
        return Object.freeze(resultaat);
      }
    }

    throw new Error('Geen geldige Swiss-indeling mogelijk zonder rematches');
  }

  // Even aantal deelnemers
  const matches = koppelDeelnemers(gesorteerd);
  if (matches === null) {
    throw new Error('Geen geldige Swiss-indeling mogelijk zonder rematches');
  }

  return Object.freeze(matches);
}
