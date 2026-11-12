/**
 * Sessie 70 — Modulaire Conventie: De Vierde Kleur (Mancheforcing Wachtbod)
 * WBF Laws of Duplicate Bridge 2017: Law 40B (Special Partnership Understandings) & Law 18E (Rank of the Denominations).
 * NBB Biedermeijer Blauw Lesbrief 2: De Vierde Kleur.
 *
 * Bevat:
 * - Detectie van de ongeboden vierde kleur na drie natuurlijk geboden kleuren.
 * - Triggerdetectie (`appliesTo`) voor zowel het wachtbod (responder) als de response tree (opener).
 * - Het wachtbod door de responder (kunstmatig, alert: true, mancheforcing).
 * - Gestructureerde Response Tree voor opener:
 *   1. Prioriteit 1: 3-kaart steun voor de eerste kleur van responder.
 *   2. Prioriteit 2: Sans Atout (2SA/3SA) met stopper in de vierde kleur.
 *   3. Prioriteit 3: Herhaling van eigen kleur met extra lengte (6-kaart opening of 5-5).
 *   4. Fallback: Goedkoopste legale herbieding in eigen kleur.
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
  type Kaart,
} from '../../types/cards';
import {
  berekenHcp,
  berekenKleurlengtes,
} from '../evaluator';
import {
  type ModulaireConventie,
  type ConventieBeslisKnoop,
} from './conventionTypes';
import { heeftStopperInKleur } from './informationalDouble';

const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | undefined> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

const CARDS_NAAR_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

const ALLE_VIER_KLEUREN: readonly CardsKleur[] = [
  CardsKleur.Klaveren,
  CardsKleur.Ruiten,
  CardsKleur.Harten,
  CardsKleur.Schoppen,
];

export interface VierdeKleurDetails {
  biedKleur: BiedKleur;
  cardsKleur: CardsKleur;
  laagsteNiveau: number;
  eersteKleurResponder?: BiedKleur;
  eersteKleurCards?: CardsKleur;
  openingsKleur?: BiedKleur;
  tweedeKleurOpener?: BiedKleur;
}

/**
 * Bepaalt het minimaal legale niveau voor een nieuw bod in `gewensteKleur`
 * volgend op het laatst geplaatste bod in de veiling.
 * // Law 18E: rank of the denominations
 */
function bepaalLaagsteNiveau(
  laatstBod: { niveau: number; kleur: BiedKleur },
  gewensteKleur: BiedKleur
): number {
  const nieuwRang = KLEUR_RANG[gewensteKleur] ?? 1;
  const laatstRang = KLEUR_RANG[laatstBod.kleur] ?? 1;

  if (nieuwRang > laatstRang) {
    return laatstBod.niveau;
  }
  return laatstBod.niveau + 1;
}

/**
 * Analyseert het biedverloop en retourneert de details van de 4e kleur
 * indien er sprake is van 3 verschillende geboden kleuren in een ongestoorde veiling.
 */
