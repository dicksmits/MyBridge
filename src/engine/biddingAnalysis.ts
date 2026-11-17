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
import { Kleur as CardsKleur, type Hand, type HandBeoordeling } from '../types/cards';
import { evaluerenHand } from './evaluator';
import {
  getActiefBiedSysteem,
  getActiefJsonSysteem,
  vindMatchendeJsonRegel,
} from './biddingEngine';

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
  beoordeling: HandBeoordeling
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

    return {
      type: isPreempt ? 'tactisch' : isConventioneel ? 'conventie' : 'natuurlijk',
      regelId: jsonMatch.regelId,
      regelNaam: jsonMatch.regelNaam,
      familieId: jsonMatch.familieId,
      familieNaam: FAMILIE_NAAM_ALIASSEN[jsonMatch.familieId] ?? jsonMatch.familieNaam,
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
  const symbool = bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : '';
  const kleurNaam = bod.kleur ? KLEUR_NAMEN[bod.kleur] : '';

  if (bod.niveau === 1 && bod.kleur === BiedKleur.SansAtout) {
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
    return {
      type: 'natuurlijk',
      regelNaam: `1${symbool} Opening (beste lage kleur)`,
      familieNaam: 'Natuurlijke Basissystemen',
      beschrijving: `Natuurlijke opening beste lage kleur ${kleurNaam} (${beoordeling.hcp} HCP, Zar ${beoordeling.zarPunten})`,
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
  systeem?: BiedSysteemDefinitie
): BiedAnalyse {
  if (bod.analyse) {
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
    beoordeling
  );

  const jsonSysteem = getActiefJsonSysteem(context.speler, context);
  const jsonMatch = vindMatchendeJsonRegel(bod, hand, context, systeem ?? jsonSysteem);
  const verrijkteHerkomst: BiedHerkomst = {
    ...herkomst,
    regelId: jsonMatch?.regelId ?? herkomst.regelId,
    systeemId: jsonMatch?.systeemId ?? jsonSysteem?.id ?? effectiefSysteem.id,
    systeemNaam: jsonMatch?.systeemNaam ?? jsonSysteem?.naam ?? effectiefSysteem.naam,
  };

  const isAlert = bod.alert ?? (verrijkteHerkomst.type === 'conventie');
  const uitleg =
    bod.uitleg ??
    (verrijkteHerkomst.type === 'conventie' ? verrijkteHerkomst.beschrijving : undefined);

  return {
    speler,
    hand: [...hand],
    beoordeling,
    herkomst: verrijkteHerkomst,
    alert: isAlert,
    uitleg,
  };
}
