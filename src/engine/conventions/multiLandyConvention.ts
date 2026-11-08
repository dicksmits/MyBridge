/**
 * Sessie 76 — Modulaire Conventie: Multi Landy (WBF Law 40B & Law 18).
 *
 * Verdedigingsconventie tegen een vijandelijke 1SA-opening:
 * - 2♣ (Landy): Minstens 4-4 in ♠ en ♥ (8–16 HCP).
 * - 2♦ (Multi 2♦): Zwakke hand met een 6-kaart in Harten of Schoppen (6–10 HCP).
 * - 2♥ / 2♠ (Muiderberg): 5-kaart in de geboden hoge kleur (♥/♠) + 4+-kaart in een lage kleur (♣/♦), 6–10 HCP.
 * - 2SA (Unusual 2SA): Minstens 5-5 in de lage kleuren (♣ en ♦, 6–15 HCP).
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
import {
  bepaalLandyAntwoord,
} from './landyConvention';

/**
 * Controleert of een biedactie een 1SA bod is.
 */
function is1SaBod(bod: Bieding): boolean {
  if (bod.type !== BodType.Bod) return false;
  return bod.niveau === 1 && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

/**
 * Controleert of het biedverloop een situatie is waarin Multi Landy kan worden toegepast.
 */
export function isMultiLandySituation(context: BiedContext): boolean {
  return isMultiLandyOvercallSituation(context) || isMultiLandyResponseSituation(context) || isMultiLandyRebidSituation(context);
}

/**
 * Controleert of de speler een Multi Landy volgbod kan doen na een vijandelijke 1SA opening.
 */
export function isMultiLandyOvercallSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length === 0) return false;

  const n = biedverloop.length;

  // Direct na 1SA opening van RHO: [1SA]
  if (n === 1 && is1SaBod(biedverloop[0])) {
    return true;
  }

  // In 4e positie na 1SA - Pas - Pas: [1SA, Pas, Pas]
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
 * Controleert of partner een Multi Landy tussenbod heeft gedaan en responder moet antwoorden.
 */
export function isMultiLandyResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 3) return false;

  const n = biedverloop.length;

  // Situatie: [1SA, ConventieBod, Pas]
  if (
    is1SaBod(biedverloop[n - 3]) &&
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 2].niveau === 2 &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    const k = biedverloop[n - 2].kleur;
    return (
      k === BiedKleur.Klaveren ||
      k === BiedKleur.Ruiten ||
      k === BiedKleur.Harten ||
      k === BiedKleur.Schoppen ||
      k === BiedKleur.SansAtout
    );
  }

  return false;
}

/**
 * Controleert of overcaller moet herbieden (bijv. na 2♦ -> 2♥ pas/corrigeer of 2♥/2♠ -> 2SA minor ask).
 */
export function isMultiLandyRebidSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 5) return false;

  const n = biedverloop.length;

  // Situatie: [1SA, 2♦/2♥/2♠, Pas, AntwoordBod, Pas]
  if (
    is1SaBod(biedverloop[n - 5]) &&
    biedverloop[n - 4].type === BodType.Bod &&
    biedverloop[n - 4].niveau === 2 &&
    biedverloop[n - 3].type === BodType.Pas &&
    biedverloop[n - 2].type === BodType.Bod &&
    biedverloop[n - 1].type === BodType.Pas
  ) {
    return true;
  }

  return false;
}

/**
 * Bepaalt het Multi Landy tussenbod na 1SA.
 */
export function bepaalMultiLandyBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isMultiLandyOvercallSituation(context)) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;
  const ruitenLengte = lengtes[CardsKleur.Ruiten] ?? 0;
  const klaverenLengte = lengtes[CardsKleur.Klaveren] ?? 0;

  // 1. Unusual 2SA: 5-5 in lage kleuren (♣ en ♦), 6-15 HCP
  if (hcp >= 6 && hcp <= 15 && klaverenLengte >= 5 && ruitenLengte >= 5) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: 'Multi Landy: Unusual 2SA (5-5 in lage kleuren ♣ en ♦)',
    };
  }

  // 2. 2♣ Landy: Minstens 4-4 in ♠ en ♥ (8-16 HCP)
  if (hcp >= 8 && hcp <= 16 && schoppenLengte >= 4 && hartenLengte >= 4) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Multi Landy: Landy 2♣ (minstens 4-4 in ♠ en ♥)',
    };
  }

  // 3. Multi 2♦: Zwakke hand met 6-kaart in ♥ of ♠ (6-10 HCP)
  if (hcp >= 6 && hcp <= 10) {
    if ((hartenLengte >= 6 && schoppenLengte < 4) || (schoppenLengte >= 6 && hartenLengte < 4)) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
        uitleg: 'Multi Landy: Multi 2♦ (zwak met 6-kaart ♥ of ♠, 6-10 HCP)',
      };
    }
  }

  // 4. Muiderberg 2♥ / 2♠: 5-kaart in geboden hoge kleur + 4+ minor (6-10 HCP)
  if (hcp >= 6 && hcp <= 10) {
    const heeftMinorVierkaart = klaverenLengte >= 4 || ruitenLengte >= 4;
    if (hartenLengte === 5 && schoppenLengte < 4 && heeftMinorVierkaart) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
        uitleg: 'Multi Landy: Muiderberg 2♥ (5-kaart ♥ + 4+-kaart minor, 6-10 HCP)',
      };
    }

    if (schoppenLengte === 5 && hartenLengte < 4 && heeftMinorVierkaart) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: true,
        uitleg: 'Multi Landy: Muiderberg 2♠ (5-kaart ♠ + 4+-kaart minor, 6-10 HCP)',
      };
    }
  }

  return null;
}

