import { useState, useRef, type ReactElement, type ChangeEvent, type FormEvent } from 'react';
import {
  type BiedSysteemDefinitie,
  type ConventieFamilie,
} from '../../types/bidding';
import {
  BESCHIKBARE_BIEDSYSTEMEN,
  getActiefBiedSysteem,
  setActiefBiedSysteem,
  getActiefJsonSysteem,
  setActiefJsonSysteem,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  maakBiedSysteem,
} from '../../engine/biddingEngine';
import {
  resolveBiedTekst,
  type BiedRegel,
  type BiedSysteemProfiel,
  type UitkomenEnSignalerenConfig,
  type UitkomstKleurStijl,
  type UitkomstSAStijl,
  type AhTegenKleurStijl,
  type AanloopStijl,
  type AfwerpStijl,
  type TellenStijl,
  normaliseerUitkomenEnSignaleren,
} from '../../engine/biddingSchema';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  bepaalStandaardUitkomenEnSignaleren,
  haalAlleSysteemFamiliesOp,
  haalFamiliesVoorHoofdstuk,
  maakOfBewerkCustomFamilieInProfiel,
  verwijderCustomFamilieUitProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomRegelUitProfiel,
  werkSysteemMetadataBijInProfiel,
  verwijderEigenSysteemVeilig,
  wisselFamilieOptieInProfiel,
  type DetailTabId,
} from '../../engine/systemCardHelpers';
import { useTranslation } from '../../i18n';
import { formatBod } from '../../i18n/bridgeFormat';
import {
  SysteemkaartPdfView,
  type SysteemkaartPdfVariant,
} from './convention/SysteemkaartPdfView';
import { ConventieJsonEditor } from './convention/ConventieJsonEditor';
import {
  VOORBEELD_BIEDSYSTEMEN,
  downloadVoorbeeldBiedSysteem,
} from '../../data/examplesRegistry';

export {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  maakOfBewerkCustomFamilieInProfiel,
  verwijderCustomFamilieUitProfiel,
  maakOfBewerkCustomRegelInProfiel,
  verwijderCustomRegelUitProfiel,
  werkSysteemMetadataBijInProfiel,
  verwijderEigenSysteemVeilig,
  wisselFamilieOptieInProfiel,
};

export type KleurNaam = 'klaveren' | 'ruiten' | 'harten' | 'schoppen';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../../data/bidding';
import {
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../../storage/userBiddingSystemStore';
import {
  exporteerVolledigProfielNaarJson,
  herstelVolledigProfielUitJson,
  userPreferencesStore,
  type ProfielHerstelModus,
} from '../../stores/userPreferencesStore';
import {
  voegSysteemRegelsSamen,
  isFamilieActiefVoorSysteem,
} from '../../engine/jsonBiddingEngine';
import {
  Settings2,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  X,
  Database,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Upload,
  Download,
  RotateCcw,
  Trash2,
  Printer,
  Plus,
  Sliders,
  ArrowLeft,
  FileText,
  FolderOpen,
  Code2,
} from 'lucide-react';

export interface SysteemkaartFaseDefinitie {
  nummer: 1 | 2 | 3 | 4 | 5;
  id: string;
  titel: string;
  subtitel: string;
  familieIds: string[];
}

export const SYSTEEMKAART_FASEN: readonly SysteemkaartFaseDefinitie[] = [
  {
    nummer: 1,
    id: 'algemeen-openingen',
    titel: 'Algemeen & Openingstijl',
    subtitel: '1SA-puntenrange, 2SA-opening, 4- of 5-kaart hoog, Montreal 4-4-3-2, sterke 2♣ en Zar-punten',
    familieIds: [
      'opening-1sa-15-17',
      'opening-1sa-12-14',
      'opening-2sa',
      'opening-1-vijfkaart-hoog',
      'opening-1-montreal-4432',
      'opening-1-vierkaart-hoog',
      'sterke-2klaver',
    ],
  },
  {
    nummer: 2,
    id: 'bijbiedingen-herbiedingen',
    titel: 'Bijbiedingen & Herbiedingen',
    subtitel: 'Stayman / Puppet Stayman, Niemeijer, Jacoby / Texas / Minor Transfers, Raises, Checkback / XY-SA, Herbiedingen, Reverse en 4e kleur',
    familieIds: [
      'stayman-klassiek',
      'puppet-stayman-1sa',
      'stayman-2sa-klassiek',
      'niemeijer-2sa',
      'jacoby-transfers',
      'texas-transfers',
      'minor-transfers-uit',
      'minor-transfers-2s-3c',
      'minor-transfers-four-suit',
      'minor-raises-natuurlijk',
      'inverted-minors',
      'major-raises-standaard',
      'bergen-raises',
      'checkback-uit',
      'checkback-nmf',
      'xy-sa',
      'herbiedingen',
      'reverse',
      'vierde-kleur',
    ],
  },
  {
    nummer: 3,
    id: 'volgbiedingen-preempts',
    titel: 'Volgbiedingen & Informatiedoublet',
    subtitel:
      '1- en 2-niveau kleurvolgbod, Take-out doublet, Zwakke Twee, Ogust, Muiderberg en 3-niveau preëmpts',
    familieIds: [
      'volgbieden',
      'zwakke-sprongvolgbiedingen',
      'intermediate-sprongvolgbiedingen',
      'michaels-unusual-2sa',
      'ghestem',
      'informatiedoublet',
      'negatief-doublet',
      'steun-doublet',
      'responsief-doublet',
      'heropenings-doublet',
      'maximaal-doublet',
      'muiderberg',
      'multi-2d',
      'zwakke-twee',
      'zwakke-twee-5-6-ogust',
      'preempts-normaal',
      'preempts-agressief',
      'verdediging-multi-muiderberg',
    ],
  },
  {
    nummer: 4,
    id: 'verdediging-1sa',
    titel: 'Verdediging tegen 1SA',
    subtitel: 'Multi-Landy, DONT, Strafdoublet tegen 1SA en Lebensohl na tussenbod op 1SA',
    familieIds: ['multi-landy', 'dont', 'strafdoublet-1sa', 'lebensohl'],
  },
  {
    nummer: 5,
    id: 'slembieden',
    titel: 'Slembieden',
    subtitel: 'RKCB 4SA, Klassiek Blackwood, Avarelli 4SA, Gerber 4♣, Kwantitatieve 4SA, Gemengde Cuebids en Lightner Doublet',
    familieIds: [
      'rkcb',
      'klassiek-blackwood',
      'avarelli',
      'gerber',
      'kwantitatief-4sa',
      'gemengde-cuebids',
      'lightner-doublet',
    ],
  },
] as const;

export interface SysteemConflict {
  id: string;
  titel: string;
  uitleg: string;
  betrokkenFamilies: string[];
}

/**
 * Detecteert inhoudelijke bridge-conflicten tussen tegelijk ingeschakelde conventiefamilies.
 */
export function detecteerSysteemConflicten(profiel: BiedSysteemProfiel): SysteemConflict[] {
  const conflicten: SysteemConflict[] = [];
  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const isActief = (famId: string): boolean =>
    isFamilieActiefVoorSysteem(profiel, famId, alleFamilies);

  const actieve1saVerdedigingFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'verdediging-1sa' && isActief(f.id)
  );
  if (actieve1saVerdedigingFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-1sa-verdediging',
      titel: 'Conflict bij verdediging tegen 1SA: meerdere verdedigingsconventies tegelijk actief',
      uitleg: `Meerdere exclusieve 1SA-verdedigingen staan tegelijk actief (${actieve1saVerdedigingFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Deze kennen verschillende betekenissen toe aan X en 2♣/2♦/2♥/2♠ na 1SA. Kies één eenduidige verdediging.`,
      betrokkenFamilies: actieve1saVerdedigingFamilies.map((f) => f.id),
    });
  }

  if (isActief('dont')) {
    const disabledSet = new Set(profiel.disabledRuleIds ?? []);
    const customRegels = [...(profiel.customRegels ?? []), ...(profiel.customRules ?? [])];
    const customStraf1sa = customRegels.filter((r) => {
      if (disabledSet.has(r.id) || r.familieId === 'dont') return false;
      if (!isActief(r.familieId)) return false;
      const isDoublet = r.bod.trim().toUpperCase() === 'X';
      const patroon = r.condities?.biedverloopPatroon ?? '';
      return isDoublet && /1sa/i.test(patroon);
    });
    if (customStraf1sa.length > 0) {
      const betrokken = Array.from(
        new Set(['dont', ...customStraf1sa.map((r) => r.familieId)])
      );
      conflicten.push({
        id: 'conflict-custom-strafdoublet-dont',
        titel: 'Conflict bij verdediging tegen 1SA: eigen Strafdoublet én DONT actief',
        uitleg:
          'DONT gebruikt het Doublet na 1SA kunstmatig voor een onbekend 1-kleurenspel (6+ kaart), waardoor een eigen strafdoublet tegen 1SA hiermee botst. Schakel DONT uit of pas uw eigen regel aan.',
        betrokkenFamilies: betrokken,
      });
    }
  }

  const actieveTweeFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'twee-openingen' && isActief(f.id)
  );
  if (actieveTweeFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-2-openingen',
      titel: 'Overlap op 2-niveau: meerdere 2-openingconventies tegelijk actief',
      uitleg: `Meerdere exclusieve 2-openingconventies staan actief (${actieveTweeFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Schakel één eenduidige afspraak voor 2♦/2♥/2♠ in.`,
      betrokkenFamilies: actieveTweeFamilies.map((f) => f.id),
    });
  }

  if (isActief('multi-2d')) {
    const disabledSet = new Set(profiel.disabledRuleIds ?? []);
    const customRegels = [...(profiel.customRegels ?? []), ...(profiel.customRules ?? [])];
    const custom2dOpeningen = customRegels.filter((r) => {
      if (disabledSet.has(r.id) || r.familieId === 'multi-2d') return false;
      if (r.biedFase !== 'opening') return false;
      const bodNorm = r.bod.trim().toUpperCase();
      return bodNorm === '2D' || bodNorm === '2R';
    });
    if (custom2dOpeningen.length > 0) {
      const betrokken = Array.from(
        new Set(['multi-2d', ...custom2dOpeningen.map((r) => r.familieId)])
      );
      conflicten.push({
        id: 'conflict-custom-zwakke-2d-multi',
        titel: 'Conflict bij 2♦-opening: eigen 2♦-regel én Multi 2♦ tegelijk actief',
        uitleg:
          'Multi 2♦ gebruikt het 2♦-openingsbod kunstmatig (zwakke 2♥/2♠ en optionele varianten) en botst met een eigen natuurlijke of zwakke 2♦-openingsregel. Schakel een van beide uit.',
        betrokkenFamilies: betrokken,
      });
    }
  }

  if (isActief('muiderberg')) {
    const disabledSet = new Set(profiel.disabledRuleIds ?? []);
    const customRegels = [...(profiel.customRegels ?? []), ...(profiel.customRules ?? [])];
    const custom2hsOpeningen = customRegels.filter((r) => {
      if (disabledSet.has(r.id) || r.familieId === 'muiderberg') return false;
      if (r.biedFase !== 'opening') return false;
      const bodNorm = r.bod.trim().toUpperCase();
      return bodNorm === '2H' || bodNorm === '2S';
    });
    if (custom2hsOpeningen.length > 0) {
      const betrokken = Array.from(
        new Set(['muiderberg', ...custom2hsOpeningen.map((r) => r.familieId)])
      );
      conflicten.push({
        id: 'conflict-custom-zwakke-2hs-muiderberg',
        titel: 'Conflict bij 2♥/2♠-opening: eigen 2♥/2♠-regel én Muiderberg tegelijk actief',
        uitleg:
          'Muiderberg gebruikt 2♥/2♠ als tweekleurenopening (5-kaart hoog + 4+ lage kleur) en botst met een eigen zwakke 2♥- of 2♠-openingsregel. Schakel een van beide uit.',
        betrokkenFamilies: betrokken,
      });
    }
  }

  const actieve1saRangeFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'opening-1sa-range' && isActief(f.id)
  );
  if (actieve1saRangeFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-1sa-ranges',
      titel: 'Dubbele 1SA-openingsrange actief (12–14 én 15–17 HCP)',
      uitleg: `Meerdere exclusieve 1SA-ranges staan tegelijk actief (${actieve1saRangeFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige 1SA-puntenrange.`,
      betrokkenFamilies: actieve1saRangeFamilies.map((f) => f.id),
    });
  }

  const actieveStayman1saFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'stayman-1sa' && isActief(f.id)
  );
  if (actieveStayman1saFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-stayman-1sa',
      titel: 'Conflict bij 2♣ na 1SA: Klassiek Stayman én Puppet Stayman tegelijk actief',
      uitleg: `Meerdere exclusieve 1SA-Staymanvarianten staan tegelijk actief (${actieveStayman1saFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige afspraak voor 2♣ na 1SA.`,
      betrokkenFamilies: actieveStayman1saFamilies.map((f) => f.id),
    });
  }

  const actieveStayman2saFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'stayman-2sa' && isActief(f.id)
  );
  if (actieveStayman2saFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-stayman-2sa',
      titel: 'Conflict bij 3♣ na 2SA: Klassiek 2SA Stayman én Niemeijer tegelijk actief',
      uitleg: `Meerdere exclusieve 2SA-Staymanvarianten staan tegelijk actief (${actieveStayman2saFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige afspraak voor 3♣ na 2SA.`,
      betrokkenFamilies: actieveStayman2saFamilies.map((f) => f.id),
    });
  }

  const actieveMinorTransferFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'minor-transfers-1sa' && isActief(f.id)
  );
  if (actieveMinorTransferFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-minor-transfers-1sa',
      titel: 'Conflict bij lage-kleur-transfers na 1SA: meerdere varianten tegelijk actief',
      uitleg: `Meerdere exclusieve minor-transfervarianten na 1SA staan tegelijk actief (${actieveMinorTransferFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige afspraak voor 2♠/2SA/3♣ na 1SA.`,
      betrokkenFamilies: actieveMinorTransferFamilies.map((f) => f.id),
    });
  }

  const actieveAzenFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'azen-vragen' && isActief(f.id)
  );
  if (actieveAzenFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-azen-vragen',
      titel: 'Conflict bij slem-azenvraag: meerdere 4SA-conventies tegelijk actief',
      uitleg: `Meerdere exclusieve azenvraag-conventies staan actief (${actieveAzenFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Schakel er één aan voor eenduidige 4SA/5SA-antwoorden.`,
      betrokkenFamilies: actieveAzenFamilies.map((f) => f.id),
    });
  }

  const actievePreemptFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'preempts' && isActief(f.id)
  );
  if (actievePreemptFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-preempts',
      titel: 'Conflict bij preëmpts: Normale én Agressieve Preëmpts tegelijk actief',
      uitleg: `Meerdere exclusieve preëmpt-stijlen staan actief (${actievePreemptFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige preëmptstijl.`,
      betrokkenFamilies: actievePreemptFamilies.map((f) => f.id),
    });
  }

  const actieve1StijlFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'opening-1-stijl' && isActief(f.id)
  );
  if (actieve1StijlFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-1-openingsstijl',
      titel: 'Conflict bij 1-openingsstijl: meerdere 1-openingsvarianten tegelijk actief',
      uitleg: `Meerdere exclusieve 1-openingsstijlen staan actief (${actieve1StijlFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige 1-openingsstijl.`,
      betrokkenFamilies: actieve1StijlFamilies.map((f) => f.id),
    });
  }

  const actieveMinorRaiseFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'minor-raises' && isActief(f.id)
  );
  if (actieveMinorRaiseFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-minor-raises',
      titel: 'Conflict bij steun op lage kleur: Natuurlijk én Inverted Minors tegelijk actief',
      uitleg: `Meerdere exclusieve minor-raise-afspraken staan actief (${actieveMinorRaiseFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige afspraak voor 1♣/1♦-steun.`,
      betrokkenFamilies: actieveMinorRaiseFamilies.map((f) => f.id),
    });
  }

  const actieveMajorRaiseFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'major-raises' && isActief(f.id)
  );
  if (actieveMajorRaiseFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-major-raises',
      titel: 'Conflict bij steun op hoge kleur: Standaard én Bergen Raises tegelijk actief',
      uitleg: `Meerdere exclusieve major-raise-afspraken staan actief (${actieveMajorRaiseFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige afspraak voor 1♥/1♠-steun.`,
      betrokkenFamilies: actieveMajorRaiseFamilies.map((f) => f.id),
    });
  }

  const actieveCheckbackFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'checkback-1sa' && isActief(f.id)
  );
  if (actieveCheckbackFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-checkback-1sa',
      titel: 'Conflict bij Checkback na 1SA-herbieding: meerdere varianten tegelijk actief',
      uitleg: `Meerdere exclusieve Checkback-afspraken na 1SA-herbieding staan actief (${actieveCheckbackFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige Checkback-variant.`,
      betrokkenFamilies: actieveCheckbackFamilies.map((f) => f.id),
    });
  }

  const actieveTweekleurenFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'tweekleuren-volgbiedingen' && isActief(f.id)
  );
  if (actieveTweekleurenFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-tweekleuren-volgbiedingen',
      titel: 'Conflict bij tweekleuren-volgbiedingen: Michaels/Unusual 2SA én Ghestem tegelijk actief',
      uitleg: `Meerdere exclusieve tweekleuren-volgbodconventies staan actief (${actieveTweekleurenFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige tweekleuren-afspraak.`,
      betrokkenFamilies: actieveTweekleurenFamilies.map((f) => f.id),
    });
  }

  const actieveSprongvolgbodFamilies = alleFamilies.filter(
    (f) => f.exclusieveGroep === 'sprongvolgbiedingen' && isActief(f.id)
  );
  if (actieveSprongvolgbodFamilies.length > 1) {
    conflicten.push({
      id: 'conflict-sprongvolgbiedingen',
      titel: 'Conflict bij sprongvolgbiedingen: Zwak én Intermediate tegelijk actief',
      uitleg: `Meerdere exclusieve sprongvolgbod-afspraken staan actief (${actieveSprongvolgbodFamilies
        .map((f) => resolveBiedTekst(f.naam))
        .join(', ')}). Kies één eenduidige krachtrange voor directe sprongvolgbiedingen.`,
      betrokkenFamilies: actieveSprongvolgbodFamilies.map((f) => f.id),
    });
  }

  return conflicten;
}

