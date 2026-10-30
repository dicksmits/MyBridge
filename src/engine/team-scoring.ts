/**
 * Cross-IMP scoring per bord.
 *
 * Grondslag:
 * // Law 78B (International Matchpoint Scoring) — IMP-conversieschaal
 * // Law 78D (Conditions of Contest) — grondslag voor afwijkende scoringsmethoden
 *
 * De Cross-IMP toernooimethode is geen direct WBF-wetsartikel, maar een toernooimethode onder 78D:
 * "each pair's score is 'imp'd' against every other pair"
 * Bron: Cambridge Bridge Club / Bridge Winners
 */

import { DeelnemerScore, CrossImpUitslag } from '../types/team-scoring';
import { impVerschil } from './tournament';

/**
 * Rondt een getal af op exact 2 decimalen met Number.EPSILON om floating point precisiefouten te minimaliseren.
 */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Normaliseert -0 naar +0 om weergave-inconsistenties te voorkomen.
 */
function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

/**
 * Berekent de Cross-IMP uitslag voor een enkel bord over een reeks deelnemerscores.
 *
 * Pure functie: muteert de invoer niet.
 * Invoervolgorde = uitvoervolgorde.
 *
 * @param scores Reeks scores vanuit eigen perspectief per deelnemer
 * @returns Reeks met totaalImp, crossImp en aantalVergelijkingen per deelnemer
 * @throws {RangeError} Indien scores leeg is of als een score geen geheel getal is
 * @throws {Error} Indien een deelnemer-id leeg of duplicaat is
 */
export function berekenCrossImpPerBord(scores: readonly DeelnemerScore[]): CrossImpUitslag[] {
  const N = scores.length;

  if (N === 0) {
    throw new RangeError('Scores array mag niet leeg zijn (N >= 1 vereist)');
  }

  // Validatie: deelnemers uniek en niet leeg, scores gehele getallen (B10)
  const uniekeDeelnemers = new Set<string>();

  for (let i = 0; i < N; i++) {
    const item = scores[i];

    if (!item.deelnemer || item.deelnemer.trim().length === 0) {
      throw new Error(`Deelnemer identificatie op index ${i} mag niet leeg zijn`);
    }

    if (uniekeDeelnemers.has(item.deelnemer)) {
      throw new Error(`Duplicaat deelnemer aangetroffen: "${item.deelnemer}"`);
    }
    uniekeDeelnemers.add(item.deelnemer);

    if (typeof item.score !== 'number' || !Number.isInteger(item.score)) {
      throw new RangeError(`Score voor deelnemer "${item.deelnemer}" moet een geheel getal zijn: ${item.score}`);
    }
  }

  // Randgeval N = 1: geen vergelijkingen mogelijk
  if (N === 1) {
    return [
      {
        deelnemer: scores[0].deelnemer,
        totaalImp: 0,
        crossImp: 0,
        aantalVergelijkingen: 0,
      },
    ];
  }

  const uitslagen: CrossImpUitslag[] = new Array(N);
  const aantalVergelijkingen = N - 1;

  for (let i = 0; i < N; i++) {
    let somImp = 0;
    const scoreI = scores[i].score;

    for (let j = 0; j < N; j++) {
      if (i !== j) {
        // Law 78B vergelijking tussen twee scores
        somImp += impVerschil(scoreI, scores[j].score);
      }
    }

    const gemiddelde = somImp / aantalVergelijkingen;

    uitslagen[i] = {
      deelnemer: scores[i].deelnemer,
      totaalImp: normalizeZero(somImp),
      crossImp: normalizeZero(round2(gemiddelde)),
      aantalVergelijkingen,
    };
  }

  return uitslagen;
}
