/**
 * Sessie 137: Pure helpers voor de 6-hoofdstukken WBF/NBB-systeemkaart,
 * hoofdkarakteristiek-berekening, A4 PDF-data, eigen conventiefamilies/regels
 * en veilig systeembeheer met NZ/OW-fallback.
 */

import {
  resolveBiedTekst,
  type BereikConditie,
  type BiedConditie,
  type BiedFamilie,
  type BiedFamilieOptie,
  type BiedRegel,
  type BiedSysteemProfiel,
  type BiedTekstVeld,
  type SysteemUitkomstenConfig,
  type UitkomenEnSignalerenConfig,
  normaliseerSysteemUitkomsten,
  normaliseerUitkomenEnSignaleren,
} from './biddingSchema';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../data/bidding';
import { voegSysteemRegelsSamen, isFamilieActiefVoorSysteem } from './jsonBiddingEngine';
import {
  DEFAULT_BIDDING_SYSTEM_ID,
  getActiefJsonSysteem,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
} from './biddingEngine';
import {
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../storage/userBiddingSystemStore';
import { t, haalActieveTaalOp, type OndersteundeTaal } from '../i18n';
import { formatBod } from '../i18n/bridgeFormat';

export const STANDAARD_FALLBACK_SYSTEEM_ID = DEFAULT_BIDDING_SYSTEM_ID;

export type SysteemkaartHoofdstukId =
  | '1-niveau-antwoorden'
  | '2-niveau-preemptief'
  | 'sa-systeem'
  | 'speciale-conventies-tussenbieden'
  | 'slem-bieden'
  | 'uitkomen-signaleren';

export type DetailTabId = SysteemkaartHoofdstukId | 'editor';

export interface SysteemkaartHoofdstukDefinitie {
  nummer: 1 | 2 | 3 | 4 | 5 | 6;
  id: SysteemkaartHoofdstukId;
  titelSleutel: string;
  subtitelSleutel: string;
  familieIds: string[];
  customCategorieen: string[];
}

export const SYSTEEMKAART_HOOFDSTUKKEN: readonly SysteemkaartHoofdstukDefinitie[] = [
  {
    nummer: 1,
    id: '1-niveau-antwoorden',
    titelSleutel: 'systeemkaart.hoofdstuk1Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk1Subtitel',
    familieIds: [
      'opening-1-vijfkaart-hoog',
      'opening-1-montreal-4432',
      'opening-1-vierkaart-hoog',
      'minor-raises-natuurlijk',
      'inverted-minors',
      'major-raises-standaard',
      'bergen-raises',
      'checkback-uit',
      'checkback-nmf',
      'xy-sa',
      'roudi',
      'drury',
      'transfer-walsh-1c',
      'twee-over-een-gf',
      'derde-kleur-forcing',
      'herbiedingen',
    ],
    customCategorieen: ['1-niveau', 'openingen', 'antwoorden', 'herbiedingen'],
  },
  {
    nummer: 2,
    id: '2-niveau-preemptief',
    titelSleutel: 'systeemkaart.hoofdstuk2Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk2Subtitel',
    familieIds: [
      'sterke-2klaver',
      'sef-sterke-opening',
      'benji-2c-2d',
      'sterke-2d-relais',
      'zwakke-twee',
      'zwakke-twee-5-6-ogust',
      'muiderberg',
      'multi-2d',
      'preempts-normaal',
      'preempts-agressief',
      'gambling-3sa',
    ],
    customCategorieen: ['2-niveau', 'preemptief', 'tweekleuren'],
  },
  {
    nummer: 3,
    id: 'sa-systeem',
    titelSleutel: 'systeemkaart.hoofdstuk3Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk3Subtitel',
    familieIds: [
      'opening-1sa-15-17',
      'opening-1sa-12-14',
      'stayman-klassiek',
      'puppet-stayman-1sa',
      'opening-2sa',
      'gambling-3sa',
      'stayman-2sa-klassiek',
      'niemeijer-2sa',
      'jacoby-transfers',
      'texas-transfers',
      'minor-transfers-uit',
      'minor-transfers-2s-3c',
      'minor-transfers-four-suit',
      'kwantitatief-4sa',
    ],
    customCategorieen: ['sa', 'sa-systeem', 'sa_antwoorden'],
  },
  {
    nummer: 4,
    id: 'speciale-conventies-tussenbieden',
    titelSleutel: 'systeemkaart.hoofdstuk4Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk4Subtitel',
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
      'reverse',
      'vierde-kleur',
      'multi-landy',
      'landy',
      'cappelletti',
      'dont',
      'strafdoublet-1sa',
      'lebensohl',
      'verdediging-multi-muiderberg',
      'truscott-jordan-2sa',
    ],
    customCategorieen: ['conventies', 'tussenbieden', 'volgboden', 'verdediging'],
  },
  {
    nummer: 5,
    id: 'slem-bieden',
    titelSleutel: 'systeemkaart.hoofdstuk5Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk5Subtitel',
    familieIds: [
      'rkcb',
      'klassiek-blackwood',
      'avarelli',
      'gerber',
      'gemengde-cuebids',
      'lightner-doublet',
    ],
    customCategorieen: ['slem', 'slemconventies'],
  },
  {
    nummer: 6,
    id: 'uitkomen-signaleren',
    titelSleutel: 'systeemkaart.hoofdstuk6Titel',
    subtitelSleutel: 'systeemkaart.hoofdstuk6Subtitel',
    familieIds: [],
    customCategorieen: ['uitkomen', 'signaleren'],
  },
] as const;

export interface SysteemKarakteristiek {
  saBereik: string;
  hogeKleuren: string;
  tweeOpeningen: string;
  belangrijksteConventies: string[];
  actieveRegelsAantal: number;
  isStandaard: boolean;
}

export function isStandaardBiedSysteem(profiel: BiedSysteemProfiel): boolean {
  return (
    profiel.isReadOnly === true ||
    profiel.isStandaard === true ||
    profiel.ingebouwd === true
  );
}

export function haalAlleSysteemFamiliesOp(profiel: BiedSysteemProfiel): BiedFamilie[] {
  const custom = profiel.customFamilies ?? [];
  const customIds = new Set(custom.map((f) => f.id));
  const basis = ALLE_BASIS_FAMILIES.filter((f) => !customIds.has(f.id));
  return [...basis, ...custom];
}

export function haalFamiliesVoorHoofdstuk(
  profiel: BiedSysteemProfiel,
  hoofdstuk: SysteemkaartHoofdstukDefinitie
): BiedFamilie[] {
  const alle = haalAlleSysteemFamiliesOp(profiel);
  const direct = hoofdstuk.familieIds
    .map((fid) => alle.find((f) => f.id === fid))
    .filter((f): f is BiedFamilie => Boolean(f));

  const directIds = new Set(direct.map((f) => f.id));
  const customGekoppeld = (profiel.customFamilies ?? []).filter((f) => {
    if (directIds.has(f.id)) return false;
    const cat = (f.categorie ?? '').toLowerCase().trim();
    if (!cat && hoofdstuk.nummer === 4) return true;
    return hoofdstuk.customCategorieen.includes(cat);
  });

  return [...direct, ...customGekoppeld];
}

export function bepaalStandaardUitkomenEnSignaleren(
  profiel: BiedSysteemProfiel
): UitkomenEnSignalerenConfig {
  const isAcol =
    profiel.id === 'acol-standaard' || profiel.bronSysteemId === 'acol-standaard';
  const isBridgeTv =
    profiel.id === 'bridge-tv-v1-12' || profiel.bronSysteemId === 'bridge-tv-v1-12';
  const isStandaardVijfkaartHoog =
    profiel.id === 'standaard-vijfkaart-hoog' ||
    profiel.bronSysteemId === 'standaard-vijfkaart-hoog' ||
    profiel.id === 'nbb-standaard-hoog-clubspelers' ||
    profiel.bronSysteemId === 'nbb-standaard-hoog-clubspelers';

  const isBlauw =
    profiel.id === 'nbb-biedermeijer-blauw' ||
    profiel.bronSysteemId === 'nbb-biedermeijer-blauw';

  if (isStandaardVijfkaartHoog) {
    return normaliseerUitkomenEnSignaleren({
      uitkomstTegenKleur:
        'Hoogste van een serie, kleintje belooft plaatje, 1 na hoogste (2e van boven) van xxx / xxxx',
      uitkomstTegenSA:
        'Hoogste van een serie, kleintje belooft plaatje, 1 na hoogste (2e van boven) van xxx / xxxx',
      aanloopSignaal: 'Hoog = aan, laag = af (hoog aan / laag af)',
      afwerpSignaal: 'Hoog = aan, laag = af (hoog aan / laag af)',
      tellenSignaal: 'Hoog-laag = even aantal, laag-hoog = oneven',
      opmerkingen:
        'Uitkomen: hoogste van een serie; kleintje belooft plaatje; 1 na hoogste (2e van boven) van xxx / xxxx. Signaleren op uitkomst partner: hoog aan / laag af.',
      uitkomstKleurStijl: 'hoogste-kleintje-plaatje',
      ahTegenKleur: 'aas-van-ah',
      uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
      aanloopStijl: 'hoog-aan',
      afwerpStijl: 'hoog-aan',
      tellenStijl: 'hoog-even',
      lavinthalBijAftroever: true,
      smithEcho: false,
      ...(profiel.uitkomenEnSignaleren ?? {}),
    });
  }

  if (isBridgeTv) {
    return normaliseerUitkomenEnSignaleren({
      uitkomstTegenKleur: '1e / 3e / 5e (AH sec = Heer; van series hoogste)',
      uitkomstTegenSA: 'Kleintje plaatje, 2e van slechte kleuren, hoogste van (interne) series',
      aanloopSignaal: 'Laag = aan, Hoog = af',
      afwerpSignaal: 'Laag = aan, Hoog = af (Lavinthal bij aftroever)',
      tellenSignaal: 'Laag = even, Hoog = oneven (Lavinthal bij aftroever)',
      uitkomstKleurStijl: '1-3-5',
      ahTegenKleur: 'heer-van-ah-sec',
      uitkomstSAStijl: 'kleintje-plaatje-2e-slecht',
      aanloopStijl: 'laag-aan',
      afwerpStijl: 'laag-aan',
      tellenStijl: 'laag-even',
      lavinthalBijAftroever: true,
      smithEcho: false,
      ...(profiel.uitkomenEnSignaleren ?? {}),
    });
  }

  const isLeSef =
    profiel.id === 'le-sef' || profiel.bronSysteemId === 'le-sef';

  if (isLeSef) {
    return normaliseerUitkomenEnSignaleren({
      uitkomstTegenKleur:
        '4e van boven (1e/3e/5e optioneel); kleintje van xxx (Pair-impair), hoogste van serie',
      uitkomstTegenSA:
        '4e van boven; kleintje van xxx (Pair-impair), hoogste van serie',
      aanloopSignaal: 'Hoog = aan, laag = af (Pair-impair)',
      afwerpSignaal: 'Hoog = aan, laag = af (Pair-impair / Lavinthal)',
      tellenSignaal: 'Pair-impair: hoog-laag = even (2/4/6), laag-hoog = oneven (1/3/5)',
      opmerkingen:
        'Conform FFB Le SEF: 4e van boven, hoogste van serie, Pair-impair tegenspelsignalering.',
      uitkomstKleurStijl: '4e-van-boven',
      ahTegenKleur: 'aas-van-ah',
      uitkomstSAStijl: '4e-van-boven',
      aanloopStijl: 'hoog-aan',
      afwerpStijl: 'hoog-aan',
      tellenStijl: 'hoog-even',
      lavinthalBijAftroever: true,
      smithEcho: false,
      ...(profiel.uitkomenEnSignaleren ?? {}),
    });
  }

  const basisDefaults: UitkomenEnSignalerenConfig = isAcol
    ? {
        uitkomstTegenKleur: '4e van boven (MUD van drie kleintjes)',
        uitkomstTegenSA: '4e van boven',
        aanloopSignaal: 'Hoog = aan, laag = af',
        afwerpSignaal: 'Hoog = aan (direct)',
        tellenSignaal: 'Hoog-laag = even aantal',
        opmerkingen: 'Acol standaard verdedigingsafspraken',
        uitkomstKleurStijl: '4e-van-boven',
        ahTegenKleur: 'heer-van-ah',
        uitkomstSAStijl: '4e-van-boven',
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
        lavinthalBijAftroever: false,
        smithEcho: false,
      }
    : {
        uitkomstTegenKleur: '4e van boven, 2e van kleintjes (1e/3e/5e optioneel)',
        uitkomstTegenSA: '4e van boven (Journalist / top van serie)',
        aanloopSignaal: 'Hoog = aan, laag = af',
        afwerpSignaal: 'Hoog = aan, laag = af (of Lavinthal)',
        tellenSignaal: 'Hoog-laag = even aantal, laag-hoog = oneven',
        opmerkingen: 'Conform NBB Systeemkaart',
        uitkomstKleurStijl: '4e-van-boven',
        ahTegenKleur: 'aas-van-ah',
        uitkomstSAStijl: '4e-van-boven',
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
        lavinthalBijAftroever: true,
        ...(isBlauw ? { smithEcho: true } : {}),
      };

  return normaliseerUitkomenEnSignaleren({
    ...basisDefaults,
    ...(profiel.uitkomenEnSignaleren ?? {}),
  });
}

