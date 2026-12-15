/**
 * Sessie 380 — Pure Sandbox-parsers, handgenerator & live evaluator voor Eigen Conventies (Fase 3).
 *
 * Pure functies zonder DOM- of I/O-afhankelijkheden (Grondregel B10).
 * Alle foutmeldingen ondersteunen NL, EN en FR conform Grondregel B16.
 */

import {
  BodType,
  type BiedContext,
  type Bieding,
  type PartijKwetsbaarheid,
  type Speler,
} from '../types/bidding';
import { Kleur as CardsKleur, Rang, type Hand, type Kaart } from '../types/cards';
import {
  parseCustomBidString,
  type ConventionDefinition,
  type ConventionForcing,
  type ConventionSeatRole,
} from '../types/customConventions';
import type { OndersteundeTaal } from '../i18n';
import { checkBiedLegaliteit } from './bidding';
import { bepaalBiedContext, bepaalBieding } from './biddingEngine';
import {
  bepaalCustomConventionSeatRole,
  evaluateCustomConventions,
} from './customConventionsEvaluator';
import { evaluerenHand } from './evaluator';

export interface SandboxHandInput {
  S: string;
  H: string;
  D: string;
  C: string;
}

export type SandboxVulnerability = 'none' | 'we' | 'they' | 'both';

export interface SandboxHandSummary {
  hcp: number;
  totalPoints: number;
  balanced: boolean;
  distribution: [number, number, number, number];
}

export type ParseSandboxHandResult =
  | {
      ok: true;
      hand: Hand;
      hcp: number;
      totalPoints: number;
      balanced: boolean;
      distribution: [number, number, number, number];
    }
  | {
      ok: false;
      error: string;
    };

export type ParseSandboxAuctionResult =
  | {
      ok: true;
      bids: Bieding[];
      huidigeSpeler: Speler;
    }
  | {
      ok: false;
      error: string;
    };

export interface SandboxMatchedConventionInfo {
  id: string;
  name: string;
  priority: number;
  ruleId: string;
  ruleName: string;
  forcing: ConventionForcing;
}

export type SandboxEvaluationResult =
  | {
      ok: true;
      handSummary: SandboxHandSummary;
      seatRole: ConventionSeatRole;
      source: 'custom' | 'standard';
      bid: Bieding;
      isLegal: boolean;
      alert: boolean;
      explanation: string;
      matchedConvention: SandboxMatchedConventionInfo | null;
      standardRuleName: string | null;
    }
  | {
      ok: false;
      error: string;
    };

const ZITPLAATS_VOLGORDE: readonly Speler[] = ['north', 'east', 'south', 'west'];

