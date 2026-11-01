/**
 * Type-definities voor parenwedstrijd-bewegingen (Mitchell en varianten).
 *
 * Referenties:
 * Law 80A1 (Arrangement of Tables)
 * Law 80D (Movement of Boards and Contestants)
 */

export interface MitchellTafelKoppeling {
  readonly tafelNummer: number;
  readonly nsPaar: number;
  readonly ewPaar: number;
  readonly spelSetNummer: number;
}

export interface MitchellRondeSchema {
  readonly rondeNummer: number;
  readonly tafels: readonly MitchellTafelKoppeling[];
}
