/**
 * Multi-bord aggregatie (wedstrijd-sommatie).
 *
 * Grondslag:
 * // Law 78D (Conditions of Contest) — aggregatie van bordresultaten tot wedstrijduitslag
 *
 * Sommeert reeds berekende IMP's per bord tot één totale wedstrijduitslag per team.
 */

import { BordImps, WedstrijdResultaat } from '../types/wedstrijd-scoring';

/**
 * Berekent de totale wedstrijduitslag door de IMP-scores over alle gespeelde borden te sommeren.
 *
 * Pure functie: muteert de invoerarray niet.
 *
 * @param borden Reeks bordresultaten met bordId, teamA, teamB, impA en impB
 * @returns WedstrijdResultaat met totalImps per team, verschilImps en aantalBorden
 * @throws {Error} Indien een dubbele bordId wordt aangetroffen ("Dubbel bord: ...")
 */
export function berekenWedstrijduitslag(borden: readonly BordImps[]): WedstrijdResultaat {
  const N = borden.length;

  if (N === 0) {
    return {
      teamA: { naam: '', totalImps: 0 },
      teamB: { naam: '', totalImps: 0 },
      verschilImps: 0,
      aantalBorden: 0,
    };
  }

  const gezienBordIds = new Set<string>();
  let teamAName: string | null = null;
  let teamBName: string | null = null;

  let totalImpsA = 0;
  let totalImpsB = 0;

  for (let i = 0; i < N; i++) {
    const bord = borden[i];

    // Validatie op dubbele bord-ID
    if (gezienBordIds.has(bord.bordId)) {
      throw new Error(`Dubbel bord: ${bord.bordId}`);
    }
    gezienBordIds.add(bord.bordId);

    // Eerste naam wint (canoniek)
    if (teamAName === null || teamBName === null) {
      teamAName = bord.teamA;
      teamBName = bord.teamB;
    } else {
      // Controleer of de tegenstanders consistent zijn
      const matchNormal =
        bord.teamA.toLowerCase() === teamAName.toLowerCase() &&
        bord.teamB.toLowerCase() === teamBName.toLowerCase();

      const matchOmgekeerd =
        bord.teamA.toLowerCase() === teamBName.toLowerCase() &&
        bord.teamB.toLowerCase() === teamAName.toLowerCase();

      if (!matchNormal && !matchOmgekeerd) {
        throw new Error(
          `Ongeldige wedstrijd: andere tegenstander gevonden. Verwacht ${teamAName} vs ${teamBName}, maar kreeg ${bord.teamA} vs ${bord.teamB}.`
        );
      }

      // Eventueel warning als de namen omgedraaid zijn (zit-variantie)
      if (matchOmgekeerd) {
        console.warn(
          `Zit-omkering detected: ${bord.teamA} vs ${bord.teamB} (verwacht ${teamAName} vs ${teamBName}).`
        );
      }

      // Log inconsistenties bij naamspelling (eerste naam blijft behouden)
      if (matchNormal) {
        if (teamAName !== bord.teamA) {
          console.warn(
            `Team-naam inconsistentie voor team A: "${teamAName}" vs "${bord.teamA}". Gebruikt eerste naam.`
          );
        }
        if (teamBName !== bord.teamB) {
          console.warn(
            `Team-naam inconsistentie voor team B: "${teamBName}" vs "${bord.teamB}". Gebruikt eerste naam.`
          );
        }
      } else if (matchOmgekeerd) {
        if (teamBName !== bord.teamA) {
          console.warn(
            `Team-naam inconsistentie voor team B: "${teamBName}" vs "${bord.teamA}". Gebruikt eerste naam.`
          );
        }
        if (teamAName !== bord.teamB) {
          console.warn(
            `Team-naam inconsistentie voor team A: "${teamAName}" vs "${bord.teamB}". Gebruikt eerste naam.`
          );
        }
      }
    }

    // Controle op asymmetrische IMP-scores
    if (bord.impA !== -bord.impB) {
      console.warn(
        `Waarschuwing: asymmetrische IMP-score op bord "${bord.bordId}": impA=${bord.impA}, impB=${bord.impB}`
      );
    }

    // Sommatie (rekening houdend met eventuele zit-omkering)
    const isOmgekeerd =
      teamAName !== null &&
      teamBName !== null &&
      bord.teamA.toLowerCase() === teamBName.toLowerCase() &&
      bord.teamB.toLowerCase() === teamAName.toLowerCase();

    if (isOmgekeerd) {
      totalImpsA += bord.impB;
      totalImpsB += bord.impA;
    } else {
      totalImpsA += bord.impA;
      totalImpsB += bord.impB;
    }
  }

  const verschilImps = totalImpsA - totalImpsB;

  return {
    teamA: { naam: teamAName!, totalImps: totalImpsA },
    teamB: { naam: teamBName!, totalImps: totalImpsB },
    verschilImps,
    aantalBorden: N,
  };
}
