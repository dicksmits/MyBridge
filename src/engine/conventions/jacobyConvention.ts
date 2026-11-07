/**
 * Sessie 69 — Modulaire Jacoby Transfers Conventie (WBF Law 40).
 *
 * Bevat:
 * - Triggerdetectie voor Jacoby Transfers (appliesTo voor zowel responder als opener).
 * - Response Tree voor Jacoby Transfers:
 *   - Vraagbiedingen (transfers):
 *     - 2♦ = Transfer naar harten (bij minstens 5-kaart harten).
 *     - 2♥ = Transfer naar schoppen (bij minstens 5-kaart schoppen).
 *   - Opener acceptatieschema:
 *     - Verplichte acceptatie op niveau 2: 2♥ na 2♦, 2♠ na 2♥.
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type ConventieFamilie,
  type EnkeleBiedRegel,
} from '../../types/bidding';
import {
  Kleur as CardsKleur,
  type Hand,
} from '../../types/cards';
import {
  berekenKleurlengtes,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';

/**
 * Controleert of een bieding een 1SA-opening is.
 */
function is1SaBod(bieding?: Bieding | null): boolean {
  if (!bieding || bieding.type !== BodType.Bod) return false;
  return bieding.niveau === 1 && (bieding.isSansAtout === true || bieding.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of de situatie een Jacoby Transfer vraagbod door bijbieder betreft.
 */
export function isJacobyResponderSituation(context: BiedContext): boolean {
  // Partner opende 1SA
  if (!is1SaBod(context.laatsteBiedingPartner)) {
    return false;
  }

  // RHO heeft gepast of geen tussenbieding
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type !== BodType.Pas) {
    return false;
  }

  // Responder heeft zelf nog niet geboden (eerste antwoord)
  if (context.ronde && context.ronde !== 'eerste_antwoord') {
    return false;
  }

  return true;
}

/**
 * Controleert of de situatie een Jacoby Transfer acceptatie door opener betreft (na 1SA - Pas - 2♦/2♥ - Pas).
 */
export function isJacobyOpenerSituation(context: BiedContext): boolean {
  // Opener opende zelf 1SA
  const eigenBod = context.eigenVorigBod;
  if (!is1SaBod(eigenBod)) {
    return false;
  }

  // Partner bood 2♦ of 2♥
  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod || partnerBod.niveau !== 2) {
    return false;
  }

  if (partnerBod.kleur !== BiedKleur.Ruiten && partnerBod.kleur !== BiedKleur.Harten) {
    return false;
  }

  // RHO heeft gepast
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type !== BodType.Pas) {
    return false;
  }

  return true;
}

/**
 * Trigger-functie: controleert of de biedsituatie Jacoby Transfers activeert (voor responder OF opener).
 */
export function isJacobySituation(context: BiedContext): boolean {
  return isJacobyResponderSituation(context) || isJacobyOpenerSituation(context);
}

/**
 * Evalueert de hand binnen de Jacoby Transfers conventie en retourneert het toepasselijke bod.
 */
export function bepaalJacobyBod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  // 1. Responder transferbod
  if (isJacobyResponderSituation(context)) {
    const lengtes = berekenKleurlengtes(hand);
    const harten = lengtes[CardsKleur.Harten] ?? 0;
    const schoppen = lengtes[CardsKleur.Schoppen] ?? 0;

    // Met 5+ harten (bij gelijke lengte harten/schoppen 5-5 transferen naar harten eerst)
    if (harten >= 5 && harten >= schoppen) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      };
    }

    // Met 5+ schoppen
    if (schoppen >= 5) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      };
    }

    return null;
  }

  // 2. Opener transfer acceptatie
  if (isJacobyOpenerSituation(context)) {
    const partnerBod = context.laatsteBiedingPartner;
    if (!partnerBod) return null;

    if (partnerBod.kleur === BiedKleur.Ruiten) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: false,
      };
    }

    if (partnerBod.kleur === BiedKleur.Harten) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: false,
      };
    }
  }

  return null;
}

/**
 * Response Tree knopen voor Jacoby Transfers.
 */
export const JACOBY_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'jacoby_transfer_harten',
    naam: 'Jacoby Transfer 2♦ naar Harten',
    beschrijving: 'Transfer naar harten met minstens een 5-kaart harten na 1SA opening',
    conditie: (h, ctx) => {
      if (!isJacobyResponderSituation(ctx)) return false;
      const l = berekenKleurlengtes(h);
      const harten = l[CardsKleur.Harten] ?? 0;
      const schoppen = l[CardsKleur.Schoppen] ?? 0;
      return harten >= 5 && harten >= schoppen;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Transfer naar harten',
    },
    prioriteit: 105,
  },
  {
    id: 'jacoby_transfer_schoppen',
    naam: 'Jacoby Transfer 2♥ naar Schoppen',
    beschrijving: 'Transfer naar schoppen met minstens een 5-kaart schoppen na 1SA opening',
    conditie: (h, ctx) => {
      if (!isJacobyResponderSituation(ctx)) return false;
      const l = berekenKleurlengtes(h);
      const schoppen = l[CardsKleur.Schoppen] ?? 0;
      const harten = l[CardsKleur.Harten] ?? 0;
      return schoppen >= 5 && schoppen > harten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Transfer naar schoppen',
    },
    prioriteit: 105,
  },
  {
    id: 'jacoby_accept_harten',
    naam: 'Jacoby acceptatie 2♥',
    beschrijving: 'Opener accepteert verplicht de transfer naar harten',
    conditie: (_h, ctx) => isJacobyOpenerSituation(ctx) && ctx.laatsteBiedingPartner?.kleur === BiedKleur.Ruiten,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: false,
      uitleg: 'Accepteert transfer naar harten',
    },
    prioriteit: 130,
  },
  {
    id: 'jacoby_accept_schoppen',
    naam: 'Jacoby acceptatie 2♠',
    beschrijving: 'Opener accepteert verplicht de transfer naar schoppen',
    conditie: (_h, ctx) => isJacobyOpenerSituation(ctx) && ctx.laatsteBiedingPartner?.kleur === BiedKleur.Harten,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: false,
      uitleg: 'Accepteert transfer naar schoppen',
    },
    prioriteit: 130,
  },
];

/**
 * Atomaire regels voor backwards compatibility.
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

export const FAMILIE_JACOBY: ConventieFamilie = {
  id: 'jacoby_transfers',
  naam: 'Jacoby Transfers',
  beschrijving: 'Jacoby Transfers over partner 1SA opening (WBF Law 40)',
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: ALLE_JACOBY_REGELS,
};

/**
 * Modulaire Jacoby Transfers Conventie definitie.
 */
export const JACOBY_CONVENTIE: ModulaireConventie = {
  id: 'jacoby_transfers',
  naam: 'Jacoby Transfers (2♦ / 2♥)',
  beschrijving: 'Modulaire Jacoby Transfers conventie met response tree (WBF Law 40)',
  categorie: 'sa_antwoorden',
  appliesTo: isJacobySituation,
  evaluate: bepaalJacobyBod,
  responseTree: JACOBY_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_JACOBY,
};
