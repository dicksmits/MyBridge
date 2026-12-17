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
import { resolveBiedTekst, type BiedFamilie, type BiedSysteem } from './biddingSchema';
import { haalActieveTaalOp, type OndersteundeTaal } from '../i18n';
import { checkBiedLegaliteit } from './bidding';
import type { ConventionDefinition } from '../types/customConventions';
import { evaluateCustomConventions } from './customConventionsEvaluator';
import type { RobotBiedAgressiviteit } from './ai/robotGedrag';
import {
  bepaalBiederRol,
  bepaalBiedingMetJSON,
  bepaalVastgesteldeTroef,
  formatBiedverloop,
  heeftStopperInKleur,
  isFamilieActiefVoorSysteem,
  voegSysteemRegelsSamen,
} from './jsonBiddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  DEFAULT_BIDDING_SYSTEM_ID,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../data/bidding';

export { DEFAULT_BIDDING_SYSTEM_ID };
import { userBiddingSystemStore } from '../storage/userBiddingSystemStore';
import {
  evaluerenHand,
  berekenHcp,
  berekenZarPunten,
  berekenKleurlengtes,
} from './evaluator';
export function bepaalKwetsbaarheidSituatie(
  kwetsv?: PartijKwetsbaarheid | Vulnerability,
  speler?: Speler
): PartijKwetsbaarheid {
  if (!kwetsv) return { wij: false, zij: false };
  if (typeof kwetsv === 'object' && 'wij' in kwetsv) return kwetsv;
  const v = kwetsv as Vulnerability;
  const isNs = speler === 'north' || speler === 'south';
  if (v === 'All') return { wij: true, zij: true };
  if (v === 'None') return { wij: false, zij: false };
  if (v === 'NS') return { wij: isNs, zij: !isNs };
  if (v === 'EW') return { wij: !isNs, zij: isNs };
  return { wij: false, zij: false };
}

export function berekenAgressieModifier(kwetsbaarheid?: PartijKwetsbaarheid): number {
  if (!kwetsbaarheid) return 0;
  if (kwetsbaarheid.wij && !kwetsbaarheid.zij) return 1;
  if (!kwetsbaarheid.wij && kwetsbaarheid.zij) return -2;
  return 0;
}

export function wetVanTotaleSlagenNiveau(totaleTroeven: number): number {
  if (totaleTroeven <= 7) return 1;
  if (totaleTroeven <= 9) return 2;
  if (totaleTroeven <= 11) return 3;
  return 4;
}

export function bepaalPreemptOpening(
  hand: Hand,
  kwetsbaarheid?: PartijKwetsbaarheid | Vulnerability
): Bieding | undefined {
  const hcp = berekenHcp(hand);
  const parsedKwets = bepaalKwetsbaarheidSituatie(kwetsbaarheid);
  const modifier = berekenAgressieModifier(parsedKwets);
  const minHcp = Math.max(5, 6 + modifier);
  const maxHcp = 10 + Math.max(0, modifier);
  if (hcp < minHcp || hcp > maxHcp) return undefined;

  const lengtes = berekenKleurlengtes(hand);
  const entries: [CardsKleur, BiedKleur, number][] = [
    [CardsKleur.Schoppen, BiedKleur.Schoppen, 3],
    [CardsKleur.Harten, BiedKleur.Harten, 3],
    [CardsKleur.Ruiten, BiedKleur.Ruiten, 3],
    [CardsKleur.Klaveren, BiedKleur.Klaveren, 3],
  ];

  for (const [cardsKlr, biedKlr, niveau] of entries) {
    const l = lengtes[cardsKlr] ?? 0;
    if (l >= 7) {
      const heeftVierkaartAndereHoog =
        (cardsKlr !== CardsKleur.Schoppen && (lengtes[CardsKleur.Schoppen] ?? 0) >= 4) ||
        (cardsKlr !== CardsKleur.Harten && (lengtes[CardsKleur.Harten] ?? 0) >= 4);
      if (heeftVierkaartAndereHoog) {
        continue;
      }
      return {
        type: BodType.Bod,
        niveau,
        kleur: biedKlr,
      };
    }
  }

  return undefined;
}


