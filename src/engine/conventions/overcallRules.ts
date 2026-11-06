import {
  BodType,
  Kleur as BiedKleur,
  type EnkeleBiedRegel,
  type ConventieFamilie,
} from '../../types/bidding';
import { Kleur as CardsKleur } from '../../types/cards';

/**
 * Sessie 54: Atomaire Volgbod- en Verdedigingsregels conform WBF Law 18A / Law 18E.
 *
 * Volgboden:
 * - Niveau 1: 10-16 HCP met minstens een 5-kaart in een hogere kleur dan het openingsbod.
 * - Niveau 2: 10-16 HCP met minstens een 5-kaart in een lagere kleur (vereist niveau 2).
 *
 * Competitieve steun:
 * - Steun aan partner's geopende of volgbod-kleur met minstens 3-kaart fit en 6-10 steunpunten.
 */

export const VOLGBOD_1_SCHOPPEN: EnkeleBiedRegel = {
  id: 'volgbod_1s',
  naam: 'Volgbod 1♠',
  beschrijving: 'Natuurlijk 1♠ volgbod met 5+ schoppen en 10-16 HCP',
  prioriteit: 70,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Schoppen]: 5,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 1,
    kleur: BiedKleur.Schoppen,
  },
  uitleg: 'Natuurlijk volgbod 1♠ (5+ schoppen, 10-16 HCP)',
};

export const VOLGBOD_1_HARTEN: EnkeleBiedRegel = {
  id: 'volgbod_1h',
  naam: 'Volgbod 1♥',
  beschrijving: 'Natuurlijk 1♥ volgbod met 5+ harten en 10-16 HCP na 1♣ of 1♦',
  prioriteit: 69,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Harten]: 5,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 1,
    kleur: BiedKleur.Harten,
  },
  uitleg: 'Natuurlijk volgbod 1♥ (5+ harten, 10-16 HCP)',
};

export const VOLGBOD_1_RUITEN: EnkeleBiedRegel = {
  id: 'volgbod_1d',
  naam: 'Volgbod 1♦',
  beschrijving: 'Natuurlijk 1♦ volgbod met 5+ ruiten en 10-16 HCP na 1♣',
  prioriteit: 68,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Ruiten]: 5,
    },
    tegenstanderBod: {
      niveau: 1,
      kleur: BiedKleur.Klaveren,
      type: BodType.Bod,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 1,
    kleur: BiedKleur.Ruiten,
  },
  uitleg: 'Natuurlijk volgbod 1♦ (5+ ruiten, 10-16 HCP)',
};

export const VOLGBOD_2_KLAVEREN: EnkeleBiedRegel = {
  id: 'volgbod_2c',
  naam: 'Volgbod 2♣',
  beschrijving: 'Natuurlijk 2♣ volgbod met 5+ klaveren en 10-16 HCP na 1♦, 1♥ of 1♠',
  prioriteit: 67,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Klaveren]: 5,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Klaveren,
  },
  uitleg: 'Natuurlijk volgbod 2♣ (5+ klaveren, 10-16 HCP)',
};

export const VOLGBOD_2_RUITEN: EnkeleBiedRegel = {
  id: 'volgbod_2d',
  naam: 'Volgbod 2♦',
  beschrijving: 'Natuurlijk 2♦ volgbod met 5+ ruiten en 10-16 HCP na 1♥ of 1♠',
  prioriteit: 67,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Ruiten]: 5,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Ruiten,
  },
  uitleg: 'Natuurlijk volgbod 2♦ (5+ ruiten, 10-16 HCP)',
};

export const VOLGBOD_2_HARTEN: EnkeleBiedRegel = {
  id: 'volgbod_2h',
  naam: 'Volgbod 2♥',
  beschrijving: 'Natuurlijk 2♥ volgbod met 5+ harten en 10-16 HCP na 1♠ opening',
  prioriteit: 67,
  voorwaarden: {
    ronde: 'volgbod',
    minHcp: 10,
    maxHcp: 16,
    minKleurlengtes: {
      [CardsKleur.Harten]: 5,
    },
    tegenstanderBod: {
      niveau: 1,
      kleur: BiedKleur.Schoppen,
      type: BodType.Bod,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
  },
  uitleg: 'Natuurlijk volgbod 2♥ over 1♠ (5+ harten, 10-16 HCP)',
};

export const ALLE_VOLGBOD_REGELS: EnkeleBiedRegel[] = [
  VOLGBOD_1_SCHOPPEN,
  VOLGBOD_1_HARTEN,
  VOLGBOD_1_RUITEN,
  VOLGBOD_2_KLAVEREN,
  VOLGBOD_2_RUITEN,
  VOLGBOD_2_HARTEN,
];

export const FAMILIE_VOLGBODEN: ConventieFamilie = {
  id: 'volgboden',
  naam: 'Natuurlijke Volgboden',
  beschrijving: 'Natuurlijke tussenbiedingen op niveau 1 en 2 met een 5-kaart en 10-16 HCP (Law 18E)',
  categorie: 'volgboden',
  ingeschakeld: true,
  regels: ALLE_VOLGBOD_REGELS,
};
