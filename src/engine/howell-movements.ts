import type { HowellRondeSchema, HowellTafelKoppeling } from '../types/howell-movements';

/**
 * Gecertificeerde basisschema's voor Howell-bewegingen.
 *
 * Referenties:
 * Law 80A1 (Arrangement of Tables)
 * Law 80D (Movement of Boards and Contestants)
 */

interface RawTafel {
  readonly tafelNummer: number;
  readonly nsPaar: number;
  readonly ewPaar: number;
  readonly spelSetNummer: number;
}

const HOWELL_3_TAFELS: readonly (readonly RawTafel[])[] = [
  // Ronde 1
  [
    { tafelNummer: 1, nsPaar: 6, ewPaar: 1, spelSetNummer: 1 },
    { tafelNummer: 2, nsPaar: 4, ewPaar: 3, spelSetNummer: 2 },
    { tafelNummer: 3, nsPaar: 2, ewPaar: 5, spelSetNummer: 3 },
  ],
  // Ronde 2
  [
    { tafelNummer: 1, nsPaar: 6, ewPaar: 2, spelSetNummer: 2 },
    { tafelNummer: 2, nsPaar: 5, ewPaar: 4, spelSetNummer: 3 },
    { tafelNummer: 3, nsPaar: 3, ewPaar: 1, spelSetNummer: 4 },
  ],
  // Ronde 3
  [
    { tafelNummer: 1, nsPaar: 6, ewPaar: 3, spelSetNummer: 3 },
    { tafelNummer: 2, nsPaar: 1, ewPaar: 5, spelSetNummer: 4 },
    { tafelNummer: 3, nsPaar: 4, ewPaar: 2, spelSetNummer: 1 },
  ],
  // Ronde 4
  [
    { tafelNummer: 1, nsPaar: 6, ewPaar: 4, spelSetNummer: 4 },
    { tafelNummer: 2, nsPaar: 2, ewPaar: 1, spelSetNummer: 5 },
    { tafelNummer: 3, nsPaar: 5, ewPaar: 3, spelSetNummer: 2 },
  ],
  // Ronde 5
  [
    { tafelNummer: 1, nsPaar: 6, ewPaar: 5, spelSetNummer: 5 },
    { tafelNummer: 2, nsPaar: 3, ewPaar: 2, spelSetNummer: 1 },
    { tafelNummer: 3, nsPaar: 1, ewPaar: 4, spelSetNummer: 3 },
  ],
];

const HOWELL_4_TAFELS: readonly (readonly RawTafel[])[] = [
  // Ronde 1
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 1, spelSetNummer: 1 },
    { tafelNummer: 2, nsPaar: 3, ewPaar: 6, spelSetNummer: 4 },
    { tafelNummer: 3, nsPaar: 2, ewPaar: 7, spelSetNummer: 6 },
    { tafelNummer: 4, nsPaar: 5, ewPaar: 4, spelSetNummer: 7 },
  ],
  // Ronde 2
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 2, spelSetNummer: 2 },
    { tafelNummer: 2, nsPaar: 4, ewPaar: 7, spelSetNummer: 5 },
    { tafelNummer: 3, nsPaar: 3, ewPaar: 1, spelSetNummer: 7 },
    { tafelNummer: 4, nsPaar: 6, ewPaar: 5, spelSetNummer: 1 },
  ],
  // Ronde 3
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 3, spelSetNummer: 3 },
    { tafelNummer: 2, nsPaar: 5, ewPaar: 1, spelSetNummer: 6 },
    { tafelNummer: 3, nsPaar: 4, ewPaar: 2, spelSetNummer: 1 },
    { tafelNummer: 4, nsPaar: 7, ewPaar: 6, spelSetNummer: 2 },
  ],
  // Ronde 4
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 4, spelSetNummer: 4 },
    { tafelNummer: 2, nsPaar: 6, ewPaar: 2, spelSetNummer: 7 },
    { tafelNummer: 3, nsPaar: 5, ewPaar: 3, spelSetNummer: 2 },
    { tafelNummer: 4, nsPaar: 1, ewPaar: 7, spelSetNummer: 3 },
  ],
  // Ronde 5
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 5, spelSetNummer: 5 },
    { tafelNummer: 2, nsPaar: 7, ewPaar: 3, spelSetNummer: 1 },
    { tafelNummer: 3, nsPaar: 6, ewPaar: 4, spelSetNummer: 3 },
    { tafelNummer: 4, nsPaar: 2, ewPaar: 1, spelSetNummer: 4 },
  ],
  // Ronde 6
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 6, spelSetNummer: 6 },
    { tafelNummer: 2, nsPaar: 1, ewPaar: 4, spelSetNummer: 2 },
    { tafelNummer: 3, nsPaar: 7, ewPaar: 5, spelSetNummer: 4 },
    { tafelNummer: 4, nsPaar: 3, ewPaar: 2, spelSetNummer: 5 },
  ],
  // Ronde 7
  [
    { tafelNummer: 1, nsPaar: 8, ewPaar: 7, spelSetNummer: 7 },
    { tafelNummer: 2, nsPaar: 2, ewPaar: 5, spelSetNummer: 3 },
    { tafelNummer: 3, nsPaar: 1, ewPaar: 6, spelSetNummer: 5 },
    { tafelNummer: 4, nsPaar: 4, ewPaar: 3, spelSetNummer: 6 },
  ],
];

/**
 * Genereert een klassiek Howell-schema voor een parenwedstrijd.
 *
 * @param aantalTafels Aantal tafels (alleen 3 of 4 worden momenteel ondersteund).
 * @returns Diep bevroren lijst van rondeschema's.
 * @throws {RangeError} Indien aantalTafels geen integer is of niet gelijk aan 3 of 4.
 */
export function genereerHowellSchema(aantalTafels: number): HowellRondeSchema[] {
  // Law 80A1: Arrangement of Tables
  if (!Number.isInteger(aantalTafels) || aantalTafels < 3 || aantalTafels > 4) {
    throw new RangeError(
      `Ongeldig aantal tafels: ${aantalTafels}. Alleen 3 of 4 tafels worden momenteel ondersteund voor het Howell-schema.`
    );
  }

  const bron = aantalTafels === 3 ? HOWELL_3_TAFELS : HOWELL_4_TAFELS;

  // Law 80D: Movement of Boards and Contestants
  const rondes: HowellRondeSchema[] = bron.map((tafelsInRonde, rondeIdx) => {
    const bevrorenTafels: HowellTafelKoppeling[] = tafelsInRonde.map((t) =>
      Object.freeze({
        tafelNummer: t.tafelNummer,
        nsPaar: t.nsPaar,
        ewPaar: t.ewPaar,
        spelSetNummer: t.spelSetNummer,
      })
    );

    return Object.freeze({
      rondeNummer: rondeIdx + 1,
      tafels: Object.freeze(bevrorenTafels),
    });
  });

  return Object.freeze(rondes) as unknown as HowellRondeSchema[];
}
