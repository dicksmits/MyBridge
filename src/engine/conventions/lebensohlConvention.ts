/**
 * Sessie 77 & 78 — Modulaire Conventie: Lebensohl na 1SA-opening (Fase 1 & Fase 2).
 *
 * Bevat het complete Lebensohl verdedigingsschema tegen een natuurlijk tussenbod op 2-niveau:
 * - 2NT Kunstmatig Wachtbod / Relais: dwingt opener tot 3♣.
 * - Zwak afzwaaien (0–7 HCP): via 2NT -> 3♣ pas of 3-niveau kleur.
 * - Direct 3-niveau bod (8–11 HCP): inviterend met 5+-kaart (snel = geen stopper).
 * - Direct 3SA (10+ HCP): manchekracht met een directe stopper in de vijandelijke kleur.
 * - Traag mancheforcing via 2NT (12+ HCP):
 *   - 2NT -> 3♣ -> 3SA: manchekracht met stopper.
 *   - 2NT -> 3♣ -> 3x (kleur): mancheforcing met 5+-kaart en stopper in de vijandelijke kleur.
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
 * Bepaalt de kleur van het tussenbod van de tegenstander op 2-niveau.
 */
export function bepaalTussenbodKleur(context: BiedContext): BiedKleur | null {
  const { biedverloop } = context;
  if (biedverloop && biedverloop.length > 0) {
    for (let i = biedverloop.length - 1; i >= 0; i--) {
      const b = biedverloop[i];
      if (b.type === BodType.Bod && b.niveau === 2 && b.kleur && b.kleur !== BiedKleur.SansAtout) {
        return b.kleur;
      }
    }
  }

  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type === BodType.Bod && context.laatsteBiedingTegenstander.kleur) {
    return context.laatsteBiedingTegenstander.kleur;
  }

  return null;
}

/**
 * Converteert een BiedKleur of CardsKleur naar CardsKleur.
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
 * Bepaling of de hand een stopper heeft in de vijandelijke kleur:
 * - Aas (Rang.Aas)
 * - Heer (Rang.Heer) met minstens 2 kaarten in de kleur
 * - Vrouw (Rang.Vrouw) met minstens 3 kaarten in de kleur
 * - Boer (Rang.Boer) + Tien (Rang.Tien) met minstens 3 kaarten in de kleur
 */
export function heeftLebensohlStopperInKleur(hand: Hand, kleur: BiedKleur | CardsKleur | null): boolean {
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

  const heeftBoer = kaarten.some((k) => k.rang === Rang.Boer);
  const heeftTien = kaarten.some((k) => k.rang === Rang.Tien);
  if (heeftBoer && heeftTien && kaarten.length >= 3) return true;

  return false;
}

/**
 * Controleert of de context een Lebensohl responder situatie is:
 * 1SA (partner) - 2x (tegenspeler) - ? (responder)
 */
