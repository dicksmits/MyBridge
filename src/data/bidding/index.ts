/**
 * Centrale JSON Loader & Index voor Biedsystemen (Fase 3a).
 * Laadt en exporteert alle basis families, regels en ingebouwde systeemprofielen.
 */

import {
  normaliseerSysteemUitkomsten,
  type BiedFamilie,
  type BiedRegel,
  type BiedSysteemProfiel,
  type MeertaligeBiedTekst,
  type ValidatieResultaat,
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
import multi2dData from './rules/multi-2d.json';
import zwakkeTweeData from './rules/zwakke-twee.json';
import zwakkeTweeOgustData from './rules/zwakke-twee-5-6-ogust.json';
import rkcbData from './rules/rkcb.json';
import klassiekBlackwoodData from './rules/klassiek-blackwood.json';
import avarelliData from './rules/avarelli.json';
import gerberData from './rules/gerber.json';
import preemptsNormaalData from './rules/preempts-normaal.json';
import preemptsAgressiefData from './rules/preempts-agressief.json';
import opening1sa1517Data from './rules/opening-1sa-15-17.json';
import opening1sa1214Data from './rules/opening-1sa-12-14.json';
import staymanKlassiekData from './rules/stayman-klassiek.json';
import puppetStayman1saData from './rules/puppet-stayman-1sa.json';
import opening2saData from './rules/opening-2sa.json';
import gambling3saData from './rules/gambling-3sa.json';
import stayman2saKlassiekData from './rules/stayman-2sa-klassiek.json';
import niemeijer2saData from './rules/niemeijer-2sa.json';
import minorTransfersUitData from './rules/minor-transfers-uit.json';
import minorTransfers2s3cData from './rules/minor-transfers-2s-3c.json';
import minorTransfersFourSuitData from './rules/minor-transfers-four-suit.json';
import jacobyTransfersData from './rules/jacoby-transfers.json';
import texasTransfersData from './rules/texas-transfers.json';
import opening1VijfkaartHoogData from './rules/opening-1-vijfkaart-hoog.json';
import opening1Montreal4432Data from './rules/opening-1-montreal-4432.json';
import opening1VierkaartHoogData from './rules/opening-1-vierkaart-hoog.json';
import minorRaisesNatuurlijkData from './rules/minor-raises-natuurlijk.json';
import invertedMinorsData from './rules/inverted-minors.json';
import majorRaisesStandaardData from './rules/major-raises-standaard.json';
import bergenRaisesData from './rules/bergen-raises.json';
import checkbackUitData from './rules/checkback-uit.json';
import checkbackNmfData from './rules/checkback-nmf.json';
import xySaData from './rules/xy-sa.json';
import negatiefDoubletData from './rules/negatief-doublet.json';
import steunDoubletData from './rules/steun-doublet.json';
import responsiefDoubletData from './rules/responsief-doublet.json';
import heropeningsDoubletData from './rules/heropenings-doublet.json';
import maximaalDoubletData from './rules/maximaal-doublet.json';
import lightnerDoubletData from './rules/lightner-doublet.json';
import strafdoublet1saData from './rules/strafdoublet-1sa.json';
import zwakkeSprongvolgbiedingenData from './rules/zwakke-sprongvolgbiedingen.json';
import intermediateSprongvolgbiedingenData from './rules/intermediate-sprongvolgbiedingen.json';
import michaelsUnusual2saData from './rules/michaels-unusual-2sa.json';
import ghestemData from './rules/ghestem.json';
import verdedigingMultiMuiderbergData from './rules/verdediging-multi-muiderberg.json';
import truscottJordan2saData from './rules/truscott-jordan-2sa.json';
import landyData from './rules/landy.json';
import cappellettiData from './rules/cappelletti.json';
import druryData from './rules/drury.json';
import transferWalsh1cData from './rules/transfer-walsh-1c.json';
import tweeOverEenGfData from './rules/twee-over-een-gf.json';
import sefSterkeOpeningData from './rules/sef-sterke-opening.json';
import roudiData from './rules/roudi.json';
import derdeKleurForcingData from './rules/derde-kleur-forcing.json';
import benji2c2dData from './rules/benji-2c-2d.json';
import sterke2dRelaisData from './rules/sterke-2d-relais.json';

import groenSysData from './systems/nbb-biedermeijer-groen.json';
import blauwSysData from './systems/nbb-biedermeijer-blauw.json';
import acolSysData from './systems/acol-standaard.json';
import leSefSysData from './systems/le-sef.json';
import standaardHoogSysData from '../../../bidding-systems/standaard-vijfkaart-hoog.json';
import standaardHoogClubspelersSysData from '../../../bidding-systems/nbb-standaard-hoog-clubspelers.json';

const STANDAARD_LAATST_GEWIJZIGD = '2026-11-14T00:00:00.000Z';

function normaliseerStandaardSysteem(raw: unknown): BiedSysteemProfiel {
  const r = raw as Record<string, unknown>;
  const naamI18n =
    (r.naamI18n as MeertaligeBiedTekst) ??
    (typeof r.naam === 'object' && r.naam !== null ? (r.naam as MeertaligeBiedTekst) : undefined);
  const naamStr = typeof r.naam === 'string' ? r.naam : (r.naam as any)?.nl ?? 'Biedsysteem';
  return {
    ...(r as any),
    naam: naamStr,
    ...(naamI18n ? { naamI18n } : {}),
    ingebouwd: true,
    isStandaard: true,
    isReadOnly: true,
    schemaVersie: (r.schemaVersie as number) ?? 1,
    laatstGewijzigd: (r.laatstGewijzigd as string) ?? STANDAARD_LAATST_GEWIJZIGD,
    uitkomsten: normaliseerSysteemUitkomsten(
      (r.uitkomsten ?? r.tegenspel) as any,
      r.uitkomenEnSignaleren as any
    ),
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
  ...(multi2dData as BiedRegel[]),
  ...(zwakkeTweeData as BiedRegel[]),
  ...(zwakkeTweeOgustData as BiedRegel[]),
  ...(rkcbData as BiedRegel[]),
  ...(klassiekBlackwoodData as BiedRegel[]),
  ...(avarelliData as BiedRegel[]),
  ...(gerberData as BiedRegel[]),
  ...(preemptsNormaalData as BiedRegel[]),
  ...(preemptsAgressiefData as BiedRegel[]),
  ...(opening1sa1517Data as BiedRegel[]),
  ...(opening1sa1214Data as BiedRegel[]),
  ...(staymanKlassiekData as BiedRegel[]),
  ...(puppetStayman1saData as BiedRegel[]),
  ...(opening2saData as BiedRegel[]),
  ...(gambling3saData as BiedRegel[]),
  ...(stayman2saKlassiekData as BiedRegel[]),
  ...(niemeijer2saData as BiedRegel[]),
  ...(minorTransfersUitData as BiedRegel[]),
  ...(minorTransfers2s3cData as BiedRegel[]),
  ...(minorTransfersFourSuitData as BiedRegel[]),
  ...(jacobyTransfersData as BiedRegel[]),
  ...(texasTransfersData as BiedRegel[]),
  ...(opening1VijfkaartHoogData as BiedRegel[]),
  ...(opening1Montreal4432Data as BiedRegel[]),
  ...(opening1VierkaartHoogData as BiedRegel[]),
  ...(minorRaisesNatuurlijkData as BiedRegel[]),
  ...(invertedMinorsData as BiedRegel[]),
  ...(majorRaisesStandaardData as BiedRegel[]),
  ...(bergenRaisesData as BiedRegel[]),
  ...(checkbackUitData as BiedRegel[]),
  ...(checkbackNmfData as BiedRegel[]),
  ...(xySaData as BiedRegel[]),
  ...(negatiefDoubletData as BiedRegel[]),
  ...(steunDoubletData as BiedRegel[]),
  ...(responsiefDoubletData as BiedRegel[]),
  ...(heropeningsDoubletData as BiedRegel[]),
  ...(maximaalDoubletData as BiedRegel[]),
  ...(lightnerDoubletData as BiedRegel[]),
  ...(strafdoublet1saData as BiedRegel[]),
  ...(zwakkeSprongvolgbiedingenData as BiedRegel[]),
  ...(intermediateSprongvolgbiedingenData as BiedRegel[]),
  ...(michaelsUnusual2saData as BiedRegel[]),
  ...(ghestemData as BiedRegel[]),
  ...(verdedigingMultiMuiderbergData as BiedRegel[]),
  ...(truscottJordan2saData as BiedRegel[]),
  ...(landyData as BiedRegel[]),
  ...(cappellettiData as BiedRegel[]),
  ...(druryData as BiedRegel[]),
  ...(transferWalsh1cData as BiedRegel[]),
  ...(tweeOverEenGfData as BiedRegel[]),
  ...(sefSterkeOpeningData as BiedRegel[]),
  ...(roudiData as BiedRegel[]),
  ...(derdeKleurForcingData as BiedRegel[]),
  ...(benji2c2dData as BiedRegel[]),
  ...(sterke2dRelaisData as BiedRegel[]),
];

export const INGEBOUWDE_JSON_SYSTEMEN: BiedSysteemProfiel[] = [
  normaliseerStandaardSysteem(groenSysData),
  normaliseerStandaardSysteem(blauwSysData),
  normaliseerStandaardSysteem(standaardHoogSysData),
  normaliseerStandaardSysteem(standaardHoogClubspelersSysData),
  normaliseerStandaardSysteem(acolSysData),
  normaliseerStandaardSysteem(leSefSysData),
];

/**
 * Centrale gedeelde default systeemkaart voor zowel de MyBridge-app als de benchmark-runner (Sessie 318):
 * NBB Standaard Hoog voor clubspelers (5-kaart hoog, 1SA 15–17, sterke 2♣, zwakke tweeën, splinters, controlebiedingen, RKCB).
 */
export const DEFAULT_BIDDING_SYSTEM_ID = 'nbb-standaard-hoog-clubspelers';

export interface OpgelosteSysteemRegels {
  regels: BiedRegel[];
  validatie: ValidatieResultaat;
}

const INGEBOUWD_OPGELOSTE_REGELS_CACHE = new WeakMap<
  BiedSysteemProfiel,
  OpgelosteSysteemRegels
>();

/**
 * Voegt basisregels, `disabledRuleIds`, `ruleOverrides` en `customRules` samen tot
 * de effectieve regelset voor `jsonBiddingEngine` en valideert deze via `valideerBiedSysteemData`.
 */
export function resolveBiedSysteemRegels(
  profiel: BiedSysteemProfiel,
  basisRegels: BiedRegel[] = ALLE_BASIS_REGELS,
  basisFamilies: BiedFamilie[] = ALLE_BASIS_FAMILIES
): OpgelosteSysteemRegels {
  const isCachebaarIngebouwd =
    profiel.ingebouwd === true &&
    profiel.isReadOnly === true &&
    basisRegels === ALLE_BASIS_REGELS &&
    basisFamilies === ALLE_BASIS_FAMILIES;
  if (isCachebaarIngebouwd) {
    const gecacht = INGEBOUWD_OPGELOSTE_REGELS_CACHE.get(profiel);
    if (gecacht) {
      return gecacht;
    }
  }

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

  const resultaat: OpgelosteSysteemRegels = {
    regels: effectieveRegels,
    validatie,
  };
  if (isCachebaarIngebouwd) {
    INGEBOUWD_OPGELOSTE_REGELS_CACHE.set(profiel, resultaat);
  }
  return resultaat;
}
