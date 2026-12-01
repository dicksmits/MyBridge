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

import type { Hand, HandBeoordeling } from './cards';

export interface BiedHerkomst {
  type: 'conventie' | 'natuurlijk' | 'tactisch' | 'pas';
  regelId?: string;
  regelNaam?: string;
  familieId?: string;
  familieNaam?: string;
  systeemId?: string;
  systeemNaam?: string;
  beschrijving?: string;
  niveau?: 1 | 2 | 3;
}

export interface BiedAnalyse {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  hand: Hand;
  beoordeling: HandBeoordeling;
  herkomst: BiedHerkomst;
  alert?: boolean;
  uitleg?: string;
  taal?: 'nl' | 'en' | 'fr';
}

export interface Bieding {
  type: BodType;
  niveau?: number; // 1-7, alleen bij type 'bod'
  kleur?: Kleur; // alleen bij type 'bod'
  isSansAtout?: boolean;
  speler?: Speler;
  alert?: boolean; // conventioneel bod
  uitleg?: string; // toelichting / alert betekenis
  analyse?: BiedAnalyse; // Sessie 59: Bied-analyse & 3-laags herkomst
  trace?: unknown; // Sessie 102: Optionele BiddingTrace voor Developer / Trainer inspectie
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
  eigenVorigBod?: Bieding;
  isCompetitief?: boolean;
  kwetsbaarheid?: PartijKwetsbaarheid;
  speler?: Speler;
  systeemIdNZ?: string;
  systeemIdOW?: string;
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
  alert?: boolean;
  uitleg?: string;
  analyse?: BiedAnalyse;
  trace?: unknown;
}

export interface FinalContract {
  bod: Bod; // laatste bod (niet-pass)
  declarer: Speler; // wie is de uiteindelijke speler
  isDouble: boolean;
  isRedouble: boolean;
  level: number; // 1-7
  suit: BodKleur;
  strain?: 'SA' | 'schoppen' | 'harten' | 'ruiten' | 'klaveren';
}

/**
 * Sessie 52: Het formele 3-laags declaratieve biedmodel conform Architectuurdocument Module 3.
 */

// Niveau 1: Enkele BiedRegel (Atomair)
export interface EnkeleBiedRegelVoorwaarden {
  minHcp?: number;
  maxHcp?: number;
  minZar?: number;
  maxZar?: number;
  ronde?: BiedFase;
  partnerBod?: {
    niveau?: number;
    kleur?: Kleur;
    type?: BodType;
    nietSansAtout?: boolean;
  };
  eigenVorigBod?: {
    niveau?: number;
    kleur?: Kleur;
    type?: BodType;
  };
  tegenstanderBod?: {
    niveau?: number;
    kleur?: Kleur;
    type?: BodType;
  };
  lhoBod?: {
    niveau?: number;
    kleur?: Kleur;
    type?: BodType;
  };
  rhoBod?: {
    niveau?: number;
    kleur?: Kleur;
    type?: BodType;
  };
  minVierkaartenHoog?: number; // bijv. minstens 1 vierkaart hoog voor Stayman
  minVierkaartenMinor?: number; // bijv. minstens 1 vierkaart minor voor Muiderberg tweekleuren
  minKleurlengtes?: Partial<Record<string, number>>; // bijv. { schoppen: 4 }
  maxKleurlengtes?: Partial<Record<string, number>>;
  evenwichtig?: boolean;
  kwetsbaarheid?: 'allen' | 'wij_wel' | 'wij_niet' | 'gunstig' | 'ongunstig';
}

export interface EnkeleBiedRegel {
  id: string;
  naam: string | MeertaligeBiedTekst;
  beschrijving?: string | MeertaligeBiedTekst;
  prioriteit: number; // hogere prioriteit wint bij conflict
  voorwaarden: EnkeleBiedRegelVoorwaarden;
  bod: Bieding;
  alert?: boolean;
  uitleg?: string | MeertaligeBiedTekst;
}

// Niveau 2: Conventie Familie (Bundel van atomaire regels)
export type ConventieCategorie =
  | 'openingen'
  | 'sa_antwoorden'
  | 'slemconventies'
  | 'tweekleuren'
  | 'volgboden'
  | 'verdediging'
  | 'overig';

export interface ConventieFamilie {
  id: string;
  naam: string | MeertaligeBiedTekst;
  beschrijving: string | MeertaligeBiedTekst;
  categorie: ConventieCategorie;
  ingeschakeld: boolean;
  regels: EnkeleBiedRegel[];
}

// Niveau 3: Biedsysteem (Overkoepelend profiel)
export interface BiedSysteemBasisParameters {
  vierKaartHoog: boolean;
  saMinHcp: number;
  saMaxHcp: number;
  minHcpVoorOpening?: number;
  minZarVoorOpening?: number;
  useGerber?: boolean;
}

import type {
  SysteemUitkomstenConfig,
  UitkomstCombinatieRegel,
  SysteemSignaleerAfspraken,
  SaUitkomstMethode,
  TroefUitkomstMethode,
  DrieKaartKleinUitkomst,
  UitkomstAanAfSignaal,
  UitkomstDistributieSignaal,
  MeertaligeBiedTekst,
} from '../engine/biddingSchema';

export type {
  SysteemUitkomstenConfig,
  UitkomstCombinatieRegel,
  SysteemSignaleerAfspraken,
  SaUitkomstMethode,
  TroefUitkomstMethode,
  DrieKaartKleinUitkomst,
  UitkomstAanAfSignaal,
  UitkomstDistributieSignaal,
  MeertaligeBiedTekst,
};

export interface BiedSysteemDefinitie {
  id: string;
  naam: string | MeertaligeBiedTekst;
  beschrijving: string | MeertaligeBiedTekst;
  basisParameters: BiedSysteemBasisParameters;
  families: ConventieFamilie[];
  uitkomsten?: SysteemUitkomstenConfig;
  tegenspel?: SysteemUitkomstenConfig;
}

