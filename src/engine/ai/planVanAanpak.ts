/**
 * Plan van Aanpak & Dummy-analyse voor de leider (Laag 3).
 *
 * Zodra het contract definitief is en de dummy na de openingsuitkomst op tafel komt (Law 41D),
 * analyseert de leider de gecombineerde handen (eigen hand + dummy):
 * - Directe slagen per kleur (tophonleurs: A, K, Q).
 * - Snitkansen en tenaces (bijv. A-Q tenace over de Heer).
 * - Lengte-ontwikkeling en aftroefpotentieel in de korte hand (dummy).
 * - DDS-analyse (WASM/fallback) voor het theoretisch maximale aantal slagen.
 * - Formulering van een intern Plan van Aanpak met prioriteiten en stap-voor-stap doelen.
 */

import { Kleur, Rang, Speler, type Deal, type Kaart } from '../../types/cards';
import { Denominatie } from '../../types/double-dummy';
import { berekenDDS } from '../double-dummy';

export type OntwikkelingsMogelijkheid =
  | 'direct'
  | 'snit'
  | 'lengte'
  | 'aftroeven'
  | 'geen';

export interface KleurPlan {
  kleur: Kleur;
  leiderKaarten: readonly Kaart[];
  dummyKaarten: readonly Kaart[];
  totaleLengte: number;
  directeSlagen: number;
  potentieleSlagen: number;
  snitMogelijkheden: string[];
  ontwikkelingsMogelijkheid: OntwikkelingsMogelijkheid;
  aanbeveling: string;
}

export interface ContractDetails {
  niveau: number;
  kleur?: Kleur;
  isSansAtout: boolean;
  leider: Speler;
  gedoubleerd?: boolean;
}

export interface DummyAnalyseInput {
  contract: ContractDetails;
  leiderHand: readonly Kaart[];
  dummyHand: readonly Kaart[];
  dummyPositie?: Speler;
  openingsUitkomst?: Kaart;
}

