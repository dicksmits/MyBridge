/**
 * Fase 2: Strikte TypeScript/JSON-datamodel voor de 4-laags biedarchitectuur van MyBridge.
 * - Niveau 1: BiedRegel (Atomair)
 * - Niveau 2: BiedFamilie (Groepering)
 * - Niveau 3: BiedSysteem (Systeemconfiguratie)
 * - Condities: BiedConditie (Dekking voor HCP, totaalPunten, verdeling, kleurLengte, honourKwaliteit, biedverloopPatroon, kwetsbaarheid, positie, allOf, anyOf, not).
 */

import { Kleur } from '../types/cards';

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
  naam: string;
  beschrijving?: string;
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
  label: string;
  keuzes: string[];
  standaard: string;
}

export interface BiedFamilie {
  id: string;
  naam: string;
  beschrijving?: string;
  categorie?: string;
  standaardActief: boolean;
  opties?: Record<string, BiedFamilieOptie>;
}

export interface BiedSysteem {
  id: string;
  naam: string;
  beschrijving?: string;
  versie?: string;
  auteur?: string;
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
  customRegels?: BiedRegel[];
  customRules?: BiedRegel[];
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
