/**
 * Fase 2: Strikte TypeScript/JSON-datamodel voor de 4-laags biedarchitectuur van MyBridge.
 * - Niveau 1: BiedRegel (Atomair)
 * - Niveau 2: BiedFamilie (Groepering)
 * - Niveau 3: BiedSysteem (Systeemconfiguratie)
 * - Condities: BiedConditie (Dekking voor HCP, totaalPunten, verdeling, kleurLengte, honourKwaliteit, biedverloopPatroon, kwetsbaarheid, positie, allOf, anyOf, not).
 */

import { Kleur } from '../types/cards';
import type { ConventionDefinition } from '../types/customConventions';
import {
  t,
  heeftVertaalSleutel,
  interpoleerParameters,
  haalActieveTaalOp,
  type OndersteundeTaal,
  type VertaalParameters,
} from '../i18n';

export interface MeertaligeBiedTekst {
  nl: string;
  en?: string;
  fr?: string;
}

export type BiedTekstVeld = string | MeertaligeBiedTekst;

/**
 * Lost een tekstveld uit een JSON-biedregel, familie of systeem op naar de gevraagde taal.
 * Ondersteunt:
 * 1. Platte strings (backwards-compatible)
 * 2. Vertaalsleutels uit de centrale i18n-catalogus (bijv. `'biedsysteem.staymanBeschrijving'`)
 * 3. Meertalige objecten (`{ nl: string; en?: string; fr?: string }`) met automatische fallback naar `'nl'`.
 */
export function resolveBiedTekst(
  veld: BiedTekstVeld | undefined,
  taal: OndersteundeTaal = haalActieveTaalOp(),
  params?: VertaalParameters
): string {
  if (!veld) return '';

  if (typeof veld === 'object') {
    const gekozen = veld[taal];
    const ruweTekst =
      typeof gekozen === 'string' && gekozen.trim().length > 0 ? gekozen : veld.nl ?? '';
    return interpoleerParameters(ruweTekst, params);
  }

  if (heeftVertaalSleutel(veld, taal)) {
    return t(veld, params, taal);
  }

  return interpoleerParameters(veld, params);
}

export interface BereikConditie {
  min?: number;
  max?: number;
}

export type BiedFase =
  | 'opening'
  | 'antwoord'
  | 'herbieding'
  | 'volgbod'
  | 'competitief'
  | 'slem';

export interface SysteemKenmerkConditie {
  hogeKleurLengte?: 4 | 5;
  eenSaBereik?: 'zwak' | 'sterk';
  tweeOverEenForcing?: 'manche-forcing' | '1-ronde-forcing';
  sterkeEenKlaver?: boolean;
  actieveFamilie?: string;
  inactieveFamilie?: string;
}

export interface BiedConditie {
  hcp?: BereikConditie;
  totaalPunten?: BereikConditie;
  zarPunten?: BereikConditie;
  aantalAzen?: BereikConditie;
  aantalHeren?: BereikConditie;
  keycards?: BereikConditie;
  heeftTroefHeer?: boolean;
  heeftTroefVrouw?: boolean;
  troefKleur?: Kleur | string;
  speelslagen?: BereikConditie;
  verliezers?: BereikConditie;
  familieOptie?: Record<string, string>;
  systeemKenmerk?: SysteemKenmerkConditie;
  verdeling?: string[]; // Bijv. ["4333", "4432", "5332"] of "gebalanceerd" / "ongebalanceerd"
  kleurLengte?: Partial<Record<Kleur | string, BereikConditie>>;
  sterksteLageKleur?: 'klaveren' | 'ruiten';
  honourKwaliteit?: Partial<Record<Kleur | string, { minHonneurs?: number; vereistePlaatjes?: string[] }>>;
  stopperInKleur?: Partial<Record<Kleur | 'laatsteTegenstanderKleur' | 'vierdeKleur' | string, boolean>>;
  biedverloopPatroon?: string; // Regex of biedingreeks patroon
  contextFase?: Array<'opening' | 'eerste_antwoord' | 'herbieding' | 'volgbod' | 'competitief'>;
  nietInFase?: Array<'opening' | 'eerste_antwoord' | 'herbieding' | 'volgbod' | 'competitief'>;
  kwetsbaarheid?: Array<'allen' | 'geen' | 'wij' | 'zij'>;
  positie?: Array<'1e' | '2e' | '3e' | '4e'>;
  allOf?: BiedConditie[];
  anyOf?: BiedConditie[];
  not?: BiedConditie;
}

