import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedCall,
  type BiedContext,
  type BiedFase,
  type PartijKwetsbaarheid,
  type Speler,
  type ConventieFamilie,
  type BiedSysteemDefinitie,
  type BiedSysteemBasisParameters,
  type BiedAnalyse,
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import { resolveBiedTekst, type BiedSysteem } from './biddingSchema';
import { checkBiedLegaliteit } from './bidding';
import { bepaalBiedingMetJSON } from './jsonBiddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../data/bidding';
import { userBiddingSystemStore } from '../storage/userBiddingSystemStore';
import {
  evaluerenHand,
  berekenHcp,
  berekenZarPunten,
  berekenKleurlengtes,
} from './evaluator';
import {
  bepaalKwetsbaarheidSituatie,
  berekenAgressieModifier,
  bepaalPreemptOpening,
  wetVanTotaleSlagenNiveau,
} from './biddingTactics';

export interface NatuurlijkBiedOpties {
  minHcpVoorOpening?: number;
  minZarVoorOpening?: number;
  saMinHcp?: number;
  saMaxHcp?: number;
  vierKaartHoog?: boolean;
  useGerber?: boolean;
}

/**
 * Bepaalt of een hand voldoende kracht of verdeling heeft om de veiling te openen.
 *
 * Standaard drempels:
 * - 12+ Milton Work High Card Points (HCP)
 * - of Zar-telling >= 26 punten (uitzonderlijke distributie met minstens 8 HCP)
 */
export function kanOpenen(hand: Hand, opties?: NatuurlijkBiedOpties): boolean {
  const minHcp = opties?.minHcpVoorOpening ?? 12;
  const minZar = opties?.minZarVoorOpening ?? 26;

  const hcp = berekenHcp(hand);
  const zar = berekenZarPunten(hand);

  return hcp >= minHcp || (zar >= minZar && hcp >= 8);
}

/**
 * Bepaalt de natuurlijke opening van een hand conform standard bridge-principes
 * (WBF Laws of Duplicate Bridge 2017: Law 18A / Law 18E).
 */
export function bepaalNatuurlijkeOpening(
  hand: Hand,
  opties?: NatuurlijkBiedOpties,
  kwetsbaarheid?: PartijKwetsbaarheid
): Bieding {
  if (!kanOpenen(hand, opties)) {
    // Law 18A: Controleer op een preëmptief blokbod op 3-hoogte
    const preempt = bepaalPreemptOpening(hand, kwetsbaarheid);
    if (preempt) {
      return preempt;
    }
    return { type: BodType.Pas };
  }

  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen];
  const hartenLengte = lengtes[CardsKleur.Harten];
  const ruitenLengte = lengtes[CardsKleur.Ruiten];
  const klaverenLengte = lengtes[CardsKleur.Klaveren];

  const minHoogLengte = opties?.vierKaartHoog ? 4 : 5;

  const heeftSchoppen = schoppenLengte >= minHoogLengte;
  const heeftHarten = hartenLengte >= minHoogLengte;

  if (heeftSchoppen || heeftHarten) {
    if (heeftSchoppen && heeftHarten) {
      if (schoppenLengte > hartenLengte) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
      }
      if (hartenLengte > schoppenLengte) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
      }
      if (schoppenLengte >= 5) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
      }
      return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
    }

    if (heeftSchoppen) {
      return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
    }
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
  }

  const beoordeling = evaluerenHand(hand);
  const saMin = opties?.saMinHcp ?? 15;
  const saMax = opties?.saMaxHcp ?? 17;

  if (beoordeling.evenwichtig && beoordeling.hcp >= saMin && beoordeling.hcp <= saMax) {
    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    };
  }

  if (ruitenLengte > klaverenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten };
  }
  if (klaverenLengte > ruitenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
  }

  if (ruitenLengte >= 4) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten };
  }
  return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
}

/**
 * Handige alias voor bepaalNatuurlijkeOpening.
 */
export const bepaalOpeningsBod = bepaalNatuurlijkeOpening;

export interface BiedContextOpties {
  speler?: Speler;
  dealer?: Speler;
  kwetsbaarheid?: PartijKwetsbaarheid | Vulnerability;
  systeemIdNZ?: string;
  systeemIdOW?: string;
}

export type { BiedFase };

const BIED_TO_CARDS_KLEUR: Partial<Record<BiedKleur, CardsKleur>> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
};

export const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

function normaliseerNaarBieding(item: Bieding | BiedCall): Bieding {
  if ('callType' in item) {
    const spelerVeld = item.bieder ? { speler: item.bieder } : {};
    if (item.callType === 'pass') return { type: BodType.Pas, ...spelerVeld };
    if (item.callType === 'double') return { type: BodType.Double, ...spelerVeld };
    if (item.callType === 'redouble') return { type: BodType.Redouble, ...spelerVeld };
    const bod = item.bod;
    const kMap: Record<string, BiedKleur> = {
      spades: BiedKleur.Schoppen,
      hearts: BiedKleur.Harten,
      diamonds: BiedKleur.Ruiten,
      clubs: BiedKleur.Klaveren,
      notrump: BiedKleur.SansAtout,
    };
    return {
      type: BodType.Bod,
      niveau: bod?.niveau,
      kleur: bod?.kleur ? kMap[bod.kleur] : undefined,
      ...spelerVeld,
    };
  }
  return item;
}

function isEchtBod(item: Bieding | BiedCall): boolean {
  if ('callType' in item) {
    return item.callType === 'bid';
  }
  return item.type === BodType.Bod;
}

/**
 * Bepaalt automatisch de actuele BiedContext en de biedfase op basis van het veilingverloop.
 */
