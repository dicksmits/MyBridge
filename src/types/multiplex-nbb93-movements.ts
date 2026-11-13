/**
 * Type-definities voor NBB '93 Multiplex parenwedstrijd-bewegingen.
 */

export interface MultiplexNbb93TafelKoppeling {
  readonly tafelNummer: number;
  readonly nsPaar: number;
  readonly ewPaar: number;
  readonly spelSetNummer: number; // 1..6 (A..F)
  readonly serieLetter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
}

export interface MultiplexNbb93RondeSchema {
  readonly rondeNummer: number;
  readonly tafels: readonly MultiplexNbb93TafelKoppeling[];
}
