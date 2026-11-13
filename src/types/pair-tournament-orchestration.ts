/**
 * Invoer van de behaalde score voor Noord-Zuid op één specifieke tafel in een ronde.
 */
export interface RondeInvoerUitslag {
  readonly rondeNummer: number;
  readonly tafelNummer: number;
  readonly scoreNs: number;
}

/**
 * Invoerparameters voor de end-to-end verwerking van een parenwedstrijd.
 */
export interface ParenToernooiInput {
  readonly bewegingType: 'mitchell' | 'howell' | 'multiplex-nbb-93';
  readonly aantalTafels: number;
  readonly uitslagenPerRonde: readonly RondeInvoerUitslag[];
}
