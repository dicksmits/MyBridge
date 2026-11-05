/**
 * Kaarten- en hand-definities voor MyBridge.
 *
 * Domeintermen zijn in het Nederlands conform richtlijn B10.
 * Ondersteuning voor meertaligheid (i18n) is voorbereid via vertaalstructuren.
 */

export enum Kleur {
  Schoppen = 'schoppen',
  Harten = 'harten',
  Ruiten = 'ruiten',
  Klaveren = 'klaveren',
}

export enum Rang {
  Aas = 'A',
  Heer = 'K',
  Vrouw = 'Q',
  Boer = 'J',
  Tien = '10',
  Negen = '9',
  Acht = '8',
  Zeven = '7',
  Zes = '6',
  Vijf = '5',
  Vier = '4',
  Drie = '3',
  Twee = '2',
}

export interface Kaart {
  kleur: Kleur;
  rang: Rang;
  id?: string;
}

export type Card = Kaart;


export type Hand = Kaart[];

export type Speler = 'north' | 'south' | 'east' | 'west';

export interface Deal {
  north: Kaart[];
  south: Kaart[];
  east: Kaart[];
  west: Kaart[];
  [speler: string]: Kaart[];
}

export interface HandBeoordeling {
  hcp: number;
  lengtepunten: number;
  kortepunten: number;
  distributiepunten?: number;
  gorenPunten?: number;
  controls?: number;
  evenwichtig: boolean;
  vorm: string;
  zarPunten: number;
  kleurlengtes?: Record<Kleur, number>;
}

/**
 * Meertalige labels voor kaartsymbolen en namen.
 * Vastgelegd conform specificatie voor toekomstige meertalige uitbreiding.
 */
export type TaalCode = 'nl' | 'en' | 'fr';

export interface KleurVertaling {
  naam: string;
  symbool: string;
  letter: string;
}

export const KLEUR_VERTALINGEN: Record<TaalCode, Record<Kleur, KleurVertaling>> = {
  nl: {
    [Kleur.Schoppen]: { naam: 'Schoppen', symbool: '♠', letter: 'S' },
    [Kleur.Harten]: { naam: 'Harten', symbool: '♥', letter: 'H' },
    [Kleur.Ruiten]: { naam: 'Ruiten', symbool: '♦', letter: 'R' },
    [Kleur.Klaveren]: { naam: 'Klaveren', symbool: '♣', letter: 'K' },
  },
  en: {
    [Kleur.Schoppen]: { naam: 'Spades', symbool: '♠', letter: 'S' },
    [Kleur.Harten]: { naam: 'Hearts', symbool: '♥', letter: 'H' },
    [Kleur.Ruiten]: { naam: 'Diamonds', symbool: '♦', letter: 'D' },
    [Kleur.Klaveren]: { naam: 'Clubs', symbool: '♣', letter: 'C' },
  },
  fr: {
    [Kleur.Schoppen]: { naam: 'Pique', symbool: '♠', letter: 'P' },
    [Kleur.Harten]: { naam: 'Cœur', symbool: '♥', letter: 'C' },
    [Kleur.Ruiten]: { naam: 'Carreau', symbool: '♦', letter: 'K' },
    [Kleur.Klaveren]: { naam: 'Trèfle', symbool: '♣', letter: 'T' },
  },
};