export interface NatuurlijkBiedOpties {
  minHcpVoorOpening?: number;
  minZarVoorOpening?: number;
  saMinHcp?: number;
  saMaxHcp?: number;
  vierKaartHoog?: boolean;
  useGerber?: boolean;
  customConventions?: readonly ConventionDefinition[];
  negeerActieveCustomConventions?: boolean;
  biedAgressiviteit?: RobotBiedAgressiviteit;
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
 * Metadata-definities voor ConventieFamilies (Niveau 2) in het 3-laags biedsysteem (volledig JSON-backed).
 */

export const FAMILIE_1SA_ANTWOORDEN: ConventieFamilie = {
  id: '1sa_antwoorden',
  naam: {
    nl: '1SA-Behandeling',
    en: '1NT Responses',
    fr: 'Réponses à 1SA',
  },
  beschrijving: {
    nl: 'Stayman 2♣ en Jacoby Transfers over partner’s 1SA opening',
    en: 'Stayman 2♣ and Jacoby Transfers over partner’s 1NT opening',
    fr: 'Stayman 2♣ et Texas Transferts sur l’ouverture de 1SA du partenaire',
  },
  categorie: 'sa_antwoorden',
  ingeschakeld: true,
  regels: [
    {
      id: 'stayman-2c',
      naam: {
        nl: 'Stayman 2♣',
        en: 'Stayman 2♣',
        fr: 'Stayman 2♣',
      },
      beschrijving: {
        nl: 'Vraagt naar een 4-kaart hoog na partner 1SA opening (8+ HCP)',
        en: 'Asks for a 4-card major after partner 1NT opening (8+ HCP)',
        fr: 'Demande une majeure 4ème après l’ouverture de 1SA du partenaire (8+ H)',
      },
      prioriteit: 90,
      voorwaarden: { minHcp: 8, minVierkaartenHoog: 1 },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
      alert: true,
      uitleg: {
        nl: 'Stayman 2♣: vraagt naar een 4-kaart hoog',
        en: 'Stayman 2♣: asks for a 4-card major',
        fr: 'Stayman 2♣ : demande une majeure 4ème',
      },
    },
    {
      id: 'jacoby-2d-harten',
      naam: {
        nl: 'Jacoby Transfer 2♦ (→ ♥)',
        en: 'Jacoby Transfer 2♦ (→ ♥)',
        fr: 'Texas Transfert 2♦ (→ ♥)',
      },
      beschrijving: {
        nl: 'Transfer naar 2♥ met 5+ Harten na partner 1SA opening',
        en: 'Transfer to 2♥ with 5+ Hearts after partner 1NT opening',
        fr: 'Transfert vers 2♥ avec 5+ Cœurs après l’ouverture de 1SA',
      },
      prioriteit: 88,
      voorwaarden: { minKleurlengtes: { harten: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true },
      alert: true,
      uitleg: {
        nl: 'Jacoby Transfer naar Harten',
        en: 'Jacoby Transfer to Hearts',
        fr: 'Texas Transfert vers les Cœurs',
      },
    },
    {
      id: 'jacoby-2h-schoppen',
      naam: {
        nl: 'Jacoby Transfer 2♥ (→ ♠)',
        en: 'Jacoby Transfer 2♥ (→ ♠)',
        fr: 'Texas Transfert 2♥ (→ ♠)',
      },
      beschrijving: {
        nl: 'Transfer naar 2♠ met 5+ Schoppen na partner 1SA opening',
        en: 'Transfer to 2♠ with 5+ Spades after partner 1NT opening',
        fr: 'Transfert vers 2♠ avec 5+ Piques après l’ouverture de 1SA',
      },
      prioriteit: 88,
      voorwaarden: { minKleurlengtes: { schoppen: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
      alert: true,
      uitleg: {
        nl: 'Jacoby Transfer naar Schoppen',
        en: 'Jacoby Transfer to Spades',
        fr: 'Texas Transfert vers les Piques',
      },
    },
  ],
};

export const FAMILIE_TWEEKLEUREN: ConventieFamilie = {
  id: 'tweekleuren',
  naam: {
    nl: 'Tweekleurenpakket (Muiderberg)',
    en: 'Two-Suited Openings (Muiderberg)',
    fr: 'Ouvertures Bicolores (Muiderberg)',
  },
  beschrijving: {
    nl: 'Muiderberg 2-openingen (5-kaart hoog + 4+ minor, 6-10 HCP)',
    en: 'Muiderberg 2-openings (5-card major + 4+ minor, 6-10 HCP)',
    fr: 'Ouvertures de 2 Muiderberg (majeure 5ème + mineure 4ème+, 6-10 H)',
  },
  categorie: 'tweekleuren',
  ingeschakeld: true,
  regels: [],
};

export const FAMILIE_DONT: ConventieFamilie = {
  id: 'dont',
  naam: {
    nl: 'DONT (Verdediging tegen 1SA)',
    en: 'DONT (Defense vs 1NT)',
    fr: 'DONT (Défense contre 1SA)',
  },
  beschrijving: {
    nl: 'Disturb Opponents Notrump: Doublet (6+ één kleur), 2♣/2♦/2♥ (tweekleuren), 2♠ (6+ ♠)',
    en: 'Disturb Opponents Notrump: Double (6+ single suit), 2♣/2♦/2♥ (two-suiters), 2♠ (6+ ♠)',
    fr: 'Disturb Opponents Notrump : Contre (monocolore 6+), 2♣/2♦/2♥ (bicolores), 2♠ (6+ ♠)',
  },
  categorie: 'verdediging',
  ingeschakeld: false,
  regels: [
    {
      id: 'dont-doublet',
      naam: {
        nl: 'DONT Doublet (éénkleurspakket)',
        en: 'DONT Double (single-suited)',
        fr: 'DONT Contre (monocolore)',
      },
      beschrijving: {
        nl: '6+ kaart in één kleur na 1SA opening van tegenpartij',
        en: '6+ card in a single suit over opponent 1NT opening',
        fr: 'Couleur 6ème+ sur ouverture adverse de 1SA',
      },
      prioriteit: 90,
      voorwaarden: { minHcp: 8 },
      bod: { type: BodType.Double, alert: true },
      alert: true,
      uitleg: {
        nl: 'DONT Doublet: 6+ kaart éénkleurspakket, verplicht 2♣ relais van partner',
        en: 'DONT Double: 6+ single-suited hand, partner relays 2♣',
        fr: 'DONT Contre : monocolore 6+, relais obligatoire à 2♣ du partenaire',
      },
    },
    {
      id: 'dont-2c',
      naam: {
        nl: 'DONT 2♣ (♣ + hogere kleur)',
        en: 'DONT 2♣ (♣ + higher suit)',
        fr: 'DONT 2♣ (♣ + couleur supérieure)',
      },
      beschrijving: {
        nl: 'Minimaal 5♣ en 4+ in een hogere kleur tegen 1SA',
        en: 'At least 5♣ and 4+ in a higher suit vs 1NT',
        fr: 'Au moins 5♣ et 4+ dans une couleur supérieure contre 1SA',
      },
      prioriteit: 94,
      voorwaarden: { minHcp: 8, minKleurlengtes: { klaveren: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
      alert: true,
      uitleg: {
        nl: 'DONT 2♣: Klaveren + hogere kleur (minstens 5-4)',
        en: 'DONT 2♣: Clubs + higher suit (at least 5-4)',
        fr: 'DONT 2♣ : Trèfles + couleur supérieure (au moins 5-4)',
      },
    },
    {
      id: 'dont-2d',
      naam: {
        nl: 'DONT 2♦ (♦ + hoge kleur)',
        en: 'DONT 2♦ (♦ + major suit)',
        fr: 'DONT 2♦ (♦ + majeure)',
      },
      beschrijving: {
        nl: 'Minimaal 5♦ en 4+ ♥/♠ tegen 1SA',
        en: 'At least 5♦ and 4+ ♥/♠ vs 1NT',
        fr: 'Au moins 5♦ et 4+ ♥/♠ contre 1SA',
      },
      prioriteit: 95,
      voorwaarden: { minHcp: 8, minKleurlengtes: { ruiten: 5 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true },
      alert: true,
      uitleg: {
        nl: 'DONT 2♦: Ruiten + hoge kleur (minstens 5-4)',
        en: 'DONT 2♦: Diamonds + major suit (at least 5-4)',
        fr: 'DONT 2♦ : Carreaux + majeure (au moins 5-4)',
      },
    },
    {
      id: 'dont-2h',
      naam: {
        nl: 'DONT 2♥ (♥ + ♠)',
        en: 'DONT 2♥ (♥ + ♠)',
        fr: 'DONT 2♥ (♥ + ♠)',
      },
      beschrijving: {
        nl: 'Minimaal 5♥ en 4+ ♠ tegen 1SA',
        en: 'At least 5♥ and 4+ ♠ vs 1NT',
        fr: 'Au moins 5♥ et 4+ ♠ contre 1SA',
      },
      prioriteit: 96,
      voorwaarden: { minHcp: 8, minKleurlengtes: { harten: 5, schoppen: 4 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
      alert: true,
      uitleg: {
        nl: 'DONT 2♥: Beide hoge kleuren (5♥ + 4+ ♠)',
        en: 'DONT 2♥: Both majors (5♥ + 4+ ♠)',
        fr: 'DONT 2♥ : Les deux majeures (5♥ + 4+ ♠)',
      },
    },
    {
      id: 'dont-2s',
      naam: {
        nl: 'DONT 2♠ (6+ ♠)',
        en: 'DONT 2♠ (6+ ♠)',
        fr: 'DONT 2♠ (6+ ♠)',
      },
      beschrijving: {
        nl: 'Natuurlijke 6+ kaart schoppen tegen 1SA',
        en: 'Natural 6+ spades vs 1NT',
        fr: 'Naturel 6+ piques contre 1SA',
      },
      prioriteit: 93,
      voorwaarden: { minHcp: 8, minKleurlengtes: { schoppen: 6 } },
      bod: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, alert: true },
      alert: true,
      uitleg: {
        nl: 'DONT 2♠: 6+ kaart schoppen',
        en: 'DONT 2♠: 6+ spades',
        fr: 'DONT 2♠ : 6+ piques',
      },
    },
  ],
};

const FAMILIE_PREEMPTS_META: ConventieFamilie = {
  id: 'preempts',
  naam: {
    nl: 'Zwakke Twee & 3-Niveau Speropeningen',
    en: 'Weak Two & 3-Level Preempts',
    fr: 'Deux Faibles & Barrages au Palier de 3',
  },
  beschrijving: {
    nl: 'Zwakke 2-openingen (6-kaart) en 3-niveau speropeningen (7-kaart)',
    en: 'Weak 2-openings (6-card) and 3-level preempts (7-card)',
    fr: 'Ouvertures de 2 faibles (6 cartes) et barrages au palier de 3 (7 cartes)',
  },
  categorie: 'openingen',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_VOLGBODEN_META: ConventieFamilie = {
  id: 'volgboden',
  naam: {
    nl: 'Kleurvolgbiedingen',
    en: 'Suit Overcalls',
    fr: 'Interventions en Couleur',
  },
  beschrijving: {
    nl: 'Eenvoudige en sprong-kleurvolgbiedingen conform Regel van 2 en 3',
    en: 'Simple and jump suit overcalls per Rule of 2 and 3',
    fr: 'Interventions simples et à saut selon la Règle de 2 et 3',
  },
  categorie: 'volgboden',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_INFODOUBLET_META: ConventieFamilie = {
  id: 'informatiedoublet',
  naam: {
    nl: 'Informatiedoublet (Take-out)',
    en: 'Take-out Double',
    fr: 'Contre d’Appel',
  },
  beschrijving: {
    nl: 'Take-out doublet na 1-kleuropening en reacties van partner',
    en: 'Take-out double after 1-level opening and partner responses',
    fr: 'Contre d’appel sur ouverture au palier de 1 et réponses du partenaire',
  },
  categorie: 'volgboden',
  ingeschakeld: true,
  regels: [],
};

const FAMILIE_SLEM_META: ConventieFamilie = {
  id: 'slemconventies',
  naam: {
    nl: 'Blackwood / RKC 1430 & Slembieden',
    en: 'Blackwood / RKC 1430 & Slam Bidding',
    fr: 'Blackwood / RKC 1430 & Enchères de Chelem',
  },
  beschrijving: {
    nl: '4SA azenvraag, 5SA Herenvraag en Gemengde Cuebids',
    en: '4NT Ace inquiry, 5NT King inquiry and Mixed Cuebids',
    fr: '4SA demande d’As, 5SA demande de Rois et Contrôles Mixtes',
  },
  categorie: 'slemconventies',
  ingeschakeld: true,
  regels: [],
};

export const STANDAARD_BIEDERMEIJER_ROOD: BiedSysteemDefinitie = {
  id: 'biedermeijer_rood',
  naam: {
    nl: 'Biedermeijer Rood',
    en: 'Biedermeijer Red',
    fr: 'Biedermeijer Rouge',
  },
  beschrijving: {
    nl: 'Standaard Nederlands biedsysteem met 5-kaart hoog en een sterke 1SA (15-17 HCP)',
    en: 'Standard Dutch bidding system with 5-card majors and a strong 1NT (15-17 HCP)',
    fr: 'Système standard néerlandais avec majeures 5èmes et un 1SA fort (15-17 H)',
  },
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
  naam: {
    nl: 'Standard American (SAYC)',
    en: 'Standard American (SAYC)',
    fr: 'Standard American (SAYC)',
  },
  beschrijving: {
    nl: 'Internationaal Amerikaans standaardsysteem met 5-kaart hoog en 15-17 1SA',
    en: 'International American standard system with 5-card majors and 15-17 1NT',
    fr: 'Système standard américain avec majeures 5èmes et 1SA 15-17',
  },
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
  naam: {
    nl: 'Acol',
    en: 'Acol',
    fr: 'Acol',
  },
  beschrijving: {
    nl: 'Brits Acol-systeem met 4-kaart hoog en een zwakke 1SA (12-14 HCP)',
    en: 'British Acol system with 4-card majors and a weak 1NT (12-14 HCP)',
    fr: 'Système britannique Acol avec majeures 4èmes et 1SA faible (12-14 H)',
  },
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
    } else if (
      fam.id === 'zwakke-twee' ||
      fam.id === 'zwakke-twee-5-6-ogust' ||
      fam.id === 'multi-2d'
    ) {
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
        !actieveFamilies['zwakke-twee-5-6-ogust'] &&
        !actieveFamilies['multi-2d']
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
      fam.id === 'ghestem' ||
      fam.id === 'verdediging-multi-muiderberg' ||
      fam.id === 'truscott-jordan-2sa' ||
      fam.id === 'landy' ||
      fam.id === 'cappelletti' ||
      fam.id === 'drury' ||
      fam.id === 'transfer-walsh-1c' ||
      fam.id === 'twee-over-een-gf' ||
      fam.id === 'sef-sterke-opening' ||
      fam.id === 'roudi' ||
      fam.id === 'derde-kleur-forcing' ||
      fam.id === 'benji-2c-2d' ||
      fam.id === 'sterke-2d-relais'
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

const STANDAARD_DEFAULT_JSON: BiedSysteem =
  INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === DEFAULT_BIDDING_SYSTEM_ID) ??
  INGEBOUWDE_JSON_SYSTEMEN[0];

let actiefBiedSysteem: BiedSysteemDefinitie = STANDAARD_BIEDERMEIJER_ROOD;

let actiefSysteemIdNZ = DEFAULT_BIDDING_SYSTEM_ID;
let actiefSysteemIdOW = DEFAULT_BIDDING_SYSTEM_ID;
let actiefInlineJsonSysteem: BiedSysteem | null = null;
let actieveCustomConventions: ConventionDefinition[] = [];

export function getActieveCustomConventions(): readonly ConventionDefinition[] {
  return [...actieveCustomConventions];
}

export function setActieveCustomConventions(
  conventions: readonly ConventionDefinition[]
): void {
  actieveCustomConventions = [...conventions];
}

const gevalideerdIngebouwdSysteemCache = new Map<string, BiedSysteem>();
const gevalideerdGebruikersSysteemCache = new Map<
  string,
  { fingerprint: string; systeem: BiedSysteem }
>();

userBiddingSystemStore.registreerWijzigingsListener(() => {
  gevalideerdGebruikersSysteemCache.clear();
});

function laadEnValideerSysteemOpId(systeemId: string): BiedSysteem {
  const id = LEGACY_NAAR_JSON_SYSTEEM_ID[systeemId] ?? systeemId;
  const gecachtIngebouwd = gevalideerdIngebouwdSysteemCache.get(id);
  if (gecachtIngebouwd) {
    return gecachtIngebouwd;
  }

  const gevonden = userBiddingSystemStore.haalSysteemOp(id);
  if (!gevonden) {
    return STANDAARD_DEFAULT_JSON;
  }

  if (gevonden.ingebouwd === true && gevonden.isReadOnly === true) {
    const { validatie } = resolveBiedSysteemRegels(gevonden);
    const resultaat = validatie.isGeldig ? gevonden : STANDAARD_DEFAULT_JSON;
    gevalideerdIngebouwdSysteemCache.set(id, resultaat);
    return resultaat;
  }

  const fingerprint = JSON.stringify(gevonden);
  const gecachtGebruiker = gevalideerdGebruikersSysteemCache.get(id);
  if (gecachtGebruiker && gecachtGebruiker.fingerprint === fingerprint) {
    return gecachtGebruiker.systeem;
  }

  const { validatie } = resolveBiedSysteemRegels(gevonden);
  const resultaat = validatie.isGeldig ? gevonden : STANDAARD_DEFAULT_JSON;
  gevalideerdGebruikersSysteemCache.set(id, { fingerprint, systeem: resultaat });
  return resultaat;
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
  systeem?: string | BiedSysteemDefinitie | BiedSysteem,
  taal: OndersteundeTaal = haalActieveTaalOp()
): {
  regelId: string;
  regelNaam: string;
  familieId: string;
  familieNaam: string;
  systeemId: string;
  systeemNaam: string;
  beschrijving: string;
  uitleg?: string;
  alert?: boolean;
} | null {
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
      const regelNaam = resolveBiedTekst(kandidaat.regel.naam, taal);
      const uitleg =
        resolveBiedTekst(
          kandidaat.regel.uitleg ?? (kandidaat.regel as any).alertUitleg ?? kandidaat.regel.beschrijving,
          taal
        ) || regelNaam;
      return {
        regelId: kandidaat.regel.id,
        regelNaam,
        familieId: kandidaat.regel.familieId,
        familieNaam: familie ? resolveBiedTekst(familie.naam, taal) : kandidaat.regel.familieId,
        systeemId: jsonSysteem.id,
        systeemNaam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam, taal),
        beschrijving: resolveBiedTekst(kandidaat.regel.beschrijving, taal) || regelNaam,
        uitleg,
        alert: kandidaat.regel.alert,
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

  const legalContext: BiedContext = {
    ...context,
    isAanBod: context.isAanBod ?? true,
  };

  // Sessie 378 — Modulaire Eigen Conventies via JSON krijgen voorrang boven de standaard biedengine
  const alleCustomConventions: ConventionDefinition[] = opties?.negeerActieveCustomConventions
    ? [...(opties.customConventions ?? [])]
    : [
        ...(opties?.customConventions ?? []),
        ...(jsonSysteem.customConventions ?? []),
        ...actieveCustomConventions,
      ];
  if (alleCustomConventions.length > 0) {
    const customMatch = evaluateCustomConventions(
      alleCustomConventions,
      hand,
      legalContext
    );
    if (customMatch) {
      const systeemNaam = resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam);
      const customAnalyse: BiedAnalyse = {
        speler: spelerNaam,
        hand: [...hand],
        beoordeling,
        herkomst: {
          type: customMatch.bid.type === BodType.Pas ? 'pas' : 'conventie',
          regelId: customMatch.ruleId,
          regelNaam: customMatch.ruleName,
          familieId: customMatch.conventionId,
          familieNaam: customMatch.conventionName,
          systeemId: jsonSysteem.id,
          systeemNaam,
          beschrijving: `Eigen conventie "${customMatch.conventionName}" (${customMatch.ruleName}) gematcht met prioriteit ${customMatch.conventionPriority}.`,
          niveau: 1,
        },
        alert: customMatch.alert,
        uitleg: customMatch.explanation,
      };
      const bodMetAnalyse: Bieding = {
        ...customMatch.bid,
        alert: customMatch.alert,
        uitleg: customMatch.explanation,
        analyse: customAnalyse,
      };
      return {
        bod: bodMetAnalyse,
        analyse: customAnalyse,
      };
    }
  }

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(jsonSysteem.customFamilies ?? []),
  ];

  const jsonRes = bepaalBiedingMetJSON(
    jsonSysteem,
    ALLE_BASIS_REGELS,
    alleFamilies,
    context,
    hand,
    opties?.biedAgressiviteit !== undefined
      ? { biedAgressiviteit: opties.biedAgressiviteit }
      : undefined
  );

  for (const kandidaat of jsonRes.kandidaatRegels) {
    const regel = kandidaat.regel;
    const regelNaam = resolveBiedTekst(regel.naam);
    const uitlegTekst =
      resolveBiedTekst(regel.uitleg ?? (regel as any).alertUitleg ?? regel.beschrijving) || regelNaam;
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
    const systeemNaam = resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam);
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
        systeemNaam,
        beschrijving: `Regel "${regelNaam}" (${regel.id}) gematcht met prioriteit ${kandidaat.score} in ${systeemNaam}.`,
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

  // Structureel Forcing-vangnet: pas nooit op een forcing bod van partner zonder tussenbod van RHO
  const vangnetRes = bepaalForcingVangnetBieding(
    hand,
    beoordeling,
    legalContext,
    jsonSysteem,
    alleFamilies,
    spelerNaam
  );
  if (vangnetRes) {
    return vangnetRes;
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
      systeemNaam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam),
      beschrijving: `Geen matchende legale regel in ${resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam)}; speler past conform WBF Law 18A.`,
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

const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | null> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: null,
};

const CARDS_NAAR_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

function bepaalPartnerForcingStatus(
  context: BiedContext,
  jsonSysteem: BiedSysteem,
  alleFamilies: BiedFamilie[]
): 'forcing-1-ronde' | 'manche-forcing' | null {
  const verloop = context.biedverloop ?? [];
  if (verloop.length < 2) return null;

  const rhoBod = verloop[verloop.length - 1];
  const partnerBod = verloop[verloop.length - 2];
  if (!rhoBod || rhoBod.type !== BodType.Pas) return null;
  if (!partnerBod || partnerBod.type === BodType.Pas) return null;

  const partnerRol = bepaalBiederRol(verloop, verloop.length - 2, context.speler);
  if (partnerRol !== 'partner' && partnerRol !== 'onbekend') return null;

  const { alleRegels } = voegSysteemRegelsSamen(jsonSysteem, ALLE_BASIS_REGELS);
  const disabledSet = new Set(jsonSysteem.disabledRuleIds ?? []);

  // 1. Direct via geannoteerde regelId op het bod van partner
  const partnerRegelId = partnerBod.analyse?.herkomst?.regelId;
  if (partnerRegelId) {
    const gevonden = alleRegels.find((r) => r.id === partnerRegelId);
    if (gevonden) {
      const f = gevonden.forcingStatus;
      if (f === 'forcing-1-ronde' || f === 'manche-forcing') {
        return f;
      }
      if (f === 'non-forcing' || f === 'inviterend') {
        return null;
      }
    }
  }

  // 2. Via patroon- en bod-match op het biedverloop vóór partners bod
  const eersteBodIdx = verloop.findIndex((b) => b.type === BodType.Bod);
  const eersteBod = eersteBodIdx !== -1 ? verloop[eersteBodIdx] : undefined;
  const openerRol =
    eersteBodIdx !== -1 ? bepaalBiederRol(verloop, eersteBodIdx, context.speler) : 'onbekend';
  const onsPaarOpende =
    openerRol === 'partner' ||
    openerRol === 'eigen' ||
    (openerRol === 'onbekend' && eersteBodIdx !== -1 && (verloop.length - eersteBodIdx) % 2 === 0);

  const verloopTotPartner = verloop.slice(0, verloop.length - 2);
  const verloopStr = formatBiedverloop(verloopTotPartner);
  const vastgesteldeTroef = bepaalVastgesteldeTroef(context);
  const matchendeRegels = alleRegels
    .filter((r) => {
      if (disabledSet.has(r.id)) return false;
      if (!isFamilieActiefVoorSysteem(jsonSysteem, r.familieId, alleFamilies)) return false;
      if (!onsPaarOpende && (r.biedFase === 'antwoord' || r.biedFase === 'herbieding')) {
        return false;
      }
      if (onsPaarOpende && r.biedFase === 'volgbod') {
        return false;
      }
      if (
        r.condities.troefKleur &&
        vastgesteldeTroef &&
        r.condities.troefKleur !== vastgesteldeTroef
      ) {
        return false;
      }
      const parsed = parseJsonBodNaarBieding(r.bod);
      if (!zijnBiedingenGelijk(parsed, partnerBod)) return false;
      const patroon = r.condities.biedverloopPatroon;
      if (!patroon) return false;
      try {
        return new RegExp(patroon).test(verloopStr);
      } catch {
        return false;
      }
    })
    .sort((a, b) => b.prioriteit - a.prioriteit);

  if (matchendeRegels.length > 0) {
    const topF = matchendeRegels[0].forcingStatus;
    if (topF === 'non-forcing' || topF === 'inviterend') {
      return null;
    }
    if (topF === 'forcing-1-ronde' || topF === 'manche-forcing') {
      return topF;
    }
  }
  for (const r of matchendeRegels) {
    const f = r.forcingStatus;
    if (f === 'forcing-1-ronde' || f === 'manche-forcing') {
      return f;
    }
  }

  // 3. Structurele bridge-forcingsituaties (wanneer we nog onder het mancheniveau zitten)
  if (partnerBod.type === BodType.Bod && partnerBod.niveau) {
    const isMancheOfHoger =
      partnerBod.niveau >= 6 ||
      ((partnerBod.kleur === BiedKleur.SansAtout || partnerBod.isSansAtout) &&
        partnerBod.niveau >= 3) ||
      ((partnerBod.kleur === BiedKleur.Harten || partnerBod.kleur === BiedKleur.Schoppen) &&
        partnerBod.niveau >= 4) ||
      ((partnerBod.kleur === BiedKleur.Klaveren || partnerBod.kleur === BiedKleur.Ruiten) &&
        partnerBod.niveau >= 5);

    // 3a. Sterke 2♣-opening of eerder manche-forcing bod door ons paar:
    // blijft manche-forcing zolang nog geen manche (3SA / 4♥ / 4♠ / 5♣ / 5♦) is bereikt
    const heeftEerderMancheForcing = verloop.some((b, idx) => {
      if (b.type !== BodType.Bod) return false;
      const rol = bepaalBiederRol(verloop, idx, context.speler);
      const vanOnsPaar =
        rol === 'partner' ||
        rol === 'eigen' ||
        (rol === 'onbekend' && (verloop.length - idx) % 2 === 0);
      if (!vanOnsPaar) return false;
      const rId = b.analyse?.herkomst?.regelId;
      if (!rId) return false;
      const r = alleRegels.find((reg) => reg.id === rId);
      return r?.forcingStatus === 'manche-forcing';
    });

    if (
      !isMancheOfHoger &&
      (heeftEerderMancheForcing ||
        (onsPaarOpende &&
          eersteBod?.type === BodType.Bod &&
          eersteBod.niveau === 2 &&
          eersteBod.kleur === BiedKleur.Klaveren))
    ) {
      return 'manche-forcing';
    }

    // 3b. Reverse of Jump Shift van openaar na 1-opening
    if (
      onsPaarOpende &&
      eersteBod?.type === BodType.Bod &&
      eersteBod.niveau === 1 &&
      eersteBod.kleur &&
      eersteBod.kleur !== BiedKleur.SansAtout &&
      partnerBod.kleur &&
      partnerBod.kleur !== BiedKleur.SansAtout &&
      partnerBod.kleur !== eersteBod.kleur &&
      !isMancheOfHoger
    ) {
      const openRang = KLEUR_RANG[eersteBod.kleur] ?? 0;
      const nieuwRang = KLEUR_RANG[partnerBod.kleur] ?? 0;
      if (partnerBod.niveau === 2 && nieuwRang > openRang) {
        return 'forcing-1-ronde';
      }
      if (partnerBod.niveau === 3) {
        return 'manche-forcing';
      }
    }

    // 3c. Vierde Kleur Forcing (FSF): 4e kleur op 2- of 3-niveau in ongestoord biedverloop
    // nadat ons paar reeds 3 verschillende kleuren heeft geboden (zonder SA)
    if (
      onsPaarOpende &&
      !isMancheOfHoger &&
      (partnerBod.niveau === 2 || partnerBod.niveau === 3) &&
      partnerBod.kleur &&
      partnerBod.kleur !== BiedKleur.SansAtout &&
      !partnerBod.isSansAtout &&
      isFamilieActiefVoorSysteem(jsonSysteem, 'vierde-kleur', alleFamilies)
    ) {
      const partnerBodIdx = verloop.length - 2;
      const eerdereWijKleuren = new Set<BiedKleur>();
      let heeftEerderSaOfTegenbod = false;
      for (let i = 0; i < partnerBodIdx; i++) {
        const b = verloop[i];
        if (b.type !== BodType.Bod || !b.kleur) continue;
        const rol = bepaalBiederRol(verloop, i, context.speler);
        const vanOnsPaar =
          rol === 'partner' ||
          rol === 'eigen' ||
          (rol === 'onbekend' && (verloop.length - i) % 2 === 0);
        if (!vanOnsPaar) {
          heeftEerderSaOfTegenbod = true;
          break;
        }
        if (b.kleur === BiedKleur.SansAtout || b.isSansAtout) {
          heeftEerderSaOfTegenbod = true;
          break;
        }
        eerdereWijKleuren.add(b.kleur);
      }
      if (
        !heeftEerderSaOfTegenbod &&
        eerdereWijKleuren.size === 3 &&
        !eerdereWijKleuren.has(partnerBod.kleur)
      ) {
        return 'manche-forcing';
      }
    }

    // 3d. Nieuwe kleur op 1- of 2-niveau door een ONGEPASTE antwoorder na eigen 1-kleuropening
    // (ook na vijandelijk tussenbod of informatiedoublet): altijd 1 ronde forcing (zonder sprong)
    if (
      openerRol === 'eigen' &&
      eersteBod?.type === BodType.Bod &&
      eersteBod.niveau === 1 &&
      eersteBod.kleur &&
      eersteBod.kleur !== BiedKleur.SansAtout &&
      !eersteBod.isSansAtout &&
      !isMancheOfHoger &&
      (partnerBod.niveau === 1 || partnerBod.niveau === 2) &&
      partnerBod.kleur &&
      partnerBod.kleur !== BiedKleur.SansAtout &&
      !partnerBod.isSansAtout &&
      partnerBod.kleur !== eersteBod.kleur
    ) {
      const partnerBodIdx = verloop.length - 2;
      const partnerHeeftEerderGebodenOfGepast = verloop
        .slice(0, partnerBodIdx)
        .some((_b, idx) => bepaalBiederRol(verloop, idx, context.speler) === 'partner');

      if (!partnerHeeftEerderGebodenOfGepast) {
        if (partnerBod.niveau === 1) {
          return 'forcing-1-ronde';
        }
        // Op 2-niveau: laagste legale niveau voor deze kleur (geen zwakke sprong) of cue-bid in vijandelijke kleur
        let vorigeContractBod: Bieding | undefined;
        for (let i = partnerBodIdx - 1; i >= 0; i--) {
          if (verloop[i].type === BodType.Bod) {
            vorigeContractBod = verloop[i];
            break;
          }
        }
        const vorigeNiveau = vorigeContractBod?.niveau ?? 1;
        const vorigeRang = vorigeContractBod?.kleur ? (KLEUR_RANG[vorigeContractBod.kleur] ?? 0) : 0;
        const nieuwRang = KLEUR_RANG[partnerBod.kleur] ?? 0;
        const minLegaalNiveau = nieuwRang > vorigeRang ? vorigeNiveau : vorigeNiveau + 1;
        if (partnerBod.niveau === minLegaalNiveau) {
          return 'forcing-1-ronde';
        }
      }
    }
  }

  return null;
}

function bepaalForcingVangnetBieding(
  hand: Hand,
  beoordeling: ReturnType<typeof evaluerenHand>,
  legalContext: BiedContext,
  jsonSysteem: BiedSysteem,
  alleFamilies: BiedFamilie[],
  spelerNaam: BiedAnalyse['speler']
): BiedBeslissingMetAnalyse | null {
  const forcingStatus = bepaalPartnerForcingStatus(legalContext, jsonSysteem, alleFamilies);
  if (!forcingStatus) return null;

  const verloop = legalContext.biedverloop ?? [];
  const lengtes = berekenKleurlengtes(hand);

  const eersteBodIdx = verloop.findIndex((b) => b.type === BodType.Bod);
  const eersteBod = eersteBodIdx !== -1 ? verloop[eersteBodIdx] : undefined;
  const isSterke2C =
    eersteBod?.type === BodType.Bod &&
    eersteBod.niveau === 2 &&
    eersteBod.kleur === BiedKleur.Klaveren;
  const isSaOpen =
    eersteBod?.type === BodType.Bod &&
    (eersteBod.kleur === BiedKleur.SansAtout || eersteBod.isSansAtout) &&
    (eersteBod.niveau === 1 || eersteBod.niveau === 2);

  const isJacoby2saOpen =
    eersteBod?.type === BodType.Bod &&
    eersteBod.niveau === 1 &&
    (eersteBod.kleur === BiedKleur.Harten || eersteBod.kleur === BiedKleur.Schoppen);
  const jacoby2saIdx = isJacoby2saOpen
    ? (() => {
        const naOpening = verloop
          .map((bod, idx) => ({ bod, idx }))
          .slice(eersteBodIdx + 1)
          .filter((x) => x.bod.type !== BodType.Pas && x.bod.type !== BodType.Double);
        const eersteAntw = naOpening[0];
        if (
          eersteAntw &&
          eersteAntw.bod.type === BodType.Bod &&
          eersteAntw.bod.niveau === 2 &&
          (eersteAntw.bod.kleur === BiedKleur.SansAtout || eersteAntw.bod.isSansAtout)
        ) {
          return eersteAntw.idx;
        }
        return -1;
      })()
    : -1;
  const jacobyKortteBodIdx =
    jacoby2saIdx !== -1 && eersteBod?.kleur
      ? (() => {
          const na2sa = verloop
            .map((bod, idx) => ({ bod, idx }))
            .slice(jacoby2saIdx + 1)
            .filter((x) => x.bod.type !== BodType.Pas && x.bod.type !== BodType.Double);
          const openerRebid = na2sa[0];
          if (
            openerRebid &&
            openerRebid.bod.type === BodType.Bod &&
            openerRebid.bod.niveau === 3 &&
            openerRebid.bod.kleur &&
            openerRebid.bod.kleur !== BiedKleur.SansAtout &&
            !openerRebid.bod.isSansAtout &&
            openerRebid.bod.kleur !== eersteBod.kleur
          ) {
            return openerRebid.idx;
          }
          return -1;
        })()
      : -1;

  const partnerKleuren: BiedKleur[] = [];
  const partnerKleurenOpLaagNiveau = new Set<BiedKleur>();
  const eigenKleuren: BiedKleur[] = [];
  const tegenstanderKleuren: BiedKleur[] = [];

  for (let i = 0; i < verloop.length; i++) {
    const b = verloop[i];
    if (b.type !== BodType.Bod || !b.kleur || b.kleur === BiedKleur.SansAtout || b.isSansAtout) {
      continue;
    }

    // Sla het kunstmatige korttebod (3♣/3♦/3♠ na 1♥-2SA of 3♣/3♦/3♥ na 1♠-2SA) over
    // zodat het forcing-vangnet dit nooit als natuurlijke kleur steunt (Sessie 333).
    if (i === jacobyKortteBodIdx) {
      continue;
    }

    if (isSterke2C) {
      if (i === eersteBodIdx) continue;
      if (
        b.niveau === 2 &&
        b.kleur === BiedKleur.Ruiten &&
        verloop.slice(eersteBodIdx + 1, i).every((x) => x.type === BodType.Pas)
      ) {
        continue;
      }
    }

    let effectieveKleur: BiedKleur | null = b.kleur;
    if (
      isSaOpen &&
      eersteBod?.niveau &&
      verloop.slice(eersteBodIdx + 1, i).every((x) => x.type === BodType.Pas)
    ) {
      if (b.niveau === eersteBod.niveau + 1 && b.kleur === BiedKleur.Klaveren) {
        effectieveKleur = null;
      } else if (
        (b.niveau === eersteBod.niveau + 1 || b.niveau === 4) &&
        b.kleur === BiedKleur.Ruiten
      ) {
        effectieveKleur = BiedKleur.Harten;
      } else if (
        (b.niveau === eersteBod.niveau + 1 || b.niveau === 4) &&
        b.kleur === BiedKleur.Harten
      ) {
        effectieveKleur = BiedKleur.Schoppen;
      }
    }
    if (!effectieveKleur) continue;

    let rol = bepaalBiederRol(verloop, i, legalContext.speler);
    if (rol === 'onbekend') {
      const stepsBack = verloop.length - i;
      const mod = stepsBack % 4;
      rol = mod === 2 ? 'partner' : mod === 0 ? 'eigen' : 'rho';
    }

    if (rol === 'partner' || rol === 'eigen') {
      const eerdereWijKleuren = new Set<BiedKleur>([...partnerKleuren, ...eigenKleuren]);
      const isVierdeKleurForcing =
        eerdereWijKleuren.size === 3 &&
        !eerdereWijKleuren.has(effectieveKleur) &&
        tegenstanderKleuren.length === 0 &&
        (b.niveau === 1 || b.niveau === 2);
      if (isVierdeKleurForcing) {
        continue;
      }
    }

    if (rol === 'partner') {
      partnerKleuren.push(effectieveKleur);
      if ((b.niveau ?? 0) <= 2) {
        partnerKleurenOpLaagNiveau.add(effectieveKleur);
      }
    } else if (rol === 'eigen') {
      eigenKleuren.push(effectieveKleur);
    } else {
      tegenstanderKleuren.push(effectieveKleur);
    }
  }

  const vindLaagstLegaalBod = (
    kleur: BiedKleur,
    minNiveau = 1,
    maxNiveau = 5
  ): Bieding | null => {
    for (let niv = minNiveau; niv <= maxNiveau; niv++) {
      const kandidaat: Bieding = {
        type: BodType.Bod,
        niveau: niv,
        kleur,
        ...(kleur === BiedKleur.SansAtout ? { isSansAtout: true } : {}),
      };
      if (checkBiedLegaliteit(kandidaat, legalContext) === 'legaal') {
        return kandidaat;
      }
    }
    return null;
  };

  const bouwBeslissing = (
    gekozenBod: Bieding,
    regelId:
      | 'forcing-vangnet-troefsteun'
      | 'forcing-vangnet-sa'
      | 'forcing-vangnet-herhaling'
      | 'forcing-vangnet-preference',
    regelNaam: string,
    uitleg: string
  ): BiedBeslissingMetAnalyse => {
    const analyse: BiedAnalyse = {
      speler: spelerNaam,
      hand: [...hand],
      beoordeling,
      herkomst: {
        type: 'conventie',
        regelId,
        regelNaam,
        familieId: 'forcing-vangnet',
        familieNaam: 'Forcing-vangnet',
        systeemId: jsonSysteem.id,
        systeemNaam: resolveBiedTekst(jsonSysteem.naamI18n ?? jsonSysteem.naam),
        beschrijving: `${regelNaam} (${regelId}): partner deed een forcing bod (${forcingStatus}); vangnet voorkomt onbedoelde pas.`,
        niveau: 1,
      },
      uitleg,
    };
    return {
      bod: {
        ...gekozenBod,
        uitleg,
        analyse,
      },
      analyse,
    };
  };

  const openerRolVangnet =
    eersteBodIdx !== -1 ? bepaalBiederRol(verloop, eersteBodIdx, legalContext.speler) : 'onbekend';
  const isOpenerRebidVangnet = openerRolVangnet === 'eigen' && !isSterke2C && !isSaOpen;
  const partnerLaatsteBod = verloop.length >= 2 ? verloop[verloop.length - 2] : undefined;

  const heeftEigen6KaartOp2Niveau = eigenKleuren.some((k) => {
    const ck = BIED_NAAR_CARDS_KLEUR[k];
    if (!ck || (lengtes[ck] ?? 0) < 6) return false;
    const legaal = vindLaagstLegaalBod(k, 2, 2);
    return legaal !== null;
  });

  // 1. Troefsteun (3+ kaart in partners hoge kleur of laatst geboden kleur; voor openaar op 1-niveau hoge kleur eerst 4+ kaart)
  const uniekePartnerKleuren = [...new Set([...partnerKleuren].reverse())];
  const gesorteerdePartnerKleuren = [
    ...uniekePartnerKleuren.filter(
      (k) => k === BiedKleur.Schoppen || k === BiedKleur.Harten
    ),
    ...uniekePartnerKleuren.filter(
      (k) => k === BiedKleur.Ruiten || k === BiedKleur.Klaveren
    ),
  ];

  for (const pKleur of gesorteerdePartnerKleuren) {
    const ck = BIED_NAAR_CARDS_KLEUR[pKleur];
    if (!ck) continue;
    const steunLen = lengtes[ck] ?? 0;
    const isHogeKleur = pKleur === BiedKleur.Schoppen || pKleur === BiedKleur.Harten;
    const isLaatstePartnerKleur = partnerKleuren[partnerKleuren.length - 1] === pKleur;

    if (!isHogeKleur && heeftEigen6KaartOp2Niveau && !isLaatstePartnerKleur) {
      continue;
    }

    const isTweedePartnerKleurOpLaagNiveau =
      partnerKleuren.length >= 2 &&
      partnerKleuren[0] !== pKleur &&
      partnerKleurenOpLaagNiveau.has(pKleur);
    const isOpenerSteunOp1NiveauHoog =
      isOpenerRebidVangnet &&
      forcingStatus === 'forcing-1-ronde' &&
      isHogeKleur &&
      partnerLaatsteBod?.type === BodType.Bod &&
      partnerLaatsteBod.niveau === 1 &&
      partnerLaatsteBod.kleur === pKleur;
    const minVereisteSteun = isHogeKleur
      ? (!isSterke2C && (isTweedePartnerKleurOpLaagNiveau || isOpenerSteunOp1NiveauHoog) ? 4 : 3)
      : (isSterke2C ? 3 : 4);
    if (steunLen >= minVereisteSteun) {
      let gekozenSteun: Bieding | null = null;
      if (
        isHogeKleur &&
        ((forcingStatus === 'manche-forcing' &&
          (beoordeling.hcp <= 4 || (!isSterke2C && beoordeling.hcp >= 12))) ||
          (!isSterke2C && beoordeling.hcp >= 19))
      ) {
        gekozenSteun = vindLaagstLegaalBod(pKleur, 4, 4);
      } else if (isHogeKleur && !isSterke2C && beoordeling.hcp >= 16) {
        gekozenSteun = vindLaagstLegaalBod(pKleur, 3, 3);
      }
      if (!gekozenSteun) {
        gekozenSteun = vindLaagstLegaalBod(pKleur, 1, 5);
      }
      if (gekozenSteun) {
        return bouwBeslissing(
          gekozenSteun,
          'forcing-vangnet-troefsteun',
          'Forcing-vangnet — Troefsteun',
          `Troefsteun (${steunLen}-kaart) op forcing bod van partner`
        );
      }
    }
  }

  // 1b. Openaar toont ongeboden 4-kaart ♠ op 1-niveau indien legaal (bijv. 1♣ – (1♦) – 1♥ – Pas – 1♠)
  if (
    isOpenerRebidVangnet &&
    forcingStatus === 'forcing-1-ronde' &&
    (lengtes[CardsKleur.Schoppen] ?? 0) >= 4 &&
    !eigenKleuren.includes(BiedKleur.Schoppen) &&
    !partnerKleuren.includes(BiedKleur.Schoppen)
  ) {
    const eenSchoppen = vindLaagstLegaalBod(BiedKleur.Schoppen, 1, 1);
    if (eenSchoppen) {
      return bouwBeslissing(
        eenSchoppen,
        'forcing-vangnet-herhaling',
        'Forcing-vangnet — Ongeboden 4-kaart ♠',
        'Ongeboden 4-kaart schoppen op 1-niveau na forcing bod van partner'
      );
    }
  }

  // 2. SA met dekking in de ongeboden kleuren en een (semi-)gebalanceerde hand
  const kLengtes = Object.values(lengtes);
  const isSemiGebalanceerd =
    beoordeling.evenwichtig ||
    (kLengtes.every((l) => l >= 2 && l <= 5) && kLengtes.filter((l) => l === 2).length <= 2);

  if (isSemiGebalanceerd && beoordeling.hcp >= 6) {
    const alleKleuren: CardsKleur[] = [
      CardsKleur.Klaveren,
      CardsKleur.Ruiten,
      CardsKleur.Harten,
      CardsKleur.Schoppen,
    ];
    const onzeKleurenSet = new Set(
      [...partnerKleuren, ...eigenKleuren]
        .map((k) => BIED_NAAR_CARDS_KLEUR[k])
        .filter((k): k is CardsKleur => k !== null)
    );
    const ongebodenKleuren = alleKleuren.filter((k) => !onzeKleurenSet.has(k));
    const vijandKleuren = tegenstanderKleuren
      .map((k) => BIED_NAAR_CARDS_KLEUR[k])
      .filter((k): k is CardsKleur => k !== null);

    const vijandGedekt = vijandKleuren.every((k) => heeftStopperInKleur(hand, k));
    const aantalOngebodenGedekt = ongebodenKleuren.filter((k) =>
      heeftStopperInKleur(hand, k)
    ).length;
    const ongebodenGedekt =
      ongebodenKleuren.length <= 2
        ? aantalOngebodenGedekt === ongebodenKleuren.length
        : aantalOngebodenGedekt >= ongebodenKleuren.length - 1;

    if (vijandGedekt && ongebodenGedekt) {
      let saBod: Bieding | null = null;
      if (isOpenerRebidVangnet && forcingStatus === 'forcing-1-ronde') {
        if (beoordeling.hcp >= 20) {
          saBod = vindLaagstLegaalBod(BiedKleur.SansAtout, 3, 3);
        } else if (beoordeling.hcp >= 18) {
          saBod = vindLaagstLegaalBod(BiedKleur.SansAtout, 2, 3);
        } else {
          saBod = vindLaagstLegaalBod(BiedKleur.SansAtout, 1, 2);
        }
      } else {
        const mikOpManche =
          beoordeling.hcp >= 11 ||
          (forcingStatus === 'manche-forcing' && beoordeling.hcp >= 8) ||
          (isSterke2C && beoordeling.hcp >= 5);
        saBod = mikOpManche ? vindLaagstLegaalBod(BiedKleur.SansAtout, 3, 3) : null;
      }
      if (!saBod) {
        saBod = vindLaagstLegaalBod(BiedKleur.SansAtout, 1, 3);
      }
      if (saBod) {
        return bouwBeslissing(
          saBod,
          'forcing-vangnet-sa',
          'Forcing-vangnet — SA met dekking',
          'Gebalanceerde hand met dekking in de ongeboden kleuren op forcing bod van partner'
        );
      }
    }
  }

  // 3. Herhaling van eigen 5+ kaart kleur (of bieden van een 5+ kaart kleur)
  const eigenVijfPlus = [...new Set(eigenKleuren)]
    .filter((k) => {
      const ck = BIED_NAAR_CARDS_KLEUR[k];
      return ck !== null && (lengtes[ck] ?? 0) >= 5;
    })
    .sort((a, b) => {
      const ca = BIED_NAAR_CARDS_KLEUR[a]!;
      const cb = BIED_NAAR_CARDS_KLEUR[b]!;
      return (lengtes[cb] ?? 0) - (lengtes[ca] ?? 0);
    });

  const overigeVijfPlus = (
    [
      CardsKleur.Schoppen,
      CardsKleur.Harten,
      CardsKleur.Ruiten,
      CardsKleur.Klaveren,
    ] as CardsKleur[]
  )
    .filter((ck) => (lengtes[ck] ?? 0) >= 5)
    .sort((a, b) => (lengtes[b] ?? 0) - (lengtes[a] ?? 0))
    .map((ck) => CARDS_NAAR_BIED_KLEUR[ck]);

  for (const k of [...new Set([...eigenVijfPlus, ...overigeVijfPlus])]) {
    const herhaalBod = vindLaagstLegaalBod(k, 1, 5);
    if (herhaalBod) {
      return bouwBeslissing(
        herhaalBod,
        'forcing-vangnet-herhaling',
        'Forcing-vangnet — Kleurherhaling',
        'Herhaling van eigen 5+ kaart kleur op forcing bod van partner'
      );
    }
  }

  // 3b. Openaar met ongemakkelijke minimumhand (bijv. 4-4 laag zonder stopper): liever eigen 4+ kleur op 2-niveau dan valse 2-kaart preference
  if (isOpenerRebidVangnet) {
    for (const k of [...new Set(eigenKleuren)]) {
      const ck = BIED_NAAR_CARDS_KLEUR[k];
      if (ck && (lengtes[ck] ?? 0) >= 4) {
        const eigenVierBod = vindLaagstLegaalBod(k, 2, 2);
        if (eigenVierBod) {
          return bouwBeslissing(
            eigenVierBod,
            'forcing-vangnet-herhaling',
            'Forcing-vangnet — Eigen kleur noodbod',
            'Herhaling van eigen openingskleur (4+ kaart) op forcing bod van partner zonder stopper of fit'
          );
        }
      }
    }
  }

  // 4. Natuurlijke preference naar partners eerste kleur (met 2+ kaart) of goedkoopste wachtbod
  // Sessie 388: Na een 4SA-bod (RKCB) mag het vangnet nooit een willekeurige nevenkleur op 5-niveau
  // (zoals 5♠ bij vastgestelde ♦-troef) verzinnen; keer dan terug naar de meest recent vastgestelde kleur.
  const heeftVierSaInVerloop = verloop.some(
    (b) => b.type === BodType.Bod && b.niveau === 4 && b.kleur === BiedKleur.SansAtout
  );
  if (heeftVierSaInVerloop && partnerKleuren.length > 0) {
    const laatstGebodenPartnerKleur = partnerKleuren[partnerKleuren.length - 1];
    const terugNaarTroef = vindLaagstLegaalBod(laatstGebodenPartnerKleur, 5, 6);
    if (terugNaarTroef) {
      return bouwBeslissing(
        terugNaarTroef,
        'forcing-vangnet-preference',
        'Forcing-vangnet — Terugkeer naar troefkleur na 4SA',
        'Terugkeer naar partners vastgestelde troefkleur na 4SA-slemvraag'
      );
    }
  }

  for (const pKleur of partnerKleuren) {
    const ck = BIED_NAAR_CARDS_KLEUR[pKleur];
    if (ck && (lengtes[ck] ?? 0) >= 2) {
      const prefBod = vindLaagstLegaalBod(pKleur, 1, 5);
      if (prefBod) {
        return bouwBeslissing(
          prefBod,
          'forcing-vangnet-preference',
          'Forcing-vangnet — Natuurlijke preference / Wachtbod',
          'Preference naar partners kleur op forcing bod van partner'
        );
      }
    }
  }

  const goedkoopsteVolgorde: BiedKleur[] = [
    BiedKleur.Klaveren,
    BiedKleur.Ruiten,
    BiedKleur.Harten,
    BiedKleur.Schoppen,
    BiedKleur.SansAtout,
  ];
  for (let niv = 1; niv <= 5; niv++) {
    for (const k of goedkoopsteVolgorde) {
      const wachtBod = vindLaagstLegaalBod(k, niv, niv);
      if (wachtBod) {
        return bouwBeslissing(
          wachtBod,
          'forcing-vangnet-preference',
          'Forcing-vangnet — Natuurlijke preference / Wachtbod',
          'Goedkoopste natuurlijke wachtbod op forcing bod van partner'
        );
      }
    }
  }

  return null;
}


