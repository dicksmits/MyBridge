/**
 * Gecertificeerde NBB '93 Multiplex loopschema's voor 8, 10, 12, 14 en 16 paren.
 */

import type {
  MultiplexNbb93RondeSchema,
  MultiplexNbb93TafelKoppeling,
} from '../types/multiplex-nbb93-movements';

interface RawTafel {
  readonly ns: number;
  readonly ew: number;
  readonly serie: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
}

type RawRonde = (RawTafel | null)[];

const SERIE_MAP: Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F', number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
};

const MULTIPLEX_8: readonly RawRonde[] = [
  // R1
  [{ ns: 1, ew: 2, serie: 'A' }, { ns: 3, ew: 4, serie: 'B' }, { ns: 5, ew: 6, serie: 'C' }, { ns: 7, ew: 8, serie: 'D' }],
  // R2
  [{ ns: 6, ew: 7, serie: 'A' }, { ns: 8, ew: 5, serie: 'B' }, { ns: 3, ew: 2, serie: 'C' }, { ns: 1, ew: 4, serie: 'D' }],
  // R3
  [{ ns: 6, ew: 1, serie: 'E' }, { ns: 8, ew: 3, serie: 'F' }, { ns: 4, ew: 7, serie: 'C' }, { ns: 2, ew: 5, serie: 'D' }],
  // R4
  [{ ns: 5, ew: 4, serie: 'E' }, { ns: 7, ew: 2, serie: 'F' }, { ns: 8, ew: 1, serie: 'C' }, { ns: 3, ew: 6, serie: 'D' }],
  // R5
  [{ ns: 3, ew: 7, serie: 'E' }, { ns: 5, ew: 1, serie: 'F' }, { ns: 4, ew: 8, serie: 'A' }, { ns: 6, ew: 2, serie: 'B' }],
  // R6
  [{ ns: 2, ew: 8, serie: 'E' }, { ns: 6, ew: 4, serie: 'F' }, { ns: 5, ew: 3, serie: 'A' }, { ns: 1, ew: 7, serie: 'B' }],
];

const MULTIPLEX_10: readonly RawRonde[] = [
  // R1
  [{ ns: 1, ew: 2, serie: 'A' }, { ns: 3, ew: 4, serie: 'B' }, { ns: 5, ew: 6, serie: 'C' }, { ns: 7, ew: 8, serie: 'D' }, { ns: 9, ew: 10, serie: 'E' }, null],
  // R2
  [{ ns: 4, ew: 7, serie: 'A' }, { ns: 6, ew: 9, serie: 'B' }, { ns: 10, ew: 8, serie: 'C' }, { ns: 2, ew: 5, serie: 'D' }, null, { ns: 1, ew: 3, serie: 'F' }],
  // R3
  [{ ns: 9, ew: 8, serie: 'A' }, { ns: 10, ew: 1, serie: 'B' }, { ns: 3, ew: 2, serie: 'C' }, null, { ns: 7, ew: 6, serie: 'E' }, { ns: 5, ew: 4, serie: 'F' }],
  // R4
  [{ ns: 6, ew: 3, serie: 'A' }, { ns: 8, ew: 5, serie: 'B' }, null, { ns: 1, ew: 9, serie: 'D' }, { ns: 4, ew: 2, serie: 'E' }, { ns: 10, ew: 7, serie: 'F' }],
  // R5
  [{ ns: 5, ew: 10, serie: 'A' }, null, { ns: 7, ew: 1, serie: 'C' }, { ns: 4, ew: 6, serie: 'D' }, { ns: 3, ew: 8, serie: 'E' }, { ns: 9, ew: 2, serie: 'F' }],
  // R6
  [null, { ns: 7, ew: 2, serie: 'B' }, { ns: 9, ew: 4, serie: 'C' }, { ns: 3, ew: 10, serie: 'D' }, { ns: 5, ew: 1, serie: 'E' }, { ns: 6, ew: 8, serie: 'F' }],
];