export interface PlanVanAanpak {
  contractNiveau: number;
  troef?: Kleur;
  isSansAtout: boolean;
  leider: Speler;
  benodigdeSlagen: number;
  ddsVerwachteSlagen: number;
  totaleDirecteSlagen: number;
  totalePotentieleSlagen: number;
  kleurPlannen: Record<Kleur, KleurPlan>;
  primaireKleur: Kleur;
  troefTrekkenNodig: boolean;
  strategieSamenvatting: string;
  stapVoorStapDoelen: string[];
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const KLEUR_SYMBOOL: Record<Kleur, string> = {
  [Kleur.Schoppen]: '♠',
  [Kleur.Harten]: '♥',
  [Kleur.Ruiten]: '♦',
  [Kleur.Klaveren]: '♣',
};


/**
 * Analyseert de gecombineerde honneurs en lengte in één kleur.
 */
export function analyseerKleurSlagen(
  kleur: Kleur,
  leiderKaarten: readonly Kaart[],
  dummyKaarten: readonly Kaart[],
  isTroef: boolean
): KleurPlan {
  const gecombineerd = [...leiderKaarten, ...dummyKaarten];
  const totaleLengte = gecombineerd.length;

  const heeftAas = gecombineerd.some((k) => k.rang === Rang.Aas);
  const heeftHeer = gecombineerd.some((k) => k.rang === Rang.Heer);
  const heeftVrouw = gecombineerd.some((k) => k.rang === Rang.Vrouw);
  const heeftBoer = gecombineerd.some((k) => k.rang === Rang.Boer);
  const heeftTien = gecombineerd.some((k) => k.rang === Rang.Tien);

  let directeSlagen = 0;
  if (heeftAas) {
    directeSlagen = 1;
    if (heeftHeer) {
      directeSlagen = 2;
      if (heeftVrouw) {
        directeSlagen = 3;
        if (heeftBoer) {
          directeSlagen = 4;
          if (heeftTien) {
            directeSlagen = 5;
          }
        }
      }
    }
  }

  // Directe slagen kunnen nooit groter zijn dan de totale kaarten in de gecombineerde hand
  directeSlagen = Math.min(directeSlagen, totaleLengte);

  const snitMogelijkheden: string[] = [];
  let potentieleSlagen = directeSlagen;

  // Controleer op A-Q tenace (snit over Heer)
  if (heeftAas && heeftVrouw && !heeftHeer) {
    snitMogelijkheden.push(
      `snit over de Heer (${KLEUR_SYMBOOL[kleur]}A-${KLEUR_SYMBOOL[kleur]}V tenace, 50% kans)`
    );
    potentieleSlagen += 1;
  }

  // Controleer op K-J tenace (snit over Vrouw)
  if (heeftHeer && heeftBoer && !heeftVrouw) {
    snitMogelijkheden.push(
      `snit over de Vrouw (${KLEUR_SYMBOOL[kleur]}H-${KLEUR_SYMBOOL[kleur]}B tenace)`
    );
    potentieleSlagen += 1;
  }

  // Vrijspelen van lengteslagen
  if (totaleLengte >= 7) {
    const verwachteTegenstanderBreuk = 13 - totaleLengte; // bijv. 5 kaarten buiten = 3-2 breuk
    const lengteSlagen = Math.max(0, totaleLengte - (verwachteTegenstanderBreuk >= 5 ? 5 : 4));
    if (lengteSlagen > 0) {
      potentieleSlagen = Math.max(potentieleSlagen, directeSlagen + lengteSlagen);
    }
  }

  // Bepaal primaire ontwikkelingswijze
  let ontwikkelingsMogelijkheid: OntwikkelingsMogelijkheid = 'geen';
  let aanbeveling = '';

  if (isTroef) {
    ontwikkelingsMogelijkheid = 'direct';
    aanbeveling = `Troefkleur ${KLEUR_SYMBOOL[kleur]}: controleer troefverdeling en trek vijandelijke troeven.`;
  } else if (snitMogelijkheden.length > 0) {
    ontwikkelingsMogelijkheid = 'snit';
    aanbeveling = `Benut snit in ${KLEUR_SYMBOOL[kleur]} (${snitMogelijkheden[0]}).`;
  } else if (totaleLengte >= 7 && potentieleSlagen > directeSlagen) {
    ontwikkelingsMogelijkheid = 'lengte';
    aanbeveling = `Speel ${KLEUR_SYMBOOL[kleur]} vrij door verliezers af te geven voor lengteslagen.`;
  } else if (dummyKaarten.length === 0 || dummyKaarten.length === 1) {
    ontwikkelingsMogelijkheid = 'aftroeven';
    aanbeveling = `Korte ${KLEUR_SYMBOOL[kleur]} in dummy: geschikt voor introeven in de dummy.`;
  } else if (directeSlagen > 0) {
    ontwikkelingsMogelijkheid = 'direct';
    aanbeveling = `Incasseer directe winnaars in ${KLEUR_SYMBOOL[kleur]}.`;
  } else {
    aanbeveling = `Neutrale ${KLEUR_SYMBOOL[kleur]}: afwachten of vermijden.`;
  }

  return {
    kleur,
    leiderKaarten,
    dummyKaarten,
    totaleLengte,
    directeSlagen,
    potentieleSlagen,
    snitMogelijkheden,
    ontwikkelingsMogelijkheid,
    aanbeveling,
  };
}

/**
 * Berekent het complete Plan van Aanpak voor de leider bij het openen van de dummy.
 */
export async function genereerPlanVanAanpak(
  input: DummyAnalyseInput
): Promise<PlanVanAanpak> {
  const { contract, leiderHand, dummyHand, dummyPositie = 'north' } = input;

  const benodigdeSlagen = contract.niveau + 6;
  const isSansAtout = contract.isSansAtout;
  const troef = contract.kleur;

  // Groepeer kaarten per kleur
  const kleurPlannen: Record<Kleur, KleurPlan> = {
    [Kleur.Schoppen]: analyseerKleurSlagen(
      Kleur.Schoppen,
      leiderHand.filter((k) => k.kleur === Kleur.Schoppen),
      dummyHand.filter((k) => k.kleur === Kleur.Schoppen),
      !isSansAtout && troef === Kleur.Schoppen
    ),
    [Kleur.Harten]: analyseerKleurSlagen(
      Kleur.Harten,
      leiderHand.filter((k) => k.kleur === Kleur.Harten),
      dummyHand.filter((k) => k.kleur === Kleur.Harten),
      !isSansAtout && troef === Kleur.Harten
    ),
    [Kleur.Ruiten]: analyseerKleurSlagen(
      Kleur.Ruiten,
      leiderHand.filter((k) => k.kleur === Kleur.Ruiten),
      dummyHand.filter((k) => k.kleur === Kleur.Ruiten),
      !isSansAtout && troef === Kleur.Ruiten
    ),
    [Kleur.Klaveren]: analyseerKleurSlagen(
      Kleur.Klaveren,
      leiderHand.filter((k) => k.kleur === Kleur.Klaveren),
      dummyHand.filter((k) => k.kleur === Kleur.Klaveren),
      !isSansAtout && troef === Kleur.Klaveren
    ),
  };

  const totaleDirecteSlagen =
    kleurPlannen[Kleur.Schoppen].directeSlagen +
    kleurPlannen[Kleur.Harten].directeSlagen +
    kleurPlannen[Kleur.Ruiten].directeSlagen +
    kleurPlannen[Kleur.Klaveren].directeSlagen;

  const totalePotentieleSlagen =
    kleurPlannen[Kleur.Schoppen].potentieleSlagen +
    kleurPlannen[Kleur.Harten].potentieleSlagen +
    kleurPlannen[Kleur.Ruiten].potentieleSlagen +
    kleurPlannen[Kleur.Klaveren].potentieleSlagen;

  // Troef trekken nodig?
  let troefTrekkenNodig = false;
  if (!isSansAtout && troef) {
    const eigenTroeven = kleurPlannen[troef].totaleLengte;
    const overigeTroeven = Math.max(0, 13 - eigenTroeven);
    troefTrekkenNodig = overigeTroeven > 0;
  }

  // Primaire kleur bepalen
  let primaireKleur: Kleur = Kleur.Schoppen;
  if (!isSansAtout && troef && troefTrekkenNodig) {
    primaireKleur = troef;
  } else {
    // Zoek de kleur met de grootste ontwikkelingspotentie
    let maxWinst = -1;
    for (const k of ALLE_KLEUREN) {
      const plan = kleurPlannen[k];
      const winst = plan.potentieleSlagen;
      if (winst > maxWinst) {
        maxWinst = winst;
        primaireKleur = k;
      }
    }
  }

  // Double Dummy Solver evaluatie
  let ddsVerwachteSlagen = Math.max(benodigdeSlagen, totaleDirecteSlagen);
  try {
    const troefDenom: Denominatie = isSansAtout
      ? 'sans_atout'
      : (troef as Denominatie);

    // Verdeel overige kaarten evenredig om een complete 52-kaart deal te vormen
    const bekendeKaarten = [...leiderHand, ...dummyHand];
    const compleetSpel: Kaart[] = [];
    for (const k of ALLE_KLEUREN) {
      for (const r of [
        Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien,
        Rang.Negen, Rang.Acht, Rang.Zeven, Rang.Zes, Rang.Vijf,
        Rang.Vier, Rang.Drie, Rang.Twee
      ]) {
        compleetSpel.push({ kleur: k, rang: r });
      }
    }
    const overigeKaarten = compleetSpel.filter(
      (k) => !bekendeKaarten.some((bk) => bk.kleur === k.kleur && bk.rang === k.rang)
    );

    const deal: Deal = {
      north: dummyPositie === 'north' ? [...dummyHand] : (contract.leider === 'north' ? [...leiderHand] : overigeKaarten.slice(0, 13)),
      south: dummyPositie === 'south' ? [...dummyHand] : (contract.leider === 'south' ? [...leiderHand] : overigeKaarten.slice(13, 26)),
      east: dummyPositie === 'east' ? [...dummyHand] : (contract.leider === 'east' ? [...leiderHand] : overigeKaarten.slice(0, 13)),
      west: dummyPositie === 'west' ? [...dummyHand] : (contract.leider === 'west' ? [...leiderHand] : overigeKaarten.slice(13, 26)),
    };

    const ddsResultaat = await berekenDDS(deal, troefDenom);
    const ddsSlagen = ddsResultaat.slagen[contract.leider];
    if (typeof ddsSlagen === 'number') {
      ddsVerwachteSlagen = ddsSlagen;
    }
  } catch {
    // Bij fallback DDS
    ddsVerwachteSlagen = Math.max(totaleDirecteSlagen, benodigdeSlagen);
  }

  // Stap-voor-stap doelen en strategie-samenvatting formuleren
  const stapVoorStapDoelen: string[] = [];
  const contractOmschrijving = isSansAtout
    ? `${contract.niveau}SA`
    : `${contract.niveau}${troef ? KLEUR_SYMBOOL[troef] : ''}`;

  if (!isSansAtout && troef && troefTrekkenNodig) {
    stapVoorStapDoelen.push(
      `1. Trek vijandelijke troeven in ${KLEUR_SYMBOOL[troef]} (${13 - kleurPlannen[troef].totaleLengte} troeven uitstaand).`
    );
  }

  // Snitten en lengte toevoegen
  for (const k of ALLE_KLEUREN) {
    if (!isSansAtout && k === troef) continue;
    const plan = kleurPlannen[k];
    if (plan.snitMogelijkheden.length > 0) {
      stapVoorStapDoelen.push(
        `• Benut snit in ${KLEUR_SYMBOOL[k]}: ${plan.snitMogelijkheden.join(', ')}.`
      );
    } else if (plan.ontwikkelingsMogelijkheid === 'lengte') {
      stapVoorStapDoelen.push(
        `• Speel lengte vrij in ${KLEUR_SYMBOOL[k]} (${plan.totaleLengte} kaarten gecombineerd).`
      );
    }
  }

  stapVoorStapDoelen.push(`• Incasseer zekere directe tophonleurs (${totaleDirecteSlagen} directe slagen).`);

  let strategieSamenvatting = '';
  if (isSansAtout) {
    strategieSamenvatting = `Doel: ${benodigdeSlagen} slagen in ${contractOmschrijving}. DDS voorspelt ${ddsVerwachteSlagen} slagen. Directe tophonleurs: ${totaleDirecteSlagen}.`;
    const snitten = ALLE_KLEUREN.flatMap((k) => kleurPlannen[k].snitMogelijkheden);
    if (snitten.length > 0) {
      strategieSamenvatting += ` Ontwikkel extra slagen via snit(s): ${snitten.join('; ')}.`;
    }
  } else {
    strategieSamenvatting = `Doel: ${benodigdeSlagen} slagen in ${contractOmschrijving}. DDS voorspelt ${ddsVerwachteSlagen} slagen. Directe tophonleurs: ${totaleDirecteSlagen}.`;
    if (troefTrekkenNodig && troef) {
      strategieSamenvatting += ` Speel eerst ${KLEUR_SYMBOOL[troef]} om vijandelijke troeven te ontwapenen.`;
    }
  }

  return {
    contractNiveau: contract.niveau,
    troef,
    isSansAtout,
    leider: contract.leider,
    benodigdeSlagen,
    ddsVerwachteSlagen,
    totaleDirecteSlagen,
    totalePotentieleSlagen,
    kleurPlannen,
    primaireKleur,
    troefTrekkenNodig,
    strategieSamenvatting,
    stapVoorStapDoelen,
  };
}
