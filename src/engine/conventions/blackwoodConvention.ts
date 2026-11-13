/**
 * Sessie 69 — Modulaire RKC Blackwood Conventie (WBF Law 40).
 *
 * 4SA RKC Blackwood azen-vraagbod na bewezen fit in een troefkleur.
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

const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

/**
 * Controleert of de situatie een geschikte context voor RKC Blackwood 4SA is:
 * - Partner heeft een bod in een kleur gedaan op niveau 1, 2 of 3 (niet SansAtout).
 * - Speler heeft minstens 14 HCP.
 */
export function isBlackwoodSituation(context: BiedContext): boolean {
  const fase = context.ronde ?? context.fase;
  if (fase !== 'herbieding' && fase !== 'competitief') {
    return false;
  }

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod) {
    return false;
  }

  // Moet een kleurbod betreffen
  if (partnerBod.isSansAtout || partnerBod.kleur === BiedKleur.SansAtout) {
    return false;
  }

  // Blackwood vereist een bewezen troeffit (eigen vorig bod en partner bod in dezelfde kleur)
  const eigenKleur = context.eigenVorigBod?.kleur;
  const partnerKleur = partnerBod.kleur;
  const isGefit = Boolean(eigenKleur && partnerKleur && eigenKleur === partnerKleur);
  if (!isGefit) {
    return false;
  }

  // Als partner een invitational limit raise heeft gedaan na een reverse (bijv. 1-niveau antwoord - 2-niveau reverse - 3-niveau steun), geen Blackwood.
  const verloop = context.biedverloop;
  if (verloop && verloop.length >= 6) {
    const echteBiedingen = verloop.filter(b => b.type === BodType.Bod);
    if (echteBiedingen.length === 4) {
      const op1 = echteBiedingen[0];
      const op2 = echteBiedingen[2];
      const resp2 = echteBiedingen[3];
      const isOp2Reverse = Boolean(
        op2.kleur && op1.kleur && op2.kleur !== op1.kleur && op2.niveau === 2 &&
        (KLEUR_RANG[op2.kleur] ?? 0) > (KLEUR_RANG[op1.kleur] ?? 0)
      );
      const isResp2LimitRaise = resp2.niveau === 3 && resp2.kleur === op2.kleur;
      if (isOp2Reverse && isResp2LimitRaise) {
        return false;
      }
    }
  }

  const niveau = partnerBod.niveau ?? 1;
  return niveau >= 2 && niveau <= 4;
}

/**
 * Evalueert de hand voor 4SA RKC Blackwood.
 */
export function bepaalBlackwoodBod(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  if (isBlackwoodResponseSituation(context)) {
    return bepaalBlackwoodAntwoord(hand, context);
  }

  if (isHerenVraagResponseSituation(context)) {
    return bepaalHerenVraagAntwoord(hand, context);
  }

  if (!isBlackwoodSituation(context)) {
    return null;
  }

  const hcp = berekenHcp(hand);
  const partnerBod = context.laatsteBiedingPartner;
  const partnerNiveau = partnerBod?.niveau ?? 1;

  // Na een eenvoudig steunbod op 2-niveau (6-9 HCP) is 20+ HCP vereist voor Blackwood
  if (partnerNiveau === 2 && hcp < 20) {
    return null;
  }
  // Na steun op 3-niveau (10-11 HCP) is 15+ HCP vereist
  if (partnerNiveau === 3 && hcp < 15) {
    return null;
  }
  if (hcp < 14) {
    return null;
  }

  return {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.SansAtout,
    alert: true,
    uitleg: '4SA RKC Blackwood (5 keycards: 4 azen + troefheer)',
  };
}

export function isBlackwoodResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 1].type === BodType.Pas ? biedverloop[n - 2] : biedverloop[n - 1];

  return (
    partnerBod.type === BodType.Bod &&
    partnerBod.niveau === 4 &&
    (partnerBod.isSansAtout === true || partnerBod.kleur === BiedKleur.SansAtout) &&
    partnerBod.alert === true &&
    partnerBod.uitleg?.toLowerCase().includes('blackwood') === true
  );
}