const MULTIPLEX_12: readonly RawRonde[] = [
  // R1
  [{ ns: 1, ew: 2, serie: 'A' }, { ns: 3, ew: 4, serie: 'B' }, { ns: 5, ew: 6, serie: 'C' }, { ns: 7, ew: 8, serie: 'D' }, { ns: 9, ew: 10, serie: 'E' }, { ns: 11, ew: 12, serie: 'F' }],
  // R2
  [{ ns: 6, ew: 11, serie: 'A' }, { ns: 1, ew: 7, serie: 'B' }, { ns: 2, ew: 9, serie: 'C' }, { ns: 12, ew: 3, serie: 'D' }, { ns: 5, ew: 4, serie: 'E' }, { ns: 10, ew: 8, serie: 'F' }],
  // R3
  [{ ns: 5, ew: 8, serie: 'A' }, { ns: 6, ew: 10, serie: 'B' }, { ns: 7, ew: 12, serie: 'C' }, { ns: 1, ew: 11, serie: 'D' }, { ns: 2, ew: 3, serie: 'E' }, { ns: 4, ew: 9, serie: 'F' }],
  // R4
  [{ ns: 9, ew: 12, serie: 'A' }, { ns: 11, ew: 2, serie: 'B' }, { ns: 3, ew: 8, serie: 'C' }, { ns: 4, ew: 10, serie: 'D' }, { ns: 6, ew: 7, serie: 'E' }, { ns: 1, ew: 5, serie: 'F' }],
  // R5
  [{ ns: 3, ew: 10, serie: 'A' }, { ns: 12, ew: 5, serie: 'B' }, { ns: 1, ew: 4, serie: 'C' }, { ns: 9, ew: 6, serie: 'D' }, { ns: 11, ew: 8, serie: 'E' }, { ns: 7, ew: 2, serie: 'F' }],
  // R6
  [{ ns: 4, ew: 7, serie: 'A' }, { ns: 8, ew: 9, serie: 'B' }, { ns: 11, ew: 10, serie: 'C' }, { ns: 2, ew: 5, serie: 'D' }, { ns: 12, ew: 1, serie: 'E' }, { ns: 6, ew: 3, serie: 'F' }],
];

const MULTIPLEX_14: readonly RawRonde[] = [
  // R1
  [{ ns: 1, ew: 2, serie: 'A' }, { ns: 3, ew: 4, serie: 'B' }, { ns: 5, ew: 6, serie: 'C' }, { ns: 7, ew: 8, serie: 'D' }, { ns: 9, ew: 10, serie: 'E' }, { ns: 11, ew: 12, serie: 'F' }, { ns: 13, ew: 14, serie: 'A' }],
  // R2
  [{ ns: 6, ew: 11, serie: 'A' }, { ns: 1, ew: 14, serie: 'B' }, { ns: 2, ew: 9, serie: 'C' }, { ns: 12, ew: 3, serie: 'D' }, { ns: 5, ew: 4, serie: 'E' }, { ns: 10, ew: 8, serie: 'F' }, { ns: 13, ew: 7, serie: 'B' }],
  // R3
  [{ ns: 5, ew: 8, serie: 'A' }, { ns: 6, ew: 10, serie: 'B' }, { ns: 7, ew: 14, serie: 'C' }, { ns: 1, ew: 11, serie: 'D' }, { ns: 2, ew: 3, serie: 'E' }, { ns: 4, ew: 9, serie: 'F' }, { ns: 13, ew: 12, serie: 'C' }],
  // R4
  [{ ns: 9, ew: 12, serie: 'A' }, { ns: 11, ew: 2, serie: 'B' }, { ns: 3, ew: 8, serie: 'C' }, { ns: 4, ew: 14, serie: 'D' }, { ns: 6, ew: 7, serie: 'E' }, { ns: 1, ew: 5, serie: 'F' }, { ns: 13, ew: 10, serie: 'D' }],
  // R5
  [{ ns: 3, ew: 10, serie: 'A' }, { ns: 12, ew: 5, serie: 'B' }, { ns: 1, ew: 4, serie: 'C' }, { ns: 9, ew: 6, serie: 'D' }, { ns: 11, ew: 14, serie: 'E' }, { ns: 7, ew: 2, serie: 'F' }, { ns: 13, ew: 8, serie: 'E' }],
  // R6
  [{ ns: 4, ew: 7, serie: 'A' }, { ns: 8, ew: 9, serie: 'B' }, { ns: 11, ew: 10, serie: 'C' }, { ns: 2, ew: 5, serie: 'D' }, { ns: 12, ew: 1, serie: 'E' }, { ns: 6, ew: 14, serie: 'F' }, { ns: 13, ew: 3, serie: 'F' }],
];