const RANG_VOLGORDE: readonly Rang[] = [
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

const RANG_NAAR_LETTER: Readonly<Record<Rang, string>> = {
  [Rang.Aas]: 'A',
  [Rang.Heer]: 'K',
  [Rang.Vrouw]: 'Q',
  [Rang.Boer]: 'J',
  [Rang.Tien]: 'T',
  [Rang.Negen]: '9',
  [Rang.Acht]: '8',
  [Rang.Zeven]: '7',
  [Rang.Zes]: '6',
  [Rang.Vijf]: '5',
  [Rang.Vier]: '4',
  [Rang.Drie]: '3',
  [Rang.Twee]: '2',
};

function parseKleurRangen(
  ruw: string,
  taal: OndersteundeTaal
): { ok: true; rangen: Rang[] } | { ok: false; ongeldigTeken: string } {
  const opgeschoond = ruw
    .trim()
    .toUpperCase()
    .replace(/10/g, 'T')
    .replace(/[\s,.-]/g, '');

  if (opgeschoond.length === 0) {
    return { ok: true, rangen: [] };
  }

  const rangen: Rang[] = [];
  for (const ch of opgeschoond) {
    if (ch === 'A') {
      rangen.push(Rang.Aas);
    } else if (ch === 'K' || ch === 'H' || ch === 'R') {
      rangen.push(Rang.Heer);
    } else if (ch === 'Q' || ch === 'D') {
      rangen.push(Rang.Vrouw);
    } else if (ch === 'V') {
      // In het Frans staat 'V' voor Valet (Boer); in NL staat 'V' voor Vrouw.
      rangen.push(taal === 'fr' ? Rang.Boer : Rang.Vrouw);
    } else if (ch === 'J' || ch === 'B') {
      rangen.push(Rang.Boer);
    } else if (ch === 'T') {
      rangen.push(Rang.Tien);
    } else if (ch === '9') {
      rangen.push(Rang.Negen);
    } else if (ch === '8') {
      rangen.push(Rang.Acht);
    } else if (ch === '7') {
      rangen.push(Rang.Zeven);
    } else if (ch === '6') {
      rangen.push(Rang.Zes);
    } else if (ch === '5') {
      rangen.push(Rang.Vijf);
    } else if (ch === '4') {
      rangen.push(Rang.Vier);
    } else if (ch === '3') {
      rangen.push(Rang.Drie);
    } else if (ch === '2') {
      rangen.push(Rang.Twee);
    } else {
      return { ok: false, ongeldigTeken: ch };
    }
  }

  return { ok: true, rangen };
}

function foutTekst(
  taal: OndersteundeTaal,
  soort: 'ongeldigTeken' | 'dubbeleKaart' | 'aantalKaarten' | 'ongeldigBod' | 'illegaleVeiling',
  detail: string
): string {
  if (taal === 'en') {
    switch (soort) {
      case 'ongeldigTeken':
        return `Unrecognized card rank "${detail}". Use A, K, Q, J, T (or 10), 9–2.`;
      case 'dubbeleKaart':
        return `Duplicate card detected (${detail}). Each card may appear only once.`;
      case 'aantalKaarten':
        return `A valid bridge hand requires exactly 13 cards (currently ${detail}).`;
      case 'ongeldigBod':
        return `Unrecognized call in auction: "${detail}". Example: 1NT - Pass.`;
      case 'illegaleVeiling':
        return `Illegal call sequence in auction at "${detail}".`;
    }
  }
  if (taal === 'fr') {
    switch (soort) {
      case 'ongeldigTeken':
        return `Rang de carte non reconnu « ${detail} ». Utilisez A, R/K, D/Q, V/J, T (ou 10), 9–2.`;
      case 'dubbeleKaart':
        return `Carte en double détectée (${detail}). Chaque carte ne peut apparaître qu’une seule fois.`;
      case 'aantalKaarten':
        return `Une main de bridge valide doit contenir exactement 13 cartes (actuellement ${detail}).`;
      case 'ongeldigBod':
        return `Enchère non reconnue dans la séquence : « ${detail} ». Exemple : 1SA - Passe.`;
      case 'illegaleVeiling':
        return `Séquence d’enchères illégale à « ${detail} ».`;
    }
  }
  switch (soort) {
    case 'ongeldigTeken':
      return `Onbekende kaartrang "${detail}". Gebruik A, H/K, V/Q, B/J, T (of 10), 9–2.`;
    case 'dubbeleKaart':
      return `Dubbele kaart gevonden (${detail}). Elke kaart mag maar één keer voorkomen.`;
    case 'aantalKaarten':
      return `Een geldige bridgehand bestaat uit exact 13 kaarten (nu ${detail}).`;
    case 'ongeldigBod':
      return `Onbekend bod in biedverloop: "${detail}". Voorbeeld: 1SA - Pas.`;
    case 'illegaleVeiling':
      return `Onwettig biedverloop bij "${detail}".`;
  }
}

/**
 * Parset een ingevoerde testhand (`{ S, H, D, C }`) met ondersteuning voor NL (`H/V/B`),
 * EN (`K/Q/J`) en FR (`R/D/V`) en valideert op 13 unieke kaarten.
 */
export function parseSandboxHand(
  input: SandboxHandInput,
  taal: OndersteundeTaal = 'nl'
): ParseSandboxHandResult {
  const kleuren: Array<{ key: keyof SandboxHandInput; symbool: string; kleur: CardsKleur }> = [
    { key: 'S', symbool: '♠', kleur: CardsKleur.Schoppen },
    { key: 'H', symbool: '♥', kleur: CardsKleur.Harten },
    { key: 'D', symbool: '♦', kleur: CardsKleur.Ruiten },
    { key: 'C', symbool: '♣', kleur: CardsKleur.Klaveren },
  ];

  const kaarten: Kaart[] = [];
  const gezien = new Set<string>();

  for (const { key, symbool, kleur } of kleuren) {
    const parsed = parseKleurRangen(input[key] ?? '', taal);
    if (!parsed.ok) {
      return { ok: false, error: foutTekst(taal, 'ongeldigTeken', parsed.ongeldigTeken) };
    }
    for (const rang of parsed.rangen) {
      const kaartId = `${kleur}-${rang}`;
      if (gezien.has(kaartId)) {
        return {
          ok: false,
          error: foutTekst(taal, 'dubbeleKaart', `${symbool}${RANG_NAAR_LETTER[rang]}`),
        };
      }
      gezien.add(kaartId);
      kaarten.push({ kleur, rang });
    }
  }

  if (kaarten.length !== 13) {
    return {
      ok: false,
      error: foutTekst(taal, 'aantalKaarten', String(kaarten.length)),
    };
  }

  const beoordeling = evaluerenHand(kaarten);
  const totalPoints =
    beoordeling.hcp + (beoordeling.lengtepunten ?? 0) + (beoordeling.distributiepunten ?? 0);

  return {
    ok: true,
    hand: kaarten,
    hcp: beoordeling.hcp,
    totalPoints,
    balanced: beoordeling.evenwichtig,
    distribution: [
      beoordeling.kleurlengtes?.[CardsKleur.Schoppen] ?? 0,
      beoordeling.kleurlengtes?.[CardsKleur.Harten] ?? 0,
      beoordeling.kleurlengtes?.[CardsKleur.Ruiten] ?? 0,
      beoordeling.kleurlengtes?.[CardsKleur.Klaveren] ?? 0,
    ],
  };
}

/**
 * Genereert een willekeurige geldige 13-kaarten bridgehand als `{ S, H, D, C }`-invoer.
 * Injecteerbare RNG voor reproduceerbare tests (Grondregel B10).
 */
export function genereerSandboxHand(randomFn: () => number = Math.random): SandboxHandInput {
  const kleuren = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];
  const deck: Kaart[] = [];
  for (const kleur of kleuren) {
    for (const rang of RANG_VOLGORDE) {
      deck.push({ kleur, rang });
    }
  }

  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }

  const hand = deck.slice(0, 13);
  const sorteerKleur = (kleur: CardsKleur): string =>
    hand
      .filter((k) => k.kleur === kleur)
      .sort((a, b) => RANG_VOLGORDE.indexOf(a.rang) - RANG_VOLGORDE.indexOf(b.rang))
      .map((k) => RANG_NAAR_LETTER[k.rang])
      .join('');

  return {
    S: sorteerKleur(CardsKleur.Schoppen),
    H: sorteerKleur(CardsKleur.Harten),
    D: sorteerKleur(CardsKleur.Ruiten),
    C: sorteerKleur(CardsKleur.Klaveren),
  };
}

