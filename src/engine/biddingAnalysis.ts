import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedContext,
  type BiedAnalyse,
  type BiedHerkomst,
  type BiedSysteemDefinitie,
} from '../types/bidding';

export type { BiedAnalyse, BiedHerkomst };
import {
  Kleur as CardsKleur,
  KLEUR_VERTALINGEN,
  type Hand,
  type HandBeoordeling,
} from '../types/cards';
import { evaluerenHand } from './evaluator';
import {
  getActiefBiedSysteem,
  getActiefJsonSysteem,
  vindMatchendeJsonRegel,
} from './biddingEngine';
import type { OndersteundeTaal } from '../i18n';
import { resolveBiedTekst } from './biddingSchema';
import { formatBod } from '../i18n/bridgeFormat';
import { localizeBiddingFamilyName } from './bridge/biddingRuleCatalog';

const KLEUR_SYMBOLEN: Record<BiedKleur, string> = {
  [BiedKleur.Schoppen]: '♠',
  [BiedKleur.Harten]: '♥',
  [BiedKleur.Ruiten]: '♦',
  [BiedKleur.Klaveren]: '♣',
  [BiedKleur.SansAtout]: 'SA',
};

const KLEUR_NAMEN: Record<BiedKleur, string> = {
  [BiedKleur.Schoppen]: 'Schoppen',
  [BiedKleur.Harten]: 'Harten',
  [BiedKleur.Ruiten]: 'Ruiten',
  [BiedKleur.Klaveren]: 'Klaveren',
  [BiedKleur.SansAtout]: 'Sans Atout',
};

const FAMILIE_NAAM_ALIASSEN: Record<string, string> = {
  stayman: '1SA-Behandeling',
  'stayman-klassiek': '1SA-Behandeling',
  'puppet-stayman-1sa': '1SA-Behandeling',
  'stayman-2sa-klassiek': '2SA-Behandeling',
  'niemeijer-2sa': '2SA-Behandeling',
  'jacoby-transfers': '1SA-Behandeling',
  'texas-transfers': '1SA-Behandeling',
  'minor-transfers-uit': '1SA-Behandeling',
  'minor-transfers-2s-3c': '1SA-Behandeling',
  'minor-transfers-four-suit': '1SA-Behandeling',
};

const JSON_REGEL_VERTALINGEN: Readonly<
  Record<'en' | 'fr', Readonly<Record<string, { regelNaam: string; beschrijving: string }>>>
> = {
  en: {
    'opening-1sa-15-17': {
      regelNaam: '1NT Opening (15-17 HCP)',
      beschrijving:
        'Balanced hand (4333, 4432, 5332) with 15 to 17 HCP (optionally with a 5-card major)',
    },
    'opening-1sa-12-14': {
      regelNaam: 'Weak 1NT Opening (12-14 HCP)',
      beschrijving:
        'Balanced hand (4333, 4432, 5332) with 12 to 14 HCP (weak 1NT range)',
    },
    'opening-2sa': {
      regelNaam: '2NT Opening (20-22 HCP)',
      beschrijving: 'Balanced hand (4333, 4432, 5332) with 20 to 22 HCP',
    },
    'stayman-2c': {
      regelNaam: 'Stayman 2♣ over 1NT',
      beschrijving: 'Artificial 2♣ inquiry asking opener for a 4-card major (♥ or ♠)',
    },
  },
  fr: {
    'opening-1sa-15-17': {
      regelNaam: 'Ouverture 1SA (15-17 H)',
      beschrijving:
        'Main régulière (4333, 4432, 5332) avec 15 à 17 H (optionnel avec majeure 5e)',
    },
    'opening-1sa-12-14': {
      regelNaam: 'Ouverture 1SA faible (12-14 H)',
      beschrijving:
        'Main régulière (4333, 4432, 5332) avec 12 à 14 H (zone 1SA faible)',
    },
    'opening-2sa': {
      regelNaam: 'Ouverture 2SA (20-22 H)',
      beschrijving: 'Main régulière (4333, 4432, 5332) avec 20 à 22 H',
    },
    'stayman-2c': {
      regelNaam: 'Stayman 2♣ sur 1SA',
      beschrijving: "Relais artificiel à 2♣ demandant à l'ouvreur une majeure 4e (♥ ou ♠)",
    },
  },
};

function getKleurNaamPerTaal(kleur: BiedKleur | undefined, taal: OndersteundeTaal): string {
  if (!kleur) return '';
  if (kleur === BiedKleur.SansAtout) {
    return taal === 'en' ? 'No Trump' : 'Sans-Atout';
  }
  const cardsKleur = biedKleurNaarCardsKleur(kleur);
  if (!cardsKleur) return KLEUR_NAMEN[kleur] ?? '';
  return KLEUR_VERTALINGEN[taal]?.[cardsKleur]?.naam ?? KLEUR_NAMEN[kleur];
}