export function bepaalBiedContext(
  biedingen: (Bieding | BiedCall)[],
  opties?: BiedContextOpties
): BiedContext {
  const genormaliseerd: Bieding[] = biedingen.map(normaliseerNaarBieding);

  let isGedoubleerd = false;
  let isRegedoubleerd = false;
  for (let i = genormaliseerd.length - 1; i >= 0; i--) {
    const c = genormaliseerd[i];
    if (c.type === BodType.Redouble) {
      isRegedoubleerd = true;
      break;
    }
    if (c.type === BodType.Double) {
      isGedoubleerd = true;
      break;
    }
    if (c.type === BodType.Bod) {
      break;
    }
  }

  let parsedKwetsbaarheid: PartijKwetsbaarheid = { wij: false, zij: false };
  if (opties?.kwetsbaarheid) {
    if (typeof opties.kwetsbaarheid === 'object' && 'wij' in opties.kwetsbaarheid) {
      parsedKwetsbaarheid = opties.kwetsbaarheid;
    } else if (typeof opties.kwetsbaarheid === 'string') {
      const v = opties.kwetsbaarheid as Vulnerability;
      const isNs = opties.speler === 'north' || opties.speler === 'south';
      if (v === 'All') {
        parsedKwetsbaarheid = { wij: true, zij: true };
      } else if (v === 'None') {
        parsedKwetsbaarheid = { wij: false, zij: false };
      } else if (v === 'NS') {
        parsedKwetsbaarheid = { wij: isNs, zij: !isNs };
      } else if (v === 'EW') {
        parsedKwetsbaarheid = { wij: !isNs, zij: isNs };
      }
    }
  }

  let partnerCall: Bieding | undefined;
  let rhoCall: Bieding | undefined;
  let lhoCall: Bieding | undefined;
  let eigenVorigBod: Bieding | undefined;

  const getCallBieder = (c: unknown): Speler | undefined => {
    if (typeof c === 'object' && c !== null) {
      return (c as { bieder?: Speler; speler?: Speler }).bieder ?? (c as { bieder?: Speler; speler?: Speler }).speler;
    }
    return undefined;
  };

  const heeftExplicieteBieders = biedingen.some(
    (b) => getCallBieder(b) !== undefined
  );

  if (heeftExplicieteBieders && opties?.speler) {
    const speler = opties.speler;
    const partnerMap: Record<Speler, Speler> = {
      north: 'south',
      south: 'north',
      east: 'west',
      west: 'east',
    };
    const rhoMap: Record<Speler, Speler> = {
      north: 'west',
      east: 'north',
      south: 'east',
      west: 'south',
    };
    const lhoMap: Record<Speler, Speler> = {
      north: 'east',
      east: 'south',
      south: 'west',
      west: 'north',
    };

    const partner = partnerMap[speler];
    const rho = rhoMap[speler];
    const lho = lhoMap[speler];

    const selfCalls = biedingen.filter((c) => getCallBieder(c) === speler);
    const partnerCalls = biedingen.filter((c) => getCallBieder(c) === partner);
    const rhoCalls = biedingen.filter((c) => getCallBieder(c) === rho);
    const lhoCalls = biedingen.filter((c) => getCallBieder(c) === lho);

    if (selfCalls.length > 0) {
      eigenVorigBod = normaliseerNaarBieding(selfCalls[selfCalls.length - 1]);
    }
    if (partnerCalls.length > 0) {
      partnerCall = normaliseerNaarBieding(partnerCalls[partnerCalls.length - 1]);
    }
    if (rhoCalls.length > 0) {
      rhoCall = normaliseerNaarBieding(rhoCalls[rhoCalls.length - 1]);
    }
    if (lhoCalls.length > 0) {
      lhoCall = normaliseerNaarBieding(lhoCalls[lhoCalls.length - 1]);
    }
  } else {
    const n = biedingen.length;
    if (n >= 4) {
      eigenVorigBod = genormaliseerd[n - 4];
    }
    if (n >= 2) {
      partnerCall = genormaliseerd[n - 2];
    }
    if (n >= 1) {
      rhoCall = genormaliseerd[n - 1];
    }
    if (n >= 3) {
      lhoCall = genormaliseerd[n - 3];
    }
  }

  let ronde: BiedFase = 'opening';
  const openIndex = biedingen.findIndex(isEchtBod);

  if (openIndex === -1) {
    ronde = 'opening';
  } else {
    if (heeftExplicieteBieders && opties?.speler) {
      const opener = getCallBieder(biedingen[openIndex]);
      const speler = opties.speler;
      const partner =
        speler === 'north' ? 'south' : speler === 'south' ? 'north' : speler === 'east' ? 'west' : 'east';

      if (opener === partner) {
        const tegenstanderBod = biedingen
          .slice(openIndex + 1)
          .some((c) => isEchtBod(c) && getCallBieder(c) !== speler && getCallBieder(c) !== partner);
        if (tegenstanderBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = biedingen.slice(openIndex + 1).some((c) => getCallBieder(c) === speler);
          ronde = selfGeantwoord ? 'herbieding' : 'eerste_antwoord';
        }
      } else if (opener === speler) {
        ronde = 'herbieding';
      } else {
        const partnerBod = biedingen.slice(openIndex + 1).some((c) => isEchtBod(c) && getCallBieder(c) === partner);
        if (partnerBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = biedingen.slice(openIndex + 1).some((c) => getCallBieder(c) === speler);
          ronde = selfGeantwoord ? 'competitief' : 'volgbod';
        }
      }
    } else {
      const n = biedingen.length;
      const verschil = (n - openIndex) % 4;

      if (verschil === 2) {
        if (n - openIndex === 2) {
          const rhoIsBod = isEchtBod(biedingen[n - 1]);
          ronde = rhoIsBod ? 'competitief' : 'eerste_antwoord';
        } else {
          ronde = 'herbieding';
        }
      } else if (verschil === 1) {
        ronde = 'volgbod';
      } else if (verschil === 3) {
        const partnerHeeftGeboden = isEchtBod(biedingen[n - 2]);
        ronde = partnerHeeftGeboden ? 'competitief' : 'volgbod';
      } else {
        ronde = 'herbieding';
      }
    }
  }

  let isCompetitief = false;
  if (heeftExplicieteBieders && opties?.speler) {
    const speler = opties.speler;
    const partner =
      speler === 'north' ? 'south' : speler === 'south' ? 'north' : speler === 'east' ? 'west' : 'east';
    isCompetitief = biedingen.some(
      (c) => isEchtBod(c) && getCallBieder(c) !== speler && getCallBieder(c) !== partner
    );
  } else {
    const n = biedingen.length;
    for (let i = 0; i < n; i++) {
      if (isEchtBod(biedingen[i])) {
        const offset = (n - i) % 4;
        if (offset === 1 || offset === 3) {
          isCompetitief = true;
          break;
        }
      }
    }
  }

  return {
    biedverloop: genormaliseerd,
    isAanBod: true,
    isGedoubleerd,
    isRegedoubleerd,
    ronde,
    fase: ronde,
    biedverloopVolledig: genormaliseerd,
    laatsteBiedingPartner: partnerCall,
    laatsteBiedingTegenstander: rhoCall,
    bodLinkerTegenstander: lhoCall,
    eigenVorigBod,
    isCompetitief,
    kwetsbaarheid: parsedKwetsbaarheid,
    speler: opties?.speler,
    ...(opties?.systeemIdNZ ? { systeemIdNZ: opties.systeemIdNZ } : {}),
    ...(opties?.systeemIdOW ? { systeemIdOW: opties.systeemIdOW } : {}),
  };
}

/**
 * Bepaalt het eerste respons-bod op een opening van de partner
 * conform de standaard principes van Biedermeijer / SAYC en WBF Law 18A / 18E.
 */