export function bepaalStandaardUitkomsten(
  profiel: BiedSysteemProfiel
): SysteemUitkomstenConfig {
  const isBridgeTv =
    profiel.id === 'bridge-tv-v1-12' || profiel.bronSysteemId === 'bridge-tv-v1-12';
  const isAcol =
    profiel.id === 'acol-standaard' || profiel.bronSysteemId === 'acol-standaard';
  const isLeSef =
    profiel.id === 'le-sef' || profiel.bronSysteemId === 'le-sef';
  const legacyLeads = bepaalStandaardUitkomenEnSignaleren(profiel);
  const bronUitkomsten = profiel.uitkomsten ?? profiel.tegenspel;

  if (isBridgeTv) {
    return normaliseerSysteemUitkomsten(
      {
        saUitkomst: 'vierde-van-boven',
        troefUitkomst: 'eerste-derde-vijfde',
        vermijdOnderAasInTroef: true,
        drieKaartKleinUitkomst: 'tweede-mud',
        signaleren: {
          aanAf: 'laag-aan',
          distributie: 'laag-even',
        },
        ...(bronUitkomsten ?? {}),
      },
      legacyLeads
    );
  }

  if (isAcol) {
    return normaliseerSysteemUitkomsten(
      {
        saUitkomst: 'vierde-van-boven',
        troefUitkomst: 'vierde-van-boven',
        vermijdOnderAasInTroef: true,
        drieKaartKleinUitkomst: 'tweede-mud',
        signaleren: {
          aanAf: 'hoog-aan',
          distributie: 'hoog-laag-even',
        },
        ...(bronUitkomsten ?? {}),
      },
      legacyLeads
    );
  }

  if (isLeSef) {
    return normaliseerSysteemUitkomsten(
      {
        saUitkomst: 'vierde-van-boven',
        troefUitkomst: 'vierde-van-boven',
        vermijdOnderAasInTroef: true,
        drieKaartKleinUitkomst: 'laagste',
        signaleren: {
          aanAf: 'hoog-aan',
          distributie: 'hoog-laag-even',
        },
        ...(bronUitkomsten ?? {}),
      },
      legacyLeads
    );
  }

  return normaliseerSysteemUitkomsten(
    {
      saUitkomst: 'vierde-van-boven',
      troefUitkomst: 'eerste-derde-vijfde',
      vermijdOnderAasInTroef: true,
      drieKaartKleinUitkomst: 'laagste',
      signaleren: {
        aanAf: 'hoog-aan',
        distributie: 'hoog-laag-even',
      },
      ...(bronUitkomsten ?? {}),
    },
    legacyLeads
  );
}

