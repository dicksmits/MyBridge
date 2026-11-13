/**
 * Sessie 89 — NBB Biedregels: De Herbieding van de Openaar
 * WBF Laws of Duplicate Bridge 2017: Law 18E (Rank of the Denominations) & Law 40B.
 * NBB Biedermeijer Groen 1: De herbieding van de openaar.
 *
 * Bevat:
 * - Detectie van opener's herbiedingsituaties (1-over-1, 2-over-1, 1SA, steun in major).
 * - Trialbods (manche-invitatie na fit).
 * - Reversebieden (16+ HCP, 5-kaart laag / 4-kaart hoog, 1-ronde forcing).
 * - Sprongbieden en pas-besluiten op basis van de drie krachtzones:
 *   * Minimum: 12-14 HCP
 *   * Medium: 15-17 HCP
 *   * Maximum: 18-19 HCP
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
  evaluerenHand,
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

export interface OpenerHerbiedingDetails {
  openingsBod: Bieding;
  openingsKleur: BiedKleur;
  openingsCardsKleur?: CardsKleur;
  responderBod: Bieding;
  responderKleur?: BiedKleur;
  responderCardsKleur?: CardsKleur;
  isEenOverEen: boolean;
  isTweeOverEen: boolean;
  isSaAntwoord: boolean;
  isMajorFitRaise: boolean;
  openerRebid?: Bieding;
  openerRebidKleur?: BiedKleur;
  responderTweedeBod?: Bieding;
  isNaReverseResponse?: boolean;
}

/**
 * Analyseert het veilingverloop om vast te stellen of opener nu aan beurt is voor zijn 2e of 3e bod.
 * // Law 18E (Rank of the Denominations)
 */
export function analyseerOpenerHerbiedingSituatie(context: BiedContext): OpenerHerbiedingDetails | null {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 3) return null;

  // Filter reële biedingen (type === 'bod')
  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 2 && echteBiedingen.length !== 4) return null;

  const openingsBod = echteBiedingen[0];
  const responderBod = echteBiedingen[1];

  if (!openingsBod.kleur || !openingsBod.niveau || openingsBod.niveau !== 1) {
    return null; // NBB Groen 1 / Blauw 1 herbiedingen gelden na 1-niveau kleuroopening
  }

  const openingsKleur = openingsBod.kleur;
  const openingsCardsKleur = BIED_NAAR_CARDS_KLEUR[openingsKleur];
  const responderKleur = responderBod.kleur;
  const responderCardsKleur = responderKleur ? BIED_NAAR_CARDS_KLEUR[responderKleur] : undefined;

  // Controleer of de tegenstanders niet hebben tussengeboden
  if (context.isCompetitief) return null;

  const isSaAntwoord = responderKleur === BiedKleur.SansAtout && responderBod.niveau === 1;
  const isEenOverEen =
    Boolean(responderKleur && responderBod.niveau === 1 && responderKleur !== BiedKleur.SansAtout);
  const isTweeOverEen =
    Boolean(responderKleur && responderBod.niveau === 2 && responderKleur !== openingsKleur && responderKleur !== BiedKleur.SansAtout);
  const isMajorFitRaise =
    Boolean(responderKleur && responderKleur === openingsKleur && responderBod.niveau === 2);

  if (echteBiedingen.length === 4) {
    const openerRebid = echteBiedingen[2];
    const responderTweedeBod = echteBiedingen[3];
    const openerRebidKleur = openerRebid.kleur;

    const isReverse = Boolean(
      openerRebid.alert ||
        (openerRebidKleur &&
          openingsKleur &&
          openerRebidKleur !== openingsKleur &&
          openerRebid.niveau === 2 &&
          KLEUR_RANG[openerRebidKleur] > KLEUR_RANG[openingsKleur])
    );

    if (isReverse) {
      return {
        openingsBod,
        openingsKleur,
        openingsCardsKleur,
        responderBod,
        responderKleur,
        responderCardsKleur,
        isEenOverEen,
        isTweeOverEen,
        isSaAntwoord,
        isMajorFitRaise,
        openerRebid,
        openerRebidKleur,
        responderTweedeBod,
        isNaReverseResponse: true,
      };
    }
    return null;
  }

  return {
    openingsBod,
    openingsKleur,
    openingsCardsKleur,
    responderBod,
    responderKleur,
    responderCardsKleur,
    isEenOverEen,
    isTweeOverEen,
    isSaAntwoord,
    isMajorFitRaise,
  };
}

