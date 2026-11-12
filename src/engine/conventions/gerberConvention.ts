/**
 * Sessie 109 — Modulaire Gerber Conventie (NBB Groen 5).
 *
 * 4♣ Azen-vraagbod direct na 1SA of 2SA opening (wanneer useGerber actief is).
 *
 * Antwoorden van opener:
 * - 4♦ = 0 of 4 Azen
 * - 4♥ = 1 Aas
 * - 4♠ = 2 Azen
 * - 4SA = 3 Azen
 *
 * Vervolg:
 * - 4SA door vrager na antwoord is afzwaaien / eindbod.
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
  type Hand,
  Rang,
} from '../../types/cards';
import {
  berekenHcp,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';

function is1SaOf2SaBod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return (bod.niveau === 1 || bod.niveau === 2) && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of de situatie geschikt is voor Gerber 4♣:
 * 1. Partner opende 1SA of 2SA (en optioneel no-interfering passes).
 */
export function isGerberSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length === 0) return false;

  const n = biedverloop.length;

  // Partner opende 1SA/2SA direct voor ons: [1SA/2SA] of [Pas, 1SA/2SA]
  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || !is1SaOf2SaBod(partnerBod)) return false;

  // Er mag geen tussenbod zijn van tegenstander
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type === BodType.Bod) {
    return false;
  }

  if (n === 1 && is1SaOf2SaBod(biedverloop[0])) return true;
  if (n === 2 && biedverloop[0].type === BodType.Pas && is1SaOf2SaBod(biedverloop[1])) return true;

  return false;
}

/**
 * Controleert of opener moet antwoorden op partner's Gerber 4♣ bod.
 */
export function isGerberResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 1].type === BodType.Pas ? biedverloop[n - 2] : biedverloop[n - 1];

  return (
    partnerBod.type === BodType.Bod &&
    partnerBod.niveau === 4 &&
    partnerBod.kleur === BiedKleur.Klaveren &&
    (partnerBod.alert === true || partnerBod.uitleg?.toLowerCase().includes('gerber') === true)
  );
}

/**
 * Bepaalt de Gerber 4♣ azen-vraagbieding voor responder.
 */
export function bepaalGerberBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isGerberSituation(context)) return null;

  const hcp = berekenHcp(hand);
  // Gerber vereist sleminteresse na 1SA/2SA (15+ HCP)
  if (hcp < 15) return null;

  return {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.Klaveren,
    alert: true,
    uitleg: 'Gerber 4♣: Azen-vraagbod na 1SA/2SA opening',
  };
}

/**
 * Bepaalt het antwoord op Gerber 4♣ op basis van het aantal azen in hand.
 */
export function bepaalGerberAntwoord(hand: Hand, context: BiedContext): Bieding | null {
  if (!isGerberResponseSituation(context)) return null;

  const azen = hand.filter(k => k.rang === Rang.Aas).length;

  if (azen === 0 || azen === 4) {
    return {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: `Gerber antwoord: 4♦ = ${azen === 4 ? '4 Azen' : '0 Azen'}`,
    };
  }

  if (azen === 1) {
    return {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Gerber antwoord: 4♥ = 1 Aas',
    };
  }

  if (azen === 2) {
    return {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'Gerber antwoord: 4♠ = 2 Azen',
    };
  }

  return {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.SansAtout,
    alert: true,
    uitleg: 'Gerber antwoord: 4SA = 3 Azen',
  };
}

export const GERBER_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'gerber_4c',
    naam: 'Gerber 4♣',
    beschrijving: 'Azen-vraagbod direct na 1SA/2SA opening',
    conditie: (h, ctx) => isGerberSituation(ctx) && berekenHcp(h) >= 15,
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Gerber 4♣: Azen-vraagbod na 1SA/2SA opening',
    },
    prioriteit: 125,
  },
];

export const GERBER_4C_REGEL: EnkeleBiedRegel = {
  id: 'gerber_4c',
  naam: 'Gerber 4♣',
  beschrijving: 'Azen-vraagbod op 1SA/2SA opening',
  prioriteit: 125,
  voorwaarden: {
    ronde: 'eerste_antwoord',
    minHcp: 15,
  },
  bod: {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.Klaveren,
    alert: true,
  },
  alert: true,
  uitleg: 'Gerber 4♣: Azen-vraagbod na 1SA/2SA opening',
};

export const FAMILIE_GERBER: ConventieFamilie = {
  id: 'gerber',
  naam: 'Gerber 4♣',
  beschrijving: 'Gerber 4♣ Azenvragen op 1SA/2SA opening',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [GERBER_4C_REGEL],
};

export const GERBER_CONVENTIE: ModulaireConventie = {
  id: 'gerber',
  naam: 'Gerber 4♣',
  beschrijving: '4♣ Azenvragen na 1SA/2SA opening',
  categorie: 'slemconventies',
  appliesTo: (ctx) => isGerberSituation(ctx) || isGerberResponseSituation(ctx),
  evaluate: (h, ctx) => {
    if (isGerberSituation(ctx)) return bepaalGerberBod(h, ctx);
    if (isGerberResponseSituation(ctx)) return bepaalGerberAntwoord(h, ctx);
    return null;
  },
  responseTree: GERBER_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_GERBER,
};