export function berekenSysteemKarakteristiek(
  profiel: BiedSysteemProfiel,
  taal: OndersteundeTaal = haalActieveTaalOp()
): SysteemKarakteristiek {
  const { regels } = resolveBiedSysteemRegels(profiel);
  const sa1517 = regels.find((r) => r.id === 'opening-1sa-15-17');
  const sa1214 = regels.find((r) => r.id === 'opening-1sa-12-14');
  const prec1sa = regels.find((r) => r.id === 'prec-open-1sa-14-16');

  let saBereik = '15–17 HCP';
  if (prec1sa?.condities.hcp?.min !== undefined && prec1sa.condities.hcp.max !== undefined) {
    saBereik = `${prec1sa.condities.hcp.min}–${prec1sa.condities.hcp.max} HCP`;
  } else if (sa1517?.condities.hcp?.min !== undefined && sa1517.condities.hcp.max !== undefined) {
    saBereik = `${sa1517.condities.hcp.min}–${sa1517.condities.hcp.max} HCP`;
  } else if (
    sa1214?.condities.hcp?.min !== undefined &&
    sa1214.condities.hcp.max !== undefined
  ) {
    saBereik = `${sa1214.condities.hcp.min}–${sa1214.condities.hcp.max} HCP`;
  }

  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const isActief = (famId: string): boolean =>
    isFamilieActiefVoorSysteem(profiel, famId, alleFamilies);

  const isPrecision =
    profiel.id === 'modern-standard-precision' ||
    profiel.bronSysteemId === 'modern-standard-precision' ||
    (alleFamilies.some((f) => f.id === 'prec-1c-sterk') && isActief('prec-1c-sterk'));

  const heeft4KaartHoog =
    isActief('opening-1-vierkaart-hoog') ||
    regels.some((r) => r.id === 'opening-1h-4krt' || r.id === 'opening-1s-4krt');
  const hogeKleuren = isPrecision
    ? '1♣ 16+ · 5-kaart hoog (11–15)'
    : heeft4KaartHoog
      ? t('biedsysteem.vierKaartHoogLabel', undefined, taal)
      : t('biedsysteem.vijfKaartHoogLabel', undefined, taal);

  const tweeDelen: string[] = [];
  if (isPrecision) {
    tweeDelen.push(
      `${formatBod('2C', taal)} 6+ ♣ (11–15)`,
      `${formatBod('2D', taal)} 4-4-1-4`,
      `${t('biedsysteem.zwakkeKort', undefined, taal)} ${formatBod('2H', taal)}/${formatBod('2S', taal)}`
    );
  } else {
    if (isActief('sterke-2klaver')) {
      tweeDelen.push(`${formatBod('2C', taal)} ${t('biedsysteem.sterkKort', undefined, taal)}`);
    }
    if (isActief('sef-sterke-opening')) {
      tweeDelen.push(
        `SEF ${formatBod('2C', taal)}/${formatBod('2D', taal)} (${t('biedsysteem.sterkKort', undefined, taal)})`
      );
    }
    if (isActief('benji-2c-2d')) {
      tweeDelen.push(
        `Benji ${formatBod('2C', taal)}/${formatBod('2D', taal)} (${t('biedsysteem.sterkKort', undefined, taal)})`
      );
    }
    if (isActief('sterke-2d-relais')) {
      tweeDelen.push(
        taal === 'en'
          ? `Strong ${formatBod('2D', taal)} (8/9 tricks, 2♥ relay)`
          : taal === 'fr'
            ? `${formatBod('2D', taal)} Fort (8/9 levées, relais 2♥)`
            : `Sterke ${formatBod('2D', taal)} (8/9 slagen, relay 2♥)`
      );
    }
    if (isActief('muiderberg')) {
      tweeDelen.push(`Muiderberg ${formatBod('2H', taal)}/${formatBod('2S', taal)}`);
    }
    if (isActief('zwakke-twee')) {
      const heeftZwakke2D =
        !(profiel.disabledRuleIds ?? []).includes('opening-zwakke-2d') &&
        !isActief('sterke-2d-relais');
      const zwakkeKleuren = heeftZwakke2D
        ? `${formatBod('2D', taal)}/${formatBod('2H', taal)}/${formatBod('2S', taal)}`
        : `${formatBod('2H', taal)}/${formatBod('2S', taal)}`;
      tweeDelen.push(
        `${t('biedsysteem.zwakkeKort', undefined, taal)} ${zwakkeKleuren}`
      );
    }
    if (isActief('zwakke-twee-5-6-ogust')) {
      tweeDelen.push(
        `Semiforcing ${formatBod('2D', taal)} · ${t('biedsysteem.zwakkeKort', undefined, taal)} 5/6 ${formatBod('2H', taal)}/${formatBod('2S', taal)} (Ogust)`
      );
    }
    if (isActief('multi-2d')) {
      const multiKeuzes = profiel.familieKeuzes?.['multi-2d'];
      const extra: string[] = ['zwakke 2♥/2♠'];
      if (multiKeuzes?.inclusiefSterkeSA === 'ja') extra.push('23–24 SA');
      if (multiKeuzes?.inclusiefSemiforcingLaag === 'ja') extra.push('semiforcing ♣/♦');
      tweeDelen.push(`Multi ${formatBod('2D', taal)} (${extra.join(' + ')})`);
    }
  }
  const tweeOpeningen =
    tweeDelen.join(' · ') || t('biedsysteem.natuurlijkKort', undefined, taal);

  const conventies: string[] = [];
  if (isActief('opening-1-montreal-4432')) conventies.push('Montreal (1♦ = 4+)');
  if (isActief('inverted-minors')) conventies.push('Inverted Minors');
  if (isActief('bergen-raises')) conventies.push('Bergen Raises');
  if (isActief('checkback-nmf')) conventies.push('Checkback NMF');
  if (isActief('xy-sa')) conventies.push('XY-SA');
  if (isActief('roudi')) conventies.push('Roudi');
  if (isActief('stayman-klassiek')) conventies.push('Stayman');
  if (isActief('puppet-stayman-1sa')) conventies.push('Puppet Stayman 1SA');
  if (isActief('niemeijer-2sa')) conventies.push('Niemeijer 2SA');
  if (isActief('jacoby-transfers')) conventies.push('Jacoby');
  if (isActief('texas-transfers')) conventies.push('Texas');
  if (isActief('minor-transfers-2s-3c')) conventies.push('Minor Transfers (2♠→3♣ / 3♣→3♦)');
  if (isActief('minor-transfers-four-suit')) conventies.push('Four-Suit Transfers');
  if (isActief('vierde-kleur')) {
    conventies.push(t('biedsysteem.vierdeKleurKort', undefined, taal));
  }
  if (isActief('derde-kleur-forcing')) {
    conventies.push(
      taal === 'en'
        ? 'Third Suit Forcing'
        : taal === 'fr'
          ? '3e Couleur Forcing'
          : '3e Kleur Forcing'
    );
  }
  if (isActief('zwakke-sprongvolgbiedingen')) conventies.push('Zwakke sprongvolgbiedingen');
  if (isActief('intermediate-sprongvolgbiedingen')) conventies.push('Intermediate sprongvolgbiedingen');
  if (isActief('michaels-unusual-2sa')) conventies.push('Michaels & Unusual 2SA');
  if (isActief('ghestem')) conventies.push('Ghestem');
  if (isActief('multi-landy')) conventies.push('Multi-Landy');
  if (isActief('landy')) conventies.push('Landy');
  if (isActief('cappelletti')) conventies.push('Cappelletti');
  if (isActief('dont')) conventies.push('DONT');
  if (isActief('strafdoublet-1sa')) conventies.push('Strafdoublet 1SA');
  if (isActief('drury')) {
    const druryVariant = profiel.familieKeuzes?.['drury']?.variant ?? 'two-way';
    const druryLabel =
      druryVariant === 'enkelvoudig'
        ? taal === 'en'
          ? 'Drury (Single-Way)'
          : taal === 'fr'
            ? 'Drury (Simple)'
            : 'Drury (Enkelvoudig)'
        : 'Drury (Two-Way)';
    conventies.push(druryLabel);
  }
  if (isActief('transfer-walsh-1c')) {
    conventies.push('Transfer Walsh (1♣)');
  }
  if (isActief('twee-over-een-gf')) {
    const eenSaKeuze = profiel.familieKeuzes?.['twee-over-een-gf']?.eenSaAntwoord ?? 'semi-forcing';
    const krachtKeuze = profiel.familieKeuzes?.['twee-over-een-gf']?.kracht ?? 'manche-forcing';
    const gfLabel =
      krachtKeuze === '1-ronde-forcing'
        ? taal === 'en'
          ? '2-over-1 (1-Round Forcing)'
          : taal === 'fr'
            ? '2 sur 1 (Forcing 1 tour)'
            : '2-over-1 (1-ronde forcing)'
        : taal === 'en'
          ? eenSaKeuze === 'forcing'
            ? '2/1 GF (1NT Forcing)'
            : '2/1 GF (1NT Semi-Forcing)'
          : taal === 'fr'
            ? eenSaKeuze === 'forcing'
              ? '2/1 FM (1SA Forcing)'
              : '2/1 FM (1SA Semi-forcing)'
            : eenSaKeuze === 'forcing'
              ? '2/1 Mancheforcing (1SA Forcing)'
              : '2/1 Mancheforcing (1SA Semi-forcing)';
    conventies.push(gfLabel);
  }
  if (isActief('negatief-doublet')) conventies.push('Negatief Doublet');
  if (isActief('steun-doublet')) conventies.push('Steundoublet');
  if (isActief('responsief-doublet')) conventies.push('Responsief Doublet');
  if (isActief('heropenings-doublet')) conventies.push('Heropeningsdoublet');
  if (isActief('maximaal-doublet')) conventies.push('Maximaal Doublet');
  if (isActief('lebensohl')) conventies.push('Lebensohl');
  if (isActief('verdediging-multi-muiderberg')) conventies.push('Verdediging Multi & Muiderberg');
  if (isActief('truscott-jordan-2sa')) {
    conventies.push(
      taal === 'en'
        ? 'Truscott (Jordan 2NT)'
        : taal === 'fr'
          ? 'Truscott (2SA Jordan)'
          : 'Truscott (Jordan 2SA)'
    );
  }
  if (isActief('rkcb')) {
    const rkcbVariant = profiel.familieKeuzes?.['rkcb']?.variant ?? '1430';
    conventies.push(`RKCB ${rkcbVariant}`);
  }
  if (isActief('klassiek-blackwood')) {
    conventies.push('Klassiek Blackwood');
  }
  if (isActief('avarelli')) {
    const avarelliVariant = profiel.familieKeuzes?.['avarelli']?.variant ?? '3041';
    conventies.push(`Avarelli ${avarelliVariant}`);
  }
  if (isActief('gerber')) conventies.push(`Gerber ${formatBod('4C', taal)}`);
  if (isActief('lightner-doublet')) conventies.push('Lightner Doublet');
  if (isActief('preempts-agressief')) conventies.push('Agressieve preëmpts');
  if (isActief('gambling-3sa')) {
    conventies.push(
      taal === 'en' ? 'Gambling 3NT' : taal === 'fr' ? '3SA Gambling' : 'Gambling 3SA'
    );
  }
  if (isActief('sterke-2d-relais')) {
    conventies.push(
      taal === 'en'
        ? 'Strong 2♦ (8/9 tricks, 2♥ relay)'
        : taal === 'fr'
          ? '2♦ Fort (8/9 levées, relais 2♥)'
          : 'Sterke 2♦ (8/9 slagen, relay 2♥)'
    );
  }

  for (const customFam of profiel.customFamilies ?? []) {
    if (profiel.actieveFamilies[customFam.id] ?? customFam.standaardActief) {
      conventies.push(resolveBiedTekst(customFam.naam, taal));
    }
  }

  return {
    saBereik,
    hogeKleuren,
    tweeOpeningen,
    belangrijksteConventies: conventies,
    actieveRegelsAantal: regels.length,
    isStandaard: isStandaardBiedSysteem(profiel),
  };
}

export interface SysteemkaartPdfRegelItem {
  id: string;
  bodLabel: string;
  naam: string;
  beschrijving: string;
  alert: boolean;
  hcpTekst?: string;
  kleurLengteTekst?: string;
}

export interface SysteemkaartPdfFamilieItem {
  id: string;
  naam: string;
  beschrijving: string;
  actief: boolean;
  optiesTekst?: string[];
  regels: SysteemkaartPdfRegelItem[];
}

export interface SysteemkaartPdfHoofdstuk {
  nummer: 1 | 2 | 3 | 4 | 5 | 6;
  id: SysteemkaartHoofdstukId;
  titel: string;
  subtitel: string;
  families: SysteemkaartPdfFamilieItem[];
}

export interface SysteemkaartPdfData {
  systeemId: string;
  systeemNaam: string;
  beschrijving: string;
  attributie?: {
    nl: string;
    en?: string;
    fr?: string;
  };
  isStandaard: boolean;
  eenOpeningenTekst: string;
  eenSaVijfKaartHoogTekst?: string;
  karakteristiek: SysteemKarakteristiek;
  systeemNaamNZ?: string;
  systeemNaamOW?: string;
  uitkomenEnSignaleren: UitkomenEnSignalerenConfig;
  uitkomsten: SysteemUitkomstenConfig;
  hoofdstukken: SysteemkaartPdfHoofdstuk[];
}

function formatBereikHcp(cond: BiedConditie): string | undefined {
  if (cond.hcp && (cond.hcp.min !== undefined || cond.hcp.max !== undefined)) {
    const min = cond.hcp.min ?? 0;
    const max = cond.hcp.max ?? 40;
    if (cond.hcp.min !== undefined && cond.hcp.max !== undefined) {
      return `${min}–${max} HCP`;
    }
    if (cond.hcp.min !== undefined) return `${min}+ HCP`;
    return `≤ ${max} HCP`;
  }
  return undefined;
}

function formatKleurLengtes(cond: BiedConditie): string | undefined {
  const kl = cond.kleurLengte;
  if (!kl) return undefined;
  const map: Record<string, string> = {
    schoppen: '♠',
    harten: '♥',
    ruiten: '♦',
    klaveren: '♣',
  };
  const delen: string[] = [];
  for (const [k, bereik] of Object.entries(kl)) {
    if (!bereik) continue;
    const sym = map[k] ?? k;
    if (bereik.min !== undefined && bereik.max !== undefined) {
      delen.push(
        bereik.min === bereik.max
          ? `${bereik.min} ${sym}`
          : `${bereik.min}–${bereik.max} ${sym}`
      );
    } else if (bereik.min !== undefined) {
      delen.push(`${bereik.min}+ ${sym}`);
    } else if (bereik.max !== undefined) {
      delen.push(`≤${bereik.max} ${sym}`);
    }
  }
  return delen.length > 0 ? delen.join(' · ') : undefined;
}