/**
 * Evalueert de herbieding van opener conform NBB Biedermeijer Groen 1.
 */
export function bepaalNbbOpenerHerbieding(hand: Hand, context: BiedContext): Bieding | null {
  const details = analyseerOpenerHerbiedingSituatie(context);
  if (!details) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const beoordeling = evaluerenHand(hand);

  const { openingsKleur, openingsCardsKleur, responderKleur, responderCardsKleur } = details;

  // Reactie van opener op het vervolg van responder na opener reverse (bijv. 1♦ - 1♠ - 2♥ - 3♦/3♥)
  if (details.isNaReverseResponse && details.openerRebidKleur && details.responderTweedeBod) {
    const resp2 = details.responderTweedeBod;

    // A. Antwoorder bood limietbod 3♥ (8-9 HCP met 4-kaart fit in opener's 2e kleur)
    if (resp2.niveau === 3 && resp2.kleur === details.openerRebidKleur) {
      if (hcp <= 16) {
        return {
          type: BodType.Pas,
          uitleg: 'Pas op limietbod 3♥ na reversebod (NBB Biedermeijer Blauw 1): minimum reverse (16 HCP)',
        };
      }
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: details.openerRebidKleur,
        uitleg: 'Manche 4♥ na limietbod 3♥ na reversebod (NBB Biedermeijer Blauw 1): maximum reverse (17-19 HCP)',
      };
    }

    // B. Antwoorder bood voorkeur 3♦ of 2SA (6-7 HCP niet-forcing)
    if ((resp2.niveau === 3 && resp2.kleur === details.openingsKleur) || (resp2.niveau === 2 && resp2.kleur === BiedKleur.SansAtout)) {
      if (hcp <= 16) {
        return {
          type: BodType.Pas,
          uitleg: 'Pas op voorkeur na reversebod (NBB Biedermeijer Blauw 1): minimum reverse (16 HCP)',
        };
      }
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        uitleg: '3SA na voorkeur reversebod (NBB Biedermeijer Blauw 1): maximum reverse (17-19 HCP)',
      };
    }
  }

  // 1. Trialbod na steun in major (1♥ - 2♥ of 1♠ - 2♠)
  // NBB Biedermeijer Groen 1: 15-17 HCP (medium/invitatie) met 4+ zijkleur vraagt om hulp/waarden in zijkleur
  if (details.isMajorFitRaise) {
    if (hcp >= 15 && hcp <= 17) {
      // Zoek een 4+ kaart zijkleur voor trialbod
      const zijkleuren: BiedKleur[] = [
        BiedKleur.Klaveren,
        BiedKleur.Ruiten,
        BiedKleur.Harten,
        BiedKleur.Schoppen,
      ].filter((k) => k !== openingsKleur);

      for (const k of zijkleuren) {
        const ck = BIED_NAAR_CARDS_KLEUR[k];
        if (ck && (lengtes[ck] ?? 0) >= 4) {
          return {
            type: BodType.Bod,
            niveau: 3,
            kleur: k,
            uitleg: `Trialbod (NBB Biedermeijer Groen 1): manche-invitatie na fit in ${openingsKleur}, vraagt om hulp in ${k}`,
          };
        }
      }
      // Fallback: nodig partner uit met 3-major
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: openingsKleur,
        uitleg: `Manche-invitatie (NBB Biedermeijer Groen 1): 15-17 HCP met fit`,
      };
    } else if (hcp >= 18) {
      // Direct naar manche met 18+ HCP
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: openingsKleur,
        uitleg: `Directe manche (NBB Biedermeijer Groen 1): 18+ HCP met fit`,
      };
    } else {
      // Pas met minimum 12-14 HCP
      return { type: BodType.Pas, uitleg: `Pas (NBB Biedermeijer Groen 1): minimum 12-14 HCP na 2-over-1 fitsteun` };
    }
  }

  // 2. Herbieding na 1-over-1 of 2-over-1 bijbod
  if (details.isEenOverEen || details.isTweeOverEen || details.isSaAntwoord) {
    // A. Reversebod (NBB Blauw 1: 16-19 HCP na 1-over-1, 15+ HCP na 2-over-1, 5+ kaart opening, 4+ kaart hogere kleur op 2-niveau)
    // // Law 18E (Rank of the Denominations)
    const drempelHcp = details.isTweeOverEen ? 15 : 16;
    if (hcp >= drempelHcp && openingsCardsKleur && (lengtes[openingsCardsKleur] ?? 0) >= 5) {
      const openingsRang = KLEUR_RANG[openingsKleur];
      const mogelijkeReverseKleuren: BiedKleur[] = [
        BiedKleur.Schoppen,
        BiedKleur.Harten,
        BiedKleur.Ruiten,
        BiedKleur.Klaveren,
      ].filter((k) => KLEUR_RANG[k] > openingsRang && k !== responderKleur);

      for (const k of mogelijkeReverseKleuren) {
        const ck = BIED_NAAR_CARDS_KLEUR[k];
        if (ck && (lengtes[ck] ?? 0) >= 4) {
          return {
            type: BodType.Bod,
            niveau: 2,
            kleur: k,
            alert: true,
            uitleg: `Reversebod (NBB Biedermeijer Blauw 1): ${details.isTweeOverEen ? '15+' : '16-19'} HCP, 5+ ${openingsKleur} en 4+ ${k} (${details.isTweeOverEen ? 'mancheforcing' : 'rondeforcing'})`,
          };
        }
      }
    }

    // B. Steun met 4-kaart fit in responder's kleur
    if (responderCardsKleur && (lengtes[responderCardsKleur] ?? 0) >= 4) {
      if (hcp <= 14) {
        // Minimum (12-14 HCP): Steun op 2-niveau
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: responderKleur,
          uitleg: `NBB Biedermeijer Groen 1: Minimum (12-14 HCP) met 4-kaart fit in partner's kleur (${responderKleur})`,
        };
      }
      if (hcp <= 17) {
        // Medium (15-17 HCP): Sprongsteun naar 3-niveau
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: responderKleur,
          uitleg: `NBB Biedermeijer Groen 1: Medium (15-17 HCP) sprongsteun met 4-kaart fit in partner's kleur (${responderKleur})`,
        };
      }
      // Maximum (18-19 HCP): Directe manchesteun naar 4-niveau
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: responderKleur,
        uitleg: `NBB Biedermeijer Groen 1: Maximum (18-19 HCP) directe manchesteun met 4-kaart fit in ${responderKleur}`,
      };
    }

    // C. Maximum (18-19 HCP) evenwichtig zonder fit -> 2SA sprongherbieding
    if (hcp >= 18 && hcp <= 19 && beoordeling.evenwichtig) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        uitleg: `NBB Biedermeijer Groen 1: Maximum (18-19 HCP) evenwichtig, sprongherbieding 2SA`,
      };
    }

    // D. Herhalen eigen 5- of 6-kaart opening
    if (openingsCardsKleur && (lengtes[openingsCardsKleur] ?? 0) >= 5) {
      if (hcp <= 14) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: openingsKleur,
          uitleg: `NBB Biedermeijer Groen 1: Minimum (12-14 HCP) met eigen 5/6-kaart ${openingsKleur}`,
        };
      }
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: openingsKleur,
        uitleg: `NBB Biedermeijer Groen 1: Medium (15-17 HCP) sprongherbieding eigen 6-kaart ${openingsKleur}`,
      };
    }

    // E. Tweede kleur (non-reverse, lagere rang op 2-niveau)
    const openingsRang = KLEUR_RANG[openingsKleur];
    const lagereKleuren: BiedKleur[] = [
      BiedKleur.Klaveren,
      BiedKleur.Ruiten,
      BiedKleur.Harten,
    ].filter((k) => KLEUR_RANG[k] < openingsRang && k !== responderKleur);

    for (const k of lagereKleuren) {
      const ck = BIED_NAAR_CARDS_KLEUR[k];
      if (ck && (lengtes[ck] ?? 0) >= 4) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: k,
          uitleg: `NBB Biedermeijer Groen 1: Tweede kleur (${k}) op 2-niveau (12-15 HCP, 4+ kaart)`,
        };
      }
    }

    // F. Minimum (12-14 HCP) evenwichtig zonder fit -> 1SA
    if (hcp <= 14 && beoordeling.evenwichtig) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        uitleg: `NBB Biedermeijer Groen 1: Minimum (12-14 HCP) evenwichtige herbieding 1SA`,
      };
    }

    // Fallback: 1SA (of 2-niveau eigen kleur)
    if (hcp <= 14) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        uitleg: `NBB Biedermeijer Groen 1: Herbieding 1SA met minimum hand`,
      };
    }
  }

  // 3. Herbieding na 1SA bijbod (6-9 HCP)
  if (details.isSaAntwoord) {
    if (hcp <= 14 && beoordeling.evenwichtig) {
      return {
        type: BodType.Pas,
        uitleg: `Pas (NBB Biedermeijer Groen 1): Minimum 12-14 HCP evenwichtig na 1SA antwoord`,
      };
    }
    if (hcp >= 18 && hcp <= 19 && beoordeling.evenwichtig) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        uitleg: `NBB Biedermeijer Groen 1: Maximum (18-19 HCP) inviterende herbieding 2SA`,
      };
    }
    if (openingsCardsKleur && (lengtes[openingsCardsKleur] ?? 0) >= 6) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: openingsKleur,
        uitleg: `NBB Biedermeijer Groen 1: Herhaling eigen 6-kaart ${openingsKleur} na 1SA`,
      };
    }
  }

  return null;
}

