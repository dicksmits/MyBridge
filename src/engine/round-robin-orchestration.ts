/**
 * Round Robin Toernooiverloop-orkestratie (Round Robin Orchestration).
 *
 * Grondslag:
 * // Law 80A1 (Sponsoring Organization - Powers and Duties) — Toernooischema en zittingsorganisatie
 * // Law 80D (Tournament Director - Duties) — Toernooiverloop en schemahandhaving
 * // Law 78D (Methods of Scoring - Conditions of Contest) — Ranglijst en tie-breakers
 * // WBF General Tournament Regulations: Round Robin Movements (Berger Tables)
 *
 * Pure engine-functies voor:
 * 1. Initialisatie van een Round Robin toernooistaat inclusief Berger-tabellen schema.
 * 2. Ronde-uitslagen verwerken (via NBB-tabel 2013 VP-conversie of directe VP's) en standen cumulatief bijwerken.
 * 3. Reglementaire afhandeling van rustronden (Byes).
 * 4. Ranglijst (standings) berekening met VP's en IMP-saldo tie-breakers.
 */

import { genereerRoundRobinSchema } from './round-robin';
import { convertImpsToVp } from './wedstrijd-scoring';
import type { RondeUitslag } from '../types/tournament-orchestration';
import type {
  RoundRobinDeelnemerStatistiek,
  RoundRobinToernooiStaat,
} from '../types/round-robin-orchestration';

/**
 * Initialiseert een nieuwe Round Robin toernooi-staat op basis van de deelnemerslijst.
 * Genereert automatisch het Berger-tabellen speelschema en stelt lege cumulatieve statistieken op.
 *
 * Pure functie: muteert de invoer niet en retourneert een diep bevroren toernooistaat.
 *
 * @param deelnemers Deelnemerslijst met id en naam.
 * @returns Diep bevroren RoundRobinToernooiStaat.
 * @throws {RangeError} Indien er minder dan 2 deelnemers zijn (B10).
 * @throws {Error} Indien deelnemer-IDs niet uniek zijn.
 */
export function initialiseerRoundRobinToernooi(
  deelnemers: readonly { id: string; naam: string }[]
): RoundRobinToernooiStaat {
  if (deelnemers.length < 2) {
    throw new RangeError('Minimaal 2 deelnemers vereist voor een Round Robin toernooi.');
  }

  const uniekeIds = new Set(deelnemers.map((d) => d.id));
  if (uniekeIds.size !== deelnemers.length) {
    throw new Error('Alle deelnemers-IDs moeten uniek zijn in een Round Robin toernooi.');
  }

  const deelnemersIds = deelnemers.map((d) => d.id);
  const schema = genereerRoundRobinSchema(deelnemersIds);

  const statistieken: Record<string, RoundRobinDeelnemerStatistiek> = {};
  for (const d of deelnemers) {
    statistieken[d.id] = Object.freeze({
      id: d.id,
      naam: d.naam,
      gespeeld: 0,
      gewonnen: 0,
      gelijk: 0,
      verloren: 0,
      totaalVp: 0,
      totaalImpsVoor: 0,
      totaalImpsTegen: 0,
      impSaldo: 0,
    });
  }

  return Object.freeze({
    deelnemersIds: Object.freeze(deelnemersIds),
    schema,
    gespeeldeRondes: Object.freeze([]),
    statistieken: Object.freeze(statistieken),
  });
}

/**
 * Verwerkt de uitslagen van een specifieke ronde en werkt de cumulatieve toernooistatistieken bij.
 *
 * Pure functie: muteert de invoerstaat nimmer en retourneert een nieuwe diep bevroren RoundRobinToernooiStaat.
 *
 * @param staat De huidige toernooistaat vóór het verwerken van deze ronde.
 * @param rondeNummer Het gespeelde rondenummer (1 .. N).
 * @param uitslagen De wedstrijduitslagen van deze ronde.
 * @returns Nieuwe diep bevroren RoundRobinToernooiStaat.
 * @throws {RangeError} Indien het rondenummer buiten het toernooibereik valt.
 * @throws {Error} Indien de ronde reeds verwerkt is, buiten chronologische volgorde wordt aangeboden,
 *                 of indien een onbekende deelnemer voorkomt in de uitslagen.
 */