export function bepaalVierdeKleurKleur(context: BiedContext): VierdeKleurDetails | null {
  if (
    context.isCompetitief ||
    context.fase === 'competitief' ||
    context.ronde === 'competitief'
  ) {
    return null;
  }

  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 3) return null;

  // In een ongestoorde veiling moeten tegenstanders altijd gepast hebben
  for (let i = 0; i < verloop.length; i++) {
    if (i % 2 === 1 && verloop[i].type !== BodType.Pas) {
      return null;
    }
  }

  // Filter reële biedingen (type === 'bod')
  const echteBiedingen: { niveau: number; kleur: BiedKleur; alert?: boolean }[] = [];
  for (const call of verloop) {
    if (call.type === BodType.Double || call.type === BodType.Redouble) {
      // Competitieve actie / verstoring: geen standaard 4e kleur
      return null;
    }
    if (call.type === BodType.Bod && call.niveau && call.kleur) {
      if (call.kleur === BiedKleur.SansAtout) {
        // Zodra SA geboden is, is er geen 4e kleur meer van toepassing
        return null;
      }
      echteBiedingen.push({
        niveau: call.niveau,
        kleur: call.kleur,
        alert: call.alert,
      });
    }
  }

  // Er moeten minstens 3 reële kleurbiedingen zijn gedaan door de partij
  if (echteBiedingen.length < 3) return null;

  // Haal de unieke kleuren op van de eerste 3 biedingen (bod 1 opener, bod 2 responder, bod 3 opener)
  const uniekeKleuren = new Set<BiedKleur>();
  for (let i = 0; i < 3; i++) {
    uniekeKleuren.add(echteBiedingen[i].kleur);
  }

  // Er moeten exact 3 verschillende kleuren zijn
  if (uniekeKleuren.size !== 3) return null;

  // Zoek de ontbrekende 4e kleur
  const gebodenCardsKleuren = Array.from(uniekeKleuren)
    .map((k) => BIED_NAAR_CARDS_KLEUR[k])
    .filter((k): k is CardsKleur => k !== undefined);

  const ontbrekendeCardsKleur = ALLE_VIER_KLEUREN.find(
    (k) => !gebodenCardsKleuren.includes(k)
  );

  if (!ontbrekendeCardsKleur) return null;

  const vierdeBiedKleur = CARDS_NAAR_BIED_KLEUR[ontbrekendeCardsKleur];
  const laatsteBod = echteBiedingen[echteBiedingen.length - 1];
  const laagsteNiveau = bepaalLaagsteNiveau(laatsteBod, vierdeBiedKleur);

  const openingsKleur = echteBiedingen[0].kleur;
  const eersteKleurResponder = echteBiedingen[1].kleur;
  const tweedeKleurOpener = echteBiedingen[2].kleur;

  return {
    biedKleur: vierdeBiedKleur,
    cardsKleur: ontbrekendeCardsKleur,
    laagsteNiveau,
    eersteKleurResponder,
    eersteKleurCards: BIED_NAAR_CARDS_KLEUR[eersteKleurResponder],
    openingsKleur,
    tweedeKleurOpener,
  };
}

/**
 * Controleert of de responder nu aan beurt is om de vierde kleur te bieden als wachtbod.
 * - Exact 3 eerdere kleurbiedingen (opener, responder, opener)
 * - Tegenstander heeft alleen gepast
 */
export function isFourthSuitSituation(context: BiedContext): boolean {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 3) return false;

  const details = bepaalVierdeKleurKleur(context);
  if (!details) return false;

  // Filter echte biedingen
  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  // Er moeten precies 3 eerdere kleurbiedingen zijn
  if (echteBiedingen.length !== 3) return false;

  // Het laatste bod moet van partner zijn (opener's 2e bod)
  if (!context.laatsteBiedingPartner || context.laatsteBiedingPartner.type !== BodType.Bod) {
    return false;
  }

  // De tegenstander mag niet tussengeboden hebben
  if (context.laatsteBiedingTegenstander && context.laatsteBiedingTegenstander.type !== BodType.Pas) {
    return false;
  }

  return true;
}

/**
 * Controleert of de opener aan beurt is om te reageren op de vierde kleur van responder.
 * - Exact 4 eerdere biedingen waarvan het 4e bod de vierde kleur is
 * - Partner's laatste bod was de vierde kleur
 */
export function isFourthSuitResponseSituation(context: BiedContext): boolean {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 4) return false;

  const details = bepaalVierdeKleurKleur(context);
  if (!details) return false;

  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 4) return false;

  // Het 4e bod moet gelijk zijn aan de vierde kleur
  const vierdeBod = echteBiedingen[3];
  if (vierdeBod.kleur !== details.biedKleur) return false;

  // Partner heeft zojuist dit bod geplaatst
  if (
    !context.laatsteBiedingPartner ||
    context.laatsteBiedingPartner.type !== BodType.Bod ||
    context.laatsteBiedingPartner.kleur !== details.biedKleur
  ) {
    return false;
  }

  return true;
}

