/**
 * Sessie 71 — De Muiderbergse 2♥- en 2♠-Opening & Response Trees.
 *
 * WBF Laws of Duplicate Bridge 2017:
 * - Law 40B (Special Partnership Understandings)
 * - Law 18A (Passes and Bids)
 * - Law 18E (Rank of the Denominations)
 *
 * Bron: NBB Biedermeijer Rood Lesbrief 1 (De Muiderbergse 2-opening).
 *
 * Muiderberg 2-openingen:
 * - 2♥: exact 5-kaart harten en een 4+ minor (♣ of ♦), 6-10 HCP.
 * - 2♠: exact 5-kaart schoppen en een 4+ minor (♣ of ♦), 6-10 HCP.
 *
 * Antwoordenschema voor partner:
 * - 2SA: Mancheforcing vraagbod naar de onbekende minor (15+ HCP).
 * - 3♣: Pass of corrigeer (steun voor de minors, < 11 HCP).
 * - 3♥ / 3♠: Barrage / preëmptieve verhoging (3- of 4-kaart fit, < 10 HCP).
 * - 4♥ / 4♠: Direct manchebod (eindbod, 4-kaart fit, 11-14+ HCP).
 * - Pas: Zonder fit of tevreden met het contract op 2-niveau.
 *
 * Opener herbiedingen:
 * - Na 2SA: toont verplicht 3♣ (klaveren) of 3♦ (ruiten).
 * - Na 3♣: past met klaveren of corrigeert naar 3♦ met ruiten.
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

const BIED_TO_CARDS_KLEUR: Partial<Record<BiedKleur, CardsKleur>> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
};

/**
 * Controleert of de situatie een mogelijke Muiderberg opening is (openingsfase).
 */
export function isMuiderbergSituation(context: BiedContext): boolean {
  if (context.isCompetitief) return false;
  const fase = context.ronde ?? context.fase ?? 'opening';
  if (fase !== 'opening') return false;

  // Er mag nog geen echt bod zijn gedaan door wie dan ook
  const verloop = context.biedverloop ?? [];
  return !verloop.some((b) => b.type === BodType.Bod);
}

/**
 * Controleert of responder aan beurt is na een Muiderberg 2♥/2♠ opening van partner.
 */
export function isMuiderbergResponseSituation(context: BiedContext): boolean {
  if (context.isCompetitief) return false;

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod || partnerBod.niveau !== 2) {
    return false;
  }
  if (partnerBod.kleur !== BiedKleur.Harten && partnerBod.kleur !== BiedKleur.Schoppen) {
    return false;
  }

  // Tegenstander mag niet tussengeboden hebben
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type !== BodType.Pas) {
    return false;
  }

  // De 2-opening moet het enige reële bod in de veiling zijn
  const echteBiedingen = (context.biedverloop ?? []).filter((b) => b.type === BodType.Bod);
  return echteBiedingen.length === 1;
}

/**
 * Controleert of de opener aan beurt is voor een herbieding na een antwoord van partner (bijv. 2SA of 3♣).
 */
export function isMuiderbergOpenerRebidSituation(context: BiedContext): boolean {
  if (context.isCompetitief) return false;

  const verloop = context.biedverloop ?? [];
  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 2) return false;

  const opening = echteBiedingen[0];
  if (opening.niveau !== 2 || (opening.kleur !== BiedKleur.Harten && opening.kleur !== BiedKleur.Schoppen)) {
    return false;
  }

  const antwoord = echteBiedingen[1];
  const is2SA = antwoord.niveau === 2 && antwoord.kleur === BiedKleur.SansAtout;
  const is3C = antwoord.niveau === 3 && antwoord.kleur === BiedKleur.Klaveren;
  if (!is2SA && !is3C) return false;

  if (!context.laatsteBiedingPartner || context.laatsteBiedingPartner.type !== BodType.Bod) {
    return false;
  }

  return (
    context.laatsteBiedingPartner.niveau === antwoord.niveau &&
    context.laatsteBiedingPartner.kleur === antwoord.kleur
  );
}

/**
 * Evalueert de hand voor een Muiderberg 2♥ of 2♠ opening.
 * - Exact 5-kaart in de hoge kleur (♠ of ♥)
 * - Minimaal een 4-kaart in een lage kleur (♣ of ♦)
 * - Kracht: 6-10 HCP
 */