export function bepaalBlackwoodAntwoord(hand: Hand, _context: BiedContext): Bieding | null {
  const azen = hand.filter(k => k.rang === Rang.Aas).length;

  if (azen === 0 || azen === 4) {
    return {
      type: BodType.Bod,
      niveau: 5,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: `Blackwood antwoord: 5♣ = ${azen === 4 ? '4 Azen' : '0 Azen'}`,
    };
  }

  if (azen === 1) {
    return {
      type: BodType.Bod,
      niveau: 5,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Blackwood antwoord: 5♦ = 1 Aas',
    };
  }

  if (azen === 2) {
    return {
      type: BodType.Bod,
      niveau: 5,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Blackwood antwoord: 5♥ = 2 Azen',
    };
  }

  return {
    type: BodType.Bod,
    niveau: 5,
    kleur: BiedKleur.Schoppen,
    alert: true,
    uitleg: 'Blackwood antwoord: 5♠ = 3 Azen',
  };
}

export function isHerenVraagResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 1].type === BodType.Pas ? biedverloop[n - 2] : biedverloop[n - 1];

  return (
    partnerBod.type === BodType.Bod &&
    partnerBod.niveau === 5 &&
    (partnerBod.isSansAtout === true || partnerBod.kleur === BiedKleur.SansAtout) &&
    partnerBod.alert === true &&
    (partnerBod.uitleg?.toLowerCase().includes('heren') === true || partnerBod.uitleg?.toLowerCase().includes('5sa') === true)
  );
}

export function bepaalHerenVraagAntwoord(hand: Hand, _context: BiedContext): Bieding | null {
  const heren = hand.filter(k => k.rang === Rang.Heer).length;

  if (heren === 0 || heren === 4) {
    return {
      type: BodType.Bod,
      niveau: 6,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: `Heren antwoord: 6♣ = ${heren === 4 ? '4 Heren' : '0 Heren'}`,
    };
  }

  if (heren === 1) {
    return {
      type: BodType.Bod,
      niveau: 6,
      kleur: BiedKleur.Ruiten,
      alert: true,
      uitleg: 'Heren antwoord: 6♦ = 1 Heer',
    };
  }

  if (heren === 2) {
    return {
      type: BodType.Bod,
      niveau: 6,
      kleur: BiedKleur.Harten,
      alert: true,
      uitleg: 'Heren antwoord: 6♥ = 2 Heren',
    };
  }

  return {
    type: BodType.Bod,
    niveau: 6,
    kleur: BiedKleur.Schoppen,
    alert: true,
    uitleg: 'Heren antwoord: 6♠ = 3 Heren',
  };
}

/**
 * Response Tree knopen voor RKC Blackwood.
 */
export const BLACKWOOD_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'rkc_blackwood_4sa',
    naam: 'RKC Blackwood 4SA',
    beschrijving: '4SA Azen/Keycard vraagbod na bewezen fit',
    conditie: (h, ctx) => isBlackwoodSituation(ctx) && berekenHcp(h) >= 14,
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.SansAtout,
      alert: true,
      uitleg: '4SA RKC Blackwood (5 keycards: 4 azen + troefheer)',
    },
    prioriteit: 120,
  },
];

export const RKC_BLACKWOOD_4SA_REGEL: EnkeleBiedRegel = {
  id: 'rkc_blackwood_4sa',
  naam: 'RKC Blackwood 4SA',
  beschrijving: 'Azen-vraagbod na bewezen fit',
  prioriteit: 120,
  voorwaarden: {
    ronde: 'herbieding',
    minHcp: 14,
    partnerBod: {
      type: BodType.Bod,
      nietSansAtout: true,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.SansAtout,
    alert: true,
  },
  alert: true,
  uitleg: '4SA RKC Blackwood (5 keycards: 4 azen + troefheer)',
};

export const FAMILIE_SLEMCONVENTIES: ConventieFamilie = {
  id: 'slemconventies',
  naam: 'Slemconventies (RKC Blackwood)',
  beschrijving: '4SA RKC Blackwood voor azen- en troefheer-controle',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [RKC_BLACKWOOD_4SA_REGEL],
};

export const BLACKWOOD_CONVENTIE: ModulaireConventie = {
  id: 'slemconventies',
  naam: 'Slemconventies (RKC Blackwood)',
  beschrijving: 'Modulaire RKC Blackwood 4SA met response tree',
  categorie: 'slemconventies',
  appliesTo: (ctx) => isBlackwoodSituation(ctx) || isBlackwoodResponseSituation(ctx) || isHerenVraagResponseSituation(ctx),
  evaluate: bepaalBlackwoodBod,
  responseTree: BLACKWOOD_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_SLEMCONVENTIES,
};

