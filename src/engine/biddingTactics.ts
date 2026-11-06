import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type PartijKwetsbaarheid,
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand } from '../types/cards';
import { berekenHcp, berekenKleurlengtes } from './evaluator';

/**
 * Sessie 55: Tactische & Heuristische Laag conform Architectuurdocument Module 3.
 *
 * Behandelt:
 * 1. Kwetsbaarheidstactiek ("Niet kwetsbaar tegen wel" -> agressievere drempel).
 * 2. Preëmptieve openingen (blokboden op 3-hoogte met 7-kaart).
 * 3. De Wet van de Totale Slagen (Law of Total Tricks).
 */

export type KwetsbaarheidSituatie = 'gunstig' | 'ongunstig' | 'neutraal';

/**
 * Evalueert de relatieve kwetsbaarheid van beide partijen.
 * - 'gunstig': wij niet kwetsbaar, zij wel kwetsbaar ("groen tegen rood").
 * - 'ongunstig': wij wel kwetsbaar, zij niet kwetsbaar ("rood tegen groen").
 * - 'neutraal': beide partijen hebben gelijke kwetsbaarheid (beide wel of beide niet).
 */
export function bepaalKwetsbaarheidSituatie(
  kwetsbaarheid?: PartijKwetsbaarheid
): KwetsbaarheidSituatie {
  if (!kwetsbaarheid) return 'neutraal';
  if (!kwetsbaarheid.wij && kwetsbaarheid.zij) return 'gunstig';
  if (kwetsbaarheid.wij && !kwetsbaarheid.zij) return 'ongunstig';
  return 'neutraal';
}

/**
 * Berekent de HCP-agressiemodifier op basis van de kwetsbaarheidssituatie.
 * - 'gunstig': -2 HCP (drempel voor preempts en lichte volgboden zakt met 2 à 3 punten).
 * - 'ongunstig': +1 HCP (conservatievere drempels wegens hogere down-straffen).
 * - 'neutraal': 0 HCP.
 */
export function berekenAgressieModifier(
  kwetsbaarheid?: PartijKwetsbaarheid
): number {
  const sit = bepaalKwetsbaarheidSituatie(kwetsbaarheid);
  if (sit === 'gunstig') return -2;
  if (sit === 'ongunstig') return 1;
  return 0;
}

/**
 * Bepaalt het aanbevolen biedniveau volgens de Wet van de Totale Slagen.
 * - 8 troeven samen: niveau 2 (8 slagen)
 * - 9 troeven samen: niveau 3 (9 slagen)
 * - 10 troeven samen: niveau 4 (10 slagen)
 */
export function wetVanTotaleSlagenNiveau(totaleTroeven: number): number {
  if (totaleTroeven >= 10) return 4;
  if (totaleTroeven === 9) return 3;
  if (totaleTroeven === 8) return 2;
  return 1;
}

/**
 * Bepaalt of een hand geschikt is voor een preëmptieve opening op 3-hoogte (blokbod).
 *
 * Vereisten conform WBF Duplicate Bridge standaard:
 * - Minimaal een 7-kaart in de preëmptkleur.
 * - Puntenbereik ca. 6-10 HCP (bij gunstige kwetsbaarheid verlaagd naar 5-10 HCP; bij ongunstig minstens 7-8 HCP).
 * - Geen 4-kaart in een andere hoge kleur (om niet de major-fit te verbergen).
 */
export function isPreemptGeschikt(
  hand: Hand,
  cardsKleur: CardsKleur,
  niveau = 3,
  kwetsbaarheid?: PartijKwetsbaarheid
): boolean {
  if (niveau !== 3) return false;

  const lengtes = berekenKleurlengtes(hand);
  const kleurlengte = lengtes[cardsKleur] ?? 0;
  if (kleurlengte < 7) return false;

  // Geen 4-kaart in een andere major
  if (cardsKleur !== CardsKleur.Schoppen && (lengtes[CardsKleur.Schoppen] ?? 0) >= 4) {
    return false;
  }
  if (cardsKleur !== CardsKleur.Harten && (lengtes[CardsKleur.Harten] ?? 0) >= 4) {
    return false;
  }

  const hcp = berekenHcp(hand);
  const sit = bepaalKwetsbaarheidSituatie(kwetsbaarheid);

  let minHcp = 6;
  let maxHcp = 10;

  if (sit === 'gunstig') {
    minHcp = 5;
  } else if (sit === 'ongunstig') {
    minHcp = 7;
    maxHcp = 11;
  }

  return hcp >= minHcp && hcp <= maxHcp;
}

const CARDS_TO_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

/**
 * Bepaalt of een openingshand preëmptief geopend kan worden op 3-hoogte.
 */
export function bepaalPreemptOpening(
  hand: Hand,
  kwetsbaarheid?: PartijKwetsbaarheid
): Bieding | null {
  // Volgorde van controle: Schoppen, Harten, Ruiten, Klaveren
  const kleuren: CardsKleur[] = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];

  for (const kleur of kleuren) {
    if (isPreemptGeschikt(hand, kleur, 3, kwetsbaarheid)) {
      return {
        type: BodType.Bod,
        niveau: 3,
        kleur: CARDS_TO_BIED_KLEUR[kleur],
      };
    }
  }

  return null;
}