export function bepaalMuiderbergBod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  if (!isMuiderbergSituation(context)) {
    return null;
  }

  const hcp = berekenHcp(hand);
  if (hcp < 6 || hcp > 10) {
    return null;
  }

  const lengtes = berekenKleurlengtes(hand);
  const klaveren = lengtes[CardsKleur.Klaveren] ?? 0;
  const ruiten = lengtes[CardsKleur.Ruiten] ?? 0;
  const heeftMinor = klaveren >= 4 || ruiten >= 4;

  if (!heeftMinor) {
    return null;
  }

  const harten = lengtes[CardsKleur.Harten] ?? 0;
  const schoppen = lengtes[CardsKleur.Schoppen] ?? 0;

  // Muiderberg vereist exact een 5-kaart hoog (bij 6-kaart hoog is het een zwakke 2)
  if (harten === 5 && schoppen < 5) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
    };
  }

  if (schoppen === 5 && harten < 5) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
    };
  }

  return null;
}

/**
 * Evalueert het antwoord van responder na een Muiderberg 2♥ of 2♠ opening.
 * Conform NBB Biedermeijer Rood Lesbrief 1.
 */
export function bepaalMuiderbergAntwoord(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  if (!isMuiderbergResponseSituation(context)) {
    return null;
  }

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod || !partnerBod.kleur) {
    return null;
  }

  const majorBiedKleur = partnerBod.kleur;
  const majorCardsKleur = BIED_TO_CARDS_KLEUR[majorBiedKleur];
  if (!majorCardsKleur) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const fitInMajor = lengtes[majorCardsKleur] ?? 0;
  const klaveren = lengtes[CardsKleur.Klaveren] ?? 0;
  const ruiten = lengtes[CardsKleur.Ruiten] ?? 0;

  // 1. 2SA Vraagbod (Mancheforcing):
  // Met 15+ HCP heeft de responder manchekracht en wil de minor van opener weten
  if (hcp >= 15) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: '2SA: Mancheforcing vraagbod naar de lage kleur van Muiderberg opener',
    };
  }

  // 2. 4♥ / 4♠ Direct manchebod (eindbod):
  // Met 11-14+ punten en goede fit (minstens 3- of 4-kaart) direct de manche bieden
  if (fitInMajor >= 3 && hcp >= 11) {
    const symbool = majorBiedKleur === BiedKleur.Harten ? '♥' : '♠';
    return {
      type: BodType.Bod,
      niveau: 4,
      kleur: majorBiedKleur,
      uitleg: `4${symbool}: Direct manchebod (eindbod) na Muiderberg`,
    };
  }

  // 3. 3♥ / 3♠ Barrage / preëmptief bod:
  // Met troeffit (3- of 4-kaart) en een zwakke hand (< 10 HCP) verhogen om te blokkeren
  if (fitInMajor >= 3 && hcp < 10) {
    const symbool = majorBiedKleur === BiedKleur.Harten ? '♥' : '♠';
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: majorBiedKleur,
      uitleg: `3${symbool}: Barrage/preëmptieve verhoging na Muiderberg`,
    };
  }

  // 4. 3♣ Converterend bod (Pass of corrigeer):
  // Zonder fit in de hoge kleur (<= 2), maar met steun voor beide lage kleuren (minstens 3-3 of 4-3 in minors)
  if (fitInMajor <= 2 && klaveren >= 3 && ruiten >= 3 && hcp <= 10) {
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: '3♣: Pass of corrigeer (steun voor de lage kleuren)',
    };
  }

  // 5. Standaard fallback: Pas met zwakke hand zonder speciale actie
  return {
    type: BodType.Pas,
  };
}

/**
 * Evalueert de herbieding van opener na een response van partner (2SA of 3♣).
 */
