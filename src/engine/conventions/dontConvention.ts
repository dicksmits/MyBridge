/**
 * Sessie 75 — Modulaire Conventie: DONT (Disturb Opponents Notrump) (WBF Law 40B & Law 18).
 *
 * Verdedigingsconventie tegen een vijandelijke 1SA-opening (ontworpen door Marty Bergen):
 * - Doublet (X): toont een 1-kleurenspel (minstens 6-kaart of zeer goede 5-kaart).
 * - 2♣: toont Klaveren + een hogere kleur (minstens 5♣ + 4+ nevenkleur).
 * - 2♦: toont Ruiten + een hogere kleur (minstens 5♦ + 4+ nevenkleur).
 * - 2♥: toont beide hoge kleuren (minstens 5♥ + 4+ ♠).
 * - 2♠: toont een 1-kleurenspel in Schoppen (5+ ♠).
 *
 * Antwoordenschema voor partner:
 * - Na 2♣: Pas met 3+ klaveren; 2♦ relais ("vraag naar 2e kleur") met korte klaveren.
 * - Na 2♦: Pas met 3+ ruiten; 2♥ relais/correctie met korte ruiten.
 * - Na 2♥: Pas met voorkeur voor ♥; 2♠ met voorkeur voor ♠.
 * - Na 2♠: Pas (eindbod).
 * - Na Doublet: verplicht 2♣ relais (waarna doubler past of zijn kleur noemt).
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

function is1SaBod(bod: Bieding): boolean {
  if (bod.type !== BodType.Bod) return false;
  return bod.niveau === 1 && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of het biedverloop een situatie is waarin DONT kan worden toegepast.
 */
export function isDontSituation(context: BiedContext): boolean {
  return (
    isDontOvercallSituation(context) ||
    isDontResponseSituation(context) ||
    isDontOpenerRebidSituation(context)
  );
}

/**
 * Controleert of speler een DONT volgbod kan doen na een vijandelijke 1SA-opening.
 */
export function isDontOvercallSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length === 0) return false;

  const n = biedverloop.length;

  // Direct in 2e hand: [1SA]
  if (n === 1 && is1SaBod(biedverloop[0])) {
    return true;
  }

  // In 4e hand na 1SA - Pas - Pas: [1SA, Pas, Pas]
  if (
    n === 3 &&
    is1SaBod(biedverloop[0]) &&
    biedverloop[1].type === BodType.Pas &&
    biedverloop[2].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Controleert of partner een DONT bod heeft gedaan en responder moet antwoorden.
 */
export function isDontResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;

  // Situatie: [1SA, DONT-bod, Pas]
  if (n >= 3 && is1SaBod(biedverloop[n - 3]) && biedverloop[n - 1].type === BodType.Pas) {
    const partnerBod = biedverloop[n - 2];
    if (partnerBod.type === BodType.Double) return true;
    if (
      partnerBod.type === BodType.Bod &&
      partnerBod.niveau === 2 &&
      (partnerBod.kleur === BiedKleur.Klaveren ||
        partnerBod.kleur === BiedKleur.Ruiten ||
        partnerBod.kleur === BiedKleur.Harten ||
        partnerBod.kleur === BiedKleur.Schoppen)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Controleert of DONT-bieder moet herbieden na partner's relaisbod (bijv. 2♣ - Pas - 2♦ - Pas).
 */
export function isDontOpenerRebidSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 4) return false;

  const n = biedverloop.length;

  // [1SA, 2♣, Pas, 2♦ (relais), Pas]
  if (
    n >= 5 &&
    is1SaBod(biedverloop[n - 5]) &&
    biedverloop[n - 4].type === BodType.Bod &&
    biedverloop[n - 4].niveau === 2 &&
    biedverloop[n - 4].kleur === BiedKleur.Klaveren &&
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 2].niveau === 2 &&
    biedverloop[n - 2].kleur === BiedKleur.Ruiten &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Bepaalt het DONT volgbod na een vijandelijke 1SA-opening.
 */
export function bepaalDontBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isDontOvercallSituation(context)) return null;

  const hcp = berekenHcp(hand);
  // DONT vereist ca. 8-15 HCP met speelkracht
  if (hcp < 8 || hcp > 15) return null;

  const lengtes = berekenKleurlengtes(hand);
  const cLen = lengtes[CardsKleur.Klaveren] ?? 0;
  const dLen = lengtes[CardsKleur.Ruiten] ?? 0;
  const hLen = lengtes[CardsKleur.Harten] ?? 0;
  const sLen = lengtes[CardsKleur.Schoppen] ?? 0;

  // 1. Tweekleurenspel Harten + Schoppen (2♥ DONT): minstens 5♥ en 4+ ♠ (of 5♠ en 4+ ♥)
  if ((hLen >= 5 && sLen >= 4) || (sLen >= 5 && hLen >= 4)) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'DONT: tweekleurenspel in Harten en Schoppen (minstens 5-4)',
    };
  }

  // 2. Tweekleurenspel Ruiten + een hogere kleur (2♦ DONT): minstens 5♦ en 4+ (♥ of ♠)
  if (dLen >= 5 && (hLen >= 4 || sLen >= 4)) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'DONT: tweekleurenspel in Ruiten en een hogere kleur (minstens 5-4)',
    };
  }

  // 3. Tweekleurenspel Klaveren + een hogere kleur (2♣ DONT): minstens 5♣ en 4+ (♦, ♥ of ♠)
  if (cLen >= 5 && (dLen >= 4 || hLen >= 4 || sLen >= 4)) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'DONT: tweekleurenspel in Klaveren en een hogere kleur (minstens 5-4)',
    };
  }

  // 4. 1-kleurenspel in Schoppen (2♠ DONT): minstens 6-kaart ♠ (of goede 5-kaart) zonder 2e kleur
  if (sLen >= 6 && hLen <= 3 && dLen <= 3 && cLen <= 3) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'DONT: 1-kleurenspel in Schoppen (6+ ♠)',
    };
  }

  // 5. 1-kleurenspel in een willekeurige andere kleur (Doublet DONT): minstens 6-kaart
  if ((cLen >= 6 || dLen >= 6 || hLen >= 6) && sLen <= 3) {
    return {
      type: BodType.Double,
      alert: true,
      uitleg: 'DONT: 1-kleurenspel (minstens 6-kaart in een onbekende kleur)',
    };
  }

  return null;
}