export function bepaalAntwoordOpOpening(
  hand: Hand,
  openingsBod: Bieding,
  _opties?: NatuurlijkBiedOpties
): Bieding {
  if (openingsBod.type !== BodType.Bod) {
    return { type: BodType.Pas };
  }

  const openingKleur = openingsBod.kleur;
  if (!openingKleur) {
    return { type: BodType.Pas };
  }

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);

  if (openingKleur === BiedKleur.SansAtout) {
    if (hcp < 8) {
      return { type: BodType.Pas };
    }
    if (hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      };
    }
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    };
  }

  if (hcp < 6) {
    return { type: BodType.Pas };
  }

  const cardsKleur = BIED_TO_CARDS_KLEUR[openingKleur];
  const isMajor =
    openingKleur === BiedKleur.Schoppen || openingKleur === BiedKleur.Harten;

  if (isMajor && cardsKleur) {
    const aantalInPartnerKleur = lengtes[cardsKleur] ?? 0;
    const heeftFit = aantalInPartnerKleur >= 3;

    if (heeftFit) {
      const evaluatie = evaluerenHand(hand, { fitKleur: cardsKleur });
      const fitPunten = evaluatie.gorenPunten ?? (hcp + (evaluatie.kortepunten ?? 0));

      if (fitPunten <= 9 || (fitPunten === 10 && hcp < 10)) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: openingKleur,
        };
      }
      if (fitPunten <= 12) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: openingKleur,
        };
      }
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: openingKleur,
      };
    }

    if (openingKleur === BiedKleur.Harten && (lengtes[CardsKleur.Schoppen] ?? 0) >= 4) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      };
    }

    if (hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      };
    }
    if (hcp <= 12) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      };
    }
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    };
  }

  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;
  const heeftVierKaartHoog = schoppenLengte >= 4 || hartenLengte >= 4;

  if (heeftVierKaartHoog) {
    if (schoppenLengte >= 4 && hartenLengte >= 4) {
      if (schoppenLengte === 4 && hartenLengte === 4) {
        return {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Harten,
        };
      }
      if (schoppenLengte >= 5 && hartenLengte >= 5) {
        return {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Schoppen,
        };
      }
      if (schoppenLengte > hartenLengte) {
        return {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Schoppen,
        };
      }
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      };
    }

    if (hartenLengte >= 4) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      };
    }

    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Schoppen,
    };
  }

  const minorSteunDrempel = openingKleur === BiedKleur.Klaveren ? 5 : 4;
  if (cardsKleur && (lengtes[cardsKleur] ?? 0) >= minorSteunDrempel) {
    const evaluatie = evaluerenHand(hand, { fitKleur: cardsKleur });
    const fitPunten = evaluatie.gorenPunten ?? (hcp + (evaluatie.kortepunten ?? 0));

    if (fitPunten <= 10) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: openingKleur,
      };
    }
    if (fitPunten <= 12) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: openingKleur,
      };
    }
  }

  if (openingKleur === BiedKleur.Klaveren && (lengtes[CardsKleur.Ruiten] ?? 0) >= 4) {
    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Ruiten,
    };
  }

  if (hcp <= 9) {
    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    };
  }
  if (hcp <= 12) {
    return {
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.SansAtout,
    };
  }
  return {
    type: BodType.Bod,
    niveau: 3,
    kleur: BiedKleur.SansAtout,
  };
}

/**
 * Bepaalt een volgbod conform WBF Law 18A / Law 18E (Rank of denominations).
 */
export function bepaalVolgbod(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties
): Bieding {
  const hcp = berekenHcp(hand);
  const modifier = berekenAgressieModifier(context.kwetsbaarheid);
  const basisMinHcp = opties?.minHcpVoorOpening ? opties.minHcpVoorOpening - 2 : 10;
  const minHcp = basisMinHcp + modifier;
  if (hcp < minHcp) {
    return { type: BodType.Pas };
  }

  const oppBod =
    (context.laatsteBiedingTegenstander?.type === BodType.Bod
      ? context.laatsteBiedingTegenstander
      : undefined) ??
    (context.bodLinkerTegenstander?.type === BodType.Bod
      ? context.bodLinkerTegenstander
      : undefined) ??
    context.biedverloop.filter((b) => b.type === BodType.Bod && b.kleur && b.niveau).pop();

  if (!oppBod || !oppBod.kleur || !oppBod.niveau) {
    return bepaalNatuurlijkeOpening(hand, opties);
  }

  const oppKleur = oppBod.kleur;
  const oppNiveau = oppBod.niveau;
  const oppRang = KLEUR_RANG[oppKleur] ?? 1;

  const lengtes = berekenKleurlengtes(hand);
  const kandidaten: { kleur: BiedKleur; lengte: number; rang: number; minNiveau: number }[] = [];

  const checkSuit = (cardsKleur: CardsKleur, biedKleur: BiedKleur) => {
    const l = lengtes[cardsKleur] ?? 0;
    if (l >= 5) {
      const myRang = KLEUR_RANG[biedKleur];
      const minNiveau = myRang > oppRang ? oppNiveau : oppNiveau + 1;
      kandidaten.push({ kleur: biedKleur, lengte: l, rang: myRang, minNiveau });
    }
  };

  checkSuit(CardsKleur.Schoppen, BiedKleur.Schoppen);
  checkSuit(CardsKleur.Harten, BiedKleur.Harten);
  checkSuit(CardsKleur.Ruiten, BiedKleur.Ruiten);
  checkSuit(CardsKleur.Klaveren, BiedKleur.Klaveren);

  if (kandidaten.length === 0) {
    return { type: BodType.Pas };
  }

  kandidaten.sort((a, b) => {
    if (a.minNiveau !== b.minNiveau) return a.minNiveau - b.minNiveau;
    if (b.lengte !== a.lengte) return b.lengte - a.lengte;
    return b.rang - a.rang;
  });

  const beste = kandidaten[0];

  if (beste.minNiveau > 2) {
    return { type: BodType.Pas };
  }

  if (beste.minNiveau === 2) {
    const isKwetsbaar = context.kwetsbaarheid?.wij;
    const isTegenstanderKwetsbaar = context.kwetsbaarheid?.zij;
    if (isKwetsbaar && !isTegenstanderKwetsbaar && hcp < 11) {
      return { type: BodType.Pas };
    }
    if (hcp < 10) {
      return { type: BodType.Pas };
    }
  }

  return {
    type: BodType.Bod,
    niveau: beste.minNiveau,
    kleur: beste.kleur,
  };
}

/**
 * Bepaalt een competitieve reactie wanneer de tegenstander intervenieert
 * of wanneer beide partijen zich in de veiling hebben gemengd (Law 18A / Law 18E).
 */