export function bepaalMuiderbergOpenerHerbieding(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  if (!isMuiderbergOpenerRebidSituation(context)) {
    return null;
  }

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod || !partnerBod.kleur) {
    return null;
  }

  const lengtes = berekenKleurlengtes(hand);
  const klaveren = lengtes[CardsKleur.Klaveren] ?? 0;
  const ruiten = lengtes[CardsKleur.Ruiten] ?? 0;

  // Reactie op 2SA vraagbod: toont de 4+-kaart minor
  if (partnerBod.niveau === 2 && partnerBod.kleur === BiedKleur.SansAtout) {
    // Als ruiten langer is of bij ruiten >= 4 en klaveren < 4:
    if (ruiten >= 4 && ruiten > klaveren) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: '3♦: Toont 4+-kaart ruiten als tweede kleur',
      };
    }
    // Anders klaveren (minimaal 4)
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      uitleg: '3♣: Toont 4+-kaart klaveren als tweede kleur',
    };
  }

  // Reactie op 3♣ (Pass of corrigeer):
  if (partnerBod.niveau === 3 && partnerBod.kleur === BiedKleur.Klaveren) {
    // Als opener klaveren heeft: past
    if (klaveren >= 4 && klaveren >= ruiten) {
      return {
        type: BodType.Pas,
        uitleg: 'Pas op 3♣ (klaveren is tweede kleur)',
      };
    }
    // Als opener ruiten heeft: corrigeert naar 3♦
    if (ruiten >= 4) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: '3♦: Correctie naar ruiten (tweede kleur van opener)',
      };
    }
  }

  return null;
}

/**
 * Response Tree knopen voor Muiderberg (WBF Law 40 / Biedermeijer Rood Lesbrief 1).
 */
export const MUIDERBERG_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  // 1. Openingen
  {
    id: 'muiderberg_2h',
    naam: 'Muiderberg 2♥',
    beschrijving: '5-kaart Harten en een 4+ minor met 6-10 HCP',
    conditie: (h, ctx) => {
      if (!isMuiderbergSituation(ctx)) return false;
      const hcp = berekenHcp(h);
      if (hcp < 6 || hcp > 10) return false;
      const l = berekenKleurlengtes(h);
      const harten = l[CardsKleur.Harten] ?? 0;
      const schoppen = l[CardsKleur.Schoppen] ?? 0;
      const klaveren = l[CardsKleur.Klaveren] ?? 0;
      const ruiten = l[CardsKleur.Ruiten] ?? 0;
      return harten === 5 && schoppen < 5 && (klaveren >= 4 || ruiten >= 4);
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
    },
    prioriteit: 80,
  },
  {
    id: 'muiderberg_2s',
    naam: 'Muiderberg 2♠',
    beschrijving: '5-kaart Schoppen en een 4+ minor met 6-10 HCP',
    conditie: (h, ctx) => {
      if (!isMuiderbergSituation(ctx)) return false;
      const hcp = berekenHcp(h);
      if (hcp < 6 || hcp > 10) return false;
      const l = berekenKleurlengtes(h);
      const schoppen = l[CardsKleur.Schoppen] ?? 0;
      const harten = l[CardsKleur.Harten] ?? 0;
      const klaveren = l[CardsKleur.Klaveren] ?? 0;
      const ruiten = l[CardsKleur.Ruiten] ?? 0;
      return schoppen === 5 && harten < 5 && (klaveren >= 4 || ruiten >= 4);
    },
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
      alert: true,
      uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
    },
    prioriteit: 80,
  },
  // 2. Antwoorden responder
  {
    id: 'muiderberg_resp_2sa',
    naam: '2SA Mancheforcing vraagbod',
    beschrijving: 'Vraagt de opener naar zijn 4+ minor met 15+ HCP',
    conditie: (h, ctx) => isMuiderbergResponseSituation(ctx) && berekenHcp(h) >= 15,
    bod: {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: '2SA: Mancheforcing vraagbod naar de lage kleur van Muiderberg opener',
    },
    prioriteit: 110,
  },
  {
    id: 'muiderberg_resp_4hoog',
    naam: '4♥/4♠ Direct manchebod',
    beschrijving: 'Direct eindbod met 11-14+ HCP en 3+ troeven',
    conditie: (h, ctx) => {
      if (!isMuiderbergResponseSituation(ctx)) return false;
      const major = ctx.laatsteBiedingPartner?.kleur ? BIED_TO_CARDS_KLEUR[ctx.laatsteBiedingPartner.kleur] : undefined;
      if (!major) return false;
      return berekenHcp(h) >= 11 && (berekenKleurlengtes(h)[major] ?? 0) >= 3;
    },
    bod: { type: BodType.Bod, niveau: 4 },
    prioriteit: 105,
  },
  {
    id: 'muiderberg_resp_3hoog',
    naam: '3♥/3♠ Barragebod',
    beschrijving: 'Preëmptieve verhoging om het tegenstanders lastig te maken (< 10 HCP)',
    conditie: (h, ctx) => {
      if (!isMuiderbergResponseSituation(ctx)) return false;
      const major = ctx.laatsteBiedingPartner?.kleur ? BIED_TO_CARDS_KLEUR[ctx.laatsteBiedingPartner.kleur] : undefined;
      if (!major) return false;
      return berekenHcp(h) < 10 && (berekenKleurlengtes(h)[major] ?? 0) >= 3;
    },
    bod: { type: BodType.Bod, niveau: 3 },
    prioriteit: 100,
  },
  {
    id: 'muiderberg_resp_3c',
    naam: '3♣ Pass of corrigeer',
    beschrijving: 'Converterend bod met steun voor beide minors en geen fit hoog',
    conditie: (h, ctx) => {
      if (!isMuiderbergResponseSituation(ctx)) return false;
      const major = ctx.laatsteBiedingPartner?.kleur ? BIED_TO_CARDS_KLEUR[ctx.laatsteBiedingPartner.kleur] : undefined;
      if (!major) return false;
      const l = berekenKleurlengtes(h);
      return (l[major] ?? 0) <= 2 && (l[CardsKleur.Klaveren] ?? 0) >= 3 && (l[CardsKleur.Ruiten] ?? 0) >= 3 && berekenHcp(h) <= 10;
    },
    bod: {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: '3♣: Pass of corrigeer (steun voor de lage kleuren)',
    },
    prioriteit: 95,
  },
  // 3. Opener herbiedingen
  {
    id: 'muiderberg_opener_rebid_minor',
    naam: 'Opener herbieding na 2SA/3♣',
    beschrijving: 'Toont de 4+ minor na 2SA of corrigeert naar 3♦ na 3♣',
    conditie: (_h, ctx) => isMuiderbergOpenerRebidSituation(ctx),
    bod: { type: BodType.Bod },
    prioriteit: 115,
  },
];

