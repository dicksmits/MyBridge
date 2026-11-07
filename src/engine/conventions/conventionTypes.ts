/**
 * Types en interfaces voor modulaire biedconventies en response tree architectuur.
 *
 * Ondersteunt hiërarchische beslisbomen (response trees) waarin conventies
 * modulair en uitbreidbaar gedefinieerd worden conform WBF Law 40.
 */

import { type Hand } from '../../types/cards';
import {
  type BiedContext,
  type Bieding,
  type ConventieCategorie,
  type ConventieFamilie,
} from '../../types/bidding';

/**
 * Een knoop binnen een conventionele beslisboom (Response Tree).
 */
export interface ConventieBeslisKnoop {
  id: string;
  naam?: string;
  beschrijving?: string;
  conditie: (hand: Hand, context: BiedContext) => boolean;
  bod: Bieding;
  alert?: boolean;
  uitleg?: string;
  prioriteit?: number;
  kinderen?: ConventieBeslisKnoop[];
}

/**
 * Modulaire conventie-interface.
 *
 * Bevat:
 * - `appliesTo`: trigger-functie die controleert of de context deze conventie activeert.
 * - `evaluate`: evalueert de hand en retourneert het conventiebod (of null).
 * - `responseTree`: optionele gestructureerde beslisboom.
 * - `naarConventieFamilie`: optionele adapter naar de 3-laags ConventieFamilie interface.
 */
export interface ModulaireConventie {
  id: string;
  naam: string;
  beschrijving: string;
  categorie: ConventieCategorie;
  appliesTo: (context: BiedContext) => boolean;
  evaluate: (hand: Hand, context: BiedContext) => Bieding | null;
  responseTree?: readonly ConventieBeslisKnoop[];
  naarConventieFamilie?: () => ConventieFamilie;
}