/**
 * Bepaalt de reactie van responder na partner's Multi Landy overcall.
 */
export function bepaalMultiLandyAntwoord(hand: Hand, context: BiedContext): Bieding | null {
  if (!isMultiLandyResponseSituation(context)) return null;

  const { biedverloop } = context;
  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 2];
  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;
  const ruitenLengte = lengtes[CardsKleur.Ruiten] ?? 0;
  const klaverenLengte = lengtes[CardsKleur.Klaveren] ?? 0;

  // --- Tak A: Na 2♣ (Landy) ---
  if (partnerBod.kleur === BiedKleur.Klaveren) {
    return bepaalLandyAntwoord(hand, context);
  }

  // --- Tak B: Na 2♦ (Multi 2♦) ---
  if (partnerBod.kleur === BiedKleur.Ruiten) {
    // 2SA = Mancheforcing / sterk vragen (12+ HCP)
    if (hcp >= 12) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: 'Multi 2♦ antwoord: 2SA vraagbod (sterk, 12+ HCP)',
      };
    }

    // 2♠ = Voorkeur / inviterend in ♠ (10-11 HCP met ♠ fit of 4+ ♠)
    if (hcp >= 10 && schoppenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        uitleg: 'Multi 2♦ antwoord: 2♠ inviterend / voorkeur voor ♠',
      };
    }

    // Default zwak antwoord (0-11 HCP): 2♥ pas-of-corrigeer naar 2♠
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Multi 2♦ antwoord: 2♥ pas-of-corrigeer',
    };
  }

  // --- Tak C: Na 2♥ (Muiderberg ♥) ---
  if (partnerBod.kleur === BiedKleur.Harten) {
    // 2SA = Vraag naar minor (12+ HCP of manche-ambitie)
    if (hcp >= 12) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: 'Muiderberg antwoord: 2SA (mancheforcing vraag naar minor)',
      };
    }

    // Steun in ♥:
    if (hartenLengte >= 3) {
      if (hcp >= 10) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Harten,
          uitleg: 'Muiderberg antwoord: 3♥ inviterend met fit',
        };
      }
    }

    return { type: BodType.Pas };
  }

  // --- Tak D: Na 2♠ (Muiderberg ♠) ---
  if (partnerBod.kleur === BiedKleur.Schoppen) {
    // 2SA = Vraag naar minor (12+ HCP)
    if (hcp >= 12) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: 'Muiderberg antwoord: 2SA (mancheforcing vraag naar minor)',
      };
    }

    // Steun in ♠:
    if (schoppenLengte >= 3) {
      if (hcp >= 10) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.Schoppen,
          uitleg: 'Muiderberg antwoord: 3♠ inviterend met fit',
        };
      }
    }

    return { type: BodType.Pas };
  }

  // --- Tak E: Na 2SA (Unusual 2SA) ---
  if (partnerBod.kleur === BiedKleur.SansAtout) {
    if (ruitenLengte > klaverenLengte) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: 'Unusual 2SA antwoord: 3♦ voorkeur voor ruiten',
      };
    }
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      uitleg: 'Unusual 2SA antwoord: 3♣ voorkeur voor klaveren',
    };
  }

  return null;
}

/**
 * Bepaalt de vervolgbieding van overcaller na een vraag-/pas-of-corrigeer bod van partner.
 */
export function bepaalMultiLandyHerbieding(hand: Hand, context: BiedContext): Bieding | null {
  if (!isMultiLandyRebidSituation(context)) return null;

  const { biedverloop } = context;
  const n = biedverloop.length;
  const onsEersteBod = biedverloop[n - 4];
  const partnerAntwoord = biedverloop[n - 2];
  const lengtes = berekenKleurlengtes(hand);

  // 1. Na 2♦ Multi -> partner antwoordt 2♥ (pas-of-corrigeer)
  if (onsEersteBod.kleur === BiedKleur.Ruiten && partnerAntwoord.kleur === BiedKleur.Harten) {
    const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
    if (schoppenLengte >= 6) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        uitleg: 'Multi 2♦ herbieding: correctie naar 2♠ (6-kaart ♠)',
      };
    }
    return { type: BodType.Pas };
  }

  // 2. Na Muiderberg (2♥/2♠) -> partner antwoordt 2SA (minor ask)
  if (
    (onsEersteBod.kleur === BiedKleur.Harten || onsEersteBod.kleur === BiedKleur.Schoppen) &&
    partnerAntwoord.kleur === BiedKleur.SansAtout
  ) {
    const klaverenLengte = lengtes[CardsKleur.Klaveren] ?? 0;
    const ruitenLengte = lengtes[CardsKleur.Ruiten] ?? 0;

    if (ruitenLengte >= 4 && ruitenLengte >= klaverenLengte) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: 'Muiderberg herbieding: 3♦ (tonen 4+-kaart ruiten)',
      };
    }

    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      uitleg: 'Muiderberg herbieding: 3♣ (tonen 4+-kaart klaveren)',
    };
  }

  return null;
}

