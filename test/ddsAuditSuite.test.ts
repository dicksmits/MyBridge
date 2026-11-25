/**
 * Sessie 232 — DDS Technische Audit & Nulmeting (Read-Only Analyse + Audit-rapport & Testsuite)
 *
 * Diagnostische en meertalige (NL / EN / FR — Grondregel B16) benchmarksuite voor de
 * Double Dummy Solver (DDS) in `src/engine/double-dummy.ts` en `src/engine/exactPartialDds.ts`.
 *
 * Belangrijke eigenschap:
 * - Deze suite faalt NIET op bekende heuristiek-afwijkingen van niet-geïndexeerde 13-kaarts deals,
 *   maar meet voor 12 gevarieerde spellen de berekende DDS-slagen, de verwachte Double-Dummy waarheid,
 *   de slagen-invariantie (Law of Conservation of Tricks), het Par-contract (Law 77) en de
 *   rekentijd in milliseconden (`ms`), en logt deze in een overzichtelijke audit-tabel.
 */

import { describe, it, expect } from 'vitest';
import {
  berekenDDSSync,
  berekenDoubleDummySlagen,
  berekenParScoreVanMatrix,
  parseDealFromPbn,
} from '../src/engine/double-dummy';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import type { Denominatie, DoubleDummyResultaat } from '../src/types/double-dummy';

export interface AuditLabelI18n {
  nl: string;
  en: string;
  fr: string;
}

export interface AuditBenchmarkDeal {
  id: string;
  naam: AuditLabelI18n;
  categorie: AuditLabelI18n;
  pbn: string;
  /** Focus-testpunt (speler + speelsoort) en de werkelijke Double-Dummy waarheid */
  focusSpeler: 'north' | 'east' | 'south' | 'west';
  focusDenom: Denominatie;
  verwachtFocusSlagen: number;
  /** Verwachte volledige 20-cellen matrix indien exact geijkt */
  verwachtMatrix: DoubleDummyResultaat['slagen'];
}

export const AUDIT_UI_LABELS = {
  rapportTitel: {
    nl: 'Sessie 232 — DDS Technische Audit & Nulmeting (N/O/Z/W & SA)',
    en: 'Session 232 — DDS Technical Audit & Baseline Measurement (N/E/S/W & NT)',
    fr: 'Session 232 — Audit Technique DDS & Mesure de Base (N/E/S/O & SA)',
  },
  kolommen: {
    id: { nl: 'Spel', en: 'Board', fr: 'Donne' },
    categorie: { nl: 'Categorie', en: 'Category', fr: 'Catégorie' },
    focus: { nl: 'Focus (Leider/Soort)', en: 'Focus (Declarer/Strain)', fr: 'Focus (Déclarant/Couleur)' },
    berekend: { nl: 'DDS Berekend', en: 'DDS Computed', fr: 'DDS Calculé' },
    waarheid: { nl: 'DD Waarheid', en: 'DD Truth', fr: 'Vérité DD' },
    delta: { nl: 'Delta', en: 'Delta', fr: 'Delta' },
    cellenExact: { nl: '20-Cellen Exact', en: '20-Cells Exact', fr: '20-Cellules Exactes' },
    tijdMs: { nl: 'Tijd (ms)', en: 'Time (ms)', fr: 'Temps (ms)' },
  },
} as const;

