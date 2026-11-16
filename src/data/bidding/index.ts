/**
 * Centrale JSON Loader & Index voor Biedsystemen (Fase 3a).
 * Laadt en exporteert alle basis families, regels en ingebouwde systeemprofielen.
 */

import type {
  BiedFamilie,
  BiedRegel,
  BiedSysteem,
  BiedSysteemProfiel,
  ValidatieResultaat,
} from '../../engine/biddingSchema';
import { valideerBiedSysteemData } from '../../engine/biddingValidator';
import { voegSysteemRegelsSamen, isFamilieActiefVoorSysteem } from '../../engine/jsonBiddingEngine';

import familiesData from './families.json';
import openingsData from './rules/openings.json';
import responsesData from './rules/responses.json';
import overcallsData from './rules/overcalls.json';
import preemptsAndSlamData from './rules/preempts-and-slam.json';
import rebidsData from './rules/rebids.json';
import reverseAndFourthSuitData from './rules/reverse-and-fourth-suit.json';
import lebensohlData from './rules/lebensohl.json';
import multiLandyData from './rules/multi-landy.json';
import dontData from './rules/dont.json';
import muiderbergData from './rules/muiderberg.json';
import zwakkeTweeData from './rules/zwakke-twee.json';
import zwakkeTweeOgustData from './rules/zwakke-twee-5-6-ogust.json';
import rkcbData from './rules/rkcb.json';
import klassiekBlackwoodData from './rules/klassiek-blackwood.json';
import avarelliData from './rules/avarelli.json';
import gerberData from './rules/gerber.json';
import preemptsNormaalData from './rules/preempts-normaal.json';
import preemptsAgressiefData from './rules/preempts-agressief.json';

import groenSysData from './systems/nbb-biedermeijer-groen.json';
import blauwSysData from './systems/nbb-biedermeijer-blauw.json';
import acolSysData from './systems/acol-standaard.json';

const STANDAARD_LAATST_GEWIJZIGD = '2026-11-14T00:00:00.000Z';

function normaliseerStandaardSysteem(raw: BiedSysteem): BiedSysteemProfiel {
  return {
    ...raw,
    ingebouwd: true,
    isStandaard: true,
    isReadOnly: true,
    schemaVersie: raw.schemaVersie ?? 1,
    laatstGewijzigd: raw.laatstGewijzigd ?? STANDAARD_LAATST_GEWIJZIGD,
  };
}

export const ALLE_BASIS_FAMILIES: BiedFamilie[] = familiesData as BiedFamilie[];

export const ALLE_BASIS_REGELS: BiedRegel[] = [
  ...(openingsData as BiedRegel[]),
  ...(responsesData as BiedRegel[]),
  ...(overcallsData as BiedRegel[]),
  ...(preemptsAndSlamData as BiedRegel[]),
  ...(rebidsData as BiedRegel[]),
  ...(reverseAndFourthSuitData as BiedRegel[]),
  ...(lebensohlData as BiedRegel[]),
  ...(multiLandyData as BiedRegel[]),
  ...(dontData as BiedRegel[]),
  ...(muiderbergData as BiedRegel[]),
  ...(zwakkeTweeData as BiedRegel[]),
  ...(zwakkeTweeOgustData as BiedRegel[]),
  ...(rkcbData as BiedRegel[]),
  ...(klassiekBlackwoodData as BiedRegel[]),
  ...(avarelliData as BiedRegel[]),
  ...(gerberData as BiedRegel[]),
  ...(preemptsNormaalData as BiedRegel[]),
  ...(preemptsAgressiefData as BiedRegel[]),
];

export const INGEBOUWDE_JSON_SYSTEMEN: BiedSysteemProfiel[] = [
  normaliseerStandaardSysteem(groenSysData as BiedSysteem),
  normaliseerStandaardSysteem(blauwSysData as BiedSysteem),
  normaliseerStandaardSysteem(acolSysData as BiedSysteem),
];

export interface OpgelosteSysteemRegels {
  regels: BiedRegel[];
  validatie: ValidatieResultaat;
}

/**
 * Voegt basisregels, `disabledRuleIds`, `ruleOverrides` en `customRules` samen tot
 * de effectieve regelset voor `jsonBiddingEngine` en valideert deze via `valideerBiedSysteemData`.
 */
export function resolveBiedSysteemRegels(
  profiel: BiedSysteemProfiel,
  basisRegels: BiedRegel[] = ALLE_BASIS_REGELS,
  basisFamilies: BiedFamilie[] = ALLE_BASIS_FAMILIES
): OpgelosteSysteemRegels {
  const { samengevoegdeBasis, alleRegels, customIds } = voegSysteemRegelsSamen(
    profiel,
    basisRegels
  );

  const validatie = valideerBiedSysteemData({
    systeem: profiel,
    regels: samengevoegdeBasis,
    families: basisFamilies,
  });

  const disabledSet = new Set(profiel.disabledRuleIds ?? []);
  const effectieveRegels = alleRegels.filter((regel) => {
    if (disabledSet.has(regel.id)) return false;
    if (!regel.standaardActief && !customIds.has(regel.id)) return false;
    return isFamilieActiefVoorSysteem(profiel, regel.familieId, basisFamilies);
  });

  return {
    regels: effectieveRegels,
    validatie,
  };
}
