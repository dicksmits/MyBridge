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

import { DeelnemerScore, CrossImpUitslag, ButlerBordUitslag } from '../types/team-scoring';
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

/**
 * Rondt een getal af op een veelvoud van 10 conform NBB Butler-scoring.
 * Halverwege (.5 of -.5) wordt altijd naar nul toe afgerond:
 * 335 -> 330, -335 -> -330 (garandeert datum_OW = -datum_NZ).
 */
function rondAfOpTiental(x: number): number {
  const q = x / 10;
  const afgekapt = Math.trunc(q);
  const rest = q - afgekapt;

  if (rest === 0.5 || rest === -0.5) {
    return afgekapt * 10; // halverwege → naar de nul toe
  }

  return Math.round(q) * 10;
}

/**
 * Bepaalt het aantal scores dat per zijde (laagste en hoogste) moet worden getrimd.
 * Conform NBB-cursus wedstrijdleider / NBBR standaard (10% aan elke kant, naar boven afgerond).
 * Bij N <= 5 is het aantal getrimde scores 0.
 */
function bepaalAantalGetrimd(n: number): number {
  if (n <= 5) {
    return 0;
  }
  if (n <= 10) {
    return 1;
  }
  if (n <= 20) {
    return 2;
  }
  if (n <= 30) {
    return 3;
  }
  if (n <= 40) {
    return 4;
  }
  return Math.ceil(n / 10);
}

/**
 * Berekent het gewogen gemiddelde voor N = 4 of N = 5 gesorteerde scores.
 * De twee buitenste scores wegen 0.5, de binnenste scores wegen vol (1.0).
 * N = 4: deler 3.0
 * N = 5: deler 4.0
 */
function berekenGewogenGemiddelde(gesorteerd: readonly number[]): number {
  let totaal = 0;
  let gewicht = 0;

  for (let i = 0; i < gesorteerd.length; i++) {
    const isBuitenste = i === 0 || i === gesorteerd.length - 1;
    const w = isBuitenste ? 0.5 : 1;
    totaal += gesorteerd[i] * w;
    gewicht += w;
  }

  return totaal / gewicht;
}

/**
 * Berekent de mediaan van een gesorteerde reeks getallen.
 */
function berekenMediaan(gesorteerd: readonly number[]): number {
  const L = gesorteerd.length;
  if (L % 2 === 1) {
    return gesorteerd[Math.floor(L / 2)];
  }
  return (gesorteerd[L / 2 - 1] + gesorteerd[L / 2]) / 2;
}

/**
 * Berekent de Butler-uitslag (datumscore-variant) over één bord conform NBB-methode.
 *
 * Grondslag:
 * // Law 78D (Conditions of Contest) — grondslag voor afwijkende scoringsmethoden
 * // NBBR — NBB rekenprogramma (Weko-richtlijn)
 *
 * Pure functie: muteert de invoerarray niet.
 *
 * @param scores Reeks NZ-scores van alle tafels
 * @returns ButlerBordUitslag met datum (afgerond op tiental), aantalScores, aantalGetrimd en imps per score
 * @throws {RangeError} Indien N < 3 of als een score geen geheel getal is (B10)
 */
export function berekenButlerPerBord(scores: readonly number[]): ButlerBordUitslag {
  const N = scores.length;

  if (N < 3) {
    throw new RangeError(`Butler-scoring vereist minimaal 3 scores (N >= 3), ontvangen: ${N}`);
  }

  for (let i = 0; i < N; i++) {
    const s = scores[i];
    if (typeof s !== 'number' || !Number.isInteger(s)) {
      throw new RangeError(`Score op index ${i} moet een geheel getal zijn: ${s}`);
    }
  }

  const gesorteerd = [...scores].sort((a, b) => a - b);
  let centrumVóórAfronding: number;
  let aantalGetrimd = 0;

  if (N === 3) {
    // N = 3: mediaan van alle drie, geen trimming
    centrumVóórAfronding = gesorteerd[1];
    aantalGetrimd = 0;
  } else if (N === 4 || N === 5) {
    // N = 4 of 5: gewogen gemiddelde (buitenste wegen half)
    centrumVóórAfronding = berekenGewogenGemiddelde(gesorteerd);
    aantalGetrimd = 0;
  } else {
    // N >= 6: mediaan na trimming volgens tabel
    aantalGetrimd = bepaalAantalGetrimd(N);
    const overgebleven = gesorteerd.slice(aantalGetrimd, N - aantalGetrimd);
    centrumVóórAfronding = berekenMediaan(overgebleven);
  }

  const datum = normalizeZero(rondAfOpTiental(centrumVóórAfronding));
  const imps = scores.map((s) => normalizeZero(impVerschil(s, datum)));

  return {
    datum,
    aantalScores: N,
    aantalGetrimd,
    imps,
  };
}

