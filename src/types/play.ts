/**
 * Slagenspel types voor MyBridge conform WBF Laws of Duplicate Bridge 2017, Law 44.
 */

export type Kleur = 'schoppen' | 'harten' | 'ruiten' | 'klaveren';

export type Rang =
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | 'T'
  | '9'
  | '8'
  | '7'
  | '6'
  | '5'
  | '4'
  | '3'
  | '2';

export interface Kaart {
  kleur: Kleur;
  rang: Rang;
}

export type Speler = 'north' | 'south' | 'east' | 'west';

export interface Hand {
  north: Kaart[];
  south: Kaart[];
  east: Kaart[];
  west: Kaart[];
}

export interface SlagSpeelbeurt {
  speler: Speler;
  kaart: Kaart;
}

export interface SlagVoltooid {
  bieders: {
    north: Kaart | null;
    south: Kaart | null;
    east: Kaart | null;
    west: Kaart | null;
  };
  voorgespeeldeKleur: Kleur;
  troef?: Kleur;
  winnaar: Speler;
  winnendeKaart: Kaart;
  reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef';
}
