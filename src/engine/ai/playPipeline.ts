/**
 * Gelaagde AI-pipeline voor kaartkeuze tijdens het afspelen (Law 44/45).
 *
 * Bevat een modulaire 3-laags architectuur:
 * - Laag 1: Wettelijk filter (Law 44: Manner of Play, kleur bekennen).
 * - Laag 2: Heuristieken en bridge-wijsheid (2e man laag, 3e man hoog, 4e man goedkoop winnen of duiken, winstkaarten incasseren).
 * - Laag 3: Analytische hook voor solvers (WASM Double Dummy Solver / Monte Carlo).
 */

import { Deal, Kaart, Kleur, Rang, Speler } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import type { PlanVanAanpak } from './planVanAanpak';

export type AnalytischeKiezer = (
  context: SpeelContext
) => Promise<Kaart | undefined> | Kaart | undefined;

export interface GespeeldeSlagInfo {
  winnaar: Speler;
  winnendeKaart: Kaart;
  voorgespeeldeKleur: Kleur;
  troef?: Kleur;
}

export interface SpeelContext {
  huidigeSlag: readonly Kaart[];
  legaleKaarten: readonly Kaart[];
  troef?: Kleur;
  hand?: readonly Kaart[];
  positie?: Speler;
  deal?: Deal;
  dummy?: readonly Kaart[];
  dummyPositie?: Speler;
  leiderPositie?: Speler;
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  analytischeKiezer?: AnalytischeKiezer;
  biedverloop?: readonly Bid[];
  planVanAanpak?: PlanVanAanpak;
}

const RANG_WAARDEN: Readonly<Record<Rang, number>> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

export function rangWaarde(rang: Rang): number {
  return RANG_WAARDEN[rang] ?? 0;
}

export function zijnKaartenGelijk(a: Kaart, b: Kaart): boolean {
  return a.kleur === b.kleur && a.rang === b.rang;
}

/**
 * Bepaalt de huidige hoogste/winnende kaart in een (onvolledige) slag conform Law 44E en 44F.
 */
export function bepaalHuidigeSlagWinnaar(
  slag: readonly Kaart[],
  troef?: Kleur
): Kaart | undefined {
  if (slag.length === 0) return undefined;

  const voorgespeeld = slag[0].kleur;

  // Law 44E: hoogste troef wint
  if (troef) {
    const troeven = slag.filter((k) => k.kleur === troef);
    if (troeven.length > 0) {
      return troeven.reduce((hoogste, k) =>
        rangWaarde(k.rang) > rangWaarde(hoogste.rang) ? k : hoogste
      );
    }
  }

  // Law 44F: hoogste kaart van voorgespeelde kleur wint
  const zelfdeKleur = slag.filter((k) => k.kleur === voorgespeeld);
  return zelfdeKleur.reduce((hoogste, k) =>
    rangWaarde(k.rang) > rangWaarde(hoogste.rang) ? k : hoogste
  );
}

/**
 * Controleert of een kandidaat-kaart de huidige winnaar in de slag verslaat.
 */
export function verslaatKaart(
  kandidaat: Kaart,
  huidigeWinnaar: Kaart,
  voorgespeeldeKleur: Kleur,
  troef?: Kleur
): boolean {
  if (troef) {
    if (huidigeWinnaar.kleur === troef) {
      return (
        kandidaat.kleur === troef &&
        rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang)
      );
    }
    // Huidige winnaar is geen troef
    if (kandidaat.kleur === troef) {
      return true; // Introeven
    }
  }

  // Geen troef of beiden niet-troef
  return (
    kandidaat.kleur === voorgespeeldeKleur &&
    rangWaarde(kandidaat.rang) > rangWaarde(huidigeWinnaar.rang)
  );
}

/**
 * Kiest een klein, waardeloos nevenkleurkaartje ("vuiltje wegduwen") bij renonce,
 * om te voorkomen dat waardevolle troeven onnodig worden verspild of onderovertroefd.
 */
export function kiesLaagsteVuiltje(
  legaleKaarten: readonly Kaart[],
  troef?: Kleur
): Kaart {
  // Filter niet-troef kaarten (nevenkleuren)
  const nevenKaarten = troef
    ? legaleKaarten.filter((k) => k.kleur !== troef)
    : [...legaleKaarten];

  if (nevenKaarten.length > 0) {
    // Sorteer nevenkleuren oplopend op rangwaarde en kies de laagste
    return nevenKaarten.reduce((laagste, k) =>
      rangWaarde(k.rang) < rangWaarde(laagste.rang) ? k : laagste
    );
  }

  // Als de speler uitsluitend nog troeven bezit, kan niet anders dan de laagste troef gespeeld worden
  return legaleKaarten.reduce((laagste, k) =>
    rangWaarde(k.rang) < rangWaarde(laagste.rang) ? k : laagste
  );
}