/**
 * Evalueert het wachtbod van responder (de 4e kleur).
 * Mancheforcing: vereist >= 10 HCP (of Zar >= 24) en geen reeds gevonden 8+ fit.
 */
export function bepaalVierdeKleurBod(hand: Hand, context: BiedContext): Bieding | null {
  const details = bepaalVierdeKleurKleur(context);
  if (!details) return null;

  const hcp = berekenHcp(hand);
  if (hcp < 10) {
    return null;
  }

  const lengtes = berekenKleurlengtes(hand);

  // 1. Als responder 3+ kaart fit in openers 1e kleur heeft, of 4+ kaart fit in openers 2e kleur ALS dit een Hoge kleur (major) is,
  // gaat een natuurlijke verhoging/fitbod VOOR op het kunstmatige 4e kleur wachtbod.
  if (details.openingsKleur) {
    const openingsCardsKleur = BIED_NAAR_CARDS_KLEUR[details.openingsKleur];
    if (openingsCardsKleur && (lengtes[openingsCardsKleur] ?? 0) >= 3) {
      return null;
    }
  }
  if (details.tweedeKleurOpener) {
    const isTweedeKleurMajor =
      details.tweedeKleurOpener === BiedKleur.Harten ||
      details.tweedeKleurOpener === BiedKleur.Schoppen;
    const tweedeCardsKleur = BIED_NAAR_CARDS_KLEUR[details.tweedeKleurOpener];
    if (isTweedeKleurMajor && tweedeCardsKleur && (lengtes[tweedeCardsKleur] ?? 0) >= 4) {
      return null;
    }
  }

  // 2. Als responder de 4e kleur gestopt heeft (dekking), biedt responder natuurlijk SA.
  const kaarten = Array.isArray(hand) ? hand : ((hand as unknown as { kaarten: Kaart[] }).kaarten ?? []);
  if (heeftStopperInKleur(kaarten, details.cardsKleur)) {
    return null;
  }

  // 3. Als responder een eigen 6-kaart heeft, herhaalt responder de eigen kleur.
  if (details.eersteKleurCards && (lengtes[details.eersteKleurCards] ?? 0) >= 6) {
    return null;
  }

  // // Law 40B: Kunstmatig mancheforcing wachtbod
  return {
    type: BodType.Bod,
    niveau: details.laagsteNiveau,
    kleur: details.biedKleur,
    alert: true,
    uitleg: 'Vierde kleur: mancheforcing wachtbod',
  };
}

/**
 * Evalueert de opener's reactie op de 4e kleur conform de response tree.
 * NBB Biedermeijer Blauw Lesbrief 2:
 * Prioriteit 1: 3-kaart steun in eerste kleur responder
 * Prioriteit 2: Sans Atout met stopper in 4e kleur
 * Prioriteit 3: Herhaling eigen openingskleur met extra lengte (6-kaart) of 2e kleur (5-5)
 * Prioriteit 4: Fallback goedkoopste herbieding
 */
