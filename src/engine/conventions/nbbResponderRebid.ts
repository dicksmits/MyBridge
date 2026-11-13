/**
 * Sessie 98 — NBB Biedregels: Herbieding van de Antwoordende Hand (Het Tweede Bijbod)
 * WBF Laws of Duplicate Bridge 2017: Law 18E (Rank of the Denominations) & Law 40B.
 * NBB Biedermeijer Groen 2: Het tweede bijbod van de antwoordende hand.
 *
 * Bevat:
 * - Detectie van responder's tweede bijbod na de herbieding van de openaar.
 * - Voorkeur en Valse Voorkeur (met doubleton in openers 1e kleur).
 * - Inviterende biedingen (10-11 HCP) vs Manchespecifieke biedingen (12+ HCP).
 * - De Vierde Kleur conventie (rondeforcing wachtbod bij 10+ HCP).
 * - Reacties na 1SA-herbieding van openaar (pas, herhaling, nieuwe lagere kleur).
 * - Reacties na een Reversebod van openaar (16+ HCP, 1 ronde forcing).
 * - Reacties op een Trialbod van openaar (afwijzen 3-niveau vs manche 4-niveau).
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

export interface ResponderHerbiedingDetails {
  openingsBod: Bieding;
  openingsKleur: BiedKleur;
  openingsCardsKleur?: CardsKleur;
  responderBod: Bieding;
  responderKleur?: BiedKleur;
  responderCardsKleur?: CardsKleur;
  openerRebid: Bieding;
  openerRebidKleur?: BiedKleur;
  openerRebidCardsKleur?: CardsKleur;
  isOpenerSa: boolean;
  isOpenerHerhaling: boolean;
  isOpenerTweedeKleur: boolean;
  isReverse: boolean;
  isTrialbod: boolean;
  isFitSteun: boolean;
  isOpenerSprongSa: boolean;
}

/**
 * Analyseert het veilingverloop om vast te stellen of responder nu aan beurt is
 * voor zijn tweede bijbod (herbieding van de antwoordende hand).
 * // Law 18E (Rank of the Denominations)
 */
export function analyseerResponderHerbiedingSituatie(
  context: BiedContext
): ResponderHerbiedingDetails | null {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 5) return null;

  // Filter reële biedingen (type === 'bod')
  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 3) return null;

  const openingsBod = echteBiedingen[0];
  const responderBod = echteBiedingen[1];
  const openerRebid = echteBiedingen[2];

  if (!openingsBod.kleur || !openingsBod.niveau || openingsBod.niveau !== 1) {
    return null;
  }

  // Tegenstanders mogen niet tussengeboden hebben
  if (context.isCompetitief) return null;

  const openingsKleur = openingsBod.kleur;
  const openingsCardsKleur = BIED_NAAR_CARDS_KLEUR[openingsKleur];
  const responderKleur = responderBod.kleur;
  const responderCardsKleur = responderKleur
    ? BIED_NAAR_CARDS_KLEUR[responderKleur]
    : undefined;
  const openerRebidKleur = openerRebid.kleur;
  const openerRebidCardsKleur = openerRebidKleur
    ? BIED_NAAR_CARDS_KLEUR[openerRebidKleur]
    : undefined;

  const isOpenerSa = openerRebidKleur === BiedKleur.SansAtout;
  const isOpenerHerhaling =
    Boolean(openerRebidKleur && openerRebidKleur === openingsKleur);
  const isOpenerTweedeKleur =
    Boolean(openerRebidKleur && openerRebidKleur !== openingsKleur && !isOpenerSa);

  const isReverse = Boolean(
    openerRebid.alert ||
      (isOpenerTweedeKleur &&
        openerRebid.niveau === 2 &&
        openerRebidKleur &&
        openingsKleur &&
        KLEUR_RANG[openerRebidKleur] > KLEUR_RANG[openingsKleur])
  );

  const isTrialbod = Boolean(
    responderBod.niveau === 2 &&
      responderKleur === openingsKleur &&
      openerRebid.niveau === 3 &&
      openerRebidKleur &&
      openerRebidKleur !== openingsKleur &&
      !isOpenerSa
  );

  const isFitSteun = Boolean(
    responderKleur && openerRebidKleur === responderKleur
  );

  const isOpenerSprongSa = isOpenerSa && openerRebid.niveau === 2;

  return {
    openingsBod,
    openingsKleur,
    openingsCardsKleur,
    responderBod,
    responderKleur,
    responderCardsKleur,
    openerRebid,
    openerRebidKleur,
    openerRebidCardsKleur,
    isOpenerSa,
    isOpenerHerhaling,
    isOpenerTweedeKleur,
    isReverse,
    isTrialbod,
    isFitSteun,
    isOpenerSprongSa,
  };
}