/**
 * Parset een vrij biedverloop zoals `1SA - Pas` of `1♣ - Pas - 1♥ - Pas - 1♠ - Pas`
 * en controleert stap-voor-stap de WBF-legaliteit van de veiling.
 */
export function parseSandboxAuction(
  auctionText: string,
  taal: OndersteundeTaal = 'nl'
): ParseSandboxAuctionResult {
  const trimmed = auctionText.trim();
  if (trimmed.length === 0) {
    return { ok: true, bids: [], huidigeSpeler: 'north' };
  }

  const tokens = trimmed
    .split(/[\s,;–—\-/|]+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length > 0);

  const bids: Bieding[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const rawToken = tokens[i];
    const parsed = parseCustomBidString(rawToken);
    if (!parsed) {
      return { ok: false, error: foutTekst(taal, 'ongeldigBod', rawToken) };
    }

    const speler = ZITPLAATS_VOLGORDE[i % 4];
    const contextTotNu = bepaalBiedContext([...bids], { speler });
    const bodMetSpeler: Bieding = { ...parsed.bieding, speler };

    if (checkBiedLegaliteit(bodMetSpeler, contextTotNu) !== 'legaal') {
      return { ok: false, error: foutTekst(taal, 'illegaleVeiling', rawToken) };
    }

    bids.push(bodMetSpeler);
  }

  const huidigeSpeler = ZITPLAATS_VOLGORDE[bids.length % 4];
  return { ok: true, bids, huidigeSpeler };
}