export function bouwSysteemkaartPdfData(
  profiel: BiedSysteemProfiel,
  opties?: {
    taal?: OndersteundeTaal;
    systeemNaamNZ?: string;
    systeemNaamOW?: string;
  }
): SysteemkaartPdfData {
  const taal = opties?.taal ?? haalActieveTaalOp();
  const karakteristiek = berekenSysteemKarakteristiek(profiel, taal);
  const { alleRegels } = voegSysteemRegelsSamen(profiel, ALLE_BASIS_REGELS);
  const disabledSet = new Set(profiel.disabledRuleIds ?? []);
  const uitkomenEnSignaleren = bepaalStandaardUitkomenEnSignaleren(profiel);
  const uitkomsten = bepaalStandaardUitkomsten(profiel);

  const alleSysteemFamilies = haalAlleSysteemFamiliesOp(profiel);
  const hoofdstukken: SysteemkaartPdfHoofdstuk[] = SYSTEEMKAART_HOOFDSTUKKEN.map((h) => {
    const fams = haalFamiliesVoorHoofdstuk(profiel, h).map<SysteemkaartPdfFamilieItem>((fam) => {
      const actief = isFamilieActiefVoorSysteem(profiel, fam.id, alleSysteemFamilies);
      const famRegels = alleRegels
        .filter((r) => r.familieId === fam.id && !disabledSet.has(r.id))
        .map<SysteemkaartPdfRegelItem>((r) => ({
          id: r.id,
          bodLabel: formatBod(r.bod, taal),
          naam: resolveBiedTekst(r.naam, taal),
          beschrijving: resolveBiedTekst(r.beschrijving, taal),
          alert: Boolean(r.alert),
          hcpTekst: formatBereikHcp(r.condities),
          kleurLengteTekst: formatKleurLengtes(r.condities),
        }));

      const optiesTekst: string[] = [];
      if (fam.opties) {
        for (const [optieKey, optieDef] of Object.entries(fam.opties)) {
          const keuze = profiel.familieKeuzes?.[fam.id]?.[optieKey] ?? optieDef.standaard;
          optiesTekst.push(`${resolveBiedTekst(optieDef.label, taal)}: ${keuze}`);
        }
      }

      return {
        id: fam.id,
        naam: resolveBiedTekst(fam.naam, taal),
        beschrijving: resolveBiedTekst(fam.beschrijving, taal),
        actief,
        ...(optiesTekst.length > 0 ? { optiesTekst } : {}),
        regels: famRegels,
      };
    });

    return {
      nummer: h.nummer,
      id: h.id,
      titel: t(h.titelSleutel, undefined, taal),
      subtitel: t(h.subtitelSleutel, undefined, taal),
      families: fams,
    };
  });

  const isActief = (fid: string) =>
    isFamilieActiefVoorSysteem(profiel, fid, alleSysteemFamilies);
  const isPrecision =
    profiel.id === 'modern-standard-precision' ||
    profiel.bronSysteemId === 'modern-standard-precision' ||
    (alleSysteemFamilies.some((f) => f.id === 'prec-1c-sterk') && isActief('prec-1c-sterk'));
  const isLeSef =
    profiel.id === 'le-sef' || profiel.bronSysteemId === 'le-sef';
  const eenOpeningenTekst = isPrecision
    ? (taal === 'en'
        ? '1♣ 16+ HCP artificial forcing · 1♦ 11–15 (2+ ♦) · 1♥/1♠ 11–15 (5+ card)'
        : taal === 'fr'
        ? '1♣ 16+ H artificiel forcing · 1♦ 11–15 (2+ ♦) · 1♥/1♠ 11–15 (5+ cartes)'
        : '1♣ 16+ HCP kunstmatig forcing · 1♦ 11–15 (2+ ♦) · 1♥/1♠ 11–15 (5+ kaart)')
    : isLeSef
      ? (taal === 'en'
          ? '1♣ 3+ ♣ · 1♦ 4+ ♦ (or exact 4-4-3-2) · 1♥/1♠ 5+ card'
          : taal === 'fr'
            ? '1♣ 3+ ♣ · 1♦ 4+ ♦ (ou 4-4-3-2) · 1♥/1♠ Majeure 5e'
            : '1♣ 3+ ♣ · 1♦ 4+ ♦ (of exact 4-4-3-2) · 1♥/1♠ 5-kaart hoog')
      : isActief('opening-1-montreal-4432')
        ? `Montreal 1♣ (4432) & 1♦ (4+) · ${karakteristiek.hogeKleuren}`
        : karakteristiek.hogeKleuren;
  const eenSaVijfKaartHoogTekst = isActief('opening-1sa-15-17')
    ? (profiel.familieKeuzes?.['opening-1sa-15-17']?.vijfKaartHoog ?? 'ja') === 'nee'
      ? t('biedsysteem.nietToegestaan', undefined, taal)
      : t('biedsysteem.welToegestaan', undefined, taal)
    : undefined;

  const attributie = profiel.attributie ?? profiel.metadata?.attributie;

  return {
    systeemId: profiel.id,
    systeemNaam: resolveBiedTekst(profiel.naamI18n ?? profiel.naam, taal),
    beschrijving: resolveBiedTekst(profiel.beschrijving, taal),
    ...(attributie ? { attributie } : {}),
    isStandaard: isStandaardBiedSysteem(profiel),
    eenOpeningenTekst,
    ...(eenSaVijfKaartHoogTekst ? { eenSaVijfKaartHoogTekst } : {}),
    karakteristiek,
    systeemNaamNZ: opties?.systeemNaamNZ,
    systeemNaamOW: opties?.systeemNaamOW,
    uitkomenEnSignaleren,
    uitkomsten,
    hoofdstukken,
  };
}

export interface CustomFamilieInvoer {
  id: string;
  naam: BiedTekstVeld;
  beschrijving?: BiedTekstVeld;
  categorie?: string;
  standaardActief?: boolean;
  opties?: Record<string, BiedFamilieOptie>;
}

/**
 * Maakt een nieuwe eigen conventiefamilie aan (of werkt een bestaande bij) op een bewerkbaar gebruikerssysteem.
 */
export function maakOfBewerkCustomFamilieInProfiel(
  profiel: BiedSysteemProfiel,
  invoer: CustomFamilieInvoer,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const familieId = invoer.id.trim();
  if (!familieId) {
    throw new Error('Ongeldig biedsysteem: Familie-ID is verplicht.');
  }
  if (ALLE_BASIS_FAMILIES.some((f) => f.id === familieId)) {
    throw new Error(
      `Ongeldig biedsysteem: Familie-ID "${familieId}" is gereserveerd voor een basisfamilie.`
    );
  }

  const nieuweFamilie: BiedFamilie = {
    id: familieId,
    naam: invoer.naam,
    ...(invoer.beschrijving ? { beschrijving: invoer.beschrijving } : {}),
    ...(invoer.categorie ? { categorie: invoer.categorie.trim() } : {}),
    standaardActief: invoer.standaardActief ?? true,
    ...(invoer.opties ? { opties: invoer.opties } : {}),
  };

  const overige = (profiel.customFamilies ?? []).filter((f) => f.id !== familieId);
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customFamilies: [...overige, nieuweFamilie],
    actieveFamilies: {
      ...profiel.actieveFamilies,
      [familieId]: profiel.actieveFamilies[familieId] ?? nieuweFamilie.standaardActief,
    },
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

/**
 * Verwijdert een eigen conventiefamilie (en bijbehorende custom regels die naar deze familie verwijzen).
 */
export function verwijderCustomFamilieUitProfiel(
  profiel: BiedSysteemProfiel,
  familieId: string,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const gefilterdeFamilies = (profiel.customFamilies ?? []).filter((f) => f.id !== familieId);
  const gefilterdeRegels = (profiel.customRules ?? []).filter(
    (r) => r.familieId !== familieId
  );
  const actieveFamilies = { ...profiel.actieveFamilies };
  delete actieveFamilies[familieId];

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customFamilies: gefilterdeFamilies,
    customRules: gefilterdeRegels,
    actieveFamilies,
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

export interface UitgebreideCustomRegelInvoer {
  id: string;
  familieId: string;
  biedFase: BiedRegel['biedFase'];
  bod: string;
  prioriteit: number;
  naam: BiedTekstVeld;
  beschrijving?: BiedTekstVeld;
  uitleg?: BiedTekstVeld;
  alert?: boolean;
  forcingStatus?: BiedRegel['forcingStatus'];
  biedverloopPatroon?: string;
  minHcp?: number;
  maxHcp?: number;
  minTotaalPunten?: number;
  maxTotaalPunten?: number;
  kleurLengtes?: Partial<Record<'schoppen' | 'harten' | 'ruiten' | 'klaveren', BereikConditie>>;
}

function schoonBereik(b?: BereikConditie): BereikConditie | undefined {
  if (!b) return undefined;
  const res: BereikConditie = {
    ...(b.min !== undefined ? { min: b.min } : {}),
    ...(b.max !== undefined ? { max: b.max } : {}),
  };
  return Object.keys(res).length > 0 ? res : undefined;
}

/**
 * Maakt een volledige BiedRegel (inclusief kleurlengtes, biedverloopPatroon en meertalige teksten)
 * aan of werkt een bestaande custom regel bij in `profiel.customRules`.
 */
export function maakOfBewerkCustomRegelInProfiel(
  profiel: BiedSysteemProfiel,
  invoer: UitgebreideCustomRegelInvoer,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const regelId = invoer.id.trim();
  if (!regelId) {
    throw new Error('Ongeldig biedsysteem: Regel-ID is verplicht.');
  }

  const kleurLengte: Record<string, BereikConditie> = {};
  if (invoer.kleurLengtes) {
    for (const kleur of ['schoppen', 'harten', 'ruiten', 'klaveren'] as const) {
      const schoon = schoonBereik(invoer.kleurLengtes[kleur]);
      if (schoon) kleurLengte[kleur] = schoon;
    }
  }

  const condities: BiedConditie = {
    ...(invoer.minHcp !== undefined || invoer.maxHcp !== undefined
      ? {
          hcp: {
            ...(invoer.minHcp !== undefined ? { min: invoer.minHcp } : {}),
            ...(invoer.maxHcp !== undefined ? { max: invoer.maxHcp } : {}),
          },
        }
      : {}),
    ...(invoer.minTotaalPunten !== undefined || invoer.maxTotaalPunten !== undefined
      ? {
          totaalPunten: {
            ...(invoer.minTotaalPunten !== undefined ? { min: invoer.minTotaalPunten } : {}),
            ...(invoer.maxTotaalPunten !== undefined ? { max: invoer.maxTotaalPunten } : {}),
          },
        }
      : {}),
    ...(Object.keys(kleurLengte).length > 0 ? { kleurLengte } : {}),
    ...(invoer.biedverloopPatroon?.trim()
      ? { biedverloopPatroon: invoer.biedverloopPatroon.trim() }
      : {}),
  };

  const nieuweRegel: BiedRegel = {
    id: regelId,
    naam: invoer.naam,
    beschrijving: invoer.beschrijving ?? invoer.naam,
    ...(invoer.uitleg ? { uitleg: invoer.uitleg } : {}),
    familieId: invoer.familieId.trim(),
    biedFase: invoer.biedFase,
    prioriteit: invoer.prioriteit,
    condities,
    bod: invoer.bod.trim().toUpperCase(),
    ...(invoer.forcingStatus ? { forcingStatus: invoer.forcingStatus } : {}),
    ...(invoer.alert ? { alert: true } : {}),
    standaardActief: true,
  };

  const overige = (profiel.customRules ?? []).filter((r) => r.id !== regelId);
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customRules: [...overige, nieuweRegel],
  };

  return store.slaGebruikersSysteemOp(bijgewerkt);
}

/**
 * Verwijdert een custom regel uit `customRules` en `customRegels`.
 */
export function verwijderCustomRegelUitProfiel(
  profiel: BiedSysteemProfiel,
  regelId: string,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    customRules: (profiel.customRules ?? []).filter((r) => r.id !== regelId),
    ...(profiel.customRegels
      ? { customRegels: profiel.customRegels.filter((r) => r.id !== regelId) }
      : {}),
  };
  return store.slaGebruikersSysteemOp(bijgewerkt);
}

