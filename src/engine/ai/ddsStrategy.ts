/**
 * Double Dummy Solver (DDS) analytische strategie voor Laag 3 van de AI-pipeline.
 *
 * Evalueert legale kaartkandidaten via de WASM DDS-solver (berekenDDS) om de zet
 * te kiezen die het mathematisch maximale aantal slagen voor de partij oplevert.
 */

import { berekenDDS } from '../double-dummy';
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