/**
 * Gestructureerde Response Tree voor NBB Opener Herbiedingen.
 */
export const NBB_OPENER_HERBIEDING_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'nbb_opener_trialbod',
    naam: 'Trialbod (NBB Biedermeijer Groen 1)',
    beschrijving: 'Manche-invitatie na major fit op 2-niveau (15-17 HCP)',
    conditie: (hand, context) => {
      const d = analyseerOpenerHerbiedingSituatie(context);
      return Boolean(d?.isMajorFitRaise && berekenHcp(hand) >= 15 && berekenHcp(hand) <= 17);
    },
    bod: { type: BodType.Bod },
    prioriteit: 110,
  },
  {
    id: 'nbb_opener_reverse',
    naam: 'Reversebod (NBB Biedermeijer Groen 1)',
    beschrijving: '16+ HCP, 5+ kaart openingskleur en 4+ kaart hogere zijkleur op 2-niveau',
    conditie: (hand, context) => {
      const d = analyseerOpenerHerbiedingSituatie(context);
      if (!d?.isEenOverEen || !d.openingsCardsKleur) return false;
      const hcp = berekenHcp(hand);
      const lengtes = berekenKleurlengtes(hand);
      return hcp >= 16 && (lengtes[d.openingsCardsKleur] ?? 0) >= 5;
    },
    bod: { type: BodType.Bod, alert: true },
    prioriteit: 105,
    alert: true,
  },
  {
    id: 'nbb_opener_fit_steun',
    naam: 'Steun in responder kleur (NBB Biedermeijer Groen 1)',
    beschrijving: 'Herbieding met 4-kaart fit in responder’s kleur (2/3/4-niveau)',
    conditie: (hand, context) => {
      const d = analyseerOpenerHerbiedingSituatie(context);
      if (!d?.isEenOverEen || !d.responderCardsKleur) return false;
      return (berekenKleurlengtes(hand)[d.responderCardsKleur] ?? 0) >= 4;
    },
    bod: { type: BodType.Bod },
    prioriteit: 100,
  },
];