export function bepaalOpenerReactieNaVierdeKleur(hand: Hand, context: BiedContext): Bieding | null {
  const details = bepaalVierdeKleurKleur(context);
  if (!details) return null;

  const lengtes = berekenKleurlengtes(hand);
  const hcp = berekenHcp(hand);
  const laatsteBod = context.laatsteBiedingPartner;
  if (!laatsteBod || laatsteBod.type !== BodType.Bod || !laatsteBod.niveau) {
    return null;
  }

  // Prioriteit 1: 3-kaart steun in eerste kleur van responder
  if (details.eersteKleurCards && details.eersteKleurResponder) {
    const aantalInKleur = lengtes[details.eersteKleurCards] ?? 0;
    if (aantalInKleur >= 3) {
      const steunNiveau = bepaalLaagsteNiveau(
        laatsteBod as { niveau: number; kleur: BiedKleur },
        details.eersteKleurResponder
      );
      return {
        type: BodType.Bod,
        niveau: steunNiveau,
        kleur: details.eersteKleurResponder,
        uitleg: `3-kaart steun in partner’s kleur na vierde kleur: ${steunNiveau}${details.eersteKleurResponder}`,
      };
    }
  }

  // Prioriteit 2: Sans Atout met stopper in de vierde kleur
  const kaarten = Array.isArray(hand) ? hand : ((hand as unknown as { kaarten: Kaart[] }).kaarten ?? []);
  const heeftStopper = heeftStopperInKleur(kaarten, details.cardsKleur);
  if (heeftStopper) {
    // 2SA met minimum (12-14), 3SA met maximum (15+) of als 2SA niet meer kan
    let saNiveau = bepaalLaagsteNiveau(
      laatsteBod as { niveau: number; kleur: BiedKleur },
      BiedKleur.SansAtout
    );
    if (hcp >= 15 && saNiveau < 3) {
      saNiveau = 3;
    }
    return {
      type: BodType.Bod,
      niveau: Math.max(saNiveau, 2),
      kleur: BiedKleur.SansAtout,
      uitleg: `Sans Atout met stopper in vierde kleur: ${Math.max(saNiveau, 2)}SA`,
    };
  }

  // Prioriteit 3: Herhaling eigen openingskleur met 6-kaart of extra lengte
  if (details.openingsKleur) {
    const openingsCardsKleur = BIED_NAAR_CARDS_KLEUR[details.openingsKleur];
    if (openingsCardsKleur && (lengtes[openingsCardsKleur] ?? 0) >= 6) {
      const niveau = bepaalLaagsteNiveau(
        laatsteBod as { niveau: number; kleur: BiedKleur },
        details.openingsKleur
      );
      return {
        type: BodType.Bod,
        niveau,
        kleur: details.openingsKleur,
        uitleg: `Herhaling openingskleur met extra lengte (6-kaart): ${niveau}${details.openingsKleur}`,
      };
    }
  }

  // Extra lengte in tweede kleur (5-5 verdeling)
  if (details.tweedeKleurOpener) {
    const tweedeCardsKleur = BIED_NAAR_CARDS_KLEUR[details.tweedeKleurOpener];
    if (tweedeCardsKleur && (lengtes[tweedeCardsKleur] ?? 0) >= 5) {
      const niveau = bepaalLaagsteNiveau(
        laatsteBod as { niveau: number; kleur: BiedKleur },
        details.tweedeKleurOpener
      );
      return {
        type: BodType.Bod,
        niveau,
        kleur: details.tweedeKleurOpener,
        uitleg: `Herhaling tweede kleur met extra lengte (5-5): ${niveau}${details.tweedeKleurOpener}`,
      };
    }
  }

  // Fallback: goedkoopste herbieding in openingskleur of 2e kleur
  const fallbackKleur = details.tweedeKleurOpener ?? details.openingsKleur;
  if (fallbackKleur) {
    const niveau = bepaalLaagsteNiveau(
      laatsteBod as { niveau: number; kleur: BiedKleur },
      fallbackKleur
    );
    return {
      type: BodType.Bod,
      niveau,
      kleur: fallbackKleur,
      uitleg: `Goedkoopste herbieding na vierde kleur: ${niveau}${fallbackKleur}`,
    };
  }

  return null;
}

/**
 * Gestructureerde Response Tree voor De Vierde Kleur (WBF Law 40).
 */
