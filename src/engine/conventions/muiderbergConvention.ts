/**
 * Sessie 69 — Modulaire Muiderberg Conventie (WBF Law 40).
 *
 * Muiderberg 2-openingen:
 * - 2♥: 5-kaart harten en een 4+ minor (♣ of ♦), 6-10 HCP.
 * - 2♠: 5-kaart schoppen en een 4+ minor (♣ of ♦), 6-10 HCP.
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
 * Controleert of de situatie een mogelijke Muiderberg opening is (openingsfase).
 */
export function isMuiderbergSituation(context: BiedContext): boolean {
  const fase = context.ronde ?? context.fase ?? 'opening';
  if (fase !== 'opening') return false;

  // Er mag nog geen echt bod zijn gedaan door wie dan ook
  const verloop = context.biedverloop ?? [];
  return !verloop.some((b) => b.type === BodType.Bod);
}

/**
 * Evalueert de hand voor Muiderberg 2-openingen.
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
  if (harten === 5) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
    };
  }

  if (schoppen === 5) {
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
 * Response Tree knopen voor Muiderberg.
 */
export const MUIDERBERG_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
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
      const klaveren = l[CardsKleur.Klaveren] ?? 0;
      const ruiten = l[CardsKleur.Ruiten] ?? 0;
      return harten === 5 && (klaveren >= 4 || ruiten >= 4);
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
      const klaveren = l[CardsKleur.Klaveren] ?? 0;
      const ruiten = l[CardsKleur.Ruiten] ?? 0;
      return schoppen === 5 && (klaveren >= 4 || ruiten >= 4);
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
  beschrijving: 'Modulaire Muiderberg 2-openingen met response tree',
  categorie: 'tweekleuren',
  appliesTo: isMuiderbergSituation,
  evaluate: bepaalMuiderbergBod,
  responseTree: MUIDERBERG_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_TWEEKLEUREN,
};
