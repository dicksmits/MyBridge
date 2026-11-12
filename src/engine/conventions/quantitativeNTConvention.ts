/**
 * Sessie 109 — Modulaire Kwantitatieve 4SA Conventie (NBB Groen 5).
 *
 * Direct na 1SA (of 2SA) is 4SA een kwantitatieve uitnodiging tot 6SA.
 *
 * Acceptatieregel voor Opener:
 * - 6SA bij 17 HCP, of bij 16 HCP én een vijfkaart.
 * - In alle andere gevallen (15 HCP, of 16 HCP zonder 5-kaart): Pas.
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
} from '../../types/cards';
import {
  berekenHcp,
  berekenKleurlengtes,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';

function is1SaOf2SaBod(bod?: Bieding | null): boolean {
  if (!bod || bod.type !== BodType.Bod) return false;
  return (bod.niveau === 1 || bod.niveau === 2) && (bod.isSansAtout === true || bod.kleur === BiedKleur.SansAtout);
}

export function isQuantitative4NTSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length === 0) return false;

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod) return false;

  if (!is1SaOf2SaBod(partnerBod)) return false;

  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type === BodType.Bod) {
    return false;
  }

  return true;
}

export function isQuantitative4NTResponseSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const n = biedverloop.length;
  const partnerBod = biedverloop[n - 1].type === BodType.Pas ? biedverloop[n - 2] : biedverloop[n - 1];

  return (
    partnerBod.type === BodType.Bod &&
    partnerBod.niveau === 4 &&
    (partnerBod.isSansAtout === true || partnerBod.kleur === BiedKleur.SansAtout) &&
    !partnerBod.alert
  );
}

export function bepaalQuantitative4NTBod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isQuantitative4NTSituation(context)) return null;

  const hcp = berekenHcp(hand);
  // Kwantitatieve 4SA vereist 16 HCP inviterend voor klein slem (16 + 16 = 32 HCP)
  if (hcp < 16 || hcp > 18) return null;

  return {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.SansAtout,
    uitleg: 'Kwantitatieve 4SA: uitnodiging tot 6SA (16 HCP)',
  };
}

export function bepaalQuantitative4NTAntwoord(hand: Hand, context: BiedContext): Bieding | null {
  if (!isQuantitative4NTResponseSituation(context)) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const maxKleurlengte = Math.max(...Object.values(lengtes));

  // Opener accepteert 6SA bij:
  // - 17 HCP
  // - of 16 HCP én een vijfkaart (maxKleurlengte >= 5)
  const accepteertSlem = hcp >= 17 || (hcp === 16 && maxKleurlengte >= 5);

  if (accepteertSlem) {
    return {
      type: BodType.Bod,
      niveau: 6,
      kleur: BiedKleur.SansAtout,
      uitleg: `Accepteer kwantitatieve 4SA naar 6SA (${hcp} HCP${hcp === 16 ? ' + 5-kaart' : ''})`,
    };
  }

  return {
    type: BodType.Pas,
    uitleg: `Pas op kwantitatieve 4SA: onvoldoende waarde voor slem (${hcp} HCP zonder 5-kaart)`,
  };
}

export const QUANTITATIVE_4NT_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'quantitative_4sa',
    naam: 'Kwantitatieve 4SA',
    beschrijving: 'Kwantitatieve uitnodiging tot 6SA na 1SA/2SA opening',
    conditie: (h, ctx) => isQuantitative4NTSituation(ctx) && berekenHcp(h) >= 16 && berekenHcp(h) <= 18,
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.SansAtout,
      uitleg: 'Kwantitatieve 4SA: uitnodiging tot 6SA (16 HCP)',
    },
    prioriteit: 110,
  },
];

export const QUANTITATIVE_4SA_REGEL: EnkeleBiedRegel = {
  id: 'quantitative_4sa',
  naam: 'Kwantitatieve 4SA',
  beschrijving: 'Kwantitatieve uitnodiging tot 6SA',
  prioriteit: 110,
  voorwaarden: {
    ronde: 'eerste_antwoord',
    minHcp: 16,
    maxHcp: 18,
  },
  bod: {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.SansAtout,
  },
  uitleg: 'Kwantitatieve 4SA: uitnodiging tot 6SA (16 HCP)',
};

export const FAMILIE_KWANTITATIEF_4SA: ConventieFamilie = {
  id: 'kwantitatief_4sa',
  naam: 'Kwantitatieve 4SA',
  beschrijving: 'Kwantitatieve 4SA uitnodiging na 1SA/2SA opening',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [QUANTITATIVE_4SA_REGEL],
};

export const QUANTITATIVE_NT_CONVENTIE: ModulaireConventie = {
  id: 'kwantitatief_4sa',
  naam: 'Kwantitatieve 4SA',
  beschrijving: 'Kwantitatieve 4SA uitnodiging na 1SA/2SA opening',
  categorie: 'slemconventies',
  appliesTo: (ctx) => isQuantitative4NTSituation(ctx) || isQuantitative4NTResponseSituation(ctx),
  evaluate: (h, ctx) => {
    if (isQuantitative4NTSituation(ctx)) return bepaalQuantitative4NTBod(h, ctx);
    if (isQuantitative4NTResponseSituation(ctx)) return bepaalQuantitative4NTAntwoord(h, ctx);
    return null;
  },
  responseTree: QUANTITATIVE_4NT_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_KWANTITATIEF_4SA,
};