/**
 * Controleert of een hand een stopper (dekking) heeft in een bepaalde kleur voor Sans Atout.
 */
function heeftDekking(hand: Hand, kleur?: CardsKleur): boolean {
  if (!kleur) return true;
  const kaarten = hand.filter((k) => k.kleur === kleur);
  if (kaarten.length === 0) return false;
  const heeftAas = kaarten.some((k) => k.rang === Rang.Aas);
  if (heeftAas) return true;
  const heeftHeer = kaarten.some((k) => k.rang === Rang.Heer);
  if (heeftHeer && kaarten.length >= 2) return true;
  const heeftVrouw = kaarten.some((k) => k.rang === Rang.Vrouw);
  if (heeftVrouw && kaarten.length >= 3) return true;
  const heeftBoer = kaarten.some((k) => k.rang === Rang.Boer);
  if (heeftBoer && kaarten.length >= 4) return true;
  return false;
}

/**
 * Vindt de vierde (ongeboden) kleur in de veiling.
 */
function vindVierdeKleur(
  k1: BiedKleur,
  k2?: BiedKleur,
  k3?: BiedKleur
): BiedKleur | undefined {
  const alleKleuren = [
    BiedKleur.Klaveren,
    BiedKleur.Ruiten,
    BiedKleur.Harten,
    BiedKleur.Schoppen,
  ];
  return alleKleuren.find((k) => k !== k1 && k !== k2 && k !== k3);
}

/**
 * Berekent het tweede bijbod van de antwoordende hand conform NBB Biedermeijer Groen 2.
 * // Law 18E (Rank of the Denominations) & Law 40B.
 */
