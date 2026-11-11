/**
 * Sessie 68 — Modulaire Conventie: Het Informatiedoublet & Response Tree (WBF Law 18B & Law 40).
 *
 * Bevat:
 * - Triggerdetectie voor het informatiedoublet (appliesTo).
 * - Response Tree voor de partner van de doubler:
 *   - Zwak (0–8 HCP): langste ongeboden kleur op het laagste niveau.
 *   - Constructief / Inviterend (9–11 HCP): sprongbod in langste kleur of SA met stopper.
 *   - Sterk (12+ HCP): direct manchebod (4♥/4♠ of 3SA met stopper).
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type ConventieFamilie,
  type EnkeleBiedRegel,
} from '../../types/bidding';
import {
  Kleur as CardsKleur,
  Rang,
  type Hand,
  type Kaart,
} from '../../types/cards';
import {
  berekenHcp,
  berekenKleurlengtes,
  evaluerenHand,
} from '../evaluator';
import {
  type ModulaireConventie,
} from './conventionTypes';

const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | undefined> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

const CARDS_NAAR_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

const KLEUR_RANG: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

/**
 * Controleert of de hand een stopper bezit in de opgegeven kleur van de tegenstander.
 *
 * Conforme bridge-criteria voor dekking / stopper:
 * - Aas: zekere stopper (A, Ax, Axx, ...)
 * - Heer: beschermde stopper bij lengte >= 2 (Kx, Kxx, ...)
 * - Vrouw: beschermde stopper bij lengte >= 3 (Qxx, Qxxx, ...) of Q10x
 * - Boer: met T10xx
 */
export function heeftStopperInKleur(hand: readonly Kaart[], kleur: CardsKleur): boolean {
  const inKleur = hand.filter((k) => k.kleur === kleur);
  const lengte = inKleur.length;
  if (lengte === 0) return false;

  const heeftAas = inKleur.some((k) => k.rang === Rang.Aas);
  if (heeftAas) return true;

  const heeftHeer = inKleur.some((k) => k.rang === Rang.Heer);
  if (heeftHeer && lengte >= 2) return true;

  const heeftVrouw = inKleur.some((k) => k.rang === Rang.Vrouw);
  const heeftTien = inKleur.some((k) => k.rang === Rang.Tien);
  if (heeftVrouw && (lengte >= 3 || (lengte >= 2 && heeftTien))) return true;

  return false;
}

/**
 * Vindt het openingsbod van de tegenstander dat door partner gedoubleerd werd.
 */
export function vindGedoubleerdeKleur(context: BiedContext): {
  kleur: BiedKleur;
  cardsKleur: CardsKleur;
  niveau: number;
} | null {
  // Controleer context.biedverloop
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 2) return null;

  // Zoek de laatste double van partner
  let doubleIndex = -1;
  for (let i = verloop.length - 1; i >= 0; i--) {
    const call = verloop[i];
    if (call.type === BodType.Double) {
      doubleIndex = i;
      break;
    }
  }

  if (doubleIndex === -1) return null;

  // Het bod direct voorafgaand aan de double moet het bod van de tegenstander zijn
  for (let i = doubleIndex - 1; i >= 0; i--) {
    const call = verloop[i];
    if (call.type === BodType.Bod && call.kleur && call.kleur !== BiedKleur.SansAtout) {
      const cardsKleur = BIED_NAAR_CARDS_KLEUR[call.kleur];
      if (cardsKleur) {
        return {
          kleur: call.kleur,
          cardsKleur,
          niveau: call.niveau ?? 1,
        };
      }
    }
  }

  return null;
}

/**
 * Trigger-functie: controleert of de biedsituatie een Informatiedoublet-antwoord vereist.
 *
 * Criteria:
 * - Partner heeft gedoubleerd (X / Double).
 * - Tegenstander opende op het 1-niveau in een kleur (of 2-niveau).
 * - Rechter tegenstander (RHO) heeft gepast (Pass).
 */
export function isInformationalDoubleSituation(context: BiedContext): boolean {
  if (context.laatsteBiedingPartner?.type !== BodType.Double) {
    return false;
  }

  const rho = context.laatsteBiedingTegenstander;
  if (rho && rho.type !== BodType.Pas) {
    return false;
  }

  const gedoubleerd = vindGedoubleerdeKleur(context);
  return gedoubleerd !== null;
}

/**
 * Berekent het juiste antwoord op het Informatiedoublet conform de Response Tree.
 */