export interface SysteemMetadataWijziging {
  naam?: string;
  beschrijving?: BiedTekstVeld;
  uitkomenEnSignaleren?: Partial<UitkomenEnSignalerenConfig>;
  uitkomsten?: Partial<SysteemUitkomstenConfig>;
}

/**
 * Werkt bewerkbare metadata (naam, beschrijving, Uitkomen & Signaleren) van een eigen systeem bij.
 */
export function werkSysteemMetadataBijInProfiel(
  profiel: BiedSysteemProfiel,
  wijzigingen: SysteemMetadataWijziging,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const huidigeLeads = bepaalStandaardUitkomenEnSignaleren(profiel);
  const huidigeUitkomsten = bepaalStandaardUitkomsten(profiel);
  const bijgewerktLeads = wijzigingen.uitkomenEnSignaleren
    ? normaliseerUitkomenEnSignaleren({
        ...huidigeLeads,
        ...wijzigingen.uitkomenEnSignaleren,
      })
    : undefined;
  const bijgewerktUitkomsten =
    wijzigingen.uitkomsten || wijzigingen.uitkomenEnSignaleren
      ? normaliseerSysteemUitkomsten(
          {
            ...huidigeUitkomsten,
            ...(wijzigingen.uitkomsten ?? {}),
            signaleren: {
              ...huidigeUitkomsten.signaleren,
              ...(wijzigingen.uitkomsten?.signaleren ?? {}),
            },
          },
          bijgewerktLeads ?? huidigeLeads
        )
      : undefined;

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    ...(wijzigingen.naam !== undefined ? { naam: wijzigingen.naam.trim() } : {}),
    ...(wijzigingen.beschrijving !== undefined
      ? { beschrijving: wijzigingen.beschrijving }
      : {}),
    ...(bijgewerktLeads ? { uitkomenEnSignaleren: bijgewerktLeads } : {}),
    ...(bijgewerktUitkomsten ? { uitkomsten: bijgewerktUitkomsten } : {}),
  };
  return store.slaGebruikersSysteemOp(bijgewerkt);
}

/**
 * Verwijdert een eigen/gekloond gebruikerssysteem veilig en valt terug op het
 * ingebouwde standaardsysteem zodra NZ, OW of het actieve JSON-systeem ernaar verwees.
 */
export function verwijderEigenSysteemVeilig(
  systeemId: string,
  store: UserBiddingSystemStore = userBiddingSystemStore
): void {
  store.verwijderGebruikersSysteem(systeemId);

  if (getActiefSysteemIdNZ() === systeemId) {
    setActiefSysteemIdNZ(STANDAARD_FALLBACK_SYSTEEM_ID);
  }
  if (getActiefSysteemIdOW() === systeemId) {
    setActiefSysteemIdOW(STANDAARD_FALLBACK_SYSTEEM_ID);
  }
  if (getActiefJsonSysteem().id === systeemId) {
    setActiefJsonSysteem(STANDAARD_FALLBACK_SYSTEEM_ID);
  }
}

/**
 * Past de wederzijdse schakellogica voor Multi 2♦-subopties toe:
 * - Activeren van `inclusiefSterkeSA` of `inclusiefSemiforcingLaag` zet `alleenZwakkeTweeHoog` op `'nee'`.
 * - Uitschakelen van beide uitgebreide varianten zet `alleenZwakkeTweeHoog` terug op `'ja'`.
 * - Activeren van `alleenZwakkeTweeHoog` ('ja') schakelt beide uitgebreide varianten uit ('nee').
 */
export function pasMulti2dSubOptieKoppelingToe(
  huidig: Record<string, string> | undefined,
  optieKey: string,
  waarde: string
): Record<string, string> {
  const nieuw: Record<string, string> = {
    alleenZwakkeTweeHoog: 'ja',
    inclusiefSterkeSA: 'nee',
    inclusiefSemiforcingLaag: 'nee',
    relais2saSchema: 'standaard',
    vierKlaverRuitenAntwoord: 'converteerbaar',
    ...(huidig ?? {}),
    [optieKey]: waarde,
  };

  if (optieKey === 'alleenZwakkeTweeHoog' && waarde === 'ja') {
    nieuw.inclusiefSterkeSA = 'nee';
    nieuw.inclusiefSemiforcingLaag = 'nee';
  } else if (optieKey === 'inclusiefSterkeSA' || optieKey === 'inclusiefSemiforcingLaag') {
    const heeftUitbreiding =
      nieuw.inclusiefSterkeSA === 'ja' || nieuw.inclusiefSemiforcingLaag === 'ja';
    nieuw.alleenZwakkeTweeHoog = heeftUitbreiding ? 'nee' : 'ja';
  }

  return nieuw;
}

/**
 * Werkt een familie-optiekeuze (zoals `variant`: "1430" | "3041") bij in `profiel.familieKeuzes`.
 * Slaat bij een eigen systeemprofiel het resultaat op in UserBiddingSystemStore.
 */
export function wisselFamilieOptieInProfiel(
  profiel: BiedSysteemProfiel,
  familieId: string,
  optieKey: string,
  waarde: string,
  store: UserBiddingSystemStore = userBiddingSystemStore
): BiedSysteemProfiel {
  const familieKeuzesVoorFamilie =
    familieId === 'multi-2d'
      ? pasMulti2dSubOptieKoppelingToe(profiel.familieKeuzes?.[familieId], optieKey, waarde)
      : {
          ...(profiel.familieKeuzes?.[familieId] ?? {}),
          [optieKey]: waarde,
        };

  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    familieKeuzes: {
      ...(profiel.familieKeuzes ?? {}),
      [familieId]: familieKeuzesVoorFamilie,
    },
  };

  if (!isStandaardBiedSysteem(profiel)) {
    return store.slaGebruikersSysteemOp(bijgewerkt);
  }
  return bijgewerkt;
}

export type ConventieCatalogusCategorieId =
  | 'openingen'
  | 'antwoorden-herbiedingen'
  | 'competitief-verdediging'
  | 'slem';

export interface ConventieCatalogusCategorieDefinitie {
  nummer: 1 | 2 | 3 | 4;
  id: ConventieCatalogusCategorieId;
  titel: 'Openingen' | 'Antwoorden & Herbiedingen' | 'Competitief & Verdediging' | 'Slem';
  subtitel: string;
  familieIds: readonly string[];
}

