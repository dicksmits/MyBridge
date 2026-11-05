import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand } from '../types/cards';
import {
  evaluerenHand,
  berekenHcp,
  berekenZarPunten,
  berekenKleurlengtes,
} from './evaluator';

export interface NatuurlijkBiedOpties {
  minHcpVoorOpening?: number;
  minZarVoorOpening?: number;
  saMinHcp?: number;
  saMaxHcp?: number;
  vierKaartHoog?: boolean;
}

/**
 * Bepaalt of een hand voldoende kracht of verdeling heeft om de veiling te openen.
 *
 * Standaard drempels:
 * - 12+ Milton Work High Card Points (HCP)
 * - of Zar-telling >= 26 punten (uitzonderlijke distributie met minstens 8 HCP)
 */
export function kanOpenen(hand: Hand, opties?: NatuurlijkBiedOpties): boolean {
  const minHcp = opties?.minHcpVoorOpening ?? 12;
  const minZar = opties?.minZarVoorOpening ?? 26;

  const hcp = berekenHcp(hand);
  const zar = berekenZarPunten(hand);

  return hcp >= minHcp || (zar >= minZar && hcp >= 8);
}

/**
 * Bepaalt de natuurlijke opening van een hand conform standard bridge-principes
 * (WBF Laws of Duplicate Bridge 2017: Law 18A / Law 18E).
 *
 * Prioriteit:
 * 1. Onder de openingsdrempel -> Pas (Law 18A)
 * 2. 15-17 HCP en evenwichtig (4333, 4432, 5332) -> 1SA
 * 3. 5-kaart hoog (1♠ of 1♥; bij 5-5 hoogste eerst 1♠) of 4-kaart hoog indien optie actief
 * 4. Geen hoge kleur -> langste lage kleur (1♦ of 1♣)
 *    - Bij 4-4 in de lage kleuren: 1♦
 *    - Bij 3-3 in de lage kleuren: 1♣
 */
export function bepaalNatuurlijkeOpening(
  hand: Hand,
  opties?: NatuurlijkBiedOpties
): Bieding {
  if (!kanOpenen(hand, opties)) {
    return { type: BodType.Pas };
  }

  const lengtes = berekenKleurlengtes(hand);
  const schoppenLengte = lengtes[CardsKleur.Schoppen];
  const hartenLengte = lengtes[CardsKleur.Harten];
  const ruitenLengte = lengtes[CardsKleur.Ruiten];
  const klaverenLengte = lengtes[CardsKleur.Klaveren];

  const minHoogLengte = opties?.vierKaartHoog ? 4 : 5;

  // 1. Hoge kleuren (Majors): een 5-kaart hoog (of 4-kaart hoog indien optie actief)
  // wordt altijd direct geopend om de fit niet te verbergen
  const heeftSchoppen = schoppenLengte >= minHoogLengte;
  const heeftHarten = hartenLengte >= minHoogLengte;

  if (heeftSchoppen || heeftHarten) {
    if (heeftSchoppen && heeftHarten) {
      if (schoppenLengte > hartenLengte) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
      }
      if (hartenLengte > schoppenLengte) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
      }
      // Gelijk in lengte: bij 5-5 hoogste eerst (1♠), bij 4-4 laagste eerst (1♥ conform 4-krt hoog regels)
      if (schoppenLengte >= 5) {
        return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
      }
      return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
    }

    if (heeftSchoppen) {
      return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen };
    }
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten };
  }

  // 2. 1SA Opening bij evenwichtige verdeling (zonder 5-kaart hoog) en 15-17 HCP
  const beoordeling = evaluerenHand(hand);
  const saMin = opties?.saMinHcp ?? 15;
  const saMax = opties?.saMaxHcp ?? 17;

  if (beoordeling.evenwichtig && beoordeling.hcp >= saMin && beoordeling.hcp <= saMax) {
    return {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    };
  }

  // 3. Lage kleuren (Minors)
  // Langste minor eerst
  if (ruitenLengte > klaverenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten };
  }
  if (klaverenLengte > ruitenLengte) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
  }

  // Gelijke lengte in de lage kleuren:
  // - 4-4: open 1♦
  // - 3-3 (of korter): open 1♣
  if (ruitenLengte >= 4) {
    return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten };
  }
  return { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren };
}

/**
 * Handige alias voor bepaalNatuurlijkeOpening.
 */
export const bepaalOpeningsBod = bepaalNatuurlijkeOpening;
