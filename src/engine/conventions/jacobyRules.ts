import {
  BodType,
  Kleur as BiedKleur,
  type EnkeleBiedRegel,
} from '../../types/bidding';
import { Kleur as CardsKleur } from '../../types/cards';

/**
 * Sessie 53: Jacoby Transfer conventieregels (WBF Law 40).
 *
 * - Vraagbod: na partner's 1SA opening met minimaal 5-kaart hoog:
 *   - 2♦ = Transfer naar harten (alert: true)
 *   - 2♥ = Transfer naar schoppen (alert: true)
 * - Antwoord van opener: accepteert verplicht de transfer op niveau 2:
 *   - 2♥ na 2♦
 *   - 2♠ na 2♥
 */

export const JACOBY_TRANSFER_HARTEN_REGEL: EnkeleBiedRegel = {
  id: 'jacoby_transfer_harten',
  naam: 'Jacoby Transfer 2♦ naar Harten',
  beschrijving: 'Transfer naar harten met minstens een 5-kaart harten na 1SA opening',
  prioriteit: 105,
  voorwaarden: {
    ronde: 'eerste_antwoord',
    minKleurlengtes: {
      [CardsKleur.Harten]: 5,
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
    kleur: BiedKleur.Ruiten,
    alert: true,
  },
  alert: true,
  uitleg: 'Transfer naar harten',
};

export const JACOBY_TRANSFER_SCHOPPEN_REGEL: EnkeleBiedRegel = {
  id: 'jacoby_transfer_schoppen',
  naam: 'Jacoby Transfer 2♥ naar Schoppen',
  beschrijving: 'Transfer naar schoppen met minstens een 5-kaart schoppen na 1SA opening',
  prioriteit: 105,
  voorwaarden: {
    ronde: 'eerste_antwoord',
    minKleurlengtes: {
      [CardsKleur.Schoppen]: 5,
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
    kleur: BiedKleur.Harten,
    alert: true,
  },
  alert: true,
  uitleg: 'Transfer naar schoppen',
};

export const JACOBY_ACCEPT_HARTEN_REGEL: EnkeleBiedRegel = {
  id: 'jacoby_accept_harten',
  naam: 'Jacoby acceptatie 2♥',
  beschrijving: 'Opener accepteert verplicht de transfer naar harten',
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
      kleur: BiedKleur.Ruiten,
      type: BodType.Bod,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
    alert: false,
  },
  alert: false,
  uitleg: 'Accepteert transfer naar harten',
};

export const JACOBY_ACCEPT_SCHOPPEN_REGEL: EnkeleBiedRegel = {
  id: 'jacoby_accept_schoppen',
  naam: 'Jacoby acceptatie 2♠',
  beschrijving: 'Opener accepteert verplicht de transfer naar schoppen',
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
      kleur: BiedKleur.Harten,
      type: BodType.Bod,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Schoppen,
    alert: false,
  },
  alert: false,
  uitleg: 'Accepteert transfer naar schoppen',
};

export const JACOBY_TRANSFER_VRAAGBOD_REGELS: EnkeleBiedRegel[] = [
  JACOBY_TRANSFER_HARTEN_REGEL,
  JACOBY_TRANSFER_SCHOPPEN_REGEL,
];

export const JACOBY_OPENER_ACCEPT_REGELS: EnkeleBiedRegel[] = [
  JACOBY_ACCEPT_HARTEN_REGEL,
  JACOBY_ACCEPT_SCHOPPEN_REGEL,
];

export const ALLE_JACOBY_REGELS: EnkeleBiedRegel[] = [
  ...JACOBY_TRANSFER_VRAAGBOD_REGELS,
  ...JACOBY_OPENER_ACCEPT_REGELS,
];
