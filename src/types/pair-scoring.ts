/**
 * Resultaat van één gespeeld spel aan een specifieke tafel.
 */
export interface SpelResultaat {
  readonly spelNummer: number;
  readonly tafelNummer: number;
  readonly nsPaar: number;
  readonly owPaar: number;
  readonly scoreNs: number;
}

/**
 * Regel in een frequentiestaat conform WBF Law 78A.
 */
export interface FrequentieRegel {
  readonly scoreNs: number;
  readonly frequentie: number;
  readonly nsParen: readonly number[];
  readonly owParen: readonly number[];
  readonly matchpointsNs: number;
  readonly matchpointsOw: number;
}

/**
 * Volledige analyse en frequentiestaat van één spel over alle tafels.
 */
export interface SpelAnalyse {
  readonly spelNummer: number;
  readonly aantalTafels: number;
  readonly maxMatchpoints: number;
  readonly frequenties: readonly FrequentieRegel[];
}

/**
 * Geaccumuleerde eindstand of tussenstand voor één deelnemend paar.
 */
export interface PaarEindStand {
  readonly paarNummer: number;
  readonly totaalMatchpoints: number;
  readonly maxMatchpoints: number;
  readonly percentage: number;
  readonly ranglijstPositie: number;
}