/**
 * Bepaalt het antwoord van responder na partner's DONT bod.
 */
export function bepaalDontAntwoord(hand: Hand, context: BiedContext): Bieding | null {
  if (!isDontResponseSituation(context)) return null;

  const { biedverloop } = context;
  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 2];

  const lengtes = berekenKleurlengtes(hand);
  const cLen = lengtes[CardsKleur.Klaveren] ?? 0;
  const dLen = lengtes[CardsKleur.Ruiten] ?? 0;
  const hLen = lengtes[CardsKleur.Harten] ?? 0;
  const sLen = lengtes[CardsKleur.Schoppen] ?? 0;

  // Reactie op 2♣ DONT (Klaveren + hogere kleur):
  if (partnerBod.type === BodType.Bod && partnerBod.niveau === 2 && partnerBod.kleur === BiedKleur.Klaveren) {
    // Met 3+ klaveren: pas (fit in de bekende kleur)
    if (cLen >= 3) {
      return {
        type: BodType.Pas,
        uitleg: 'DONT antwoord: fit in klaveren (3+ ♣), pas',
      };
    }
    // Zonder klaverensteun: 2♦ relais vraagt naar de 2e kleur
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'DONT relais: vraag naar partner’s hogere kleur',
    };
  }

  // Reactie op 2♦ DONT (Ruiten + hogere kleur):
  if (partnerBod.type === BodType.Bod && partnerBod.niveau === 2 && partnerBod.kleur === BiedKleur.Ruiten) {
    // Met 3+ ruiten: pas
    if (dLen >= 3) {
      return {
        type: BodType.Pas,
        uitleg: 'DONT antwoord: fit in ruiten (3+ ♦), pas',
      };
    }
    // Zonder ruitensteun: 2♥ relais (pass of corrigeer naar 2♠)
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'DONT relais: pass met ♥ of corrigeer naar ♠',
    };
  }

  // Reactie op 2♥ DONT (Harten + Schoppen):
  if (partnerBod.type === BodType.Bod && partnerBod.niveau === 2 && partnerBod.kleur === BiedKleur.Harten) {
    if (sLen > hLen) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        uitleg: 'DONT antwoord: voorkeur voor ♠',
      };
    }
    return {
      type: BodType.Pas,
      uitleg: 'DONT antwoord: voorkeur voor ♥, pas',
    };
  }

  // Reactie op 2♠ DONT (1-kleurenspel Schoppen):
  if (partnerBod.type === BodType.Bod && partnerBod.niveau === 2 && partnerBod.kleur === BiedKleur.Schoppen) {
    return {
      type: BodType.Pas,
      uitleg: 'DONT antwoord: pas op 2♠ 1-kleurenspel',
    };
  }

  // Reactie op Doublet DONT (1-kleurenspel):
  if (partnerBod.type === BodType.Double) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'DONT relais: 2♣ vraagt partner zijn 1-kleurenspel te noemen',
    };
  }

  return null;
}