export interface BiedRegel {
  id: string;
  naam: BiedTekstVeld;
  beschrijving?: BiedTekstVeld;
  uitleg?: BiedTekstVeld;
  familieId: string;
  biedFase: BiedFase;
  prioriteit: number; // Hogere prioriteit wint bij meerdere matches
  condities: BiedConditie;
  bod: string; // Bijv. "1SA", "1H", "PASS", "1C"
  forcingStatus?: 'non-forcing' | 'inviterend' | 'forcing-1-ronde' | 'manche-forcing';
  alert?: boolean;
  standaardActief: boolean;
}

export interface BiedFamilieOptie {
  label: BiedTekstVeld;
  keuzes: string[];
  standaard: string;
}

export interface BiedFamilie {
  id: string;
  naam: BiedTekstVeld;
  beschrijving?: BiedTekstVeld;
  categorie?: string;
  exclusieveGroep?: string;
  standaardActief: boolean;
  opties?: Record<string, BiedFamilieOptie>;
}

export type UitkomstKleurStijl = '1-3-5' | '4e-van-boven' | 'hoogste-kleintje-plaatje';
export type UitkomstSAStijl = '4e-van-boven' | 'kleintje-plaatje-2e-slecht' | 'mud';
export type AhTegenKleurStijl = 'aas-van-ah' | 'heer-van-ah' | 'heer-van-ah-sec';
export type AanloopStijl = 'hoog-aan' | 'laag-aan' | 'oneven-aan' | 'schiedams';
export type AfwerpStijl = 'hoog-aan' | 'laag-aan' | 'oneven-aan' | 'schiedams' | 'lavinthal';
export type TellenStijl = 'hoog-even' | 'laag-even';

export interface UitkomenEnSignalerenConfig {
  uitkomstTegenKleur: string;
  uitkomstTegenSA: string;
  aanloopSignaal: string;
  afwerpSignaal: string;
  tellenSignaal: string;
  opmerkingen?: string;
  uitkomstKleurStijl?: UitkomstKleurStijl;
  uitkomstSAStijl?: UitkomstSAStijl;
  ahTegenKleur?: AhTegenKleurStijl;
  aanloopStijl?: AanloopStijl;
  afwerpStijl?: AfwerpStijl;
  tellenStijl?: TellenStijl;
  lavinthalBijAftroever?: boolean;
  smithEcho?: boolean;
}

/**
 * Normaliseert UitkomenEnSignalerenConfig:
 * - Leidt ontbrekende gestructureerde keuzevelden automatisch af uit vrije tekst (backwards compatibility).
 * - Genereert accurate leesbare systeemkaart-teksten indien alleen gestructureerde keuzes aanwezig zijn.
 */
