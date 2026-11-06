import {
  BodType,
  Kleur as BiedKleur,
  type EnkeleBiedRegel,
} from '../../types/bidding';
import { Kleur as CardsKleur } from '../../types/cards';

/**
 * Sessie 53: Stayman 2♣ conventieregels (WBF Law 40).
 *
 * - Vraagbod: 2♣ door bijbieder na 1SA (min. 8+ HCP en ten minste één 4-kaart hoog).
 * - Antwoorden van opener:
 *   - 2♦ = Geen 4-kaart hoog.
 *   - 2♥ = 4-kaart harten (en eventueel ook 4-kaart schoppen).
 *   - 2♠ = 4-kaart schoppen (geen 4-kaart harten).
 */

export const STAYMAN_VRAAGBOD_REGEL: EnkeleBiedRegel = {
  id: 'stayman_2c',
  naam: 'Stayman 2♣',
  beschrijving: 'Vraagt naar een 4-kaart harten of schoppen na partner 1SA opening',
  prioriteit: 100,
  voorwaarden: {
    ronde: 'eerste_antwoord',
    minHcp: 8,
    minVierkaartenHoog: 1,
    maxKleurlengtes: {
      [CardsKleur.Harten]: 4,
      [CardsKleur.Schoppen]: 4,
    },
    partnerBod: {
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      type: BodType.Bod,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Klaveren,
    alert: true,
  },
  alert: true,
  uitleg: 'Stayman: vraagt naar een 4-kaart harten of schoppen',
};

export const STAYMAN_ANTWOORD_HARTEN: EnkeleBiedRegel = {
  id: 'stayman_antwoord_harten',
  naam: 'Stayman antwoord 2♥',
  beschrijving: 'Opener toont een 4-kaart harten na Stayman 2♣ (mogelijk ook 4-kaart schoppen)',
  prioriteit: 130,
  voorwaarden: {
    ronde: 'herbieding',
    eigenVorigBod: {
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      type: BodType.Bod,
    },
    partnerBod: {
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      type: BodType.Bod,
    },
    minKleurlengtes: {
      [CardsKleur.Harten]: 4,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
    alert: false,
  },
  alert: false,
  uitleg: '4-kaart harten (toont 4♥, mogelijk ook 4♠)',
};

export const STAYMAN_ANTWOORD_SCHOPPEN: EnkeleBiedRegel = {
  id: 'stayman_antwoord_schoppen',
  naam: 'Stayman antwoord 2♠',
  beschrijving: 'Opener toont een 4-kaart schoppen na Stayman 2♣ (ontkent 4-kaart harten)',
  prioriteit: 129,
  voorwaarden: {
    ronde: 'herbieding',
    eigenVorigBod: {
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      type: BodType.Bod,
    },
    partnerBod: {
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      type: BodType.Bod,
    },
    minKleurlengtes: {
      [CardsKleur.Schoppen]: 4,
    },
    maxKleurlengtes: {
      [CardsKleur.Harten]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Schoppen,
    alert: false,
  },
  alert: false,
  uitleg: '4-kaart schoppen (geen 4-kaart harten)',
};

export const STAYMAN_ANTWOORD_GEEN_HOOG: EnkeleBiedRegel = {
  id: 'stayman_antwoord_geen_hoog',
  naam: 'Stayman antwoord 2♦',
  beschrijving: 'Opener ontkent een 4-kaart hoog na Stayman 2♣',
  prioriteit: 125,
  voorwaarden: {
    ronde: 'herbieding',
    eigenVorigBod: {
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      type: BodType.Bod,
    },
    partnerBod: {
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      type: BodType.Bod,
    },
    maxKleurlengtes: {
      [CardsKleur.Harten]: 3,
      [CardsKleur.Schoppen]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Ruiten,
    alert: false,
  },
  alert: false,
  uitleg: 'Geen 4-kaart hoog',
};

export const STAYMAN_OPENER_ANTWOORD_REGELS: EnkeleBiedRegel[] = [
  STAYMAN_ANTWOORD_HARTEN,
  STAYMAN_ANTWOORD_SCHOPPEN,
  STAYMAN_ANTWOORD_GEEN_HOOG,
];

export const ALLE_STAYMAN_REGELS: EnkeleBiedRegel[] = [
  STAYMAN_VRAAGBOD_REGEL,
  ...STAYMAN_OPENER_ANTWOORD_REGELS,
];