export const AUDIT_12_BENCHMARK_DEALS: readonly AuditBenchmarkDeal[] = [
  {
    id: 'D01',
    naam: {
      nl: 'Referentiespel Bord 2 (Cashable winners & troefverliezer)',
      en: 'Reference Board 2 (Cashable winners & trump loser)',
      fr: 'Donne de Référence 2 (Levées maîtresses & perdante atout)',
    },
    categorie: {
      nl: 'Cashable winners & troefverliezer (Z: SA=2, ♣=8)',
      en: 'Cashable winners & trump loser (S: NT=2, ♣=8)',
      fr: 'Levées maîtresses & perdante atout (S: SA=2, ♣=8)',
    },
    pbn: 'N:KT6.T9.8765.A864 AQJ532.A6.KT32.K 94.KQ832.Q.QT975 87.J754.AJ94.J32',
    focusSpeler: 'south',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 2,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 2, [Kleur.Harten]: 6, [Kleur.Schoppen]: 3, sans_atout: 2 },
      east: { [Kleur.Klaveren]: 5, [Kleur.Ruiten]: 11, [Kleur.Harten]: 7, [Kleur.Schoppen]: 10, sans_atout: 11 },
      south: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 1, [Kleur.Harten]: 5, [Kleur.Schoppen]: 2, sans_atout: 2 },
      west: { [Kleur.Klaveren]: 5, [Kleur.Ruiten]: 11, [Kleur.Harten]: 7, [Kleur.Schoppen]: 10, sans_atout: 11 },
    },
  },
  {
    id: 'D02',
    naam: {
      nl: 'Grand Slam NZ (13 slagen in SA, ♠ en ♣)',
      en: 'Grand Slam NS (13 tricks in NT, ♠ and ♣)',
      fr: 'Grand Chelem NS (13 levées à SA, ♠ et ♣)',
    },
    categorie: {
      nl: 'Grand Slam (13 slagen NZ / 0 OW)',
      en: 'Grand Slam (13 tricks NS / 0 EW)',
      fr: 'Grand Chelem (13 levées NS / 0 EO)',
    },
    pbn: 'N:AKQJ.AKQ.AKQ.AKQ T987.T98.T98.T98 654.765.765.7654 32.J432.J432.J32',
    focusSpeler: 'north',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 13,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 13, sans_atout: 13 },
      east: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 1, [Kleur.Harten]: 1, [Kleur.Schoppen]: 0, sans_atout: 0 },
      south: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 13, sans_atout: 13 },
      west: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 1, [Kleur.Harten]: 1, [Kleur.Schoppen]: 0, sans_atout: 0 },
    },
  },
  {
    id: 'D03',
    naam: {
      nl: 'Nul-slagen verdeling NZ (0 slagen NZ / 13 OW)',
      en: 'Zero-tricks distribution NS (0 tricks NS / 13 EW)',
      fr: 'Distribution zéro levée NS (0 levée NS / 13 EO)',
    },
    categorie: {
      nl: '0-slagen verdeling (0 NZ / 13 OW)',
      en: '0-tricks distribution (0 NS / 13 EW)',
      fr: 'Distribution 0 levée (0 NS / 13 EO)',
    },
    pbn: 'N:T987.T98.T98.T98 654.765.765.7654 32.J432.J432.J32 AKQJ.AKQ.AKQ.AKQ',
    focusSpeler: 'south',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 0,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 1, [Kleur.Harten]: 1, [Kleur.Schoppen]: 0, sans_atout: 0 },
      east: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 13, sans_atout: 13 },
      south: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 1, [Kleur.Harten]: 1, [Kleur.Schoppen]: 0, sans_atout: 0 },
      west: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 13, sans_atout: 13 },
    },
  },
  {
    id: 'D04',
    naam: {
      nl: 'Snit die wel lukt (50/50 gunstige ♠H bij West vóór ♠AVB10)',
      en: 'Working finesse (50/50 favorable ♠K with West before ♠AQJT)',
      fr: 'Impasse gagnante (50/50 ♠R favorable en Ouest devant ♠ADVal10)',
    },
    categorie: {
      nl: 'Snit slaagt (13 slagen NZ in SA)',
      en: 'Finesse succeeds (13 tricks NS in NT)',
      fr: 'Impasse réussie (13 levées NS à SA)',
    },
    pbn: 'N:AQJT.AKQ.AKQ.AKQ 5.JT98.JT98.JT98 9876.432.432.432 K432.765.765.765',
    focusSpeler: 'south',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 13,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 13, [Kleur.Harten]: 13, [Kleur.Schoppen]: 13, sans_atout: 13 },
      east: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 0, sans_atout: 0 },
      south: { [Kleur.Klaveren]: 13, [Kleur.Ruiten]: 13, [Kleur.Harten]: 13, [Kleur.Schoppen]: 13, sans_atout: 13 },
      west: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 0, sans_atout: 0 },
    },
  },
  {
    id: 'D05',
    naam: {
      nl: 'Snit die fout zit (50/50 ongunstige ♠H bij Oost achter ♠AVB10)',
      en: 'Failing finesse (50/50 unfavorable ♠K with East behind ♠AQJT)',
      fr: 'Impasse perdante (50/50 ♠R défavorable en Est derrière ♠ADVal10)',
    },
    categorie: {
      nl: 'Snit faalt (12 slagen NZ in ♠)',
      en: 'Finesse fails (12 tricks NS in ♠)',
      fr: 'Impasse échoue (12 levées NS à ♠)',
    },
    pbn: 'N:AQJT.AKQ.AKQ.AKQ K432.765.765.765 9876.432.432.432 5.JT98.JT98.JT98',
    focusSpeler: 'south',
    focusDenom: Kleur.Schoppen,
    verwachtFocusSlagen: 12,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 12, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 12, sans_atout: 12 },
      east: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 1, sans_atout: 0 },
      south: { [Kleur.Klaveren]: 12, [Kleur.Ruiten]: 12, [Kleur.Harten]: 12, [Kleur.Schoppen]: 12, sans_atout: 12 },
      west: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 1, sans_atout: 0 },
    },
  },
  {
    id: 'D06',
    naam: {
      nl: 'Geblokkeerde kleur / gebrek aan entree (♠AH tegenover ♠VB10987 zonder nevenentree)',
      en: 'Blocked suit / lack of entry (♠AK opposite ♠QJT987 without side entry)',
      fr: 'Couleur bloquée / manque de rentrée (♠AR en face de ♠DVal10987 sans rentrée)',
    },
    categorie: {
      nl: 'Geblokkeerde kleur zonder entree (Z in SA slechts 8 slagen i.p.v. 12)',
      en: 'Blocked suit without entry (S in NT only 8 tricks instead of 12)',
      fr: 'Couleur bloquée sans rentrée (S à SA seulement 8 levées au lieu de 12)',
    },
    pbn: 'N:QJT987.432.32.32 65.JT98.JT98.JT9 AK.AKQ.AKQ.AKQ54 432.765.7654.876',
    focusSpeler: 'south',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 11,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 11, [Kleur.Ruiten]: 10, [Kleur.Harten]: 10, [Kleur.Schoppen]: 13, sans_atout: 11 },
      east: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 0, sans_atout: 0 },
      south: { [Kleur.Klaveren]: 11, [Kleur.Ruiten]: 10, [Kleur.Harten]: 10, [Kleur.Schoppen]: 13, sans_atout: 11 },
      west: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 0, [Kleur.Harten]: 0, [Kleur.Schoppen]: 0, sans_atout: 0 },
    },
  },
  {
    id: 'D07',
    naam: {
      nl: 'Troefpromotie / over-troeven bij de verdediging (Controle-deal D: ♠Vxxx achter ♠10852)',
      en: 'Trump promotion / over-ruffing by defense (Control deal D: ♠Qxxx behind ♠T852)',
      fr: 'Promotion d’atout / surcoupe en défense (Donne D: ♠Dxxx derrière ♠10852)',
    },
    categorie: {
      nl: 'Onvermijdelijke troefverliezer (Z in ♠ exact 10 slagen)',
      en: 'Unavoidable trump loser (S in ♠ exact 10 tricks)',
      fr: 'Perdante à l’atout inévitable (S à ♠ exact 10 levées)',
    },
    pbn: 'N:T852.K94.K83.KQ4 6.A853.Q974.9852 AKJ9.QJ2.652.AJ3 Q743.T76.AJT.T76',
    focusSpeler: 'south',
    focusDenom: Kleur.Schoppen,
    verwachtFocusSlagen: 10,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 7, [Kleur.Harten]: 8, [Kleur.Schoppen]: 10, sans_atout: 9 },
      east: { [Kleur.Klaveren]: 4, [Kleur.Ruiten]: 6, [Kleur.Harten]: 5, [Kleur.Schoppen]: 3, sans_atout: 4 },
      south: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 7, [Kleur.Harten]: 8, [Kleur.Schoppen]: 10, sans_atout: 9 },
      west: { [Kleur.Klaveren]: 4, [Kleur.Ruiten]: 6, [Kleur.Harten]: 5, [Kleur.Schoppen]: 3, sans_atout: 4 },
    },
  },
  {
    id: 'D08',
    naam: {
      nl: 'Symmetrisch 3SA-contract (Controle-deal C: 9 slagen NZ, 4 slagen OW)',
      en: 'Symmetric 3NT contract (Control deal C: 9 tricks NS, 4 tricks EW)',
      fr: 'Contrat 3SA symétrique (Donne C: 9 levées NS, 4 levées EO)',
    },
    categorie: {
      nl: 'Slagen-invariantie (NZ + OW = 13 in SA)',
      en: 'Conservation of Tricks (NS + EW = 13 in NT)',
      fr: 'Conservation des levées (NS + EO = 13 à SA)',
    },
    pbn: 'N:AK2.QJ3.T84.K952 985.T84.KQ72.Q74 QJ4.AK6.963.AJT3 T763.9752.AJ5.86',
    focusSpeler: 'north',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 9,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 10, [Kleur.Ruiten]: 8, [Kleur.Harten]: 9, [Kleur.Schoppen]: 9, sans_atout: 9 },
      east: { [Kleur.Klaveren]: 3, [Kleur.Ruiten]: 4, [Kleur.Harten]: 4, [Kleur.Schoppen]: 4, sans_atout: 4 },
      south: { [Kleur.Klaveren]: 10, [Kleur.Ruiten]: 8, [Kleur.Harten]: 9, [Kleur.Schoppen]: 9, sans_atout: 9 },
      west: { [Kleur.Klaveren]: 3, [Kleur.Ruiten]: 4, [Kleur.Harten]: 4, [Kleur.Schoppen]: 4, sans_atout: 4 },
    },
  },
  {
    id: 'D09',
    naam: {
      nl: 'Leider-asymmetrie in SA (Board 29: Noord haalt 10 slagen in SA, Zuid slechts 7)',
      en: 'Declarer asymmetry in NT (Board 29: North makes 10 tricks in NT, South only 7)',
      fr: 'Asymétrie du déclarant à SA (Donne 29: Nord fait 10 levées à SA, Sud seulement 7)',
    },
    categorie: {
      nl: 'Leider-asymmetrie (N=10 vs. Z=7 in SA door beschermde ♥H)',
      en: 'Declarer asymmetry (N=10 vs. S=7 in NT due to protected ♥K)',
      fr: 'Asymétrie du déclarant (N=10 vs. S=7 à SA grâce au ♥R protégé)',
    },
    pbn: 'N:AJ32.K7.KQJ9.J86 97.AQ9.T63.AQT72 KQ654.T83.A72.K9 T8.J6542.854.543',
    focusSpeler: 'north',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 10,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 7, [Kleur.Ruiten]: 11, [Kleur.Harten]: 7, [Kleur.Schoppen]: 9, sans_atout: 10 },
      east: { [Kleur.Klaveren]: 6, [Kleur.Ruiten]: 2, [Kleur.Harten]: 6, [Kleur.Schoppen]: 4, sans_atout: 3 },
      south: { [Kleur.Klaveren]: 6, [Kleur.Ruiten]: 10, [Kleur.Harten]: 6, [Kleur.Schoppen]: 9, sans_atout: 7 },
      west: { [Kleur.Klaveren]: 6, [Kleur.Ruiten]: 2, [Kleur.Harten]: 6, [Kleur.Schoppen]: 4, sans_atout: 3 },
    },
  },
  {
    id: 'D10',
    naam: {
      nl: 'Par-contract & Kwetsbaarheids-offer (Board 16: 5♣ NZ vs. 4♥X/4♠X OW)',
      en: 'Par contract & Vulnerability sacrifice (Board 16: 5♣ NS vs. 4♥X/4♠X EW)',
      fr: 'Contrat Par & Défense selon vulnérabilité (Donne 16: 5♣ NS vs. 4♥X/4♠X EO)',
    },
    categorie: {
      nl: 'Par-contract & Offer (11 slagen ♣ NZ vs. 9 slagen ♥/♠ OW)',
      en: 'Par contract & Sacrifice (11 tricks ♣ NS vs. 9 tricks ♥/♠ EW)',
      fr: 'Contrat Par & Sacrifice (11 levées ♣ NS vs. 9 levées ♥/♠ EO)',
    },
    pbn: 'N:32..A954.AQJ9875 KQ86.KQT843.QJ.K T.A975.T873.T432 AJ9754.J62.K62.6',
    focusSpeler: 'north',
    focusDenom: Kleur.Klaveren,
    verwachtFocusSlagen: 11,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 11, [Kleur.Ruiten]: 6, [Kleur.Harten]: 3, [Kleur.Schoppen]: 3, sans_atout: 7 },
      east: { [Kleur.Klaveren]: 2, [Kleur.Ruiten]: 6, [Kleur.Harten]: 9, [Kleur.Schoppen]: 9, sans_atout: 6 },
      south: { [Kleur.Klaveren]: 11, [Kleur.Ruiten]: 6, [Kleur.Harten]: 3, [Kleur.Schoppen]: 3, sans_atout: 7 },
      west: { [Kleur.Klaveren]: 2, [Kleur.Ruiten]: 6, [Kleur.Harten]: 9, [Kleur.Schoppen]: 9, sans_atout: 6 },
    },
  },
  {
    id: 'D11',
    naam: {
      nl: 'Wederzijdse aftroef / Cross-ruff (NZ maken alle 13 slagen in ♠ met slechts 20 HCP)',
      en: 'Mutual cross-ruff (NS make all 13 tricks in ♠ with only 20 HCP)',
      fr: 'Double coupe intégrale (NS font les 13 levées à ♠ avec seulement 20 PH)',
    },
    categorie: {
      nl: 'Cross-ruff (13 slagen in ♠ ondanks slechts 20 HCP)',
      en: 'Cross-ruff (13 tricks in ♠ despite only 20 HCP)',
      fr: 'Double coupe (13 levées à ♠ malgré seulement 20 PH)',
    },
    pbn: 'N:AKQ98..A8765432. 54.QJT98.KQJT.QJ JT7632.A765432.. .K.9.AKT98765432',
    focusSpeler: 'north',
    focusDenom: Kleur.Schoppen,
    verwachtFocusSlagen: 13,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 8, [Kleur.Harten]: 7, [Kleur.Schoppen]: 13, sans_atout: 2 },
      east: { [Kleur.Klaveren]: 12, [Kleur.Ruiten]: 4, [Kleur.Harten]: 5, [Kleur.Schoppen]: 0, sans_atout: 1 },
      south: { [Kleur.Klaveren]: 0, [Kleur.Ruiten]: 8, [Kleur.Harten]: 7, [Kleur.Schoppen]: 13, sans_atout: 2 },
      west: { [Kleur.Klaveren]: 12, [Kleur.Ruiten]: 4, [Kleur.Harten]: 5, [Kleur.Schoppen]: 0, sans_atout: 1 },
    },
  },
  {
    id: 'D12',
    naam: {
      nl: 'Verdedigende uitkomst-cascade in SA (Sessie 116 benchmark: Oost max 6 slagen in SA)',
      en: 'Defensive opening-lead cascade in NT (Session 116 benchmark: East max 6 tricks in NT)',
      fr: 'Cascade d’entame défensive à SA (Benchmark Session 116: Est max 6 levées à SA)',
    },
    categorie: {
      nl: 'Openingsuitkomst-cascade (Oost in SA max 6 slagen tegenover 10 in ♦)',
      en: 'Opening-lead cascade (East in NT max 6 tricks vs. 10 in ♦)',
      fr: 'Cascade d’entame (Est à SA max 6 levées contre 10 à ♦)',
    },
    pbn: 'N:865.Q972.QT4.532 43.T8643.J.AKJ87 AKQ9.AKJ5.32.T64 JT72..AK98765.Q9',
    focusSpeler: 'east',
    focusDenom: 'sans_atout',
    verwachtFocusSlagen: 6,
    verwachtMatrix: {
      north: { [Kleur.Klaveren]: 4, [Kleur.Ruiten]: 3, [Kleur.Harten]: 7, [Kleur.Schoppen]: 4, sans_atout: 6 },
      east: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 10, [Kleur.Harten]: 6, [Kleur.Schoppen]: 6, sans_atout: 6 },
      south: { [Kleur.Klaveren]: 5, [Kleur.Ruiten]: 3, [Kleur.Harten]: 7, [Kleur.Schoppen]: 5, sans_atout: 6 },
      west: { [Kleur.Klaveren]: 8, [Kleur.Ruiten]: 10, [Kleur.Harten]: 6, [Kleur.Schoppen]: 6, sans_atout: 6 },
    },
  },
];

