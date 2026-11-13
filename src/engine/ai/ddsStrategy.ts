/**
 * Double Dummy Solver (DDS) analytische strategie voor Laag 3 van de AI-pipeline.
 *
 * Evalueert legale kaartkandidaten via de WASM DDS-solver (berekenDDS) om de zet
 * te kiezen die het mathematisch maximale aantal slagen voor de partij oplevert.
 */

import { berekenDDS } from '../double-dummy';
import { evalueerSpeelbareKaartenMetDds, type GespeeldeSlagKaart } from '../ddsCardEvaluation';
import { formatCardToTraceString } from '../bridge/playTracing';
import type { Deal, Kaart, Speler } from '../../types/cards';
import type { Denominatie } from '../../types/double-dummy';
import type { SpeelContext } from './playPipeline';

export interface DdsStrategieOpties {
  /**
   * Optionele deal-mapper die voor een specifieke zet de resulterende deal retourneert.
   */
  kandidaatDealMapper?: (
    kandidaat: Kaart,
    context: SpeelContext
  ) => Deal | Promise<Deal>;

  /**
   * Optionele directe evaluator voor testdoeleinden of gesimuleerde evaluaties.
   */
  kandidaatEvaluator?: (
    kandidaat: Kaart,
    context: SpeelContext
  ) => number | Promise<number>;

  /**
   * Drempel: roep DDS alleen aan als er minimaal dit aantal legale kaarten is (standaard: 2).
   */
  minimaleOpties?: number;
}

export interface DdsKandidaatEvaluatie {
  kaart: Kaart;
  cardString: string;
  expectedTricks: number;
  isOptimal: boolean;
}

export interface DdsKandidatenEvaluatieResultaat {
  optimaleKaarten: Kaart[];
  optimaleCardStrings: string[];
  maxSlagen: number;
  evaluaties: DdsKandidaatEvaluatie[];
}

const VOLGENDE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const VORIGE_SPELER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'west',
  east: 'north',
  south: 'east',
  west: 'south',
};

function isVolledige52KaartDeal(deal?: Deal): deal is Deal {
  if (!deal) return false;
  return (
    deal.north.length === 13 &&
    deal.east.length === 13 &&
    deal.south.length === 13 &&
    deal.west.length === 13
  );
}

function bouwHuidigeSlagVoorDds(context: SpeelContext): GespeeldeSlagKaart[] {
  if (context.huidigeSlagSpelers && context.huidigeSlagSpelers.length === context.huidigeSlag.length) {
    return [...context.huidigeSlagSpelers];
  }
  if (!context.positie || context.huidigeSlag.length === 0) {
    return [];
  }
  // Leid voorafgaande spelers kloksgewijs achteruit af vanaf huidige positie
  const spelers: Speler[] = [];
  let cursor = context.positie;
  for (let i = 0; i < context.huidigeSlag.length; i++) {
    cursor = VORIGE_SPELER_MAP[cursor];
    spelers.unshift(cursor);
  }
  return context.huidigeSlag.map((kaart, idx) => ({
    speler: spelers[idx] ?? VOLGENDE_SPELER_MAP[context.positie!],
    kaart,
  }));
}

/**
 * Berekent de verwachte slagopbrengst voor een specifieke kandidaat-kaart via DDS.
 */
