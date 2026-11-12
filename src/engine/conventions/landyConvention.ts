/**
 * Sessie 75 — Modulaire Conventie: Landy (WBF Law 40B & Law 18).
 *
 * Verdedigingsconventie tegen een vijandelijke 1SA-opening:
 * - 2♣ toont een tweekleurenspel in de hoge kleuren (♠ en ♥, minstens 4-4 verdeling).
 * - Kracht: ca. 8–16 HCP met distributie.
 * - Antwoordenschema voor responder:
 *   - 2♥ / 2♠: voorkeur voor harten of schoppen (zwak/constructief, 0-10 HCP).
 *   - 2♦: relais / vraagbod naar de langste of beste hoge kleur bij gelijke fit of zonder fit.
 *   - 3♥ / 3♠: inviterend met fit (10-12 HCP).
 *   - 4♥ / 4♠: direct manchebod met fit (12+ HCP).
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type ConventieFamilie,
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
 * Controleert of een biedactie een 1SA bod is.
 */
export function is1SaBod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return bod.niveau === 1 && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of de veiling gestart is met een daadwerkelijke 1SA-opening.
 * De opening (het eerste niet-pas bod in het spel) MOET een 1SA-bod zijn.
 */
export function is1NTOpeningAuction(biedverloop?: readonly Bieding[]): boolean {
  if (!biedverloop || biedverloop.length === 0) return false;

  const openIndex = biedverloop.findIndex((b) => b.type === BodType.Bod);
  if (openIndex === -1) return false;

  return is1SaBod(biedverloop[openIndex]);
}

/**
 * Controleert of de huidige situatie een geldige verdedigingspositie tegen een 1SA-opening is.
 *
 * Dit geldt uitsluitend:
 * 1. Direct na een 1SA-opening (RHO opende 1SA)
 * 2. In uitpas/balancing positie na 1SA - Pas - Pas (LHO opende 1SA)
 *
 * Er mogen GEEN eerdere kleur- of SA-biedingen in de veiling zijn voor of na de 1SA-opening.
 */
export function is1NTDefenseOvercallSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length === 0) return false;

  if (!is1NTOpeningAuction(biedverloop)) return false;

  // Er mag EXACT één echt bod in het biedverloop zijn (de 1SA-opening)
  const echteBiedingen = biedverloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 1) return false;

  const openIndex = biedverloop.findIndex((b) => b.type === BodType.Bod);
  const n = biedverloop.length;

  // Directe positie: 1SA opening staat direct aan het einde van het verloop
  if (openIndex === n - 1) return true;

  // Uitpaspositie (balancing): 1SA - Pas - Pas
  if (
    openIndex === n - 3 &&
    biedverloop[n - 2].type === BodType.Pas &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Controleert of het biedverloop een situatie is waarin Landy kan worden toegepast:
 * 1. Tegenstander heeft 1SA geopend en speler kan volgbieden (direct of in 4e hand na passen).
 * 2. Partner heeft Landy 2♣ tussengeboden en responder moet antwoorden.
 */
export function isLandySituation(context: BiedContext): boolean {
  return isLandyOvercallSituation(context) || isLandyResponseSituation(context);
}

/**
 * Controleert of de speler een Landy 2♣ volgbod kan doen na een vijandelijke 1SA opening.
 */
export function isLandyOvercallSituation(context: BiedContext): boolean {
  return is1NTDefenseOvercallSituation(context);
}

/**
 * Controleert of partner een Landy 2♣ volgbod heeft gedaan en responder moet antwoorden.
 */
export function isLandyResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 3) return false;

  if (!is1NTOpeningAuction(biedverloop)) return false;

  const n = biedverloop.length;

  // Directe reactie: [..., 1SA, 2♣ (Landy), Pas]
  if (
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 2].niveau === 2 &&
    biedverloop[n - 2].kleur === BiedKleur.Klaveren &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Bepaalt het Landy 2♣ tussenbod indien de hand voldoet aan de eisen.
 */
export function bepaalLandyBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isLandyOvercallSituation(context)) return null;

  const hcp = berekenHcp(hand);
  // Landy vereist speelkracht: 8-16 HCP
  if (hcp < 8 || hcp > 16) return null;

  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;

  // Minstens 4-4 in de hoge kleuren (♠ en ♥)
  if (schoppenLengte >= 4 && hartenLengte >= 4) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Landy: tweekleurenspel in beide hoge kleuren (♠ en ♥, minstens 4-4)',
    };
  }

  return null;
}

/**
 * Bepaalt het antwoord van responder na partner's Landy 2♣ bod.
 */