export function bepaalCompetitiefBod(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties
): Bieding {
  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);

  const partnerBod = context.laatsteBiedingPartner;
  if (partnerBod && partnerBod.type === BodType.Bod && partnerBod.kleur) {
    const cardsKleur = BIED_TO_CARDS_KLEUR[partnerBod.kleur];
    if (cardsKleur) {
      const aantal = lengtes[cardsKleur] ?? 0;
      if (aantal >= 3) {
        const evaluatie = evaluerenHand(hand, { fitKleur: cardsKleur });
        const fitPunten = evaluatie.gorenPunten ?? (hcp + (evaluatie.kortepunten ?? 0));

        if (fitPunten >= 6) {
          const oppBod =
            (context.laatsteBiedingTegenstander?.type === BodType.Bod
              ? context.laatsteBiedingTegenstander
              : undefined) ??
            (context.bodLinkerTegenstander?.type === BodType.Bod
              ? context.bodLinkerTegenstander
              : undefined);

          let minNiveau = 2;
          if (oppBod && oppBod.kleur && oppBod.niveau) {
            const oppRang = KLEUR_RANG[oppBod.kleur] ?? 1;
            const myRang = KLEUR_RANG[partnerBod.kleur] ?? 1;
            if (oppBod.niveau >= 2) {
              minNiveau = myRang > oppRang ? oppBod.niveau : oppBod.niveau + 1;
            }
          }

          const partnerLengte = 5;
          const totaleTroeven = partnerLengte + aantal;
          const lawNiveau = wetVanTotaleSlagenNiveau(totaleTroeven);

          if (fitPunten <= 10) {
            const gewenstNiveau = lawNiveau >= 3 ? 3 : 2;
            return {
              type: BodType.Bod,
              niveau: Math.max(gewenstNiveau, minNiveau),
              kleur: partnerBod.kleur,
            };
          }
          if (fitPunten <= 12) {
            return {
              type: BodType.Bod,
              niveau: Math.max(3, minNiveau),
              kleur: partnerBod.kleur,
            };
          }
          return {
            type: BodType.Bod,
            niveau: Math.max(4, minNiveau),
            kleur: partnerBod.kleur,
          };
        }
      }
    }
  }

  if (hcp >= 10) {
    const volgbod = bepaalVolgbod(hand, context, opties);
    if (volgbod.type === BodType.Bod) {
      return volgbod;
    }
  }

  return { type: BodType.Pas };
}

/**
 * Metadata-definities voor ConventieFamilies (Niveau 2) in het 3-laags biedsysteem (volledig JSON-backed).
 */

