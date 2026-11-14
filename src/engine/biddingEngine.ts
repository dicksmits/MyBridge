import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedCall,
  type BiedContext,
  type BiedFase,
  type PartijKwetsbaarheid,
  type Speler,
  type EnkeleBiedRegel,
  type ConventieFamilie,
  type BiedSysteemDefinitie,
  type BiedSysteemBasisParameters,
  type BiedAnalyse,
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type { BiedSysteem } from './biddingSchema';
import { checkBiedLegaliteit } from './bidding';
import { bepaalBiedingMetJSON } from './jsonBiddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../data/bidding';
import {
  evaluerenHand,
  berekenHcp,
  berekenZarPunten,
  berekenKleurlengtes,
} from './evaluator';
import {
  ALLE_STAYMAN_REGELS,
  STAYMAN_VRAAGBOD_REGEL,
  STAYMAN_OPENER_ANTWOORD_REGELS,
} from './conventions/staymanRules';
import {
  ALLE_JACOBY_REGELS,
  JACOBY_TRANSFER_VRAAGBOD_REGELS,
  JACOBY_OPENER_ACCEPT_REGELS,
} from './conventions/jacobyRules';
import {
  ALLE_VOLGBOD_REGELS,
  FAMILIE_VOLGBODEN,
} from './conventions/overcallRules';
import {
  bepaalKwetsbaarheidSituatie,
  berekenAgressieModifier,
  bepaalPreemptOpening,
  wetVanTotaleSlagenNiveau,
} from './biddingTactics';
import {
  ALLE_PREEMPT_REGELS,
  FAMILIE_PREEMPTS,
} from './conventions/preemptRules';
import {
  FAMILIE_INFORMATIEDOUBLET,
} from './conventions/informationalDouble';
import {
  BLACKWOOD_CONVENTIE,
} from './conventions/blackwoodConvention';
import {
  ALLE_MODULAIRE_CONVENTIES,
  STAYMAN_CONVENTIE,
  JACOBY_CONVENTIE,
  INFORMATIEDOUBLET_CONVENTIE,
  NBB_OPENER_HERBIEDING_CONVENTIE,
  NBB_RESPONDER_HERBIEDING_CONVENTIE,
  NBB_VOLGBOD_CONVENTIE,
  evalueerModulaireConventies,
} from './conventions';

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
 *
 * Prioriteit:
 * 1. Onder de openingsdrempel -> Pas (Law 18A)
 * 2. 15-17 HCP en evenwichtig (4333, 4432, 5332) -> 1SA
 * 3. 5-kaart hoog (1♠ of 1♥; bij 5-5 hoogste eerst 1♠) of 4-kaart hoog indien optie actief
 * 4. Geen hoge kleur -> langste lage kleur (1♦ of 1♣)
 *    - Bij 4-4 in de lage kleuren: 1♦
 *    - Bij 3-3 in de lage kleuren: 1♣
 */
