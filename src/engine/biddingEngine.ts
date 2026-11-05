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
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import {
  evaluerenHand,
  berekenHcp,
  berekenZarPunten,
  berekenKleurlengtes,
} from './evaluator';

export interface NatuurlijkBiedOpties {
  minHcpVoorOpening?: number;
  minZarVoorOpening?: number;
  saMinHcp?: number;
  saMaxHcp?: number;
  vierKaartHoog?: boolean;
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
  opties?: NatuurlijkBiedOpties
): Bieding {
  if (!kanOpenen(hand, opties)) {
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

  // Bepaal wie partner, LHO en RHO zijn
  let partnerCall: Bieding | undefined;
  let rhoCall: Bieding | undefined;
  let lhoCall: Bieding | undefined;

  const heeftExplicieteBieders = biedingen.some((b) => 'bieder' in b);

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

    const calls = biedingen as BiedCall[];
    const partnerCalls = calls.filter((c) => c.bieder === partner);
    const rhoCalls = calls.filter((c) => c.bieder === rho);
    const lhoCalls = calls.filter((c) => c.bieder === lho);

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
      const calls = biedingen as BiedCall[];
      const opener = calls[openIndex].bieder;
      const speler = opties.speler;
      const partner =
        speler === 'north' ? 'south' : speler === 'south' ? 'north' : speler === 'east' ? 'west' : 'east';

      if (opener === partner) {
        // Partner opende: heeft tegenstander tussengeboden?
        const tegenstanderBod = calls.slice(openIndex + 1).some((c) => isEchtBod(c) && c.bieder !== speler && c.bieder !== partner);
        if (tegenstanderBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = calls.slice(openIndex + 1).some((c) => c.bieder === speler);
          ronde = selfGeantwoord ? 'herbieding' : 'eerste_antwoord';
        }
      } else if (opener === speler) {
        ronde = 'herbieding';
      } else {
        // Tegenstander opende
        const partnerBod = calls.slice(openIndex + 1).some((c) => isEchtBod(c) && c.bieder === partner);
        if (partnerBod) {
          ronde = 'competitief';
        } else {
          const selfGeantwoord = calls.slice(openIndex + 1).some((c) => c.bieder === speler);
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
    kwetsbaarheid: parsedKwetsbaarheid,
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
 * Sessie 52: Pre-gedefinieerde Biedsystemen (Niveau 3) en Conventiefamilies (Niveau 2).
 */

export const FAMILIE_1SA_ANTWOORDEN: ConventieFamilie = {
  id: '1sa_antwoorden',
  naam: '1SA-Behandeling',
  beschrijving: 'Stayman 2♣ en Jacoby Transfers over partner’s 1SA opening',
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: [
    {
      id: 'stayman_2c',
      naam: 'Stayman 2♣',
      beschrijving: 'Vraagt naar een 4-kaart hoog na partner 1SA opening',
      prioriteit: 100,
      voorwaarden: {
        ronde: 'eerste_antwoord',
        minHcp: 8,
        minVierkaartenHoog: 1,
        partnerBod: {
          niveau: 1,
          kleur: BiedKleur.SansAtout,
          type: BodType.Bod,
        },
      },
      bod: {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      },
      alert: true,
      uitleg: 'Stayman, vraagt naar een 4-kaart hoog',
    },
    {
      id: 'jacoby_transfer_harten',
      naam: 'Jacoby Transfer 2♦ (naar ♥)',
      beschrijving: 'Toont een 5+ kaart Harten na partner 1SA opening',
      prioriteit: 95,
      voorwaarden: {
        ronde: 'eerste_antwoord',
        partnerBod: {
          niveau: 1,
          kleur: BiedKleur.SansAtout,
          type: BodType.Bod,
        },
        minKleurlengtes: { [CardsKleur.Harten]: 5 },
      },
      bod: {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      },
      alert: true,
      uitleg: 'Jacoby Transfer naar Harten',
    },
    {
      id: 'jacoby_transfer_schoppen',
      naam: 'Jacoby Transfer 2♥ (naar ♠)',
      beschrijving: 'Toont een 5+ kaart Schoppen na partner 1SA opening',
      prioriteit: 95,
      voorwaarden: {
        ronde: 'eerste_antwoord',
        partnerBod: {
          niveau: 1,
          kleur: BiedKleur.SansAtout,
          type: BodType.Bod,
        },
        minKleurlengtes: { [CardsKleur.Schoppen]: 5 },
      },
      bod: {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      },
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
      },
      bod: {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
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
      },
      bod: {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: true,
      },
      alert: true,
      uitleg: 'Muiderberg 2♠: 5♠ en een 4+ minor, 6-10 HCP',
    },
  ],
};

export const FAMILIE_SLEMCONVENTIES: ConventieFamilie = {
  id: 'slemconventies',
  naam: 'Slemconventies (RKC Blackwood)',
  beschrijving: '4SA RKC Blackwood voor azen- en troefheer-controle',
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [
    {
      id: 'rkc_blackwood_4sa',
      naam: 'RKC Blackwood 4SA',
      beschrijving: 'Azen-vraagbod na bewezen fit',
      prioriteit: 120,
      voorwaarden: {
        ronde: 'herbieding',
        minHcp: 14,
        partnerBod: {
          type: BodType.Bod,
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
    FAMILIE_SLEMCONVENTIES,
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
    FAMILIE_SLEMCONVENTIES,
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
    FAMILIE_SLEMCONVENTIES,
  ],
};

export const BESCHIKBARE_BIEDSYSTEMEN: BiedSysteemDefinitie[] = [
  STANDAARD_BIEDERMEIJER_ROOD,
  STANDAARD_SAYC,
  STANDAARD_ACOL,
];

let actiefBiedSysteem: BiedSysteemDefinitie = STANDAARD_BIEDERMEIJER_ROOD;

export function getActiefBiedSysteem(): BiedSysteemDefinitie {
  return actiefBiedSysteem;
}

export function setActiefBiedSysteem(systeem: BiedSysteemDefinitie): void {
  actiefBiedSysteem = systeem;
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
 * Evalueert of een hand en de huidige BiedContext voldoen aan de voorwaarden van een EnkeleBiedRegel.
 */
export function evalueerRegel(
  regel: EnkeleBiedRegel,
  hand: Hand,
  context: BiedContext
): boolean {
  const v = regel.voorwaarden;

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
  }

  // Tegenstander bod check
  if (v.tegenstanderBod) {
    const rho = context.laatsteBiedingTegenstander;
    if (!rho) return false;
    if (v.tegenstanderBod.type !== undefined && rho.type !== v.tegenstanderBod.type) return false;
    if (v.tegenstanderBod.niveau !== undefined && rho.niveau !== v.tegenstanderBod.niveau) return false;
    if (v.tegenstanderBod.kleur !== undefined && rho.kleur !== v.tegenstanderBod.kleur) return false;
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
  return {
    ...winnaar.bod,
    alert: winnaar.alert ?? winnaar.bod.alert,
  };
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

  // 1. Evalueer actieve conventiefamilies
  const conventieBod = evalueerBiedSysteem(hand, context, effectiefSysteem);
  if (conventieBod) {
    return conventieBod;
  }

  // 2. Natuurlijke biedlogica fallback
  const fase = context.ronde ?? context.fase ?? 'opening';

  if (fase === 'opening') {
    return bepaalNatuurlijkeOpening(hand, actieveParameters);
  }

  if (fase === 'eerste_antwoord') {
    if (context.laatsteBiedingPartner) {
      return bepaalAntwoordOpOpening(hand, context.laatsteBiedingPartner, actieveParameters);
    }
    return bepaalNatuurlijkeOpening(hand, actieveParameters);
  }

  if (kanOpenen(hand, actieveParameters)) {
    return bepaalNatuurlijkeOpening(hand, actieveParameters);
  }

  return { type: BodType.Pas };
}