export interface RegelParameterWijziging {
  minHcp?: number;
  maxHcp?: number;
  kleur?: KleurNaam;
  minKaartLengte?: number;
  beschrijving?: string;
  naam?: string;
}

/**
 * Past parametrische wijzigingen (minHcp, maxHcp, kaartlengte, beschrijving) toe op een eigen systeemprofiel
 * via delta-opslag (`ruleOverrides`) en bewaart het resultaat in UserBiddingSystemStore.
 */
export function pasRegelParameterToeOpProfiel(
  profiel: BiedSysteemProfiel,
  regelId: string,
  wijziging: RegelParameterWijziging,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const basisRegel = ALLE_BASIS_REGELS.find((r) => r.id === regelId);
  const bestaandeOverride = profiel.ruleOverrides?.[regelId] ?? {};
  const bestaandeCondities = {
    ...(basisRegel?.condities ?? {}),
    ...(bestaandeOverride.condities ?? {}),
  };

  if (wijziging.minHcp !== undefined || wijziging.maxHcp !== undefined) {
    const huidigHcp = bestaandeOverride.condities?.hcp ?? basisRegel?.condities.hcp ?? {};
    bestaandeCondities.hcp = {
      ...huidigHcp,
      ...(wijziging.minHcp !== undefined ? { min: wijziging.minHcp } : {}),
      ...(wijziging.maxHcp !== undefined ? { max: wijziging.maxHcp } : {}),
    };
  }

  if (wijziging.kleur && wijziging.minKaartLengte !== undefined) {
    const huidigKleur =
      bestaandeOverride.condities?.kleurLengte ?? basisRegel?.condities.kleurLengte ?? {};
    bestaandeCondities.kleurLengte = {
      ...huidigKleur,
      [wijziging.kleur]: {
        ...(huidigKleur[wijziging.kleur] ?? {}),
        min: wijziging.minKaartLengte,
      },
    };
  }

  const nieuweOverride: Partial<BiedRegel> = {
    ...bestaandeOverride,
    condities: bestaandeCondities,
    ...(wijziging.beschrijving !== undefined ? { beschrijving: wijziging.beschrijving } : {}),
    ...(wijziging.naam !== undefined ? { naam: wijziging.naam } : {}),
  };

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    ruleOverrides: {
      ...(profiel.ruleOverrides ?? {}),
      [regelId]: nieuweOverride,
    },
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

export interface NieuweCustomRegelInvoer {
  id: string;
  naam: string;
  familieId: string;
  biedFase: BiedRegel['biedFase'];
  bod: string;
  prioriteit: number;
  minHcp?: number;
  maxHcp?: number;
  beschrijving?: string;
  alert?: boolean;
}

/**
 * Voegt een nieuwe eigen biedregel toe aan `customRules` van een eigen systeemprofiel
 * en valideert + bewaart deze via UserBiddingSystemStore.
 */
export function voegCustomRegelToeAanProfiel(
  profiel: BiedSysteemProfiel,
  invoer: NieuweCustomRegelInvoer,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const regelId = invoer.id.trim();
  const regelNaam = invoer.naam.trim();
  const nieuweRegel: BiedRegel = {
    id: regelId,
    naam: regelNaam,
    beschrijving: invoer.beschrijving?.trim() || regelNaam,
    familieId: invoer.familieId,
    biedFase: invoer.biedFase,
    prioriteit: invoer.prioriteit,
    condities: {
      ...(invoer.minHcp !== undefined || invoer.maxHcp !== undefined
        ? {
            hcp: {
              ...(invoer.minHcp !== undefined ? { min: invoer.minHcp } : {}),
              ...(invoer.maxHcp !== undefined ? { max: invoer.maxHcp } : {}),
            },
          }
        : {}),
    },
    bod: invoer.bod.trim().toUpperCase(),
    ...(invoer.alert ? { alert: true } : {}),
    standaardActief: true,
  };

  const bestaandeCustom = (profiel.customRules ?? []).filter((r) => r.id !== regelId);
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customRules: [...bestaandeCustom, nieuweRegel],
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

/**
 * Schakelt een conventiefamilie aan of uit in een systeemprofiel.
 * Slaat bij een eigen systeemprofiel het resultaat op in UserBiddingSystemStore.
 */
export function wisselFamilieInProfiel(
  profiel: BiedSysteemProfiel,
  familieId: string,
  actief: boolean,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const doelFamilie = alleFamilies.find((f) => f.id === familieId);
  const nieuweActieveFamilies: Record<string, boolean> = {
    ...profiel.actieveFamilies,
    [familieId]: actief,
  };

  if (actief && doelFamilie?.exclusieveGroep) {
    for (const andere of alleFamilies) {
      if (andere.exclusieveGroep === doelFamilie.exclusieveGroep && andere.id !== familieId) {
        nieuweActieveFamilies[andere.id] = false;
      }
    }
  }

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    actieveFamilies: nieuweActieveFamilies,
  };

  if (!profiel.isReadOnly && !profiel.isStandaard && !profiel.ingebouwd) {
    return store.slaGebruikersSysteemOp(bijgewerkt);
  }
  return bijgewerkt;
}

function formatHcpSamenvatting(regel: BiedRegel): string | null {
  const hcp = regel.condities.hcp;
  if (hcp && (hcp.min !== undefined || hcp.max !== undefined)) {
    if (hcp.min !== undefined && hcp.max !== undefined) {
      return `${hcp.min}–${hcp.max} HCP`;
    }
    if (hcp.min !== undefined) {
      return `${hcp.min}+ HCP`;
    }
    if (hcp.max !== undefined) {
      return `max ${hcp.max} HCP`;
    }
  }
  if (regel.condities.anyOf) {
    for (const tak of regel.condities.anyOf) {
      if (tak.hcp?.min !== undefined && tak.hcp?.max !== undefined) {
        return `${tak.hcp.min}–${tak.hcp.max} HCP`;
      }
      if (tak.hcp?.min !== undefined) {
        return `${tak.hcp.min}+ HCP`;
      }
    }
  }
  return null;
}

function formatKaartlengteSamenvatting(regel: BiedRegel): string | null {
  const kl = regel.condities.kleurLengte;
  if (!kl) return null;
  const symbolen: Record<KleurNaam, string> = {
    schoppen: '♠',
    harten: '♥',
    ruiten: '♦',
    klaveren: '♣',
  };
  const delen: string[] = [];
  for (const [kleur, range] of Object.entries(kl) as Array<[KleurNaam, { min?: number; max?: number }]>) {
    if (range?.min !== undefined) {
      delen.push(`${range.min}+ ${symbolen[kleur]}`);
    }
  }
  return delen.length > 0 ? delen.join(', ') : null;
}

function formatBodLabel(bod: string): string {
  return bod
    .replace(/([1-7])S$/, '$1♠')
    .replace(/([1-7])H$/, '$1♥')
    .replace(/([1-7])D$/, '$1♦')
    .replace(/([1-7])R$/, '$1♦')
    .replace(/([1-7])C$/, '$1♣')
    .replace(/([1-7])K$/, '$1♣');
}

function bepaalEffectieve1SARange(regels: BiedRegel[]): string {
  const sa1517 = regels.find((r) => r.id === 'opening-1sa-15-17');
  if (sa1517?.condities.hcp?.min !== undefined && sa1517.condities.hcp.max !== undefined) {
    return `${sa1517.condities.hcp.min}–${sa1517.condities.hcp.max} HCP`;
  }
  const sa1214 = regels.find((r) => r.id === 'opening-1sa-12-14');
  if (sa1214?.condities.hcp?.min !== undefined && sa1214.condities.hcp.max !== undefined) {
    return `${sa1214.condities.hcp.min}–${sa1214.condities.hcp.max} HCP`;
  }
  return '15–17 HCP';
}

export function selecteerBiedSysteemEnOpenSpeeltafel(
  systeemId: string,
  onGaNaarSpeeltafel?: (profiel: BiedSysteemProfiel) => void,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const gevonden = store.haalSysteemOp(systeemId);
  if (!gevonden) {
    throw new Error(`Biedsysteem met ID "${systeemId}" niet gevonden in de store.`);
  }
  setActiefJsonSysteem(gevonden);
  userPreferencesStore.stelActiefSysteemIn(gevonden.id, {
    nz: gevonden.id,
    ow: gevonden.id,
  });
  onGaNaarSpeeltafel?.(gevonden);
  return gevonden;
}

export interface ConventionManagerViewProps {
  actiefSysteem?: BiedSysteemDefinitie;
  geselecteerdJsonSysteemId?: string;
  initieleWeergave?: 'overzicht' | 'detail' | 'volledig';
  initieelDetailTab?: DetailTabId;
  toonRegelDetailsStandaard?: boolean;
  toonPrintWeergaveStandaard?: boolean;
  importFoutMelding?: string;
  onSysteemWissel?: (systeem: BiedSysteemDefinitie) => void;
  onGaNaarSpeeltafel?: (profiel: BiedSysteemProfiel) => void;
  onFamilieToggle?: (familieId: string, ingeschakeld: boolean) => void;
  onSluiten?: () => void;
}

export function ConventionManagerView({
  actiefSysteem: propsSysteem,
  geselecteerdJsonSysteemId,
  initieleWeergave = 'volledig',
  initieelDetailTab = '1-niveau-antwoorden',
  toonRegelDetailsStandaard = false,
  toonPrintWeergaveStandaard = false,
  importFoutMelding: initieleImportFout,
  onSysteemWissel,
  onGaNaarSpeeltafel,
  onFamilieToggle,
  onSluiten,
}: ConventionManagerViewProps): ReactElement {
  const { t, taal } = useTranslation();

  const [eigenSystemen, setEigenSystemen] = useState<BiedSysteemProfiel[]>(() =>
    userBiddingSystemStore.laadAlleGebruikersSystemen()
  );

  const [systeem, setSysteem] = useState<BiedSysteemDefinitie>(
    () => propsSysteem ?? getActiefBiedSysteem()
  );

  const [jsonSysteem, setJsonSysteem] = useState<BiedSysteemProfiel>(() => {
    if (geselecteerdJsonSysteemId) {
      const gevonden = userBiddingSystemStore.haalSysteemOp(geselecteerdJsonSysteemId);
      if (gevonden) return gevonden;
    }
    if (propsSysteem?.id) {
      const directGevonden = userBiddingSystemStore.haalSysteemOp(propsSysteem.id);
      if (directGevonden) return directGevonden;
    }
    if (propsSysteem?.id === 'acol') {
      return (
        INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard') ?? getActiefJsonSysteem()
      );
    }
    if (propsSysteem?.id === 'biedermeijer_rood') {
      return (
        INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen') ??
        getActiefJsonSysteem()
      );
    }
    return getActiefJsonSysteem();
  });

  const [weergave, setWeergave] = useState<'overzicht' | 'detail' | 'volledig'>(initieleWeergave);
  const [actieveDetailTab, setActieveDetailTab] = useState<DetailTabId>(initieelDetailTab);
  const [bevestigVerwijderId, setBevestigVerwijderId] = useState<string | null>(null);
  const [kloonDoelId, setKloonDoelId] = useState<string | null>(null);
  const [bewerkSysteemNaam, setBewerkSysteemNaam] = useState<string>(() => jsonSysteem.naam);
  const [leadsForm, setLeadsForm] = useState<UitkomenEnSignalerenConfig>(() =>
    bepaalStandaardUitkomenEnSignaleren(jsonSysteem)
  );

  const [systeemIdNZ, setSysteemIdNZState] = useState<string>(() => getActiefSysteemIdNZ());
  const [systeemIdOW, setSysteemIdOWState] = useState<string>(() => getActiefSysteemIdOW());

  const [toonKloonInvoer, setToonKloonInvoer] = useState<boolean>(false);
  const [kloonNaam, setKloonNaam] = useState<string>(() => `${jsonSysteem.naam} (Kopie)`);
  const [importFout, setImportFout] = useState<string | null>(initieleImportFout ?? null);
  const [actieMelding, setActieMelding] = useState<string | null>(null);
  const [toonRegelDetails, setToonRegelDetails] = useState<boolean>(toonRegelDetailsStandaard);
  const [toonPrintWeergave, setToonPrintWeergave] = useState<boolean>(toonPrintWeergaveStandaard);
  const [pdfVariant, setPdfVariant] = useState<SysteemkaartPdfVariant>('uitgebreid');

  const [uitgeklapteFamilies, setUitgeklapteFamilies] = useState<Record<string, boolean>>({
    '1sa_antwoorden': true,
  });
  const [uitgeklapteJsonFamilies, setUitgeklapteJsonFamilies] = useState<Record<string, boolean>>({});
  const [bewerkRegelId, setBewerkRegelId] = useState<string | null>(null);
  const [editMinHcp, setEditMinHcp] = useState<string>('');
  const [editMaxHcp, setEditMaxHcp] = useState<string>('');
  const [editBeschrijving, setEditBeschrijving] = useState<string>('');

  // Custom regel formulier state
  const [customId, setCustomId] = useState<string>('');
  const [customNaam, setCustomNaam] = useState<string>('');
  const [customFamilieId, setCustomFamilieId] = useState<string>('opening-1sa-15-17');
  const [customBiedFase, setCustomBiedFase] = useState<BiedRegel['biedFase']>('opening');
  const [customBod, setCustomBod] = useState<string>('2D');
  const [customPrioriteit, setCustomPrioriteit] = useState<string>('85');
  const [customMinHcp, setCustomMinHcp] = useState<string>('18');
  const [customMaxHcp, setCustomMaxHcp] = useState<string>('19');
  const [customBeschrijving, setCustomBeschrijving] = useState<string>('');
  const [customAlert, setCustomAlert] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const profielFileInputRef = useRef<HTMLInputElement | null>(null);
  const [herstelModus, setHerstelModus] = useState<ProfielHerstelModus>('samenvoegen');

  const isStandaardSysteem =
    jsonSysteem.isReadOnly === true ||
    jsonSysteem.isStandaard === true ||
    jsonSysteem.ingebouwd === true;

  const { regels: effectieveRegels, validatie } = resolveBiedSysteemRegels(jsonSysteem);
  const { alleRegels: samengevoegdeSysteemRegels } = voegSysteemRegelsSamen(
    jsonSysteem,
    ALLE_BASIS_REGELS
  );
  const conflicten = detecteerSysteemConflicten(jsonSysteem);
  const alleBeschikbareSystemen = [...INGEBOUWDE_JSON_SYSTEMEN, ...eigenSystemen];

  const verversEigenSystemen = () => {
    setEigenSystemen(userBiddingSystemStore.laadAlleGebruikersSystemen());
  };

  const handleKiesEnSpeelSysteem = (systeemId: string) => {
    try {
      const gekozen = selecteerBiedSysteemEnOpenSpeeltafel(
        systeemId,
        onGaNaarSpeeltafel,
        userBiddingSystemStore
      );
      setJsonSysteem(gekozen);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setKloonNaam(`${gekozen.naam} (Kopie)`);
      setImportFout(null);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Systeem kiezen mislukt.');
    }
  };

  const handleSysteemKiezen = (systeemId: string) => {
    const gekozenLegacy = BESCHIKBARE_BIEDSYSTEMEN.find((s) => s.id === systeemId);
    if (gekozenLegacy) {
      setSysteem(gekozenLegacy);
      setActiefBiedSysteem(gekozenLegacy);
      const nieuwJson = getActiefJsonSysteem();
      setJsonSysteem(nieuwJson);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setKloonNaam(`${nieuwJson.naam} (Kopie)`);
      onSysteemWissel?.(gekozenLegacy);
      onGaNaarSpeeltafel?.(nieuwJson);
      return;
    }
    handleKiesEnSpeelSysteem(systeemId);
  };

  const handleJsonSysteemKiezen = (jsonId: string) => {
    const gekozen = userBiddingSystemStore.haalSysteemOp(jsonId);
    if (!gekozen) return;
    setJsonSysteem(gekozen);
    setActiefJsonSysteem(gekozen);
    userPreferencesStore.stelActiefSysteemIn(gekozen.id, {
      nz: gekozen.id,
      ow: gekozen.id,
    });
    setSysteemIdNZState(getActiefSysteemIdNZ());
    setSysteemIdOWState(getActiefSysteemIdOW());
    setKloonNaam(`${gekozen.naam} (Kopie)`);
    setImportFout(null);
  };

  const handleKiesSysteemNZ = (id: string) => {
    setActiefSysteemIdNZ(id);
    setSysteemIdNZState(getActiefSysteemIdNZ());
  };

  const handleKiesSysteemOW = (id: string) => {
    setActiefSysteemIdOW(id);
    setSysteemIdOWState(getActiefSysteemIdOW());
  };

  const handleKloonSysteem = () => {
    try {
      const doelNaam = kloonNaam.trim() || `${jsonSysteem.naam} (Kopie)`;
      const gekloond = userBiddingSystemStore.kloneBiedSysteem(jsonSysteem.id, doelNaam);
      verversEigenSystemen();
      setJsonSysteem(gekloond);
      setActiefJsonSysteem(gekloond);
      setToonKloonInvoer(false);
      setImportFout(null);
      setActieMelding(`Eigen systeem "${gekloond.naam}" aangemaakt.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Klonen mislukt.');
    }
  };

  const handleExporteerJson = () => {
    try {
      const jsonStr = userBiddingSystemStore.exporteerSysteemNaarJson(jsonSysteem.id);
      if (typeof window !== 'undefined' && typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${jsonSysteem.id}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
      setActieMelding(`Systeem "${jsonSysteem.naam}" geëxporteerd als JSON.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Exporteren mislukt.');
    }
  };

  const handleImportBestand = (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const inhoud = typeof reader.result === 'string' ? reader.result : '';
        const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(inhoud);
        verversEigenSystemen();
        setJsonSysteem(geimporteerd);
        setActiefJsonSysteem(geimporteerd);
        setImportFout(null);
        setActieMelding(`Systeem "${geimporteerd.naam}" succesvol geïmporteerd.`);
      } catch (err) {
        setImportFout(
          err instanceof Error ? err.message : 'Ongeldig JSON-bestand bij importeren.'
        );
      }
    };
    reader.readAsText(bestand);
  };

  const handleLaadVoorbeeldSysteem = (voorbeeldData: unknown) => {
    try {
      const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(
        JSON.stringify(voorbeeldData)
      );
      verversEigenSystemen();
      setJsonSysteem(geimporteerd);
      setActiefJsonSysteem(geimporteerd);
      setActiefSysteemIdNZ(geimporteerd.id);
      setActiefSysteemIdOW(geimporteerd.id);
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      setImportFout(null);
      setActieMelding(`Voorbeeldsysteem "${geimporteerd.naam}" geladen en geactiveerd.`);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : 'Voorbeeldsysteem laden mislukt.'
      );
    }
  };

  const handleExporteerVolledigProfiel = () => {
    try {
      const jsonStr = exporteerVolledigProfielNaarJson();
      if (
        typeof window !== 'undefined' &&
        typeof Blob !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mybridge-profiel.json';
        link.click();
        URL.revokeObjectURL(url);
      }
      setImportFout(null);
      setActieMelding(t('biedsysteem.profielGeexporteerdMelding'));
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Profiel exporteren mislukt.');
    }
  };

  const handleHerstelVolledigProfielBestand = (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = () => {
      const inhoud = typeof reader.result === 'string' ? reader.result : '';
      void herstelVolledigProfielUitJson(inhoud, herstelModus)
        .then((hersteld) => {
          verversEigenSystemen();
          const nieuwActief = getActiefJsonSysteem();
          setJsonSysteem(nieuwActief);
          setSysteemIdNZState(getActiefSysteemIdNZ());
          setSysteemIdOWState(getActiefSysteemIdOW());
          setImportFout(null);
          setActieMelding(
            t('biedsysteem.profielHersteldMelding', {
              aantal: hersteld.systemen.length,
              modus:
                herstelModus === 'overschrijven'
                  ? 'huidige systemen vervangen'
                  : 'toegevoegd aan huidige systemen',
            })
          );
        })
        .catch((err: unknown) => {
          setImportFout(
            err instanceof Error
              ? err.message
              : 'Ongeldig JSON-bestand bij herstellen van profiel.'
          );
        });
    };
    reader.readAsText(bestand);
  };

  const handleHerstelStandaard = () => {
    if (isStandaardSysteem) return;
    try {
      const hersteld = userBiddingSystemStore.herstelNaarStandaard(jsonSysteem.id);
      verversEigenSystemen();
      setJsonSysteem(hersteld);
      setActiefJsonSysteem(hersteld);
      setImportFout(null);
      setActieMelding(`Systeem "${hersteld.naam}" hersteld naar standaardwaarden.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Herstellen mislukt.');
    }
  };

  const handleVerwijderSysteem = () => {
    if (isStandaardSysteem) return;
    try {
      const verwijderdeNaam = jsonSysteem.naam;
      userBiddingSystemStore.verwijderGebruikersSysteem(jsonSysteem.id);
      verversEigenSystemen();
      const standaard = INGEBOUWDE_JSON_SYSTEMEN[0];
      setJsonSysteem(standaard);
      setActiefJsonSysteem(standaard);
      setImportFout(null);
      setActieMelding(`Eigen systeem "${verwijderdeNaam}" verwijderd.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Verwijderen mislukt.');
    }
  };

  const handleToggleJsonFamilie = (familieId: string) => {
    const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
    const huidigeStatus = isFamilieActiefVoorSysteem(jsonSysteem, familieId, alleFamilies);
    try {
      const geüpdatet = wisselFamilieInProfiel(jsonSysteem, familieId, !huidigeStatus);
      verversEigenSystemen();
      setJsonSysteem(geüpdatet);
      setActiefJsonSysteem(geüpdatet);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Wijzigen van familie mislukt.');
    }
  };

  const handleWisselFamilieOptie = (familieId: string, optieKey: string, waarde: string) => {
    try {
      const geüpdatet = wisselFamilieOptieInProfiel(jsonSysteem, familieId, optieKey, waarde);
      verversEigenSystemen();
      setJsonSysteem(geüpdatet);
      setActiefJsonSysteem(geüpdatet);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Wijzigen van optie mislukt.');
    }
  };

  const handleStartBewerkRegel = (regel: BiedRegel) => {
    setBewerkRegelId(regel.id);
    setEditMinHcp(regel.condities.hcp?.min !== undefined ? String(regel.condities.hcp.min) : '');
    setEditMaxHcp(regel.condities.hcp?.max !== undefined ? String(regel.condities.hcp.max) : '');
    setEditBeschrijving(resolveBiedTekst(regel.beschrijving) || resolveBiedTekst(regel.naam));
  };

  const handleSlaRegelOverrideOp = (regelId: string) => {
    try {
      const minVal = editMinHcp.trim() !== '' ? Number(editMinHcp) : undefined;
      const maxVal = editMaxHcp.trim() !== '' ? Number(editMaxHcp) : undefined;
      const bijgewerkt = pasRegelParameterToeOpProfiel(jsonSysteem, regelId, {
        ...(minVal !== undefined && !Number.isNaN(minVal) ? { minHcp: minVal } : {}),
        ...(maxVal !== undefined && !Number.isNaN(maxVal) ? { maxHcp: maxVal } : {}),
        beschrijving: editBeschrijving.trim(),
      });
      verversEigenSystemen();
      setJsonSysteem(bijgewerkt);
      setActiefJsonSysteem(bijgewerkt);
      setBewerkRegelId(null);
      setImportFout(null);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Opslaan van regelaanpassing mislukt.');
    }
  };

  const handleVoegCustomRegelToe = (e: FormEvent) => {
    e.preventDefault();
    try {
      const id = customId.trim() || `custom-${Date.now()}`;
      const naam = customNaam.trim() || `Eigen regel ${customBod}`;
      const bijgewerkt = voegCustomRegelToeAanProfiel(jsonSysteem, {
        id,
        naam,
        familieId: customFamilieId,
        biedFase: customBiedFase,
        bod: customBod,
        prioriteit: Number(customPrioriteit) || 80,
        minHcp: customMinHcp.trim() !== '' ? Number(customMinHcp) : undefined,
        maxHcp: customMaxHcp.trim() !== '' ? Number(customMaxHcp) : undefined,
        beschrijving: customBeschrijving.trim() || naam,
        alert: customAlert,
      });
      verversEigenSystemen();
      setJsonSysteem(bijgewerkt);
      setActiefJsonSysteem(bijgewerkt);
      setCustomId('');
      setCustomNaam('');
      setCustomBeschrijving('');
      setImportFout(null);
      setActieMelding(`Eigen regel "${naam}" toegevoegd.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Toevoegen van eigen regel mislukt.');
    }
  };

  const handleToggleFamilie = (familieId: string) => {
    const targetFamilie = systeem.families.find((f) => f.id === familieId);
    if (!targetFamilie) return;

    const nieuweStatus = !targetFamilie.ingeschakeld;
    const geüpdatet = maakBiedSysteem(systeem, {
      [nieuweStatus ? 'ingeschakeldeFamilies' : 'uitgeschakeldeFamilies']: [familieId],
    });

    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onFamilieToggle?.(familieId, nieuweStatus);
    onSysteemWissel?.(geüpdatet);
  };

  const toggleUitklappen = (familieId: string) => {
    setUitgeklapteFamilies((prev) => ({
      ...prev,
      [familieId]: !prev[familieId],
    }));
  };

  const handleToggleGerber = () => {
    const geüpdatet: BiedSysteemDefinitie = {
      ...systeem,
      basisParameters: {
        ...systeem.basisParameters,
        useGerber: !(systeem.basisParameters.useGerber ?? false),
      },
    };
    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onSysteemWissel?.(geüpdatet);
  };

  const effectieve1SARange =
    propsSysteem?.id === 'acol'
      ? `${systeem.basisParameters.saMinHcp}–${systeem.basisParameters.saMaxHcp} HCP`
      : bepaalEffectieve1SARange(effectieveRegels);

  const speelt4KaartHoog =
    propsSysteem?.id === 'acol'
      ? true
      : effectieveRegels.some((r) => r.id === 'opening-1h-4krt' || r.id === 'opening-1s-4krt') &&
        systeem.basisParameters.vierKaartHoog;

  const synchroniseerActiefProfiel = (profiel: BiedSysteemProfiel, melding?: string) => {
    verversEigenSystemen();
    setJsonSysteem(profiel);
    setActiefJsonSysteem(profiel);
    setBewerkSysteemNaam(profiel.naam);
    setLeadsForm(bepaalStandaardUitkomenEnSignaleren(profiel));
    setImportFout(null);
    if (melding) setActieMelding(melding);
  };

  const handleOpenSysteemDetail = (profiel: BiedSysteemProfiel, tab?: DetailTabId) => {
    const huidigActief = getActiefJsonSysteem();
    const teOpenen = huidigActief.id === profiel.id ? huidigActief : profiel;
    synchroniseerActiefProfiel(teOpenen);
    setKloonNaam(`${teOpenen.naam} (Kopie)`);
    setToonPrintWeergave(false);
    setBevestigVerwijderId(null);
    setKloonDoelId(null);
    if (tab) setActieveDetailTab(tab);
    setWeergave('detail');
  };

  const handleOpenPdfVoorSysteem = (
    profiel: BiedSysteemProfiel,
    variant: SysteemkaartPdfVariant = 'uitgebreid'
  ) => {
    synchroniseerActiefProfiel(profiel);
    setPdfVariant(variant);
    setToonPrintWeergave(true);
  };

  const handleKloonVanuitId = (bronId: string, doelNaam: string, openInDetail = true) => {
    try {
      const bron = userBiddingSystemStore.haalSysteemOp(bronId);
      const naam = doelNaam.trim() || `${bron?.naam ?? jsonSysteem.naam} (Kopie)`;
      let gekloond = userBiddingSystemStore.kloneBiedSysteem(bronId, naam);
      if (bronId === jsonSysteem.id && jsonSysteem.familieKeuzes) {
        gekloond = userBiddingSystemStore.slaGebruikersSysteemOp({
          ...gekloond,
          familieKeuzes: {
            ...(gekloond.familieKeuzes ?? {}),
            ...jsonSysteem.familieKeuzes,
          },
        });
      }
      synchroniseerActiefProfiel(gekloond, `Eigen systeem "${gekloond.naam}" aangemaakt.`);
      setToonKloonInvoer(false);
      setKloonDoelId(null);
      if (openInDetail) {
        setWeergave('detail');
      }
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Klonen mislukt.');
    }
  };

  const handleExporteerVoorId = (systeemId: string, naam: string) => {
    try {
      const jsonStr = userBiddingSystemStore.exporteerSysteemNaarJson(systeemId);
      if (
        typeof window !== 'undefined' &&
        typeof Blob !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${systeemId}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
      setActieMelding(`Systeem "${naam}" geëxporteerd als JSON.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Exporteren mislukt.');
    }
  };

  const handleVerwijderMetFallback = (systeemId: string) => {
    try {
      const doel = userBiddingSystemStore.haalSysteemOp(systeemId);
      verwijderEigenSysteemVeilig(systeemId);
      verversEigenSystemen();
      setSysteemIdNZState(getActiefSysteemIdNZ());
      setSysteemIdOWState(getActiefSysteemIdOW());
      const standaard = INGEBOUWDE_JSON_SYSTEMEN[0];
      synchroniseerActiefProfiel(
        standaard,
        `Eigen systeem "${doel?.naam ?? systeemId}" verwijderd.`
      );
      setBevestigVerwijderId(null);
      if (weergave === 'detail') {
        setWeergave('overzicht');
      }
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : 'Verwijderen mislukt.');
    }
  };

  const handleSlaSysteemNaamOp = () => {
    if (isStandaardSysteem) return;
    try {
      const bijgewerkt = werkSysteemMetadataBijInProfiel(jsonSysteem, {
        naam: bewerkSysteemNaam,
      });
      synchroniseerActiefProfiel(bijgewerkt, `Systeemnaam gewijzigd naar "${bijgewerkt.naam}".`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const handleSlaUitkomenEnSignalerenOp = (e: FormEvent) => {
    e.preventDefault();
    if (isStandaardSysteem) return;
    try {
      const bijgewerkt = werkSysteemMetadataBijInProfiel(jsonSysteem, {
        uitkomenEnSignaleren: leadsForm,
      });
      synchroniseerActiefProfiel(bijgewerkt, `${t('systeemkaart.hoofdstuk6Titel')} opgeslagen.`);
    } catch (err) {
      setImportFout(err instanceof Error ? err.message : t('foutmeldingen.onbekendeFout'));
    }
  };

  const updateGestructureerdVeld = <K extends keyof UitkomenEnSignalerenConfig>(
    veld: K,
    waarde: UitkomenEnSignalerenConfig[K]
  ) => {
    setLeadsForm((prev) => {
      const updated = { ...prev, [veld]: waarde };
      return normaliseerUitkomenEnSignaleren(updated, true);
    });
  };

  const nzSysteemNaam =
    alleBeschikbareSystemen.find((s) => s.id === systeemIdNZ)?.naam ?? systeemIdNZ;
  const owSysteemNaam =
    alleBeschikbareSystemen.find((s) => s.id === systeemIdOW)?.naam ?? systeemIdOW;

  if (weergave === 'overzicht') {
    return (
      <div
        data-testid="convention-manager-view"
        className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-6"
      >
        {/* Topbalk Overzicht: Titel + Paar-selectie Wij (NZ) / Zij (OW) + Importeer JSON */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-400 rounded-lg border border-emerald-300 dark:border-emerald-500/30">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {t('biedsysteem.overzichtTitel')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('biedsysteem.overzichtSubtitel')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5">
              <label htmlFor="overview-select-nz" className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {t('biedsysteem.onsSysteemNZ')}
              </label>
              <select
                id="overview-select-nz"
                data-testid="select-systeem-nz"
                value={systeemIdNZ}
                onChange={(e) => handleKiesSysteemNZ(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {alleBeschikbareSystemen.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.naam}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-lg px-2.5 py-1.5">
              <label htmlFor="overview-select-ow" className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {t('biedsysteem.tegenpartijOW')}
              </label>
              <select
                id="overview-select-ow"
                data-testid="select-systeem-ow"
                value={systeemIdOW}
                onChange={(e) => handleKiesSysteemOW(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {alleBeschikbareSystemen.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.naam}
                  </option>
                ))}
              </select>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBestand}
              className="hidden"
              data-testid="input-importeer-json"
            />
            <button
              type="button"
              data-testid="btn-importeer-json"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {t('biedsysteem.importeerJsonKnop')}
            </button>

            {onSluiten && (
              <button
                type="button"
                onClick={onSluiten}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                aria-label={t('algemeen.sluiten')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Universele Profiel & Voorkeuren Backup / Herstel balk (mybridge-profiel.json) */}
        <section
          data-testid="sectie-profiel-backup"
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl px-4 py-3 print:hidden"
        >
          <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {t('biedsysteem.profielBackupTitel')}{' '}
                <code className="text-emerald-700 dark:text-emerald-300 font-normal">(mybridge-profiel.json)</code>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t('biedsysteem.profielBackupUitleg')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="btn-exporteer-volledig-profiel"
              onClick={handleExporteerVolledigProfiel}
              title="Sla een backupbestand (mybridge-profiel.json) op met al je eigen biedsystemen en voorkeuren"
              className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {t('biedsysteem.exporteerVolledigProfielKnop')}
            </button>

            <select
              data-testid="select-herstel-modus"
              aria-label="Herstelmodus bij terugzetten van backup"
              value={herstelModus}
              onChange={(e) =>
                setHerstelModus(
                  e.target.value === 'overschrijven' ? 'overschrijven' : 'samenvoegen'
                )
              }
              className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="samenvoegen">{t('biedsysteem.herstelModusSamenvoegen')}</option>
              <option value="overschrijven">{t('biedsysteem.herstelModusOverschrijven')}</option>
            </select>

            <input
              ref={profielFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleHerstelVolledigProfielBestand}
              className="hidden"
              data-testid="input-herstel-volledig-profiel"
            />
            <button
              type="button"
              data-testid="btn-herstel-volledig-profiel"
              onClick={() => profielFileInputRef.current?.click()}
              title="Kies een eerder opgeslagen backupbestand (mybridge-profiel.json) om systemen en voorkeuren terug te zetten"
              className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('biedsysteem.herstelVolledigProfielKnop')}
            </button>
          </div>
        </section>

        {/* Voorbeeldsystemen: Modern Standard Precision (C.C. Wei, 1969) & Bridge TV */}
        <section
          data-testid="sectie-voorbeeldsystemen"
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-4 py-3 print:hidden"
        >
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-slate-900 dark:text-white">
              Voorbeeldsystemen inladen
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Laad een compleet extern voorbeeldsysteem zoals <strong>Modern Standard Precision (Sterke 1♣, C.C. Wei 1969)</strong> of <strong>Bridge TV (v1.12)</strong> direct in over HTTPS, of download het JSON-bestand.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {VOORBEELD_BIEDSYSTEMEN.map((sys) => {
              const isPrecision = sys.id === 'modern-standard-precision';
              return (
                <div
                  key={sys.id}
                  className="inline-flex items-center rounded-lg shadow-xs overflow-hidden border border-slate-300 dark:border-slate-700"
                >
                  <button
                    type="button"
                    data-testid={
                      isPrecision
                        ? 'btn-laad-voorbeeld-precision'
                        : 'btn-laad-voorbeeld-bridge-tv'
                    }
                    onClick={() => handleLaadVoorbeeldSysteem(sys.data)}
                    title={`Laad ${sys.titel} in als actief systeem`}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isPrecision
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{sys.naam}</span>
                  </button>
                  <button
                    type="button"
                    data-testid={
                      isPrecision
                        ? 'btn-download-voorbeeld-precision'
                        : 'btn-download-voorbeeld-bridge-tv'
                    }
                    onClick={() => downloadVoorbeeldBiedSysteem(sys.id)}
                    title={`Download ${sys.bestandsnaam}`}
                    className={`px-2.5 py-1.5 text-xs border-l border-slate-300/70 dark:border-slate-700 transition-colors flex items-center gap-1 cursor-pointer ${
                      isPrecision
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Download className="w-3 h-3" />
                    <span className="text-[10px] font-semibold">Download JSON</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Meldingen */}
        {importFout && (
          <div
            data-testid="import-foutmelding"
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3 print:hidden"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{importFout}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportFout(null)}
              className="text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-white cursor-pointer"
              aria-label={t('algemeen.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actieMelding && (
          <div
            data-testid="actie-melding"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between print:hidden"
          >
            <span>{actieMelding}</span>
            <button
              type="button"
              onClick={() => setActieMelding(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-white cursor-pointer"
              aria-label={t('algemeen.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Optionele A4 Systeemkaart (PDF) weergave */}
        {toonPrintWeergave && (
          <SysteemkaartPdfView
            profiel={jsonSysteem}
            systeemNaamNZ={nzSysteemNaam}
            systeemNaamOW={owSysteemNaam}
            variant={pdfVariant}
            onVariantWissel={setPdfVariant}
            onSluiten={() => setToonPrintWeergave(false)}
          />
        )}

        {/* Rustige systeemkaarten: primaire Nederlandse & eigen systemen eerst, internationale sjablonen daaronder */}
        {(() => {
          const isSecundairSysteem = (p: BiedSysteemProfiel): boolean =>
            p.categorie === 'internationaal' || p.secundair === true;
          const primaireSystemen = alleBeschikbareSystemen.filter((p) => !isSecundairSysteem(p));
          const secundaireSystemen = alleBeschikbareSystemen.filter((p) => isSecundairSysteem(p));

          const renderSysteemKaart = (profiel: BiedSysteemProfiel) => {
            const kar = berekenSysteemKarakteristiek(profiel, taal);
            const isStandaard = kar.isStandaard;
            const actiefVoorNZ = systeemIdNZ === profiel.id;
            const actiefVoorOW = systeemIdOW === profiel.id;
            const attributie = profiel.attributie ?? profiel.metadata?.attributie;

            return (
              <article
                key={profiel.id}
                data-testid={`systeem-overzicht-kaart-${profiel.id}`}
                className="bg-slate-50 dark:bg-slate-800/55 border border-slate-200 dark:border-slate-700/70 rounded-xl p-3.5 sm:p-4 space-y-2.5"
              >
                <div
                  data-testid={`systeem-kaart-kop-${profiel.id}`}
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                        {profiel.naam}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          isStandaard
                            ? 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
                        }`}
                      >
                        {isStandaard
                          ? t('biedsysteem.standaardBadge')
                          : t('biedsysteem.eigenBadge')}
                      </span>
                      {(actiefVoorNZ || actiefVoorOW) && (
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          · {[actiefVoorNZ ? t('biedsysteem.kortNZ') : null, actiefVoorOW ? t('biedsysteem.kortOW') : null].filter(Boolean).join(' & ')}
                        </span>
                      )}
                    </div>
                    {profiel.beschrijving && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                        {resolveBiedTekst(profiel.beschrijving, taal)}
                      </p>
                    )}
                    {attributie && (
                      <div
                        data-testid={`systeem-attributie-${profiel.id}`}
                        className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 space-y-0.5"
                      >
                        {attributie.nl && (
                          <div>
                            <strong>NL:</strong> {attributie.nl}
                          </div>
                        )}
                        {attributie.en && (
                          <div>
                            <strong>EN:</strong> {attributie.en}
                          </div>
                        )}
                        {attributie.fr && (
                          <div>
                            <strong>FR:</strong> {attributie.fr}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Primaire actieknoppen */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid={`btn-kies-en-speel-${profiel.id}`}
                      onClick={() => handleKiesEnSpeelSysteem(profiel.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Kies &amp; Speel</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`btn-open-systeem-${profiel.id}`}
                      onClick={() => handleOpenSysteemDetail(profiel)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      {t('biedsysteem.openSysteemKnop')}
                    </button>
                  </div>
                </div>

                {/* Hoofdkarakteristiek-strook */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-200 dark:border-slate-700/50 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('biedsysteem.saBereik')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{kar.saBereik}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('biedsysteem.hogeKleuren')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{kar.hogeKleuren}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('biedsysteem.tweeOpeningen')}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{kar.tweeOpeningen}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">{t('biedsysteem.conventiesLabel')}</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {kar.belangrijksteConventies.slice(0, 4).join(' · ') || '—'}
                    </span>
                  </div>
                </div>

                {/* Secundaire actieknoppen (PDF, Kloon, JSON, Verwijder) */}
                <div
                  data-testid={`systeem-kaart-actiebalk-${profiel.id}`}
                  className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200 dark:border-slate-700/40"
                >
                  <button
                    type="button"
                    data-testid={`btn-pdf-kort-${profiel.id}`}
                    onClick={() => handleOpenPdfVoorSysteem(profiel, 'kort')}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3 h-3" />
                    {t('biedsysteem.korteSysteemkaartPdfKnop')}
                  </button>

                  <button
                    type="button"
                    data-testid={`btn-pdf-systeem-${profiel.id}`}
                    onClick={() => handleOpenPdfVoorSysteem(profiel, 'uitgebreid')}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3 h-3" />
                    {t('biedsysteem.uitgebreideSysteemkaartPdfKnop')}
                  </button>

                  <button
                    type="button"
                    data-testid={`btn-kloon-systeem-${profiel.id}`}
                    onClick={() => {
                      setKloonNaam(`${profiel.naam} (Kopie)`);
                      setKloonDoelId((prev) => (prev === profiel.id ? null : profiel.id));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3" />
                    {t('biedsysteem.kloonKnop')}
                  </button>

                  <button
                    type="button"
                    data-testid={`btn-exporteer-systeem-${profiel.id}`}
                    onClick={() => handleExporteerVoorId(profiel.id, profiel.naam)}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    {t('biedsysteem.exporteerJsonKnop')}
                  </button>

                  {/* Verwijder-knop uitsluitend voor eigen/gekloonde systemen */}
                  {!isStandaard && (
                    <button
                      type="button"
                      data-testid={`btn-verwijder-systeem-${profiel.id}`}
                      onClick={() => setBevestigVerwijderId(profiel.id)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-600 dark:text-red-300 border border-slate-300 dark:border-slate-700 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      aria-label={`${t('biedsysteem.verwijderSysteemKnop')} ${profiel.naam}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      {t('biedsysteem.verwijderSysteemKnop')}
                    </button>
                  )}
                </div>

                {/* Inline kloon-invoer */}
                {kloonDoelId === profiel.id && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={kloonNaam}
                      onChange={(e) => setKloonNaam(e.target.value)}
                      className="flex-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={() => handleKloonVanuitId(profiel.id, kloonNaam, true)}
                      className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      {t('algemeen.bevestigen')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setKloonDoelId(null)}
                      className="px-3 py-2 text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      {t('algemeen.annuleren')}
                    </button>
                  </div>
                )}

                {/* Inline bevestiging voor verwijderen */}
                {!isStandaard && bevestigVerwijderId === profiel.id && (
                  <div
                    data-testid={`bevestig-verwijderen-${profiel.id}`}
                    className="pt-3 border-t border-red-200 dark:border-red-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-red-700 dark:text-red-200"
                  >
                    <span>
                      {t('biedsysteem.bevestigVerwijderenVraag', { naam: profiel.naam })}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`btn-bevestig-verwijderen-${profiel.id}`}
                        onClick={() => handleVerwijderMetFallback(profiel.id)}
                        className="px-3 py-1.5 bg-red-600 dark:bg-red-700 hover:bg-red-500 dark:hover:bg-red-600 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {t('algemeen.bevestigen')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBevestigVerwijderId(null)}
                        className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {t('algemeen.annuleren')}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          };

          return (
            <>
              <div
                data-testid="sectie-primaire-systemen"
                className="grid grid-cols-1 gap-4 print:hidden"
              >
                {primaireSystemen.map(renderSysteemKaart)}
              </div>

              {secundaireSystemen.length > 0 && (
                <section
                  data-testid="sectie-internationale-systemen"
                  className="space-y-3 pt-2 print:hidden"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('biedsysteem.overigeInternationaleSystemen')}
                  </h3>
                  <div className="grid grid-cols-1 gap-4">
                    {secundaireSystemen.map(renderSysteemKaart)}
                  </div>
                </section>
              )}
            </>
          );
        })()}
      </div>
    );
  }

  if (weergave === 'detail') {
    const detailKarakteristiek = berekenSysteemKarakteristiek(jsonSysteem, taal);
    const huidigHoofdstuk = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === actieveDetailTab);

    return (
      <div
        data-testid="convention-manager-view"
        className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-5"
      >
        {/* Detailscherm Header */}
        <header className="space-y-4 border-b border-slate-200 dark:border-slate-800 pb-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="btn-terug-naar-overzicht"
              onClick={() => {
                setToonPrintWeergave(false);
                setWeergave('overzicht');
              }}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('biedsysteem.terugNaarOverzicht')}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="btn-pdf-kort-detail"
                onClick={() => {
                  setPdfVariant('kort');
                  setToonPrintWeergave(true);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('biedsysteem.korteSysteemkaartPdfKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-print-systeemkaart"
                onClick={() => {
                  setPdfVariant('uitgebreid');
                  setToonPrintWeergave(true);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                {t('biedsysteem.uitgebreideSysteemkaartPdfKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-klone-systeem"
                onClick={() => handleKloonVanuitId(jsonSysteem.id, `${jsonSysteem.naam} (Kopie)`, true)}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {t('biedsysteem.kloonKnop')}
              </button>
              <button
                type="button"
                data-testid="btn-exporteer-json"
                onClick={() => handleExporteerVoorId(jsonSysteem.id, jsonSysteem.naam)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {t('biedsysteem.exporteerJsonKnop')}
              </button>
              {!isStandaardSysteem && (
                <>
                  <button
                    type="button"
                    data-testid="btn-herstel-standaard"
                    onClick={handleHerstelStandaard}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('algemeen.herstellen')}
                  </button>
                  <button
                    type="button"
                    data-testid={`btn-verwijder-systeem-${jsonSysteem.id}`}
                    onClick={() => setBevestigVerwijderId(jsonSysteem.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-600 dark:text-red-300 border border-slate-300 dark:border-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('biedsysteem.verwijderSysteemKnop')}
                  </button>
                </>
              )}
            </div>
          </div>

          {!isStandaardSysteem && bevestigVerwijderId === jsonSysteem.id && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 flex items-center justify-between gap-2 text-xs text-red-800 dark:text-red-200">
              <span>{t('biedsysteem.bevestigVerwijderenVraag', { naam: jsonSysteem.naam })}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleVerwijderMetFallback(jsonSysteem.id)}
                  className="px-3 py-1 bg-red-600 dark:bg-red-700 hover:bg-red-500 dark:hover:bg-red-600 text-white font-semibold rounded cursor-pointer"
                >
                  {t('algemeen.bevestigen')}
                </button>
                <button
                  type="button"
                  onClick={() => setBevestigVerwijderId(null)}
                  className="px-3 py-1 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded cursor-pointer"
                >
                  {t('algemeen.annuleren')}
                </button>
              </div>
            </div>
          )}

          {/* Systeemtitel (bewerkbaar voor eigen systemen) + kernkarakteristiek */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              {isStandaardSysteem ? (
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{jsonSysteem.naam}</h2>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                    {t('biedsysteem.standaardBadge')}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 min-w-[220px]">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">
                      {t('biedsysteem.systeemNaamLabel')}
                    </span>
                    <input
                      type="text"
                      data-testid="input-systeem-naam"
                      value={bewerkSysteemNaam}
                      onChange={(e) => setBewerkSysteemNaam(e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="btn-opslaan-systeem-naam"
                    onClick={handleSlaSysteemNaamOp}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {t('biedsysteem.systeemNaamOpslaan')}
                  </button>
                </div>
              )}
              {jsonSysteem.beschrijving && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {resolveBiedTekst(jsonSysteem.beschrijving, taal)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg px-3.5 py-2">
              <span>
                <strong className="text-slate-900 dark:text-white">{detailKarakteristiek.saBereik}</strong>
              </span>
              <span>· {detailKarakteristiek.hogeKleuren}</span>
              <span>· {t('biedsysteem.aantalRegels', { aantal: detailKarakteristiek.actieveRegelsAantal })}</span>
            </div>
          </div>
        </header>

        {/* Meldingen & Conflicten */}
        {importFout && (
          <div
            data-testid="import-foutmelding"
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-3 print:hidden"
          >
            <span>{importFout}</span>
            <button type="button" onClick={() => setImportFout(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {actieMelding && (
          <div
            data-testid="actie-melding"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between print:hidden"
          >
            <span>{actieMelding}</span>
            <button type="button" onClick={() => setActieMelding(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {conflicten.length > 0 && (
          <div
            data-testid="systeem-conflict-waarschuwing"
            role="alert"
            className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/50 space-y-1 text-xs text-amber-900 dark:text-amber-100 print:hidden"
          >
            {conflicten.map((c) => (
              <div key={c.id}>
                <strong className="text-amber-950 dark:text-amber-200">{c.titel}:</strong> {c.uitleg}
              </div>
            ))}
          </div>
        )}

        {toonPrintWeergave && (
          <SysteemkaartPdfView
            profiel={jsonSysteem}
            systeemNaamNZ={nzSysteemNaam}
            systeemNaamOW={owSysteemNaam}
            variant={pdfVariant}
            onVariantWissel={setPdfVariant}
            onSluiten={() => setToonPrintWeergave(false)}
          />
        )}

        {isStandaardSysteem ? (
          /* Vaste standaardsystemen: rustige samenvatting + uitsluitend toegestane varianten + duidelijke kloonknop */
          <div className="space-y-4 print:hidden">
            <section
              data-testid="vast-systeem-samenvatting"
              className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4 text-xs"
            >
              <div className="border-b border-slate-200 dark:border-slate-700/60 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('biedsysteem.vasteSamenvattingTitel')}
                </h3>
                <p className="text-slate-500 dark:text-slate-400">
                  {resolveBiedTekst(jsonSysteem.beschrijving, taal)}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.saBereik')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.saBereik}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.hogeKleuren')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.hogeKleuren}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.tweeOpeningen')}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{detailKarakteristiek.tweeOpeningen}</span>
                </div>
                <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('biedsysteem.conventiesLabel')}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {detailKarakteristiek.belangrijksteConventies.slice(0, 5).join(' · ') || '—'}
                  </span>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-800 dark:text-slate-200">
                  {t('systeemkaart.hoofdstuk6Titel')}
                </h4>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenKleur')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.uitkomstTegenKleur}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenSA')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.uitkomstTegenSA}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.aanloopSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.aanloopSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.afwerpSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.afwerpSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">{t('systeemkaart.tellenSignaal')}:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{leadsForm.tellenSignaal}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Smith-echo tegen SA:</dt>
                    <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">
                      {leadsForm.smithEcho ? t('algemeen.ja') : t('algemeen.nee')}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Uitsluitend expliciet vrijgegeven systeem-varianten */}
            <section
              data-testid="vaste-systeem-varianten"
              className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t('biedsysteem.vrijgegevenVariantenTitel')}
              </h3>
              {(() => {
                const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                const heeft1SA1517 = isFamilieActiefVoorSysteem(
                  jsonSysteem,
                  'opening-1sa-15-17',
                  alleFamilies
                );
                const heeftRkcb = isFamilieActiefVoorSysteem(jsonSysteem, 'rkcb', alleFamilies);
                const vijfKaartHoogKeuze =
                  jsonSysteem.familieKeuzes?.['opening-1sa-15-17']?.vijfKaartHoog ?? 'ja';
                const rkcbVariantKeuze =
                  jsonSysteem.familieKeuzes?.['rkcb']?.variant ?? '1430';

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {heeft1SA1517 && (
                      <label className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            {t('biedsysteem.eenSaVijfKaartHoogLabel')}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            1SA (15–17 HCP) ook met 5-kaart ♥ of ♠ openen
                          </span>
                        </div>
                        <select
                          data-testid="json-familie-optie-opening-1sa-15-17-vijfKaartHoog"
                          value={vijfKaartHoogKeuze}
                          onChange={(e) =>
                            handleWisselFamilieOptie(
                              'opening-1sa-15-17',
                              'vijfKaartHoog',
                              e.target.value
                            )
                          }
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 cursor-pointer"
                        >
                          <option value="ja">{t('biedsysteem.welToegestaan')}</option>
                          <option value="nee">{t('biedsysteem.nietToegestaan')}</option>
                        </select>
                      </label>
                    )}

                    {heeftRkcb && (
                      <label className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            RKCB 4SA Antwoordschema
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            5♣/5♦ antwoordvolgorde (1430 of 3041)
                          </span>
                        </div>
                        <select
                          data-testid="json-familie-optie-rkcb-variant"
                          value={rkcbVariantKeuze}
                          onChange={(e) =>
                            handleWisselFamilieOptie('rkcb', 'variant', e.target.value)
                          }
                          className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 cursor-pointer"
                        >
                          <option value="1430">1430</option>
                          <option value="3041">3041</option>
                        </select>
                      </label>
                    )}

                    {!heeft1SA1517 && !heeftRkcb && (
                      <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-700 dark:text-slate-300 md:col-span-2">
                        Dit standaardsysteem gebruikt vaste basisafspraken (zoals 1SA {detailKarakteristiek.saBereik} en {detailKarakteristiek.hogeKleuren}). Kloon het systeem om varianten en conventies aan te passen.
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>

            {/* Duidelijke oproep om te klonen */}
            <div
              data-testid="standaard-systeem-melding"
              className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="text-slate-700 dark:text-slate-200">
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {t('biedsysteem.alleenLezenEditorTitel')}
                </strong>
                <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('biedsysteem.alleenLezenEditorMelding')}
                </p>
              </div>
              <button
                type="button"
                data-testid="btn-kloon-om-aan-te-passen"
                onClick={() =>
                  handleKloonVanuitId(jsonSysteem.id, `${jsonSysteem.naam} (Kopie)`, true)
                }
                className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {t('biedsysteem.kloonOmAanTePassenKnop')}
              </button>
            </div>
          </div>
        ) : (
          <>
        {/* 7 Tabbladen: 6 Systeemkaart-hoofdstukken + Editor */}
        <nav
          role="tablist"
          aria-label={t('biedsysteem.systeemkaart')}
          className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3 print:hidden"
        >
          {SYSTEEMKAART_HOOFDSTUKKEN.map((h) => {
            const actief = actieveDetailTab === h.id;
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={actief}
                data-testid={`detail-tab-${h.id}`}
                onClick={() => setActieveDetailTab(h.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  actief
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60'
                }`}
              >
                {h.nummer}. {t(h.titelSleutel)}
              </button>
            );
          })}
          <button
            type="button"
            role="tab"
            aria-selected={actieveDetailTab === 'editor'}
            data-testid="detail-tab-editor"
            onClick={() => setActieveDetailTab('editor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              actieveDetailTab === 'editor'
                ? 'bg-emerald-600 text-white font-semibold'
                : 'bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            {t('systeemkaart.editorTabTitel')}
          </button>
        </nav>

        {/* Tabblad inhoud */}
        <div className="print:hidden">
          {actieveDetailTab === 'editor' ? (
            <ConventieJsonEditor
              profiel={jsonSysteem}
              onProfielBijgewerkt={(nieuw, melding) => synchroniseerActiefProfiel(nieuw, melding)}
              onFout={(msg) => setImportFout(msg)}
              onKloonVerzoek={() =>
                handleKloonVanuitId(jsonSysteem.id, `${jsonSysteem.naam} (Kopie)`, true)
              }
            />
          ) : actieveDetailTab === 'uitkomen-signaleren' ? (
            <div className="bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-700/60 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  6. {t('systeemkaart.hoofdstuk6Titel')}
                </h3>
                <p className="text-slate-500 dark:text-slate-400">{t('systeemkaart.hoofdstuk6Subtitel')}</p>
              </div>

              {isStandaardSysteem ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenKleur')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.uitkomstKleurStijl ?? '4e-van-boven'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.uitkomstTegenKleur}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.uitkomstTegenSA')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.uitkomstSAStijl ?? '4e-van-boven'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.uitkomstTegenSA}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.aanloopSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.aanloopStijl ?? 'hoog-aan'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.aanloopSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.afwerpSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.afwerpStijl ?? 'hoog-aan'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.afwerpSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">{t('systeemkaart.tellenSignaal')}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono">
                          {leadsForm.tellenStijl ?? 'hoog-even'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">{leadsForm.tellenSignaal}</dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">Lavinthal bij introever</span>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${leadsForm.lavinthalBijAftroever ? 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {leadsForm.lavinthalBijAftroever ? 'Actief' : 'Niet ingesteld'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {leadsForm.lavinthalBijAftroever ? 'Kleurpreferentie bij aftroever partner' : 'Geen vaste aftroef-kleurpreferentie'}
                      </dd>
                    </div>
                    <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-500 dark:text-slate-400">Smith-echo tegen SA</span>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${leadsForm.smithEcho ? 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {leadsForm.smithEcho ? 'Actief' : 'Niet ingesteld'}
                        </span>
                      </div>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {leadsForm.smithEcho ? 'Hoog = positief voor uitkomstkleur op leider’s werkkleur' : 'Geen Smith-echo'}
                      </dd>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        handleKloonVanuitId(jsonSysteem.id, `${jsonSysteem.naam} (Kopie)`, true)
                      }
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {t('biedsysteem.kloonVoorEditorKnop')}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  data-testid="uitkomen-signaleren-editor"
                  onSubmit={handleSlaUitkomenEnSignalerenOp}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Uitkomststijl troefcontract (kleur)
                      </span>
                      <select
                        data-testid="select-uitkomst-kleur-stijl"
                        value={leadsForm.uitkomstKleurStijl ?? '4e-van-boven'}
                        onChange={(e) =>
                          updateGestructureerdVeld('uitkomstKleurStijl', e.target.value as UitkomstKleurStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="4e-van-boven">4e van boven</option>
                        <option value="1-3-5">1e / 3e / 5e (oneven-aanmoedigend)</option>
                        <option value="hoogste-kleintje-plaatje">Hoogste van serie / kleintje plaatje</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Honneurs tegen troef (A/H afspraak)
                      </span>
                      <select
                        data-testid="select-ah-tegen-kleur"
                        value={leadsForm.ahTegenKleur ?? 'aas-van-ah'}
                        onChange={(e) =>
                          updateGestructureerdVeld('ahTegenKleur', e.target.value as AhTegenKleurStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="aas-van-ah">Aas van AH (vraagt aan/af signaal)</option>
                        <option value="heer-van-ah">Heer van AH (standaard Acol)</option>
                        <option value="heer-van-ah-sec">Heer van AH sec / AHx (Bridge TV)</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Uitkomststijl SA-contract
                      </span>
                      <select
                        data-testid="select-uitkomst-sa-stijl"
                        value={leadsForm.uitkomstSAStijl ?? '4e-van-boven'}
                        onChange={(e) =>
                          updateGestructureerdVeld('uitkomstSAStijl', e.target.value as UitkomstSAStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="4e-van-boven">4e van boven</option>
                        <option value="kleintje-plaatje-2e-slecht">Kleintje plaatje, 2e van slechte kleur</option>
                        <option value="mud">MUD (Middle-Up-Down)</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Aanloopsignaal (bij partners uitkomst)
                      </span>
                      <select
                        data-testid="select-aanloop-stijl"
                        value={leadsForm.aanloopStijl ?? 'hoog-aan'}
                        onChange={(e) =>
                          updateGestructureerdVeld('aanloopStijl', e.target.value as AanloopStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-aan">Hoog-laag = aanmoedigend (standaard)</option>
                        <option value="laag-aan">Laag-hoog = aanmoedigend / Omgekeerd (Bridge TV)</option>
                        <option value="oneven-aan">Oneven = aan (3, 5, 7, 9)</option>
                        <option value="schiedams">Schiedams (indirect / even=aan)</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Afwerpsignaal (eerste afgooi)
                      </span>
                      <select
                        data-testid="select-afwerp-stijl"
                        value={leadsForm.afwerpStijl ?? 'hoog-aan'}
                        onChange={(e) =>
                          updateGestructureerdVeld('afwerpStijl', e.target.value as AfwerpStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-aan">Hoog = aan, Laag = af (standaard)</option>
                        <option value="laag-aan">Laag = aan, Hoog = af / Omgekeerd (Bridge TV)</option>
                        <option value="oneven-aan">Oneven = aan (3, 5, 7, 9)</option>
                        <option value="schiedams">Schiedams (kleur van aflegger)</option>
                        <option value="lavinthal">Lavinthal (kleurpreferentie)</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-slate-700 dark:text-slate-300 block mb-1 font-medium">
                        Telsignaal (lengte aangeven)
                      </span>
                      <select
                        data-testid="select-tellen-stijl"
                        value={leadsForm.tellenStijl ?? 'hoog-even'}
                        onChange={(e) =>
                          updateGestructureerdVeld('tellenStijl', e.target.value as TellenStijl)
                        }
                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white"
                      >
                        <option value="hoog-even">Hoog-laag = even aantal (standaard)</option>
                        <option value="laag-even">Laag-hoog = even aantal / Omgekeerd (Bridge TV)</option>
                      </select>
                    </label>

                    <div className="sm:col-span-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="checkbox-lavinthal-aftroever"
                          checked={leadsForm.lavinthalBijAftroever ?? false}
                          onChange={(e) =>
                            updateGestructureerdVeld('lavinthalBijAftroever', e.target.checked)
                          }
                          className="rounded border-slate-300 dark:border-slate-700 text-emerald-500 focus:ring-emerald-400"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          Lavinthal bij aftroever (kleurpreferentie bij geven van introever door partner)
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="checkbox-smith-echo"
                          checked={leadsForm.smithEcho ?? false}
                          onChange={(e) =>
                            updateGestructureerdVeld('smithEcho', e.target.checked)
                          }
                          className="rounded border-slate-300 dark:border-slate-700 text-emerald-500 focus:ring-emerald-400"
                        />
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          Smith-echo tegen Sans Atout (hoog op leider’s werkkleur moedigt uitkomstkleur uit slag 1 aan)
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Systeemkaart-tekst (automatisch gegenereerd, direct aanpasbaar)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.uitkomstTegenKleur')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.uitkomstTegenKleur}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, uitkomstTegenKleur: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.uitkomstTegenSA')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.uitkomstTegenSA}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, uitkomstTegenSA: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.aanloopSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.aanloopSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, aanloopSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.afwerpSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.afwerpSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, afwerpSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block mb-1">
                          {t('systeemkaart.tellenSignaal')}
                        </span>
                        <input
                          type="text"
                          value={leadsForm.tellenSignaal}
                          onChange={(e) =>
                            setLeadsForm((p) => ({ ...p, tellenSignaal: e.target.value }))
                          }
                          className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      data-testid="btn-opslaan-uitkomen-signaleren"
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      {t('systeemkaart.opslaanAfspraken')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : huidigHoofdstuk ? (
            <div className="bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/70 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/60 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {huidigHoofdstuk.nummer}. {t(huidigHoofdstuk.titelSleutel)}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t(huidigHoofdstuk.subtitelSleutel)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setToonRegelDetails((v) => !v)}
                  className="px-2.5 py-1 text-xs bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  {toonRegelDetails ? t('systeemkaart.weergaveCompact') : t('systeemkaart.weergaveDetails')}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {haalFamiliesVoorHoofdstuk(jsonSysteem, huidigHoofdstuk).map((jf) => {
                  const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                  const actief = isFamilieActiefVoorSysteem(jsonSysteem, jf.id, alleFamilies);
                  const familieRegels = samengevoegdeSysteemRegels.filter(
                    (r) => r.familieId === jf.id
                  );
                  const open = toonRegelDetails || !!uitgeklapteJsonFamilies[jf.id];

                  return (
                    <div
                      key={jf.id}
                      data-testid={`json-familie-${jf.id}`}
                      className={`border rounded-lg p-3 space-y-2 ${
                        actief
                          ? 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-700/80'
                          : 'bg-slate-100 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {resolveBiedTekst(jf.naam, taal)}
                          </div>
                          {jf.beschrijving && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {resolveBiedTekst(jf.beschrijving, taal)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`json-familie-toggle-${jf.id}`}
                            onClick={() => handleToggleJsonFamilie(jf.id)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              actief
                                ? 'bg-emerald-100 dark:bg-emerald-600/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {actief ? t('systeemkaart.statusAan') : t('systeemkaart.statusUit')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setUitgeklapteJsonFamilies((prev) => ({
                                ...prev,
                                [jf.id]: !prev[jf.id],
                              }))
                            }
                            className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                            aria-label={resolveBiedTekst(jf.naam, taal)}
                          >
                            {open ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {jf.opties && Object.keys(jf.opties).length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {Object.entries(jf.opties).map(([optieKey, optieDef]) => {
                            const huidigeKeuze =
                              jsonSysteem.familieKeuzes?.[jf.id]?.[optieKey] ?? optieDef.standaard;
                            return (
                              <label
                                key={optieKey}
                                className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                              >
                                <span className="text-slate-500 dark:text-slate-400">
                                  {resolveBiedTekst(optieDef.label, taal)}:
                                </span>
                                <select
                                  data-testid={`json-familie-optie-${jf.id}-${optieKey}`}
                                  value={huidigeKeuze}
                                  onChange={(e) =>
                                    handleWisselFamilieOptie(jf.id, optieKey, e.target.value)
                                  }
                                  className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-[11px] rounded px-2 py-0.5 cursor-pointer"
                                >
                                  {optieDef.keuzes.map((keuze) => (
                                    <option key={keuze} value={keuze}>
                                      {keuze}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {open && familieRegels.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                          {familieRegels.map((r) => (
                            <div
                              key={r.id}
                              className="p-2 rounded bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                                  {resolveBiedTekst(r.naam, taal)}
                                </span>
                                {r.beschrijving && (
                                  <span className="text-slate-500 dark:text-slate-400 block">
                                    {resolveBiedTekst(r.beschrijving, taal)}
                                  </span>
                                )}
                              </div>
                              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-slate-800 font-mono text-emerald-800 dark:text-emerald-300 font-semibold shrink-0">
                                {formatBod(r.bod, taal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="convention-manager-view"
      className="max-w-5xl mx-auto p-4 sm:p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 dark:bg-emerald-600/20 text-emerald-700 dark:text-emerald-400 rounded-lg border border-emerald-300 dark:border-emerald-500/30">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Systeemkaart &amp; Biedsysteembeheer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Beheer standaard- en eigen biedsystemen, stel NZ/OW-tafelprofielen in en configureer de 5-fasen systeemkaart
            </p>
          </div>
        </div>
        {onSluiten && (
          <button
            type="button"
            onClick={onSluiten}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Onderdeel 1: Systeemkiezer, Beheerbalk & Tafelkoppeling (NZ / OW) */}
      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200 dark:border-slate-700/60 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="json-systeem-select"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
            >
              Geselecteerd Biedsysteem (Systeemkaart)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="json-systeem-select"
                data-testid="json-systeem-select"
                value={jsonSysteem.id}
                onChange={(e) => handleJsonSysteemKiezen(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
              >
                <optgroup label="Standaardsystemen (Alleen-lezen)">
                  {INGEBOUWDE_JSON_SYSTEMEN.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.naam} (Standaard)
                    </option>
                  ))}
                </optgroup>
                {eigenSystemen.length > 0 && (
                  <optgroup label="Eigen systemen">
                    {eigenSystemen.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.naam} (Eigen)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              <select
                id="systeem-select"
                data-testid="systeem-select"
                value={systeem.id}
                onChange={(e) => handleSysteemKiezen(e.target.value)}
                aria-label="Basisprofiel"
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-lg px-2.5 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
              >
                {BESCHIKBARE_BIEDSYSTEMEN.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.naam}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Beheer-actieknoppen */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-klone-systeem"
              onClick={() => {
                setKloonNaam(`${jsonSysteem.naam} (Kopie)`);
                setToonKloonInvoer((v) => !v);
              }}
              className="px-3 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              Kopieer naar nieuw systeem
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBestand}
              className="hidden"
              data-testid="input-importeer-json"
            />
            <button
              type="button"
              data-testid="btn-importeer-json"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Importeren (.json)
            </button>

            <button
              type="button"
              data-testid="btn-exporteer-json"
              onClick={handleExporteerJson}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Exporteren (.json)
            </button>

            <button
              type="button"
              data-testid="btn-herstel-standaard"
              disabled={isStandaardSysteem}
              onClick={handleHerstelStandaard}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Herstel standaard
            </button>

            <button
              type="button"
              data-testid="btn-verwijder-systeem"
              disabled={isStandaardSysteem}
              onClick={handleVerwijderSysteem}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-40 disabled:cursor-not-allowed text-red-600 dark:text-red-300 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Verwijderen
            </button>

            <button
              type="button"
              data-testid="btn-print-systeemkaart"
              onClick={() => setToonPrintWeergave((v) => !v)}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Systeemkaart printen / PDF
            </button>
          </div>
        </div>

        {/* Inline invoer voor klonen */}
        {toonKloonInvoer && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              data-testid="input-klone-naam"
              value={kloonNaam}
              onChange={(e) => setKloonNaam(e.target.value)}
              placeholder="Naam voor het eigen biedsysteem..."
              className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              data-testid="btn-bevestig-klone"
              onClick={handleKloonSysteem}
              className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Kopie opslaan
            </button>
          </div>
        )}

        {/* Aparte snelkeuze voor de actieve speltafel: Ons systeem (NZ) vs Tegenpartij (OW) */}
        <div
          data-testid="tafel-systeem-koppeling"
          className="pt-3 border-t border-slate-200 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div className="bg-white dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">Ons systeem (Noord-Zuid)</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Actief voor Noord en Zuid aan de speeltafel</span>
            </div>
            <select
              data-testid="select-systeem-nz"
              value={systeemIdNZ}
              onChange={(e) => handleKiesSysteemNZ(e.target.value)}
              aria-label="Ons systeem (NZ)"
              className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {alleBeschikbareSystemen.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">Tegenpartij (Oost-West)</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Actief voor Oost en West aan de speeltafel</span>
            </div>
            <select
              data-testid="select-systeem-ow"
              value={systeemIdOW}
              onChange={(e) => handleKiesSysteemOW(e.target.value)}
              aria-label="Tegenpartij systeem (OW)"
              className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {alleBeschikbareSystemen.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Samenvatting kernparameters (Algemeen & Openingstijl) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200 dark:border-slate-700/50 text-xs tabular-nums">
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Hoge Kleuren</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {speelt4KaartHoog ? '4-kaart hoog' : '5-kaart hoog'}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">1SA Bereik</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{effectieve1SARange}</span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Openingskracht</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {systeem.basisParameters.minHcpVoorOpening ?? 12}+ HCP · Zar 26+
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40">
            <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Systeemstatus</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isStandaardSysteem ? 'Standaardsjabloon' : 'Eigen systeem'}
            </span>
          </div>

          {/* Gerber 4♣ Optionele Schakelaar */}
          <div className="bg-white dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/40 flex items-center justify-between col-span-2 sm:col-span-4 mt-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Gerber 4♣ Conventie</span>
              <span className="text-slate-500 dark:text-slate-400 text-2xs">(4♣ Azen vragen direct op 1SA/2SA opening)</span>
            </div>
            <button
              type="button"
              data-testid="toggle-use-gerber"
              onClick={handleToggleGerber}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                systeem.basisParameters.useGerber ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label="Toggle Gerber 4♣"
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  systeem.basisParameters.useGerber ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Meldingen: Importfout, Actiebevestiging, Standaardsysteem-notificatie & Conflictdetectie */}
      {importFout && (
        <div
          data-testid="import-foutmelding"
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block text-red-900 dark:text-red-100">Fout bij verwerken van biedsysteem</strong>
              <span>{importFout}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setImportFout(null)}
            className="text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-white cursor-pointer"
            aria-label="Sluit foutmelding"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actieMelding && (
        <div
          data-testid="actie-melding"
          className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between"
        >
          <span>{actieMelding}</span>
          <button
            type="button"
            onClick={() => setActieMelding(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-white cursor-pointer"
            aria-label="Sluit melding"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isStandaardSysteem && (
        <div
          data-testid="standaard-systeem-melding"
          className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="text-slate-700 dark:text-slate-200">
            <strong className="font-semibold text-slate-900 dark:text-white">
              Standaardsysteem — maak een kopie om aanpassingen te maken
            </strong>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
              Ingebouwde NBB/ACOL-sjablonen zijn alleen-lezen zodat de referentie-instellingen altijd behouden blijven.
            </p>
          </div>
          <button
            type="button"
            data-testid="btn-direct-kopieren"
            onClick={handleKloonSysteem}
            className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            Direct kopie maken
          </button>
        </div>
      )}

      {conflicten.length > 0 && (
        <div
          data-testid="systeem-conflict-waarschuwing"
          role="alert"
          className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-600/50 space-y-2 text-xs"
        >
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Conflictdetectie ({conflicten.length} aandachtspunt{conflicten.length > 1 ? 'en' : ''})</span>
          </div>
          <div className="space-y-1.5 text-amber-900 dark:text-amber-100/90">
            {conflicten.map((c) => (
              <div key={c.id} data-testid={`conflict-item-${c.id}`}>
                <strong className="font-semibold text-amber-950 dark:text-amber-200">{c.titel}:</strong> {c.uitleg}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optionele WBF / NBB Systeemkaart Printweergave */}
      {toonPrintWeergave && (
        <div
          data-testid="systeemkaart-print-weergave"
          className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                WBF / NBB Systeemkaart — {jsonSysteem.naam}
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                Paar NZ: {alleBeschikbareSystemen.find((s) => s.id === systeemIdNZ)?.naam ?? systeemIdNZ} · Paar OW: {alleBeschikbareSystemen.find((s) => s.id === systeemIdOW)?.naam ?? systeemIdOW}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Afdrukken / Opslaan als PDF
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SYSTEEMKAART_FASEN.map((fase) => (
              <div key={fase.id} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white mb-1">
                  {fase.nummer}. {fase.titel}
                </div>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                  {fase.familieIds.map((fid) => {
                    const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                    const fam = alleFamilies.find((f) => f.id === fid);
                    if (!fam) return null;
                    const aan = isFamilieActiefVoorSysteem(jsonSysteem, fid, alleFamilies);
                    return (
                      <li key={fid} className="flex items-center justify-between gap-2">
                        <span>{resolveBiedTekst(fam.naam)}</span>
                        <span className={aan ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-slate-400 dark:text-slate-500'}>
                          {aan ? 'Actief' : 'Uit'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Onderdeel 2 & 3: Gestructureerde 5-Fasen Systeemkaart & Interactieve Editor */}
      <div
        data-testid="json-bibliotheek-sectie"
        className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700/60 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700/50 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400 border border-sky-300 dark:border-sky-500/30">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Systeemkaart in 5 Biedfasen — {jsonSysteem.naam}
                </h3>
                <span
                  data-testid="json-validatie-badge"
                  className={`inline-flex items-center gap-1 text-2xs px-2 py-0.5 rounded border ${
                    validatie.isGeldig
                      ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                      : 'bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-300 dark:border-red-500/30'
                  }`}
                >
                  {validatie.isGeldig ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  {validatie.isGeldig
                    ? `Valide · ${ALLE_BASIS_FAMILIES.length} families · ${effectieveRegels.length} actieve regels`
                    : `${validatie.fouten.length} validatiefouten`}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {resolveBiedTekst(jsonSysteem.beschrijving) || 'Overzicht van alle biedafspraken volgens de natuurlijke opbouw van een bridgeveiling.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="toggle-geavanceerd-regeldetails"
            onClick={() => setToonRegelDetails((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
            Geavanceerd / Regeldetails {toonRegelDetails ? 'verbergen' : 'tonen'}
          </button>
        </div>

        {/* De 5 natuurlijke bridge-biedfasen */}
        <div className="space-y-5">
          {SYSTEEMKAART_FASEN.map((fase) => {
            const faseFamilies = fase.familieIds
              .map((fid) => ALLE_BASIS_FAMILIES.find((f) => f.id === fid))
              .filter((f): f is NonNullable<typeof f> => Boolean(f));

            return (
              <div
                key={fase.id}
                data-testid={`systeemkaart-fase-${fase.nummer}`}
                className="bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {fase.nummer}. {fase.titel}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{fase.subtitel}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {faseFamilies.map((jf) => {
                    const alleFamilies = haalAlleSysteemFamiliesOp(jsonSysteem);
                    const actief = isFamilieActiefVoorSysteem(jsonSysteem, jf.id, alleFamilies);
                    const familieRegels = samengevoegdeSysteemRegels.filter(
                      (r) => r.familieId === jf.id
                    );
                    const open =
                      toonRegelDetails || !!uitgeklapteJsonFamilies[jf.id];

                    return (
                      <div
                        key={jf.id}
                        data-testid={`json-familie-${jf.id}`}
                        className={`border rounded-lg p-3 space-y-2 transition-colors ${
                          actief
                            ? 'bg-slate-50 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700/80'
                            : 'bg-slate-100 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">{resolveBiedTekst(jf.naam)}</div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{resolveBiedTekst(jf.beschrijving)}</p>
                            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                              {familieRegels.length} biedafspraken
                              {toonRegelDetails ? ` · familie: ${jf.id}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              data-testid={`json-familie-toggle-${jf.id}`}
                              onClick={() => handleToggleJsonFamilie(jf.id)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                                actief
                                  ? 'bg-emerald-100 dark:bg-emerald-600/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                              }`}
                            >
                              {actief ? 'Aan' : 'Uit'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setUitgeklapteJsonFamilies((prev) => ({
                                  ...prev,
                                  [jf.id]: !prev[jf.id],
                                }))
                              }
                              className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
                              aria-label={`Toon biedregels voor ${resolveBiedTekst(jf.naam)}`}
                            >
                              {open ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {jf.opties && Object.keys(jf.opties).length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {Object.entries(jf.opties).map(([optieKey, optieDef]) => {
                              const huidigeKeuze =
                                jsonSysteem.familieKeuzes?.[jf.id]?.[optieKey] ?? optieDef.standaard;
                              return (
                                <label
                                  key={optieKey}
                                  className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                                >
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {resolveBiedTekst(optieDef.label, taal)}:
                                  </span>
                                  <select
                                    data-testid={`json-familie-optie-${jf.id}-${optieKey}`}
                                    value={huidigeKeuze}
                                    onChange={(e) =>
                                      handleWisselFamilieOptie(jf.id, optieKey, e.target.value)
                                    }
                                    className="bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-[11px] rounded px-2 py-0.5 cursor-pointer"
                                  >
                                    {optieDef.keuzes.map((keuze) => (
                                      <option key={keuze} value={keuze}>
                                        {keuze}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {open && familieRegels.length > 0 && (
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            {familieRegels.map((r) => {
                              const hcpTekst = formatHcpSamenvatting(r);
                              const lengteTekst = formatKaartlengteSamenvatting(r);
                              const isAanHetBewerken = bewerkRegelId === r.id;

                              return (
                                <div
                                  key={r.id}
                                  className="p-2 rounded bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 space-y-1.5 text-[11px]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                                        {resolveBiedTekst(r.naam)}
                                      </span>
                                      {r.beschrijving && (
                                        <span className="text-slate-500 dark:text-slate-400 block">
                                          {resolveBiedTekst(r.beschrijving)}
                                        </span>
                                      )}
                                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                        {[
                                          hcpTekst,
                                          lengteTekst,
                                          toonRegelDetails ? `id: ${r.id}` : null,
                                          toonRegelDetails ? `prio: ${r.prioriteit}` : null,
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-slate-800 font-mono text-emerald-800 dark:text-emerald-300 font-semibold">
                                        {formatBodLabel(r.bod)}
                                      </span>
                                      {!isStandaardSysteem && (
                                        <button
                                          type="button"
                                          data-testid={`btn-bewerk-regel-${r.id}`}
                                          onClick={() =>
                                            isAanHetBewerken
                                              ? setBewerkRegelId(null)
                                              : handleStartBewerkRegel(r)
                                          }
                                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent cursor-pointer whitespace-nowrap"
                                        >
                                          {isAanHetBewerken ? 'Sluit' : 'Pas aan'}
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {!isStandaardSysteem && isAanHetBewerken && (
                                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                      <label className="block">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Min HCP</span>
                                        <input
                                          type="number"
                                          value={editMinHcp}
                                          onChange={(e) => setEditMinHcp(e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Max HCP</span>
                                        <input
                                          type="number"
                                          value={editMaxHcp}
                                          onChange={(e) => setEditMaxHcp(e.target.value)}
                                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                        />
                                      </label>
                                      <label className="block sm:col-span-3">
                                        <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                                          Nederlandse omschrijving
                                        </span>
                                        <div className="flex gap-2">
                                          <input
                                            type="text"
                                            value={editBeschrijving}
                                            onChange={(e) => setEditBeschrijving(e.target.value)}
                                            className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-900 dark:text-white"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleSlaRegelOverrideOp(r.id)}
                                            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                                          >
                                            Opslaan
                                          </button>
                                        </div>
                                      </label>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Custom Regel Formulier (alleen voor bewerkbare eigen systemen) */}
        {!isStandaardSysteem && (
          <form
            data-testid="custom-regel-formulier"
            onSubmit={handleVoegCustomRegelToe}
            className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Eigen biedregel toevoegen aan {jsonSysteem.naam}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Wordt direct gevalideerd tegen het biedsysteem-schema en opgeslagen in uw eigen systeemprofiel.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Naam van afspraak</span>
                <input
                  type="text"
                  data-testid="input-custom-naam"
                  value={customNaam}
                  onChange={(e) => setCustomNaam(e.target.value)}
                  placeholder="bijv. Mexican 2♦"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Conventiefamilie</span>
                <select
                  data-testid="select-custom-familie"
                  value={customFamilieId}
                  onChange={(e) => setCustomFamilieId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                >
                  {ALLE_BASIS_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {resolveBiedTekst(f.naam)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Biedfase</span>
                <select
                  value={customBiedFase}
                  onChange={(e) => setCustomBiedFase(e.target.value as BiedRegel['biedFase'])}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                >
                  <option value="opening">Opening</option>
                  <option value="antwoord">Antwoord</option>
                  <option value="herbieding">Herbieding</option>
                  <option value="volgbod">Volgbod</option>
                  <option value="competitief">Competitief</option>
                  <option value="slem">Slem</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Bod (bijv. 2D, 2SA)</span>
                <input
                  type="text"
                  data-testid="input-custom-bod"
                  value={customBod}
                  onChange={(e) => setCustomBod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Min HCP</span>
                <input
                  type="number"
                  value={customMinHcp}
                  onChange={(e) => setCustomMinHcp(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Max HCP</span>
                <input
                  type="number"
                  value={customMaxHcp}
                  onChange={(e) => setCustomMaxHcp(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Prioriteit (1–100)</span>
                <input
                  type="number"
                  value={customPrioriteit}
                  onChange={(e) => setCustomPrioriteit(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  data-testid="btn-voeg-custom-regel-toe"
                  className="w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Regel toevoegen
                </button>
              </div>
            </div>

            {toonRegelDetails && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400 block mb-1">Technisch regel-ID (optioneel)</span>
                  <input
                    type="text"
                    value={customId}
                    onChange={(e) => setCustomId(e.target.value)}
                    placeholder="bijv. eigen-2d-mexican"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customAlert}
                    onChange={(e) => setCustomAlert(e.target.checked)}
                  />
                  <span className="text-slate-700 dark:text-slate-300">Alertplichtig bod (WBF Law 40)</span>
                </label>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Overzicht Conventiebundels (snelschakelaars voor 1SA-behandeling, Muiderberg, etc.) */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
          Sneloverzicht Basisbundels ({systeem.naam})
        </h3>
        <div className="space-y-2.5">
          {systeem.families.map((familie: ConventieFamilie) => {
            const isUitgeklapt = !!uitgeklapteFamilies[familie.id];
            return (
              <div
                key={familie.id}
                data-testid={`familie-card-${familie.id}`}
                className={`rounded-xl border transition-colors ${
                  familie.ingeschakeld
                    ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                    : 'bg-slate-100 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                }`}
              >
                <div className="p-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid={`familie-toggle-${familie.id}`}
                      onClick={() => handleToggleFamilie(familie.id)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                        familie.ingeschakeld ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      aria-label={`Toggle ${familie.naam}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          familie.ingeschakeld ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">
                          {familie.naam}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {familie.ingeschakeld ? 'Ingeschakeld' : 'Uitgeschakeld'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {familie.beschrijving}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleUitklappen(familie.id)}
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs whitespace-nowrap shrink-0"
                    aria-label="Toon regels"
                  >
                    <span>{familie.regels.length} regels</span>
                    {isUitgeklapt ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {isUitgeklapt && familie.regels.length > 0 && (
                  <div className="px-4 pb-3.5 pt-2 border-t border-slate-200 dark:border-slate-700/40 space-y-1.5">
                    {familie.regels.map((regel) => (
                      <div
                        key={regel.id}
                        className="bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {regel.naam}
                          </span>
                          {regel.alert && (
                            <span className="text-amber-700 dark:text-amber-300 text-2xs font-semibold">
                              · Alert
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 flex items-center gap-2 text-2xs">
                          {regel.uitleg && <span>{regel.uitleg}</span>}
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                            Bod: {regel.bod.niveau} {regel.bod.kleur ?? 'Pas'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
