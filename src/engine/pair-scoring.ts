import { berekenMatchpoints } from './tournament';
import type {
  SpelResultaat,
  FrequentieRegel,
  SpelAnalyse,
  PaarEindStand,
} from '../types/pair-scoring';

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  Object.freeze(obj);
  for (const key of Object.keys(obj as object)) {
    const value = (obj as Record<string, unknown>)[key];
    if (value !== null && typeof value === 'object') {
      deepFreeze(value);
    }
  }
  return obj;
}

/**
 * Groepeert de resultaten per spel en berekent per spel de frequentiestaat conform WBF Law 78A.
 *
 * Law 78A (Matchpoint Scoring):
 * In matchpoint scoring on each board for each contestant whose score is:
 * (a) higher than another contestant's score, two units are awarded;
 * (b) equal to another contestant's score, one unit is awarded;
 * (c) lower than another contestant's score, zero units are awarded.
 *
 * De matchpoints voor het OW-paar zijn complementair:
 * maxMatchpoints = 2 * (N - 1), matchpointsOw = maxMatchpoints - matchpointsNs.
 *
 * @param resultaten Lijst van gespeelde spelresultaten over alle tafels en spellen
 * @returns Array met analyses per spel, gesorteerd op spelnummer (diep bevroren)
 * @throws {RangeError} Indien de resultatenlijst leeg is
 */
export function berekenSpelAnalyses(
  resultaten: readonly SpelResultaat[]
): readonly SpelAnalyse[] {
  if (resultaten.length === 0) {
    throw new RangeError('Resultatenlijst mag niet leeg zijn voor het berekenen van spelanalyses');
  }

  // Groepeer resultaten per spelnummer
  const spellenMap = new Map<number, SpelResultaat[]>();
  for (const r of resultaten) {
    const bestaand = spellenMap.get(r.spelNummer);
    if (bestaand) {
      bestaand.push(r);
    } else {
      spellenMap.set(r.spelNummer, [r]);
    }
  }

  // Sorteer op spelnummer oplopend
  const gesorteerdeSpelNummers = Array.from(spellenMap.keys()).sort((a, b) => a - b);

  const analyses: SpelAnalyse[] = [];

  for (const spelNummer of gesorteerdeSpelNummers) {
    const spelResultaten = spellenMap.get(spelNummer)!;
    const n = spelResultaten.length;
    // Law 78A: max matchpoints per spel is 2 * (N - 1)
    const maxMatchpoints = 2 * (n - 1);

    const scores = spelResultaten.map((r) => r.scoreNs);
    const mpUitslagen = berekenMatchpoints(scores);

    // Groepeer op unieke score
    interface ScoreGroep {
      scoreNs: number;
      nsParen: number[];
      owParen: number[];
      matchpointsNs: number;
      matchpointsOw: number;
    }
    const groepenMap = new Map<number, ScoreGroep>();

    for (let i = 0; i < n; i++) {
      const res = spelResultaten[i];
      const mpNs = mpUitslagen[i].matchpoints;
      const mpOw = maxMatchpoints - mpNs;

      const bestaandeGroep = groepenMap.get(res.scoreNs);
      if (bestaandeGroep) {
        bestaandeGroep.nsParen.push(res.nsPaar);
        bestaandeGroep.owParen.push(res.owPaar);
      } else {
        groepenMap.set(res.scoreNs, {
          scoreNs: res.scoreNs,
          nsParen: [res.nsPaar],
          owParen: [res.owPaar],
          matchpointsNs: mpNs,
          matchpointsOw: mpOw,
        });
      }
    }

    // Rangschik unieke scores van hoog naar laag
    const gesorteerdeScores = Array.from(groepenMap.keys()).sort((a, b) => b - a);

    const frequenties: FrequentieRegel[] = gesorteerdeScores.map((score) => {
      const groep = groepenMap.get(score)!;
      return {
        scoreNs: groep.scoreNs,
        frequentie: groep.nsParen.length,
        nsParen: [...groep.nsParen].sort((a, b) => a - b),
        owParen: [...groep.owParen].sort((a, b) => a - b),
        matchpointsNs: groep.matchpointsNs,
        matchpointsOw: groep.matchpointsOw,
      };
    });

    analyses.push({
      spelNummer,
      aantalTafels: n,
      maxMatchpoints,
      frequenties,
    });
  }

  return deepFreeze(analyses);
}

