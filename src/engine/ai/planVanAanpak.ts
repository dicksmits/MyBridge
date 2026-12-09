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
import {
  analyseerSASpeelplan,
  telVasteSlagenInKleur,
  verzamelGespeeldeKaartenUitInput,
} from '../saSpeelplan';
import type { GespeeldeSlagInfo } from './playPipeline';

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
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  gespeeldeKaarten?: readonly Kaart[];
}

export type SpeelplanDoelCode =
  | 'troef_trekken'
  | 'werkkleur_ontwikkelen'
  | 'snit_nemen'
  | 'vaste_slagen_incasseren'
  | 'lengte_ontwikkelen';

export interface SpeelplanSnitKans {
  kleur: Kleur;
  omschrijving: string;
}

export interface SpeelplanOverzichtInput extends DummyAnalyseInput {
  uitkomstKleur?: Kleur;
  reedsBehaaldeSlagen?: number;
}

export interface SpeelplanTraceOverzicht {
  contractNiveau: number;
  contractOmschrijving: string;
  leider: Speler;
  isSansAtout: boolean;
  troef?: Kleur;
  doelCode: SpeelplanDoelCode;
  strategieSamenvatting: string;
  benodigdeSlagen: number;
  reedsBehaaldeSlagen: number;
  vasteSlagen: number;
  tekort: number;
  totalePotentieleSlagen: number;
  remainingTrumpsEstimate: number | null;
  troefTrekkenNodig: boolean;
  stopWegensMeesterTroef: boolean;
  primaireKleur: Kleur;
  teOntwikkelenKleuren: Kleur[];
  snitKansen: SpeelplanSnitKans[];
  holdUpKleuren: Kleur[];
  kleurPlannen: Record<Kleur, KleurPlan>;
  stapVoorStapDoelen: string[];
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

const RANG_WAARDE: Record<Rang, number> = {
  [Rang.Twee]: 2,
  [Rang.Drie]: 3,
  [Rang.Vier]: 4,
  [Rang.Vijf]: 5,
  [Rang.Zes]: 6,
  [Rang.Zeven]: 7,
  [Rang.Acht]: 8,
  [Rang.Negen]: 9,
  [Rang.Tien]: 10,
  [Rang.Boer]: 11,
  [Rang.Vrouw]: 12,
  [Rang.Heer]: 13,
  [Rang.Aas]: 14,
};


function partnerVanPositie(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

/**
 * Analyseert de gecombineerde honneurs en lengte in één kleur, inclusief reeds gespeelde kaarten.
 */
export function analyseerKleurSlagen(
  kleur: Kleur,
  leiderKaarten: readonly Kaart[],
  dummyKaarten: readonly Kaart[],
  isTroef: boolean,
  gespeeldeKaarten: readonly Kaart[] = [],
  gespeeldeSlagen: readonly GespeeldeSlagInfo[] = []
): KleurPlan {
  const gecombineerd = [...leiderKaarten, ...dummyKaarten];
  const totaleLengte = gecombineerd.length;
  const maxHandLengte = Math.max(leiderKaarten.length, dummyKaarten.length);

  const alleGespeeld = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );
  const gespeeldInKleurRangen = new Set<Rang>();
  for (const k of alleGespeeld) {
    if (
      k.kleur === kleur &&
      !gecombineerd.some((gk) => gk.kleur === kleur && gk.rang === k.rang)
    ) {
      gespeeldInKleurRangen.add(k.rang);
    }
  }

  const heeftAas = gecombineerd.some((k) => k.rang === Rang.Aas);
  const heeftHeer = gecombineerd.some((k) => k.rang === Rang.Heer);
  const heeftVrouw = gecombineerd.some((k) => k.rang === Rang.Vrouw);
  const heeftBoer = gecombineerd.some((k) => k.rang === Rang.Boer);

  const directeSlagen = telVasteSlagenInKleur(
    kleur,
    leiderKaarten,
    dummyKaarten,
    alleGespeeld,
    gespeeldeSlagen
  );

  const snitMogelijkheden: string[] = [];
  let potentieleSlagen = directeSlagen;

  // Controleer op A-Q tenace (snit over Heer), alleen zolang de Heer nog in het spel is
  if (
    heeftAas &&
    heeftVrouw &&
    !heeftHeer &&
    !gespeeldInKleurRangen.has(Rang.Heer)
  ) {
    snitMogelijkheden.push(
      `snit over de Heer (${KLEUR_SYMBOOL[kleur]}A-${KLEUR_SYMBOOL[kleur]}V tenace, 50% kans)`
    );
    potentieleSlagen += 1;
  }

  // Controleer op K-J tenace (snit over Vrouw), alleen zolang de Vrouw nog in het spel is
  if (
    heeftHeer &&
    heeftBoer &&
    !heeftVrouw &&
    !gespeeldInKleurRangen.has(Rang.Vrouw)
  ) {
    snitMogelijkheden.push(
      `snit over de Vrouw (${KLEUR_SYMBOOL[kleur]}H-${KLEUR_SYMBOOL[kleur]}B tenace)`
    );
    potentieleSlagen += 1;
  }

  // Vrijspelen van lengteslagen zolang de tegenpartij nog kaarten in deze kleur heeft
  const tegenstanderOver = Math.max(
    0,
    13 - totaleLengte - gespeeldInKleurRangen.size
  );
  if (totaleLengte >= 7 && tegenstanderOver > 0) {
    const lengteSlagen = Math.max(
      0,
      totaleLengte - (tegenstanderOver >= 5 ? 5 : 4)
    );
    if (lengteSlagen > 0) {
      potentieleSlagen = Math.max(potentieleSlagen, directeSlagen + lengteSlagen);
    }
  }
  if (maxHandLengte > 0) {
    potentieleSlagen = Math.min(potentieleSlagen, maxHandLengte);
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
 * Berekent synchroon het actuele Speelplan-overzicht (slagentelling, troefstatus,
 * doel en actiepunten) voor AI-evaluatie en de developer-trace UI.
 */
export function berekenSpeelplanTraceOverzicht(
  input: SpeelplanOverzichtInput
): SpeelplanTraceOverzicht {
  const {
    contract,
    leiderHand,
    dummyHand,
    dummyPositie,
    gespeeldeSlagen = [],
    gespeeldeKaarten = [],
    uitkomstKleur,
    reedsBehaaldeSlagen: behaaldOverride,
  } = input;

  const effectieveDummyPos = dummyPositie ?? partnerVanPositie(contract.leider);
  const benodigdeSlagen = contract.niveau + 6;
  const isSansAtout = contract.isSansAtout;
  const troef = contract.kleur;
  const alleGespeeldeKaarten = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );

  const kleurPlannen: Record<Kleur, KleurPlan> = {
    [Kleur.Schoppen]: analyseerKleurSlagen(
      Kleur.Schoppen,
      leiderHand.filter((k) => k.kleur === Kleur.Schoppen),
      dummyHand.filter((k) => k.kleur === Kleur.Schoppen),
      !isSansAtout && troef === Kleur.Schoppen,
      alleGespeeldeKaarten,
      gespeeldeSlagen
    ),
    [Kleur.Harten]: analyseerKleurSlagen(
      Kleur.Harten,
      leiderHand.filter((k) => k.kleur === Kleur.Harten),
      dummyHand.filter((k) => k.kleur === Kleur.Harten),
      !isSansAtout && troef === Kleur.Harten,
      alleGespeeldeKaarten,
      gespeeldeSlagen
    ),
    [Kleur.Ruiten]: analyseerKleurSlagen(
      Kleur.Ruiten,
      leiderHand.filter((k) => k.kleur === Kleur.Ruiten),
      dummyHand.filter((k) => k.kleur === Kleur.Ruiten),
      !isSansAtout && troef === Kleur.Ruiten,
      alleGespeeldeKaarten,
      gespeeldeSlagen
    ),
    [Kleur.Klaveren]: analyseerKleurSlagen(
      Kleur.Klaveren,
      leiderHand.filter((k) => k.kleur === Kleur.Klaveren),
      dummyHand.filter((k) => k.kleur === Kleur.Klaveren),
      !isSansAtout && troef === Kleur.Klaveren,
      alleGespeeldeKaarten,
      gespeeldeSlagen
    ),
  };

  const vasteSlagen =
    kleurPlannen[Kleur.Schoppen].directeSlagen +
    kleurPlannen[Kleur.Harten].directeSlagen +
    kleurPlannen[Kleur.Ruiten].directeSlagen +
    kleurPlannen[Kleur.Klaveren].directeSlagen;

  const totalePotentieleSlagen =
    kleurPlannen[Kleur.Schoppen].potentieleSlagen +
    kleurPlannen[Kleur.Harten].potentieleSlagen +
    kleurPlannen[Kleur.Ruiten].potentieleSlagen +
    kleurPlannen[Kleur.Klaveren].potentieleSlagen;

  const reedsBehaaldeSlagen =
    behaaldOverride ??
    gespeeldeSlagen.filter(
      (s) => s.winnaar === contract.leider || s.winnaar === effectieveDummyPos
    ).length;

  const tekort = Math.max(0, benodigdeSlagen - reedsBehaaldeSlagen - vasteSlagen);

  // Troefstatus & Stap 3 controle op enkele hogere vijandelijke meestertroef
  let remainingTrumpsEstimate: number | null = null;
  let troefTrekkenNodig = false;
  let stopWegensMeesterTroef = false;
  let stopWegensDunneTroeffit = false;

  if (!isSansAtout && troef) {
    const leiderTroeven = leiderHand.filter((k) => k.kleur === troef);
    const dummyTroeven = dummyHand.filter((k) => k.kleur === troef);
    const eigenTroeven = [...leiderTroeven, ...dummyTroeven];
    const uniekeTroefWaarden = new Set<number>(
      eigenTroeven.map((k) => RANG_WAARDE[k.rang])
    );
    const gespeeldeVijandelijkeTroeven = new Set<number>();
    for (const k of alleGespeeldeKaarten) {
      if (k.kleur === troef) {
        const w = RANG_WAARDE[k.rang];
        if (!eigenTroeven.some((ek) => RANG_WAARDE[ek.rang] === w)) {
          gespeeldeVijandelijkeTroeven.add(w);
        }
        uniekeTroefWaarden.add(w);
      }
    }

    const overigeTroeven = Math.max(
      0,
      13 - eigenTroeven.length - gespeeldeVijandelijkeTroeven.size
    );

    const tegenspelers = (['north', 'east', 'south', 'west'] as const).filter(
      (s) => s !== contract.leider && s !== effectieveDummyPos
    );
    const tegenspelersRenonceInTroefAantal =
      gespeeldeSlagen.length > 0
        ? tegenspelers.filter((tp) =>
            gespeeldeSlagen.some(
              (slag) =>
                slag.voorgespeeldeKleur === troef &&
                slag.kaarten?.some(
                  (item) => item.speler === tp && item.kaart.kleur !== troef
                )
            )
          ).length
        : 0;
    const beideTegenspelersRenonceInTroef = tegenspelersRenonceInTroefAantal === tegenspelers.length && tegenspelers.length > 0;
    const eenTegenspelerRenonceInTroef = tegenspelersRenonceInTroefAantal === 1;

    remainingTrumpsEstimate = beideTegenspelersRenonceInTroef ? 0 : overigeTroeven;

    if (
      remainingTrumpsEstimate === 1 &&
      eigenTroeven.length > 0 &&
      uniekeTroefWaarden.size === 12
    ) {
      const maxEigenTroef = Math.max(
        ...eigenTroeven.map((k) => RANG_WAARDE[k.rang])
      );
      for (let w = 14; w >= 2; w--) {
        if (!uniekeTroefWaarden.has(w)) {
          stopWegensMeesterTroef = w > maxEigenTroef;
          break;
        }
      }
    }

    // Sessie 333 + 335: Onderdruk troef trekken bij een dunne/ongelijke troeffit
    // of dreigende troef-uitputting (zoals 1-1 eigen troeven tegen 3 bewezen troeven bij één verdediger,
    // ook bij ontbrekendeTopTroeven === 1) zodat troefcontrole en vrije nevenkleuren behouden blijven.
    const ontbrekendeTopTroeven = [14, 13, 12, 11].filter(
      (w) => !uniekeTroefWaarden.has(w)
    ).length;
    const korteHandTroeven = Math.min(leiderTroeven.length, dummyTroeven.length);
    const maxHandTroeven = Math.max(leiderTroeven.length, dummyTroeven.length);
    const vijandHeeftTroefMeerderheid = remainingTrumpsEstimate > eigenTroeven.length;
    const isZwaarOngelijk = korteHandTroeven <= 1 && eigenTroeven.length <= 7;
    const zelfUitputtingDoorRonde = maxHandTroeven <= 1;
    const nevenDirecteSlagenTotaal = ALLE_KLEUREN.filter((k) => k !== troef).reduce(
      (sum, k) => sum + kleurPlannen[k].directeSlagen,
      0
    );
    const heeftSterkeNevenkleur =
      nevenDirecteSlagenTotaal >= 3 ||
      ALLE_KLEUREN.some(
        (k) =>
          k !== troef &&
          (kleurPlannen[k].directeSlagen >= 2 || kleurPlannen[k].totaleLengte >= 8)
      );

    stopWegensDunneTroeffit =
      eigenTroeven.length > 0 &&
      ((ontbrekendeTopTroeven >= 2 &&
        (vijandHeeftTroefMeerderheid || (isZwaarOngelijk && heeftSterkeNevenkleur))) ||
        (ontbrekendeTopTroeven >= 1 &&
          vijandHeeftTroefMeerderheid &&
          eenTegenspelerRenonceInTroef &&
          heeftSterkeNevenkleur));

    const stopWegensTroefUitputting =
      eigenTroeven.length > 0 &&
      remainingTrumpsEstimate >= 2 &&
      ((eenTegenspelerRenonceInTroef &&
        remainingTrumpsEstimate > maxHandTroeven &&
        (zelfUitputtingDoorRonde || vijandHeeftTroefMeerderheid)) ||
        (zelfUitputtingDoorRonde && vijandHeeftTroefMeerderheid));

    troefTrekkenNodig =
      remainingTrumpsEstimate > 0 &&
      !stopWegensMeesterTroef &&
      !stopWegensDunneTroeffit &&
      !stopWegensTroefUitputting;
  }

  // SA-analyse voor werkkleur en hold-up advies
  const effectieveUitkomstKleur =
    uitkomstKleur ?? gespeeldeSlagen[0]?.voorgespeeldeKleur;
  const saPlan = isSansAtout
    ? analyseerSASpeelplan({
        leiderHand,
        dummyHand,
        contractNiveau: contract.niveau,
        uitkomstKleur: effectieveUitkomstKleur,
        gespeeldeSlagenAantal: gespeeldeSlagen.length,
        gespeeldeKaarten: alleGespeeldeKaarten,
        gespeeldeSlagen,
        leiderPositie: contract.leider,
        dummyPositie: effectieveDummyPos,
      })
    : null;

  // Primaire kleur bepalen
  let primaireKleur: Kleur = Kleur.Schoppen;
  if (!isSansAtout && troef && troefTrekkenNodig) {
    primaireKleur = troef;
  } else if (saPlan && tekort > 0) {
    primaireKleur = saPlan.werkkleur;
  } else {
    let maxWinst = -1;
    for (const k of ALLE_KLEUREN) {
      const winst = kleurPlannen[k].potentieleSlagen;
      if (winst > maxWinst) {
        maxWinst = winst;
        primaireKleur = k;
      }
    }
  }

  // Actiepunten: te ontwikkelen kleuren, snitkansen, hold-up
  const teOntwikkelenSet = new Set<Kleur>();
  const snitKansen: SpeelplanSnitKans[] = [];
  const holdUpKleuren: Kleur[] = [];

  if (saPlan && tekort > 0) {
    teOntwikkelenSet.add(saPlan.werkkleur);
    if (saPlan.moetOphouden && effectieveUitkomstKleur) {
      holdUpKleuren.push(effectieveUitkomstKleur);
    }
  }

  for (const k of ALLE_KLEUREN) {
    if (!isSansAtout && k === troef) continue;
    const plan = kleurPlannen[k];
    if (plan.snitMogelijkheden.length > 0) {
      teOntwikkelenSet.add(k);
      for (const s of plan.snitMogelijkheden) {
        snitKansen.push({ kleur: k, omschrijving: s });
      }
    } else if (plan.ontwikkelingsMogelijkheid === 'lengte') {
      teOntwikkelenSet.add(k);
    }
  }

  const teOntwikkelenKleuren = Array.from(teOntwikkelenSet);

  // Doelcode bepalen
  let doelCode: SpeelplanDoelCode = 'vaste_slagen_incasseren';
  if (tekort === 0 && !troefTrekkenNodig) {
    doelCode = 'vaste_slagen_incasseren';
  } else if (!isSansAtout && troefTrekkenNodig) {
    doelCode = 'troef_trekken';
  } else if (isSansAtout && tekort > 0) {
    doelCode = 'werkkleur_ontwikkelen';
  } else if (snitKansen.length > 0) {
    doelCode = 'snit_nemen';
  } else if (teOntwikkelenKleuren.length > 0) {
    doelCode = 'lengte_ontwikkelen';
  }

  const stapVoorStapDoelen: string[] = [];
  const contractOmschrijving = isSansAtout
    ? `${contract.niveau}SA`
    : `${contract.niveau}${troef ? KLEUR_SYMBOOL[troef] : ''}`;

  if (!isSansAtout && troef && troefTrekkenNodig && remainingTrumpsEstimate !== null) {
    stapVoorStapDoelen.push(
      `1. Trek vijandelijke troeven in ${KLEUR_SYMBOOL[troef]} (${remainingTrumpsEstimate} troeven uitstaand).`
    );
  } else if (stopWegensDunneTroeffit && troef && remainingTrumpsEstimate !== null) {
    stapVoorStapDoelen.push(
      `• Spaar troeven in ${KLEUR_SYMBOOL[troef]} (dunne/ongelijke troeffit tegen ${remainingTrumpsEstimate} vijandelijke troeven): benut eerst sterke nevenkleuren en behoud troefcontrole.`
    );
  } else if (stopWegensMeesterTroef && troef) {
    stapVoorStapDoelen.push(
      `• Stop met troef trekken in ${KLEUR_SYMBOOL[troef]}: tegenpartij houdt nog één hogere meestertroef.`
    );
  }

  if (holdUpKleuren.length > 0) {
    stapVoorStapDoelen.push(
      `• Ophouden (hold-up) in ${holdUpKleuren.map((k) => KLEUR_SYMBOOL[k]).join(', ')} om verbinding te verbreken.`
    );
  }

  for (const snit of snitKansen) {
    stapVoorStapDoelen.push(
      `• Benut snit in ${KLEUR_SYMBOOL[snit.kleur]}: ${snit.omschrijving}.`
    );
  }

  for (const k of teOntwikkelenKleuren) {
    if (kleurPlannen[k].ontwikkelingsMogelijkheid === 'lengte' || (saPlan?.werkkleur === k && tekort > 0)) {
      stapVoorStapDoelen.push(
        `• Ontwikkel ${KLEUR_SYMBOOL[k]} (${kleurPlannen[k].totaleLengte} kaarten gecombineerd).`
      );
    }
  }

  stapVoorStapDoelen.push(
    `• Vaste slagen: ${vasteSlagen} zeker (${reedsBehaaldeSlagen} reeds behaald, tekort: ${tekort}).`
  );

  let strategieSamenvatting = `Doel: ${benodigdeSlagen} slagen in ${contractOmschrijving}. Behaald: ${reedsBehaaldeSlagen}, vaste slagen: ${vasteSlagen}, tekort: ${tekort}.`;
  if (!isSansAtout && troef && troefTrekkenNodig) {
    strategieSamenvatting += ` Speel eerst ${KLEUR_SYMBOOL[troef]} om vijandelijke troeven te ontwapenen.`;
  } else if (stopWegensMeesterTroef && troef) {
    strategieSamenvatting += ` Laatste hogere meestertroef in ${KLEUR_SYMBOOL[troef]} niet voortrekken; schakel over naar nevenkleuren.`;
  } else if (tekort === 0) {
    strategieSamenvatting += ' Voldoende vaste slagen beschikbaar om het contract direct binnen te halen.';
  } else if (saPlan) {
    strategieSamenvatting += ` Ontwikkel werkkleur ${KLEUR_SYMBOOL[saPlan.werkkleur]}.`;
  }

  return {
    contractNiveau: contract.niveau,
    contractOmschrijving,
    leider: contract.leider,
    isSansAtout,
    troef,
    doelCode,
    strategieSamenvatting,
    benodigdeSlagen,
    reedsBehaaldeSlagen,
    vasteSlagen,
    tekort,
    totalePotentieleSlagen,
    remainingTrumpsEstimate,
    troefTrekkenNodig,
    stopWegensMeesterTroef,
    primaireKleur,
    teOntwikkelenKleuren,
    snitKansen,
    holdUpKleuren,
    kleurPlannen,
    stapVoorStapDoelen,
  };
}

/**
 * Berekent het complete Plan van Aanpak voor de leider bij het openen van de dummy.
 */
export async function genereerPlanVanAanpak(
  input: DummyAnalyseInput
): Promise<PlanVanAanpak> {
  const {
    contract,
    leiderHand,
    dummyHand,
    dummyPositie = 'north',
    gespeeldeSlagen = [],
    gespeeldeKaarten = [],
  } = input;

  const overzicht = berekenSpeelplanTraceOverzicht(input);
  const {
    benodigdeSlagen,
    isSansAtout,
    troef,
    kleurPlannen,
    vasteSlagen: totaleDirecteSlagen,
    totalePotentieleSlagen,
    primaireKleur,
    troefTrekkenNodig,
    stapVoorStapDoelen,
    contractOmschrijving,
  } = overzicht;

  const alleGespeeldeKaarten = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );

  // Double Dummy Solver evaluatie
  let ddsVerwachteSlagen = Math.max(benodigdeSlagen, totaleDirecteSlagen);
  try {
    const troefDenom: Denominatie = isSansAtout
      ? 'sans_atout'
      : (troef as Denominatie);

    // Verdeel overige ongespeelde kaarten evenredig om een consistente deal voor DDS te vormen
    const bekendeKaarten = [...leiderHand, ...dummyHand, ...alleGespeeldeKaarten];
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
    const helft = Math.ceil(overigeKaarten.length / 2);

    const deal: Deal = {
      north: dummyPositie === 'north' ? [...dummyHand] : (contract.leider === 'north' ? [...leiderHand] : overigeKaarten.slice(0, helft)),
      south: dummyPositie === 'south' ? [...dummyHand] : (contract.leider === 'south' ? [...leiderHand] : overigeKaarten.slice(helft)),
      east: dummyPositie === 'east' ? [...dummyHand] : (contract.leider === 'east' ? [...leiderHand] : overigeKaarten.slice(0, helft)),
      west: dummyPositie === 'west' ? [...dummyHand] : (contract.leider === 'west' ? [...leiderHand] : overigeKaarten.slice(helft)),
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
