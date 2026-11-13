import { Kleur, Rang, type Kaart } from '../types/cards';

export interface SASpeelplanInput {
  leiderHand: readonly Kaart[];
  dummyHand: readonly Kaart[];
  contractNiveau: number; // e.g. 3 for 3SA (needs 9 tricks)
  uitkomstKleur?: Kleur;
  gespeeldeSlagenAantal?: number;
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

/**
 * Analyseert een Sans-Atout contract speelplan (Vaste slagen, Werkkleur, Ophouden / Hold-up).
 * Gebaseerd op NBB Biedermeijer Groen Lesbrief 9.
 */
export function analyseerSASpeelplan(input: SASpeelplanInput): SASpeelplanResultaat {
  const { leiderHand, dummyHand, contractNiveau, uitkomstKleur, gespeeldeSlagenAantal = 0 } = input;
  const benodigdeSlagen = contractNiveau + 6;

  let vasteSlagen = 0;
  const kleurPotentieel: Record<Kleur, { vaste: number; potentieel: number; lengte: number }> = {
    [Kleur.Schoppen]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Harten]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Ruiten]: { vaste: 0, potentieel: 0, lengte: 0 },
    [Kleur.Klaveren]: { vaste: 0, potentieel: 0, lengte: 0 },
  };

  for (const kleur of ALLE_KLEUREN) {
    const gecombineerd = [
      ...leiderHand.filter((k) => k.kleur === kleur),
      ...dummyHand.filter((k) => k.kleur === kleur),
    ];
    const lengte = gecombineerd.length;
    kleurPotentieel[kleur].lengte = lengte;

    const heeftAas = gecombineerd.some((k) => k.rang === Rang.Aas);
    const heeftHeer = gecombineerd.some((k) => k.rang === Rang.Heer);
    const heeftVrouw = gecombineerd.some((k) => k.rang === Rang.Vrouw);
    const heeftBoer = gecombineerd.some((k) => k.rang === Rang.Boer);
    const heeftTien = gecombineerd.some((k) => k.rang === Rang.Tien);

    let vaste = 0;
    if (heeftAas) {
      vaste = 1;
      if (heeftHeer) {
        vaste = 2;
        if (heeftVrouw) {
          vaste = 3;
          if (heeftBoer) {
            vaste = 4;
            if (heeftTien) {
              vaste = 5;
            }
          }
        }
      }
    }
    vaste = Math.min(vaste, lengte);
    vasteSlagen += vaste;
    kleurPotentieel[kleur].vaste = vaste;

    let potentieel = vaste;
    if (heeftAas && heeftVrouw && !heeftHeer) potentieel += 1; // Snit
    if (lengte >= 5) potentieel += (lengte - 4); // Lengte
    kleurPotentieel[kleur].potentieel = Math.min(potentieel, lengte);
  }

  const tekort = Math.max(0, benodigdeSlagen - vasteSlagen);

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
  if (gespeeldeSlagenAantal < 2 && uitkomstKleur !== undefined && tekort > 0) {
    const leiderKaartenUitkomst = leiderHand.filter((k) => k.kleur === uitkomstKleur);
    const dummyKaartenUitkomst = dummyHand.filter((k) => k.kleur === uitkomstKleur);
    const heeftAasInUitkomst = leiderKaartenUitkomst.some((k) => k.rang === Rang.Aas) || dummyKaartenUitkomst.some((k) => k.rang === Rang.Aas);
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
