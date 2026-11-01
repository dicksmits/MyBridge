import { Kleur, Speler } from './cards';

export type Denominatie = Kleur | 'sans_atout';

export type DoubleDummyResultaat = {
  // Aantal winbare slagen per speler en speelsoort (0 t/m 13)
  // Bijv. slagen[Speler][Denominatie] = number
  slagen: Record<Speler, Record<Denominatie, number>>;
};

export interface ParScoreContract {
  contract: string; // bijv. "4S N", "3NT E +1"
  score: number;    // positief voor NS, negatief voor EW
}

export interface ParScoreResultaat {
  parScoreNs: string; // bijv. "+420" of "-420"
  parContracten: readonly ParScoreContract[];
}
