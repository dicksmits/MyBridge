/**
 * Centrale JSON Loader & Index voor Biedsystemen (Fase 3a).
 * Laadt en exporteert alle basis families, regels en ingebouwde systeemprofielen.
 */

import type { BiedFamilie, BiedRegel, BiedSysteem } from '../../engine/biddingSchema';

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

import groenSysData from './systems/nbb-biedermeijer-groen.json';
import blauwSysData from './systems/nbb-biedermeijer-blauw.json';
import acolSysData from './systems/acol-standaard.json';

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
];

export const INGEBOUWDE_JSON_SYSTEMEN: BiedSysteem[] = [
  groenSysData as BiedSysteem,
  blauwSysData as BiedSysteem,
  acolSysData as BiedSysteem,
];
