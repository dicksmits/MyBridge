import { Kleur, Rang, Speler, type Kaart } from '../types/cards';
import type { GespeeldeSlagInfo } from './ai/playPipeline';

export interface SASpeelplanInput {
  leiderHand: readonly Kaart[];
  dummyHand: readonly Kaart[];
  contractNiveau: number; // e.g. 3 for 3SA (needs 9 tricks)
  uitkomstKleur?: Kleur;
  gespeeldeSlagenAantal?: number;
  gespeeldeKaarten?: readonly Kaart[];
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  leiderPositie?: Speler;
  dummyPositie?: Speler;
}

export interface SASpeelplanResultaat {
  benodigdeSlagen: number;
  vasteSlagen: number;
  tekort: number;
  werkkleur: Kleur;
  aanbevolenActie: string;
  moetOphouden: boolean;
  aanbevolenKaartVoorHoldUp?: Kaart;
  regelNaam: string;
  toelichting: string;
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const ALLE_RANGEN_AFLOPEND: readonly Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

function partnerVan(speler: Speler): Speler {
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

export function verzamelGespeeldeKaartenUitInput(
  gespeeldeKaarten: readonly Kaart[] = [],
  gespeeldeSlagen: readonly GespeeldeSlagInfo[] = []
): Kaart[] {
  const uniek = new Map<string, Kaart>();
  for (const k of gespeeldeKaarten) {
    uniek.set(`${k.kleur}:${k.rang}`, k);
  }
  for (const slag of gespeeldeSlagen) {
    if (slag.kaarten && slag.kaarten.length > 0) {
      for (const item of slag.kaarten) {
        uniek.set(`${item.kaart.kleur}:${item.kaart.rang}`, item.kaart);
      }
    } else if (slag.winnendeKaart) {
      uniek.set(
        `${slag.winnendeKaart.kleur}:${slag.winnendeKaart.rang}`,
        slag.winnendeKaart
      );
    }
  }
  return Array.from(uniek.values());
}

/**
 * Telt het aantal zekere (vaste) slagen in één kleur door van bovenaf te tellen vanaf de
 * hoogste nog niet gespeelde rang, én door vrijgespeelde lengteslagen mee te nemen zodra
 * de tegenpartij geen kaarten meer in deze kleur kan bezitten.
 */
export function telVasteSlagenInKleur(
  kleur: Kleur,
  leiderKaarten: readonly Kaart[],
  dummyKaarten: readonly Kaart[],
  gespeeldeKaarten: readonly Kaart[] = [],
  gespeeldeSlagen: readonly GespeeldeSlagInfo[] = []
): number {
  const leiderInKleur = leiderKaarten.filter((k) => k.kleur === kleur);
  const dummyInKleur = dummyKaarten.filter((k) => k.kleur === kleur);
  const eigenLengte = leiderInKleur.length;
  const dummyLengte = dummyInKleur.length;
  const maxHandLengte = Math.max(eigenLengte, dummyLengte);

  if (maxHandLengte === 0) return 0;

  const gecombineerdRangen = new Set<Rang>();
  for (const k of leiderInKleur) gecombineerdRangen.add(k.rang);
  for (const k of dummyInKleur) gecombineerdRangen.add(k.rang);

  const alleGespeeld = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );
  const gespeeldInKleurRangen = new Set<Rang>();
  for (const k of alleGespeeld) {
    if (k.kleur === kleur && !gecombineerdRangen.has(k.rang)) {
      gespeeldInKleurRangen.add(k.rang);
    }
  }

  // Als de tegenpartij geen enkele kaart in deze kleur meer over heeft, zijn alle kaarten
  // in de langste hand gegarandeerde lengtewinnaars.
  const tegenpartijOver = Math.max(
    0,
    13 - eigenLengte - dummyLengte - gespeeldInKleurRangen.size
  );
  if (tegenpartijOver === 0) {
    return maxHandLengte;
  }

  let vaste = 0;
  for (const rang of ALLE_RANGEN_AFLOPEND) {
    if (gespeeldInKleurRangen.has(rang)) {
      continue;
    }
    if (gecombineerdRangen.has(rang)) {
      vaste += 1;
      if (vaste >= maxHandLengte) {
        break;
      }
    } else {
      break;
    }
  }

  return Math.min(vaste, maxHandLengte);
}

/**
 * Analyseert een Sans-Atout contract speelplan (Vaste slagen, Werkkleur, Ophouden / Hold-up).
 * Gebaseerd op NBB Biedermeijer Groen Lesbrief 9.
 */
export function analyseerSASpeelplan(input: SASpeelplanInput): SASpeelplanResultaat {
  const {
    leiderHand,
    dummyHand,
    contractNiveau,
    uitkomstKleur,
    gespeeldeSlagenAantal,
    gespeeldeKaarten = [],
    gespeeldeSlagen = [],
    leiderPositie,
    dummyPositie,
  } = input;

  const effectiefGespeeldeSlagenAantal =
    gespeeldeSlagenAantal ?? gespeeldeSlagen.length;
  const benodigdeSlagen = contractNiveau + 6;
  const alleGespeeld = verzamelGespeeldeKaartenUitInput(
    gespeeldeKaarten,
    gespeeldeSlagen
  );

  let vasteSlagen = 0;
  const kleurPotentieel: Record<Kleur, { vaste: number; potentieel: number; lengte: number }> = {
    [Kleur.Schoppen]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Harten]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Ruiten]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Klaveren]: { vaste: 0, potentieel: 0, lengte: 0 },
  };

  for (const kleur of ALLE_KLEUREN) {
    const leiderInKleur = leiderHand.filter((k) => k.kleur === kleur);
    const dummyInKleur = dummyHand.filter((k) => k.kleur === kleur);
    const gecombineerd = [...leiderInKleur, ...dummyInKleur];
    const lengte = gecombineerd.length;
    const maxHandLengte = Math.max(leiderInKleur.length, dummyInKleur.length);
    kleurPotentieel[kleur].lengte = lengte;

    const vaste = telVasteSlagenInKleur(
      kleur,
      leiderInKleur,
      dummyInKleur,
      alleGespeeld,
      gespeeldeSlagen
    );
    vasteSlagen += vaste;
    kleurPotentieel[kleur].vaste = vaste;

    const heeftAas = gecombineerd.some((k) => k.rang === Rang.Aas);
    const heeftHeer = gecombineerd.some((k) => k.rang === Rang.Heer);
    const heeftVrouw = gecombineerd.some((k) => k.rang === Rang.Vrouw);
    const heerGespeeld = alleGespeeld.some(
      (k) => k.kleur === kleur && k.rang === Rang.Heer
    );
    const gespeeldInKleur = alleGespeeld.filter((k) => k.kleur === kleur).length;
    const tegenpartijOver = Math.max(0, 13 - lengte - gespeeldInKleur);

    let potentieel = vaste;
    if (heeftAas && heeftVrouw && !heeftHeer && !heerGespeeld) {
      potentieel += 1; // Snit
    }
    if (lengte >= 5 && tegenpartijOver > 0) {
      potentieel += lengte - 4; // Lengte-ontwikkeling
    }
    kleurPotentieel[kleur].potentieel = Math.min(potentieel, maxHandLengte);
  }

  let reedsBehaaldeSlagen = 0;
  if (leiderPositie && gespeeldeSlagen.length > 0) {
    const dummySeat = dummyPositie ?? partnerVan(leiderPositie);
    reedsBehaaldeSlagen = gespeeldeSlagen.filter(
      (s) => s.winnaar === leiderPositie || s.winnaar === dummySeat
    ).length;
  }

  const tekort = Math.max(0, benodigdeSlagen - reedsBehaaldeSlagen - vasteSlagen);

  // Kies werkkleur: kleur met hoogste potentieel of lengte
  let werkkleur: Kleur = Kleur.Schoppen;
  let maxPotentieel = -1;
  for (const kleur of ALLE_KLEUREN) {
    const pot = kleurPotentieel[kleur].potentieel;
    if (pot > maxPotentieel) {
      maxPotentieel = pot;
      werkkleur = kleur;
    }
  }

  // Ophouden (Hold-up) regel in slag 1 of 2 als we dekking hebben (bijv. Aas)
  let moetOphouden = false;
  if (effectiefGespeeldeSlagenAantal < 2 && uitkomstKleur !== undefined && tekort > 0) {
    const leiderKaartenUitkomst = leiderHand.filter((k) => k.kleur === uitkomstKleur);
    const dummyKaartenUitkomst = dummyHand.filter((k) => k.kleur === uitkomstKleur);
    const heeftAasInUitkomst =
      leiderKaartenUitkomst.some((k) => k.rang === Rang.Aas) ||
      dummyKaartenUitkomst.some((k) => k.rang === Rang.Aas);
    if (heeftAasInUitkomst) {
      moetOphouden = true;
    }
  }

  const aanbevolenActie = tekort === 0
    ? `Incasseer direct beschikbare vaste slagen (${vasteSlagen}).`
    : `Ontwikkel werkkleur ${werkkleur} om tekort van ${tekort} slag(en) te overbruggen.`;

  let regelNaam = 'SA-speelplan (NBB Groen 9)';
  let toelichting = `${vasteSlagen} vaste slagen, ${tekort} tekort — werkkleur ${werkkleur} ontwikkelen`;

  if (moetOphouden && uitkomstKleur) {
    regelNaam = 'Ophouden (Hold-up)';
    toelichting = `Aas in ${uitkomstKleur} ophouden in slag 1 of 2 om verbinding met tegenstanders te verbreken`;
  } else if (tekort === 0) {
    regelNaam = 'Oogsten (Vaste slagen incasseren)';
    toelichting = `Voldoende vaste slagen (${vasteSlagen}) beschikbaar; incasseer direct`;
  }

  return {
    benodigdeSlagen,
    vasteSlagen,
    tekort,
    werkkleur,
    aanbevolenActie,
    moetOphouden,
    regelNaam,
    toelichting,
  };
}
