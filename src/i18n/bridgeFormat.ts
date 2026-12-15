/**
 * Sessie 133: Taalafhankelijke Bridge-notatieformatters (NL / EN / FR).
 *
 * Intern draait de engine altijd op canonieke waarden:
 * - Kleuren: S / H / D / C (Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren)
 * - Rangen: A / K / Q / J / 10 (T) / 9..2
 * - Biedingen: 1NT, X, XX, PASS (Law 18A & Law 18E)
 * - Windrichtingen: N / E / S / W ('north' | 'east' | 'south' | 'west')
 *
 * Deze module vertaalt die interne representaties naar gelokaliseerde weergave voor NL, EN en FR.
 */

import { Kleur, Rang, KLEUR_VERTALINGEN, type Kaart, type Speler } from '../types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedCall,
  type Bod,
} from '../types/bidding';
import { STANDAARD_TAAL, type OndersteundeTaal } from './index';

const HONNEUR_PER_TAAL: Readonly<
  Record<OndersteundeTaal, Readonly<Record<'A' | 'K' | 'Q' | 'J', string>>>
> = {
  nl: { A: 'A', K: 'H', Q: 'V', J: 'B' },
  en: { A: 'A', K: 'K', Q: 'Q', J: 'J' },
  fr: { A: 'A', K: 'R', Q: 'D', J: 'V' },
};

const KLEUR_SYMBOLEN_MAP: Readonly<Record<Kleur, string>> = {
  [Kleur.Schoppen]: '♠',
  [Kleur.Harten]: '♥',
  [Kleur.Ruiten]: '♦',
  [Kleur.Klaveren]: '♣',
};

const WINDRICHTING_KORT_MAP: Readonly<
  Record<OndersteundeTaal, Readonly<Record<Speler, string>>>
> = {
  nl: { north: 'N', east: 'O', south: 'Z', west: 'W' },
  en: { north: 'N', east: 'E', south: 'S', west: 'W' },
  fr: { north: 'N', east: 'E', south: 'S', west: 'O' },
};

const WINDRICHTING_VOLLEDIG_MAP: Readonly<
  Record<OndersteundeTaal, Readonly<Record<Speler, string>>>
> = {
  nl: { north: 'Noord', east: 'Oost', south: 'Zuid', west: 'West' },
  en: { north: 'North', east: 'East', south: 'South', west: 'West' },
  fr: { north: 'Nord', east: 'Est', south: 'Sud', west: 'Ouest' },
};

function normaliseerRangCode(rank: Rang | string): string {
  const r = String(rank).trim().toUpperCase();
  if (r === 'A' || r === 'AAS' || r === 'ACE' || r === 'AS') return 'A';
  if (r === 'K' || r === 'H' || r === 'R' || r === 'HEER' || r === 'KING' || r === 'ROI') return 'K';
  if (r === 'Q' || r === 'V' || r === 'D' || r === 'VROUW' || r === 'QUEEN' || r === 'DAME') {
    // Let op: in het Frans is 'V' Valet (Boer), maar intern gebruikt de engine 'Q'/'J'.
    // Daarom mappen we 'Q' en 'D' naar 'Q'; losse 'V' behandelen we als Vrouw (NL) omdat intern 'J' voor Boer staat.
    return 'Q';
  }
  if (r === 'J' || r === 'B' || r === 'BOER' || r === 'JACK' || r === 'VALET') return 'J';
  if (r === 'T' || r === '10') return '10';
  return r;
}

function normaliseerKleurCode(kleurInput: Kleur | string): Kleur {
  const k = String(kleurInput).trim().toLowerCase();
  if (k === 'schoppen' || k === 'spades' || k === 'spade' || k === 's' || k === '♠' || k === 'p' || k === 'pique') {
    return Kleur.Schoppen;
  }
  if (k === 'harten' || k === 'hearts' || k === 'heart' || k === 'h' || k === '♥' || k === 'cœur' || k === 'coeur') {
    return Kleur.Harten;
  }
  if (k === 'ruiten' || k === 'diamonds' || k === 'diamond' || k === 'd' || k === 'r' || k === '♦' || k === 'carreau') {
    return Kleur.Ruiten;
  }
  return Kleur.Klaveren;
}

/**
 * Formatteert een kaartrang of honneur per taal:
 * - NL: `A / H / V / B / 10`
 * - EN: `A / K / Q / J / 10`
 * - FR: `A / R / D / V / 10`
 */
