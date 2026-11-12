/**
 * Sessie 79 — Modulaire Conventie: Stoorgedrag en Lebensohl na Zwakke Twee-Openingen (Leaping Lebensohl).
 *
 * Bevat:
 * - Triggerdetectie voor zwakke 2-openingen (2♦, 2♥, 2♠) en verstoringen daarop.
 * - Leaping Lebensohl sprongbieden op 4-niveau (4♣ / 4♦):
 *   - Over 2♥: 4♣ = 5+ ♣ & 5+ ♠ (14+ HCP); 4♦ = 5+ ♦ & 5+ ♠ (14+ HCP).
 *   - Over 2♠: 4♣ = 5+ ♣ & 5+ ♥ (14+ HCP); 4♦ = 5+ ♦ & 5+ ♥ (14+ HCP).
 *   - Over 2♦: 4♣ = 5+ ♣ & 5+ Hoge kleur (14+ HCP); 4♦ = cuebid/sterke 5-5.
 * - 2NT Lebensohl overzwakbod (13–18 HCP gebalanceerd met stopper).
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
  Rang,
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
 * Controleert of een bod een zwakke twee opening is (2♦, 2♥, 2♠).
 */
function isZwakkeTweeBod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return bod.niveau === 2 && (bod.kleur === BiedKleur.Ruiten || bod.kleur === BiedKleur.Harten || bod.kleur === BiedKleur.Schoppen);
}

/**
 * Bepaalt de kleur van de zwakke 2-opening van de tegenstander (2♦, 2♥, 2♠).
 */
export function bepaalZwakkeTweeKleur(context: BiedContext): BiedKleur | null {
  const { biedverloop } = context;
  if (!biedverloop || biedverloop.length === 0) return null;

  // Zoek naar het eerste reële bod in het biedverloop
  const echteBiedingen = biedverloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length === 0) return null;

  const eersteBod = echteBiedingen[0];
  if (!isZwakkeTweeBod(eersteBod)) return null;

  // De zwakke twee moet zijn uitgebracht door de TEGENSTANDER (niet partner of wezelf)
  if (context.laatsteBiedingTegenstander && isZwakkeTweeBod(context.laatsteBiedingTegenstander)) {
    return context.laatsteBiedingTegenstander.kleur ?? null;
  }

  // Controleer of de tegenstander het openingsbod deed (bijv. 2♥ - Pas - 2NT)
  if (context.laatsteBiedingPartner && isZwakkeTweeBod(context.laatsteBiedingPartner)) {
    // Partner deed het bod -> dit is onze eigen opening, geen vijandige tussenkomst!
    return null;
  }

  return eersteBod.kleur ?? null;
}

/**
 * Controleert of er een zwakke twee stoorsituatie actief is.
 */
export function isWeakTwoInterferenceSituation(context: BiedContext): boolean {
  const { isAanBod } = context;
  if (!isAanBod) return false;

  const zwakkeKleur = bepaalZwakkeTweeKleur(context);
  return zwakkeKleur !== null;
}

/**
 * Converteert BiedKleur of CardsKleur naar CardsKleur.
 */
function naarCardsKleur(kleur: BiedKleur | CardsKleur | null): CardsKleur | null {
  if (!kleur) return null;
  const str = String(kleur);
  if (str === BiedKleur.Schoppen || str === CardsKleur.Schoppen) return CardsKleur.Schoppen;
  if (str === BiedKleur.Harten || str === CardsKleur.Harten) return CardsKleur.Harten;
  if (str === BiedKleur.Ruiten || str === CardsKleur.Ruiten) return CardsKleur.Ruiten;
  if (str === BiedKleur.Klaveren || str === CardsKleur.Klaveren) return CardsKleur.Klaveren;
  return null;
}

/**
 * Controleert of de hand een stopper heeft in de gegeven kleur.
 */
export function heeftWeakTwoStopperInKleur(hand: Hand, kleur: BiedKleur | CardsKleur | null): boolean {
  const cardsKleur = naarCardsKleur(kleur);
  if (!cardsKleur) return false;

  const kaarten = hand.filter((k) => k.kleur === cardsKleur);
  if (kaarten.length === 0) return false;

  const heeftAas = kaarten.some((k) => k.rang === Rang.Aas);
  if (heeftAas) return true;

  const heeftHeer = kaarten.some((k) => k.rang === Rang.Heer);
  if (heeftHeer && kaarten.length >= 2) return true;

  const heeftVrouw = kaarten.some((k) => k.rang === Rang.Vrouw);
  if (heeftVrouw && kaarten.length >= 3) return true;

  return false;
}

/**
 * Evalueert een bod bij stoorgedrag/Leaping Lebensohl rondom zwakke twee-openingen.
 */
export function bepaalWeakTwoInterferenceBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isWeakTwoInterferenceSituation(context)) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;
  const ruitenLengte = lengtes[CardsKleur.Ruiten] ?? 0;
  const klaverenLengte = lengtes[CardsKleur.Klaveren] ?? 0;

  const vijandKleur = bepaalZwakkeTweeKleur(context);

  // 1. Leaping Lebensohl: Sprongbieden op 4-niveau (14+ HCP met 5-5+ tweekleurenspel)
  if (hcp >= 14 && vijandKleur !== null) {
    // A. Over 2♥ (vijand opende 2♥)
    if (vijandKleur === BiedKleur.Harten) {
      if (klaverenLengte >= 5 && schoppenLengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+ in Klaveren en Schoppen, 14+ HCP)',
        };
      }

      if (ruitenLengte >= 5 && schoppenLengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Ruiten,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♦ toont tweekleurenspel (5-5+ in Ruiten en Schoppen, 14+ HCP)',
        };
      }
    }

    // B. Over 2♠ (vijand opende 2♠)
    if (vijandKleur === BiedKleur.Schoppen) {
      if (klaverenLengte >= 5 && hartenLengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+ in Klaveren en Harten, 14+ HCP)',
        };
      }

      if (ruitenLengte >= 5 && hartenLengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Ruiten,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♦ toont tweekleurenspel (5-5+ in Ruiten en Harten, 14+ HCP)',
        };
      }
    }

    // C. Over 2♦ (vijand opende 2♦)
    if (vijandKleur === BiedKleur.Ruiten) {
      if (klaverenLengte >= 5 && (schoppenLengte >= 5 || hartenLengte >= 5)) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+ in Klaveren en een Hoge Kleur, 14+ HCP)',
        };
      }
    }
  }

  // 2. Lebensohl 2NT overzwakbod (13–18 HCP gebalanceerd met stopper)
  if (hcp >= 13 && hcp <= 18 && vijandKleur !== null && heeftWeakTwoStopperInKleur(hand, vijandKleur)) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: 'Lebensohl 2SA: vraag naar verdeling/outside strength over zwakke 2-opening',
    };
  }

  return null;
}

/**
 * Beslisboom knopen voor Zwakke Twee Stoorgedrag & Leaping Lebensohl.
 */
export const WEAK_TWO_INTERFERENCE_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'leaping_lebensohl_4klaveren',
    naam: 'Leaping Lebensohl 4♣',
    beschrijving: 'Sprongbod 4♣ toont 5-5+ tweekleurenspel (14+ HCP) over zwakke 2-opening',
    conditie: (h, ctx) => {
      const bod = bepaalWeakTwoInterferenceBod(h, ctx);
      return bod !== null && bod.niveau === 4 && bod.kleur === BiedKleur.Klaveren;
    },
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+)',
    },
    alert: true,
    prioriteit: 120,
  },
  {
    id: 'leaping_lebensohl_4ruiten',
    naam: 'Leaping Lebensohl 4♦',
    beschrijving: 'Sprongbod 4♦ toont 5-5+ tweekleurenspel (14+ HCP) over zwakke 2-opening',
    conditie: (h, ctx) => {
      const bod = bepaalWeakTwoInterferenceBod(h, ctx);
      return bod !== null && bod.niveau === 4 && bod.kleur === BiedKleur.Ruiten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Leaping Lebensohl: 4♦ toont tweekleurenspel (5-5+)',
    },
    alert: true,
    prioriteit: 119,
  },
  {
    id: 'weak_two_lebensohl_2sa',
    naam: 'Lebensohl 2SA over zwakke 2',
    beschrijving: '2SA overzwakbod (13-18 HCP) met stopper over zwakke 2-opening',
    conditie: (h, ctx) => {
      const bod = bepaalWeakTwoInterferenceBod(h, ctx);
      return bod !== null && bod.niveau === 2 && bod.kleur === BiedKleur.SansAtout;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: 'Lebensohl 2SA: vraag naar verdeling/outside strength over zwakke 2-opening',
    },
    alert: true,
    prioriteit: 115,
  },
];

/**
 * Modulaire conventiedefinitie voor Zwakke Twee Stoorgedrag & Leaping Lebensohl.
 */
export const WEAK_TWO_INTERFERENCE_CONVENTIE: ModulaireConventie = {
  id: 'weak_two_interference',
  naam: 'Zwakke Twee Stoorgedrag & Leaping Lebensohl',
  beschrijving: 'Conventie voor Leaping Lebensohl sprongbieden en stoorgedrag rondom zwakke 2-openingen',
  categorie: 'verdediging',
  appliesTo: isWeakTwoInterferenceSituation,
  evaluate: bepaalWeakTwoInterferenceBod,
  responseTree: WEAK_TWO_INTERFERENCE_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => ({
    id: 'weak_two_interference',
    naam: 'Leaping Lebensohl',
    beschrijving: 'Leaping Lebensohl over zwakke 2-openingen',
    categorie: 'verdediging',
    ingeschakeld: true,
    regels: [
      {
        id: 'leaping_lebensohl_4c',
        naam: '4♣ Leaping Lebensohl',
        beschrijving: 'Tweekleurenspel (5-5+) met 4♣ sprongbod',
        prioriteit: 120,
        voorwaarden: { minHcp: 14 },
        bod: {
          type: BodType.Bod,
          niveau: 4,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+)',
        },
        alert: true,
        uitleg: 'Leaping Lebensohl: 4♣ toont tweekleurenspel (5-5+)',
      },
    ],
  }),
};