export async function evalueerKaartMetDds(
  kandidaat: Kaart,
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<number> {
  if (opties?.kandidaatEvaluator) {
    return await opties.kandidaatEvaluator(kandidaat, context);
  }

  let dealToEval: Deal | undefined;
  if (opties?.kandidaatDealMapper) {
    dealToEval = await opties.kandidaatDealMapper(kandidaat, context);
  } else if (context.deal) {
    dealToEval = context.deal;
  }

  if (!dealToEval) {
    throw new Error('Geen deal beschikbaar om DDS-evaluatie uit te voeren.');
  }

  const troefDenom: Denominatie = context.troef ?? 'sans_atout';
  const ddsResultaat = await berekenDDS(dealToEval, troefDenom);

  const positie: Speler = context.positie ?? 'north';
  const isNoordZuid = positie === 'north' || positie === 'south';

  return isNoordZuid
    ? ddsResultaat.maxSlagenPartij.ns
    : ddsResultaat.maxSlagenPartij.ew;
}

/**
 * Evalueert alle legale kandidaatkaarten met de DDS en retourneert per kandidaat
 * het verwachte aantal slagen en welke kaart(en) DDS-optimaal zijn.
 */
export async function evalueerKandidatenMetDds(
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<DdsKandidatenEvaluatieResultaat | undefined> {
  const { legaleKaarten } = context;

  const drempel = opties?.minimaleOpties ?? 2;
  if (!legaleKaarten || legaleKaarten.length < drempel) {
    return undefined;
  }

  const hasCustomOpties = Boolean(opties?.kandidaatEvaluator || opties?.kandidaatDealMapper);
  if (!hasCustomOpties && !isVolledige52KaartDeal(context.deal)) {
    return undefined;
  }

  try {
    const rawEntries: Array<{ kaart: Kaart; expectedTricks: number }> = [];

    if (!hasCustomOpties && isVolledige52KaartDeal(context.deal) && context.positie) {
      const troefDenom: Denominatie = context.troef ?? 'sans_atout';
      const huidigeSlag = bouwHuidigeSlagVoorDds(context);
      const leadKleur = context.huidigeSlag[0]?.kleur ?? null;

      const handEval = evalueerSpeelbareKaartenMetDds({
        deal: context.deal,
        troef: troefDenom,
        spelerAanZet: context.positie,
        leadKleur,
        huidigeSlag,
      });

      for (const kandidaat of legaleKaarten) {
        const match = handEval.evaluaties.find(
          (ev) => ev.kaart.kleur === kandidaat.kleur && ev.kaart.rang === kandidaat.rang
        );
        rawEntries.push({
          kaart: kandidaat,
          expectedTricks: match ? match.slagen : handEval.basisSlagen,
        });
      }
    } else {
      for (const kandidaat of legaleKaarten) {
        const slagen = await evalueerKaartMetDds(kandidaat, context, opties);
        rawEntries.push({ kaart: kandidaat, expectedTricks: slagen });
      }
    }

    if (rawEntries.length === 0) {
      return undefined;
    }

    const maxSlagen = Math.max(...rawEntries.map((e) => e.expectedTricks));
    const evaluaties: DdsKandidaatEvaluatie[] = rawEntries.map((entry) => ({
      kaart: entry.kaart,
      cardString: formatCardToTraceString(entry.kaart),
      expectedTricks: entry.expectedTricks,
      isOptimal: entry.expectedTricks === maxSlagen,
    }));

    const optimaleEvaluaties = evaluaties.filter((e) => e.isOptimal);

    return {
      optimaleKaarten: optimaleEvaluaties.map((e) => e.kaart),
      optimaleCardStrings: optimaleEvaluaties.map((e) => e.cardString),
      maxSlagen,
      evaluaties,
    };
  } catch {
    return undefined;
  }
}

/**
 * Laag 3 Analytische Kiezer: kiest de kaart met het maximale aantal DDS-slagen.
 * Bevat slimme drempels en transparante fallback (Punt 1 & Punt 2).
 */
export async function ddsAnalytischeKiezer(
  context: SpeelContext,
  opties?: DdsStrategieOpties
): Promise<Kaart | undefined> {
  const { legaleKaarten } = context;

  // Slimme drempel 1: Bij 0 of 1 opties is er geen afweging nodig (Laag 1 handelt dit sneller af)
  const drempel = opties?.minimaleOpties ?? 2;
  if (!legaleKaarten || legaleKaarten.length < drempel) {
    return undefined;
  }

  // Slimme drempel 2: Als er geen deal of evaluator voorhanden is, geruisloos terugvallen op Laag 2
  if (!opties?.kandidaatEvaluator && !opties?.kandidaatDealMapper && !context.deal) {
    return undefined;
  }

  try {
    let besteKaart: Kaart | undefined;
    let hoogsteSlagen = -1;

    for (const kandidaat of legaleKaarten) {
      const slagen = await evalueerKaartMetDds(kandidaat, context, opties);

      if (slagen > hoogsteSlagen) {
        hoogsteSlagen = slagen;
        besteKaart = kandidaat;
      }
    }

    return besteKaart;
  } catch {
    // Transparante fallback (Punt 1): bij fouten in de solver direct geruisloos terugvallen
    return undefined;
  }
}
