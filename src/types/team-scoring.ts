/**
 * Types voor Cross-IMP toernooiscoring per bord.
 * Grondslag: Law 78D (Conditions of Contest) en WBF Law 78B IMP-conversieschaal.
 * Bron: "each pair's score is 'imp'd' against every other pair" (Cambridge Bridge Club / Bridge Winners).
 */

export interface DeelnemerScore {
  readonly deelnemer: string; // paarnummer, "3NS", "TeamA", enz.
  readonly score: number;     // vanuit eigen perspectief; positief = gunstig
}

export interface CrossImpUitslag {
  readonly deelnemer: string;
  readonly totaalImp: number;            // ruwe som, exact
  readonly crossImp: number;             // totaalImp / (N-1), afgerond op 2 decimalen
  readonly aantalVergelijkingen: number; // N - 1
}