export function formatHonneur(
  rank: Rang | string,
  taal: OndersteundeTaal = STANDAARD_TAAL
): string {
  const norm = normaliseerRangCode(rank);
  const map = HONNEUR_PER_TAAL[taal] ?? HONNEUR_PER_TAAL.nl;
  if (norm === 'A' || norm === 'K' || norm === 'Q' || norm === 'J') {
    return map[norm];
  }
  return norm;
}

/**
 * Formatteert een `Kaart`-object of compacte kaartstring (bijv. `'SK'`, `'♠K'`, `'HQ'`, `'DJ'`)
 * naar taalafhankelijke bridge-notatie (`♠H` voor NL, `♠K` voor EN, `♠R` voor FR).
 */
export function formatKaart(
  kaart: Kaart | string,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  opties?: { gebruikLetters?: boolean }
): string {
  let kleur: Kleur;
  let rangCode: string;

  if (typeof kaart === 'string') {
    const schoon = kaart.trim();
    const eersteChar = schoon.charAt(0);
    const rest = schoon.slice(1).trim();
    kleur = normaliseerKleurCode(eersteChar);
    rangCode = rest;
  } else {
    kleur = kaart.kleur;
    rangCode = kaart.rang;
  }

  const geformatteerdeRang = formatHonneur(rangCode, taal);
  if (opties?.gebruikLetters) {
    const kleurLetter =
      KLEUR_VERTALINGEN[taal]?.[kleur]?.letter ??
      KLEUR_VERTALINGEN.nl[kleur].letter;
    return `${kleurLetter}${geformatteerdeRang}`;
  }

  const symbool = KLEUR_SYMBOLEN_MAP[kleur] ?? '♠';
  return `${symbool}${geformatteerdeRang}`;
}

function formatPassPerTaal(taal: OndersteundeTaal): string {
  if (taal === 'en') return 'Pass';
  if (taal === 'fr') return 'Passe';
  return 'Pas';
}

function formatDoublePerTaal(taal: OndersteundeTaal): string {
  // Law 19A (Doubles): 'D' in NL, 'X' in EN/FR
  return taal === 'nl' ? 'D' : 'X';
}

function formatRedoublePerTaal(taal: OndersteundeTaal): string {
  // Law 19B (Redoubles): 'RD' in NL, 'XX' in EN/FR
  return taal === 'nl' ? 'RD' : 'XX';
}

function formatSansAtoutPerTaal(niveau: number | string, taal: OndersteundeTaal): string {
  // Law 18E (Rank of the Denominations): No Trump ('NT' in EN, 'SA' in NL/FR)
  const suffix = taal === 'en' ? 'NT' : 'SA';
  return `${niveau}${suffix}`;
}

function formatKleurBodPerTaal(
  niveau: number | string,
  kleur: Kleur,
  taal: OndersteundeTaal,
  gebruikKleurLetters?: boolean
): string {
  if (gebruikKleurLetters) {
    const letter =
      KLEUR_VERTALINGEN[taal]?.[kleur]?.letter ??
      KLEUR_VERTALINGEN.nl[kleur].letter;
    return `${niveau}${letter}`;
  }
  return `${niveau}${KLEUR_SYMBOLEN_MAP[kleur]}`;
}

/**
 * Formatteert een bod (`'1NT'`, `'X'`, `'XX'`, `'PASS'`, `'2H'`, `Bieding`, `BiedCall`, `Bod`)
 * conform WBF Law 18A (Proper Form of a Call) en Law 18E (Rank of the Denominations):
 * - NL: `1SA / D / RD / Pas`
 * - EN: `1NT / X / XX / Pass`
 * - FR: `1SA / X / XX / Passe`
 */