export function bepaalNatuurlijkeOpening(
  hand: Hand,
  opties?: NatuurlijkBiedOpties,
  kwetsbaarheid?: PartijKwetsbaarheid
): Bieding {
  if (!kanOpenen(hand, opties)) {
    // Law 18A: Controleer op een preëmptief blokbod op 3-hoogte (Sessie 55)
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

  // 1. Hoge kleuren (Majors): een 5-kaart hoog (of 4-kaart hoog indien optie actief)
  // wordt altijd direct geopend om de fit niet te verbergen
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
      // Gelijk in lengte: bij 5-5 hoogste eerst (1♠), bij 4-4 laagste eerst (1♥ conform 4-krt hoog regels)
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

  // 2. 1SA Opening bij evenwichtige verdeling (zonder 5-kaart hoog) en 15-17 HCP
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

  // 3. Lage kleuren (Minors)
  // Langste minor eerst
  if (ruitenLengte > klaverenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten };
  }
  if (klaverenLengte > ruitenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
  }

  // Gelijke lengte in de lage kleuren:
  // - 4-4: open 1♦
  // - 3-3 (of korter): open 1♣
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
    if (item.callType === 'pass') return { type: BodType.Pas };
    if (item.callType === 'double') return { type: BodType.Double };
    if (item.callType === 'redouble') return { type: BodType.Redouble };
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
 *
 * Ondersteunt:
 * - 'opening': wanneer er nog geen openingsbod is geplaatst (0 calls of alleen passen)
 * - 'eerste_antwoord': partner heeft geopend en tegenpartij heeft niet tussengeboden
 * - 'volgbod': tegenpartij heeft geopend en partner heeft nog niet geboden
 * - 'competitief': beide partijen hebben zich in de veiling gemengd
 * - 'herbieding': tweede of latere biedbeurt na opening of antwoord
 */
export function bepaalBiedContext(
  biedingen: (Bieding | BiedCall)[],
  opties?: BiedContextOpties
): BiedContext {
  const genormaliseerd: Bieding[] = biedingen.map(normaliseerNaarBieding);

  // Zoek naar double / redouble status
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

  // Kwetsbaarheid parsen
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

  // Bepaal wie partner, LHO, RHO en eigen vorig bod zijn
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
    // Index-gebaseerd (kloksgewijs)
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

  // Bepaal de biedfase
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
        // Partner opende: heeft tegenstander tussengeboden?
        const tegenstanderBod = biedingen.slice(openIndex + 1).some((c) => isEchtBod(c) && getCallBieder(c) !== speler && getCallBieder(c) !== partner);
        if (tegenstanderBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = biedingen.slice(openIndex + 1).some((c) => getCallBieder(c) === speler);
          ronde = selfGeantwoord ? 'herbieding' : 'eerste_antwoord';
        }
      } else if (opener === speler) {
        ronde = 'herbieding';
      } else {
        // Tegenstander opende
        const partnerBod = biedingen.slice(openIndex + 1).some((c) => isEchtBod(c) && getCallBieder(c) === partner);
        if (partnerBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = biedingen.slice(openIndex + 1).some((c) => getCallBieder(c) === speler);
          ronde = selfGeantwoord ? 'competitief' : 'volgbod';
        }
      }
    } else {
      // Index-gebaseerd
      const n = biedingen.length;
      const verschil = (n - openIndex) % 4;

      if (verschil === 2) {
        // Opener was partner
        if (n - openIndex === 2) {
          const rhoIsBod = isEchtBod(biedingen[n - 1]);
          ronde = rhoIsBod ? 'competitief' : 'eerste_antwoord';
        } else {
          ronde = 'herbieding';
        }
      } else if (verschil === 1) {
        // Opener was RHO
        ronde = 'volgbod';
      } else if (verschil === 3) {
        // Opener was LHO
        const partnerHeeftGeboden = isEchtBod(biedingen[n - 2]);
        ronde = partnerHeeftGeboden ? 'competitief' : 'volgbod';
      } else {
        // Opener was speler zelf
        ronde = 'herbieding';
      }
    }
  }

  // Bepaal of er sprake is van een competitieve veiling (tegenpartij heeft een geldig bod gedaan)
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
  // Law 18A: Pas als er geen geldig openingsbod is
  if (openingsBod.type !== BodType.Bod) {
    return { type: BodType.Pas };
  }

  const openingKleur = openingsBod.kleur;
  if (!openingKleur) {
    return { type: BodType.Pas };
  }

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);

  // 1. Reactie op 1SA opening van partner (15-17 HCP)
  if (openingKleur === BiedKleur.SansAtout) {
    // Law 18A: Pas met < 8 HCP
    if (hcp < 8) {
      return { type: BodType.Pas };
    }
    // Inviterend met 8-9 HCP naar 2SA
    if (hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      };
    }
    // Manchekracht met 10-15 HCP naar 3SA
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    };
  }

  // 2. Reactie op kleuropening (1♠, 1♥, 1♦, 1♣)
  // Law 18A: Pas met < 6 HCP
  if (hcp < 6) {
    return { type: BodType.Pas };
  }

  const cardsKleur = BIED_TO_CARDS_KLEUR[openingKleur];
  const isMajor =
    openingKleur === BiedKleur.Schoppen || openingKleur === BiedKleur.Harten;

  // A. Partner opende een hoge kleur (1♠ of 1♥)
  if (isMajor && cardsKleur) {
    const aantalInPartnerKleur = lengtes[cardsKleur] ?? 0;
    const heeftFit = aantalInPartnerKleur >= 3;

    if (heeftFit) {
      const evaluatie = evaluerenHand(hand, { fitKleur: cardsKleur });
      const fitPunten = evaluatie.gorenPunten ?? (hcp + (evaluatie.kortepunten ?? 0));

      // 6-9/10 punten: minimum steun op niveau 2
      if (fitPunten <= 9 || (fitPunten === 10 && hcp < 10)) {
        return {
          type: BodType.Bod,
          niveau: 2,
          kleur: openingKleur,
        };
      }
      // 10-12 punten: inviterende sprongsteun naar niveau 3
      if (fitPunten <= 12) {
        return {
          type: BodType.Bod,
          niveau: 3,
          kleur: openingKleur,
        };
      }
      // 13+ punten: direct manchebod op niveau 4
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: openingKleur,
      };
    }

    // Geen fit in partner's major:
    // 1-over-1: 1♠ over 1♥ met 4+ Schoppen
    if (openingKleur === BiedKleur.Harten && (lengtes[CardsKleur.Schoppen] ?? 0) >= 4) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      };
    }

    // Geen 1-over-1 mogelijk:
    // 6-9 HCP: 1SA minimum antwoord
    if (hcp <= 9) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      };
    }
    // 10-12 HCP: 2SA inviterend
    if (hcp <= 12) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      };
    }
    // 13+ HCP: 3SA manchebod
    return {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.SansAtout,
    };
  }

  // B. Partner opende een lage kleur (1♦ of 1♣)
  // Absolute prioriteit: zoek altijd eerst naar een 4-kaart hoog (1-over-1)
  const schoppenLengte = lengtes[CardsKleur.Schoppen] ?? 0;
  const hartenLengte = lengtes[CardsKleur.Harten] ?? 0;
  const heeftVierKaartHoog = schoppenLengte >= 4 || hartenLengte >= 4;

  if (heeftVierKaartHoog) {
    if (schoppenLengte >= 4 && hartenLengte >= 4) {
      if (schoppenLengte === 4 && hartenLengte === 4) {
        // 4-4 hoog: laagste eerst (1♥) "up the line"
        return {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Harten,
        };
      }
      if (schoppenLengte >= 5 && hartenLengte >= 5) {
        // 5-5 hoog: hoogste eerst (1♠)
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

  // Geen 4-kaart hoog:
  // Steun aan partner's minor (minstens 5-kaart bij 1♣ of 4-kaart bij 1♦)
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

  // Geen bewezen steun aan de geopende minor:
  // Na 1♣ kan 1♦ (1-over-1) geboden worden met 4+ Ruiten
  if (openingKleur === BiedKleur.Klaveren && (lengtes[CardsKleur.Ruiten] ?? 0) >= 4) {
    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Ruiten,
    };
  }

  // Zonder fit of kleurkeuze: Sans Atout antwoord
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
 *
 * Regels voor een volgbod:
 * - ca. 10-16 HCP
 * - Minimaal een fatsoenlijke 5-kaart in de te bieden kleur
 * - Niveau 1 als eigen kleur hoger is in rang dan tegenstander's bod
 * - Niveau 2 als eigen kleur lager is in rang dan tegenstander's bod (minimaal 10 HCP; kwetsbaar strenger)
 * - Zonder 5-kaart of bij te lage HCP (< 10): Pas (Law 18A)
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

  // Bepaal het actieve bod van de tegenstander dat overtroffen moet worden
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

  // Kandidaat-kleuren met minimaal een 5-kaart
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

  // Sorteer kandidaten:
  // 1. Laagste minNiveau eerst (niveau 1 heeft voorkeur boven niveau 2)
  // 2. Langste lengte eerst
  // 3. Hoogste rang eerst
  kandidaten.sort((a, b) => {
    if (a.minNiveau !== b.minNiveau) return a.minNiveau - b.minNiveau;
    if (b.lengte !== a.lengte) return b.lengte - a.lengte;
    return b.rang - a.rang;
  });

  const beste = kandidaten[0];

  // Niveau discipline: standaard niet hoger dan niveau 2 volgbieden
  if (beste.minNiveau > 2) {
    return { type: BodType.Pas };
  }

  // Kwetsbaarheid bij niveau 2 volgbod:
  if (beste.minNiveau === 2) {
    const isKwetsbaar = context.kwetsbaarheid?.wij;
    const isTegenstanderKwetsbaar = context.kwetsbaarheid?.zij;
    // Ongunstig kwetsbaar (wij wel, zij niet): strengere discipline (min 11 HCP)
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
 *
 * Regels:
 * - Steun aan partner's geopende kleur of volgbodkleur met 3+ kaart fit:
 *   - 6-10 steunpunten: steun op niveau 2 (bijv. 2♥)
 *   - 11-12 punten: steun op niveau 3
 *   - 13+ punten: manche
 * - Zonder fit: kan speler zelf een volgbod doen (10+ HCP en 5+ kaart)?
 * - Anders: Pas (Law 18A)
 */
export function bepaalCompetitiefBod(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties
): Bieding {
  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);

  // 1. Steun aan partner
  const partnerBod = context.laatsteBiedingPartner;
  if (partnerBod && partnerBod.type === BodType.Bod && partnerBod.kleur) {
    const cardsKleur = BIED_TO_CARDS_KLEUR[partnerBod.kleur];
    if (cardsKleur) {
      const aantal = lengtes[cardsKleur] ?? 0;
      if (aantal >= 3) {
        const evaluatie = evaluerenHand(hand, { fitKleur: cardsKleur });
        const fitPunten = evaluatie.gorenPunten ?? (hcp + (evaluatie.kortepunten ?? 0));

        if (fitPunten >= 6) {
          // Bepaal het minimale legale niveau voor partner's kleur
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

          // Wet van de Totale Slagen (Law of Total Tricks):
          // Uitgaande van een 5-kaart opening van partner in een major (of 4-kaart),
          // bepalen we het totaal aantal troeven. Bij een 9-kaart fit (of meer)
          // rechtvaardigt de wet competitieve steun op niveau 3 (Law 18A / Law 18E).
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

  // 2. Geen fit: kan speler zelf een volgbod doen?
  if (hcp >= 10) {
    const volgbod = bepaalVolgbod(hand, context, opties);
    if (volgbod.type === BodType.Bod) {
      return volgbod;
    }
  }

  // 3. Fallback: Pas (Law 18A)
  return { type: BodType.Pas };
}

/**
 * Sessie 52: Pre-gedefinieerde Biedsystemen (Niveau 3) en Conventiefamilies (Niveau 2).
 */

export const FAMILIE_1SA_ANTWOORDEN: ConventieFamilie = {
  id: '1sa_antwoorden',
  naam: '1SA-Behandeling',
  beschrijving: 'Stayman 2♣ en Jacoby Transfers over partner’s 1SA opening',
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: [
    ...ALLE_STAYMAN_REGELS,
    ...ALLE_JACOBY_REGELS,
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
    FAMILIE_PREEMPTS,
    FAMILIE_VOLGBODEN,
    FAMILIE_INFORMATIEDOUBLET,
    BLACKWOOD_CONVENTIE.naarConventieFamilie!(),
    NBB_OPENER_HERBIEDING_CONVENTIE.naarConventieFamilie!(),
    NBB_RESPONDER_HERBIEDING_CONVENTIE.naarConventieFamilie!(),
    NBB_VOLGBOD_CONVENTIE.naarConventieFamilie!(),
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
    FAMILIE_PREEMPTS,
    FAMILIE_VOLGBODEN,
    FAMILIE_INFORMATIEDOUBLET,
    BLACKWOOD_CONVENTIE.naarConventieFamilie!(),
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
    FAMILIE_PREEMPTS,
    FAMILIE_VOLGBODEN,
    FAMILIE_INFORMATIEDOUBLET,
    BLACKWOOD_CONVENTIE.naarConventieFamilie!(),
  ],
};

export const BESCHIKBARE_BIEDSYSTEMEN: BiedSysteemDefinitie[] = [
  STANDAARD_BIEDERMEIJER_ROOD,
  STANDAARD_SAYC,
  STANDAARD_ACOL,
];

let actiefBiedSysteem: BiedSysteemDefinitie = STANDAARD_BIEDERMEIJER_ROOD;

const LEGACY_NAAR_JSON_SYSTEEM_ID: Record<string, string> = {
  biedermeijer_rood: 'nbb-biedermeijer-groen',
  acol: 'acol-standaard',
};

let actiefJsonSysteem: BiedSysteem =
  INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen') ??
  INGEBOUWDE_JSON_SYSTEMEN[0];

export function getActiefBiedSysteem(): BiedSysteemDefinitie {
  return actiefBiedSysteem;
}

export function getActiefJsonSysteem(): BiedSysteem {
  return actiefJsonSysteem;
}

export function setActiefJsonSysteem(systeemOfId: BiedSysteem | string): void {
  if (typeof systeemOfId === 'string') {
    const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === systeemOfId);
    if (gevonden) {
      actiefJsonSysteem = gevonden;
    }
    return;
  }
  actiefJsonSysteem = systeemOfId;
}

export function setActiefBiedSysteem(systeem: BiedSysteemDefinitie): void {
  actiefBiedSysteem = systeem;
  const gekoppeldJsonId = LEGACY_NAAR_JSON_SYSTEEM_ID[systeem.id];
  if (gekoppeldJsonId) {
    const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === gekoppeldJsonId);
    if (gevonden) {
      actiefJsonSysteem = gevonden;
    }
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

/**
 * Evalueert of een hand en de huidige BiedContext voldoen aan de voorwaarden van een EnkeleBiedRegel.
 */
export function evalueerRegel(
  regel: EnkeleBiedRegel,
  hand: Hand,
  context: BiedContext
): boolean {
  const v = regel.voorwaarden;

  // WBF Law 18E: Een bod moet altijd strikt hoger zijn dan het laatst geplaatste bod in de veiling
  if (regel.bod.type === BodType.Bod) {
    let laatstBod: Bieding | undefined;
    for (let i = context.biedverloop.length - 1; i >= 0; i--) {
      const b = context.biedverloop[i];
      if (b.type === BodType.Bod && b.niveau && b.kleur) {
        laatstBod = b;
        break;
      }
    }
    if (laatstBod && !isHogerBod(regel.bod, laatstBod)) {
      return false;
    }
  }

  // Ronde / fase check
  if (v.ronde) {
    const actueleRonde = context.ronde ?? context.fase ?? 'opening';
    if (actueleRonde !== v.ronde) {
      return false;
    }
  }

  // Puntenkracht
  const hcp = berekenHcp(hand);
  if (v.minHcp !== undefined && hcp < v.minHcp) return false;
  if (v.maxHcp !== undefined && hcp > v.maxHcp) return false;

  const zar = berekenZarPunten(hand);
  if (v.minZar !== undefined && zar < v.minZar) return false;
  if (v.maxZar !== undefined && zar > v.maxZar) return false;

  // Kleurlengtes en hoge kleuren
  const lengtes = berekenKleurlengtes(hand);

  if (v.minVierkaartenHoog !== undefined) {
    let aantal4krtHoog = 0;
    if ((lengtes[CardsKleur.Schoppen] ?? 0) >= 4) aantal4krtHoog++;
    if ((lengtes[CardsKleur.Harten] ?? 0) >= 4) aantal4krtHoog++;
    if (aantal4krtHoog < v.minVierkaartenHoog) return false;
  }

  if (v.minVierkaartenMinor !== undefined) {
    let aantal4krtMinor = 0;
    if ((lengtes[CardsKleur.Ruiten] ?? 0) >= 4) aantal4krtMinor++;
    if ((lengtes[CardsKleur.Klaveren] ?? 0) >= 4) aantal4krtMinor++;
    if (aantal4krtMinor < v.minVierkaartenMinor) return false;
  }

  if (v.minKleurlengtes) {
    for (const [kleur, minAantal] of Object.entries(v.minKleurlengtes)) {
      const actueel = lengtes[kleur as CardsKleur] ?? 0;
      if (actueel < (minAantal ?? 0)) return false;
    }
  }

  if (v.maxKleurlengtes) {
    for (const [kleur, maxAantal] of Object.entries(v.maxKleurlengtes)) {
      const actueel = lengtes[kleur as CardsKleur] ?? 0;
      if (actueel > (maxAantal ?? 13)) return false;
    }
  }

  // Partner bod check
  if (v.partnerBod) {
    const partner = context.laatsteBiedingPartner;
    if (!partner) return false;
    if (v.partnerBod.type !== undefined && partner.type !== v.partnerBod.type) return false;
    if (v.partnerBod.niveau !== undefined && partner.niveau !== v.partnerBod.niveau) return false;
    if (v.partnerBod.kleur !== undefined && partner.kleur !== v.partnerBod.kleur) return false;
    if (v.partnerBod.nietSansAtout && partner.kleur === BiedKleur.SansAtout) return false;
  }

  // Eigen vorig bod check (voor herbiedingen)
  if (v.eigenVorigBod) {
    const eigen = context.eigenVorigBod;
    if (!eigen) return false;
    if (v.eigenVorigBod.type !== undefined && eigen.type !== v.eigenVorigBod.type) return false;
    if (v.eigenVorigBod.niveau !== undefined && eigen.niveau !== v.eigenVorigBod.niveau) return false;
    if (v.eigenVorigBod.kleur !== undefined && eigen.kleur !== v.eigenVorigBod.kleur) return false;
  }

  // Tegenstander bod check (matches either RHO or LHO, or last opponent call)
  if (v.tegenstanderBod) {
    const opp =
      (context.laatsteBiedingTegenstander?.type === BodType.Bod
        ? context.laatsteBiedingTegenstander
        : undefined) ??
      (context.bodLinkerTegenstander?.type === BodType.Bod
        ? context.bodLinkerTegenstander
        : undefined) ??
      context.laatsteBiedingTegenstander ??
      context.bodLinkerTegenstander;
    if (!opp) return false;
    if (v.tegenstanderBod.type !== undefined && opp.type !== v.tegenstanderBod.type) return false;
    if (v.tegenstanderBod.niveau !== undefined && opp.niveau !== v.tegenstanderBod.niveau) return false;
    if (v.tegenstanderBod.kleur !== undefined && opp.kleur !== v.tegenstanderBod.kleur) return false;
  }

  // LHO bod check
  if (v.lhoBod) {
    const lho = context.bodLinkerTegenstander;
    if (!lho) return false;
    if (v.lhoBod.type !== undefined && lho.type !== v.lhoBod.type) return false;
    if (v.lhoBod.niveau !== undefined && lho.niveau !== v.lhoBod.niveau) return false;
    if (v.lhoBod.kleur !== undefined && lho.kleur !== v.lhoBod.kleur) return false;
  }

  // RHO bod check
  if (v.rhoBod) {
    const rho = context.laatsteBiedingTegenstander;
    if (!rho) return false;
    if (v.rhoBod.type !== undefined && rho.type !== v.rhoBod.type) return false;
    if (v.rhoBod.niveau !== undefined && rho.niveau !== v.rhoBod.niveau) return false;
    if (v.rhoBod.kleur !== undefined && rho.kleur !== v.rhoBod.kleur) return false;
  }

  // Evenwichtigheid
  if (v.evenwichtig !== undefined) {
    const beoordeling = evaluerenHand(hand);
    if (beoordeling.evenwichtig !== v.evenwichtig) return false;
  }

  // Kwetsbaarheid
  if (v.kwetsbaarheid) {
    const kw = context.kwetsbaarheid ?? { wij: false, zij: false };
    if (v.kwetsbaarheid === 'wij_wel' && !kw.wij) return false;
    if (v.kwetsbaarheid === 'wij_niet' && kw.wij) return false;
    if (v.kwetsbaarheid === 'gunstig' && (kw.wij || !kw.zij)) return false;
    if (v.kwetsbaarheid === 'ongunstig' && (!kw.wij || kw.zij)) return false;
  }

  return true;
}

/**
 * Evalueert alle ingeschakelde regels van het actieve biedsysteem.
 * Retourneert het conventiebod van de matchende regel met de hoogste prioriteit, of null.
 */
export function evalueerBiedSysteem(
  hand: Hand,
  context: BiedContext,
  systeem: BiedSysteemDefinitie
): Bieding | null {
  const actieveRegels: EnkeleBiedRegel[] = [];

  for (const familie of systeem.families) {
    if (familie.ingeschakeld) {
      actieveRegels.push(...familie.regels);
    }
  }

  const matchendeRegels = actieveRegels.filter((regel) =>
    evalueerRegel(regel, hand, context)
  );

  if (matchendeRegels.length === 0) {
    return null;
  }

  // Sorteer op prioriteit (hoogste eerst)
  matchendeRegels.sort((a, b) => b.prioriteit - a.prioriteit);

  const winnaar = matchendeRegels[0];
  const alertVal = winnaar.alert ?? winnaar.bod.alert;
  const bod: Bieding = {
    ...winnaar.bod,
  };
  if (alertVal !== undefined) {
    bod.alert = alertVal;
  } else {
    delete bod.alert;
  }
  return bod;
}

/**
 * Bepaalt automatisch het volgende bod voor een hand op basis van de actuele BiedContext
 * en het actieve biedsysteem (met automatische fallback op natuurlijke regels).
 */
export function kiesBieding(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties,
  systeem?: BiedSysteemDefinitie
): Bieding {
  const effectiefSysteem = systeem ?? getActiefBiedSysteem();

  const actieveParameters: NatuurlijkBiedOpties = {
    ...effectiefSysteem.basisParameters,
    ...opties,
  };

  // 1. Evalueer geregistreerde modulaire conventies (Response Tree architectuur)
  const modulairBod = evalueerModulaireConventies(hand, context, effectiefSysteem.families);
  if (modulairBod) {
    return modulairBod;
  }

  // 2. Evalueer overige conventiefamilies (Niveau 2 regels)
  const conventieBod = evalueerBiedSysteem(hand, context, effectiefSysteem);
  if (conventieBod) {
    return conventieBod;
  }

  // 3. Natuurlijke biedlogica fallback
  const fase = context.ronde ?? context.fase ?? 'opening';

  if (fase === 'opening') {
    return bepaalNatuurlijkeOpening(hand, actieveParameters, context.kwetsbaarheid);
  }

  if (fase === 'eerste_antwoord') {
    if (context.laatsteBiedingPartner) {
      return bepaalAntwoordOpOpening(hand, context.laatsteBiedingPartner, actieveParameters);
    }
    return bepaalNatuurlijkeOpening(hand, actieveParameters, context.kwetsbaarheid);
  }

  if (fase === 'volgbod') {
    return bepaalVolgbod(hand, context, actieveParameters);
  }

  if (fase === 'competitief') {
    return bepaalCompetitiefBod(hand, context, actieveParameters);
  }

  if (fase === 'herbieding') {
    return { type: BodType.Pas };
  }

  if (kanOpenen(hand, actieveParameters)) {
    return bepaalNatuurlijkeOpening(hand, actieveParameters, context.kwetsbaarheid);
  }

  return { type: BodType.Pas };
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
  systeem?: string | BiedSysteemDefinitie | BiedSysteem
): BiedSysteem | undefined {
  if (!systeem) {
    return getActiefJsonSysteem();
  }

  if (typeof systeem === 'object' && 'actieveFamilies' in systeem) {
    return systeem;
  }

  const gezochteId =
    typeof systeem === 'string'
      ? (LEGACY_NAAR_JSON_SYSTEEM_ID[systeem] ?? systeem)
      : (LEGACY_NAAR_JSON_SYSTEEM_ID[systeem.id] ?? systeem.id);

  return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === gezochteId);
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
): { regelId: string; regelNaam: string; familieId: string; familieNaam: string; systeemId: string; systeemNaam: string } | null {
  const jsonSysteem = resolveJsonSysteem(systeem);
  if (!jsonSysteem || hand.length === 0) return null;

  const jsonRes = bepaalBiedingMetJSON(
    jsonSysteem,
    ALLE_BASIS_REGELS,
    ALLE_BASIS_FAMILIES,
    context,
    hand
  );

  for (const kandidaat of jsonRes.kandidaatRegels) {
    const parsed = parseJsonBodNaarBieding(kandidaat.regel.bod);
    if (zijnBiedingenGelijk(parsed, bod)) {
      const familie = ALLE_BASIS_FAMILIES.find((f) => f.id === kandidaat.regel.familieId);
      return {
        regelId: kandidaat.regel.id,
        regelNaam: kandidaat.regel.naam,
        familieId: kandidaat.regel.familieId,
        familieNaam: familie?.naam ?? kandidaat.regel.familieId,
        systeemId: jsonSysteem.id,
        systeemNaam: jsonSysteem.naam,
      };
    }
  }
  return null;
}

/**
 * Fase 3b/4 geïntegreerde bied-API: raadpleegt eerst de declaratieve JSON-engine
 * voor het opgegeven biedsysteem (met WBF Law 18/19-legaliteitscontrole en
 * volledige BiedAnalyse/herkomst-metadata) en valt deterministisch terug op
 * kiesBieding indien geen legale JSON-regel matcht.
 */
export function bepaalBieding(
  hand: Hand,
  context: BiedContext,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem,
  opties?: NatuurlijkBiedOpties
): BiedBeslissingMetAnalyse {
  const spelerNaam = context.speler ? SPELER_NAAM_MAP[context.speler] : 'Noord';
  const jsonSysteem = resolveJsonSysteem(systeem);

  if (jsonSysteem) {
    const jsonRes = bepaalBiedingMetJSON(
      jsonSysteem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      context,
      hand
    );

    const legalContext: BiedContext = {
      ...context,
      isAanBod: context.isAanBod ?? true,
    };

    for (const kandidaat of jsonRes.kandidaatRegels) {
      const regel = kandidaat.regel;
      const uitlegTekst = regel.beschrijving ?? regel.naam;
      const kandidaatBod = parseJsonBodNaarBieding(
        regel.bod,
        regel.alert,
        uitlegTekst
      );

      // WBF Law 18/19: Controleer legaliteit van het kandidaatbod (incl. Law 18E & Law 19A)
      if (checkBiedLegaliteit(kandidaatBod, legalContext) !== 'legaal') {
        continue;
      }

      const familie = ALLE_BASIS_FAMILIES.find((f) => f.id === regel.familieId);
      const beoordeling = evaluerenHand(hand);
      const analyse: BiedAnalyse = {
        speler: spelerNaam,
        hand: [...hand],
        beoordeling,
        herkomst: {
          type: kandidaatBod.type === BodType.Pas ? 'pas' : 'conventie',
          regelId: regel.id,
          regelNaam: regel.naam,
          familieId: regel.familieId,
          familieNaam: familie?.naam ?? regel.familieId,
          systeemId: jsonSysteem.id,
          systeemNaam: jsonSysteem.naam,
          beschrijving: `Regel "${regel.naam}" (${regel.id}) gematcht met prioriteit ${kandidaat.score} in ${jsonSysteem.naam}.`,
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
  }

  const basisLegacySysteem =
    typeof systeem === 'object' && !('actieveFamilies' in systeem)
      ? systeem
      : jsonSysteem?.id === 'acol-standaard'
        ? STANDAARD_ACOL
        : undefined;

  let legacySysteem: BiedSysteemDefinitie | undefined = basisLegacySysteem;
  if (jsonSysteem && (!systeem || typeof systeem === 'string' || 'actieveFamilies' in systeem)) {
    const bron = basisLegacySysteem ?? STANDAARD_BIEDERMEIJER_ROOD;
    const uitgeschakeldeLegacyIds = new Set<string>();
    if (jsonSysteem.actieveFamilies['reverse'] === false) {
      uitgeschakeldeLegacyIds.add('nbb_opener_herbieding');
    }
    if (jsonSysteem.actieveFamilies['vierde-kleur'] === false) {
      uitgeschakeldeLegacyIds.add('vierde_kleur');
      uitgeschakeldeLegacyIds.add('nbb_responder_herbieding');
    }
    if (jsonSysteem.actieveFamilies['lebensohl'] === false) {
      uitgeschakeldeLegacyIds.add('lebensohl');
    }
    if (jsonSysteem.actieveFamilies['multi-landy'] === false) {
      uitgeschakeldeLegacyIds.add('multi_landy');
      uitgeschakeldeLegacyIds.add('landy');
      uitgeschakeldeLegacyIds.add('dont');
    }

    const gefilterdeFamilies = bron.families.map((fam) =>
      uitgeschakeldeLegacyIds.has(fam.id) ? { ...fam, ingeschakeld: false } : fam
    );
    for (const id of uitgeschakeldeLegacyIds) {
      if (!gefilterdeFamilies.some((f) => f.id === id)) {
        gefilterdeFamilies.push({
          id,
          naam: id,
          beschrijving: '',
          categorie: 'overig',
          ingeschakeld: false,
          regels: [],
        });
      }
    }
    legacySysteem = {
      ...bron,
      families: gefilterdeFamilies,
    };
  }

  const fallbackBod = kiesBieding(hand, context, opties, legacySysteem);
  const beoordeling = evaluerenHand(hand);
  const fallbackAnalyse: BiedAnalyse = fallbackBod.analyse ?? {
    speler: spelerNaam,
    hand: [...hand],
    beoordeling,
    herkomst: {
      type:
        fallbackBod.type === BodType.Pas
          ? 'pas'
          : fallbackBod.alert
            ? 'conventie'
            : 'natuurlijk',
      regelNaam: fallbackBod.type === BodType.Pas ? 'Pas' : 'Natuurlijk / Fallback bod',
      systeemId: jsonSysteem?.id ?? legacySysteem?.id,
      systeemNaam: jsonSysteem?.naam ?? legacySysteem?.naam,
      beschrijving: fallbackBod.uitleg ?? 'Bepaald via kiesBieding fallback',
      niveau: 1,
    },
    alert: fallbackBod.alert,
    uitleg: fallbackBod.uitleg,
  };

  return {
    bod: fallbackBod,
    analyse: fallbackAnalyse,
  };
}

export {
  ALLE_STAYMAN_REGELS,
  STAYMAN_VRAAGBOD_REGEL,
  STAYMAN_OPENER_ANTWOORD_REGELS,
  ALLE_JACOBY_REGELS,
  JACOBY_TRANSFER_VRAAGBOD_REGELS,
  JACOBY_OPENER_ACCEPT_REGELS,
  ALLE_VOLGBOD_REGELS,
  FAMILIE_VOLGBODEN,
  ALLE_PREEMPT_REGELS,
  FAMILIE_PREEMPTS,
  FAMILIE_INFORMATIEDOUBLET,
  ALLE_MODULAIRE_CONVENTIES,
  STAYMAN_CONVENTIE,
  JACOBY_CONVENTIE,
  INFORMATIEDOUBLET_CONVENTIE,
  evalueerModulaireConventies,
  bepaalKwetsbaarheidSituatie,
  berekenAgressieModifier,
  bepaalPreemptOpening,
  wetVanTotaleSlagenNiveau,
};