export function verwerkRoundRobinRonde(
  staat: RoundRobinToernooiStaat,
  rondeNummer: number,
  uitslagen: readonly RondeUitslag[]
): RoundRobinToernooiStaat {
  if (rondeNummer < 1 || rondeNummer > staat.schema.length) {
    throw new RangeError(
      `Ongeldig rondenummer: ${rondeNummer}. Toernooi telt ${staat.schema.length} ronden.`
    );
  }

  if (staat.gespeeldeRondes.includes(rondeNummer)) {
    throw new Error(`Ronde ${rondeNummer} is reeds verwerkt.`);
  }

  const verwachteRonde = staat.gespeeldeRondes.length + 1;
  if (rondeNummer !== verwachteRonde) {
    throw new Error(
      `Rondes moeten in chronologische volgorde worden verwerkt. Verwacht ronde ${verwachteRonde}, kreeg ronde ${rondeNummer}.`
    );
  }

  // Maak een werkkopie van alle statistieken
  const statsMap = new Map<
    string,
    {
      id: string;
      naam: string;
      gespeeld: number;
      gewonnen: number;
      gelijk: number;
      verloren: number;
      totaalVp: number;
      totaalImpsVoor: number;
      totaalImpsTegen: number;
      impSaldo: number;
    }
  >();

  for (const id of staat.deelnemersIds) {
    const s = staat.statistieken[id];
    statsMap.set(id, { ...s });
  }

  // Verwerk elke ronde-uitslag
  for (const uitslag of uitslagen) {
    const team1 = statsMap.get(uitslag.team1Id);
    if (!team1) {
      throw new Error(`Onbekende deelnemer in wedstrijduitslag: ${uitslag.team1Id}`);
    }

    // Rustronde (Bye)
    if (uitslag.team2Id === null) {
      const byeVp = uitslag.vpTeam1 !== undefined ? uitslag.vpTeam1 : 10;
      const byeImp = uitslag.impTeam1 ?? 0;

      team1.gespeeld += 1;
      team1.totaalVp += byeVp;
      team1.totaalImpsVoor += byeImp;
      team1.impSaldo = team1.totaalImpsVoor - team1.totaalImpsTegen;

      if (byeVp > 10) {
        team1.gewonnen += 1;
      } else if (byeVp === 10) {
        team1.gelijk += 1;
      } else {
        team1.verloren += 1;
      }
      continue;
    }

    // Reguliere wedstrijd tussen team1 en team2
    const team2 = statsMap.get(uitslag.team2Id);
    if (!team2) {
      throw new Error(`Onbekende deelnemer in wedstrijduitslag: ${uitslag.team2Id}`);
    }

    let imp1 = 0;
    let imp2 = 0;
    let diff = 0;

    if (uitslag.impTeam1 !== undefined && uitslag.impTeam2 !== undefined) {
      imp1 = uitslag.impTeam1;
      imp2 = uitslag.impTeam2;
      diff = imp1 - imp2;
    } else if (uitslag.verschilImps !== undefined) {
      diff = uitslag.verschilImps;
      if (diff > 0) {
        imp1 = diff;
        imp2 = 0;
      } else if (diff < 0) {
        imp1 = 0;
        imp2 = Math.abs(diff);
      }
    } else if (uitslag.vpTeam1 === undefined || uitslag.vpTeam2 === undefined) {
      throw new Error(
        `Geen geldige IMP-score of VP-score opgegeven voor wedstrijd: ${uitslag.team1Id} vs ${uitslag.team2Id}`
      );
    }

    let vp1: number;
    let vp2: number;

    if (uitslag.vpTeam1 !== undefined && uitslag.vpTeam2 !== undefined) {
      vp1 = uitslag.vpTeam1;
      vp2 = uitslag.vpTeam2;
    } else {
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

    // Statistieken bijwerken team 1
    team1.gespeeld += 1;
    team1.totaalVp += vp1;
    team1.totaalImpsVoor += imp1;
    team1.totaalImpsTegen += imp2;
    team1.impSaldo = team1.totaalImpsVoor - team1.totaalImpsTegen;
    if (vp1 > vp2) {
      team1.gewonnen += 1;
    } else if (vp1 === vp2) {
      team1.gelijk += 1;
    } else {
      team1.verloren += 1;
    }

    // Statistieken bijwerken team 2
    team2.gespeeld += 1;
    team2.totaalVp += vp2;
    team2.totaalImpsVoor += imp2;
    team2.totaalImpsTegen += imp1;
    team2.impSaldo = team2.totaalImpsVoor - team2.totaalImpsTegen;
    if (vp2 > vp1) {
      team2.gewonnen += 1;
    } else if (vp2 === vp1) {
      team2.gelijk += 1;
    } else {
      team2.verloren += 1;
    }
  }

  // Indien er in het schema voor deze ronde een Bye was gepland die niet expliciet in uitslagen zat:
  const rondeSchema = staat.schema.find((r) => r.rondeNummer === rondeNummer);
  if (rondeSchema) {
    for (const koppeling of rondeSchema.koppelingen) {
      if (koppeling.deelnemer2Id === null) {
        const byeAlreadyProcessed = uitslagen.some(
          (u) => u.team1Id === koppeling.deelnemer1Id && u.team2Id === null
        );
        if (!byeAlreadyProcessed) {
          const byeTeam = statsMap.get(koppeling.deelnemer1Id);
          if (byeTeam) {
            byeTeam.gespeeld += 1;
            byeTeam.totaalVp += 10;
            byeTeam.gelijk += 1;
          }
        }
      }
    }
  }

  // Bevries alle individuele deelnemer-statistieken
  const nieuweStatistieken: Record<string, RoundRobinDeelnemerStatistiek> = {};
  for (const [id, s] of statsMap.entries()) {
    nieuweStatistieken[id] = Object.freeze({ ...s });
  }

  return Object.freeze({
    deelnemersIds: staat.deelnemersIds,
    schema: staat.schema,
    gespeeldeRondes: Object.freeze([...staat.gespeeldeRondes, rondeNummer]),
    statistieken: Object.freeze(nieuweStatistieken),
  });
}

/**
 * Berekent de ranglijst (standings) van het Round Robin toernooi, gesorteerd op:
 * 1. Totaal VP (aflopend)
 * 2. IMP-saldo (aflopend, als tie-breaker)
 * 3. Totaal behaalde IMP's voor (aflopend)
 * 4. Deelnemer-ID (alfabetisch oplopend als deterministische tie-breaker)
 *
 * @param bron De actuele RoundRobinToernooiStaat of direct het statistieken-record.
 * @returns Een diep bevroren array van deelnemer-statistieken op ranglijstvolgorde.
 */
export function berekenRoundRobinRanglijst(
  bron: RoundRobinToernooiStaat | Record<string, RoundRobinDeelnemerStatistiek>
): readonly RoundRobinDeelnemerStatistiek[] {
  const statsArray: RoundRobinDeelnemerStatistiek[] =
    'statistieken' in bron ? Object.values(bron.statistieken) : Object.values(bron);

  const gesorteerd = [...statsArray].sort((a, b) => {
    if (b.totaalVp !== a.totaalVp) {
      return b.totaalVp - a.totaalVp;
    }
    if (b.impSaldo !== a.impSaldo) {
      return b.impSaldo - a.impSaldo;
    }
    if (b.totaalImpsVoor !== a.totaalImpsVoor) {
      return b.totaalImpsVoor - a.totaalImpsVoor;
    }
    return a.id.localeCompare(b.id);
  });

  return Object.freeze(gesorteerd.map((s) => Object.freeze({ ...s })));
}

/**
 * Alias voor `berekenRoundRobinRanglijst` conform conventie.
 */
export const sorteerRoundRobinStandings = berekenRoundRobinRanglijst;