export function normaliseerUitkomenEnSignaleren(
  config?: Partial<UitkomenEnSignalerenConfig> | null,
  forceRegenerateText = false
): UitkomenEnSignalerenConfig {
  const c = config ?? {};

  const rawKleur = (c.uitkomstTegenKleur ?? '').toLowerCase();
  const rawSA = (c.uitkomstTegenSA ?? '').toLowerCase();
  const rawAanloop = (c.aanloopSignaal ?? '').toLowerCase();
  const rawAfwerp = (c.afwerpSignaal ?? '').toLowerCase();
  const rawTellen = (c.tellenSignaal ?? '').toLowerCase();

  let uitkomstKleurStijl: UitkomstKleurStijl = c.uitkomstKleurStijl ?? '4e-van-boven';
  if (!c.uitkomstKleurStijl) {
    if (rawKleur.includes('1') && rawKleur.includes('3') && rawKleur.includes('5')) {
      uitkomstKleurStijl = '1-3-5';
    } else if (rawKleur.includes('hoogste') || rawKleur.includes('plaatje')) {
      uitkomstKleurStijl = 'hoogste-kleintje-plaatje';
    } else if (rawKleur.includes('4e') || rawKleur.includes('vierde')) {
      uitkomstKleurStijl = '4e-van-boven';
    }
  }

  let uitkomstSAStijl: UitkomstSAStijl = c.uitkomstSAStijl ?? '4e-van-boven';
  if (!c.uitkomstSAStijl) {
    if (rawSA.includes('kleintje') || rawSA.includes('2e van slecht')) {
      uitkomstSAStijl = 'kleintje-plaatje-2e-slecht';
    } else if (rawSA.includes('mud')) {
      uitkomstSAStijl = 'mud';
    } else if (rawSA.includes('4e') || rawSA.includes('vierde')) {
      uitkomstSAStijl = '4e-van-boven';
    }
  }

  let ahTegenKleur: AhTegenKleurStijl = c.ahTegenKleur ?? 'aas-van-ah';
  if (!c.ahTegenKleur) {
    if (rawKleur.includes('ah sec = heer') || rawKleur.includes('sec = heer')) {
      ahTegenKleur = 'heer-van-ah-sec';
    } else if (rawKleur.includes('heer van ah') || rawKleur.includes('heer uit ah')) {
      ahTegenKleur = 'heer-van-ah';
    } else {
      ahTegenKleur = 'aas-van-ah';
    }
  }

  let aanloopStijl: AanloopStijl = c.aanloopStijl ?? 'hoog-aan';
  if (!c.aanloopStijl) {
    if (rawAanloop.includes('oneven = aan') || rawAanloop.includes('oneven-aan') || rawAanloop.includes('oneven aan')) {
      aanloopStijl = 'oneven-aan';
    } else if (rawAanloop.includes('laag = aan') || rawAanloop.includes('laag-aan') || rawAanloop.includes('laag aan')) {
      aanloopStijl = 'laag-aan';
    } else if (rawAanloop.includes('schiedam')) {
      aanloopStijl = 'schiedams';
    } else {
      aanloopStijl = 'hoog-aan';
    }
  }

  let afwerpStijl: AfwerpStijl = c.afwerpStijl ?? 'hoog-aan';
  if (!c.afwerpStijl) {
    if (rawAfwerp.includes('schiedam')) {
      afwerpStijl = 'schiedams';
    } else if (rawAfwerp.includes('oneven = aan') || rawAfwerp.includes('oneven-aan') || rawAfwerp.includes('oneven aan')) {
      afwerpStijl = 'oneven-aan';
    } else if (rawAfwerp.includes('laag = aan') || rawAfwerp.includes('laag-aan')) {
      afwerpStijl = 'laag-aan';
    } else if (rawAfwerp.includes('lavinthal') && !rawAfwerp.includes('hoog = aan')) {
      afwerpStijl = 'lavinthal';
    } else {
      afwerpStijl = 'hoog-aan';
    }
  }

  let tellenStijl: TellenStijl = c.tellenStijl ?? 'hoog-even';
  if (!c.tellenStijl) {
    if (rawTellen.includes('laag = even') || rawTellen.includes('laag-even')) {
      tellenStijl = 'laag-even';
    } else {
      tellenStijl = 'hoog-even';
    }
  }

  const lavinthalBijAftroever: boolean =
    c.lavinthalBijAftroever !== undefined
      ? c.lavinthalBijAftroever
      : (rawAfwerp.includes('lavinthal') || rawTellen.includes('lavinthal'));

  const rawOpmerkingen = (c.opmerkingen ?? '').toLowerCase();
  const smithEcho: boolean | undefined =
    c.smithEcho !== undefined
      ? c.smithEcho
      : rawAanloop.includes('smith') ||
          rawAfwerp.includes('smith') ||
          rawTellen.includes('smith') ||
          rawOpmerkingen.includes('smith')
        ? true
        : undefined;

  const kleurTekstMap: Record<UitkomstKleurStijl, string> = {
    '1-3-5': '1e / 3e / 5e',
    '4e-van-boven': '4e van boven',
    'hoogste-kleintje-plaatje': 'Hoogste van serie / kleintje plaatje',
  };

  const ahTekstMap: Record<AhTegenKleurStijl, string> = {
    'aas-van-ah': 'Aas van AH',
    'heer-van-ah': 'Heer van AH',
    'heer-van-ah-sec': 'AH sec = Heer; anders Aas',
  };

  const saTekstMap: Record<UitkomstSAStijl, string> = {
    '4e-van-boven': '4e van boven',
    'kleintje-plaatje-2e-slecht': 'Kleintje plaatje, 2e van slechte kleuren',
    mud: 'MUD (Middle-Up-Down van 3 kleintjes)',
  };

  const aanloopTekstMap: Record<AanloopStijl, string> = {
    'hoog-aan': 'Hoog = aan, Laag = af',
    'laag-aan': 'Laag = aan, Hoog = af',
    'oneven-aan': 'Oneven = aan (3, 5, 7, 9), Even = af',
    schiedams: 'Schiedams (laag = aan)',
  };

  const afwerpTekstMap: Record<AfwerpStijl, string> = {
    'hoog-aan': 'Hoog = aan, Laag = af',
    'laag-aan': 'Laag = aan, Hoog = af',
    'oneven-aan': 'Oneven = aan (3, 5, 7, 9)',
    schiedams: 'Schiedams (kleurpreferentie)',
    lavinthal: 'Lavinthal (kleurpreferentie)',
  };

  const tellenTekstMap: Record<TellenStijl, string> = {
    'hoog-even': 'Hoog-laag = even aantal',
    'laag-even': 'Laag-hoog = even aantal',
  };

  const genereerUitkomstKleurTekst = () => {
    return `${kleurTekstMap[uitkomstKleurStijl]} (${ahTekstMap[ahTegenKleur]})`;
  };

  const genereerAfwerpTekst = () => {
    const basis = afwerpTekstMap[afwerpStijl];
    return lavinthalBijAftroever ? `${basis} (Lavinthal bij aftroever)` : basis;
  };

  const genereerTellenTekst = () => {
    const basis = tellenTekstMap[tellenStijl];
    return lavinthalBijAftroever ? `${basis} (Lavinthal bij aftroever)` : basis;
  };

  return {
    uitkomstTegenKleur: (!forceRegenerateText && c.uitkomstTegenKleur?.trim()) || genereerUitkomstKleurTekst(),
    uitkomstTegenSA: (!forceRegenerateText && c.uitkomstTegenSA?.trim()) || saTekstMap[uitkomstSAStijl],
    aanloopSignaal: (!forceRegenerateText && c.aanloopSignaal?.trim()) || aanloopTekstMap[aanloopStijl],
    afwerpSignaal: (!forceRegenerateText && c.afwerpSignaal?.trim()) || genereerAfwerpTekst(),
    tellenSignaal: (!forceRegenerateText && c.tellenSignaal?.trim()) || genereerTellenTekst(),
    opmerkingen: c.opmerkingen,
    uitkomstKleurStijl,
    uitkomstSAStijl,
    ahTegenKleur,
    aanloopStijl,
    afwerpStijl,
    tellenStijl,
    lavinthalBijAftroever,
    ...(smithEcho !== undefined ? { smithEcho } : {}),
  };
}