export const FAMILIE_1SA_ANTWOORDEN: ConventieFamilie = {
  id: '1sa_antwoorden',
  naam: '1SA-Behandeling',
  beschrijving: 'Stayman 2♣ en Jacoby Transfers over partner’s 1SA opening',
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: [
    {
      id: 'stayman-2c',
      naam: 'Stayman 2♣',
      beschrijving: 'Vraagt naar een 4-kaart hoog na partner 1SA opening (8+ HCP)',
      prioriteit: 90,
      voorwaarden: { minHcp: 8, minVierkaartenHoog: 1 },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
      alert: true,
      uitleg: 'Stayman 2♣: vraagt naar een 4-kaart hoog',
    },
    {
      id: 'jacoby-2d-harten',
      naam: 'Jacoby Transfer 2♦ (→ ♥)',
      beschrijving: 'Transfer naar 2♥ met 5+ Harten na partner 1SA opening',
      prioriteit: 88,
      voorwaarden: { minKleurlengtes: { harten: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true },
      alert: true,
      uitleg: 'Jacoby Transfer naar Harten',
    },
    {
      id: 'jacoby-2h-schoppen',
      naam: 'Jacoby Transfer 2♥ (→ ♠)',
      beschrijving: 'Transfer naar 2♠ met 5+ Schoppen na partner 1SA opening',
      prioriteit: 88,
      voorwaarden: { minKleurlengtes: { schoppen: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
      alert: true,
      uitleg: 'Jacoby Transfer naar Schoppen',
    },
  ],
};

export const FAMILIE_TWEEKLEUREN: ConventieFamilie = {
  id: 'tweekleuren',
  naam: 'Tweekleurenpakket (Muiderberg)',
  beschrijving: 'Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)',
  categorie: 'tweekleuren',
  ingeschakeld: true,
  regels: [
    {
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
        uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
      },
      alert: true,
      uitleg: 'Muiderberg 2♥: 5♥ en een 4+ minor, 6-10 HCP',
    },
    {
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
        uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
      },
      alert: true,
      uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
    },
  ],
};

export const FAMILIE_DONT: ConventieFamilie = {
  id: 'dont',
  naam: 'DONT (Verdediging tegen 1SA)',
  beschrijving: 'Disturb Opponents Notrump: Doublet (6+ één kleur), 2♣/2♦/2♥ (tweekleuren), 2♠ (6+ ♠)',
  categorie: 'verdediging',
  ingeschakeld: false,
  regels: [
    {
      id: 'dont-doublet',
      naam: 'DONT Doublet (éénkleurspakket)',
      beschrijving: '6+ kaart in één kleur na 1SA opening van tegenpartij',
      prioriteit: 90,
      voorwaarden: { minHcp: 8 },
      bod: { type: BodType.Double, alert: true },
      alert: true,
      uitleg: 'DONT Doublet: 6+ kaart éénkleurspakket, verplicht 2♣ relais van partner',
    },
    {
      id: 'dont-2c',
      naam: 'DONT 2♣ (♣ + hogere kleur)',
      beschrijving: 'Minimaal 5♣ en 4+ in een hogere kleur tegen 1SA',
      prioriteit: 94,
      voorwaarden: { minHcp: 8, minKleurlengtes: { klaveren: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
      alert: true,
      uitleg: 'DONT 2♣: Klaveren + hogere kleur (minstens 5-4)',
    },
    {
      id: 'dont-2d',
      naam: 'DONT 2♦ (♦ + hoge kleur)',
      beschrijving: 'Minimaal 5♦ en 4+ ♥/♠ tegen 1SA',
      prioriteit: 95,
      voorwaarden: { minHcp: 8, minKleurlengtes: { ruiten: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true },
      alert: true,
      uitleg: 'DONT 2♦: Ruiten + hoge kleur (minstens 5-4)',
    },
    {
      id: 'dont-2h',
      naam: 'DONT 2♥ (♥ + ♠)',
      beschrijving: 'Minimaal 5♥ en 4+ ♠ tegen 1SA',
      prioriteit: 96,
      voorwaarden: { minHcp: 8, minKleurlengtes: { harten: 5, schoppen: 4 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
      alert: true,
      uitleg: 'DONT 2♥: Beide hoge kleuren (5♥ + 4+ ♠)',
    },
    {
      id: 'dont-2s',
      naam: 'DONT 2♠ (6+ ♠)',
      beschrijving: 'Natuurlijke 6+ kaart schoppen tegen 1SA',
      prioriteit: 93,
      voorwaarden: { minHcp: 8, minKleurlengtes: { schoppen: 6 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, alert: true },
      alert: true,
      uitleg: 'DONT 2♠: 6+ kaart schoppen',
    },
  ],
};

const FAMILIE_PREEMPTS_META: ConventieFamilie = {
  id: 'preempts',
  naam: 'Zwakke Twee & 3-Niveau Speropeningen',
  beschrijving: 'Zwakke 2-openingen (6-kaart) en 3-niveau speropeningen (7-kaart)',
  categorie: 'openingen',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_VOLGBODEN_META: ConventieFamilie = {
  id: 'volgboden',
  naam: 'Kleurvolgbiedingen',
  beschrijving: 'Eenvoudige en sprong-kleurvolgbiedingen conform Regel van 2 en 3',
  categorie: 'volgboden',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_INFODOUBLET_META: ConventieFamilie = {
  id: 'informatiedoublet',
  naam: 'Informatiedoublet (Take-out)',
  beschrijving: 'Take-out doublet na 1-kleuropening en reacties van partner',
  categorie: 'volgboden',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_SLEM_META: ConventieFamilie = {
  id: 'slemconventies',
  naam: 'Blackwood / RKC 1430 & Slembieden',
  beschrijving: '4SA azenvraag, 5SA Herenvraag en Gemengde Cuebids',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [],
};

export const STANDAARD_BIEDERMEIJER_ROOD: BiedSysteemDefinitie = {
  id: 'biedermeijer_rood',
  naam: 'Biedermeijer Rood',
  beschrijving: 'Standaard Nederlands biedsysteem met 5-kaart hoog en een sterke 1SA (15-17 HCP)',
  basisParameters: {
    vierKaartHoog: false,
    saMinHcp: 15,
    saMaxHcp: 17,
    minHcpVoorOpening: 12,
    minZarVoorOpening: 26,
  },
  families: [
    FAMILIE_1SA_ANTWOORDEN,
    FAMILIE_TWEEKLEUREN,
    FAMILIE_PREEMPTS_META,
    FAMILIE_VOLGBODEN_META,
    FAMILIE_INFODOUBLET_META,
    FAMILIE_SLEM_META,
    FAMILIE_DONT,
  ],
};

export const STANDAARD_SAYC: BiedSysteemDefinitie = {
  id: 'sayc',
  naam: 'Standard American (SAYC)',
  beschrijving: 'Internationaal Amerikaans standaardsysteem met 5-kaart hoog en 15-17 1SA',
  basisParameters: {
    vierKaartHoog: false,
    saMinHcp: 15,
    saMaxHcp: 17,
    minHcpVoorOpening: 12,
    minZarVoorOpening: 26,
  },
  families: [
    FAMILIE_1SA_ANTWOORDEN,
    FAMILIE_PREEMPTS_META,
    FAMILIE_VOLGBODEN_META,
    FAMILIE_INFODOUBLET_META,
    FAMILIE_SLEM_META,
    FAMILIE_DONT,
  ],
};

export const STANDAARD_ACOL: BiedSysteemDefinitie = {
  id: 'acol',
  naam: 'Acol',
  beschrijving: 'Brits Acol-systeem met 4-kaart hoog en een zwakke 1SA (12-14 HCP)',
  basisParameters: {
    vierKaartHoog: true,
    saMinHcp: 12,
    saMaxHcp: 14,
    minHcpVoorOpening: 12,
    minZarVoorOpening: 26,
  },
  families: [
    FAMILIE_1SA_ANTWOORDEN,
    FAMILIE_PREEMPTS_META,
    FAMILIE_VOLGBODEN_META,
    FAMILIE_INFODOUBLET_META,
    FAMILIE_SLEM_META,
    FAMILIE_DONT,
  ],
};

export const BESCHIKBARE_BIEDSYSTEMEN: BiedSysteemDefinitie[] = [
  STANDAARD_BIEDERMEIJER_ROOD,
  STANDAARD_SAYC,
  STANDAARD_ACOL,
];

const LEGACY_NAAR_JSON_SYSTEEM_ID: Record<string, string> = {
  biedermeijer_rood: 'nbb-biedermeijer-groen',
  sayc: 'nbb-biedermeijer-blauw',
  acol: 'acol-standaard',
};

function pasOptiesToeOpJsonSysteem(
  basis: BiedSysteem,
  opties?: NatuurlijkBiedOpties
): BiedSysteem {
  if (!opties) return basis;

  const actieveFamilies = { ...basis.actieveFamilies };
  const disabledSet = new Set(basis.disabledRuleIds ?? []);

  if (opties.useGerber !== undefined) {
    actieveFamilies['gerber'] = opties.useGerber;
  }

  if (opties.vierKaartHoog === false) {
    if (!actieveFamilies['opening-1-montreal-4432']) {
      actieveFamilies['opening-1-vierkaart-hoog'] = false;
      actieveFamilies['opening-1-vijfkaart-hoog'] = true;
    }
    disabledSet.add('opening-1h-4krt');
    disabledSet.add('opening-1s-4krt');
  } else if (opties.vierKaartHoog === true) {
    actieveFamilies['opening-1-vijfkaart-hoog'] = false;
    if (!actieveFamilies['opening-1-montreal-4432']) {
      actieveFamilies['opening-1-vierkaart-hoog'] = true;
    }
    disabledSet.delete('opening-1h-4krt');
    disabledSet.delete('opening-1s-4krt');
  }

  if (opties.saMinHcp !== undefined) {
    if (opties.saMinHcp <= 12) {
      actieveFamilies['opening-1sa-15-17'] = false;
      actieveFamilies['opening-1sa-12-14'] = true;
      disabledSet.add('rebid-opener-1sa-12-14');
      disabledSet.delete('rebid-opener-1sa-15-17');
    } else if (opties.saMinHcp >= 15) {
      actieveFamilies['opening-1sa-12-14'] = false;
      actieveFamilies['opening-1sa-15-17'] = true;
      disabledSet.add('rebid-opener-1sa-15-17');
      disabledSet.delete('rebid-opener-1sa-12-14');
    }
  }

  return {
    ...basis,
    actieveFamilies,
    disabledRuleIds: Array.from(disabledSet),
  };
}

function bridgeBiedSysteemDefinitieNaarJson(
  systeem: BiedSysteemDefinitie,
  opties?: NatuurlijkBiedOpties
): BiedSysteem | undefined {
  const jsonId = LEGACY_NAAR_JSON_SYSTEEM_ID[systeem.id] ?? systeem.id;
  const basis =
    userBiddingSystemStore.haalSysteemOp(jsonId) ??
    INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === jsonId) ??
    INGEBOUWDE_JSON_SYSTEMEN[0];
  if (!basis) return undefined;

  const actieveFamilies = { ...basis.actieveFamilies };
  const disabledSet = new Set(basis.disabledRuleIds ?? []);

  for (const fam of systeem.families) {
    if (fam.id === '1sa_antwoorden') {
      if (fam.ingeschakeld) {
        if (!actieveFamilies['puppet-stayman-1sa']) {
          actieveFamilies['stayman-klassiek'] = true;
        }
      } else {
        actieveFamilies['stayman-klassiek'] = false;
        actieveFamilies['puppet-stayman-1sa'] = false;
      }
      actieveFamilies['jacoby-transfers'] = fam.ingeschakeld;
    } else if (fam.id === 'stayman') {
      actieveFamilies['stayman-klassiek'] = fam.ingeschakeld;
    } else if (fam.id === 'stayman-klassiek' || fam.id === 'puppet-stayman-1sa' || fam.id === 'jacoby-transfers' || fam.id === 'texas-transfers') {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    } else if (fam.id === 'tweekleuren' || fam.id === 'muiderberg') {
      actieveFamilies['muiderberg'] = fam.ingeschakeld;
    } else if (fam.id === 'zwakke-twee' || fam.id === 'zwakke-twee-5-6-ogust') {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    } else if (fam.id === 'dont') {
      actieveFamilies['dont'] = fam.ingeschakeld;
    } else if (fam.id === 'preempts') {
      if (fam.ingeschakeld) {
        if (!actieveFamilies['preempts-agressief']) {
          actieveFamilies['preempts-normaal'] = true;
        }
      } else {
        actieveFamilies['preempts-normaal'] = false;
        actieveFamilies['preempts-agressief'] = false;
      }
      if (
        !actieveFamilies['muiderberg'] &&
        !actieveFamilies['zwakke-twee-5-6-ogust']
      ) {
        actieveFamilies['zwakke-twee'] = fam.ingeschakeld;
      }
    } else if (fam.id === 'preempts-normaal' || fam.id === 'preempts-agressief') {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    } else if (fam.id === 'volgboden' || fam.id === 'nbb_volgboden') {
      actieveFamilies['volgbieden'] = fam.ingeschakeld;
    } else if (fam.id === 'informatiedoublet' || fam.id === 'nbb_informatiedoublet') {
      actieveFamilies['informatiedoublet'] = fam.ingeschakeld;
    } else if (fam.id === 'slemconventies' || fam.id === 'blackwood-rkc') {
      if (!fam.ingeschakeld) {
        actieveFamilies['rkcb'] = false;
        actieveFamilies['klassiek-blackwood'] = false;
        actieveFamilies['avarelli'] = false;
      }
    } else if (fam.id === 'rkcb' || fam.id === 'klassiek-blackwood' || fam.id === 'avarelli') {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    } else if (fam.id === 'gerber') {
      actieveFamilies['gerber'] = fam.ingeschakeld;
    } else if (
      fam.id === 'opening-1-vijfkaart-hoog' ||
      fam.id === 'opening-1-montreal-4432' ||
      fam.id === 'opening-1-vierkaart-hoog' ||
      fam.id === 'minor-raises-natuurlijk' ||
      fam.id === 'inverted-minors' ||
      fam.id === 'major-raises-standaard' ||
      fam.id === 'bergen-raises' ||
      fam.id === 'checkback-uit' ||
      fam.id === 'checkback-nmf' ||
      fam.id === 'xy-sa' ||
      fam.id === 'negatief-doublet' ||
      fam.id === 'steun-doublet' ||
      fam.id === 'responsief-doublet' ||
      fam.id === 'heropenings-doublet' ||
      fam.id === 'maximaal-doublet' ||
      fam.id === 'lightner-doublet' ||
      fam.id === 'strafdoublet-1sa' ||
      fam.id === 'zwakke-sprongvolgbiedingen' ||
      fam.id === 'intermediate-sprongvolgbiedingen' ||
      fam.id === 'michaels-unusual-2sa' ||
      fam.id === 'ghestem'
    ) {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    } else if (fam.id in actieveFamilies) {
      actieveFamilies[fam.id] = fam.ingeschakeld;
    }
  }

  if (systeem.basisParameters.useGerber !== undefined) {
    actieveFamilies['gerber'] = systeem.basisParameters.useGerber;
  }

  const mergedOpties: NatuurlijkBiedOpties = {
    vierKaartHoog: systeem.basisParameters.vierKaartHoog,
    saMinHcp: systeem.basisParameters.saMinHcp,
    saMaxHcp: systeem.basisParameters.saMaxHcp,
    useGerber: systeem.basisParameters.useGerber,
    ...opties,
  };

  return pasOptiesToeOpJsonSysteem(
    {
      ...basis,
      actieveFamilies,
      disabledRuleIds: Array.from(disabledSet),
    },
    mergedOpties
  );
}

const STANDAARD_GROEN_JSON_ID = 'nbb-biedermeijer-groen';
const STANDAARD_GROEN_JSON: BiedSysteem =
  INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === STANDAARD_GROEN_JSON_ID) ??
  INGEBOUWDE_JSON_SYSTEMEN[0];

let actiefBiedSysteem: BiedSysteemDefinitie = STANDAARD_BIEDERMEIJER_ROOD;

let actiefSysteemIdNZ = STANDAARD_GROEN_JSON_ID;
let actiefSysteemIdOW = STANDAARD_GROEN_JSON_ID;
let actiefInlineJsonSysteem: BiedSysteem | null =
  bridgeBiedSysteemDefinitieNaarJson(STANDAARD_BIEDERMEIJER_ROOD) ?? null;

function laadEnValideerSysteemOpId(systeemId: string): BiedSysteem {
  const id = LEGACY_NAAR_JSON_SYSTEEM_ID[systeemId] ?? systeemId;
  const gevonden = userBiddingSystemStore.haalSysteemOp(id);
  if (!gevonden) {
    return STANDAARD_GROEN_JSON;
  }
  const { validatie } = resolveBiedSysteemRegels(gevonden);
  if (!validatie.isGeldig) {
    return STANDAARD_GROEN_JSON;
  }
  return gevonden;
}

export function getActiefBiedSysteem(): BiedSysteemDefinitie {
  return actiefBiedSysteem;
}

type ActiefSysteemListener = (ids: {
  actiefSysteemId: string;
  systeemIdNZ: string;
  systeemIdOW: string;
}) => void;

const actiefSysteemListeners = new Set<ActiefSysteemListener>();

export function registreerActiefSysteemListener(listener: ActiefSysteemListener): () => void {
  actiefSysteemListeners.add(listener);
  return () => {
    actiefSysteemListeners.delete(listener);
  };
}

function meldActiefSysteemWijziging(): void {
  const payload = {
    actiefSysteemId: actiefSysteemIdNZ,
    systeemIdNZ: actiefSysteemIdNZ,
    systeemIdOW: actiefSysteemIdOW,
  };
  for (const listener of actiefSysteemListeners) {
    listener(payload);
  }
}

export function getActiefSysteemIdNZ(): string {
  return actiefSysteemIdNZ;
}

export function getActiefSysteemIdOW(): string {
  return actiefSysteemIdOW;
}

export function setActiefSysteemIdNZ(id: string): void {
  actiefSysteemIdNZ = LEGACY_NAAR_JSON_SYSTEEM_ID[id] ?? id;
  actiefInlineJsonSysteem = null;
  meldActiefSysteemWijziging();
}

export function setActiefSysteemIdOW(id: string): void {
  actiefSysteemIdOW = LEGACY_NAAR_JSON_SYSTEEM_ID[id] ?? id;
  actiefInlineJsonSysteem = null;
  meldActiefSysteemWijziging();
}

export function setPaarBiedSystemen(config: {
  systeemIdNZ?: string;
  systeemIdOW?: string;
}): void {
  if (config.systeemIdNZ !== undefined) {
    actiefSysteemIdNZ =
      LEGACY_NAAR_JSON_SYSTEEM_ID[config.systeemIdNZ] ?? config.systeemIdNZ;
  }
  if (config.systeemIdOW !== undefined) {
    actiefSysteemIdOW =
      LEGACY_NAAR_JSON_SYSTEEM_ID[config.systeemIdOW] ?? config.systeemIdOW;
  }
  actiefInlineJsonSysteem = null;
  meldActiefSysteemWijziging();
}

export function getSysteemIdVoorSpeler(
  speler?: Speler,
  context?: Pick<BiedContext, 'systeemIdNZ' | 'systeemIdOW'>
): string {
  if (speler === 'east' || speler === 'west') {
    return context?.systeemIdOW ?? actiefSysteemIdOW;
  }
  return context?.systeemIdNZ ?? actiefSysteemIdNZ;
}

export function getActiefJsonSysteem(
  speler?: Speler,
  context?: Pick<BiedContext, 'systeemIdNZ' | 'systeemIdOW'>
): BiedSysteem {
  const explicietContextId =
    speler === 'east' || speler === 'west'
      ? context?.systeemIdOW
      : context?.systeemIdNZ;
  if (explicietContextId) {
    return laadEnValideerSysteemOpId(explicietContextId);
  }
  if (actiefInlineJsonSysteem) {
    return actiefInlineJsonSysteem;
  }
  return laadEnValideerSysteemOpId(getSysteemIdVoorSpeler(speler, context));
}

export function setActiefJsonSysteem(systeemOfId: BiedSysteem | string): void {
  if (typeof systeemOfId === 'string') {
    const id = LEGACY_NAAR_JSON_SYSTEEM_ID[systeemOfId] ?? systeemOfId;
    const gevonden = userBiddingSystemStore.haalSysteemOp(id);
    if (gevonden) {
      actiefSysteemIdNZ = gevonden.id;
      actiefSysteemIdOW = gevonden.id;
      actiefInlineJsonSysteem = null;
      meldActiefSysteemWijziging();
    }
    return;
  }
  actiefInlineJsonSysteem = systeemOfId;
  actiefSysteemIdNZ = systeemOfId.id;
  actiefSysteemIdOW = systeemOfId.id;
  meldActiefSysteemWijziging();
}

export function setActiefBiedSysteem(systeem: BiedSysteemDefinitie): void {
  actiefBiedSysteem = systeem;
  const bridged = bridgeBiedSysteemDefinitieNaarJson(systeem);
  if (bridged) {
    actiefInlineJsonSysteem = bridged;
    actiefSysteemIdNZ = bridged.id;
    actiefSysteemIdOW = bridged.id;
  }
}

export function maakBiedSysteem(
  basis: BiedSysteemDefinitie,
  wijzigingen?: {
    ingeschakeldeFamilies?: string[];
    uitgeschakeldeFamilies?: string[];
    basisParameters?: Partial<BiedSysteemBasisParameters>;
  }
): BiedSysteemDefinitie {
  const ingeschakeldSet = new Set(wijzigingen?.ingeschakeldeFamilies ?? []);
  const uitgeschakeldSet = new Set(wijzigingen?.uitgeschakeldeFamilies ?? []);

  return {
    ...basis,
    basisParameters: {
      ...basis.basisParameters,
      ...wijzigingen?.basisParameters,
    },
    families: basis.families.map((fam) => {
      let ingeschakeld = fam.ingeschakeld;
      if (ingeschakeldSet.has(fam.id)) ingeschakeld = true;
      if (uitgeschakeldSet.has(fam.id)) ingeschakeld = false;
      return {
        ...fam,
        ingeschakeld,
      };
    }),
  };
}

/**
 * Bepaalt of een bod strikt hoger is dan een voorgaand bod (WBF Law 18E: rank of the denominations).
 */
export function isHogerBod(nieuw: Bieding, vorig: Bieding): boolean {
  if (nieuw.type !== BodType.Bod || !nieuw.niveau || !nieuw.kleur) return false;
  if (vorig.type !== BodType.Bod || !vorig.niveau || !vorig.kleur) return true;

  if (nieuw.niveau > vorig.niveau) return true;
  if (nieuw.niveau < vorig.niveau) return false;

  const nieuwRang = KLEUR_RANG[nieuw.kleur] ?? 0;
  const vorigRang = KLEUR_RANG[vorig.kleur] ?? 0;
  return nieuwRang > vorigRang;
}

export interface BiedBeslissingMetAnalyse {
  bod: Bieding;
  analyse: BiedAnalyse;
}

const SPELER_NAAM_MAP: Record<Speler, BiedAnalyse['speler']> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

/**
 * Converteert een JSON-bodnotatie (bijv. "1SA", "4SA", "2C", "2D", "PAS", "X", "XX") naar een Bieding-object.
 */
export function parseJsonBodNaarBieding(
  bodStr: string,
  alert?: boolean,
  uitleg?: string
): Bieding {
  const trimmed = bodStr.trim().toUpperCase();
  const baseExtras = {
    ...(alert !== undefined ? { alert } : {}),
    ...(uitleg ? { uitleg } : {}),
  };

  if (trimmed === 'PAS' || trimmed === 'PASS') {
    return { type: BodType.Pas, ...baseExtras };
  }
  if (trimmed === 'X' || trimmed === 'DBL') {
    return { type: BodType.Double, ...baseExtras };
  }
  if (trimmed === 'XX' || trimmed === 'RDBL') {
    return { type: BodType.Redouble, ...baseExtras };
  }

  const match = /^([1-7])(SA|NT|S|H|R|D|C|K)$/.exec(trimmed);
  if (match) {
    const niveau = Number(match[1]);
    const kleurSym = match[2];
    let kleur: BiedKleur;
    let isSansAtout = false;

    if (kleurSym === 'SA' || kleurSym === 'NT') {
      kleur = BiedKleur.SansAtout;
      isSansAtout = true;
    } else if (kleurSym === 'S') {
      kleur = BiedKleur.Schoppen;
    } else if (kleurSym === 'H') {
      kleur = BiedKleur.Harten;
    } else if (kleurSym === 'R' || kleurSym === 'D') {
      kleur = BiedKleur.Ruiten;
    } else {
      kleur = BiedKleur.Klaveren;
    }

    return {
      type: BodType.Bod,
      niveau,
      kleur,
      ...(isSansAtout ? { isSansAtout: true } : {}),
      ...baseExtras,
    };
  }

  return { type: BodType.Pas, ...baseExtras };
}

function resolveJsonSysteem(
  systeem?: string | BiedSysteemDefinitie | BiedSysteem,
  opties?: NatuurlijkBiedOpties,
  speler?: Speler,
  context?: Pick<BiedContext, 'systeemIdNZ' | 'systeemIdOW'>
): BiedSysteem | undefined {
  const explicietContextId =
    speler === 'east' || speler === 'west'
      ? context?.systeemIdOW
      : context?.systeemIdNZ;
  if (explicietContextId && (!systeem || systeem === actiefBiedSysteem)) {
    return pasOptiesToeOpJsonSysteem(laadEnValideerSysteemOpId(explicietContextId), opties);
  }

  if (!systeem) {
    return pasOptiesToeOpJsonSysteem(getActiefJsonSysteem(speler, context), opties);
  }

  if (typeof systeem === 'object' && 'actieveFamilies' in systeem) {
    return pasOptiesToeOpJsonSysteem(systeem, opties);
  }

  if (typeof systeem === 'object' && 'families' in systeem) {
    return bridgeBiedSysteemDefinitieNaarJson(systeem, opties);
  }

  return pasOptiesToeOpJsonSysteem(laadEnValideerSysteemOpId(systeem), opties);
}

function zijnBiedingenGelijk(a: Bieding, b: Bieding): boolean {
  if (a.type !== b.type) return false;
  if (a.type === BodType.Bod) {
    return a.niveau === b.niveau && a.kleur === b.kleur;
  }
  return true;
}

/**
 * Zoekt de best matchende JSON-biedregel die overeenkomt met een al gekozen bod.
 * Wordt gebruikt om UI/BiedAnalyse te verrijken met regelId en systeemNaam.
 */
export function vindMatchendeJsonRegel(
  bod: Bieding,
  hand: Hand,
  context: BiedContext,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem
): { regelId: string; regelNaam: string; familieId: string; familieNaam: string; systeemId: string; systeemNaam: string; beschrijving: string } | null {
  const jsonSysteem = resolveJsonSysteem(systeem, undefined, context.speler, context);
  if (!jsonSysteem || hand.length === 0) return null;

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(jsonSysteem.customFamilies ?? []),
  ];

  const jsonRes = bepaalBiedingMetJSON(
    jsonSysteem,
    ALLE_BASIS_REGELS,
    alleFamilies,
    context,
    hand
  );

  for (const kandidaat of jsonRes.kandidaatRegels) {
    const parsed = parseJsonBodNaarBieding(kandidaat.regel.bod);
    if (zijnBiedingenGelijk(parsed, bod)) {
      const familie = alleFamilies.find((f) => f.id === kandidaat.regel.familieId);
      const regelNaam = resolveBiedTekst(kandidaat.regel.naam);
      return {
        regelId: kandidaat.regel.id,
        regelNaam,
        familieId: kandidaat.regel.familieId,
        familieNaam: familie ? resolveBiedTekst(familie.naam) : kandidaat.regel.familieId,
        systeemId: jsonSysteem.id,
        systeemNaam: jsonSysteem.naam,
        beschrijving: resolveBiedTekst(kandidaat.regel.beschrijving) || regelNaam,
      };
    }
  }
  return null;
}

/**
 * Fase 6/7 geïntegreerde bied-API: raadpleegt uitsluitend de declaratieve JSON-engine
 * voor het opgegeven biedsysteem (met automatische NZ/OW-profielkeuze op basis van speler,
 * WBF Law 17A/18/19-legaliteitscontrole en volledige BiedAnalyse/herkomst-metadata).
 */
export function bepaalBieding(
  hand: Hand,
  context: BiedContext,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem,
  opties?: NatuurlijkBiedOpties
): BiedBeslissingMetAnalyse {
  const spelerNaam = context.speler ? SPELER_NAAM_MAP[context.speler] : 'Noord';
  const jsonSysteem =
    resolveJsonSysteem(systeem, opties, context.speler, context) ??
    getActiefJsonSysteem(context.speler, context);
  const beoordeling = evaluerenHand(hand);

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(jsonSysteem.customFamilies ?? []),
  ];

  const jsonRes = bepaalBiedingMetJSON(
    jsonSysteem,
    ALLE_BASIS_REGELS,
    alleFamilies,
    context,
    hand
  );

  const legalContext: BiedContext = {
    ...context,
    isAanBod: context.isAanBod ?? true,
  };

  for (const kandidaat of jsonRes.kandidaatRegels) {
    const regel = kandidaat.regel;
    const regelNaam = resolveBiedTekst(regel.naam);
    const uitlegTekst = resolveBiedTekst(regel.beschrijving) || regelNaam;
    const kandidaatBod = parseJsonBodNaarBieding(
      regel.bod,
      regel.alert,
      uitlegTekst
    );

    // WBF Law 17A/18/19: Controleer legaliteit van het kandidaatbod (incl. Law 18E & Law 19A/B)
    if (checkBiedLegaliteit(kandidaatBod, legalContext) !== 'legaal') {
      continue;
    }

    const familie = alleFamilies.find((f) => f.id === regel.familieId);
    const analyse: BiedAnalyse = {
      speler: spelerNaam,
      hand: [...hand],
      beoordeling,
      herkomst: {
        type: kandidaatBod.type === BodType.Pas ? 'pas' : 'conventie',
        regelId: regel.id,
        regelNaam,
        familieId: regel.familieId,
        familieNaam: familie ? resolveBiedTekst(familie.naam) : regel.familieId,
        systeemId: jsonSysteem.id,
        systeemNaam: jsonSysteem.naam,
        beschrijving: `Regel "${regelNaam}" (${regel.id}) gematcht met prioriteit ${kandidaat.score} in ${jsonSysteem.naam}.`,
        niveau: 1,
      },
      alert: regel.alert,
      uitleg: uitlegTekst,
    };

    const bodMetAnalyse: Bieding = {
      ...kandidaatBod,
      analyse,
    };

    return {
      bod: bodMetAnalyse,
      analyse,
    };
  }

  // Law 18A: Schone JSON-fallback naar Pas wanneer geen legale JSON-biedregel van toepassing is
  const pasAnalyse: BiedAnalyse = {
    speler: spelerNaam,
    hand: [...hand],
    beoordeling,
    herkomst: {
      type: 'pas',
      regelId: 'law-18a-pas-fallback',
      regelNaam: 'Pas (Law 18A)',
      familieId: 'pas-fallback',
      familieNaam: 'WBF Law 18A',
      systeemId: jsonSysteem.id,
      systeemNaam: jsonSysteem.naam,
      beschrijving: `Geen matchende legale regel in ${jsonSysteem.naam}; speler past conform WBF Law 18A.`,
      niveau: 1,
    },
  };

  return {
    bod: {
      type: BodType.Pas,
      analyse: pasAnalyse,
    },
    analyse: pasAnalyse,
  };
}

export {
  bepaalKwetsbaarheidSituatie,
  berekenAgressieModifier,
  bepaalPreemptOpening,
  wetVanTotaleSlagenNiveau,
};