/**
 * Bepaalt de herbieding van DONT-opener na het relaisbod van partner.
 */
export function bepaalDontHerbieding(hand: Hand, context: BiedContext): Bieding | null {
  if (!isDontOpenerRebidSituation(context)) return null;

  const lengtes = berekenKleurlengtes(hand);
  const dLen = lengtes[CardsKleur.Ruiten] ?? 0;
  const hLen = lengtes[CardsKleur.Harten] ?? 0;
  const sLen = lengtes[CardsKleur.Schoppen] ?? 0;

  // Partner bood 2♦ relais na onze 2♣ DONT opening: noem de 2e kleur
  if (sLen >= 4) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      uitleg: 'DONT herbieding: 2e kleur is Schoppen (♠)',
    };
  }

  if (hLen >= 4) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      uitleg: 'DONT herbieding: 2e kleur is Harten (♥)',
    };
  }

  if (dLen >= 4) {
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Ruiten,
      uitleg: 'DONT herbieding: 2e kleur is Ruiten (♦)',
    };
  }

  return null;
}

/**
 * Response tree knopen voor DONT.
 */
export const DONT_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'dont_overcall_klaveren',
    naam: 'DONT 2♣ tussenbod',
    beschrijving: 'Klaveren + een hogere kleur (minstens 5-4)',
    conditie: (hand, context) => {
      const bod = bepaalDontBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Klaveren;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'DONT: Klaveren en een hogere kleur',
    },
    alert: true,
  },
  {
    id: 'dont_overcall_ruiten',
    naam: 'DONT 2♦ tussenbod',
    beschrijving: 'Ruiten + een hogere kleur (minstens 5-4)',
    conditie: (hand, context) => {
      const bod = bepaalDontBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Ruiten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'DONT: Ruiten en een hogere kleur',
    },
    alert: true,
  },
  {
    id: 'dont_overcall_harten',
    naam: 'DONT 2♥ tussenbod',
    beschrijving: 'Beide hoge kleuren (minstens 5-4 in ♥ en ♠)',
    conditie: (hand, context) => {
      const bod = bepaalDontBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Harten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'DONT: Harten en Schoppen',
    },
    alert: true,
  },
  {
    id: 'dont_overcall_schoppen',
    naam: 'DONT 2♠ tussenbod',
    beschrijving: '1-kleurenspel in Schoppen (6+ ♠)',
    conditie: (hand, context) => {
      const bod = bepaalDontBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Schoppen;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'DONT: 1-kleurenspel in Schoppen',
    },
    alert: true,
  },
  {
    id: 'dont_response_relais',
    naam: 'DONT relais antwoord',
    beschrijving: 'Vraag naar 2e kleur',
    conditie: (hand, context) => {
      const bod = bepaalDontAntwoord(hand, context);
      return bod !== null && bod.type === BodType.Bod;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'DONT relais antwoord',
    },
  },
];

/**
 * Modulaire conventiedefinitie voor DONT.
 */
export const DONT_CONVENTIE: ModulaireConventie = {
  id: 'dont',
  naam: 'DONT',
  beschrijving: 'Disturb Opponents Notrump: verdediging tegen 1SA met 1- of 2-kleurenspellen',
  categorie: 'verdediging',
  appliesTo: isDontSituation,
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    if (isDontOvercallSituation(context)) {
      return bepaalDontBod(hand, context);
    }
    if (isDontResponseSituation(context)) {
      return bepaalDontAntwoord(hand, context);
    }
    if (isDontOpenerRebidSituation(context)) {
      return bepaalDontHerbieding(hand, context);
    }
    return null;
  },
  responseTree: DONT_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => ({
    id: 'dont',
    naam: 'DONT',
    beschrijving: 'Disturb Opponents Notrump verdedigingsconventie tegen 1SA',
    categorie: 'verdediging',
    ingeschakeld: true,
    regels: [
      {
        id: 'dont_overcall_klaveren',
        naam: 'DONT 2♣ tussenbod',
        beschrijving: 'Klaveren en een hogere kleur (minstens 5-4)',
        prioriteit: 84,
        voorwaarden: { minHcp: 8, maxHcp: 15 },
        bod: {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'DONT: Klaveren en een hogere kleur',
        },
        alert: true,
        uitleg: 'DONT: Klaveren en een hogere kleur',
      },
    ],
  }),
};
