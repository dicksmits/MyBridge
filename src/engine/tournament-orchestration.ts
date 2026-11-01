/**
 * Toernooiverloop-orkestratie (Tournament Orchestration).
 *
 * Grondslag:
 * // Law 80A1 (Conditions of Contest) — Toernooischema en zittingsorganisatie
 * // Law 78D (Conditions of Contest) — Aggregatie van bordresultaten tot toernooiuitslag
 *
 * Pure engine-functies voor:
 * 1. Verwerking van ronde-uitslagen (in IMP's of directe VP's via NBB-tabel 2013).
 * 2. Bijwerken van cumulatieve standen (totaalVp, totaalImps, tegenstanders, heeftBye).
 * 3. Automatische generatie van volgende ronde-koppelingen via de Swiss-engine.
 */

import type { DeelnemerStand, WedstrijdKoppeling } from '../types/swiss';
import type { RondeUitslag, ToernooiRondeResultaat } from '../types/tournament-orchestration';
import { convertImpsToVp } from './wedstrijd-scoring';
import { genereerVolgendeRonde } from './swiss';

/**
 * Verwerkt de uitslagen van een gespeelde ronde, actualiseert de standen,
 * en genereert de paringen voor de volgende ronde via de Swiss pairing engine.
 *
 * Pure functie: muteert de invoer niet en retourneert een diep bevroren toernooistand.
 *
 * @param huidigeStand De stand van alle deelnemers vóór aanvang van deze ronde.
 * @param rondeNummer Het zojuist gespeelde rondenummer.
 * @param uitslagen De uitslagen van alle wedstrijden uit deze ronde.
 * @returns ToernooiRondeResultaat met rondeNummer, bijgewerkte gesorteerde stand en volgende koppelingen.
 * @throws {Error} Indien een onbekende deelnemer voorkomt in de uitslagen.
 * @throws {RangeError} Indien aantal borden < 6 bij IMP-conversie of < 2 deelnemers.
 */
export function verwerkRondeEnGenereerVolgende(
  huidigeStand: readonly DeelnemerStand[],
  rondeNummer: number,
  uitslagen: readonly RondeUitslag[]
): ToernooiRondeResultaat {
  // Bouw een werkkopie van alle standen op basis van deelnemer-ID
  const standMap = new Map<
    string,
    {
      id: string;
      naam: string;
      totaalVp: number;
      totaalImps: number;
      tegenstanders: string[];
      heeftBye: boolean;
    }
  >();

  for (const deelnemer of huidigeStand) {
    standMap.set(deelnemer.id, {
      id: deelnemer.id,
      naam: deelnemer.naam,
      totaalVp: deelnemer.totaalVp,
      totaalImps: deelnemer.totaalImps,
      tegenstanders: [...deelnemer.tegenstanders],
      heeftBye: deelnemer.heeftBye,
    });
  }

  // Verwerk elke ronde-uitslag
  for (const uitslag of uitslagen) {
    const team1 = standMap.get(uitslag.team1Id);
    if (!team1) {
      throw new Error(`Onbekende deelnemer in wedstrijduitslag: ${uitslag.team1Id}`);
    }

    // Rustronde (Bye)
    if (uitslag.team2Id === null) {
      const byeVp = uitslag.vpTeam1 !== undefined ? uitslag.vpTeam1 : 10;
      team1.totaalVp += byeVp;
      team1.heeftBye = true;
      continue;
    }

    // Reguliere wedstrijd tussen team1 en team2
    const team2 = standMap.get(uitslag.team2Id);
    if (!team2) {
      throw new Error(`Onbekende deelnemer in wedstrijduitslag: ${uitslag.team2Id}`);
    }

    let vp1: number;
    let vp2: number;
    let diff: number;

    if (uitslag.vpTeam1 !== undefined && uitslag.vpTeam2 !== undefined) {
      // Directe VP-invoer
      vp1 = uitslag.vpTeam1;
      vp2 = uitslag.vpTeam2;
      if (uitslag.verschilImps !== undefined) {
        diff = uitslag.verschilImps;
      } else if (uitslag.impTeam1 !== undefined && uitslag.impTeam2 !== undefined) {
        diff = uitslag.impTeam1 - uitslag.impTeam2;
      } else {
        diff = 0;
      }
    } else {
      // Conversie via IMPs en NBB VP-tabel
      if (uitslag.verschilImps !== undefined) {
        diff = uitslag.verschilImps;
      } else if (uitslag.impTeam1 !== undefined && uitslag.impTeam2 !== undefined) {
        diff = uitslag.impTeam1 - uitslag.impTeam2;
      } else {
        throw new Error(
          `Geen geldige IMP-score opgegeven voor wedstrijd: ${uitslag.team1Id} vs ${uitslag.team2Id}`
        );
      }

      const { vpWinnaar, vpVerliezer } = convertImpsToVp(Math.abs(diff), uitslag.aantalBorden);
      if (diff > 0) {
        vp1 = vpWinnaar;
        vp2 = vpVerliezer;
      } else if (diff < 0) {
        vp1 = vpVerliezer;
        vp2 = vpWinnaar;
      } else {
        vp1 = 10;
        vp2 = 10;
      }
    }

    // Standen bijwerken
    team1.totaalVp += vp1;
    team1.totaalImps += diff;
    team1.tegenstanders.push(uitslag.team2Id);

    team2.totaalVp += vp2;
    team2.totaalImps -= diff;
    team2.tegenstanders.push(uitslag.team1Id);
  }

  // Sorteer stand op totaalVp (aflopend), dan totaalImps (aflopend)
  const gesorteerd: DeelnemerStand[] = Array.from(standMap.values())
    .sort((a, b) => {
      if (b.totaalVp !== a.totaalVp) {
        return b.totaalVp - a.totaalVp;
      }
      return b.totaalImps - a.totaalImps;
    })
    .map((d) =>
      Object.freeze({
        id: d.id,
        naam: d.naam,
        totaalVp: d.totaalVp,
        totaalImps: d.totaalImps,
        tegenstanders: Object.freeze(d.tegenstanders),
        heeftBye: d.heeftBye,
      })
    );

  const bevrorenStand = Object.freeze(gesorteerd);

  // Genereer de volgende koppelingen via de Swiss engine (indien nog een geldige ronde mogelijk is)
  let volgendeKoppelingen: readonly WedstrijdKoppeling[];
  try {
    volgendeKoppelingen = genereerVolgendeRonde(bevrorenStand);
  } catch {
    volgendeKoppelingen = Object.freeze([]);
  }

  return Object.freeze({
    rondeNummer,
    stand: bevrorenStand,
    volgendeKoppelingen,
  });
}
