/**
 * Sessie 77 — Modulaire Conventie: Lebensohl na 1SA-opening (Fase 1: 2NT Wachtbod & Zwakke Biedingen).
 *
 * Bevat:
 * - Triggerdetectie wanneer onze 1SA-opening wordt gestoord door een natuurlijk tussenbod op 2-niveau.
 * - 2NT Kunstmatig Wachtbod / Relais: dwingt opener tot 3♣ voor zwakke afzwaai (0–7 HCP) in een 5+-kaart.
 * - Opener verplichte 3♣ herbieding na 2NT.
 * - Responder afzwaaien: passen op 3♣ met ♣, of 3-niveau kleur bieden met ♦/♥/♠.
 * - Directe 3-niveau inviterende bieden (8–11 HCP) met een 5+-kaart (snel = geen stopper).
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
 * Controleert of een bieding een 1SA-opening is.
 */
function is1SaBod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return bod.niveau === 1 && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of een bieding een natuurlijk tussenbod op 2-niveau is (2♣, 2♦, 2♥, 2♠).
 */
function isNatuurlijk2NiveauTussenbod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return bod.niveau === 2 && bod.kleur !== BiedKleur.SansAtout;
}

/**
 * Controleert of de context een Lebensohl responder situatie is:
 * 1SA (partner) - 2x (tegenspeler) - ? (responder)
 */
export function isLebensohlResponderSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;

  // Direct na 1SA - 2x: [1SA, 2x]
  if (n === 2 && is1SaBod(biedverloop[0]) && isNatuurlijk2NiveauTussenbod(biedverloop[1])) {
    return true;
  }

  // Na 1SA - Pas - Pas - 2x: [1SA, Pas, Pas, 2x] (4e positie tussenbod, responder aan zet)
  if (
    n === 4 &&
    is1SaBod(biedverloop[0]) &&
    biedverloop[1].type === BodType.Pas &&
    biedverloop[2].type === BodType.Pas &&
    isNatuurlijk2NiveauTussenbod(biedverloop[3])
  ) {
    return true;
  }

  // Ook via helper context velden:
  if (is1SaBod(context.laatsteBiedingPartner) && isNatuurlijk2NiveauTussenbod(context.laatsteBiedingTegenstander)) {
    return true;
  }

  return false;
}

/**
 * Controleert of opener aan zet is na partner's 2NT wachtbod:
 * 1SA - 2x - 2NT - Pas
 */
export function isLebensohlOpenerSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 4) {
    // Check fallback context fields
    if (
      is1SaBod(context.eigenVorigBod) &&
      context.laatsteBiedingPartner &&
      context.laatsteBiedingPartner.type === BodType.Bod &&
      context.laatsteBiedingPartner.niveau === 2 &&
      context.laatsteBiedingPartner.kleur === BiedKleur.SansAtout
    ) {
      return true;
    }
    return false;
  }

  const n = biedverloop.length;

  // Pattern: [1SA, 2x, 2NT, Pas/X]
  if (
    is1SaBod(biedverloop[n - 4]) &&
    isNatuurlijk2NiveauTussenbod(biedverloop[n - 3]) &&
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 2].niveau === 2 &&
    biedverloop[n - 2].kleur === BiedKleur.SansAtout &&
    (biedverloop[n - 1].type === BodType.Pas || biedverloop[n - 1].type === BodType.Double)
  ) {
    return true;
  }

  return false;
}

/**
 * Controleert of responder aan zet is na opener's verplichte 3♣ bod:
 * 1SA - 2x - 2NT - Pas - 3♣ - Pas
 */
export function isLebensohlResponderRebidSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 6) {
    // Check fallback context fields
    if (
      context.laatsteBiedingPartner &&
      context.laatsteBiedingPartner.type === BodType.Bod &&
      context.laatsteBiedingPartner.niveau === 3 &&
      context.laatsteBiedingPartner.kleur === BiedKleur.Klaveren
    ) {
      return true;
    }
    return false;
  }

  const n = biedverloop.length;

  // Pattern: [1SA, 2x, 2NT, Pas, 3♣, Pas]
  if (
    is1SaBod(biedverloop[n - 6]) &&
    isNatuurlijk2NiveauTussenbod(biedverloop[n - 5]) &&
    biedverloop[n - 4].type === BodType.Bod &&
    biedverloop[n - 4].niveau === 2 &&
    biedverloop[n - 4].kleur === BiedKleur.SansAtout &&
    biedverloop[n - 3].type === BodType.Pas &&
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 2].niveau === 3 &&
    biedverloop[n - 2].kleur === BiedKleur.Klaveren &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Hoofdtrigger voor Lebensohl.
 */