export function bepaalLandyAntwoord(hand: Hand, context: BiedContext): Bieding | null {
  if (!isLandyResponseSituation(context)) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;

  // Manchekracht met fit (12+ HCP):
  if (hcp >= 12) {
    if (schoppenLengte > hartenLengte && schoppenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
        uitleg: 'Landy antwoord: manchebod in ♠ met sterke fit',
      };
    }
    if (hartenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
        uitleg: 'Landy antwoord: manchebod in ♥ met sterke fit',
      };
    }
  }

  // Inviterend met fit (10-11 HCP):
  if (hcp >= 10) {
    if (schoppenLengte > hartenLengte && schoppenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
        uitleg: 'Landy antwoord: inviterend bod in ♠',
      };
    }
    if (hartenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
        uitleg: 'Landy antwoord: inviterend bod in ♥',
      };
    }
  }

  // Normaal / Zwak antwoord (0-9 HCP):
  // Kies de langste hoge kleur:
  if (schoppenLengte > hartenLengte) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      uitleg: 'Landy antwoord: voorkeur voor ♠',
    };
  }

  if (hartenLengte > schoppenLengte) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      uitleg: 'Landy antwoord: voorkeur voor ♥',
    };
  }

  // Bij gelijke lengte:
  // Als minimaal 3-3: kies 2♥ (goedkoopste hoge bod)
  if (hartenLengte >= 3) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      uitleg: 'Landy antwoord: gelijke fit, kies goedkoopste hoge kleur (♥)',
    };
  }

  // Zonder fit (bijv. 2-2 hoog): 2♦ relais vraagt naar beste hoge kleur van de volbieder
  return {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Ruiten,
    alert: true,
    uitleg: 'Landy relais: vraag naar partner’s beste/langste hoge kleur',
  };
}

/**
 * Response tree knopen voor Landy.
 */
export const LANDY_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'landy_overcall',
    naam: 'Landy 2♣ tussenbod',
    beschrijving: 'Tweekleurenspel in ♠ en ♥ (minstens 4-4, 8-16 HCP)',
    conditie: (hand, context) => isLandyOvercallSituation(context) && bepaalLandyBod(hand, context) !== null,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Landy: tweekleurenspel in beide hoge kleuren (♠ en ♥, minstens 4-4)',
    },
    alert: true,
  },
  {
    id: 'landy_response_harten',
    naam: 'Landy antwoord 2♥',
    beschrijving: 'Voorkeur voor harten',
    conditie: (hand, context) => {
      const bod = bepaalLandyAntwoord(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Harten && bod.niveau === 2;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      uitleg: 'Landy antwoord: voorkeur voor ♥',
    },
  },
  {
    id: 'landy_response_schoppen',
    naam: 'Landy antwoord 2♠',
    beschrijving: 'Voorkeur voor schoppen',
    conditie: (hand, context) => {
      const bod = bepaalLandyAntwoord(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Schoppen && bod.niveau === 2;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      uitleg: 'Landy antwoord: voorkeur voor ♠',
    },
  },
  {
    id: 'landy_response_relais',
    naam: 'Landy antwoord 2♦ relais',
    beschrijving: 'Vraag naar partner’s beste hoge kleur',
    conditie: (hand, context) => {
      const bod = bepaalLandyAntwoord(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Ruiten && bod.niveau === 2;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Landy relais: vraag naar partner’s beste/langste hoge kleur',
    },
    alert: true,
  },
];

/**
 * Modulaire conventiedefinitie voor Landy.
 */
export const LANDY_CONVENTIE: ModulaireConventie = {
  id: 'landy',
  naam: 'Landy',
  beschrijving: 'Verdediging tegen 1SA met beide hoge kleuren via kunstmatig 2♣ bod',
  categorie: 'verdediging',
  appliesTo: isLandySituation,
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    if (isLandyOvercallSituation(context)) {
      return bepaalLandyBod(hand, context);
    }
    if (isLandyResponseSituation(context)) {
      return bepaalLandyAntwoord(hand, context);
    }
    return null;
  },
  responseTree: LANDY_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => ({
    id: 'landy',
    naam: 'Landy',
    beschrijving: 'Verdedigingsconventie tegen 1SA met 4-4+ in de hoge kleuren',
    categorie: 'verdediging',
    ingeschakeld: true,
    regels: [
      {
        id: 'landy_2klaveren',
        naam: '2♣ Landy tussenbod',
        beschrijving: 'Tweekleurenspel in de hoge kleuren (♠ en ♥)',
        prioriteit: 85,
        voorwaarden: { minHcp: 8, maxHcp: 16, minVierkaartenHoog: 2 },
        bod: {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Landy: tweekleurenspel in beide hoge kleuren (♠ en ♥, minstens 4-4)',
        },
        alert: true,
        uitleg: 'Landy: tweekleurenspel in beide hoge kleuren (♠ en ♥, minstens 4-4)',
      },
    ],
  }),
};
