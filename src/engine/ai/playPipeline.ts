/**
 * Gelaagde AI-pipeline voor kaartkeuze tijdens het afspelen (Law 44/45).
 *
 * Bevat een modulaire 3-laags architectuur:
 * - Laag 1: Wettelijk filter (Law 44: Manner of Play, kleur bekennen).
 * - Laag 2: Heuristieken en bridge-wijsheid (2e man laag, 3e man hoog, 4e man goedkoop winnen of duiken, winstkaarten incasseren).
 * - Laag 3: Analytische hook voor solvers (WASM Double Dummy Solver / Monte Carlo).
 */

import { Deal, Kaart, Kleur, Rang, Speler } from '../../types/cards';

export type AnalytischeKiezer = (
  context: SpeelContext
) => Promise<Kaart | undefined> | Kaart | undefined;

export interface SpeelContext {
  huidigeSlag: readonly Kaart[];
  legaleKaarten: readonly Kaart[];
  troef?: Kleur;
  hand?: readonly Kaart[];
  positie?: Speler;
  deal?: Deal;
  analytischeKiezer?: AnalytischeKiezer;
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
    const huidigeWinnaar = bepaalHuidigeSlagWinnaar(huidigeSlag, troef);

    if (huidigeWinnaar) {
      const winnendeKaarten = gesorteerdOplopend.filter((k) =>
        verslaatKaart(k, huidigeWinnaar, voorgespeeld, troef)
      );

      if (winnendeKaarten.length > 0) {
        // Goedkoopste winnaar (laagste kaart die nog steeds wint)
        return winnendeKaarten[0];
      }
    }

    // Kan niet winnen: duiken met de laagste kaart
    return gesorteerdOplopend[0];
  }

  // 3e Hand ("Derde man doet wat hij kan"):
  if (positieInSlag === 2) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const inKleur = gesorteerdAflopend.filter((k) => k.kleur === voorgespeeld);

    if (inKleur.length > 0) {
      // Speel hoogste kaart om de slag te winnen of een hoge kaart bij de 4e man af te dwingen
      return inKleur[0];
    }

    // Renonce: indien troef aanwezig is, introeven met laagste troef
    if (troef) {
      const troeven = gesorteerdOplopend.filter((k) => k.kleur === troef);
      if (troeven.length > 0) {
        return troeven[0];
      }
    }

    // Geen troef of renonce: gooi laagste kaart bij (afleggen)
    return gesorteerdOplopend[0];
  }

  // 2e Hand ("Tweede man laag"):
  if (positieInSlag === 1) {
    const voorgespeeld = huidigeSlag[0].kleur;
    const inKleur = gesorteerdOplopend.filter((k) => k.kleur === voorgespeeld);

    if (inKleur.length > 0) {
      // Tweede man laag
      return inKleur[0];
    }

    // Renonce: laagste kaart
    return gesorteerdOplopend[0];
  }

  // 1e Hand (Uitkomst / voorspelen):
  if (positieInSlag === 0) {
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
