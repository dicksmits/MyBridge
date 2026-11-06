import {
  BodType,
  Kleur as BiedKleur,
  type EnkeleBiedRegel,
  type ConventieFamilie,
} from '../../types/bidding';
import { Kleur as CardsKleur } from '../../types/cards';

/**
 * Sessie 55: Preëmptieve Blokboden op 3-hoogte (WBF Law 18A / Law 18E).
 *
 * Eigenschappen:
 * - 7-kaart in de geboden kleur
 * - Weinig punten buiten de kleur (ca. 6-10 HCP)
 * - Geen 4-kaart in een andere hoge kleur
 * - Obstructief doel: berooft de tegenstanders van biedruimte op 1- en 2-niveau
 */

export const PREEMPT_3_SCHOPPEN: EnkeleBiedRegel = {
  id: 'preempt_3s',
  naam: 'Preempt 3♠',
  beschrijving: 'Blokbod 3♠ met een 7-kaart schoppen en 6-10 HCP',
  prioriteit: 85,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: {
      [CardsKleur.Schoppen]: 7,
    },
    maxKleurlengtes: {
      [CardsKleur.Harten]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 3,
    kleur: BiedKleur.Schoppen,
  },
  uitleg: 'Preëmptieve opening 3♠ (7-kaart schoppen, 6-10 HCP)',
};

export const PREEMPT_3_HARTEN: EnkeleBiedRegel = {
  id: 'preempt_3h',
  naam: 'Preempt 3♥',
  beschrijving: 'Blokbod 3♥ met een 7-kaart harten en 6-10 HCP',
  prioriteit: 85,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: {
      [CardsKleur.Harten]: 7,
    },
    maxKleurlengtes: {
      [CardsKleur.Schoppen]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 3,
    kleur: BiedKleur.Harten,
  },
  uitleg: 'Preëmptieve opening 3♥ (7-kaart harten, 6-10 HCP)',
};

export const PREEMPT_3_RUITEN: EnkeleBiedRegel = {
  id: 'preempt_3d',
  naam: 'Preempt 3♦',
  beschrijving: 'Blokbod 3♦ met een 7-kaart ruiten en 6-10 HCP',
  prioriteit: 85,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: {
      [CardsKleur.Ruiten]: 7,
    },
    maxKleurlengtes: {
      [CardsKleur.Schoppen]: 3,
      [CardsKleur.Harten]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 3,
    kleur: BiedKleur.Ruiten,
  },
  uitleg: 'Preëmptieve opening 3♦ (7-kaart ruiten, 6-10 HCP)',
};

export const PREEMPT_3_KLAVEREN: EnkeleBiedRegel = {
  id: 'preempt_3c',
  naam: 'Preempt 3♣',
  beschrijving: 'Blokbod 3♣ met een 7-kaart klaveren en 6-10 HCP',
  prioriteit: 85,
  voorwaarden: {
    ronde: 'opening',
    minHcp: 6,
    maxHcp: 10,
    minKleurlengtes: {
      [CardsKleur.Klaveren]: 7,
    },
    maxKleurlengtes: {
      [CardsKleur.Schoppen]: 3,
      [CardsKleur.Harten]: 3,
    },
  },
  bod: {
    type: BodType.Bod,
    niveau: 3,
    kleur: BiedKleur.Klaveren,
  },
  uitleg: 'Preëmptieve opening 3♣ (7-kaart klaveren, 6-10 HCP)',
};

export const ALLE_PREEMPT_REGELS: EnkeleBiedRegel[] = [
  PREEMPT_3_SCHOPPEN,
  PREEMPT_3_HARTEN,
  PREEMPT_3_RUITEN,
  PREEMPT_3_KLAVEREN,
];

export const FAMILIE_PREEMPTS: ConventieFamilie = {
  id: 'preempts',
  naam: 'Preëmptieve Openingen (3-hoogte blokboden)',
  beschrijving: 'Preëmptieve openingen op 3-hoogte met een 7-kaart en ca. 6-10 HCP (obstructief bieden)',
  categorie: 'openingen',
  ingeschakeld: true,
  regels: ALLE_PREEMPT_REGELS,
};