export function bepaalNbbResponderHerbieding(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  const d = analyseerResponderHerbiedingSituatie(context);
  if (!d) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const evaluatie = evaluerenHand(hand);

  const op1Cards = d.openingsCardsKleur;
  const respCards = d.responderCardsKleur;
  const op2Cards = d.openerRebidCardsKleur;

  // Antwoorder Reverse check (12+ HCP, 5+ 1e kleur, 4+ 2e hogere kleur op 2-niveau)
  if (hcp >= 12 && d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 5) {
    const respRang = KLEUR_RANG[d.responderKleur];
    const hogereKleuren = [
      BiedKleur.Schoppen,
      BiedKleur.Harten,
      BiedKleur.Ruiten,
    ].filter((k) => KLEUR_RANG[k] > respRang && k !== d.openingsKleur);

    for (const k of hogereKleuren) {
      const ck = BIED_NAAR_CARDS_KLEUR[k];
      if (ck && (lengtes[ck] ?? 0) >= 4) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: k,
          alert: true,
          uitleg: `Antwoorder reverse (NBB Biedermeijer Blauw 1): 12+ HCP, 5+ ${d.responderKleur} en 4+ ${k} (mancheforcing)`,
        };
      }
    }
  }

  // =========================================================================
  // Situatie 1: Opener deed een Trialbod (15-17 HCP manche-invitatie na fit)
  // =========================================================================
  if (d.isTrialbod && d.openerRebidKleur) {
    const trialCards = d.openerRebidCardsKleur;
    const kaartenInTrial = trialCards ? hand.filter((k) => k.kleur === trialCards) : [];
    const heeftAasOfHeer = kaartenInTrial.some(
      (k) => k.rang === Rang.Aas || k.rang === Rang.Heer
    );
    const isKortMetTroeven = trialCards && (lengtes[trialCards] ?? 0) <= 1;

    // Accepteren met maximum (8-9 HCP) of duidelijke hulp (A/K of singleton)
    if (hcp >= 8 || heeftAasOfHeer || isKortMetTroeven) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: d.openingsKleur,
        uitleg: `Acceptatie trialbod (NBB Biedermeijer Groen 2): manche geboden in ${d.openingsKleur}`,
      };
    }

    // Afwijzen met minimum (6-7 HCP) en geen hulp
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: d.openingsKleur,
      uitleg: `Afwijzing trialbod (NBB Biedermeijer Groen 2): minimum hand zonder hulp in ${d.openerRebidKleur}`,
    };
  }

  // =========================================================================
  // Situatie 2: Opener deed een sprongsteun in responder's kleur (15-17 HCP)
  // =========================================================================
  if (d.isFitSteun && d.openerRebid.niveau === 3 && d.responderKleur) {
    if (hcp >= 8) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: d.responderKleur,
        uitleg: `Acceptatie sprongsteun (NBB Biedermeijer Groen 2): manche geboden in ${d.responderKleur}`,
      };
    }
    return {
      type: BodType.Pas,
      uitleg: `Pas op sprongsteun (NBB Biedermeijer Groen 2): minimum hand (6-7 HCP)`,
    };
  }

  // =========================================================================
  // Situatie 3: Opener deed een sprongherbieding 2SA (18-19 HCP evenwichtig)
  // =========================================================================
  if (d.isOpenerSprongSa) {
    if (d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 5) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: d.responderKleur,
        uitleg: `Manchebod in eigen kleur na 2SA sprongherbieding van openaar (NBB Biedermeijer Groen 2)`,
      };
    }
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
      uitleg: `Eindbod 3SA na 2SA sprongherbieding van openaar (NBB Biedermeijer Groen 2)`,
    };
  }

  // =========================================================================
  // Situatie 4: Opener deed een Reversebod (16+ HCP 1-over-1, 15+ HCP 2-over-1)
  // =========================================================================
  if (d.isReverse && d.openerRebidKleur) {
    const fitInOp2 = op2Cards ? (lengtes[op2Cards] ?? 0) : 0;
    const fitInOp1 = op1Cards ? (lengtes[op1Cards] ?? 0) : 0;

    // 1. 10+ HCP met 4-kaart fit in opener's 2e kleur -> Directe manche (4♥/4♠)
    if (fitInOp2 >= 4 && hcp >= 10) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: d.openerRebidKleur,
        uitleg: `Manchesteun na reversebod (NBB Biedermeijer Blauw 1): 10+ HCP met 4-kaart fit in ${d.openerRebidKleur}`,
      };
    }

    // 2. 8-9 HCP met 4-kaart fit in opener's 2e kleur -> Limietbod 3♥ (inviterend, niet-forcing)
    if (fitInOp2 >= 4 && hcp >= 8 && hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: d.openerRebidKleur,
        uitleg: `Limietbod 3♥ na reversebod (NBB Biedermeijer Blauw 1): 8-9 HCP met 4-kaart fit in ${d.openerRebidKleur}, inviterend`,
      };
    }

    // 3. 10+ HCP met sleminteresse / twijfel -> De Vierde Kleur (mancheforcing)
    if (hcp >= 10) {
      const vierde = vindVierdeKleur(d.openingsKleur, d.responderKleur, d.openerRebidKleur);
      if (vierde) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: vierde,
          alert: true,
          uitleg: `De Vierde Kleur na reversebod (NBB Biedermeijer Blauw 1): mancheforcing wachtbod (10+ HCP)`,
        };
      }
    }

    // 4. 6-7 HCP (zwak/minimum) -> Voorkeursbod in 1e kleur van opener (3♦ op 3-niveau)
    if (fitInOp1 >= 2) {
      const voorkeurNiveau = (d.openingsBod.niveau ?? 1) === 1 ? 3 : (d.openingsBod.niveau ?? 1) + 1;
      return {
        type: BodType.Bod,
        niveau: voorkeurNiveau,
        kleur: d.openingsKleur,
        uitleg: `Voorkeur na reversebod (NBB Biedermeijer Blauw 1): minimum (6-7 HCP) in 1e kleur van opener`,
      };
    }

    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
      uitleg: `2SA na reversebod (NBB Biedermeijer Blauw 1): minimum (6-7 HCP) evenwichtig`,
    };
  }

  // Antwoorder Reverse check (12+ HCP, 5+ 1e kleur, 4+ 2e hogere kleur op 2-niveau)
  if (hcp >= 12 && d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 5) {
    const respRang = KLEUR_RANG[d.responderKleur];
    const hogereKleuren = [
      BiedKleur.Schoppen,
      BiedKleur.Harten,
      BiedKleur.Ruiten,
    ].filter((k) => KLEUR_RANG[k] > respRang && k !== d.openingsKleur);

    for (const k of hogereKleuren) {
      const ck = BIED_NAAR_CARDS_KLEUR[k];
      if (ck && (lengtes[ck] ?? 0) >= 4) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: k,
          alert: true,
          uitleg: `Antwoorder reverse (NBB Biedermeijer Blauw 1): 12+ HCP, 5+ ${d.responderKleur} en 4+ ${k} (mancheforcing)`,
        };
      }
    }
  }

  // =========================================================================
  // Situatie 5: Opener herbiedt 1SA (12-14 HCP evenwichtig)
  // =========================================================================
  if (d.isOpenerSa && d.openerRebid.niveau === 1) {
    // A. Eigen 6-kaart herhalen
    if (d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 6) {
      if (hcp <= 9) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: d.responderKleur,
          uitleg: `Herhaling eigen 6-kaart na 1SA (NBB Biedermeijer Groen 2): sign-off`,
        };
      }
      if (hcp <= 11) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: d.responderKleur,
          uitleg: `Sprongherhaling eigen 6-kaart na 1SA (NBB Biedermeijer Groen 2): invitatie`,
        };
      }
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: d.responderKleur,
        uitleg: `Manche met eigen 6-kaart na 1SA (NBB Biedermeijer Groen 2)`,
      };
    }

    // B. Tweekleurenspel (5-4) met nieuwe lagere kleur op 2-niveau (niet-forcing sign-off)
    if (d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 5 && hcp <= 9) {
      const respRang = KLEUR_RANG[d.responderKleur];
      const lagereKleurOpties = [
        CardsKleur.Klaveren,
        CardsKleur.Ruiten,
        CardsKleur.Harten,
      ].filter((k) => {
        const bk = CARDS_NAAR_BIED_KLEUR[k];
        return KLEUR_RANG[bk] < respRang && bk !== d.openingsKleur;
      });

      for (const k of lagereKleurOpties) {
        if ((lengtes[k] ?? 0) >= 4) {
          const bk = CARDS_NAAR_BIED_KLEUR[k];
          return {
            type: BodType.Bod,
            niveau: 2,
            kleur: bk,
            uitleg: `Nieuwe lagere kleur na 1SA (NBB Biedermeijer Groen 2): zwak tweekleurenspel (sign-off)`,
          };
        }
      }
    }

    // C. Evenwichtig of geen herhaalbare kleur
    if (hcp <= 9) {
      return {
        type: BodType.Pas,
        uitleg: `Pas na 1SA herbieding (NBB Biedermeijer Groen 2): minimum hand (6-9 HCP)`,
      };
    }
    if (hcp <= 11) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        uitleg: `Invitatie 2SA na 1SA herbieding (NBB Biedermeijer Groen 2): 10-11 HCP`,
      };
    }
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
      uitleg: `Eindbod 3SA na 1SA herbieding (NBB Biedermeijer Groen 2): 12+ HCP`,
    };
  }

  // =========================================================================
  // Situatie 6: Opener herbiedt eigen kleur op 2-niveau (12-14 HCP, 6-kaart)
  // =========================================================================
  if (d.isOpenerHerhaling && d.openerRebid.niveau === 2) {
    if (d.responderKleur && respCards && (lengtes[respCards] ?? 0) >= 6 && hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: d.responderKleur,
        uitleg: `Herhaling eigen 6-kaart na herhaling opener (NBB Biedermeijer Groen 2)`,
      };
    }

    if (op1Cards && (lengtes[op1Cards] ?? 0) >= 2) {
      if (hcp >= 12) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: d.openingsKleur,
          uitleg: `Manchebod na 6-kaart herhaling van opener (NBB Biedermeijer Groen 2)`,
        };
      }
      if (hcp >= 10) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: d.openingsKleur,
          uitleg: `Invitatie 3-niveau na 6-kaart herhaling van opener (NBB Biedermeijer Groen 2)`,
        };
      }
      return {
        type: BodType.Pas,
        uitleg: `Pas op herhaling van opener (NBB Biedermeijer Groen 2): minimum hand (6-9 HCP)`,
      };
    }

    return { type: BodType.Pas };
  }

  // =========================================================================
  // Situatie 7: Opener biedt een tweede kleur op 2-niveau (12-15 HCP, geen reverse)
  // =========================================================================
  if (d.isOpenerTweedeKleur && !d.isReverse) {
    const vierde = vindVierdeKleur(d.openingsKleur, d.responderKleur, d.openerRebidKleur);
    const vierdeCards = vierde ? BIED_NAAR_CARDS_KLEUR[vierde] : undefined;

    const fitInKleur1 = op1Cards ? (lengtes[op1Cards] ?? 0) : 0;
    const fitInKleur2 = op2Cards ? (lengtes[op2Cards] ?? 0) : 0;
    const eigenLengte = respCards ? (lengtes[respCards] ?? 0) : 0;

    // A. De Vierde Kleur conventie (10+ HCP, geen fit in 1e kleur, geen eigen 6-kaart, geen stopper in 4e kleur)
    const isTweedeKleurMinor =
      d.openerRebidKleur === BiedKleur.Klaveren || d.openerRebidKleur === BiedKleur.Ruiten;

    if (
      vierde &&
      hcp >= 10 &&
      fitInKleur1 < 3 &&
      (isTweedeKleurMinor || fitInKleur2 < 4) &&
      eigenLengte < 6 &&
      !heeftDekking(hand, vierdeCards)
    ) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: vierde,
        alert: true,
        uitleg: `De Vierde Kleur (NBB Biedermeijer Groen 2): temporiserend en rondeforcing bod (10+ HCP)`,
      };
    }

    // B. Manchekracht (12+ HCP)
    if (hcp >= 12) {
      if (fitInKleur1 >= 3) {
        return {
          type: BodType.Bod,
          niveau: 4,
          kleur: d.openingsKleur,
          uitleg: `Directe manche in 1e kleur van opener (NBB Biedermeijer Groen 2): fit met 12+ HCP`,
        };
      }
      if (heeftDekking(hand, vierdeCards)) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: BiedKleur.SansAtout,
          uitleg: `Eindbod 3SA (NBB Biedermeijer Groen 2): 12+ HCP met dekking in alle kleuren`,
        };
      }
    }

    // C. Invitatiekracht (10-11 HCP)
    if (hcp >= 10 && hcp <= 11) {
      if (fitInKleur1 >= 3) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: d.openingsKleur,
          uitleg: `Invitatie 3-niveau in 1e kleur van opener (NBB Biedermeijer Groen 2): fit met 10-11 HCP`,
        };
      }
      if (fitInKleur2 >= 4) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: d.openerRebidKleur!,
          uitleg: `Invitatie 3-niveau in 2e kleur van opener (NBB Biedermeijer Groen 2): fit met 10-11 HCP`,
        };
      }
      if (heeftDekking(hand, vierdeCards) && evaluatie.evenwichtig) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.SansAtout,
          uitleg: `Invitatie 2SA (NBB Biedermeijer Groen 2): 10-11 HCP evenwichtig met stopper`,
        };
      }
      if (eigenLengte >= 6 && d.responderKleur) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: d.responderKleur,
          uitleg: `Sprongherhaling eigen 6-kaart (NBB Biedermeijer Groen 2): invitatie (10-11 HCP)`,
        };
      }
    }

    // D. Minimumkracht (6-9 HCP)
    if (hcp <= 9) {
      // 1. Passen met 4-kaart fit in 2e kleur
      if (fitInKleur2 >= 4) {
        return {
          type: BodType.Pas,
          uitleg: `Pas op 2e kleur (NBB Biedermeijer Groen 2): 4-kaart fit met minimum hand (6-9 HCP)`,
        };
      }

      // 2. Eigen 6-kaart herhalen op 2-niveau
      if (eigenLengte >= 6 && d.responderKleur) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: d.responderKleur,
          uitleg: `Herhaling eigen 6-kaart (NBB Biedermeijer Groen 2): sign-off (6-9 HCP)`,
        };
      }

      // 3. Echte voorkeur met 3-kaart in openers 1e kleur
      if (fitInKleur1 >= 3) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: d.openingsKleur,
          uitleg: `Eenvoudige voorkeur (NBB Biedermeijer Groen 2): 3-kaart steun voor 1e kleur van opener (6-9 HCP)`,
        };
      }

      // 4. Valse voorkeur met doubleton in openers 1e kleur bij gebrek aan fit in 2e kleur
      if (fitInKleur1 === 2 && fitInKleur2 <= 3) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: d.openingsKleur,
          uitleg: `Valse voorkeur (NBB Biedermeijer Groen 2): antwoordende hand kiest met minimum (6-9 HCP) valse voorkeur voor 1e kleur van opener met een doubleton`,
        };
      }
    }
  }

  return null;
}