export function isLebensohlSituation(context: BiedContext): boolean {
  return (
    isLebensohlResponderSituation(context) ||
    isLebensohlOpenerSituation(context) ||
    isLebensohlResponderRebidSituation(context)
  );
}

/**
 * Vindt de langste kleur in de hand (exclusief SansAtout).
 */
function vindLangsteKleur(hand: Hand): { kleur: BiedKleur; lengte: number; cardsKleur: CardsKleur } {
  const lengtes = berekenKleurlengtes(hand);
  const volgorde: Array<{ kleur: BiedKleur; cardsKleur: CardsKleur }> = [
    { kleur: BiedKleur.Schoppen, cardsKleur: CardsKleur.Schoppen },
    { kleur: BiedKleur.Harten, cardsKleur: CardsKleur.Harten },
    { kleur: BiedKleur.Ruiten, cardsKleur: CardsKleur.Ruiten },
    { kleur: BiedKleur.Klaveren, cardsKleur: CardsKleur.Klaveren },
  ];

  let beste = volgorde[3];
  let maxLengte = lengtes[beste.cardsKleur] ?? 0;

  for (const item of volgorde) {
    const l = lengtes[item.cardsKleur] ?? 0;
    if (l > maxLengte) {
      maxLengte = l;
      beste = item;
    }
  }

  return { kleur: beste.kleur, lengte: maxLengte, cardsKleur: beste.cardsKleur };
}

/**
 * Evalueert het Lebensohl bod voor de huidige speler en hand.
 */
export function bepaalLebensohlBod(hand: Hand, context: BiedContext): Bieding | null {
  const hcp = berekenHcp(hand);

  // 1. Responder eerste reactie na 1SA - (2x)
  if (isLebensohlResponderSituation(context)) {
    const langste = vindLangsteKleur(hand);

    // Zwakke hand (0-7 HCP) met 5+-kaart: 2NT Wachtbod / Relais
    if (hcp <= 7 && langste.lengte >= 5) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: 'Lebensohl 2SA: wachtbod/relais (dwingt opener tot 3♣)',
      };
    }

    // Inviterende hand (8-11 HCP) met 5+-kaart: direct 3-niveau bod in de eigen kleur (snel = geen stopper)
    if (hcp >= 8 && hcp <= 11 && langste.lengte >= 5) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: langste.kleur,
        alert: false,
        uitleg: `Direct 3-niveau bod (${langste.kleur}): inviterend met 5+-kaart (geen stopper / snel)`,
      };
    }

    return null;
  }

  // 2. Opener verplichte herbieding na 1SA - (2x) - 2NT - (Pas)
  if (isLebensohlOpenerSituation(context)) {
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Lebensohl: verplicht 3♣ antwoord na 2SA wachtbod',
    };
  }

  // 3. Responder afzwaai na 1SA - (2x) - 2NT - (Pas) - 3♣ - (Pas)
  if (isLebensohlResponderRebidSituation(context)) {
    const langste = vindLangsteKleur(hand);

    // Indien de zwakke kleur Klaveren is: Pas op 3♣
    if (langste.kleur === BiedKleur.Klaveren) {
      return {
        type: BodType.Pas,
        uitleg: 'Lebensohl afzwaaien: pas op 3♣ met lange klaveren',
      };
    }

    // Indien een andere lange kleur (♦, ♥, ♠): Bied die kleur op 3-niveau
    if (langste.lengte >= 5) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: langste.kleur,
        alert: false,
        uitleg: `Lebensohl afzwaaien: zwak met lange ${langste.kleur}`,
      };
    }

    return { type: BodType.Pas };
  }

  return null;
}