/**
 * Evalueert de kaartkeuze volgens de 3-laags gelaagde pipeline.
 */
export async function evalueerSpeelKaartPipeline(
  context: SpeelContext
): Promise<Kaart> {
  const { huidigeSlag, legaleKaarten, troef, analytischeKiezer } = context;

  // -------------------------------------------------------------
  // LAAG 1: Wettelijk Filter (WBF Law 44: Manner of Play)
  // -------------------------------------------------------------
  if (!legaleKaarten || legaleKaarten.length === 0) {
    throw new Error('Geen legale kaarten beschikbaar om te spelen (Law 44 schending).');
  }

  // Als er slechts 1 legale kaart is, is er geen keuzevrijheid (gedwongen zet)
  if (legaleKaarten.length === 1) {
    return legaleKaarten[0];
  }

  // -------------------------------------------------------------
  // LAAG 3: Analytische Hook (WASM Double Dummy Solver / Monte Carlo)
  // -------------------------------------------------------------
  if (analytischeKiezer) {
    try {
      const aanbeveling = await analytischeKiezer(context);
      if (
        aanbeveling &&
        legaleKaarten.some((k) => zijnKaartenGelijk(k, aanbeveling))
      ) {
        return aanbeveling;
      }
    } catch {
      // Bij solver exceptions geruisloos terugvallen naar Laag 2 (Robuustheid)
    }
  }

  // -------------------------------------------------------------
  // LAAG 2: Heuristieken en Bridge-wijsheid
  // -------------------------------------------------------------
  const positieInSlag = huidigeSlag.length; // 0 = 1e hand, 1 = 2e hand, 2 = 3e hand, 3 = 4e hand

  // Sorteerhulpfuncties
  const gesorteerdOplopend = [...legaleKaarten].sort(
    (a, b) => rangWaarde(a.rang) - rangWaarde(b.rang)
  );
  const gesorteerdAflopend = [...legaleKaarten].sort(
    (a, b) => rangWaarde(b.rang) - rangWaarde(a.rang)
  );

  // 4e Hand (Slag afsluiten):
  if (positieInSlag === 3) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);
    const huidigeWinnaar = bepaalHuidigeSlagWinnaar(huidigeSlag, troef);

    if (huidigeWinnaar) {
      // In 4e hand is huidigeSlag[1] (2e man) de partner van de 4e hand.
      // Als partner reeds wint, hoeft de 4e hand de slag niet meer te overtroeven (zuinig afspelen).
      const isPartnerWinnend = zijnKaartenGelijk(huidigeWinnaar, huidigeSlag[1]);
      if (isPartnerWinnend) {
        if (inKleurOplopend.length > 0) {
          return inKleurOplopend[0];
        }
        // Renonce: partner wint de slag al veilig -> gooi een vuiltje weg (nooit troef verspillen!)
        return kiesLaagsteVuiltje(legaleKaarten, troef);
      }

      // Partner wint niet: zoek kaarten die de huidige slagwinnaar verslaan
      const winnendeKaarten = gesorteerdOplopend.filter((k) =>
        verslaatKaart(k, huidigeWinnaar, voorgespeeld, troef)
      );

      if (winnendeKaarten.length > 0) {
        // Goedkoopste winnaar (laagste kaart die nog steeds wint)
        return winnendeKaarten[0];
      }
    }

    // Kan niet winnen: duiken
    // Als we de kleur kunnen bekennen, speel laagste in kleur
    if (inKleurOplopend.length > 0) {
      return inKleurOplopend[0];
    }
    // Renonce en we kunnen niet winnen: gooi een vuiltje weg, nooit onderovertroeven!
    return kiesLaagsteVuiltje(legaleKaarten, troef);
  }

  // 3e Hand ("Derde man doet wat hij kan", tenzij partner al winnend is):
  if (positieInSlag === 2) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const partnerKaart = huidigeSlag[0];
    const opponentKaart = huidigeSlag[1];

    const inKleurAflopend = gesorteerdAflopend.filter((k) => k.kleur === voorgespeeld);
    const inKleurOplopend = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);

    const huidigeWinnaar = bepaalHuidigeSlagWinnaar([partnerKaart, opponentKaart], troef);
    const partnerIsWinnend = !!huidigeWinnaar && zijnKaartenGelijk(huidigeWinnaar, partnerKaart);

    if (partnerIsWinnend) {
      // Partner (1e hand) staat voorlopig voor. Controleer of partner's kaart een zekere winnaar is:
      let partnerZekerWinnend = false;

      // 1. Partner heeft Aas gespeeld (hoogste rang, in kleur niet te verslaan)
      if (partnerKaart.rang === Rang.Aas) {
        partnerZekerWinnend = true;
      }
      // 2. Partner heeft Heer gespeeld:
      // - Als 3e hand zelf het Aas bezit, kan 4e hand geen Aas hebben; partner's Heer is gegarandeerd meester.
      // - Zuinig blijven: crash nooit Aas of Vrouw onder partner's Heer.
      else if (partnerKaart.rang === Rang.Heer) {
        partnerZekerWinnend = true;
      }
      // 3. Partner leidt een honneur (>= 10) en Dummy (4e hand) bezit geen kaarten die partner kunnen verslaan
      else if (context.dummy && context.dummy.length > 0) {
        const dummyInKleur = context.dummy.filter((k) => k.kleur === voorgespeeld);
        const dummyKanVerslaan = dummyInKleur.some((k) =>
          verslaatKaart(k, partnerKaart, voorgespeeld, troef)
        );
        if (!dummyKanVerslaan && rangWaarde(partnerKaart.rang) >= rangWaarde(Rang.Tien)) {
          partnerZekerWinnend = true;
        }
      }

      if (partnerZekerWinnend) {
        // Zuinig afspelen: leg laagste kaart in kleur bij, of gooi vuiltje weg bij renonce (partner niet introeven!)
        return inKleurOplopend.length > 0
          ? inKleurOplopend[0]
          : kiesLaagsteVuiltje(legaleKaarten, troef);
      }
    } else {
      // Opponent (2e hand) staat voorlopig voor.
      // Kan 3e hand opponentKaart verslaan in de gevraagde kleur?
      if (inKleurAflopend.length > 0) {
        const kanVerslaan = inKleurAflopend.some((k) =>
          verslaatKaart(k, opponentKaart, voorgespeeld, troef)
        );
        if (!kanVerslaan) {
          // Opponent heeft een onverslaanbare kaart gespeeld (bijv. Aas).
          // Verspil geen hoge kaarten (zoals Heer of Vrouw) onder opponent's Aas, maar duik zuinig met de laagste kaart!
          return inKleurOplopend[0];
        }
      }
    }

    // Reguliere "Derde man hoog" in kleur als we de slag nog moeten bevechten:
    if (inKleurAflopend.length > 0) {
      return inKleurAflopend[0];
    }

    // Renonce: we kunnen de gevraagde kleur niet bekennen
    if (troef && !partnerIsWinnend) {
      // Controleer of de tegenstander (2e hand) al heeft getroefd
      const tegenstanderHeeftGetroefd = opponentKaart.kleur === troef;
      const winnendeTroeven = gesorteerdOplopend.filter(
        (k) =>
          k.kleur === troef &&
          (!tegenstanderHeeftGetroefd ||
            rangWaarde(k.rang) > rangWaarde(opponentKaart.rang))
      );

      if (winnendeTroeven.length > 0) {
        // Introeven / overtroeven met de laagste winnende troef
        return winnendeTroeven[0];
      }

      // Kan de troef van tegenstander niet overtreffen: NOOIT onderovertroeven!
      // Gooi een waardeloos vuiltje weg in een nevenkleur.
      return kiesLaagsteVuiltje(legaleKaarten, troef);
    }

    // Geen troef of renonce en partner wint: gooi laagste vuiltje af (afleggen)
    return kiesLaagsteVuiltje(legaleKaarten, troef);
  }

  // 2e Hand ("Tweede man laag"):
  if (positieInSlag === 1) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const inKleur = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);

    if (inKleur.length > 0) {
      // Tweede man laag
      return inKleur[0];
    }

    // Renonce: gooi laagste vuiltje weg in nevenkleur
    return kiesLaagsteVuiltje(legaleKaarten, troef);
  }

  // 1e Hand (Uitkomst / voorspelen):
  if (positieInSlag === 0) {
    // Indien het Plan van Aanpak van de leider aangeeft dat troeven getrokken moeten worden:
    if (context.planVanAanpak?.troefTrekkenNodig && troef) {
      const troeven = gesorteerdAflopend.filter((k) => k.kleur === troef);
      if (troeven.length > 0) {
        return troeven[0];
      }
    }

    // Indien in het bezit van een Aas (directe winstkaart), incasseer deze
    const azen = legaleKaarten.filter((k) => k.rang === Rang.Aas);
    if (azen.length > 0) {
      return azen[0];
    }

    // Standaard: speel laagste kaart of eerste kaart
    return gesorteerdOplopend[0];
  }

  // Fallback (veiligheidshalve altijd legaal)
  return legaleKaarten[0];
}
