/**
 * Sessie 109 — Gemengde Controlebiedingen / Cuebids (NBB Groen 5).
 *
 * Zodra de troefkleur vaststaat en er sleminteresse is (15+ HCP met fit),
 * toont een nieuw kleur-bod op 4- of 5-niveau een 1e controle (Aas/renonce) of 2e controle (Heer/singleton).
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
  Rang,
  type Hand,
} from '../../types/cards';
import {
  berekenHcp,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';

const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | undefined> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

export function isCuebodSituation(context: BiedContext): boolean {
  const { biedverloop, isAanBod } = context;
  if (!isAanBod || !biedverloop || biedverloop.length < 2) return false;

  const partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod || partnerBod.type !== BodType.Bod) return false;

  // Er moet een duidelijke, afgesproken troefkleur (fit) zijn
  const troefKleur = partnerBod.kleur;
  if (!troefKleur || troefKleur === BiedKleur.SansAtout) return false;

  // Er MOET een bevestigde fit zijn tussen partner en ons
  const eigenKleur = context.eigenVorigBod?.kleur;
  const isGefit = Boolean(eigenKleur && eigenKleur === troefKleur);
  if (!isGefit) return false;

  // Als partner een invitational limit raise heeft gedaan na een reverse (bijv. 1-niveau antwoord - 2-niveau reverse - 3-niveau steun), geen cuebid.
  const echteBiedingen = biedverloop.filter(b => b.type === BodType.Bod);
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

  // Niveau moet 3 of 4 zijn (bijv. 1♠ - 3♠)
  const niveau = partnerBod.niveau ?? 1;
  if (niveau < 3 || niveau > 4) return false;

  return true;
}

export function bepaalCuebod(hand: Hand, context: BiedContext): Bieding | null {
  if (!isCuebodSituation(context)) return null;

  const hcp = berekenHcp(hand);
  // Sleminteresse vereist minimaal 15+ HCP
  if (hcp < 15) return null;

  const partnerBod = context.laatsteBiedingPartner;
  const troefKleur = partnerBod?.kleur;
  if (!troefKleur) return null;

  // Zoek naar de laagste kleur waarin we een 1e controle (Aas) of 2e controle (Heer) hebben
  const mogelijkeKleuren = [
    BiedKleur.Klaveren,
    BiedKleur.Ruiten,
    BiedKleur.Harten,
    BiedKleur.Schoppen,
  ].filter(k => k !== troefKleur);

  for (const kleur of mogelijkeKleuren) {
    const ck = BIED_NAAR_CARDS_KLEUR[kleur];
    if (!ck) continue;

    const kaarten = hand.filter(c => c.kleur === ck);
    const heeftAas = kaarten.some(c => c.rang === Rang.Aas);
    const heeftHeer = kaarten.some(c => c.rang === Rang.Heer);
    const isSingletonOfRenonce = kaarten.length <= 1;

    if (heeftAas || heeftHeer || isSingletonOfRenonce) {
      // Cuebod op 4-niveau (of 5-niveau indien noodzakelijk)
      const niveau = troefKleur === BiedKleur.Schoppen && kleur === BiedKleur.Klaveren ? 4 : 4;
      return {
        type: BodType.Bod,
        niveau,
        kleur,
        alert: true,
        uitleg: `Gemengd controlebod (cuebod) in ${kleur}: toont 1e of 2e controle bij sleminteresse`,
      };
    }
  }

  return null;
}

export const CUEBOD_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'gemengd_cuebod',
    naam: 'Gemengd Controlebod (Cuebod)',
    beschrijving: 'Controlebod in bijkleur na afgesproken troefkleur bij sleminteresse',
    conditie: (h, ctx) => isCuebodSituation(ctx) && berekenHcp(h) >= 15,
    bod: {
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Klaveren,
      alert: true,
      uitleg: 'Gemengd controlebod (cuebod): toont 1e of 2e controle',
    },
    prioriteit: 115,
  },
];

export const CUEBOD_REGEL: EnkeleBiedRegel = {
  id: 'gemengd_cuebod',
  naam: 'Gemengd Controlebod (Cuebod)',
  beschrijving: 'Controlebod in bijkleur bij sleminteresse',
  prioriteit: 115,
  voorwaarden: {
    ronde: 'herbieding',
    minHcp: 18,
    partnerBod: {
      niveau: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 4,
    kleur: BiedKleur.Klaveren,
    alert: true,
  },
  alert: true,
  uitleg: 'Gemengd controlebod (cuebod): toont 1e of 2e controle',
};

export const FAMILIE_CUEBIDS: ConventieFamilie = {
  id: 'gemengde_cuebids',
  naam: 'Gemengde Controlebiedingen',
  beschrijving: 'Controlebiedingen (cuebids) voor 1e/2e controle bij sleminteresse',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [CUEBOD_REGEL],
};

export const CUEBID_CONVENTIE: ModulaireConventie = {
  id: 'gemengde_cuebids',
  naam: 'Gemengde Controlebiedingen',
  beschrijving: 'Controlebiedingen (cuebids) in bijkleuren',
  categorie: 'slemconventies',
  appliesTo: isCuebodSituation,
  evaluate: bepaalCuebod,
  responseTree: CUEBOD_RESPONSE_TREE,
  naarConventieFamilie: () => FAMILIE_CUEBIDS,
};
