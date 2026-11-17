/**
 * Fase 2: Strikte TypeScript/JSON-datamodel voor de 4-laags biedarchitectuur van MyBridge.
 * - Niveau 1: BiedRegel (Atomair)
 * - Niveau 2: BiedFamilie (Groepering)
 * - Niveau 3: BiedSysteem (Systeemconfiguratie)
 * - Condities: BiedConditie (Dekking voor HCP, totaalPunten, verdeling, kleurLengte, honourKwaliteit, biedverloopPatroon, kwetsbaarheid, positie, allOf, anyOf, not).
 */

import { Kleur } from '../types/cards';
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

export interface BiedConditie {
  hcp?: BereikConditie;
  totaalPunten?: BereikConditie;
  zarPunten?: BereikConditie;
  aantalAzen?: BereikConditie;
  aantalHeren?: BereikConditie;
  keycards?: BereikConditie;
  heeftTroefHeer?: boolean;
  heeftTroefVrouw?: boolean;
  speelslagen?: BereikConditie;
  verliezers?: BereikConditie;
  familieOptie?: Record<string, string>;
  verdeling?: string[]; // Bijv. ["4333", "4432", "5332"] of "gebalanceerd" / "ongebalanceerd"
  kleurLengte?: Partial<Record<Kleur | string, BereikConditie>>;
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

export interface UitkomenEnSignalerenConfig {
  uitkomstTegenKleur: string;
  uitkomstTegenSA: string;
  aanloopSignaal: string;
  afwerpSignaal: string;
  tellenSignaal: string;
  opmerkingen?: string;
}

export interface BiedSysteem {
  id: string;
  naam: string;
  naamI18n?: MeertaligeBiedTekst;
  beschrijving?: BiedTekstVeld;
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
  uitkomenEnSignaleren?: UitkomenEnSignalerenConfig;
}

export type BiedSysteemProfiel = BiedSysteem;

export interface BiedBeslissingResultaat {
  bod: string;
  gekozenRegel?: BiedRegel;
  kandidaatRegels: Array<{ regel: BiedRegel; score: number }>;
  reden: string;
  trace?: unknown;
}

export interface ValidatieResultaat {
  isGeldig: boolean;
  fouten: string[];
  waarschuwingen: string[];
}