/**
 * De modulaire conventiedefinitie voor "NBB Herbieding van de Openaar".
 */
export const NBB_OPENER_HERBIEDING_CONVENTIE: ModulaireConventie = {
  id: 'nbb_opener_herbieding',
  naam: 'NBB Herbieding van de Openaar',
  beschrijving:
    'Officiële NBB Biedermeijer Groen 1 richtlijnen voor de herbieding van de openaar na 1-over-1, 2-over-1, 1SA en fitsteun',
  categorie: 'overig',
  appliesTo: (context: BiedContext): boolean => {
    return analyseerOpenerHerbiedingSituatie(context) !== null;
  },
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    return bepaalNbbOpenerHerbieding(hand, context);
  },
  responseTree: NBB_OPENER_HERBIEDING_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => {
    const regels: EnkeleBiedRegel[] = [
      {
        id: 'nbb_opener_herbieding_regel',
        naam: 'NBB Herbieding van de Openaar',
        beschrijving: 'Opener herbieding conform NBB Biedermeijer Groen 1',
        prioriteit: 95,
        voorwaarden: { ronde: 'herbieding', minHcp: 12 },
        bod: {
          type: BodType.Bod,
          uitleg: 'NBB Herbieding van de openaar',
        },
        uitleg: 'NBB Herbieding van de openaar',
      },
    ];

    return {
      id: 'nbb_opener_herbieding',
      naam: 'NBB Herbieding van de Openaar',
      beschrijving: 'Herbiedingsrichtlijnen uit NBB Biedermeijer Groen 1',
      categorie: 'overig',
      ingeschakeld: true,
      regels,
    };
  },
};
