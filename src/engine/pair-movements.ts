import type { MitchellRondeSchema, MitchellTafelKoppeling } from '../types/pair-movements';

/**
 * Genereert een standaard Mitchell-bewegingsschema voor parenwedstrijden.
 *
 * In een klassieke Mitchell-beweging:
 * - Law 80A1 (Arrangement of Tables): De speelzaal is ingericht met N tafels genummerd 1 t/m N.
 * - Law 80D (Movement of Boards and Contestants):
 *   - Noord-Zuid (NZ) paren blijven zitten aan hun vaste tafel (zitters: NZ_T = T).
 *   - Oost-West (OW) paren schuiven elke ronde door naar de volgende tafel (lopers: OW 1 -> 2 -> ... -> N -> 1).
 *   - Spelsets schuiven in tegengestelde richting (van tafel 2 naar 1, etc.).
 *
 * @param aantalTafels Het aantal tafels in het toernooi (minimaal 2).
 * @returns Een diep bevroren (immutable) array van MitchellRondeSchema's.
 * @throws {RangeError} Indien aantalTafels geen geheel getal is of kleiner is dan 2.
 */
export function genereerMitchellSchema(aantalTafels: number): MitchellRondeSchema[] {
  // Law 80A1 (Arrangement of Tables): Minimaal 2 tafels vereist voor een zinvolle beweging
  if (!Number.isInteger(aantalTafels) || aantalTafels < 2) {
    throw new RangeError(
      `Aantal tafels voor een Mitchell-schema moet een geheel getal zijn van minimaal 2 (ontvangen: ${aantalTafels}).`
    );
  }

  const rondes: MitchellRondeSchema[] = [];

  // Law 80D (Movement of Boards and Contestants): N rondes voor N tafels
  for (let r = 1; r <= aantalTafels; r++) {
    const tafels: MitchellTafelKoppeling[] = [];

    for (let t = 1; t <= aantalTafels; t++) {
      // NZ-paren zijn de vaste zitters aan tafel T
      const nsPaar = t;

      // OW-paren schuiven door: in ronde 1 aan tafel T zit OW T.
      // In ronde 2 schuift OW 1 naar tafel 2, OW N naar tafel 1, etc.
      // Formule: ((t - r) mod N + N) mod N + 1
      const ewPaar = ((((t - r) % aantalTafels) + aantalTafels) % aantalTafels) + 1;

      // Spelsets reizen in tegengestelde richting:
      // Ronde 1: Tafel T krijgt Spelset T.
      // Ronde 2: Tafel 1 krijgt Spelset 2, Tafel N krijgt Spelset 1.
      // Formule: ((t + r - 2) mod N) + 1
      const spelSetNummer = ((t + r - 2) % aantalTafels) + 1;

      const koppeling: MitchellTafelKoppeling = Object.freeze({
        tafelNummer: t,
        nsPaar,
        ewPaar,
        spelSetNummer,
      });

      tafels.push(koppeling);
    }

    const rondeSchema: MitchellRondeSchema = Object.freeze({
      rondeNummer: r,
      tafels: Object.freeze(tafels),
    });

    rondes.push(rondeSchema);
  }

  Object.freeze(rondes);
  return rondes;
}
