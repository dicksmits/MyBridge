/**
 * Multi-bord aggregatie (wedstrijd-sommatie).
 *
 * Grondslag:
 * // Law 78D (Conditions of Contest) — aggregatie van bordresultaten tot wedstrijduitslag
 *
 * Sommeert reeds berekende IMP's per bord tot één totale wedstrijduitslag per team.
 */

import { BordImps, WedstrijdResultaat, VpUitslag } from '../types/wedstrijd-scoring';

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

interface VpBand {
  readonly min: number;
  readonly max: number;
}

/**
 * NBB discrete VP-tabel (september 2013 + kolom 30-32 uit NBB archieven conform VP-tabel.xlsx).
 * Rijen: 10-10 t/m 20-0 (11 rijen)
 * Kolommen: 6, 7, 8, 9-10, 11-12, 13-14, 15-17, 18-21, 22-25, 26-29, 30-32 (11 kolommen)
 */
const NBB_VP_TABEL: readonly (readonly VpBand[])[] = [
  /* 10-10 */ [ {min:0, max:0}, {min:0, max:0}, {min:0, max:0}, {min:0, max:1}, {min:0, max:1}, {min:0, max:1}, {min:0, max:1}, {min:0, max:1}, {min:0, max:1}, {min:0, max:1}, {min:0, max:2} ],
  /* 11-9  */ [ {min:1, max:2}, {min:1, max:2}, {min:1, max:3}, {min:1, max:3}, {min:2, max:4}, {min:2, max:4}, {min:2, max:4}, {min:2, max:5}, {min:2, max:5}, {min:2, max:6}, {min:3, max:7} ],
  /* 12-8  */ [ {min:3, max:4}, {min:3, max:5}, {min:4, max:6}, {min:4, max:6}, {min:5, max:7}, {min:5, max:8}, {min:5, max:8}, {min:6, max:9}, {min:6, max:10}, {min:7, max:11}, {min:8, max:12} ],
  /* 13-7  */ [ {min:5, max:7}, {min:6, max:8}, {min:6, max:8}, {min:7, max:9}, {min:8, max:11}, {min:9, max:12}, {min:9, max:12}, {min:10, max:14}, {min:11, max:15}, {min:12, max:17}, {min:13, max:18} ],
  /* 14-6  */ [ {min:8, max:10}, {min:9, max:11}, {min:10, max:12}, {min:10, max:13}, {min:12, max:15}, {min:13, max:16}, {min:13, max:17}, {min:15, max:19}, {min:16, max:21}, {min:18, max:23}, {min:19, max:24} ],
  /* 15-5  */ [ {min:11, max:13}, {min:12, max:14}, {min:13, max:16}, {min:14, max:17}, {min:16, max:19}, {min:17, max:21}, {min:18, max:22}, {min:20, max:25}, {min:22, max:27}, {min:24, max:29}, {min:25, max:32} ],
  /* 16-4  */ [ {min:14, max:17}, {min:15, max:18}, {min:17, max:20}, {min:18, max:22}, {min:20, max:24}, {min:22, max:26}, {min:23, max:28}, {min:26, max:31}, {min:28, max:34}, {min:30, max:37}, {min:33, max:40} ],
  /* 17-3  */ [ {min:18, max:21}, {min:19, max:23}, {min:21, max:25}, {min:23, max:27}, {min:25, max:30}, {min:27, max:33}, {min:29, max:35}, {min:32, max:39}, {min:35, max:43}, {min:38, max:46}, {min:41, max:50} ],
  /* 18-2  */ [ {min:22, max:26}, {min:24, max:28}, {min:26, max:30}, {min:28, max:34}, {min:31, max:37}, {min:34, max:40}, {min:36, max:43}, {min:40, max:48}, {min:44, max:53}, {min:47, max:57}, {min:51, max:61} ],
  /* 19-1  */ [ {min:27, max:32}, {min:29, max:35}, {min:31, max:38}, {min:35, max:42}, {min:38, max:46}, {min:41, max:50}, {min:44, max:53}, {min:49, max:60}, {min:54, max:65}, {min:58, max:71}, {min:62, max:76} ],
  /* 20-0  */ [ {min:33, max:Infinity}, {min:36, max:Infinity}, {min:39, max:Infinity}, {min:43, max:Infinity}, {min:47, max:Infinity}, {min:51, max:Infinity}, {min:54, max:Infinity}, {min:61, max:Infinity}, {min:66, max:Infinity}, {min:72, max:Infinity}, {min:77, max:Infinity} ]
];

