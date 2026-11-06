import type { Kaart } from '../types/cards';
import { Kleur, Rang } from '../types/cards';
import type { KaartSetOptie, KaartRugOptie, TaalOptie } from './playerPreferences';

export const KAART_SET_NAMES: Record<KaartSetOptie, string> = {
  'set1-2color': 'Set 1 (2 Kleuren - Standaard)',
  'set2-4color': 'Set 2 (4 Kleuren - Standaard)',
  'set3-2color': 'Set 3 (2 Kleuren - Klassiek)',
  'set4-4color': 'Set 4 (4 Kleuren - Klassiek)',
};

export const KAART_RUG_NAMES: Record<KaartRugOptie, string> = {
  blauw_grijs: 'Blauw / Grijs',
  groen_salie: 'Groen / Salie',
  lila_pastel: 'Lila / Pastel',
  terracotta_perzik: 'Terracotta / Perzik',
};

/**
 * Converteert een KaartRugOptie naar het relatieve afbeeldingspad.
 */
export function getCardBackPath(rug: KaartRugOptie = 'blauw_grijs'): string {
  const filenameMap: Record<KaartRugOptie, string> = {
    blauw_grijs: 'bridgekaart_rug_blauw_grijs.png',
    groen_salie: 'bridgekaart_rug_groen_salie.png',
    lila_pastel: 'bridgekaart_rug_lila_pastel.png',
    terracotta_perzik: 'bridgekaart_rug_terracotta_perzik.png',
  };
  const filename = filenameMap[rug] || filenameMap.blauw_grijs;
  return `/cardbacks/${filename}`;
}

/**
 * Converteert een Kaart + set + taal naar een SVG bestandspad.
 */
export function getCardAssetPath(
  kaart: Kaart,
  set: KaartSetOptie = 'set1-2color',
  taal: TaalOptie = 'nl'
): string {
  if (set === 'set1-2color' || set === 'set2-4color') {
    const kleurCodeMap: Record<Kleur, string> = {
      [Kleur.Schoppen]: 'S',
      [Kleur.Harten]: 'H',
      [Kleur.Ruiten]: 'D',
      [Kleur.Klaveren]: 'C',
    };
    const kleurCode = kleurCodeMap[kaart.kleur] || 'S';

    const rangCodeMap: Record<TaalOptie, Record<Rang, string>> = {
      nl: {
        [Rang.Aas]: 'A',
        [Rang.Heer]: 'H',
        [Rang.Vrouw]: 'V',
        [Rang.Boer]: 'B',
        [Rang.Tien]: '10',
        [Rang.Negen]: '9',
        [Rang.Acht]: '8',
        [Rang.Zeven]: '7',
        [Rang.Zes]: '6',
        [Rang.Vijf]: '5',
        [Rang.Vier]: '4',
        [Rang.Drie]: '3',
        [Rang.Twee]: '2',
      },
      en: {
        [Rang.Aas]: 'A',
        [Rang.Heer]: 'K',
        [Rang.Vrouw]: 'Q',
        [Rang.Boer]: 'J',
        [Rang.Tien]: '10',
        [Rang.Negen]: '9',
        [Rang.Acht]: '8',
        [Rang.Zeven]: '7',
        [Rang.Zes]: '6',
        [Rang.Vijf]: '5',
        [Rang.Vier]: '4',
        [Rang.Drie]: '3',
        [Rang.Twee]: '2',
      },
      de: {
        [Rang.Aas]: 'A',
        [Rang.Heer]: 'K',
        [Rang.Vrouw]: 'D',
        [Rang.Boer]: 'B',
        [Rang.Tien]: '10',
        [Rang.Negen]: '9',
        [Rang.Acht]: '8',
        [Rang.Zeven]: '7',
        [Rang.Zes]: '6',
        [Rang.Vijf]: '5',
        [Rang.Vier]: '4',
        [Rang.Drie]: '3',
        [Rang.Twee]: '2',
      },
      fr: {
        [Rang.Aas]: 'A',
        [Rang.Heer]: 'R',
        [Rang.Vrouw]: 'D',
        [Rang.Boer]: 'V',
        [Rang.Tien]: '10',
        [Rang.Negen]: '9',
        [Rang.Acht]: '8',
        [Rang.Zeven]: '7',
        [Rang.Zes]: '6',
        [Rang.Vijf]: '5',
        [Rang.Vier]: '4',
        [Rang.Drie]: '3',
        [Rang.Twee]: '2',
      },
    };

    const langMap = rangCodeMap[taal] || rangCodeMap.nl;
    const rangCode = langMap[kaart.rang] || String(kaart.rang);

    return `/cards/${set}/${taal}/${kleurCode}_${rangCode}.svg`;
  }

  // Voor set3-2color en set4-4color: spades_ace.svg, hearts_king.svg, etc.
  const suitNameMap: Record<Kleur, string> = {
    [Kleur.Schoppen]: 'spades',
    [Kleur.Harten]: 'hearts',
    [Kleur.Ruiten]: 'diamonds',
    [Kleur.Klaveren]: 'clubs',
  };
  const suitName = suitNameMap[kaart.kleur] || 'spades';

  const rankNameMap: Record<Rang, string> = {
    [Rang.Aas]: 'ace',
    [Rang.Heer]: 'king',
    [Rang.Vrouw]: 'queen',
    [Rang.Boer]: 'jack',
    [Rang.Tien]: '10',
    [Rang.Negen]: '9',
    [Rang.Acht]: '8',
    [Rang.Zeven]: '7',
    [Rang.Zes]: '6',
    [Rang.Vijf]: '5',
    [Rang.Vier]: '4',
    [Rang.Drie]: '3',
    [Rang.Twee]: '2',
  };
  const rankName = rankNameMap[kaart.rang] || String(kaart.rang);

  return `/cards/${set}/${taal}/${suitName}_${rankName}.svg`;
}
