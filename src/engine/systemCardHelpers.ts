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
  type UitkomenEnSignalerenConfig,
  normaliseerUitkomenEnSignaleren,
} from './biddingSchema';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  resolveBiedSysteemRegels,
} from '../data/bidding';
import { voegSysteemRegelsSamen, isFamilieActiefVoorSysteem } from './jsonBiddingEngine';
import {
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

export const STANDAARD_FALLBACK_SYSTEEM_ID = 'nbb-biedermeijer-groen';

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
      'zwakke-twee',
      'zwakke-twee-5-6-ogust',
      'muiderberg',
      'multi-2d',
      'preempts-normaal',
      'preempts-agressief',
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
      'dont',
      'strafdoublet-1sa',
      'lebensohl',
      'verdediging-multi-muiderberg',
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
      smithEcho: true,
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
    if (isActief('muiderberg')) {
      tweeDelen.push(`Muiderberg ${formatBod('2H', taal)}/${formatBod('2S', taal)}`);
    }
    if (isActief('zwakke-twee')) {
      tweeDelen.push(
        `${t('biedsysteem.zwakkeKort', undefined, taal)} ${formatBod('2D', taal)}/${formatBod('2H', taal)}/${formatBod('2S', taal)}`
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
  if (isActief('zwakke-sprongvolgbiedingen')) conventies.push('Zwakke sprongvolgbiedingen');
  if (isActief('intermediate-sprongvolgbiedingen')) conventies.push('Intermediate sprongvolgbiedingen');
  if (isActief('michaels-unusual-2sa')) conventies.push('Michaels & Unusual 2SA');
  if (isActief('ghestem')) conventies.push('Ghestem');
  if (isActief('multi-landy')) conventies.push('Multi-Landy');
  if (isActief('dont')) conventies.push('DONT');
  if (isActief('strafdoublet-1sa')) conventies.push('Strafdoublet 1SA');
  if (isActief('negatief-doublet')) conventies.push('Negatief Doublet');
  if (isActief('steun-doublet')) conventies.push('Steundoublet');
  if (isActief('responsief-doublet')) conventies.push('Responsief Doublet');
  if (isActief('heropenings-doublet')) conventies.push('Heropeningsdoublet');
  if (isActief('maximaal-doublet')) conventies.push('Maximaal Doublet');
  if (isActief('lebensohl')) conventies.push('Lebensohl');
  if (isActief('verdediging-multi-muiderberg')) conventies.push('Verdediging Multi & Muiderberg');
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
  const eenOpeningenTekst = isActief('prec-1c-sterk')
    ? '1♣ 16+ HCP kunstmatig forcing · 1♦ 11–15 (2+ ♦) · 1♥/1♠ 11–15 (5+ kaart)'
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
    systeemNaam: profiel.naamI18n ? resolveBiedTekst(profiel.naamI18n, taal) : profiel.naam,
    beschrijving: resolveBiedTekst(profiel.beschrijving, taal),
    ...(attributie ? { attributie } : {}),
    isStandaard: isStandaardBiedSysteem(profiel),
    eenOpeningenTekst,
    ...(eenSaVijfKaartHoogTekst ? { eenSaVijfKaartHoogTekst } : {}),
    karakteristiek,
    systeemNaamNZ: opties?.systeemNaamNZ,
    systeemNaamOW: opties?.systeemNaamOW,
    uitkomenEnSignaleren,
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
  const bijgewerkt: BiedSysteemProfiel = {
    ...profiel,
    ...(wijzigingen.naam !== undefined ? { naam: wijzigingen.naam.trim() } : {}),
    ...(wijzigingen.beschrijving !== undefined
      ? { beschrijving: wijzigingen.beschrijving }
      : {}),
    ...(wijzigingen.uitkomenEnSignaleren
      ? {
          uitkomenEnSignaleren: normaliseerUitkomenEnSignaleren({
            ...huidigeLeads,
            ...wijzigingen.uitkomenEnSignaleren,
          }),
        }
      : {}),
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