export function bepaalInformatiedoubletAntwoord(
  hand: Hand,
  context: BiedContext
): Bieding | null {
  const gedoubleerd = vindGedoubleerdeKleur(context);
  if (!gedoubleerd) return null;

  const hcp = berekenHcp(hand);
  const lengtes = berekenKleurlengtes(hand);
  const beoordeling = evaluerenHand(hand);
  const oppKleur = gedoubleerd.kleur;
  const oppCardsKleur = gedoubleerd.cardsKleur;
  const oppNiveau = gedoubleerd.niveau;
  const oppRang = KLEUR_RANG[oppKleur];

  const heeftStopper = heeftStopperInKleur(hand, oppCardsKleur);

  // Bepaal alle ongeboden kleuren
  const alleKleuren: CardsKleur[] = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];
  const ongebodenCardsKleuren = alleKleuren.filter((k) => k !== oppCardsKleur);

  // Sorteer ongeboden kleuren:
  // 1. Majors (♠, ♥) met minstens 4-kaart krijgen absolute prioriteit
  // 2. Langste lengte
  // 3. Hoogste rang bij gelijke lengte
  const kandidaatKleuren = ongebodenCardsKleuren.map((ck) => {
    const bk = CARDS_NAAR_BIED_KLEUR[ck];
    const lengte = lengtes[ck] ?? 0;
    const rang = KLEUR_RANG[bk];
    const isMajor = ck === CardsKleur.Schoppen || ck === CardsKleur.Harten;
    // Bepaal laagste legale niveau voor deze kleur
    const laagsteNiveau = rang > oppRang ? oppNiveau : oppNiveau + 1;
    return {
      cardsKleur: ck,
      biedKleur: bk,
      lengte,
      rang,
      isMajor,
      laagsteNiveau,
    };
  });

  kandidaatKleuren.sort((a, b) => {
    const aFitMajor = a.isMajor && a.lengte >= 4;
    const bFitMajor = b.isMajor && b.lengte >= 4;
    if (aFitMajor && !bFitMajor) return -1;
    if (!aFitMajor && bFitMajor) return 1;
    if (b.lengte !== a.lengte) return b.lengte - a.lengte;
    return b.rang - a.rang;
  });

  const besteKleur = kandidaatKleuren[0];
  const besteMajor = kandidaatKleuren.find((k) => k.isMajor && k.lengte >= 4);

  // =========================================================================
  // RESPONSE TREE (NBB Biedermeijer Groen 4 & WBF Law 18B)
  // =========================================================================

  // TAK 0: Cuebod in openingskleur van tegenpartij (16+ HCP mancheforcing / sterk vraagbod)
  if (hcp >= 16) {
    const cueNiveau = oppNiveau + 1;
    return {
      type: BodType.Bod,
      niveau: cueNiveau,
      kleur: oppKleur,
      alert: true,
      uitleg: 'Cuebod in openingskleur van tegenpartij (mancheforcing / sterk vraagbod, 16+ punten)',
    };
  }

  // TAK 1: Sterk / Direct Manchebod (12-15 HCP)
  if (hcp >= 12) {
    // 1A. Met stopper in tegenstanders kleur en evenwichtige hand zonder 4-kaart major -> 3SA
    if (beoordeling.evenwichtig && heeftStopper && !besteMajor) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: false,
        uitleg: 'Informatiedoublet antwoord (sterk, 12+ HCP): 3SA manche met stopper in tegenstanders kleur',
      };
    }

    // 1B. Met 4+ kaart in een major -> direct 4♠ of 4♥ manche
    if (besteMajor) {
      return {
        type: BodType.Bod,
        niveau: 4,
        kleur: besteMajor.biedKleur,
        alert: false,
        uitleg: `Informatiedoublet antwoord (sterk, 12+ HCP): direct manchebod in 4-kaart hoog`,
      };
    }

    // 1C. Met minors: manchebod
    const mancheNiveau = besteKleur.isMajor ? 4 : 5;
    return {
      type: BodType.Bod,
      niveau: mancheNiveau,
      kleur: besteKleur.biedKleur,
      alert: false,
      uitleg: `Informatiedoublet antwoord (sterk, 12+ HCP): manchebod in langste kleur`,
    };
  }

  // TAK 2: Evenwichtig met stopper in tegenstanders kleur (zonder 4-kaart major)
  if (beoordeling.evenwichtig && heeftStopper && !besteMajor) {
    if (hcp >= 10) {
      return {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: false,
        uitleg: 'Informatiedoublet antwoord (inviterend, 10-12 punten): 2SA met stopper in tegenstanders kleur',
      };
    }
    if (hcp >= 6) {
      return {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        alert: false,
        uitleg: 'Informatiedoublet antwoord (constructief, 6-9 punten): 1SA met stopper in tegenstanders kleur',
      };
    }
  }

  // TAK 3: Inviterend in een kleur (8-11 HCP) -> sprongbod
  if (hcp >= 8) {
    // Sprongbod in langste ongeboden kleur (bijv. 1♥ - X - P - 2♠)
    const sprongNiveau = besteKleur.laagsteNiveau + 1;
    return {
      type: BodType.Bod,
      niveau: sprongNiveau,
      kleur: besteKleur.biedKleur,
      alert: false,
      uitleg: `Informatiedoublet antwoord (inviterend, 8-11 punten / 9-11 HCP): sprongbod in langste ongeboden kleur`,
    };
  }

  // TAK 4: Zwak (0–7 HCP / 0-8 HCP)
  // Bied de langste ongeboden kleur op het laagste legale niveau
  return {
    type: BodType.Bod,
    niveau: besteKleur.laagsteNiveau,
    kleur: besteKleur.biedKleur,
    alert: false,
    uitleg: `Informatiedoublet antwoord (zwak, 0-8 HCP): langste ongeboden kleur op laagste niveau`,
  };
}