export type EngineSignalSystem = 'STANDARD_HIGH_LOW' | 'SCHIEDAMS_DISCARD';

/**
 * Sessie 228: Expliciete uitkomst- en tegenspeltabel (`uitkomsten` / `tegenspel`) per biedsysteem.
 */
export type SaUitkomstMethode = 'vierde-van-boven' | 'eerste-derde-vijfde';

export type TroefUitkomstMethode = 'eerste-derde-vijfde' | 'vierde-van-boven';

export type DrieKaartKleinUitkomst = 'laagste' | 'tweede-mud';

export type UitkomstAanAfSignaal = 'hoog-aan' | 'laag-aan';

export type UitkomstDistributieSignaal = 'hoog-laag-even' | 'laag-hoog-even' | 'laag-even';

export interface UitkomstCombinatieRegel {
  id: string;
  patroon: string;
  troefUitkomst: MeertaligeBiedTekst & { en: string; fr: string };
  saUitkomst: MeertaligeBiedTekst & { en: string; fr: string };
  toelichting?: MeertaligeBiedTekst & { en: string; fr: string };
}

export interface SysteemSignaleerAfspraken {
  aanAf: UitkomstAanAfSignaal;
  distributie: UitkomstDistributieSignaal;
}

export interface SysteemUitkomstenConfig {
  saUitkomst: SaUitkomstMethode;
  troefUitkomst: TroefUitkomstMethode;
  vermijdOnderAasInTroef: boolean;
  drieKaartKleinUitkomst?: DrieKaartKleinUitkomst;
  combinatieRegels: UitkomstCombinatieRegel[];
  signaleren: SysteemSignaleerAfspraken;
}

