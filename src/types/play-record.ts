/**
 * Types voor speelvolgorde-reconstructie conform PBN 2.1 en WBF Law 44.
 */

import type { Kaart, Kleur, Speler } from './play';

export interface GespeeldeKaart {
  speler: Speler;
  kaart: Kaart;
}

export interface GespeeldeSlag {
  slagNummer: number;
  leider: Speler;
  kaarten: GespeeldeKaart[];
  winnaar: Speler;
  winnendeKaart: Kaart;
  reden: 'hoogste_voorgespeelde_kleur' | 'hoogste_troef';
  partieel?: boolean;
}

export interface Speelverloop {
  eersteLeider: Speler;
  troef?: Kleur;
  slagen: GespeeldeSlag[];
  volledig: boolean;
  slagenPerPartij: {
    ns: number;
    ew: number;
  };
  geclaimd?: boolean;
}