export function formatBod(
  bod: Bieding | BiedCall | Bod | string,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  opties?: { gebruikKleurLetters?: boolean }
): string {
  // 1. String-input
  if (typeof bod === 'string') {
    const s = bod.trim().toUpperCase();
    if (s === 'P' || s === 'PAS' || s === 'PASS' || s === 'PASSE') {
      return formatPassPerTaal(taal);
    }
    if (s === 'X' || s === 'D' || s === 'DBL' || s === 'DOUBLE' || s === 'DOUBLET' || s === 'CONTRE') {
      return formatDoublePerTaal(taal);
    }
    if (
      s === 'XX' ||
      s === 'RD' ||
      s === 'RDBL' ||
      s === 'REDOUBLE' ||
      s === 'REDOUBLET' ||
      s === 'SURCONTRE'
    ) {
      return formatRedoublePerTaal(taal);
    }

    const match = /^([1-7])\s*(NT|SA|S|H|D|C|R|K|♠|♥|♦|♣|SCHOPPEN|HARTEN|RUITEN|KLAVEREN|SPADES|HEARTS|DIAMONDS|CLUBS|SANS_ATOUT)$/i.exec(
      s
    );
    if (match) {
      const niveau = match[1];
      const denom = match[2].toUpperCase();
      if (denom === 'NT' || denom === 'SA' || denom === 'SANS_ATOUT') {
        return formatSansAtoutPerTaal(niveau, taal);
      }
      const kleur = normaliseerKleurCode(denom);
      return formatKleurBodPerTaal(niveau, kleur, taal, opties?.gebruikKleurLetters);
    }

    return bod;
  }

  // 2. BiedCall-object ({ callType, bieder, bod? })
  if ('callType' in bod) {
    if (bod.callType === 'pass') return formatPassPerTaal(taal);
    if (bod.callType === 'double') return formatDoublePerTaal(taal);
    if (bod.callType === 'redouble') return formatRedoublePerTaal(taal);
    if (bod.callType === 'bid' && bod.bod) {
      return formatBod(bod.bod, taal, opties);
    }
    return formatPassPerTaal(taal);
  }

  // 3. Bieding-object ({ type, niveau?, kleur?, isSansAtout? })
  if ('type' in bod) {
    if (bod.type === BodType.Pas) return formatPassPerTaal(taal);
    if (bod.type === BodType.Double) return formatDoublePerTaal(taal);
    if (bod.type === BodType.Redouble) return formatRedoublePerTaal(taal);
    if (bod.type === BodType.Bod && bod.niveau) {
      if (bod.isSansAtout || bod.kleur === BiedKleur.SansAtout) {
        return formatSansAtoutPerTaal(bod.niveau, taal);
      }
      if (bod.kleur) {
        const kleur = normaliseerKleurCode(bod.kleur);
        return formatKleurBodPerTaal(bod.niveau, kleur, taal, opties?.gebruikKleurLetters);
      }
    }
    return formatPassPerTaal(taal);
  }

  // 4. Bod-object ({ bieder, niveau, kleur })
  if ('niveau' in bod && 'kleur' in bod) {
    if (bod.kleur === 'notrump') {
      return formatSansAtoutPerTaal(bod.niveau, taal);
    }
    const kleur = normaliseerKleurCode(bod.kleur);
    return formatKleurBodPerTaal(bod.niveau, kleur, taal, opties?.gebruikKleurLetters);
  }

  return formatPassPerTaal(taal);
}

function normaliseerWindrichting(dir: Speler | string): Speler {
  const d = String(dir).trim().toLowerCase();
  if (d === 'north' || d === 'n' || d === 'noord' || d === 'nord') return 'north';
  if (d === 'east' || d === 'e' || d === 'o' || d === 'oost' || d === 'est') return 'east';
  if (d === 'south' || d === 's' || d === 'z' || d === 'zuid' || d === 'sud') return 'south';
  if (d === 'west' || d === 'w' || d === 'ouest') return 'west';
  return 'north';
}

/**
 * Formatteert een windrichting (`'north' | 'east' | 'south' | 'west'` of `'N' | 'E' | 'S' | 'W'`)
 * naar taalafhankelijke notatie:
 * - NL: `N / O / Z / W` (of volledig: `Noord / Oost / Zuid / West`)
 * - EN: `N / E / S / W` (of volledig: `North / East / South / West`)
 * - FR: `N / E / S / O` (of volledig: `Nord / Est / Sud / Ouest`)
 */
export function formatWindrichting(
  dir: Speler | string,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  opties?: { volledig?: boolean }
): string {
  const speler = normaliseerWindrichting(dir);
  if (opties?.volledig) {
    const map = WINDRICHTING_VOLLEDIG_MAP[taal] ?? WINDRICHTING_VOLLEDIG_MAP.nl;
    return map[speler];
  }
  const map = WINDRICHTING_KORT_MAP[taal] ?? WINDRICHTING_KORT_MAP.nl;
  return map[speler];
}