/**
 * Converteert een BiedKleur naar CardsKleur voor handevaluatie.
 */
function biedKleurNaarCardsKleur(kleur?: BiedKleur): CardsKleur | undefined {
  if (!kleur || kleur === BiedKleur.SansAtout) {
    return undefined;
  }
  switch (kleur) {
    case BiedKleur.Schoppen:
      return CardsKleur.Schoppen;
    case BiedKleur.Harten:
      return CardsKleur.Harten;
    case BiedKleur.Ruiten:
      return CardsKleur.Ruiten;
    case BiedKleur.Klaveren:
      return CardsKleur.Klaveren;
  }
}

/**
 * Bepaalt de 3-laags herkomst en besluitvorming van een uitgebracht bod
 * via de JSON-biedregelbibliotheek en WBF-basiscriteria.
 */
export function bepaalBiedHerkomst(
  bod: Bieding,
  hand: Hand,
  context: BiedContext,
  systeem: BiedSysteemDefinitie,
  beoordeling: HandBeoordeling,
  taal: OndersteundeTaal = 'nl'
): BiedHerkomst {
  let partnerBod = context.laatsteBiedingPartner;
  if (!partnerBod && context.biedverloop && context.biedverloop.length > 0) {
    for (let i = context.biedverloop.length - 1; i >= 0; i--) {
      const b = context.biedverloop[i];
      if (b.type === BodType.Bod) {
        partnerBod = b;
        break;
      }
    }
  }

  const effectieveContext: BiedContext = {
    ...context,
    laatsteBiedingPartner: partnerBod,
    fase: context.fase ?? context.ronde ?? (context.biedverloop?.length === 1 ? 'eerste_antwoord' : 'opening'),
  };

  // 1. Pas-besluiten conform WBF Law 18A
  if (bod.type === BodType.Pas) {
    const fase = context.ronde ?? context.fase ?? 'opening';
    if (taal === 'en') {
      let beschrijving = 'Pass per WBF Law 18A';
      if (fase === 'opening') {
        beschrijving =
          'Pass per WBF Law 18A (insufficient opening strength: < 12 HCP and < 26 Zar)';
      } else if (fase === 'eerste_antwoord') {
        beschrijving =
          'Pass per WBF Law 18A (insufficient responding strength: < 6 HCP after partner’s opening)';
      } else if (fase === 'volgbod' || fase === 'competitief') {
        beschrijving =
          'Pass per WBF Law 18A (insufficient values for an overcall or competitive action)';
      }
      return {
        type: 'pas',
        regelNaam: 'Pass (Law 18A)',
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'en'),
        beschrijving,
        niveau: 1,
      };
    }

    if (taal === 'fr') {
      let beschrijving = 'Passe selon WBF Law 18A';
      if (fase === 'opening') {
        beschrijving =
          "Passe selon WBF Law 18A (force d'ouverture insuffisante : < 12 H et < 26 Zar)";
      } else if (fase === 'eerste_antwoord') {
        beschrijving =
          "Passe selon WBF Law 18A (force de réponse insuffisante : < 6 H après l'ouverture du partenaire)";
      } else if (fase === 'volgbod' || fase === 'competitief') {
        beschrijving =
          'Passe selon WBF Law 18A (valeurs insuffisantes pour intervenir ou surenchérir)';
      }
      return {
        type: 'pas',
        regelNaam: 'Passe (Law 18A)',
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'fr'),
        beschrijving,
        niveau: 1,
      };
    }

    let beschrijving = 'Pas conform WBF Law 18A';
    if (fase === 'opening') {
      beschrijving =
        'Pas conform WBF Law 18A (onvoldoende openingskracht: < 12 HCP en < 26 Zar)';
    } else if (fase === 'eerste_antwoord') {
      beschrijving =
        'Pas conform WBF Law 18A (onvoldoende bijbiedkracht: < 6 HCP na partner opening)';
    } else if (fase === 'volgbod' || fase === 'competitief') {
      beschrijving =
        'Pas conform WBF Law 18A (onvoldoende waarden voor tussenbod of competitieve actie)';
    }

    return {
      type: 'pas',
      regelNaam: 'Pas (Law 18A)',
      familieNaam: 'Natuurlijke Basissystemen',
      beschrijving,
      niveau: 1,
    };
  }

  // 2. Redouble (WBF Law 19)
  if (bod.type === BodType.Redouble) {
    if (taal === 'en') {
      return {
        type: 'tactisch',
        regelNaam: 'Redouble (XX)',
        familieNaam: localizeBiddingFamilyName('Competitief Bieden', 'en'),
        beschrijving: 'Redouble per WBF Law 18 & Law 19 (strength or SOS rescue)',
        niveau: 1,
      };
    }
    if (taal === 'fr') {
      return {
        type: 'tactisch',
        regelNaam: 'Surcontre (XX)',
        familieNaam: localizeBiddingFamilyName('Competitief Bieden', 'fr'),
        beschrijving: 'Surcontre selon WBF Law 18 & Law 19 (force ou SOS)',
        niveau: 1,
      };
    }
    return {
      type: 'tactisch',
      regelNaam: 'Redouble (XX)',
      familieNaam: 'Competitief Bieden',
      beschrijving: 'Redoublet conform WBF Law 18 & Law 19 (kracht of vlucht)',
      niveau: 1,
    };
  }

  // 3. Zoek de matchende JSON-biedregel uit de declaratieve bibliotheek
  const jsonSysteem = getActiefJsonSysteem(effectieveContext.speler, effectieveContext);
  const isActief = systeem?.id && jsonSysteem?.id !== systeem.id ? systeem : jsonSysteem;
  const jsonMatch =
    vindMatchendeJsonRegel(bod, hand, effectieveContext, jsonSysteem) ??
    vindMatchendeJsonRegel(bod, hand, effectieveContext, isActief);

  if (jsonMatch) {
    const isNatuurlijkeOpening =
      jsonMatch.familieId === 'opening-1-kleur' ||
      jsonMatch.familieId === 'opening-1-vijfkaart-hoog' ||
      jsonMatch.familieId === 'opening-1-montreal-4432' ||
      jsonMatch.familieId === 'opening-1-vierkaart-hoog' ||
      jsonMatch.familieId === 'opening-1sa' ||
      jsonMatch.familieId === 'opening-1sa-15-17' ||
      jsonMatch.familieId === 'opening-1sa-12-14' ||
      jsonMatch.familieId === 'opening-2sa';
    const isPreempt =
      jsonMatch.familieId === 'preempts' ||
      jsonMatch.familieId === 'preempts-normaal' ||
      jsonMatch.familieId === 'preempts-agressief' ||
      jsonMatch.familieId === 'zwakke-twee' ||
      jsonMatch.familieId === 'zwakke-twee-5-6-ogust';
    const isConventioneel =
      Boolean(bod.alert) ||
      (!isNatuurlijkeOpening && !isPreempt && jsonMatch.familieId !== 'herbiedingen');

    const basisFamilieNaam = FAMILIE_NAAM_ALIASSEN[jsonMatch.familieId] ?? jsonMatch.familieNaam;

    if (taal !== 'nl') {
      const gelokaliseerdeFamilieNaam = localizeBiddingFamilyName(
        FAMILIE_NAAM_ALIASSEN[jsonMatch.familieId] ?? jsonMatch.familieId,
        taal
      );
      const familieWeergave =
        gelokaliseerdeFamilieNaam !== jsonMatch.familieId
          ? gelokaliseerdeFamilieNaam
          : localizeBiddingFamilyName(basisFamilieNaam, taal);
      const dict = JSON_REGEL_VERTALINGEN[taal]?.[jsonMatch.regelId];
      const bodStr = formatBod(bod, taal);
      const regelNaam = dict?.regelNaam ?? `${familieWeergave} (${bodStr})`;
      const fallbackBeschrijving =
        taal === 'en'
          ? `${bodStr} (${familieWeergave}) — ${beoordeling.hcp} HCP, shape ${beoordeling.vorm}, ${beoordeling.zarPunten} Zar`
          : `${bodStr} (${familieWeergave}) — ${beoordeling.hcp} H, distribution ${beoordeling.vorm}, ${beoordeling.zarPunten} Zar`;
      const beschrijving = dict
        ? isNatuurlijkeOpening
          ? `${dict.regelNaam}: ${dict.beschrijving}`
          : dict.beschrijving
        : fallbackBeschrijving;

      return {
        type: isPreempt ? 'tactisch' : isConventioneel ? 'conventie' : 'natuurlijk',
        regelId: jsonMatch.regelId,
        regelNaam,
        familieId: jsonMatch.familieId,
        familieNaam: familieWeergave,
        systeemId: jsonMatch.systeemId,
        systeemNaam: jsonMatch.systeemNaam,
        beschrijving,
        niveau: 1,
      };
    }

    return {
      type: isPreempt ? 'tactisch' : isConventioneel ? 'conventie' : 'natuurlijk',
      regelId: jsonMatch.regelId,
      regelNaam: jsonMatch.regelNaam,
      familieId: jsonMatch.familieId,
      familieNaam: basisFamilieNaam,
      systeemId: jsonMatch.systeemId,
      systeemNaam: jsonMatch.systeemNaam,
      beschrijving:
        bod.uitleg ??
        (isNatuurlijkeOpening
          ? `${jsonMatch.regelNaam}: ${jsonMatch.beschrijving}`
          : jsonMatch.beschrijving),
      niveau: 1,
    };
  }

  // 4. Natuurlijke biedingen (WBF Law 18E fallback voor handmatige analyse)
  const symbool =
    taal === 'en' && bod.kleur === BiedKleur.SansAtout
      ? 'NT'
      : bod.kleur
        ? KLEUR_SYMBOLEN[bod.kleur]
        : '';
  const kleurNaam =
    taal === 'nl'
      ? bod.kleur
        ? KLEUR_NAMEN[bod.kleur]
        : ''
      : getKleurNaamPerTaal(bod.kleur, taal);

  if (bod.niveau === 1 && bod.kleur === BiedKleur.SansAtout) {
    if (taal === 'en') {
      return {
        type: 'natuurlijk',
        regelNaam: '1NT Opening',
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'en'),
        beschrijving:
          'Natural 1NT opening: 15-17 HCP, balanced distribution (4333, 4432, 5332) without a 5-card major',
        niveau: 1,
      };
    }
    if (taal === 'fr') {
      return {
        type: 'natuurlijk',
        regelNaam: 'Ouverture 1SA',
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'fr'),
        beschrijving:
          'Ouverture naturelle 1SA : 15-17 H, main régulière (4333, 4432, 5332) sans majeure 5e',
        niveau: 1,
      };
    }
    return {
      type: 'natuurlijk',
      regelNaam: '1SA Opening',
      familieNaam: 'Natuurlijke Basissystemen',
      beschrijving:
        'Natuurlijke 1SA opening: 15-17 HCP, evenwichtige verdeling (4333, 4432, 5332) zonder 5-kaart hoog',
      niveau: 1,
    };
  }

  if (bod.niveau === 3 && bod.kleur && bod.kleur !== BiedKleur.SansAtout) {
    if (taal === 'en') {
      return {
        type: 'tactisch',
        regelNaam: `Preempt 3${symbool}`,
        familieNaam: localizeBiddingFamilyName('Preëmpts', 'en'),
        beschrijving: `Preemptive 3-level bid (WBF Law 18A/18E): 7-card ${kleurNaam} suit with obstructive intent`,
        niveau: 1,
      };
    }
    if (taal === 'fr') {
      return {
        type: 'tactisch',
        regelNaam: `Barrage 3${symbool}`,
        familieNaam: localizeBiddingFamilyName('Preëmpts', 'fr'),
        beschrijving: `Enchère de barrage au palier de 3 (WBF Law 18A/18E) : 7 cartes à ${kleurNaam}`,
        niveau: 1,
      };
    }
    return {
      type: 'tactisch',
      regelNaam: `Preempt 3${symbool}`,
      familieNaam: 'Preëmpts',
      beschrijving: `Preëmptief blokbod op 3-hoogte (WBF Law 18A/18E): 7-kaart ${kleurNaam} met obstructieve intentie`,
      niveau: 1,
    };
  }

  if (
    bod.niveau === 1 &&
    (bod.kleur === BiedKleur.Schoppen || bod.kleur === BiedKleur.Harten)
  ) {
    if (taal === 'en') {
      return {
        type: 'natuurlijk',
        regelNaam: `1${symbool} Opening (5-card major)`,
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'en'),
        beschrijving: `Natural 5-card ${kleurNaam} opening (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`,
        niveau: 1,
      };
    }
    if (taal === 'fr') {
      return {
        type: 'natuurlijk',
        regelNaam: `Ouverture 1${symbool} (majeure 5e)`,
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'fr'),
        beschrijving: `Ouverture naturelle 5e à ${kleurNaam} (${beoordeling.hcp} H, Zar ${beoordeling.zarPunten})`,
        niveau: 1,
      };
    }
    return {
      type: 'natuurlijk',
      regelNaam: `1${symbool} Opening (5-kaart hoog)`,
      familieNaam: 'Natuurlijke Basissystemen',
      beschrijving: `Natuurlijke opening 5-kaart ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`,
      niveau: 1,
    };
  }

  if (
    bod.niveau === 1 &&
    (bod.kleur === BiedKleur.Ruiten || bod.kleur === BiedKleur.Klaveren)
  ) {
    if (taal === 'en') {
      return {
        type: 'natuurlijk',
        regelNaam: `1${symbool} Opening (better minor)`,
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'en'),
        beschrijving: `Natural better-minor opening in ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`,
        niveau: 1,
      };
    }
    if (taal === 'fr') {
      return {
        type: 'natuurlijk',
        regelNaam: `Ouverture 1${symbool} (meilleure mineure)`,
        familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'fr'),
        beschrijving: `Ouverture naturelle de meilleure mineure à ${kleurNaam} (${beoordeling.hcp} H, Zar ${beoordeling.zarPunten})`,
        niveau: 1,
      };
    }
    return {
      type: 'natuurlijk',
      regelNaam: `1${symbool} Opening (beste lage kleur)`,
      familieNaam: 'Natuurlijke Basissystemen',
      beschrijving: `Natuurlijke opening beste lage kleur ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`,
      niveau: 1,
    };
  }

  if (taal === 'en') {
    const bodTekst = formatBod(bod, 'en');
    return {
      type: bod.alert ? 'conventie' : 'natuurlijk',
      regelNaam: `Bid ${bodTekst}`,
      familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'en'),
      beschrijving: `Natural bid ${bodTekst} (${kleurNaam}) per WBF Law 18E`,
      niveau: 1,
    };
  }

  if (taal === 'fr') {
    const bodTekst = formatBod(bod, 'fr');
    return {
      type: bod.alert ? 'conventie' : 'natuurlijk',
      regelNaam: `Enchère ${bodTekst}`,
      familieNaam: localizeBiddingFamilyName('Natuurlijke Basissystemen', 'fr'),
      beschrijving: `Enchère naturelle ${bodTekst} (${kleurNaam}) selon WBF Law 18E`,
      niveau: 1,
    };
  }

  return {
    type: bod.alert ? 'conventie' : 'natuurlijk',
    regelNaam: bod.uitleg ?? `Bod ${bod.niveau ?? ''}${symbool}`,
    familieNaam: 'Natuurlijke Basissystemen',
    beschrijving: bod.uitleg ?? `Natuurlijk bod ${bod.niveau ?? ''}${symbool} (${kleurNaam}) conform WBF Law 18E`,
    niveau: 1,
  };
}

