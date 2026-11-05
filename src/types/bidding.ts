/**
 * Bied-types voor MyBridge conform WBF Laws of Duplicate Bridge 2017 (Laws 17-23).
 */

export enum BodType {
  Bod = 'bod',
  Pas = 'pas',
  Double = 'double',
  Redouble = 'redouble',
}

export enum Kleur {
  Schoppen = 'schoppen',
  Harten = 'harten',
  Ruiten = 'ruiten',
  Klaveren = 'klaveren',
  SansAtout = 'sans_atout',
}

export interface Bieding {
  type: BodType;
  niveau?: number; // 1-7, alleen bij type 'bod'
  kleur?: Kleur; // alleen bij type 'bod'
  alert?: boolean; // conventioneel bod
}

export type Bid = Bieding;


export type BiedFase =
  | 'opening'
  | 'eerste_antwoord'
  | 'herbieding'
  | 'volgbod'
  | 'competitief';

export interface PartijKwetsbaarheid {
  wij: boolean;
  zij: boolean;
}

export interface BiedContext {
  biedverloop: Bieding[]; // historisch verloop van deze veiling
  isAanBod: boolean; // true als huidige speler mag bieden
  isGedoubleerd: boolean; // is het laatstelijke bod double
  isRegedoubleerd: boolean; // is het laatstelijke bod redouble

  // Sessie 51: Context- en volgorde-eigenschappen
  ronde?: BiedFase;
  fase?: BiedFase;
  biedverloopVolledig?: Bieding[];
  laatsteBiedingPartner?: Bieding;
  laatsteBiedingTegenstander?: Bieding;
  bodLinkerTegenstander?: Bieding;
  kwetsbaarheid?: PartijKwetsbaarheid;
}

export type BodLegaliteit = 'legaal' | 'onvoldoende' | 'redundant' | 'illegal_bekent_plicht';

export type Speler = 'north' | 'south' | 'east' | 'west';
export type Bieder = Speler; // Backward compatibility alias
export type BodNiveau = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type BodKleur = 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump';

export interface Bod {
  bieder: Speler;
  niveau: BodNiveau;
  kleur: BodKleur;
}

export type CallType = 'bid' | 'pass' | 'double' | 'redouble';

export interface BiedCall {
  callType: CallType;
  bieder: Speler;
  bod?: Bod; // alleen als callType === 'bid'
}

export interface FinalContract {
  bod: Bod; // laatste bod (niet-pass)
  declarer: Speler; // wie is de uiteindelijke speler
  isDouble: boolean;
  isRedouble: boolean;
  level: number; // 1-7
  suit: BodKleur;
}