export const STANDAARD_UITKOMST_COMBINATIE_REGELS: UitkomstCombinatieRegel[] = [
  {
    id: 'ahx',
    patroon: 'AHx / AHxx',
    troefUitkomst: {
      nl: 'A (Aas van AH)',
      en: 'A (Ace from AK)',
      fr: 'A (As de AR)',
    },
    saUitkomst: {
      nl: 'H of 4e van boven',
      en: 'K or 4th best',
      fr: 'R ou 4e meilleure',
    },
    toelichting: {
      nl: 'Tegen troef altijd Aas voor directe controle en signaal van partner',
      en: 'Against trump always lead Ace to retain control and get partner attitude',
      fr: "À l'atout toujours l'As pour garder le contrôle et recevoir le signal du partenaire",
    },
  },
  {
    id: 'axxx-ab85',
    patroon: 'Axxx / AB85 / AVxx',
    troefUitkomst: {
      nl: 'Nooit onder Aas uitkomen (kies andere kleur of A)',
      en: 'Never under Ace (choose another suit or A)',
      fr: "Jamais sous l'As (choisir une autre couleur ou A)",
    },
    saUitkomst: {
      nl: '4e van boven (alleen in langste ongeboden kleur of partners kleur)',
      en: '4th best (only in longest unbid suit or partner suit)',
      fr: '4e meilleure (seulement dans la longue non nommée ou couleur du partenaire)',
    },
    toelichting: {
      nl: 'Geïsoleerd Aas zonder Heer: in troef strikt verboden om onder het Aas uit te komen',
      en: 'Isolated Ace without King: strictly forbidden to underlead Ace in a trump contract',
      fr: "As isolé sans Roi : strictement interdit de jouer sous l'As à l'atout",
    },
  },
  {
    id: 'hvbx',
    patroon: 'HVBx / HV10x / HVx',
    troefUitkomst: {
      nl: 'H (top van serie)',
      en: 'K (top of sequence)',
      fr: 'R (tête de séquence)',
    },
    saUitkomst: {
      nl: 'H (top van serie)',
      en: 'K (top of sequence)',
      fr: 'R (tête de séquence)',
    },
  },
  {
    id: 'vb10x',
    patroon: 'VB10x / VB9x',
    troefUitkomst: {
      nl: 'V (top van serie)',
      en: 'Q (top of sequence)',
      fr: 'D (tête de séquence)',
    },
    saUitkomst: {
      nl: 'V (top van serie)',
      en: 'Q (top of sequence)',
      fr: 'D (tête de séquence)',
    },
  },
  {
    id: 'b109x',
    patroon: 'B109x / B108x',
    troefUitkomst: {
      nl: 'B (top van serie)',
      en: 'J (top of sequence)',
      fr: 'V (tête de séquence)',
    },
    saUitkomst: {
      nl: 'B (top van serie)',
      en: 'J (top of sequence)',
      fr: 'V (tête de séquence)',
    },
  },
  {
    id: '1098x',
    patroon: '1098x / 109x',
    troefUitkomst: {
      nl: '10 (top van serie)',
      en: '10 (top of sequence)',
      fr: '10 (tête de séquence)',
    },
    saUitkomst: {
      nl: '10 (top van serie)',
      en: '10 (top of sequence)',
      fr: '10 (tête de séquence)',
    },
  },
  {
    id: 'xx',
    patroon: 'xx (doubleton)',
    troefUitkomst: {
      nl: 'Hoogste (x boven x)',
      en: 'Highest (top of doubleton)',
      fr: 'Plus haute (tête de doubleton)',
    },
    saUitkomst: {
      nl: 'Hoogste (x boven x)',
      en: 'Highest (top of doubleton)',
      fr: 'Plus haute (tête de doubleton)',
    },
  },
  {
    id: 'xxx',
    patroon: 'xxx (3-kaart klein)',
    troefUitkomst: {
      nl: 'Laagste (1e/3e/5e) of 2e (MUD)',
      en: 'Lowest (1st/3rd/5th) or 2nd (MUD)',
      fr: 'Plus petite (1re/3e/5e) ou 2e (MUD)',
    },
    saUitkomst: {
      nl: '2e van klein (of laagste)',
      en: '2nd from small (or lowest)',
      fr: '2e des petites (ou plus petite)',
    },
  },
];

export const STANDAARD_SYSTEEM_UITKOMSTEN: SysteemUitkomstenConfig = {
  saUitkomst: 'vierde-van-boven',
  troefUitkomst: 'eerste-derde-vijfde',
  vermijdOnderAasInTroef: true,
  drieKaartKleinUitkomst: 'laagste',
  combinatieRegels: STANDAARD_UITKOMST_COMBINATIE_REGELS,
  signaleren: {
    aanAf: 'hoog-aan',
    distributie: 'hoog-laag-even',
  },
};