const MULTIPLEX_16: readonly RawRonde[] = [
  // R1
  [{ ns: 1, ew: 2, serie: 'A' }, { ns: 3, ew: 4, serie: 'B' }, { ns: 5, ew: 6, serie: 'C' }, { ns: 7, ew: 8, serie: 'D' }, { ns: 9, ew: 10, serie: 'E' }, { ns: 11, ew: 12, serie: 'F' }, { ns: 13, ew: 14, serie: 'A' }, { ns: 15, ew: 16, serie: 'D' }],
  // R2
  [{ ns: 15, ew: 4, serie: 'A' }, { ns: 6, ew: 1, serie: 'B' }, { ns: 10, ew: 7, serie: 'C' }, { ns: 14, ew: 9, serie: 'D' }, { ns: 11, ew: 8, serie: 'E' }, { ns: 2, ew: 3, serie: 'F' }, { ns: 12, ew: 13, serie: 'B' }, { ns: 5, ew: 16, serie: 'E' }],
  // R3
  [{ ns: 6, ew: 7, serie: 'A' }, { ns: 10, ew: 5, serie: 'B' }, { ns: 14, ew: 1, serie: 'C' }, { ns: 11, ew: 2, serie: 'D' }, { ns: 3, ew: 12, serie: 'E' }, { ns: 8, ew: 15, serie: 'F' }, { ns: 13, ew: 4, serie: 'C' }, { ns: 9, ew: 16, serie: 'F' }],
  // R4
  [{ ns: 8, ew: 5, serie: 'A' }, { ns: 11, ew: 14, serie: 'B' }, { ns: 2, ew: 9, serie: 'C' }, { ns: 1, ew: 12, serie: 'D' }, { ns: 6, ew: 15, serie: 'E' }, { ns: 4, ew: 7, serie: 'F' }, { ns: 10, ew: 13, serie: 'D' }, { ns: 3, ew: 16, serie: 'A' }],
  // R5
  [{ ns: 11, ew: 10, serie: 'A' }, { ns: 9, ew: 8, serie: 'B' }, { ns: 15, ew: 12, serie: 'C' }, { ns: 3, ew: 6, serie: 'D' }, { ns: 4, ew: 1, serie: 'E' }, { ns: 5, ew: 14, serie: 'F' }, { ns: 13, ew: 2, serie: 'E' }, { ns: 16, ew: 7, serie: 'B' }],
  // R6
  [{ ns: 9, ew: 12, serie: 'A' }, { ns: 2, ew: 15, serie: 'B' }, { ns: 3, ew: 8, serie: 'C' }, { ns: 4, ew: 5, serie: 'D' }, { ns: 14, ew: 7, serie: 'E' }, { ns: 1, ew: 10, serie: 'F' }, { ns: 6, ew: 13, serie: 'F' }, { ns: 16, ew: 11, serie: 'C' }],
];

export function genereerMultiplexNbb93Schema(aantalParen: number): MultiplexNbb93RondeSchema[] {
  if (![8, 10, 12, 14, 16].includes(aantalParen)) {
    throw new RangeError(
      `Ongeldig aantal paren voor NBB '93 Multiplex: ${aantalParen}. Ondersteund: 8, 10, 12, 14, 16.`
    );
  }

  let bron: readonly RawRonde[];
  if (aantalParen === 8) bron = MULTIPLEX_8;
  else if (aantalParen === 10) bron = MULTIPLEX_10;
  else if (aantalParen === 12) bron = MULTIPLEX_12;
  else if (aantalParen === 14) bron = MULTIPLEX_14;
  else bron = MULTIPLEX_16;

  const rondes: MultiplexNbb93RondeSchema[] = bron.map((rondeTafels, rondeIdx) => {
    const tafels: MultiplexNbb93TafelKoppeling[] = [];
    let tafelNummer = 1;
    for (const t of rondeTafels) {
      if (t !== null) {
        tafels.push(
          Object.freeze({
            tafelNummer,
            nsPaar: t.ns,
            ewPaar: t.ew,
            spelSetNummer: SERIE_MAP[t.serie],
            serieLetter: t.serie,
            isDoorgeeftafel: false,
          })
        );
      } else {
        tafels.push(
          Object.freeze({
            tafelNummer,
            isDoorgeeftafel: true,
            isDoorgeefTafel: true,
            nsPaar: undefined,
            ewPaar: undefined,
            spelSetNummer: undefined,
            serieLetter: undefined,
          })
        );
      }
      tafelNummer++;
    }

    return Object.freeze({
      rondeNummer: rondeIdx + 1,
      tafels: Object.freeze(tafels),
    });
  });

  return Object.freeze(rondes) as unknown as MultiplexNbb93RondeSchema[];
}