const VP_UITSLAGEN: readonly (readonly [number, number])[] = [
  [10, 10],
  [11, 9],
  [12, 8],
  [13, 7],
  [14, 6],
  [15, 5],
  [16, 4],
  [17, 3],
  [18, 2],
  [19, 1],
  [20, 0]
];

const KOLOM_GRENZEN = [
  { min: 6, max: 6 },     // 6
  { min: 7, max: 7 },     // 7
  { min: 8, max: 8 },     // 8
  { min: 9, max: 10 },    // 9-10
  { min: 11, max: 12 },   // 11-12
  { min: 13, max: 14 },   // 13-14
  { min: 15, max: 17 },   // 15-17
  { min: 18, max: 21 },   // 18-21
  { min: 22, max: 25 },   // 22-25
  { min: 26, max: 29 },   // 26-29
  { min: 30, max: 32 },   // 30-32 (en hoger via fallback/clamp naar index 10)
];

/**
 * Converteert IMP-verschil en aantal borden naar VP's volgens NBB-tabel 2013 (gebaseerd op VP-tabel.xlsx).
 * Werkt op basis van de absolute magnitude van het verschilImps.
 *
 * @param verschilImps Niet-negatief IMP-verschil (Math.abs)
 * @param aantalBorden Aantal gespeelde borden (minimaal 6)
 * @returns { vpWinnaar, vpVerliezer }
 * @throws {RangeError} Indien aantalBorden < 6 of verschilImps < 0
 */
export function convertImpsToVp(
  verschilImps: number,
  aantalBorden: number
): { vpWinnaar: number; vpVerliezer: number } {
  if (aantalBorden < 6) {
    throw new RangeError(`VP-conversie vereist minimaal 6 borden (kregen ${aantalBorden})`);
  }

  if (verschilImps < 0) {
    throw new RangeError(
      `IMP-verschil voor tabel-lookup kan niet negatief zijn (kregen ${verschilImps})`
    );
  }

  // Bepaal kolom-index (als aantalBorden > 32, gebruik de laatste kolom 30-32)
  let kolomIndex = KOLOM_GRENZEN.findIndex(
    (k) => aantalBorden >= k.min && aantalBorden <= k.max
  );
  if (kolomIndex === -1 && aantalBorden > 32) {
    kolomIndex = KOLOM_GRENZEN.length - 1;
  }
  if (kolomIndex === -1) {
    throw new RangeError(`Onbekend aantal borden (${aantalBorden})`);
  }

  // Zoek rij op basis van IMP-band (van boven naar beneden)
  for (let rijIndex = 0; rijIndex < NBB_VP_TABEL.length; rijIndex++) {
    const band = NBB_VP_TABEL[rijIndex][kolomIndex];

    if (verschilImps <= band.max) {
      const [vpWin, vpVerl] = VP_UITSLAGEN[rijIndex];
      return { vpWinnaar: vpWin, vpVerliezer: vpVerl };
    }
  }

  // Fallback naar maximale rij (20-0) als het verschil groter is dan de tabelgrenzen
  const [vpWin, vpVerl] = VP_UITSLAGEN[VP_UITSLAGEN.length - 1];
  return { vpWinnaar: vpWin, vpVerliezer: vpVerl };
}

/**
 * Berekent de volledige VP-uitslag voor een wedstrijd.
 * Handelt positieve en negatieve verschillen correct af via de wrapper.
 *
 * @param wedstrijd WedstrijdResultaat met totalImps, verschilImps en aantalBorden
 * @returns VpUitslag met VP per team
 */
export function berekenVpUitslag(wedstrijd: WedstrijdResultaat): VpUitslag {
  const absVerschil = Math.abs(wedstrijd.verschilImps);
  const { vpWinnaar, vpVerliezer } = convertImpsToVp(absVerschil, wedstrijd.aantalBorden);
  const teamAWint = wedstrijd.verschilImps > 0;

  // Bij verschil 0 is de uitslag 10-10; beide takken geven dan hetzelfde.
  return {
    teamA: {
      naam: wedstrijd.teamA.naam,
      totalImps: wedstrijd.teamA.totalImps,
      vp: teamAWint ? vpWinnaar : vpVerliezer,
    },
    teamB: {
      naam: wedstrijd.teamB.naam,
      totalImps: wedstrijd.teamB.totalImps,
      vp: teamAWint ? vpVerliezer : vpWinnaar,
    },
    verschilImps: wedstrijd.verschilImps,
    aantalBorden: wedstrijd.aantalBorden,
  };
}