export const VIERDE_KLEUR_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'vierde_kleur_vraagbod',
    naam: 'Vierde Kleur Vraagbod (Responder)',
    beschrijving: 'Biedt de 4e ongeboden kleur met >= 10 HCP als mancheforcing wachtbod',
    conditie: (hand, context) => isFourthSuitSituation(context) && berekenHcp(hand) >= 10,
    bod: { type: BodType.Bod }, // Dynamisch ingevuld via evaluate
    prioriteit: 100,
    alert: true,
    uitleg: 'Vierde kleur: mancheforcing wachtbod',
  },
  {
    id: 'vierde_kleur_antw_3krt_steun',
    naam: '3-kaart steun responder (Opener)',
    beschrijving: 'Prioriteit 1: Toont driekaart steun in responder’s eerste kleur',
    conditie: (hand, context) => {
      if (!isFourthSuitResponseSituation(context)) return false;
      const details = bepaalVierdeKleurKleur(context);
      if (!details?.eersteKleurCards) return false;
      return (berekenKleurlengtes(hand)[details.eersteKleurCards] ?? 0) >= 3;
    },
    bod: { type: BodType.Bod },
    prioriteit: 90,
  },
  {
    id: 'vierde_kleur_antw_sa_stopper',
    naam: 'Sans Atout met stopper in 4e kleur (Opener)',
    beschrijving: 'Prioriteit 2: Biedt 2SA/3SA met zekere stopper in de vierde kleur',
    conditie: (hand, context) => {
      if (!isFourthSuitResponseSituation(context)) return false;
      const details = bepaalVierdeKleurKleur(context);
      if (!details) return false;
      const kaarten = Array.isArray(hand) ? hand : ((hand as unknown as { kaarten: Kaart[] }).kaarten ?? []);
      return heeftStopperInKleur(kaarten, details.cardsKleur);
    },
    bod: { type: BodType.Bod, kleur: BiedKleur.SansAtout },
    prioriteit: 80,
  },
  {
    id: 'vierde_kleur_antw_extra_lengte',
    naam: 'Herhaling eigen kleur met extra lengte (Opener)',
    beschrijving: 'Prioriteit 3: Herhaalt openingskleur met 6+ kaart of 2e kleur met 5-5',
    conditie: (hand, context) => {
      if (!isFourthSuitResponseSituation(context)) return false;
      const details = bepaalVierdeKleurKleur(context);
      if (!details?.openingsKleur) return false;
      const lengtes = berekenKleurlengtes(hand);
      const openingsCards = BIED_NAAR_CARDS_KLEUR[details.openingsKleur];
      return openingsCards ? (lengtes[openingsCards] ?? 0) >= 6 : false;
    },
    bod: { type: BodType.Bod },
    prioriteit: 70,
  },
];

/**
 * De modulaire conventiedefinitie voor "De Vierde Kleur".
 */
export const VIERDE_KLEUR_CONVENTIE: ModulaireConventie = {
  id: 'vierde_kleur',
  naam: 'De Vierde Kleur (Mancheforcing Wachtbod)',
  beschrijving:
    'Kunstmatig mancheforcing wachtbod na drie natuurlijk geboden kleuren (Biedermeijer Blauw Lesbrief 2 / WBF Law 40)',
  categorie: 'overig',
  appliesTo: (context: BiedContext): boolean => {
    return isFourthSuitSituation(context) || isFourthSuitResponseSituation(context);
  },
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    if (isFourthSuitSituation(context)) {
      return bepaalVierdeKleurBod(hand, context);
    }
    if (isFourthSuitResponseSituation(context)) {
      return bepaalOpenerReactieNaVierdeKleur(hand, context);
    }
    return null;
  },
  responseTree: VIERDE_KLEUR_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => {
    const regels: EnkeleBiedRegel[] = [
      {
        id: 'vierde_kleur_vraagbod',
        naam: 'Vierde Kleur Wachtbod',
        beschrijving: 'Mancheforcing wachtbod in de vierde ongeboden kleur',
        prioriteit: 85,
        voorwaarden: { minHcp: 10 },
        bod: {
          type: BodType.Bod,
          alert: true,
          uitleg: 'Vierde kleur: mancheforcing wachtbod',
        },
        alert: true,
        uitleg: 'Vierde kleur: mancheforcing wachtbod',
      },
    ];

    return {
      id: 'vierde_kleur',
      naam: 'De Vierde Kleur',
      beschrijving: 'Mancheforcing wachtbod na 3 geboden kleuren (Biedermeijer Blauw Lesbrief 2)',
      categorie: 'overig',
      ingeschakeld: true,
      regels,
    };
  },
};
