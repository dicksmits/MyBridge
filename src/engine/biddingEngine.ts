import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedCall,
  type BiedContext,
  type BiedFase,
  type PartijKwetsbaarheid,
  type Speler,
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
 * Bepaalt automatisch het volgende bod voor een hand op basis van de actuele BiedContext.
 *
 * - Bij 'opening': bepaalt de natuurlijke opening (of Pas conform Law 18A).
 * - Bij 'eerste_antwoord': bepaalt het antwoord op de opening van partner.
 * - Bij overige rondes ('volgbod', 'herbieding', 'competitief'):
 *   valt terug op Law 18A (Pas) of natuurlijke openingsregels indien openingskracht aanwezig is.
 */
export function kiesBieding(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties
): Bieding {
  const fase = context.ronde ?? context.fase ?? 'opening';

  if (fase === 'opening') {
    return bepaalNatuurlijkeOpening(hand, opties);
  }

  if (fase === 'eerste_antwoord') {
    if (context.laatsteBiedingPartner) {
      return bepaalAntwoordOpOpening(hand, context.laatsteBiedingPartner, opties);
    }
    return bepaalNatuurlijkeOpening(hand, opties);
  }

  if (kanOpenen(hand, opties)) {
    return bepaalNatuurlijkeOpening(hand, opties);
  }

  return { type: BodType.Pas };
}