const LIJN_KORT_MAP: Readonly<
  Record<OndersteundeTaal, Readonly<Record<'NS' | 'EW', string>>>
> = {
  nl: { NS: 'NZ', EW: 'OW' },
  en: { NS: 'NS', EW: 'EW' },
  fr: { NS: 'NS', EW: 'EO' },
};

const LIJN_VOLLEDIG_MAP: Readonly<
  Record<OndersteundeTaal, Readonly<Record<'NS' | 'EW', string>>>
> = {
  nl: { NS: 'Noord-Zuid', EW: 'Oost-West' },
  en: { NS: 'North-South', EW: 'East-West' },
  fr: { NS: 'Nord-Sud', EW: 'Est-Ouest' },
};

/**
 * Formatteert een lijn (`'NS'` of `'EW'`) naar taalafhankelijke notatie:
 * - NL: `NZ / OW` (of volledig: `Noord-Zuid / Oost-West`)
 * - EN: `NS / EW` (of volledig: `North-South / East-West`)
 * - FR: `NS / EO` (of volledig: `Nord-Sud / Est-Ouest`)
 */
export function formatLijn(
  lijn: 'NS' | 'EW' | string,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  opties?: { volledig?: boolean }
): string {
  const norm = String(lijn).trim().toUpperCase();
  const canon: 'NS' | 'EW' =
    norm === 'NZ' ||
    norm === 'NS' ||
    norm.includes('NOORD') ||
    norm.includes('NORTH') ||
    norm.includes('NORD')
      ? 'NS'
      : 'EW';

  if (opties?.volledig) {
    const map = LIJN_VOLLEDIG_MAP[taal] ?? LIJN_VOLLEDIG_MAP.nl;
    return map[canon];
  }
  const map = LIJN_KORT_MAP[taal] ?? LIJN_KORT_MAP.nl;
  return map[canon];
}

const RANG_VOLLEDIG_MAP: Readonly<
  Record<OndersteundeTaal, Readonly<Record<Rang, string>>>
> = {
  nl: {
    [Rang.Aas]: 'Aas',
    [Rang.Heer]: 'Heer',
    [Rang.Vrouw]: 'Vrouw',
    [Rang.Boer]: 'Boer',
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
    [Rang.Aas]: 'Ace',
    [Rang.Heer]: 'King',
    [Rang.Vrouw]: 'Queen',
    [Rang.Boer]: 'Jack',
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
    [Rang.Aas]: 'As',
    [Rang.Heer]: 'Roi',
    [Rang.Vrouw]: 'Dame',
    [Rang.Boer]: 'Valet',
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

/**
 * Formatteert de volledige rangnaam voor tooltips en toegankelijke kaartnamen:
 * - NL: `Aas`, `Heer`, `Vrouw`, `Boer`
 * - EN: `Ace`, `King`, `Queen`, `Jack`
 * - FR: `As`, `Roi`, `Dame`, `Valet`
 */
export function formatRangVolledig(
  rang: Rang,
  taal: OndersteundeTaal = STANDAARD_TAAL
): string {
  const map = RANG_VOLLEDIG_MAP[taal] ?? RANG_VOLLEDIG_MAP.nl;
  return map[rang] ?? String(rang);
}

/**
 * Herkent taalonafhankelijk of een contract- of resultaattekst "rondgepast" aangeeft
 * in NL (`Rondgepast`, `Pas`), EN (`Passed out`, `Pass`) of FR (`Passe générale`, `Passe général`, `Passe`).
 */
export function isRondgepastTekst(tekst: string | null | undefined): boolean {
  if (!tekst) return false;
  const s = tekst.trim().toLowerCase();
  if (!s) return false;
  return (
    s === 'pas' ||
    s === 'pass' ||
    s === 'passe' ||
    s.includes('rondgepast') ||
    s.includes('passed out') ||
    s.includes('passe général') ||
    s.includes('passe general')
  );
}

/**
 * Verwijdert een eventuele leider-toevoeging aan het einde van een contracttekst
 * in NL (`door Zuid`), EN (`by South`) of FR (`par Sud`).
 */
export function stripContractLeiderSuffix(contractTekst: string): string {
  return contractTekst
    .replace(/\s+\b(?:door|by|par)\s+[A-Za-zÀ-ÿ-]+\b.*$/i, '')
    .trim();
}