export function isLebensohlResponderSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) {
    if (is1SaBod(context.laatsteBiedingPartner) && isNatuurlijk2NiveauTussenbod(context.laatsteBiedingTegenstander)) {
      return true;
    }
    return false;
  }

  const n = biedverloop.length;

  // Direct na 1SA - 2x: [1SA, 2x]
  if (n === 2 && is1SaBod(biedverloop[0]) && isNatuurlijk2NiveauTussenbod(biedverloop[1])) {
    return true;
  }

  // Na 1SA - Pas - Pas - 2x: [1SA, Pas, Pas, 2x]
  if (
    n === 4 &&
    is1SaBod(biedverloop[0]) &&
    biedverloop[1].type === BodType.Pas &&
    biedverloop[2].type === BodType.Pas &&
    isNatuurlijk2NiveauTussenbod(biedverloop[3])
  ) {
    return true;
  }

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
    const tussenbodKleur = bepaalTussenbodKleur(context);
    const heeftStopper = heeftLebensohlStopperInKleur(hand, tussenbodKleur);

    // Directe 3SA: manchekracht (10+ HCP) met een stopper in de tussenbodkleur (geen 5-kaart nodig)
    if (hcp >= 10 && heeftStopper && langste.lengte < 5) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: false,
        uitleg: 'Direct 3SA: manchekracht met stopper in de vijandelijke kleur',
      };
    }

    // Traag mancheforcing via 2NT (12+ HCP met 5+-kaart en stopper): 2NT Wachtbod
    if (hcp >= 12 && heeftStopper) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: 'Lebensohl 2SA: wachtbod/relais (traag mancheforcing met stopper)',
      };
    }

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

  // 3. Responder her-bieding na 1SA - (2x) - 2NT - (Pas) - 3♣ - (Pas)
  if (isLebensohlResponderRebidSituation(context)) {
    const langste = vindLangsteKleur(hand);
    const tussenbodKleur = bepaalTussenbodKleur(context);
    const heeftStopper = heeftLebensohlStopperInKleur(hand, tussenbodKleur);

    // Sterke mancheforcing her-bieding (12+ HCP):
    if (hcp >= 12) {
      if (langste.lengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: langste.kleur,
          alert: false,
          uitleg: `Lebensohl 3-niveau bod (${langste.kleur}) via 2SA wachtbod: mancheforcing (12+ HCP) met 5+-kaart en stopper`,
        };
      }

      if (heeftStopper) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.SansAtout,
          alert: false,
          uitleg: 'Lebensohl 3SA via 2SA wachtbod: manchekracht met stopper in vijandelijke kleur',
        };
      }
    }

    // Zwakke afzwaai (0-7 HCP):
    if (langste.kleur === BiedKleur.Klaveren) {
      return {
        type: BodType.Pas,
        uitleg: 'Lebensohl afzwaaien: pas op 3♣ met lange klaveren',
      };
    }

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
 * Response tree knopen voor Lebensohl (Fase 1 & Fase 2).
 */
export const LEBENSOHL_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'lebensohl_direct_3sa',
    naam: 'Lebensohl direct 3SA',
    beschrijving: 'Direct 3SA met manchekracht (10+ HCP) en stopper in tussenbodkleur',
    conditie: (h, ctx) =>
      isLebensohlResponderSituation(ctx) &&
      berekenHcp(h) >= 10 &&
      heeftLebensohlStopperInKleur(h, bepaalTussenbodKleur(ctx)) &&
      vindLangsteKleur(h).lengte < 5,
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
      alert: false,
      uitleg: 'Direct 3SA: manchekracht met stopper in de vijandelijke kleur',
    },
    prioriteit: 115,
  },
  {
    id: 'lebensohl_2sa_wachtbod',
    naam: 'Lebensohl 2SA Wachtbod',
    beschrijving: 'Relais naar 3♣ (zwak 0-7 HCP of traag mancheforcing met stopper)',
    conditie: (h, ctx) =>
      isLebensohlResponderSituation(ctx) &&
      (berekenHcp(h) <= 7 || (berekenHcp(h) >= 12 && heeftLebensohlStopperInKleur(h, bepaalTussenbodKleur(ctx)))),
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
    id: 'lebensohl_responder_mancheforcing_kleur',
    naam: 'Lebensohl 3-niveau GF via 2SA',
    beschrijving: 'Mancheforcing (12+ HCP) met 5+-kaart en stopper',
    conditie: (h, ctx) =>
      isLebensohlResponderRebidSituation(ctx) &&
      berekenHcp(h) >= 12 &&
      vindLangsteKleur(h).lengte >= 5,
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Schoppen,
      alert: false,
      uitleg: 'Lebensohl 3-niveau bod via 2SA wachtbod: mancheforcing (12+ HCP) met 5+-kaart en stopper',
    },
    prioriteit: 118,
  },
  {
    id: 'lebensohl_responder_afzwaai_pas',
    naam: 'Lebensohl afzwaai pas op 3♣',
    beschrijving: 'Pas op 3♣ met zwakke klaveren hand',
    conditie: (h, ctx) =>
      isLebensohlResponderRebidSituation(ctx) &&
      berekenHcp(h) <= 7 &&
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
      berekenHcp(h) <= 7 &&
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
  naam: 'Lebensohl',
  beschrijving: 'Complete Lebensohl conventie na 1SA opening en vijandelijk tussenbod op 2-niveau',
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