/**
 * Response tree knopen voor Lebensohl (Fase 1).
 */
export const LEBENSOHL_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'lebensohl_2sa_wachtbod',
    naam: 'Lebensohl 2SA Wachtbod',
    beschrijving: 'Relais naar 3♣ met zwakke hand (0-7 HCP) en 5+-kaart',
    conditie: (h, ctx) => isLebensohlResponderSituation(ctx) && berekenHcp(h) <= 7,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: 'Lebensohl 2SA: wachtbod/relais (dwingt opener tot 3♣)',
    },
    alert: true,
    prioriteit: 110,
  },
  {
    id: 'lebensohl_direct_3niveau_invitatie',
    naam: 'Lebensohl direct 3-niveau bod',
    beschrijving: 'Inviterend (8-11 HCP) met 5+-kaart zonder stopper',
    conditie: (h, ctx) => isLebensohlResponderSituation(ctx) && berekenHcp(h) >= 8 && berekenHcp(h) <= 11,
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Schoppen,
      alert: false,
      uitleg: 'Direct 3-niveau bod: inviterend met 5+-kaart (geen stopper / snel)',
    },
    prioriteit: 105,
  },
  {
    id: 'lebensohl_opener_3klaveren',
    naam: 'Lebensohl opener 3♣ verplicht',
    beschrijving: 'Verplicht 3♣ antwoord na 2SA wachtbod',
    conditie: (_h, ctx) => isLebensohlOpenerSituation(ctx),
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Lebensohl: verplicht 3♣ antwoord na 2SA wachtbod',
    },
    alert: true,
    prioriteit: 120,
  },
  {
    id: 'lebensohl_responder_afzwaai_pas',
    naam: 'Lebensohl afzwaai pas op 3♣',
    beschrijving: 'Pas op 3♣ met zwakke klaveren hand',
    conditie: (h, ctx) =>
      isLebensohlResponderRebidSituation(ctx) &&
      vindLangsteKleur(h).kleur === BiedKleur.Klaveren,
    bod: {
      type: BodType.Pas,
      uitleg: 'Lebensohl afzwaaien: pas op 3♣ met lange klaveren',
    },
    prioriteit: 115,
  },
  {
    id: 'lebensohl_responder_afzwaai_kleur',
    naam: 'Lebensohl afzwaai 3-niveau kleur',
    beschrijving: 'Correctie naar 3♦, 3♥ of 3♠ met zwakke 5+-kaart',
    conditie: (h, ctx) =>
      isLebensohlResponderRebidSituation(ctx) &&
      vindLangsteKleur(h).kleur !== BiedKleur.Klaveren,
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Ruiten,
      alert: false,
      uitleg: 'Lebensohl afzwaaien: zwak met lange kleur',
    },
    prioriteit: 114,
  },
];

/**
 * Modulaire Lebensohl Conventie definitie.
 */
export const LEBENSOHL_CONVENTIE: ModulaireConventie = {
  id: 'lebensohl',
  naam: 'Lebensohl (Fase 1)',
  beschrijving: 'Lebensohl 2SA wachtbod en afzwaaischema na vijandelijk tussenbod op 1SA',
  categorie: 'sa_antwoorden',
  appliesTo: isLebensohlSituation,
  evaluate: bepaalLebensohlBod,
  responseTree: LEBENSOHL_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => ({
    id: 'lebensohl',
    naam: 'Lebensohl',
    beschrijving: 'Lebensohl 2NT wachtbod over 1SA - (2x)',
    categorie: 'sa_antwoorden',
    ingeschakeld: true,
    regels: [
      {
        id: 'lebensohl_2nt_wachtbod',
        naam: 'Lebensohl 2SA',
        beschrijving: 'Relais naar 3♣ (zwak afzwaaien of traag mancheforcing)',
        prioriteit: 110,
        voorwaarden: { maxHcp: 7 },
        bod: {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.SansAtout,
          alert: true,
          uitleg: 'Lebensohl 2SA: wachtbod/relais (dwingt opener tot 3♣)',
        },
        alert: true,
        uitleg: 'Lebensohl 2SA: wachtbod/relais (dwingt opener tot 3♣)',
      },
    ],
  }),
};