export const CONVENTIE_CATALOGUS_CATEGORIEEN: readonly ConventieCatalogusCategorieDefinitie[] = [
  {
    nummer: 1,
    id: 'openingen',
    titel: 'Openingen',
    subtitel:
      '1-niveau kleur- en SA-openingen, 2SA, sterke 2♣, zwakke twee, Ogust, Muiderberg 2♥/2♠, Multi 2♦ en 3/4-niveau preëmpts',
    familieIds: [
      'opening-1-vijfkaart-hoog',
      'opening-1-montreal-4432',
      'opening-1-vierkaart-hoog',
      'opening-1sa-15-17',
      'opening-1sa-12-14',
      'opening-2sa',
      'gambling-3sa',
      'sterke-2klaver',
      'sef-sterke-opening',
      'benji-2c-2d',
      'sterke-2d-relais',
      'zwakke-twee',
      'zwakke-twee-5-6-ogust',
      'muiderberg',
      'multi-2d',
      'preempts-normaal',
      'preempts-agressief',
    ],
  },
  {
    nummer: 2,
    id: 'antwoorden-herbiedingen',
    titel: 'Antwoorden & Herbiedingen',
    subtitel:
      'Stayman / Puppet Stayman, Niemeijer, Jacoby / Texas / Minor Transfers, Raises (Inverted Minors, Bergen, Jacoby 2SA & Splinters), Checkback NMF / XY-SA / Roudi, Herbiedingen, Reverse, 3e & 4e Kleur Forcing en Lebensohl',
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
      'roudi',
      'drury',
      'transfer-walsh-1c',
      'twee-over-een-gf',
      'derde-kleur-forcing',
      'herbiedingen',
      'reverse',
      'vierde-kleur',
      'lebensohl',
    ],
  },
  {
    nummer: 3,
    id: 'competitief-verdediging',
    titel: 'Competitief & Verdediging',
    subtitel:
      'Kleur- en sprongvolgbiedingen, Michaels & Unusual 2SA, Ghestem, Informatie-/Negatief-/Steun-/Responsief-/Heropenings-/Maximaal Doublet, Multi-Landy, Landy, Cappelletti, DONT, Strafdoublet 1SA en Verdediging tegen Multi & Muiderberg',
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
      'multi-landy',
      'landy',
      'cappelletti',
      'dont',
      'strafdoublet-1sa',
      'verdediging-multi-muiderberg',
      'truscott-jordan-2sa',
    ],
  },
  {
    nummer: 4,
    id: 'slem',
    titel: 'Slem',
    subtitel:
      'RKCB 1430 / 3041, Klassiek Blackwood, Avarelli 3041 / 1430, Gerber 4♣, Kwantitatieve 4SA, Gemengde Cuebids en Lightner Doublet',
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

export interface ConventieConflictGroepDefinitie {
  exclusieveGroep: string;
  conflictId: string;
  titel: string;
  uitlegSjabloon: (namenTekst: string) => string;
  familieIds: readonly string[];
}

export const CONVENTIE_CONFLICT_MATRIX: readonly ConventieConflictGroepDefinitie[] = [
  {
    exclusieveGroep: 'verdediging-1sa',
    conflictId: 'conflict-1sa-verdediging',
    titel: 'Conflict bij verdediging tegen 1SA: meerdere verdedigingsconventies tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 1SA-verdedigingen staan tegelijk actief (${namen}). Deze kennen verschillende betekenissen toe aan X en 2♣/2♦/2♥/2♠ na 1SA. Kies één eenduidige verdediging.`,
    familieIds: ['multi-landy', 'landy', 'cappelletti', 'dont', 'strafdoublet-1sa'],
  },
  {
    exclusieveGroep: 'twee-openingen',
    conflictId: 'conflict-2-openingen',
    titel: 'Overlap op 2-niveau: meerdere 2-openingconventies tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 2-openingconventies staan actief (${namen}). Schakel één eenduidige afspraak voor 2♦/2♥/2♠ in.`,
    familieIds: ['zwakke-twee', 'zwakke-twee-5-6-ogust', 'muiderberg', 'multi-2d'],
  },
  {
    exclusieveGroep: 'opening-1sa-range',
    conflictId: 'conflict-1sa-ranges',
    titel: 'Dubbele 1SA-openingsrange actief (12–14 én 15–17 HCP)',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 1SA-ranges staan tegelijk actief (${namen}). Kies één eenduidige 1SA-puntenrange.`,
    familieIds: ['opening-1sa-15-17', 'opening-1sa-12-14'],
  },
  {
    exclusieveGroep: 'stayman-1sa',
    conflictId: 'conflict-stayman-1sa',
    titel: 'Conflict bij 2♣ na 1SA: Klassiek Stayman én Puppet Stayman tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 1SA-Staymanvarianten staan tegelijk actief (${namen}). Kies één eenduidige afspraak voor 2♣ na 1SA.`,
    familieIds: ['stayman-klassiek', 'puppet-stayman-1sa'],
  },
  {
    exclusieveGroep: 'stayman-2sa',
    conflictId: 'conflict-stayman-2sa',
    titel: 'Conflict bij 3♣ na 2SA: Klassiek 2SA Stayman én Niemeijer tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 2SA-Staymanvarianten staan tegelijk actief (${namen}). Kies één eenduidige afspraak voor 3♣ na 2SA.`,
    familieIds: ['stayman-2sa-klassiek', 'niemeijer-2sa'],
  },
  {
    exclusieveGroep: 'minor-transfers-1sa',
    conflictId: 'conflict-minor-transfers-1sa',
    titel: 'Conflict bij lage-kleur-transfers na 1SA: meerdere varianten tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve minor-transfervarianten na 1SA staan tegelijk actief (${namen}). Kies één eenduidige afspraak voor 2♠/2SA/3♣ na 1SA.`,
    familieIds: [
      'minor-transfers-uit',
      'minor-transfers-2s-3c',
      'minor-transfers-four-suit',
    ],
  },
  {
    exclusieveGroep: 'azen-vragen',
    conflictId: 'conflict-azen-vragen',
    titel: 'Conflict bij slem-azenvraag: meerdere 4SA-conventies tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve azenvraag-conventies staan actief (${namen}). Schakel er één aan voor eenduidige 4SA/5SA-antwoorden.`,
    familieIds: ['rkcb', 'klassiek-blackwood', 'avarelli'],
  },
  {
    exclusieveGroep: 'preempts',
    conflictId: 'conflict-preempts',
    titel: 'Conflict bij preëmpts: Normale én Agressieve Preëmpts tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve preëmpt-stijlen staan actief (${namen}). Kies één eenduidige preëmptstijl.`,
    familieIds: ['preempts-normaal', 'preempts-agressief'],
  },
  {
    exclusieveGroep: 'opening-1-stijl',
    conflictId: 'conflict-1-openingsstijl',
    titel: 'Conflict bij 1-openingsstijl: meerdere 1-openingsvarianten tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve 1-openingsstijlen staan actief (${namen}). Kies één eenduidige 1-openingsstijl.`,
    familieIds: [
      'opening-1-vijfkaart-hoog',
      'opening-1-montreal-4432',
      'opening-1-vierkaart-hoog',
    ],
  },
  {
    exclusieveGroep: 'minor-raises',
    conflictId: 'conflict-minor-raises',
    titel: 'Conflict bij steun op lage kleur: Natuurlijk én Inverted Minors tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve minor-raise-afspraken staan actief (${namen}). Kies één eenduidige afspraak voor 1♣/1♦-steun.`,
    familieIds: ['minor-raises-natuurlijk', 'inverted-minors'],
  },
  {
    exclusieveGroep: 'major-raises',
    conflictId: 'conflict-major-raises',
    titel: 'Conflict bij steun op hoge kleur: Standaard én Bergen Raises tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve major-raise-afspraken staan actief (${namen}). Kies één eenduidige afspraak voor 1♥/1♠-steun.`,
    familieIds: ['major-raises-standaard', 'bergen-raises'],
  },
  {
    exclusieveGroep: 'sterke-2-openingen',
    conflictId: 'conflict-sterke-2-openingen',
    titel: 'Conflict bij sterke 2-openingen: meerdere sterke 2♣/2♦-stijlen tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve sterke 2-openingstijlen staan tegelijk actief (${namen}). Kies één eenduidige afspraak (Standaard 2♣, SEF 2♣/2♦ of Benji 2♣/2♦).`,
    familieIds: ['sterke-2klaver', 'sef-sterke-opening', 'benji-2c-2d'],
  },
  {
    exclusieveGroep: 'checkback-1sa',
    conflictId: 'conflict-checkback-1sa',
    titel: 'Conflict bij Checkback na 1SA-herbieding: meerdere varianten tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve Checkback-afspraken na 1SA-herbieding staan actief (${namen}). Kies één eenduidige Checkback-variant.`,
    familieIds: ['checkback-uit', 'checkback-nmf', 'xy-sa', 'roudi'],
  },
  {
    exclusieveGroep: 'tweekleuren-volgbiedingen',
    conflictId: 'conflict-tweekleuren-volgbiedingen',
    titel:
      'Conflict bij tweekleuren-volgbiedingen: Michaels/Unusual 2SA én Ghestem tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve tweekleuren-volgbodconventies staan actief (${namen}). Kies één eenduidige tweekleuren-afspraak.`,
    familieIds: ['michaels-unusual-2sa', 'ghestem'],
  },
  {
    exclusieveGroep: 'sprongvolgbiedingen',
    conflictId: 'conflict-sprongvolgbiedingen',
    titel: 'Conflict bij sprongvolgbiedingen: Zwak én Intermediate tegelijk actief',
    uitlegSjabloon: (namen) =>
      `Meerdere exclusieve sprongvolgbod-afspraken staan actief (${namen}). Kies één eenduidige krachtrange voor directe sprongvolgbiedingen.`,
    familieIds: ['zwakke-sprongvolgbiedingen', 'intermediate-sprongvolgbiedingen'],
  },
] as const;

export interface SysteemConflict {
  id: string;
  titel: string;
  uitleg: string;
  betrokkenFamilies: string[];
}

/**
 * Detecteert inhoudelijke bridge-conflicten tussen tegelijk ingeschakelde conventiefamilies
 * aan de hand van de gedeelde CONVENTIE_CONFLICT_MATRIX en custom regelcontroles.
 */
export function detecteerSysteemConflicten(
  profiel: BiedSysteemProfiel,
  taal: OndersteundeTaal = 'nl'
): SysteemConflict[] {
  const conflicten: SysteemConflict[] = [];
  const alleFamilies = haalAlleSysteemFamiliesOp(profiel);
  const isActief = (famId: string): boolean =>
    isFamilieActiefVoorSysteem(profiel, famId, alleFamilies);

  for (const groep of CONVENTIE_CONFLICT_MATRIX) {
    const actieveInGroep = alleFamilies.filter(
      (f) => f.exclusieveGroep === groep.exclusieveGroep && isActief(f.id)
    );
    if (actieveInGroep.length > 1) {
      const namen = actieveInGroep.map((f) => resolveBiedTekst(f.naam, taal)).join(', ');
      const vertaaldeTitel = t(`systeemConflicten.${groep.conflictId}.titel`, undefined, taal);
      const vertaaldeUitleg = t(`systeemConflicten.${groep.conflictId}.uitleg`, { namen }, taal);
      conflicten.push({
        id: groep.conflictId,
        titel:
          vertaaldeTitel !== `systeemConflicten.${groep.conflictId}.titel`
            ? vertaaldeTitel
            : groep.titel,
        uitleg:
          vertaaldeUitleg !== `systeemConflicten.${groep.conflictId}.uitleg`
            ? vertaaldeUitleg
            : groep.uitlegSjabloon(namen),
        betrokkenFamilies: actieveInGroep.map((f) => f.id),
      });
    }

    if (groep.exclusieveGroep === 'verdediging-1sa' && isActief('dont')) {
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
          titel: t('systeemConflicten.conflict-custom-strafdoublet-dont.titel', undefined, taal),
          uitleg: t('systeemConflicten.conflict-custom-strafdoublet-dont.uitleg', undefined, taal),
          betrokkenFamilies: betrokken,
        });
      }
    }

    if (groep.exclusieveGroep === 'twee-openingen') {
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
            titel: t('systeemConflicten.conflict-custom-zwakke-2d-multi.titel', undefined, taal),
            uitleg: t('systeemConflicten.conflict-custom-zwakke-2d-multi.uitleg', undefined, taal),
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
            titel: t(
              'systeemConflicten.conflict-custom-zwakke-2hs-muiderberg.titel',
              undefined,
              taal
            ),
            uitleg: t(
              'systeemConflicten.conflict-custom-zwakke-2hs-muiderberg.uitleg',
              undefined,
              taal
            ),
            betrokkenFamilies: betrokken,
          });
        }
      }
    }
  }

  if (isActief('sterke-2d-relais')) {
    const andere2dConventies = ['multi-2d', 'benji-2c-2d', 'sef-sterke-opening', 'zwakke-twee-5-6-ogust'].filter(
      (fid) => isActief(fid)
    );
    if (andere2dConventies.length > 0) {
      const betrokken = ['sterke-2d-relais', ...andere2dConventies];
      const namen = betrokken
        .map((fid) => {
          const fam = alleFamilies.find((f) => f.id === fid);
          return fam ? resolveBiedTekst(fam.naam, taal) : fid;
        })
        .join(', ');
      conflicten.push({
        id: 'conflict-sterke-2d-overlap',
        titel: t('systeemConflicten.conflict-sterke-2d-overlap.titel', undefined, taal),
        uitleg: t('systeemConflicten.conflict-sterke-2d-overlap.uitleg', { namen }, taal),
        betrokkenFamilies: betrokken,
      });
    }
  }

  return conflicten;
}