/**
 * Atomaire regels voor het 3-laags systeem.
 */
export const INFORMATIEDOUBLET_ANTWOORD_ZWAK_REGEL: EnkeleBiedRegel = {
  id: 'info_double_antwoord_zwak',
  naam: 'Informatiedoublet antwoord (Zwak 0-8 HCP)',
  beschrijving: 'Gedwongen antwoord op partner informatiedoublet met 0-8 HCP op laagste niveau',
  prioriteit: 120,
  voorwaarden: {
    maxHcp: 8,
    partnerBod: {
      type: BodType.Double,
    },
  },
  bod: {
    type: BodType.Bod,
    alert: false,
  },
  alert: false,
  uitleg: 'Informatiedoublet antwoord (zwak, 0-8 HCP): langste ongeboden kleur op laagste niveau',
};

export const INFORMATIEDOUBLET_ANTWOORD_CONSTRUCTIEF_REGEL: EnkeleBiedRegel = {
  id: 'info_double_antwoord_constructief',
  naam: 'Informatiedoublet antwoord (Constructief 9-11 HCP)',
  beschrijving: 'Sprongbod of 2SA na partner informatiedoublet met 9-11 HCP',
  prioriteit: 121,
  voorwaarden: {
    minHcp: 9,
    maxHcp: 11,
    partnerBod: {
      type: BodType.Double,
    },
  },
  bod: {
    type: BodType.Bod,
    alert: false,
  },
  alert: false,
  uitleg: 'Informatiedoublet antwoord (constructief/inviterend, 9-11 HCP): sprongbod in langste ongeboden kleur',
};

export const INFORMATIEDOUBLET_ANTWOORD_STERK_REGEL: EnkeleBiedRegel = {
  id: 'info_double_antwoord_sterk',
  naam: 'Informatiedoublet antwoord (Sterk 12+ HCP)',
  beschrijving: 'Direct manchebod (4-hoogte of 3SA) na partner informatiedoublet met 12+ HCP',
  prioriteit: 122,
  voorwaarden: {
    minHcp: 12,
    partnerBod: {
      type: BodType.Double,
    },
  },
  bod: {
    type: BodType.Bod,
    alert: false,
  },
  alert: false,
  uitleg: 'Informatiedoublet antwoord (sterk, 12+ HCP): direct manchebod in 4-kaart hoog',
};

/**
 * Conventiefamilie voor het 3-laags biedsysteem (Niveau 2).
 */
export const FAMILIE_INFORMATIEDOUBLET: ConventieFamilie = {
  id: 'informatiedoublet',
  naam: 'Informatiedoublet (Takeout Double)',
  beschrijving: 'Informatiedoublet over tegenstanders opening en gestructureerd antwoordenschema voor partner (WBF Law 18B)',
  categorie: 'verdediging',
  ingeschakeld: true,
  regels: [
    INFORMATIEDOUBLET_ANTWOORD_ZWAK_REGEL,
    INFORMATIEDOUBLET_ANTWOORD_CONSTRUCTIEF_REGEL,
    INFORMATIEDOUBLET_ANTWOORD_STERK_REGEL,
  ],
};

/**
 * Modulaire conventie definitie met Response Tree.
 */
export const INFORMATIEDOUBLET_CONVENTIE: ModulaireConventie = {
  id: 'informatiedoublet',
  naam: 'Informatiedoublet (Takeout Double)',
  beschrijving: 'Modulair antwoordenschema voor de partner van de doubler',
  categorie: 'verdediging',
  appliesTo: isInformationalDoubleSituation,
  evaluate: bepaalInformatiedoubletAntwoord,
  responseTree: [
    {
      id: 'sterk_12plus',
      naam: 'Sterk (12+ HCP)',
      beschrijving: 'Direct manchebod in 4-kaart hoog of 3SA met stopper',
      conditie: (h) => berekenHcp(h) >= 12,
      bod: { type: BodType.Bod, niveau: 4 },
      prioriteit: 122,
    },
    {
      id: 'constructief_9_11',
      naam: 'Constructief (9-11 HCP)',
      beschrijving: 'Sprongbod in ongeboden kleur of SA met stopper',
      conditie: (h) => {
        const p = berekenHcp(h);
        return p >= 9 && p <= 11;
      },
      bod: { type: BodType.Bod, niveau: 2 },
      prioriteit: 121,
    },
    {
      id: 'zwak_0_8',
      naam: 'Zwak (0-8 HCP)',
      beschrijving: 'Langste ongeboden kleur op laagste legale niveau',
      conditie: (h) => berekenHcp(h) <= 8,
      bod: { type: BodType.Bod, niveau: 1 },
      prioriteit: 120,
    },
  ],
  naarConventieFamilie: () => FAMILIE_INFORMATIEDOUBLET,
};