export const MUIDERBERG_2H_REGEL: EnkeleBiedRegel = {
  id: 'muiderberg_2h',
  naam: 'Muiderberg 2♥',
  beschrijving: '5-kaart Harten en een 4+ minor met 6-10 HCP',
  prioriteit: 80,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: { [CardsKleur.Harten]: 5 },
    minVierkaartenMinor: 1,
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Harten,
    alert: true,
  },
  alert: true,
  uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
};

export const MUIDERBERG_2S_REGEL: EnkeleBiedRegel = {
  id: 'muiderberg_2s',
  naam: 'Muiderberg 2♠',
  beschrijving: '5-kaart Schoppen en een 4+ minor met 6-10 HCP',
  prioriteit: 80,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: { [CardsKleur.Schoppen]: 5 },
    minVierkaartenMinor: 1,
  },
  bod: {
    type: BodType.Bod,
    niveau: 2,
    kleur: BiedKleur.Schoppen,
    alert: true,
  },
  alert: true,
  uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
};

export const FAMILIE_TWEEKLEUREN: ConventieFamilie = {
  id: 'tweekleuren',
  naam: 'Tweekleurenpakket (Muiderberg)',
  beschrijving: 'Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)',
  categorie: 'tweekleuren',
  ingeschakeld: true,
  regels: [MUIDERBERG_2H_REGEL, MUIDERBERG_2S_REGEL],
};

export const MUIDERBERG_CONVENTIE: ModulaireConventie = {
  id: 'tweekleuren',
  naam: 'Tweekleurenpakket (Muiderberg)',
  beschrijving: 'Modulaire Muiderberg 2-openingen met complete response tree (Biedermeijer Rood Lesbrief 1)',
  categorie: 'tweekleuren',
  appliesTo: (context: BiedContext): boolean => {
    return (
      isMuiderbergSituation(context) ||
      isMuiderbergResponseSituation(context) ||
      isMuiderbergOpenerRebidSituation(context)
    );
  },
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    if (isMuiderbergSituation(context)) {
      return bepaalMuiderbergBod(hand, context);
    }
    if (isMuiderbergResponseSituation(context)) {
      return bepaalMuiderbergAntwoord(hand, context);
    }
    if (isMuiderbergOpenerRebidSituation(context)) {
      return bepaalMuiderbergOpenerHerbieding(hand, context);
    }
    return null;
  },
  responseTree: MUIDERBERG_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_TWEEKLEUREN,
};