export function normaliseerSysteemUitkomsten(
  config?: Partial<SysteemUitkomstenConfig> | null,
  legacyConfig?: Partial<UitkomenEnSignalerenConfig> | null
): SysteemUitkomstenConfig {
  const legacyNorm = legacyConfig ? normaliseerUitkomenEnSignaleren(legacyConfig) : undefined;

  const defaultSa: SaUitkomstMethode = 'vierde-van-boven';
  const defaultTroef: TroefUitkomstMethode =
    legacyNorm?.uitkomstKleurStijl === '4e-van-boven'
      ? 'vierde-van-boven'
      : 'eerste-derde-vijfde';
  const defaultAanAf: UitkomstAanAfSignaal =
    legacyNorm?.aanloopStijl === 'laag-aan' ||
    legacyNorm?.aanloopStijl === 'schiedams' ||
    legacyNorm?.afwerpStijl === 'laag-aan'
      ? 'laag-aan'
      : 'hoog-aan';
  const defaultDistributie: UitkomstDistributieSignaal =
    legacyNorm?.tellenStijl === 'laag-even' ? 'laag-hoog-even' : 'hoog-laag-even';
  const defaultDrieKlein: DrieKaartKleinUitkomst =
    legacyNorm?.uitkomstSAStijl === 'mud' ||
    legacyNorm?.uitkomstSAStijl === 'kleintje-plaatje-2e-slecht'
      ? 'tweede-mud'
      : 'laagste';

  const saUitkomst: SaUitkomstMethode =
    config?.saUitkomst === 'eerste-derde-vijfde' || config?.saUitkomst === 'vierde-van-boven'
      ? config.saUitkomst
      : defaultSa;

  const troefUitkomst: TroefUitkomstMethode =
    config?.troefUitkomst === 'vierde-van-boven' || config?.troefUitkomst === 'eerste-derde-vijfde'
      ? config.troefUitkomst
      : defaultTroef;

  const vermijdOnderAasInTroef =
    config?.vermijdOnderAasInTroef !== undefined ? Boolean(config.vermijdOnderAasInTroef) : true;

  const drieKaartKleinUitkomst: DrieKaartKleinUitkomst =
    config?.drieKaartKleinUitkomst === 'tweede-mud' || config?.drieKaartKleinUitkomst === 'laagste'
      ? config.drieKaartKleinUitkomst
      : defaultDrieKlein;

  const aanAf: UitkomstAanAfSignaal =
    config?.signaleren?.aanAf === 'laag-aan' || config?.signaleren?.aanAf === 'hoog-aan'
      ? config.signaleren.aanAf
      : defaultAanAf;

  const distributie: UitkomstDistributieSignaal =
    config?.signaleren?.distributie === 'laag-even' ||
    config?.signaleren?.distributie === 'laag-hoog-even' ||
    config?.signaleren?.distributie === 'hoog-laag-even'
      ? config.signaleren.distributie
      : defaultDistributie;

  const combinatieRegels =
    Array.isArray(config?.combinatieRegels) && config.combinatieRegels.length > 0
      ? config.combinatieRegels.map((r, idx) => {
          const fallbackRegel =
            STANDAARD_UITKOMST_COMBINATIE_REGELS.find((s) => s.id === r.id) ??
            STANDAARD_UITKOMST_COMBINATIE_REGELS[idx] ??
            STANDAARD_UITKOMST_COMBINATIE_REGELS[0];
          return {
            id: r.id || fallbackRegel.id,
            patroon: r.patroon || fallbackRegel.patroon,
            troefUitkomst: {
              nl: r.troefUitkomst?.nl || fallbackRegel.troefUitkomst.nl,
              en: r.troefUitkomst?.en || fallbackRegel.troefUitkomst.en,
              fr: r.troefUitkomst?.fr || fallbackRegel.troefUitkomst.fr,
            },
            saUitkomst: {
              nl: r.saUitkomst?.nl || fallbackRegel.saUitkomst.nl,
              en: r.saUitkomst?.en || fallbackRegel.saUitkomst.en,
              fr: r.saUitkomst?.fr || fallbackRegel.saUitkomst.fr,
            },
            ...(r.toelichting || fallbackRegel.toelichting
              ? {
                  toelichting: {
                    nl:
                      r.toelichting?.nl ||
                      fallbackRegel.toelichting?.nl ||
                      fallbackRegel.troefUitkomst.nl,
                    en:
                      r.toelichting?.en ||
                      fallbackRegel.toelichting?.en ||
                      fallbackRegel.troefUitkomst.en,
                    fr:
                      r.toelichting?.fr ||
                      fallbackRegel.toelichting?.fr ||
                      fallbackRegel.troefUitkomst.fr,
                  },
                }
              : {}),
          };
        })
      : STANDAARD_UITKOMST_COMBINATIE_REGELS.map((r) => ({
          ...r,
          troefUitkomst: { ...r.troefUitkomst },
          saUitkomst: { ...r.saUitkomst },
          ...(r.toelichting ? { toelichting: { ...r.toelichting } } : {}),
        }));

  return {
    saUitkomst,
    troefUitkomst,
    vermijdOnderAasInTroef,
    drieKaartKleinUitkomst,
    combinatieRegels,
    signaleren: {
      aanAf,
      distributie,
    },
  };
}