/**
 * Berekent de cumulatieve eindstand en rangschikking van alle deelnemende paren conform Law 78A.
 *
 * Voor elk paar:
 * - totaalMatchpoints: som van alle behaalde MP's over gespeelde spellen (zowel NS als OW)
 * - maxMatchpoints: som van maximaal te behalen MP's op gespeelde spellen
 * - percentage: (totaalMatchpoints / maxMatchpoints) * 100, afgerond op 2 decimalen
 * - ranglijstPositie: aflopend op percentage, bij gelijkspel gedeelde rang (standaard competitierangschikking)
 *
 * @param resultaten Lijst van alle gespeelde spelresultaten
 * @returns Array met cumulatieve standen per paar, gerangschikt van 1e naar laatste (diep bevroren)
 * @throws {RangeError} Indien de resultatenlijst leeg is
 */
export function berekenParenEindstand(
  resultaten: readonly SpelResultaat[]
): readonly PaarEindStand[] {
  if (resultaten.length === 0) {
    throw new RangeError('Resultatenlijst mag niet leeg zijn voor het berekenen van de paren-eindstand');
  }

  // Bereken analyses per spel (Law 78A matchpoints per tafel en score)
  const analyses = berekenSpelAnalyses(resultaten);

  // Map per spelnummer naar een lookup van scoreNs -> matchpoints
  const spelMpMap = new Map<number, { maxMatchpoints: number; scoreMpMap: Map<number, number> }>();
  for (const an of analyses) {
    const scoreMpMap = new Map<number, number>();
    for (const freq of an.frequenties) {
      scoreMpMap.set(freq.scoreNs, freq.matchpointsNs);
    }
    spelMpMap.set(an.spelNummer, {
      maxMatchpoints: an.maxMatchpoints,
      scoreMpMap,
    });
  }

  interface PaarCumulatief {
    paarNummer: number;
    totaalMatchpoints: number;
    maxMatchpoints: number;
  }

  const parenMap = new Map<number, PaarCumulatief>();

  function voegMpToe(paarNummer: number, behaaldeMp: number, maxMp: number) {
    const bestaand = parenMap.get(paarNummer);
    if (bestaand) {
      bestaand.totaalMatchpoints += behaaldeMp;
      bestaand.maxMatchpoints += maxMp;
    } else {
      parenMap.set(paarNummer, {
        paarNummer,
        totaalMatchpoints: behaaldeMp,
        maxMatchpoints: maxMp,
      });
    }
  }

  for (const r of resultaten) {
    const spelData = spelMpMap.get(r.spelNummer)!;
    const mpNs = spelData.scoreMpMap.get(r.scoreNs)!;
    // Law 78A: OW matchpoints zijn complementair ten opzichte van bord-maximum
    const mpOw = spelData.maxMatchpoints - mpNs;

    voegMpToe(r.nsPaar, mpNs, spelData.maxMatchpoints);
    voegMpToe(r.owPaar, mpOw, spelData.maxMatchpoints);
  }

  // Converteer naar PaarEindStand met percentages
  const ongeordend: PaarEindStand[] = Array.from(parenMap.values()).map((p) => {
    const percentage =
      p.maxMatchpoints > 0
        ? Math.round((p.totaalMatchpoints / p.maxMatchpoints) * 10000) / 100
        : 0;
    return {
      paarNummer: p.paarNummer,
      totaalMatchpoints: p.totaalMatchpoints,
      maxMatchpoints: p.maxMatchpoints,
      percentage,
      ranglijstPositie: 1, // wordt hieronder ingevuld
    };
  });

  // Sorteren:
  // 1. Percentage aflopend
  // 2. Totaal matchpoints aflopend
  // 3. Paarnummer oplopend (deterministische stabiliteit)
  ongeordend.sort((a, b) => {
    if (b.percentage !== a.percentage) {
      return b.percentage - a.percentage;
    }
    if (b.totaalMatchpoints !== a.totaalMatchpoints) {
      return b.totaalMatchpoints - a.totaalMatchpoints;
    }
    return a.paarNummer - b.paarNummer;
  });

  // Ken rangnummers toe volgens de officiële standaard competitierangschikking (1, 2, 2, 4...)
  const geordend: PaarEindStand[] = [];
  for (let i = 0; i < ongeordend.length; i++) {
    const current = ongeordend[i];
    let rang = i + 1;
    if (i > 0) {
      const prev = geordend[i - 1];
      if (
        prev.percentage === current.percentage &&
        prev.totaalMatchpoints === current.totaalMatchpoints &&
        prev.maxMatchpoints === current.maxMatchpoints
      ) {
        rang = prev.ranglijstPositie;
      }
    }
    geordend.push({
      ...current,
      ranglijstPositie: rang,
    });
  }

  return deepFreeze(geordend);
}
