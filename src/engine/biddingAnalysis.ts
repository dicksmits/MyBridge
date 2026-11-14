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
  evalueerRegel,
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

import {
  analyseerOpenerHerbiedingSituatie,
  bepaalNbbOpenerHerbieding,
} from './conventions/nbbOpenerRebid';
import {
  analyseerResponderHerbiedingSituatie,
  bepaalNbbResponderHerbieding,
} from './conventions/nbbResponderRebid';
import {
  analyseerVolgbodSituatie,
  bepaalNbbVolgbod,
  bepaalNbbAdvancerBod,
} from './conventions/nbbOvercallRules';
import { isInformationalDoubleSituation } from './conventions/informationalDouble';

/**
 * Bepaalt de 3-laags herkomst en besluitvorming van een uitgebracht bod
 * conform de architectuur van Module 3 (Biedsysteem, Conventiefamilie, Atomaire Regel).
 */
export function bepaalBiedHerkomst(
  bod: Bieding,
  hand: Hand,
  context: BiedContext,
  systeem: BiedSysteemDefinitie,
  beoordeling: HandBeoordeling
): BiedHerkomst {
  // Vul actuele partner-bieding automatisch aan indien niet expliciet meegegeven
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

  // 0. Controleer NBB Herbieding van de Openaar situaties
  const nbbSituatie = analyseerOpenerHerbiedingSituatie(effectieveContext);
  if (nbbSituatie) {
    const nbbBod = bepaalNbbOpenerHerbieding(hand, effectieveContext);
    if (
      nbbBod &&
      nbbBod.type === bod.type &&
      nbbBod.niveau === bod.niveau &&
      nbbBod.kleur === bod.kleur
    ) {
      return {
        type: nbbBod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_opener_herbieding',
        regelNaam: 'Herbieding van de openaar',
        familieId: 'nbb_opener_herbieding',
        familieNaam: 'NBB Biedermeijer Groen 1',
        beschrijving: bod.uitleg ?? nbbBod.uitleg ?? 'NBB Biedermeijer Groen 1: Herbieding van de openaar',
        niveau: 1,
      };
    }
    if (bod.type === BodType.Bod) {
      return {
        type: bod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_opener_herbieding',
        regelNaam: bod.alert ? 'Reversebod (NBB)' : 'Herbieding van de openaar',
        familieId: 'nbb_opener_herbieding',
        familieNaam: 'NBB Biedermeijer Groen 1',
        beschrijving:
          bod.uitleg ??
          `NBB Biedermeijer Groen 1: Herbieding van de openaar (${bod.niveau}${bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : ''})`,
        niveau: 1,
      };
    }
  }

  // 0b. Controleer NBB Herbieding van de Antwoordende Hand (Tweede bijbod) situaties
  const nbbRespSituatie = analyseerResponderHerbiedingSituatie(effectieveContext);
  if (nbbRespSituatie) {
    const nbbBod = bepaalNbbResponderHerbieding(hand, effectieveContext);
    if (
      nbbBod &&
      nbbBod.type === bod.type &&
      (bod.type === BodType.Pas ||
        (nbbBod.niveau === bod.niveau && nbbBod.kleur === bod.kleur))
    ) {
      return {
        type: nbbBod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_responder_herbieding',
        regelNaam: 'Herbieding van de antwoordende hand (tweede bijbod)',
        familieId: 'nbb_responder_herbieding',
        familieNaam: 'NBB Biedermeijer Groen 2',
        beschrijving: bod.uitleg ?? nbbBod.uitleg ?? 'NBB Biedermeijer Groen 2: Tweede bijbod van de antwoordende hand',
        niveau: 1,
      };
    }
    if (bod.type === BodType.Bod) {
      return {
        type: bod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_responder_herbieding',
        regelNaam: bod.alert ? 'Vierde Kleur / Conventie (NBB)' : 'Tweede bijbod (NBB)',
        familieId: 'nbb_responder_herbieding',
        familieNaam: 'NBB Biedermeijer Groen 2',
        beschrijving:
          bod.uitleg ??
          `NBB Biedermeijer Groen 2: Tweede bijbod van de antwoordende hand (${bod.niveau}${bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : ''})`,
        niveau: 1,
      };
    }
    if (bod.type === BodType.Pas) {
      return {
        type: 'natuurlijk',
        regelId: 'nbb_responder_herbieding_pas',
        regelNaam: 'Pas (Tweede bijbod NBB)',
        familieId: 'nbb_responder_herbieding',
        familieNaam: 'NBB Biedermeijer Groen 2',
        beschrijving: bod.uitleg ?? 'NBB Biedermeijer Groen 2: Pas als tweede bijbod van de antwoordende hand',
        niveau: 1,
      };
    }
  }

  // 0d. Controleer NBB Informatiedoublet & 1SA-volgbod (NBB Biedermeijer Groen 4)
  if (bod.type === BodType.Double) {
    return {
      type: 'conventie',
      regelId: 'nbb_informatiedoublet',
      regelNaam: 'Informatiedoublet (NBB)',
      familieId: 'nbb_informatiedoublet',
      familieNaam: 'NBB Biedermeijer Groen 4',
      beschrijving:
        bod.uitleg ??
        'NBB Biedermeijer Groen 4: Informatiedoublet (13+ punten, openingskracht, kort in openingskleur, tolerantie)',
      niveau: 1,
    };
  }

  const isVolgbod1SA =
    bod.niveau === 1 &&
    bod.kleur === BiedKleur.SansAtout &&
    (bod.uitleg?.toLowerCase().includes('1sa-volgbod') ||
      (effectieveContext.ronde === 'volgbod' &&
        effectieveContext.biedverloop?.some(
          (b) => b.type === BodType.Bod && b.kleur !== BiedKleur.SansAtout
        )));

  if (isVolgbod1SA) {
    return {
      type: 'conventie',
      regelId: 'nbb_1sa_volgbod',
      regelNaam: '1SA-volgbod (NBB)',
      familieId: 'nbb_informatiedoublet',
      familieNaam: 'NBB Biedermeijer Groen 4',
      beschrijving:
        bod.uitleg ??
        'NBB Biedermeijer Groen 4: 1SA-volgbod (15-17 HCP, evenwichtig, met stop in de geopende kleur)',
      niveau: 1,
    };
  }

  if (isInformationalDoubleSituation(effectieveContext)) {
    const isCuebod = bod.alert || bod.uitleg?.toLowerCase().includes('cuebod');
    return {
      type: isCuebod ? 'conventie' : 'natuurlijk',
      regelId: 'nbb_antwoord_informatiedoublet',
      regelNaam: isCuebod ? 'Cuebod (NBB)' : 'Antwoord op informatiedoublet (NBB)',
      familieId: 'nbb_informatiedoublet',
      familieNaam: 'NBB Biedermeijer Groen 4',
      beschrijving:
        bod.uitleg ??
        `NBB Biedermeijer Groen 4: Antwoord op informatiedoublet (${bod.niveau}${bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : ''})`,
      niveau: 1,
    };
  }

  // 0c. Controleer NBB Volgbiedingen en Antwoorden (NBB Biedermeijer Groen 3) situaties
  const nbbVolgSituatie = analyseerVolgbodSituatie(effectieveContext);
  if (nbbVolgSituatie) {
    if (
      nbbVolgSituatie.isAdvancer &&
      nbbVolgSituatie.partnerKleur === BiedKleur.SansAtout
    ) {
      const isStaymanCuebod = bod.alert || bod.uitleg?.toLowerCase().includes('stayman');
      return {
        type: isStaymanCuebod ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_reactie_1sa_volgbod',
        regelNaam: isStaymanCuebod ? 'Cuebod Stayman na 1SA-volgbod (NBB)' : 'Reactie op 1SA-volgbod (NBB)',
        familieId: 'nbb_informatiedoublet',
        familieNaam: 'NBB Biedermeijer Groen 4',
        beschrijving:
          bod.uitleg ??
          `NBB Biedermeijer Groen 4: Reactie op 1SA-volgbod (${bod.niveau ?? ''}${bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : ''})`,
        niveau: 1,
      };
    }
    const nbbBod = nbbVolgSituatie.isAdvancer
      ? bepaalNbbAdvancerBod(hand, effectieveContext)
      : bepaalNbbVolgbod(hand, effectieveContext);

    if (
      nbbBod &&
      nbbBod.type === bod.type &&
      (bod.type === BodType.Pas ||
        (nbbBod.niveau === bod.niveau && nbbBod.kleur === bod.kleur))
    ) {
      return {
        type: nbbBod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_volgbod',
        regelNaam: nbbVolgSituatie.isAdvancer ? 'Antwoord op volgbod (NBB)' : 'Volgbod (NBB)',
        familieId: 'nbb_volgboden',
        familieNaam: 'NBB Biedermeijer Groen 3',
        beschrijving:
          bod.uitleg ??
          nbbBod.uitleg ??
          (nbbVolgSituatie.isAdvancer
            ? 'NBB Biedermeijer Groen 3: Antwoord op volgbod'
            : 'NBB Biedermeijer Groen 3: Volgbod conform de regel van twee en drie'),
        niveau: 1,
      };
    }
    if (bod.type === BodType.Bod) {
      return {
        type: bod.alert ? 'conventie' : 'natuurlijk',
        regelId: 'nbb_volgbod',
        regelNaam: bod.alert ? 'Cuebid / Conventie (NBB)' : 'Volgbod (NBB)',
        familieId: 'nbb_volgboden',
        familieNaam: 'NBB Biedermeijer Groen 3',
        beschrijving:
          bod.uitleg ??
          `NBB Biedermeijer Groen 3: ${
            nbbVolgSituatie.isAdvancer ? 'Antwoord op volgbod' : 'Volgbod'
          } (${bod.niveau}${bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : ''})`,
        niveau: 1,
      };
    }
    if (bod.type === BodType.Pas) {
      return {
        type: 'natuurlijk',
        regelId: 'nbb_volgbod_pas',
        regelNaam: 'Pas (Regel van twee en drie NBB)',
        familieId: 'nbb_volgboden',
        familieNaam: 'NBB Biedermeijer Groen 3',
        beschrijving:
          bod.uitleg ??
          'NBB Biedermeijer Groen 3: Pas (onvoldoende speelslagenkracht volgens de regel van twee en drie)',
        niveau: 1,
      };
    }
  }

  // 1. Zoek eerst of een ingeschakelde conventieregel uit het actieve systeem dit bod verklaart
  for (const familie of systeem.families) {
    if (!familie.ingeschakeld) {
      continue;
    }
    for (const regel of familie.regels) {
      if (
        regel.bod.type === bod.type &&
        regel.bod.niveau === bod.niveau &&
        regel.bod.kleur === bod.kleur
      ) {
        if (evalueerRegel(regel, hand, effectieveContext)) {
          return {
            type: 'conventie',
            regelId: regel.id,
            regelNaam: regel.naam,
            familieId: familie.id,
            familieNaam: familie.naam,
            beschrijving: regel.beschrijving ?? regel.naam,
            niveau: 1,
          };
        }
      }
    }
  }

  // 2. Pas-besluiten conform WBF Law 18A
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

  // 3. Redouble
  if (bod.type === BodType.Redouble) {
    return {
      type: 'tactisch',
      regelNaam: 'Redouble (XX)',
      familieNaam: 'Competitief Bieden',
      beschrijving: 'Redoublet conform WBF Law 18 & Law 19 (kracht of vlucht)',
      niveau: 1,
    };
  }

  // 4. Natuurlijke biedingen (WBF Law 18E)
  const symbool = bod.kleur ? KLEUR_SYMBOLEN[bod.kleur] : '';
  const kleurNaam = bod.kleur ? KLEUR_NAMEN[bod.kleur] : '';

  // 1SA opening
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

  // Preëmptief 3-niveau bod
  if (bod.niveau === 3 && bod.kleur && bod.kleur !== BiedKleur.SansAtout) {
    return {
      type: 'tactisch',
      regelNaam: `Preempt 3${symbool}`,
      familieNaam: 'Preëmpts',
      beschrijving: `Preëmptief blokbod op 3-hoogte (WBF Law 18A/18E): 7-kaart ${kleurNaam} met obstructieve intentie`,
      niveau: 1,
    };
  }

  // Natuurlijke 5-kaart hoog (1♠ of 1♥)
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

  // Natuurlijke lage kleur (1♦ of 1♣)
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

  // Algemene natuurlijke fallback
  return {
    type: 'natuurlijk',
    regelNaam: `Bod ${bod.niveau}${symbool}`,
    familieNaam: 'Natuurlijke Basissystemen',
    beschrijving: `Natuurlijk bod ${bod.niveau}${symbool} (${kleurNaam}) conform WBF Law 18E`,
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
  const effectiefSysteem = systeem ?? getActiefBiedSysteem();

  // Bepaal eventuele fitkleur voor Goren fitpunten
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

  const jsonSysteem = getActiefJsonSysteem();
  const jsonMatch = vindMatchendeJsonRegel(bod, hand, context, jsonSysteem);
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
