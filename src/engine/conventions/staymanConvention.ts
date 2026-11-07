/**
 * Sessie 69 — Modulaire Stayman Conventie (WBF Law 40).
 *
 * Bevat:
 * - Triggerdetectie voor Stayman (appliesTo voor zowel responder als opener).
 * - Response Tree voor Stayman:
 *   - Vraagbod: 2♣ door responder met >= 8 HCP en ten minste één 4-kaart hoog (geen 5-kaart hoog).
 *   - Opener antwoordenschema:
 *     - 2♦: Geen 4-kaart hoog (< 4 in zowel ♥ als ♠).
 *     - 2♥: 4-kaart harten (mogelijk ook 4-kaart schoppen).
 *     - 2♠: 4-kaart schoppen (en geen 4-kaart harten).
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
  berekenHcp,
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
 * Controleert of de situatie een Stayman vraagbod door bijbieder betreft.
 */
export function isStaymanResponderSituation(context: BiedContext): boolean {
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
 * Controleert of de situatie een Stayman antwoord door opener betreft (na 1SA - Pas - 2♣ - Pas).
 */
export function isStaymanOpenerSituation(context: BiedContext): boolean {
  // Opener opende zelf 1SA
  const eigenBod = context.eigenVorigBod;
  if (!is1SaBod(eigenBod)) {
    return false;
  }

  // Partner bood 2♣
  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod || partnerBod.niveau !== 2 || partnerBod.kleur !== BiedKleur.Klaveren) {
    return false;
  }

  // RHO heeft gepast
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type !== BodType.Pas) {
    return false;
  }

  return true;
}

/**
 * Trigger-functie: controleert of de biedsituatie Stayman activeert (voor responder OF opener).
 */
export function isStaymanSituation(context: BiedContext): boolean {
  return isStaymanResponderSituation(context) || isStaymanOpenerSituation(context);
}

/**
 * Controleert of de hand van responder geschikt is voor Stayman 2♣:
 * - Minstens 8 HCP
 * - Minimaal één 4-kaart hoog (♠ of ♥)
 * - Geen 5-kaart hoog (want met 5-kaart hoog gebruikt men Jacoby Transfers)
 */
export function kanStaymanVraagbodBieden(hand: Hand): boolean {
  const hcp = berekenHcp(hand);
  if (hcp < 8) return false;

  const lengtes = berekenKleurlengtes(hand);
  const harten = lengtes[CardsKleur.Harten] ?? 0;
  const schoppen = lengtes[CardsKleur.Schoppen] ?? 0;

  // Maximaal 4-kaart in de hoge kleuren (5-kaart hoog gebruikt Jacoby Transfers)
  if (harten > 4 || schoppen > 4) {
    return false;
  }

  // Minstens één 4-kaart hoog
  return harten === 4 || schoppen === 4;
}

/**
 * Evalueert de hand binnen de Stayman conventie en retourneert het toepasselijke bod.
 */
export function bepaalStaymanBod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  // 1. Responder vraagbod
  if (isStaymanResponderSituation(context)) {
    if (kanStaymanVraagbodBieden(hand)) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      };
    }
    return null;
  }

  // 2. Opener antwoordenschema
  if (isStaymanOpenerSituation(context)) {
    const lengtes = berekenKleurlengtes(hand);
    const harten = lengtes[CardsKleur.Harten] ?? 0;
    const schoppen = lengtes[CardsKleur.Schoppen] ?? 0;

    // 2A. 4-kaart Harten (heeft voorrang indien 4-4 in hoog)
    if (harten >= 4) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: false,
      };
    }

    // 2B. 4-kaart Schoppen
    if (schoppen >= 4) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: false,
      };
    }

    // 2C. Geen 4-kaart hoog
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: false,
    };
  }

  return null;
}

/**
 * Response Tree knopen voor Stayman.
 */
export const STAYMAN_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'stayman_vraagbod',
    naam: 'Stayman vraagbod 2♣',
    beschrijving: 'Vraagbod 2♣ met >= 8 HCP en een 4-kaart hoog',
    conditie: (h, ctx) => isStaymanResponderSituation(ctx) && kanStaymanVraagbodBieden(h),
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Stayman: vraagt naar een 4-kaart harten of schoppen',
    },
    prioriteit: 100,
  },
  {
    id: 'stayman_antwoord_harten',
    naam: 'Stayman antwoord 2♥',
    beschrijving: 'Opener toont 4-kaart harten na 2♣',
    conditie: (h, ctx) => isStaymanOpenerSituation(ctx) && (berekenKleurlengtes(h)[CardsKleur.Harten] ?? 0) >= 4,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: false,
      uitleg: '4-kaart harten (toont 4♥, mogelijk ook 4♠)',
    },
    prioriteit: 130,
  },
  {
    id: 'stayman_antwoord_schoppen',
    naam: 'Stayman antwoord 2♠',
    beschrijving: 'Opener toont 4-kaart schoppen na 2♣',
    conditie: (h, ctx) =>
      isStaymanOpenerSituation(ctx) &&
      (berekenKleurlengtes(h)[CardsKleur.Schoppen] ?? 0) >= 4 &&
      (berekenKleurlengtes(h)[CardsKleur.Harten] ?? 0) < 4,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: false,
      uitleg: '4-kaart schoppen (geen 4-kaart harten)',
    },
    prioriteit: 129,
  },
  {
    id: 'stayman_antwoord_geen_hoog',
    naam: 'Stayman antwoord 2♦',
    beschrijving: 'Opener ontkent een 4-kaart hoog na 2♣',
    conditie: (h, ctx) =>
      isStaymanOpenerSituation(ctx) &&
      (berekenKleurlengtes(h)[CardsKleur.Harten] ?? 0) < 4 &&
      (berekenKleurlengtes(h)[CardsKleur.Schoppen] ?? 0) < 4,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: false,
      uitleg: 'Geen 4-kaart hoog',
    },
    prioriteit: 125,
  },
];

/**
 * Atomaire regels voor backwards compatibility.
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

export const FAMILIE_STAYMAN: ConventieFamilie = {
  id: 'stayman',
  naam: 'Stayman 2♣',
  beschrijving: 'Stayman 2♣ conventie over partner 1SA opening (WBF Law 40)',
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: ALLE_STAYMAN_REGELS,
};

/**
 * Modulaire Stayman Conventie definitie.
 */
export const STAYMAN_CONVENTIE: ModulaireConventie = {
  id: 'stayman',
  naam: 'Stayman 2♣',
  beschrijving: 'Modulaire Stayman conventie met response tree (WBF Law 40)',
  categorie: 'sa_antwoorden',
  appliesTo: isStaymanSituation,
  evaluate: bepaalStaymanBod,
  responseTree: STAYMAN_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_STAYMAN,
};