/**
 * Genereert een volledig BiedAnalyse object voor een uitgebracht bod.
 */
export function genereerBiedAnalyse(
  bod: Bieding,
  hand: Hand,
  context: BiedContext,
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
  systeem?: BiedSysteemDefinitie,
  taal: OndersteundeTaal = 'nl'
): BiedAnalyse {
  if (bod.analyse && (bod.analyse.taal ?? 'nl') === taal) {
    return bod.analyse;
  }

  const effectiefSysteem = systeem ?? getActiefBiedSysteem();

  const fitKleur =
    biedKleurNaarCardsKleur(bod.kleur) ??
    biedKleurNaarCardsKleur(context.laatsteBiedingPartner?.kleur);

  const beoordeling = evaluerenHand(hand, { fitKleur });
  const herkomst = bepaalBiedHerkomst(
    bod,
    hand,
    context,
    effectiefSysteem,
    beoordeling,
    taal
  );

  const jsonSysteem = getActiefJsonSysteem(context.speler, context);
  const jsonMatch = vindMatchendeJsonRegel(bod, hand, context, systeem ?? jsonSysteem, taal);
  const effectiefSysteemNaam = resolveBiedTekst(
    (jsonSysteem as any)?.naamI18n ?? jsonSysteem?.naam ?? effectiefSysteem.naam,
    taal
  );
  const verrijkteHerkomst: BiedHerkomst = {
    ...herkomst,
    regelId: jsonMatch?.regelId ?? herkomst.regelId,
    systeemId: jsonMatch?.systeemId ?? jsonSysteem?.id ?? effectiefSysteem.id,
    systeemNaam: jsonMatch?.systeemNaam ?? effectiefSysteemNaam,
  };

  const isAlert = bod.alert ?? jsonMatch?.alert ?? (verrijkteHerkomst.type === 'conventie');
  const uitleg =
    jsonMatch?.uitleg ??
    (bod.uitleg ? resolveBiedTekst(bod.uitleg, taal) : undefined) ??
    (verrijkteHerkomst.type === 'conventie' ? verrijkteHerkomst.beschrijving : undefined);

  return {
    speler,
    hand: [...hand],
    beoordeling,
    herkomst: verrijkteHerkomst,
    alert: isAlert,
    uitleg,
    taal,
  };
}