const NBB_HERKOMST_PER_FAMILIE: Readonly<Record<string, string>> = {
  'opening-1-vijfkaart-hoog': 'NBB Biedermeijer Groen & Blauw (5-kaart hoog, Beter Minor 1♣/1♦)',
  'opening-1-montreal-4432': 'Montreal / Frans Standaard (1♦ = 4+, 1♣ = 2+ inclusief 4-4-3-2)',
  'opening-1-vierkaart-hoog': 'Acol Standaard / NBB Vierkaart Hoog',
  'opening-1sa-15-17': 'NBB Biedermeijer Groen & Blauw (Sterke 1SA 15–17 HCP)',
  'opening-1sa-12-14': 'Acol Standaard (Zwakke 1SA 12–14 HCP)',
  'opening-2sa': 'NBB Biedermeijer Groen & Blauw (2SA 20–22 HCP)',
  'gambling-3sa':
    'NBB / Wedstrijdbridge (Gambling 3SA: dichte 7/8-kaart ♣ of ♦ zonder neven-Aas/Heer in 1e/2e hand + 4♣ pass-or-correct & 4♦ slemvraag)',
  'sterke-2klaver': 'NBB Biedermeijer Blauw (Sterke 2♣ 22+ HCP / 8,5+ speelslagen)',
  'sef-sterke-opening':
    'Frans SEF (2♣ Fort Indéterminé 22–23 bal / 8–8,5 slagen & 2♦ Forcing de Manche 24+)',
  'benji-2c-2d':
    'Engels Benjaminised Acol (2♣ sterk 19–22 bal / 8–8,5 slagen & 2♦ mancheforcing 23+ / 9+ slagen)',
  'sterke-2d-relais':
    'Modulaire Conventie (Sterke 2♦: 8–9 speelslagen ongeacht HCP, verplicht 2♥-relais, 3SA in laag / 4M in hoog)',
  'zwakke-twee': 'NBB Biedermeijer Blauw (Zwakke Twee 2♦/2♥/2♠, 6-kaart 6–10 HCP + 2SA feature)',
  'zwakke-twee-5-6-ogust': 'NBB / Acol Variant (Semiforcing 2♦ + Zwakke 5/6-kaart 2♥/2♠ met 2SA Ogust)',
  muiderberg: 'NBB Biedermeijer Rood 2 (Muiderberg 2♥/2♠: 5-kaart hoog + 4+ lage kleur, 6–10 HCP)',
  'multi-2d': 'NBB Biedermeijer Rood 2 (Multi 2♦ met instelbare sub-opties)',
  'preempts-normaal': 'NBB Biedermeijer Groen & Blauw (Standaard 3- en 4-niveau preëmpts)',
  'preempts-agressief': 'Moderne Wedstrijdvariant (Agressieve 3-niveau preëmpts 5–9 HCP)',
  'stayman-klassiek': 'NBB Biedermeijer Groen & Blauw (Klassiek 2♣ Stayman na 1SA)',
  'puppet-stayman-1sa': 'NBB Biedermeijer Rood / Wedstrijdbridge (2♣ Puppet Stayman na 1SA)',
  'stayman-2sa-klassiek': 'NBB Biedermeijer Groen (Klassiek 3♣ Stayman na 2SA)',
  'niemeijer-2sa':
    'NBB Biedermeijer Blauw & Rood / Wedstrijdbridge (3♣ Niemeijer Puppet Stayman, 3♠ beide laag & 4♣/4♦ South African Texas na 2SA)',
  'jacoby-transfers': 'NBB Biedermeijer Groen & Blauw (Jacoby Transfers 2♦→2♥ / 2♥→2♠)',
  'texas-transfers': 'NBB Biedermeijer Blauw & Rood (Texas Transfers 4♦→4♥ / 4♥→4♠)',
  'minor-transfers-uit': 'NBB Biedermeijer Groen (2♠ na 1SA = manche-invite voor 3SA)',
  'minor-transfers-2s-3c': 'NBB Biedermeijer Blauw (2♠→3♣ en 3♣→3♦ lage-kleur-transfers na 1SA)',
  'minor-transfers-four-suit': 'NBB / Internationaal (Four-Suit Transfers 2♠→3♣ en 2SA→3♦)',
  'minor-raises-natuurlijk': 'NBB Biedermeijer Groen & Blauw (Natuurlijke steun op 1♣/1♦)',
  'inverted-minors': 'NBB Biedermeijer Rood / Wedstrijdbridge (Inverted Minors op 1♣/1♦)',
  'major-raises-standaard':
    'NBB Biedermeijer Groen & Blauw (Enkelvoudige & Inviterende Steun + Jacoby 2SA & Splinters)',
  'bergen-raises': 'Wedstrijdbridge (Bergen Raises 3♣/3♦ + 3M preëmptief + Jacoby 2SA)',
  'checkback-uit': 'NBB Biedermeijer Groen (Natuurlijk vervolg na 1SA-herbieding)',
  'checkback-nmf': 'NBB Biedermeijer Blauw (Checkback Stayman / New Minor Forcing 2♣)',
  'xy-sa': 'NBB Biedermeijer Rood / Wedstrijdbridge (XY-SA / Two-Way Checkback 2♣ & 2♦)',
  roudi: 'Frans SEF (Roudi 2♣ Checkback na 1x – 1♥/1♠ – 1SA)',
  herbiedingen: 'NBB Biedermeijer Groen & Blauw (Standaard herbiedingen openaar & antwoorder)',
  reverse: 'NBB Biedermeijer Blauw (Reverse 17+ HCP door openaar)',
  'vierde-kleur': 'NBB Biedermeijer Blauw (Vierde Kleur Forcing)',
  'derde-kleur-forcing':
    'Frans SEF / Klassiek (3e Kleur Forcing 2♦ na 1♣ – 1♥/1♠ – 2♣ / 1♠)',
  lebensohl: 'NBB Biedermeijer Blauw & Rood (Lebensohl 2SA-relais na tussenbod op 1SA)',
  volgbieden: 'NBB Biedermeijer Groen & Blauw (1- en 2-niveau kleurvolgbod + 1SA-volgbod)',
  'zwakke-sprongvolgbiedingen':
    'NBB Biedermeijer Blauw (Zwakke sprongvolgbiedingen 6–10 HCP, 6+ kaart)',
  'intermediate-sprongvolgbiedingen':
    'Klassiek / Acol (Intermediate sprongvolgbiedingen 11–14 HCP, 6+ kaart)',
  'michaels-unusual-2sa': 'NBB Biedermeijer Blauw & Rood (Michaels Cuebid & Unusual 2SA 5-5)',
  ghestem: 'NBB / Frans Wedstrijdsysteem (Ghestem Cuebid, 2SA & 3♣ voor alle drie 5-5 combinaties)',
  informatiedoublet: 'NBB Biedermeijer Groen & Blauw (Take-out / Informatiedoublet + antwoorden)',
  'negatief-doublet': 'NBB Biedermeijer Blauw (Negatief Doublet door antwoorder na tussenbod)',
  'steun-doublet': 'NBB Biedermeijer Rood (Support Doublet door openaar voor exact 3-kaart steun)',
  'responsief-doublet': 'Wedstrijdbridge (Responsief Doublet na informatiedoublet en steun)',
  'heropenings-doublet': 'NBB Biedermeijer Blauw (Heropeningsdoublet in uitpaspositie vanaf 10 HCP)',
  'maximaal-doublet': 'Wedstrijdbridge (Maximaal / Game-try Doublet bij ruimtegebrek)',
  'multi-landy': 'NBB Biedermeijer Blauw & Rood (Multi-Landy / Woolsey verdediging tegen 1SA)',
  landy: 'Internationaal / Klassiek Wedstrijdbridge (Landy 2♣ voor beide hoge kleuren tegen 1SA)',
  cappelletti: 'Internationaal / Amerikaans Wedstrijdbridge (Cappelletti / Hamilton verdediging tegen 1SA)',
  dont: 'Internationaal / Clubbridge (DONT verdediging tegen 1SA)',
  'strafdoublet-1sa': 'NBB Biedermeijer Groen (Klassiek Strafdoublet 16+ HCP tegen 1SA)',
  drury: 'Internationaal / Wedstrijdbridge (Two-Way & Enkelvoudige Drury na 3e/4e-hand 1♥/1♠)',
  'transfer-walsh-1c':
    'Moderne Nederlandse / Internationale Standaard (Transfer Walsh na 1♣ — o.a. Amersfoort: 1♦ = 4+ ♥, 1♥ = 4+ ♠, 1♠ = geen 4-krt hoog)',
  'twee-over-een-gf':
    'Moderne 2/1 Standaard & Acol 2-over-1 (2-over-1 MF of 1-ronde forcing 10+, 1SA forcing/semi-forcing & Jacoby 2SA)',
  'verdediging-multi-muiderberg':
    'NBB Biedermeijer Rood 3 (Officiële NBB-verdediging tegen Multi 2♦ & Muiderberg 2♥/2♠)',
  'truscott-jordan-2sa':
    'NBB Biedermeijer Blauw / Wedstrijdbridge (Truscott / Jordan 2SA na doublet op 1♥/1♠: 2SA = 10+ HCP met 4+ steun, XX = 10+ HCP zonder steun, 2M constructief, 3M preëmptief)',
  rkcb: 'NBB Biedermeijer Blauw & Rood (Roman Keycard Blackwood 4SA — 1430 / 3041 + 5♦ Troefvrouw)',
  'klassiek-blackwood': 'NBB Biedermeijer Groen (Klassiek Blackwood 4SA = azen, 5SA = heren)',
  avarelli: 'NBB / Clubvariant (Avarelli 4SA sleminvite + azenvraag 3041 / 1430)',
  gerber: 'NBB Biedermeijer Blauw (Gerber 4♣ azenvraag en 5♣ herenvraag direct na 1SA/2SA)',
  'kwantitatief-4sa': 'NBB Biedermeijer Blauw (Kwantitatieve 4SA sleminvite na 1SA/2SA)',
  'gemengde-cuebids':
    'NBB Biedermeijer Rood (1e- en 2e-ronde controlebiedingen / cuebids op 4-niveau, 15+ HCP of distributioneel 13–14 HCP met ≥ 31 Zar-punten)',
  'lightner-doublet': 'Wedstrijdbridge (Lightner Doublet op slemcontract vraagt ongebruikelijke uitkomst)',
};

export interface ConventieCatalogusSubOptie {
  sleutel: string;
  label: string;
  keuzes: string[];
  standaard: string;
}

export interface ConventieCatalogusRegelOverzicht {
  id: string;
  bodLabel: string;
  naam: string;
  beschrijving: string;
  hcpBereik: string;
  kleurEisen: string;
  alert: boolean;
  forcingStatus: string;
  vereisteOptie?: string;
}

export interface ConventieCatalogusFamilieItem {
  id: string;
  naam: string;
  beschrijving: string;
  categorieId: ConventieCatalogusCategorieId;
  categorieTitel: ConventieCatalogusCategorieDefinitie['titel'];
  nbbHerkomst: string;
  standaardActief: boolean;
  exclusieveGroep?: string;
  conflicteertMet: string[];
  subOpties: ConventieCatalogusSubOptie[];
  regels: ConventieCatalogusRegelOverzicht[];
}

export interface ConventieCatalogusBiedsysteemOverzicht {
  id: string;
  naam: string;
  beschrijving: string;
  karakteristiek: SysteemKarakteristiek;
  actieveFamilieIds: string[];
}