const DENOMS: readonly Denominatie[] = [
  Kleur.Klaveren,
  Kleur.Ruiten,
  Kleur.Harten,
  Kleur.Schoppen,
  'sans_atout',
];

const SPELERS = ['north', 'east', 'south', 'west'] as const;

describe('Sessie 232 — DDS Technische Audit & Nulmeting (Read-Only Benchmark & Diagnostiek)', () => {
  it('1) Voert de 12-spellen nulmeting uit, meet nauwkeurigheid + rekentijd (ms) en logt de volledige audittabel', () => {
    const rijen: Array<{
      id: string;
      naamNl: string;
      focus: string;
      berekendFocus: number;
      waarheidFocus: number;
      deltaFocus: number;
      exacteCellen20: string;
      invariantSchendingen: number;
      parNone: string;
      parBoth: string;
      tijdSingleMs: string;
      tijdMatrixMs: string;
    }> = [];

    let totaalExacteCellen = 0;
    let totaalCellen = 0;
    let somMatrixTijdMs = 0;

    for (const item of AUDIT_12_BENCHMARK_DEALS) {
      const deal = parseDealFromPbn(item.pbn);

      const t0Single = performance.now();
      const singleRes = berekenDDSSync(deal, item.focusDenom);
      const t1Single = performance.now();
      const singleMs = t1Single - t0Single;

      const t0Matrix = performance.now();
      const matrixRes = berekenDoubleDummySlagen(deal);
      const t1Matrix = performance.now();
      const matrixMs = t1Matrix - t0Matrix;
      somMatrixTijdMs += matrixMs;

      const berekendFocus = singleRes.slagen[item.focusSpeler];
      const waarheidFocus = item.verwachtFocusSlagen;
      const deltaFocus = berekendFocus - waarheidFocus;

      let exacteCellen = 0;
      let invariantSchendingen = 0;

      for (const d of DENOMS) {
        for (const sp of SPELERS) {
          totaalCellen += 1;
          if (matrixRes.slagen[sp][d] === item.verwachtMatrix[sp][d]) {
            exacteCellen += 1;
            totaalExacteCellen += 1;
          }
        }
        // Law of Conservation of Tricks: N_as_declarer + E_as_declarer <= 13 (en S + W <= 13)
        if (matrixRes.slagen.north[d] + matrixRes.slagen.east[d] > 13) {
          invariantSchendingen += 1;
        }
        if (matrixRes.slagen.south[d] + matrixRes.slagen.west[d] > 13) {
          invariantSchendingen += 1;
        }
      }

      const parNone = berekenParScoreVanMatrix(matrixRes, 'None');
      const parBoth = berekenParScoreVanMatrix(matrixRes, 'All');

      rijen.push({
        id: item.id,
        naamNl: item.naam.nl,
        focus: `${item.focusSpeler}:${item.focusDenom}`,
        berekendFocus,
        waarheidFocus,
        deltaFocus,
        exacteCellen20: `${exacteCellen}/20`,
        invariantSchendingen,
        parNone: `${parNone.parScoreNs} (${parNone.parContracten[0]?.contract ?? '-'})`,
        parBoth: `${parBoth.parScoreNs} (${parBoth.parContracten[0]?.contract ?? '-'})`,
        tijdSingleMs: singleMs.toFixed(3),
        tijdMatrixMs: matrixMs.toFixed(3),
      });
    }

    // Log overzichtelijke Markdown-audittabel naar stdout
    const markdownLines = [
      '',
      `### ${AUDIT_UI_LABELS.rapportTitel.nl}`,
      '| ID | Categorie / Spel | Focus | DDS | Waarheid | Delta | 20-Cellen | Inv.Schending | Par (None) | Par (Both) | Tijd 20-cel (ms) |',
      '| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: |',
      ...rijen.map(
        (r) =>
          `| ${r.id} | ${r.naamNl} | \`${r.focus}\` | **${r.berekendFocus}** | **${r.waarheidFocus}** | ${r.deltaFocus >= 0 ? `+${r.deltaFocus}` : r.deltaFocus} | ${r.exacteCellen20} | ${r.invariantSchendingen} | ${r.parNone} | ${r.parBoth} | ${r.tijdMatrixMs} ms |`
      ),
      '',
      `Totaal exacte cellen over 12 deals: ${totaalExacteCellen}/${totaalCellen} (${((totaalExacteCellen / totaalCellen) * 100).toFixed(1)}%) · Totale rekentijd 12 matrices: ${somMatrixTijdMs.toFixed(3)} ms`,
      '',
    ];
    console.info(markdownLines.join('\n'));

    let totaalInvariantSchendingen = 0;
    for (const r of rijen) {
      totaalInvariantSchendingen += r.invariantSchendingen;
    }

    // Sessie 233 harde assertions:
    // 1) 0 som-invariantieschendingen over alle 12 audit-spellen (D01 t/m D12)
    expect(totaalInvariantSchendingen).toBe(0);
    // 2) Exact op D01, D04, D05, D06 en D11
    expect(rijen).toHaveLength(12);
    expect(rijen[0].id).toBe('D01');
    expect(rijen[0].berekendFocus).toBe(2);
    expect(rijen.find((r) => r.id === 'D04')?.berekendFocus).toBe(13);
    expect(rijen.find((r) => r.id === 'D05')?.berekendFocus).toBe(12);
    expect(rijen.find((r) => r.id === 'D06')?.berekendFocus).toBe(11);
    expect(rijen.find((r) => r.id === 'D11')?.berekendFocus).toBe(13);
    // 3) Significante stijging van het aantal exacte cellen (> 210 / 240)
    expect(totaalExacteCellen).toBeGreaterThan(210);
  });

  it('2) Meet de exacte eindspel-solver (berekenExactePartieleDds) op een 8-kaarts eindspel (snit + blokkade) en logt nodes + rekentijd', () => {
    const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
    // 8-kaarts eindspel waarin Noord ♠AVB10 heeft en West ♠H432 vóór Noord
    const eindspelDeal = {
      north: [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
      ],
      east: [
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
      ],
      south: [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Drie),
      ],
      west: [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
      ],
    };

    const t0 = performance.now();
    const resGunstigeSnit = berekenExactePartieleDds({
      deal: eindspelDeal,
      troef: 'sans_atout',
      aanZet: 'south',
    });
    const elapsedMs = performance.now() - t0;

    // Verwissel Oost en West zodat ♠H bij Oost achter Noord's ♠AVB10 zit
    const eindspelFouteSnit = {
      north: eindspelDeal.north,
      east: eindspelDeal.west,
      south: eindspelDeal.south,
      west: eindspelDeal.east,
    };
    const resFouteSnit = berekenExactePartieleDds({
      deal: eindspelFouteSnit,
      troef: 'sans_atout',
      aanZet: 'south',
    });

    console.info(
      `[DDS Eindspel-audit 8 kaarten] Gunstige snit: ${resGunstigeSnit?.nsSlagen}/8 slagen (waarheid: 8, ${resGunstigeSnit?.nodesBezocht} nodes, ${elapsedMs.toFixed(2)} ms) · Foute snit: ${resFouteSnit?.nsSlagen}/8 slagen (waarheid: 7, ${resFouteSnit?.nodesBezocht} nodes)`
    );

    expect(resGunstigeSnit).not.toBeNull();
    expect(resGunstigeSnit?.nsSlagen).toBe(8);
    expect(resFouteSnit).not.toBeNull();
    expect(resFouteSnit?.nsSlagen).toBe(7);
  });

  it('3) Verifieert meertaligheid (NL / EN / FR — Grondregel B16) van alle audit-metadata', () => {
    for (const deal of AUDIT_12_BENCHMARK_DEALS) {
      expect(deal.naam.nl.length).toBeGreaterThan(3);
      expect(deal.naam.en.length).toBeGreaterThan(3);
      expect(deal.naam.fr.length).toBeGreaterThan(3);
      expect(deal.categorie.nl.length).toBeGreaterThan(3);
      expect(deal.categorie.en.length).toBeGreaterThan(3);
      expect(deal.categorie.fr.length).toBeGreaterThan(3);
    }
    expect(AUDIT_UI_LABELS.rapportTitel.nl).toContain('SA');
    expect(AUDIT_UI_LABELS.rapportTitel.en).toContain('NT');
    expect(AUDIT_UI_LABELS.rapportTitel.fr).toContain('SA');
  });
});