/**
 * Beslisboom knopen voor Multi Landy.
 */
export const MULTI_LANDY_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'multi_landy_landy_overcall',
    naam: 'Multi Landy 2♣ Landy',
    beschrijving: 'Tweekleurenspel in ♠ en ♥ (minstens 4-4, 8-16 HCP)',
    conditie: (hand, context) => {
      const bod = bepaalMultiLandyBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Klaveren;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Multi Landy: Landy 2♣ (minstens 4-4 in ♠ en ♥)',
    },
    alert: true,
  },
  {
    id: 'multi_landy_multi_overcall',
    naam: 'Multi Landy 2♦ Multi',
    beschrijving: 'Zwakke 6-kaart ♥ of ♠ (6-10 HCP)',
    conditie: (hand, context) => {
      const bod = bepaalMultiLandyBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Ruiten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Multi Landy: Multi 2♦ (zwak met 6-kaart ♥ of ♠, 6-10 HCP)',
    },
    alert: true,
  },
  {
    id: 'multi_landy_muiderberg_harten_overcall',
    naam: 'Multi Landy 2♥ Muiderberg',
    beschrijving: '5-kaart ♥ + 4+ minor (6-10 HCP)',
    conditie: (hand, context) => {
      const bod = bepaalMultiLandyBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Harten;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Multi Landy: Muiderberg 2♥ (5-kaart ♥ + 4+-kaart minor, 6-10 HCP)',
    },
    alert: true,
  },
  {
    id: 'multi_landy_muiderberg_schoppen_overcall',
    naam: 'Multi Landy 2♠ Muiderberg',
    beschrijving: '5-kaart ♠ + 4+ minor (6-10 HCP)',
    conditie: (hand, context) => {
      const bod = bepaalMultiLandyBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.Schoppen;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'Multi Landy: Muiderberg 2♠ (5-kaart ♠ + 4+-kaart minor, 6-10 HCP)',
    },
    alert: true,
  },
  {
    id: 'multi_landy_unusual_overcall',
    naam: 'Multi Landy 2SA Unusual',
    beschrijving: '5-5 in lage kleuren ♣ en ♦ (6-15 HCP)',
    conditie: (hand, context) => {
      const bod = bepaalMultiLandyBod(hand, context);
      return bod !== null && bod.kleur === BiedKleur.SansAtout;
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: 'Multi Landy: Unusual 2SA (5-5 in lage kleuren ♣ en ♦)',
    },
    alert: true,
  },
];

/**
 * Modulaire conventiedefinitie voor Multi Landy.
 */
export const MULTI_LANDY_CONVENTIE: ModulaireConventie = {
  id: 'multi_landy',
  naam: 'Multi Landy',
  beschrijving: 'Verdediging tegen 1SA met Landy 2♣, Multi 2♦, Muiderberg 2♥/2♠ en Unusual 2SA',
  categorie: 'verdediging',
  appliesTo: isMultiLandySituation,
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    if (isMultiLandyOvercallSituation(context)) {
      return bepaalMultiLandyBod(hand, context);
    }
    if (isMultiLandyResponseSituation(context)) {
      return bepaalMultiLandyAntwoord(hand, context);
    }
    if (isMultiLandyRebidSituation(context)) {
      return bepaalMultiLandyHerbieding(hand, context);
    }
    return null;
  },
  responseTree: MULTI_LANDY_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => ({
    id: 'multi_landy',
    naam: 'Multi Landy',
    beschrijving: 'Verdedigingsconventie tegen 1SA met Landy, Multi 2♦, Muiderberg en Unusual 2SA',
    categorie: 'verdediging',
    ingeschakeld: true,
    regels: [
      {
        id: 'multi_landy_2klaveren',
        naam: '2♣ Landy',
        beschrijving: '4-4+ in de hoge kleuren (♠ en ♥)',
        prioriteit: 90,
        voorwaarden: { minHcp: 8, maxHcp: 16, minVierkaartenHoog: 2 },
        bod: {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          alert: true,
          uitleg: 'Multi Landy: Landy 2♣ (minstens 4-4 in ♠ en ♥)',
        },
        alert: true,
        uitleg: 'Multi Landy: Landy 2♣ (minstens 4-4 in ♠ en ♥)',
      },
    ],
  }),
};