/**
 * Bepaalt het 2-waardige motor/UI-seinsysteem op basis van een modulair
 * UitkomenEnSignalerenConfig-profiel of SysteemUitkomstenConfig.
 */
export function bepaalSignalSystemUitConfig(
  config?: Partial<UitkomenEnSignalerenConfig> | null,
  fallback: EngineSignalSystem = 'STANDARD_HIGH_LOW',
  uitkomsten?: Partial<SysteemUitkomstenConfig> | null
): EngineSignalSystem {
  if (uitkomsten?.signaleren?.aanAf === 'laag-aan') {
    return 'SCHIEDAMS_DISCARD';
  }
  if (uitkomsten?.signaleren?.aanAf === 'hoog-aan') {
    return 'STANDARD_HIGH_LOW';
  }
  if (!config) return fallback;
  const n = normaliseerUitkomenEnSignaleren(config);
  if (
    n.aanloopStijl === 'schiedams' ||
    n.afwerpStijl === 'schiedams' ||
    n.aanloopStijl === 'laag-aan'
  ) {
    return 'SCHIEDAMS_DISCARD';
  }
  return 'STANDARD_HIGH_LOW';
}

export interface BiedSysteemMetadata {
  grondlegger?: string;
  jaar?: number;
  systeemFamilie?: string;
  licentie?: string;
  attributie?: {
    nl: string;
    en?: string;
    fr?: string;
  };
  [key: string]: unknown;
}

export interface BiedSysteem {
  id: string;
  naam: string;
  naamI18n?: MeertaligeBiedTekst;
  beschrijving?: BiedTekstVeld;
  attributie?: {
    nl: string;
    en?: string;
    fr?: string;
  };
  metadata?: BiedSysteemMetadata;
  versie?: string;
  auteur?: string;
  categorie?: string;
  secundair?: boolean;
  ingebouwd: boolean;
  bronSysteemId?: string;
  isStandaard?: boolean;
  isReadOnly?: boolean;
  schemaVersie?: number;
  laatstGewijzigd?: string;
  actieveFamilies: Record<string, boolean>;
  familieKeuzes?: Record<string, Record<string, string>>;
  disabledRuleIds?: string[];
  ruleOverrides?: Record<string, Partial<BiedRegel>>;
  customFamilies?: BiedFamilie[];
  customRegels?: BiedRegel[];
  customRules?: BiedRegel[];
  customConventions?: ConventionDefinition[];
  uitkomenEnSignaleren?: UitkomenEnSignalerenConfig;
  uitkomsten?: SysteemUitkomstenConfig;
  tegenspel?: SysteemUitkomstenConfig;
}

export type BiedSysteemProfiel = BiedSysteem;

export interface GecontroleerdeJsonRegel {
  regel: BiedRegel;
  status: 'MATCHED' | 'REJECTED';
  matched: boolean;
  score: number;
  rejectionReason?: string;
}

export interface BiedBeslissingResultaat {
  bod: string;
  gekozenRegel?: BiedRegel;
  kandidaatRegels: Array<{ regel: BiedRegel; score: number }>;
  gecontroleerdeRegels?: GecontroleerdeJsonRegel[];
  reden: string;
  trace?: unknown;
}

export interface ValidatieResultaat {
  isGeldig: boolean;
  fouten: string[];
  waarschuwingen: string[];
}