export const NBB_RESPONDER_HERBIEDING_RESPONSE_TREE: readonly ConventieBeslisKnoop[] = [
  {
    id: 'nbb_resp_valse_voorkeur',
    naam: 'Valse voorkeur (NBB Biedermeijer Groen 2)',
    beschrijving: 'Valse voorkeur met doubleton in openers 1e kleur met minimum hand',
    conditie: (hand, context) => {
      const d = analyseerResponderHerbiedingSituatie(context);
      if (!d?.isOpenerTweedeKleur || !d.openingsCardsKleur) return false;
      const lengtes = berekenKleurlengtes(hand);
      return (lengtes[d.openingsCardsKleur] ?? 0) === 2 && berekenHcp(hand) <= 9;
    },
    bod: { type: BodType.Bod },
    prioriteit: 90,
  },
];

/**
 * Modulaire conventiedefinitie voor "NBB Herbieding van de Antwoordende Hand".
 */
export const NBB_RESPONDER_HERBIEDING_CONVENTIE: ModulaireConventie = {
  id: 'nbb_responder_herbieding',
  naam: 'NBB Herbieding van de Antwoordende Hand',
  beschrijving:
    'Officiële NBB Biedermeijer Groen 2 richtlijnen voor het tweede bijbod van de antwoordende hand (voorkeur, valse voorkeur, invitatie, vierde kleur)',
  categorie: 'overig',
  appliesTo: (context: BiedContext): boolean => {
    return analyseerResponderHerbiedingSituatie(context) !== null;
  },
  evaluate: (hand: Hand, context: BiedContext): Bieding | null => {
    return bepaalNbbResponderHerbieding(hand, context);
  },
  responseTree: NBB_RESPONDER_HERBIEDING_RESPONSE_TREE,
  naarConventieFamilie: (): ConventieFamilie => {
    const regels: EnkeleBiedRegel[] = [
      {
        id: 'nbb_responder_herbieding_regel',
        naam: 'NBB Herbieding van de Antwoordende Hand',
        beschrijving: 'Tweede bijbod conform NBB Biedermeijer Groen 2',
        prioriteit: 95,
        voorwaarden: { ronde: 'herbieding' },
        bod: {
          type: BodType.Bod,
          uitleg: 'NBB Herbieding van de antwoordende hand',
        },
        uitleg: 'NBB Herbieding van de antwoordende hand',
      },
    ];

    return {
      id: 'nbb_responder_herbieding',
      naam: 'NBB Herbieding van de Antwoordende Hand',
      beschrijving: 'Tweede bijbod richtlijnen uit NBB Biedermeijer Groen 2',
      categorie: 'overig',
      ingeschakeld: true,
      regels,
    };
  },
};
