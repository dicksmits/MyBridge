/**
 * Type-definities voor Howell-parenwedstrijden.
 *
 * Referenties:
 * Law 80A1 (Arrangement of Tables)
 * Law 80D (Movement of Boards and Contestants)
 */

export interface HowellTafelKoppeling {
  readonly tafelNummer: number;
  readonly nsPaar: number;
  readonly ewPaar: number;
  readonly spelSetNummer: number;
  readonly isDoorgeeftafel?: boolean;
  readonly serieLetter?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
}

export interface HowellRondeSchema {
  readonly rondeNummer: number;
  readonly tafels: readonly HowellTafelKoppeling[];
}