function mapSandboxVulnerability(vul: SandboxVulnerability): PartijKwetsbaarheid {
  switch (vul) {
    case 'we':
      return { wij: true, zij: false };
    case 'they':
      return { wij: false, zij: true };
    case 'both':
      return { wij: true, zij: true };
    case 'none':
    default:
      return { wij: false, zij: false };
  }
}

export interface TestCustomConventionsSandboxParams {
  handInput: SandboxHandInput;
  auctionText: string;
  vulnerability: SandboxVulnerability;
  conventions: readonly ConventionDefinition[];
  taal?: OndersteundeTaal;
}

/**
 * Voert een live sandbox-evaluatie uit tegen de opgegeven modulaire conventies en valt bij geen match
 * transparant terug op de standaard MyBridge-biedengine (zonder globale zij-effecten).
 */
export function testCustomConventionsInSandbox({
  handInput,
  auctionText,
  vulnerability,
  conventions,
  taal = 'nl',
}: TestCustomConventionsSandboxParams): SandboxEvaluationResult {
  const handRes = parseSandboxHand(handInput, taal);
  if (!handRes.ok) {
    return { ok: false, error: handRes.error };
  }

  const auctionRes = parseSandboxAuction(auctionText, taal);
  if (!auctionRes.ok) {
    return { ok: false, error: auctionRes.error };
  }

  const kwetsbaarheid = mapSandboxVulnerability(vulnerability);
  const context: BiedContext = {
    ...bepaalBiedContext(auctionRes.bids, {
      speler: auctionRes.huidigeSpeler,
      kwetsbaarheid,
    }),
    isAanBod: true,
  };

  const seatRole = bepaalCustomConventionSeatRole(context);
  const handSummary: SandboxHandSummary = {
    hcp: handRes.hcp,
    totalPoints: handRes.totalPoints,
    balanced: handRes.balanced,
    distribution: handRes.distribution,
  };

  const customMatch = evaluateCustomConventions(conventions, handRes.hand, context);
  if (customMatch) {
    const isLegal = checkBiedLegaliteit(customMatch.bid, context) === 'legaal';
    return {
      ok: true,
      handSummary,
      seatRole,
      source: 'custom',
      bid: customMatch.bid,
      isLegal,
      alert: customMatch.alert,
      explanation: customMatch.explanation,
      matchedConvention: {
        id: customMatch.conventionId,
        name: customMatch.conventionName,
        priority: customMatch.conventionPriority,
        ruleId: customMatch.ruleId,
        ruleName: customMatch.ruleName,
        forcing: customMatch.forcing,
      },
      standardRuleName: null,
    };
  }

  const standaardRes = bepaalBieding(handRes.hand, context, undefined, {
    negeerActieveCustomConventions: true,
    customConventions: [],
  });
  const isLegal = checkBiedLegaliteit(standaardRes.bod, context) === 'legaal';

  return {
    ok: true,
    handSummary,
    seatRole,
    source: 'standard',
    bid: standaardRes.bod,
    isLegal,
    alert: Boolean(standaardRes.bod.alert),
    explanation:
      standaardRes.bod.uitleg ??
      standaardRes.analyse.uitleg ??
      (standaardRes.bod.type === BodType.Pas
        ? 'Pas'
        : (standaardRes.analyse.herkomst.regelNaam ?? '')),
    matchedConvention: null,
    standardRuleName: standaardRes.analyse.herkomst.regelNaam ?? null,
  };
}