export interface ConventieCatalogusCategorieGroep {
  nummer: 1 | 2 | 3 | 4;
  id: ConventieCatalogusCategorieId;
  titel: ConventieCatalogusCategorieDefinitie['titel'];
  subtitel: string;
  families: ConventieCatalogusFamilieItem[];
}

export interface ConventieCatalogusData {
  biedsystemen: ConventieCatalogusBiedsysteemOverzicht[];
  conflictMatrix: readonly ConventieConflictGroepDefinitie[];
  categorieen: ConventieCatalogusCategorieGroep[];
}

/**
 * Bouwt de complete, gestructureerde Conventie-Catalogus voor zowel de UI/export
 * als het markdown-document `docs/bidding/CONVENTIE_CATALOGUS.md`.
 */
export function bouwConventieCatalogus(
  taal: OndersteundeTaal = 'nl'
): ConventieCatalogusData {
  const biedsystemen: ConventieCatalogusBiedsysteemOverzicht[] = INGEBOUWDE_JSON_SYSTEMEN.map(
    (sys) => {
      const actieveFamilieIds = ALLE_BASIS_FAMILIES.filter((fam) =>
        isFamilieActiefVoorSysteem(sys, fam.id, ALLE_BASIS_FAMILIES)
      ).map((fam) => fam.id);
      return {
        id: sys.id,
        naam: resolveBiedTekst(sys.naamI18n ?? sys.naam, taal),
        beschrijving: resolveBiedTekst(sys.beschrijving, taal),
        karakteristiek: berekenSysteemKarakteristiek(sys, taal),
        actieveFamilieIds,
      };
    }
  );

  const categorieen: ConventieCatalogusCategorieGroep[] = CONVENTIE_CATALOGUS_CATEGORIEEN.map(
    (cat) => {
      const families: ConventieCatalogusFamilieItem[] = cat.familieIds
        .map((fid) => ALLE_BASIS_FAMILIES.find((f) => f.id === fid))
        .filter((f): f is BiedFamilie => Boolean(f))
        .map((fam) => {
          const subOpties: ConventieCatalogusSubOptie[] = fam.opties
            ? Object.entries(fam.opties).map(([sleutel, optDef]) => ({
                sleutel,
                label: resolveBiedTekst(optDef.label, taal),
                keuzes: [...optDef.keuzes],
                standaard: optDef.standaard,
              }))
            : [];

          const conflicteertMet = fam.exclusieveGroep
            ? ALLE_BASIS_FAMILIES.filter(
                (andere) =>
                  andere.exclusieveGroep === fam.exclusieveGroep && andere.id !== fam.id
              ).map((andere) => andere.id)
            : [];

          const famRegels: ConventieCatalogusRegelOverzicht[] = ALLE_BASIS_REGELS.filter(
            (r) => r.familieId === fam.id
          ).map((r) => {
            const hcpBereik = formatBereikHcp(r.condities) ?? '—';
            const kleurEisen = formatKleurLengtes(r.condities) ?? '—';
            const vereisteOptie = r.condities.familieOptie
              ? Object.entries(r.condities.familieOptie)
                  .map(([k, v]) => `${k}=${v}`)
                  .join(', ')
              : undefined;
            return {
              id: r.id,
              bodLabel: formatBod(r.bod, taal),
              naam: resolveBiedTekst(r.naam, taal),
              beschrijving: resolveBiedTekst(r.beschrijving, taal),
              hcpBereik,
              kleurEisen,
              alert: Boolean(r.alert),
              forcingStatus: r.forcingStatus ?? 'non-forcing',
              ...(vereisteOptie ? { vereisteOptie } : {}),
            };
          });

          return {
            id: fam.id,
            naam: resolveBiedTekst(fam.naam, taal),
            beschrijving: resolveBiedTekst(fam.beschrijving, taal),
            categorieId: cat.id,
            categorieTitel: cat.titel,
            nbbHerkomst:
              NBB_HERKOMST_PER_FAMILIE[fam.id] ?? 'NBB Standaard / Modulaire Conventie',
            standaardActief: fam.standaardActief,
            ...(fam.exclusieveGroep ? { exclusieveGroep: fam.exclusieveGroep } : {}),
            conflicteertMet,
            subOpties,
            regels: famRegels,
          };
        });

      return {
        nummer: cat.nummer,
        id: cat.id,
        titel: cat.titel,
        subtitel: cat.subtitel,
        families,
      };
    }
  );

  return {
    biedsystemen,
    conflictMatrix: CONVENTIE_CONFLICT_MATRIX,
    categorieen,
  };
}

/**
 * Genereert het volledige markdown-document voor `docs/bidding/CONVENTIE_CATALOGUS.md`
 * op basis van dezelfde catalogus- en conflictmatrix-structuur als het Conventiescherm.
 */
export function genereerConventieCatalogusMarkdown(taal: OndersteundeTaal = 'nl'): string {
  const catalogus = bouwConventieCatalogus(taal);
  const totaalFamilies = catalogus.categorieen.reduce((s, c) => s + c.families.length, 0);
  const totaalRegels = catalogus.categorieen.reduce(
    (s, c) => s + c.families.reduce((rs, f) => rs + f.regels.length, 0),
    0
  );

  const lijnen: string[] = [
    '# MyBridge Conventie-Catalogus',
    '',
    '> **Automatisch gesynchroniseerd met `src/data/bidding/families.json`, `src/data/bidding/rules/*.json` en `src/engine/systemCardHelpers.ts`.**',
    `> Totaal geïnventariseerd: **${catalogus.biedsystemen.length} ingebouwde biedsystemen**, **${totaalFamilies} modulaire conventiefamilies** en **${totaalRegels} biedregels** in de \`responseTree\`-engine.`,
    '',
    '---',
    '',
    '## 1. Ingebouwde Biedsystemen',
    '',
    '| Systeem-ID | Naam | 1SA-bereik | Hoge kleuren | 2-openingen | Actieve families | Actieve regels |',
    '| :--- | :--- | :--- | :--- | :--- | ---: | ---: |',
  ];

  for (const sys of catalogus.biedsystemen) {
    lijnen.push(
      `| \`${sys.id}\` | **${sys.naam}** | ${sys.karakteristiek.saBereik} | ${sys.karakteristiek.hogeKleuren} | ${sys.karakteristiek.tweeOpeningen} | ${sys.actieveFamilieIds.length} | ${sys.karakteristiek.actieveRegelsAantal} |`
    );
  }

  lijnen.push(
    '',
    '### Externe / Voorbeeld-Biedsystemen (`examplesRegistry.ts`)',
    '',
    '- **`modern-standard-precision`** (*Modern Standard Precision — Sterke 1♣, C.C. Wei 1969*): `1♣` 16+ HCP kunstmatig forcing, `1♦` 11–15 (2+ `♦`), `1♥`/`1♠` 11–15 (5+ kaart), `1SA` 14–16 HCP, `2♣` 6+ `♣` (11–15), `2♦` 4-4-1-4 drie-kleurenspel.',
    '- **`bridge-tv-v1-12`** (*Bridge TV (v1.12) — Simon de Wijs & Tim Verbeek*): 5-kaart hoog, `1SA` 15–17 HCP, `2♣` sterk, zwakke `2♦`/`2♥`/`2♠`, en 1e/3e/5e + laag-aan tegenspelafspraken.',
    '',
    '---',
    '',
    '## 2. Wederzijdse Uitsluitingen & Conflictmatrix',
    '',
    'Onderstaande conflictgroepen worden gedeeld tussen deze catalogus en `detecteerSysteemConflicten()` in het Biedsystemen-/Conventiescherm:',
    '',
    '| Exclusieve groep | Conflict-ID | Wederzijds uitsluitende families | Omschrijving |',
    '| :--- | :--- | :--- | :--- |'
  );

  for (const groep of catalogus.conflictMatrix) {
    const fams = groep.familieIds.map((f) => `\`${f}\``).join(', ');
    lijnen.push(`| \`${groep.exclusieveGroep}\` | \`${groep.conflictId}\` | ${fams} | ${groep.titel} |`);
  }

  lijnen.push(
    '',
    'Daarnaast controleert `detecteerSysteemConflicten()` op botsende eigen (`customRules`) regels:',
    '- `conflict-custom-strafdoublet-dont`: Eigen Strafdoublet tegen `1SA` terwijl `dont` actief staat.',
    '- `conflict-custom-zwakke-2d-multi`: Eigen `2♦`-openingsregel terwijl `multi-2d` actief staat.',
    '- `conflict-custom-zwakke-2hs-muiderberg`: Eigen `2♥`/`2♠`-openingsregel terwijl `muiderberg` actief staat.',
    '',
    '---',
    '',
    '## 3. Volledige Conventie-Inventarisatie per Categorie',
    ''
  );

  for (const cat of catalogus.categorieen) {
    lijnen.push(
      `### Categorie ${cat.nummer}: ${cat.titel}`,
      '',
      `*${cat.subtitel}*`,
      ''
    );

    for (const fam of cat.families) {
      lijnen.push(
        `#### \`${fam.id}\` — ${fam.naam}`,
        '',
        `- **NBB-herkomst / Kader:** ${fam.nbbHerkomst}`,
        `- **Categorie:** ${fam.categorieTitel}`,
        `- **Standaard actief in basisprofiel:** ${fam.standaardActief ? 'Ja' : 'Nee (optioneel inschakelbaar)'}`,
        `- **Exclusieve groep:** ${fam.exclusieveGroep ? `\`${fam.exclusieveGroep}\`` : 'Geen (vrij combineerbaar)'}`,
        `- **Wederzijds conflict met:** ${
          fam.conflicteertMet.length > 0
            ? fam.conflicteertMet.map((c) => `\`${c}\``).join(', ')
            : 'Geen'
        }`,
        `- **Beschrijving:** ${fam.beschrijving}`
      );

      if (fam.subOpties.length > 0) {
        lijnen.push('- **Instelbare sub-opties:**');
        for (const opt of fam.subOpties) {
          lijnen.push(
            `  - \`${opt.sleutel}\` (*${opt.label}*): keuzes \`[${opt.keuzes.join(', ')}]\`, standaard = \`"${opt.standaard}"\``
          );
        }
      }

      lijnen.push(
        '',
        '| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |',
        '| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |'
      );

      for (const r of fam.regels) {
        lijnen.push(
          `| \`${r.id}\` | **${r.bodLabel}** | ${r.naam} | ${r.hcpBereik} | ${r.kleurEisen} | ${
            r.alert ? 'Ja (`[A]`)' : 'Nee'
          } | \`${r.forcingStatus}\` | ${r.vereisteOptie ? `\`${r.vereisteOptie}\`` : '—'} |`
        );
      }

      lijnen.push('');
    }
  }

  return lijnen.join('\n');
}

