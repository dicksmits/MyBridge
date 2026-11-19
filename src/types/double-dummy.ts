import { Kleur, type Kaart, type Speler } from './cards';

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

export interface DdsSlagKaartInput {
  speler: Speler;
  kaart: Kaart;
}

export interface DdsConverteerOpties {
  // De 0, 1, 2 of 3 kaarten die al in de huidige slag op tafel liggen
  currentTrick?: readonly DdsSlagKaartInput[];
  // De speler die nu aan zet is (wordt bij currentTrick.length === 0 gebruikt als first)
  nextToPlay?: Speler;
  // Uitkomer van de huidige slag (wordt bij currentTrick.length > 0 bepaald door currentTrick[0].speler)
  first?: Speler;
  // Sta deelhanden (remainingHands tijdens het afspel) toe
  allowPartialDeal?: boolean;
}

/**
 * Gestructureerd solver-formaat voor een bridge-deal conform Bo Haglund DDS standaard.
 */
export interface DdsDealInput {
  // Bitmasks per speler (0..3) en per kleur (0..3, Schoppen t/m Klaveren), bit 2 t/m 14
  remainCards: number[][];
  // Gestructureerde numerieke rangen (14 t/m 2) per kleur per speler, gesorteerd van hoog naar laag
  ranksPerSuit: Record<Speler, Record<Kleur, number[]>>;
  // PBN representatie van de deal
  pbn: string;
  // Solver troefindex: 0=Schoppen, 1=Harten, 2=Ruiten, 3=Klaveren, 4=Sans Atout
  trump: number;
  // Troef-denominatie
  trumpDenominatie: Denominatie;
  // Uitkomer van de huidige slag (0=North, 1=East, 2=South, 3=West):
  // Bij 0 kaarten op tafel: nextToPlay; bij 1..3 kaarten op tafel: uitkomer van currentTrick[0]
  first?: number;
  // Speler die nu aan zet is (0=North, 1=East, 2=South, 3=West)
  nextToPlay?: number;
  // Kleur-indices (0=S, 1=H, 2=D, 3=C) van de 0..3 reeds gespeelde kaarten in de huidige slag (lengte 3)
  currentTrickSuit?: number[];
  // Rang-indices (2..14) van de 0..3 reeds gespeelde kaarten in de huidige slag (lengte 3)
  currentTrickRank?: number[];
}

/**
 * Resultaat van de Double Dummy Solver wrapper (berekenDDS).
 */
export interface DdsResultaat {
  // De geanalyseerde troef
  troef: Denominatie;
  // Aantal winbare slagen per speler in deze specifieke troef
  slagen: Record<Speler, number>;
  // Maximaal te behalen slagen per partij (Noord-Zuid vs Oost-West)
  maxSlagenPartij: {
    ns: number;
    ew: number;
  };
  // De volledige matrix voor alle spelers en alle denominaties
  volledigeMatrix: DoubleDummyResultaat;
  // De geconverteerde solver invoer
  ddsFormat: DdsDealInput;
}

