/**
 * Sessie 401 — Spelverbeteringen uit Biedermeijer Rood 09 & 10
 * (Uitkomstplan tegen troef, Lavinthal bij introevers, 3SA tempo-switch/hold-up,
 * en verdelings-/open-plekken-prior + gevaarlijke hand).
 *
 * Vaste ontwerpprincipes:
 * 1. Volledig puur, deterministisch en O(1) per kandidaat (geen extra DDS-aanroepen).
 * 2. Werkt uitsluitend als lichte tie-breaker / gewicht bovenop PIMC/DDS of als
 *    schakelbare verfijning in Laag 2 — nooit als harde override van legale zetten
 *    of bewezen DDS-slagverschillen.
 * 3. Volledig schakelbaar voor A/B-benchmarks (`--rood-heuristics on|off`) en
 *    meertalig (NL / EN / FR — Protocol B16).
 */

import { BodType, Kleur as BiedKleur } from '../../types/bidding';
import { Kleur, Rang, type Kaart, type Speler } from '../../types/cards';
import type { MeertaligeBiedTekst } from '../biddingSchema';
import { formatCardToTraceString, formatSuitSymbol } from '../bridge/playTracing';
import { leidProfielenAfUitBiedverloop } from './handCounting';
import type { PimcKandidaatScore } from './ddsStrategy';
import type { SpeelContext } from './playPipeline';
import type { UitgeteldeVerdeling } from './tactischeVerdeling';

export const DEFAULT_ROOD_0910_HEURISTIEKEN = true;

let actieveRood0910Heuristieken: boolean = DEFAULT_ROOD_0910_HEURISTIEKEN;

export function getActieveRood0910Heuristieken(): boolean {
  return actieveRood0910Heuristieken;
}

export function setActieveRood0910Heuristieken(actief: boolean): void {
  actieveRood0910Heuristieken = Boolean(actief);
}

export function isRood0910HeuristiekenActief(opties?: {
  rood0910Heuristieken?: boolean;
}): boolean {
  if (opties?.rood0910Heuristieken !== undefined) {
    return opties.rood0910Heuristieken;
  }
  return actieveRood0910Heuristieken;
}

export type Rood0910RegelId =
  | 'ROOD10_UITKOMST_TROEF_BIJKLEUR'
  | 'ROOD10_LAVINTHAL_INTROEVER'
  | 'ROOD09_3SA_TEMPO_SWITCH'
  | 'ROOD09_OPEN_PLEKKEN_SNIT'
  | 'ROOD09_GEVAARLIJKE_HAND';

export interface LavinthalIntroefKeuze {
  kaart: Kaart;
  richting: 'hoog' | 'laag' | 'neutraal';
  gevraagdeKleur?: Kleur;
  vermijdtPlaatje: boolean;
}

export interface TempoSwitchAdvies3SA {
  kleur: Kleur;
  kaart: Kaart;
  redenNl: string;
}

export interface OpenPlekkenPriorResultaat {
  kleur: Kleur;
  openPlekkenPerSpeler: Record<Speler, number>;
  voorkeurVoorHonorBij?: Speler;
  verschil: number;
}

export interface Rood0910TieBreakerEvaluatie {
  score: number;
  regelId?: Rood0910RegelId;
  reden?: Required<MeertaligeBiedTekst>;
}

const ALLE_KLEUREN: readonly Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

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

function normaliseerRang(rang: Rang | string): Rang {
  return (rang as string) === 'T' ? Rang.Tien : (rang as Rang);
}

function rangWaarde(rang: Rang | string): number {
  return RANG_WAARDEN[normaliseerRang(rang)] ?? 0;
}

function kaartHcp(rang: Rang | string): number {
  const w = rangWaarde(rang);
  return w >= 11 ? w - 10 : 0;
}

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

function volgendeSpeler(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'east';
    case 'east':
      return 'south';
    case 'south':
      return 'west';
    case 'west':
      return 'north';
  }
}

function isZelfdeZijde(a: Speler, b: Speler): boolean {
  return a === b || partnerVan(a) === b;
}

function biedKleurNaarKleur(bk?: BiedKleur): Kleur | undefined {
  switch (bk) {
    case BiedKleur.Schoppen:
      return Kleur.Schoppen;
    case BiedKleur.Harten:
      return Kleur.Harten;
    case BiedKleur.Ruiten:
      return Kleur.Ruiten;
    case BiedKleur.Klaveren:
      return Kleur.Klaveren;
    default:
      return undefined;
  }
}

function groepeerEnSorteer(kaarten: readonly Kaart[]): Record<Kleur, Kaart[]> {
  const perKleur: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };
  for (const c of kaarten) {
    perKleur[c.kleur].push(c);
  }
  for (const kl of ALLE_KLEUREN) {
    perKleur[kl].sort((a, b) => rangWaarde(b.rang) - rangWaarde(a.rang));
  }
  return perKleur;
}

function extraheerContractNiveau(context: SpeelContext): number {
  if (context.planVanAanpak?.benodigdeSlagen) {
    return Math.max(1, Math.min(7, context.planVanAanpak.benodigdeSlagen - 6));
  }
  if (context.contract) {
    const m = context.contract.match(/^([1-7])/);
    if (m) return parseInt(m[1], 10);
  }
  return 0;
}

function bepaalGebodenKleurenPerPartij(
  context: SpeelContext
): { eigenZijde: Set<Kleur>; tegenZijde: Set<Kleur>; partnerBood: boolean } {
  const eigenZijde = new Set<Kleur>();
  const tegenZijde = new Set<Kleur>();
  let partnerBood = false;
  const positie = context.positie;
  if (!positie || !context.biedverloop) {
    return { eigenZijde, tegenZijde, partnerBood };
  }
  const partner = partnerVan(positie);
  for (const bod of context.biedverloop) {
    if (bod.type !== BodType.Bod || !bod.speler) continue;
    const kl = biedKleurNaarKleur(bod.kleur);
    if (bod.speler === partner) {
      partnerBood = true;
    }
    if (!kl) continue;
    if (isZelfdeZijde(bod.speler, positie)) {
      eigenZijde.add(kl);
    } else {
      tegenZijde.add(kl);
    }
  }
  return { eigenZijde, tegenZijde, partnerBood };
}

function kaartSleutel(k: Kaart): string {
  return `${k.kleur}:${rangWaarde(k.rang)}`;
}

function maakRood0910Reden(
  regelId: Rood0910RegelId,
  kaart: Kaart,
  extraKleur?: Kleur
): Required<MeertaligeBiedTekst> {
  const c = formatCardToTraceString(kaart);
  const s = formatSuitSymbol(extraKleur ?? kaart.kleur);
  switch (regelId) {
    case 'ROOD10_UITKOMST_TROEF_BIJKLEUR':
      return {
        nl: `Uitkomstplan (Rood 10): bij gelijke score beperkt troefuitkomst ${c} het introeven omdat we sterk tegen zitten in de bijkleur.`,
        en: `Opening lead plan: on equal scores, trump lead ${c} restricts ruffs while sitting strongly over declarer's side suit.`,
        fr: `Plan d'entame : à score égal, l'entame atout ${c} limite les coupes avec une forte opposition dans la couleur secondaire.`,
      };
    case 'ROOD10_LAVINTHAL_INTROEVER':
      return {
        nl: `Lavinthal bij introever (Rood 10): spotkaart ${c} geeft partner een ondubbelzinnig kleurvoorkeursignaal richting ${s} in plaats van een dubbelzinnig plaatje.`,
        en: `Suit-preference for ruff: spot card ${c} gives partner an unambiguous Lavinthal signal for ${s} instead of an ambiguous honor.`,
        fr: `Préférence de couleur pour coupe : la petite carte ${c} donne un appel Lavinthal clair vers ${s} plutôt qu'un honneur ambigu.`,
      };
    case 'ROOD09_3SA_TEMPO_SWITCH':
      return {
        nl: `Tegenspel-tempo tegen 3SA (Rood 09): schakel met ${c} alert over voor tempo-winst zonder onnodig uitstel.`,
        en: `3NT defensive tempo: switch promptly with ${c} to preserve defensive tempo without needless delay.`,
        fr: `Tempo de défense à 3SA : switchez rapidement avec ${c} pour garder le tempo défensif sans délai inutile.`,
      };
    case 'ROOD09_OPEN_PLEKKEN_SNIT':
      return {
        nl: `Open-plekken-prior (Rood 09): op basis van biedverloop en lege plekken geeft ${c} de beste kans bij snijden vs. slaan.`,
        en: `Vacant-places prior: based on the auction and open places, ${c} offers the better percentage between finessing and playing for the drop.`,
        fr: `Priorité des places libres : d'après les enchères et les places libres, ${c} offre la meilleure cote entre impasse et jeu en tête.`,
      };
    case 'ROOD09_GEVAARLIJKE_HAND':
      return {
        nl: `Gevaarlijke hand vermijden (Rood 09): speel ${c} om de gevaarlijke tegenstander buiten slag te houden.`,
        en: `Avoid the dangerous hand: play ${c} to keep the dangerous defender off lead.`,
        fr: `Éviter la main dangereuse : jouez ${c} pour empêcher l'adversaire dangereux de prendre la main.`,
      };
  }
}

// ============================================================================
// 1. UITKOMSTPLAN TEGEN TROEF (Rood 10)
// ============================================================================

/**
 * Rood 10: Geen automatische singleton-uitkomst tegen een manche (4♥/4♠/5♣/5♦)
 * wanneer de verdediger troeflengte tegen heeft (4+ troeven, of 3 troeven met
 * een troefhonneur V/H/A) en partner waarschijnlijk niet tijdig aan slag komt
 * (eigen hand heeft >= 10 HCP en partner heeft niet geboden). Geef dan voorrang
 * aan de langste veilige kleur.
 */
export function moetSingletonStartTegenMancheVermijden(params: {
  context: SpeelContext;
  hand: readonly Kaart[];
  troef: Kleur;
  kandidaatKleuren: readonly Kleur[];
}): boolean {
  const { context, hand, troef, kandidaatKleuren } = params;
  if (!isRood0910HeuristiekenActief(context.tactischeOpties)) {
    return false;
  }

  const isEersteSlag =
    (context.gespeeldeSlagen?.length ?? 0) === 0 &&
    (context.trickNumber === undefined || context.trickNumber === 1);
  if (!isEersteSlag) return false;

  const contractNiveau = extraheerContractNiveau(context);
  if (contractNiveau < 4) return false;

  const perKleur = groepeerEnSorteer(hand);
  const troeven = perKleur[troef];
  const heeftTroefLengteTegen =
    troeven.length >= 4 ||
    (troeven.length === 3 && troeven.some((k) => rangWaarde(k.rang) >= rangWaarde(Rang.Vrouw)));
  if (!heeftTroefLengteTegen) return false;

  // Moet een redelijke langste nevenkleur (4+ kaart) als alternatief hebben
  const heeftVijfKaart = kandidaatKleuren.some(
    (kl) => kl !== troef && perKleur[kl].length >= 5
  );
  const heeftVierKaart = kandidaatKleuren.some(
    (kl) => kl !== troef && perKleur[kl].length >= 4
  );
  if (!heeftVierKaart) return false;

  const heeftBiedverloop = Boolean(context.biedverloop && context.biedverloop.length > 0);
  if (!heeftBiedverloop && !heeftVijfKaart) {
    return false;
  }

  const eigenHcp = hand.reduce((som, c) => som + kaartHcp(c.rang), 0);
  const { partnerBood } = bepaalGebodenKleurenPerPartij(context);

  // Met 4+ troeven (met biedverloop of 5+ forcing-kleur) altijd forcing-plan;
  // met 3 troeven incl. honneur: als partner niet bood en wij zelf 9+ HCP houden,
  // komt partner tegen een manche zelden op tijd aan slag voor een aftroever.
  if (troeven.length >= 4) {
    return true;
  }
  return !partnerBood && eigenHcp >= 9;
}

/**
 * Rood 10: Lichte tie-breaker bonus op de openingsuitkomst voor een veilige
 * troefstart wanneer de verdediger sterk tegen zit in een door tegenstanders
 * geboden bijkleur.
 */
export function berekenTroefStartBonusTegenBijkleur(
  kaart: Kaart,
  eigenHand: readonly Kaart[],
  context: SpeelContext
): Rood0910TieBreakerEvaluatie {
  const troef = context.troef;
  if (!troef || kaart.kleur !== troef) return { score: 0 };
  const isEersteSlag =
    (context.gespeeldeSlagen?.length ?? 0) === 0 &&
    (context.trickNumber === undefined || context.trickNumber === 1);
  if (!isEersteSlag || context.huidigeSlag.length > 0) return { score: 0 };

  const perKleur = groepeerEnSorteer(eigenHand);
  const eigenTroeven = perKleur[troef];
  if (
    eigenTroeven.length < 2 ||
    eigenTroeven.length > 4 ||
    !eigenTroeven.every((c) => rangWaarde(c.rang) <= rangWaarde(Rang.Boer))
  ) {
    return { score: 0 };
  }

  const { eigenZijde, tegenZijde } = bepaalGebodenKleurenPerPartij(context);
  if (tegenZijde.size === 0) return { score: 0 };

  const sterkTegenInBijkleur = Array.from(tegenZijde).some((kl) => {
    if (kl === troef || eigenZijde.has(kl)) return false;
    const eigen = perKleur[kl];
    if (eigen.length < 3) return false;
    const topHonneurs = eigen.filter((c) => rangWaarde(c.rang) >= rangWaarde(Rang.Boer)).length;
    const topWaarde = rangWaarde(eigen[0].rang);
    return (
      (eigen.length >= 4 && (topHonneurs >= 2 || (eigen.length >= 5 && topWaarde >= 12))) ||
      (eigen.length >= 3 && topHonneurs >= 2 && topWaarde >= 13)
    );
  });

  if (!sterkTegenInBijkleur) return { score: 0 };

  const isLaagsteTroef =
    rangWaarde(kaart.rang) === rangWaarde(eigenTroeven[eigenTroeven.length - 1].rang);
  return {
    score: isLaagsteTroef ? 1.6 : 1.0,
    regelId: 'ROOD10_UITKOMST_TROEF_BIJKLEUR',
    reden: maakRood0910Reden('ROOD10_UITKOMST_TROEF_BIJKLEUR', kaart, troef),
  };
}

// ============================================================================
// 2. NASPEL & INTROEVERS — ONDUBBELZINNIGE LAVINTHAL-SPOTKAART (Rood 10)
// ============================================================================

/**
 * Rood 10: Kiest bij naspel naar een renonce van partner (introever) een
 * ondubbelzinnige Lavinthal-spotkaart (<= 10) boven een dubbelzinnig plaatje (B/V/H/A):
 * - Hoge spotkaart (hoogste <= 10) vraagt om de hogere resterende nevenkleur.
 * - Lage spotkaart (laagste <= 10) vraagt om de lagere resterende nevenkleur.
 * - Middelste spotkaart bij neutrale voorkeur.
 */
export function kiesOndubbelzinnigeLavinthalIntroefKaart(
  kaartenInRuffKleur: readonly Kaart[],
  perKleur: Readonly<Record<Kleur, readonly Kaart[]>>,
  troef: Kleur,
  ruffSuit: Kleur
): LavinthalIntroefKeuze {
  if (kaartenInRuffKleur.length === 0) {
    throw new Error('kiesOndubbelzinnigeLavinthalIntroefKaart vereist minstens één kaart.');
  }

  const gesorteerd = [...kaartenInRuffKleur].sort(
    (a, b) => rangWaarde(b.rang) - rangWaarde(a.rang)
  );
  if (gesorteerd.length === 1) {
    return {
      kaart: gesorteerd[0],
      richting: 'neutraal',
      vermijdtPlaatje: false,
    };
  }

  const overigeNeven = ALLE_KLEUREN.filter((kl) => kl !== troef && kl !== ruffSuit);
  const hoogsteNeven = overigeNeven[0];
  const laagsteNeven = overigeNeven[overigeNeven.length - 1];

  const entreeScore = (kl?: Kleur): number => {
    if (!kl) return 0;
    const lijst = perKleur[kl] ?? [];
    const heeftA = lijst.some((c) => c.rang === Rang.Aas);
    const heeftH = lijst.some((c) => c.rang === Rang.Heer);
    const heeftV = lijst.some((c) => c.rang === Rang.Vrouw);
    let s = (heeftA ? 4 : 0) + (heeftH ? 3 : 0) + (heeftV ? 2 : 0);
    if ((heeftA && heeftV) || (heeftH && heeftV)) s += 1;
    return s;
  };

  const scoreHoog = entreeScore(hoogsteNeven);
  const scoreLaag = entreeScore(laagsteNeven);

  let richting: 'hoog' | 'laag' | 'neutraal' = 'neutraal';
  let gevraagdeKleur: Kleur | undefined;
  if (hoogsteNeven && scoreHoog > scoreLaag && scoreHoog >= 3) {
    richting = 'hoog';
    gevraagdeKleur = hoogsteNeven;
  } else if (laagsteNeven && scoreLaag > scoreHoog && scoreLaag >= 3) {
    richting = 'laag';
    gevraagdeKleur = laagsteNeven;
  }

  const spotKaarten = gesorteerd.filter((c) => rangWaarde(c.rang) <= 10);
  const heeftPlaatje = gesorteerd.some((c) => rangWaarde(c.rang) >= 11);

  if (richting === 'hoog') {
    const gekozen = spotKaarten.length > 0 ? spotKaarten[0] : gesorteerd[0];
    return {
      kaart: gekozen,
      richting,
      gevraagdeKleur,
      vermijdtPlaatje: heeftPlaatje && rangWaarde(gekozen.rang) <= 10,
    };
  }

  if (richting === 'laag') {
    const gekozen =
      spotKaarten.length > 0
        ? spotKaarten[spotKaarten.length - 1]
        : gesorteerd[gesorteerd.length - 1];
    return {
      kaart: gekozen,
      richting,
      gevraagdeKleur,
      vermijdtPlaatje: heeftPlaatje && rangWaarde(gekozen.rang) <= 10,
    };
  }

  const neutraalGekozen =
    spotKaarten.length > 0
      ? spotKaarten[Math.floor(spotKaarten.length / 2)]
      : gesorteerd[gesorteerd.length - 1];
  return {
    kaart: neutraalGekozen,
    richting: 'neutraal',
    vermijdtPlaatje: heeftPlaatje && rangWaarde(neutraalGekozen.rang) <= 10,
  };
}

function evalueerLavinthalIntroefTieBreaker(
  kaart: Kaart,
  eigenHand: readonly Kaart[],
  context: SpeelContext,
  verdeling: UitgeteldeVerdeling
): Rood0910TieBreakerEvaluatie {
  const troef = context.troef;
  if (!troef || context.huidigeSlag.length > 0 || kaart.kleur === troef) {
    return { score: 0 };
  }
  const positie = context.positie ?? verdeling.aanZet;
  const partner = partnerVan(positie);
  const partnerRenonceInKleur =
    verdeling.bounds[partner]?.[kaart.kleur]?.max === 0 &&
    (verdeling.bounds[partner]?.[troef]?.max ?? 0) > 0;
  if (!partnerRenonceInKleur) {
    return { score: 0 };
  }

  const perKleur = groepeerEnSorteer(eigenHand);
  const inKleur = perKleur[kaart.kleur];
  if (inKleur.length < 2) {
    return { score: 0 };
  }

  const keuze = kiesOndubbelzinnigeLavinthalIntroefKaart(
    inKleur,
    perKleur,
    troef,
    kaart.kleur
  );
  if (keuze.richting === 'neutraal') {
    return { score: 0 };
  }

  const isExactGekozen =
    kaart.kleur === keuze.kaart.kleur &&
    rangWaarde(kaart.rang) === rangWaarde(keuze.kaart.rang);
  if (isExactGekozen) {
    return {
      score: 2.2,
      regelId: 'ROOD10_LAVINTHAL_INTROEVER',
      reden: maakRood0910Reden(
        'ROOD10_LAVINTHAL_INTROEVER',
        kaart,
        keuze.gevraagdeKleur
      ),
    };
  }

  const heeftSpotKaart = inKleur.some((c) => rangWaarde(c.rang) <= 10);
  if (heeftSpotKaart && rangWaarde(kaart.rang) >= 11) {
    return {
      score: -1.4,
      regelId: 'ROOD10_LAVINTHAL_INTROEVER',
      reden: maakRood0910Reden(
        'ROOD10_LAVINTHAL_INTROEVER',
        keuze.kaart,
        keuze.gevraagdeKleur
      ),
    };
  }

  return { score: 0 };
}

// ============================================================================
// 3. TEGENSPEL-TEMPO & HOLD-UP TEGEN 3SA (Rood 09)
// ============================================================================

function heeftAanvalskleurVoorTempoSwitch(
  eigenInKleur: readonly Kaart[],
  dummyInKleur: readonly Kaart[]
): { geschikt: boolean; kaart?: Kaart } {
  if (eigenInKleur.length < 3) return { geschikt: false };

  // Dummy mag geen dichte dubbele stoppers (A-H of A-V-B) hebben
  const dA = dummyInKleur.some((c) => c.rang === Rang.Aas);
  const dH = dummyInKleur.some((c) => c.rang === Rang.Heer);
  const dV = dummyInKleur.some((c) => c.rang === Rang.Vrouw);
  const dB = dummyInKleur.some((c) => c.rang === Rang.Boer);
  if ((dA && dH) || (dA && dV && dB)) {
    return { geschikt: false };
  }
  // Vermijd dummy's lange sterke 5+ kaart
  const dHonneurs = dummyInKleur.filter((c) => rangWaarde(c.rang) >= 11).length;
  if (dummyInKleur.length >= 5 && dHonneurs >= 2) {
    return { geschikt: false };
  }

  const r0 = rangWaarde(eigenInKleur[0].rang);
  const r1 = rangWaarde(eigenInKleur[1].rang);
  const r2 = rangWaarde(eigenInKleur[2].rang);
  const heeftDichteSerie =
    r0 >= rangWaarde(Rang.Boer) && r0 <= rangWaarde(Rang.Heer) && r0 - r1 === 1 && r1 - r2 === 1;
  const heeftTweeTopAansluitend =
    eigenInKleur.length >= 4 &&
    r0 >= rangWaarde(Rang.Vrouw) &&
    r0 <= rangWaarde(Rang.Heer) &&
    r0 - r1 === 1;
  const aantalSterkeHonneurs = eigenInKleur.filter((c) => rangWaarde(c.rang) >= 10).length;

  if (heeftDichteSerie || heeftTweeTopAansluitend) {
    return { geschikt: true, kaart: eigenInKleur[0] };
  }
  if (eigenInKleur.length >= 4 && r0 >= rangWaarde(Rang.Vrouw) && aantalSterkeHonneurs >= 2) {
    return { geschikt: true, kaart: eigenInKleur[eigenInKleur.length - 1] };
  }
  return { geschikt: false };
}

function isPartnerUitkomstPassiefOfDoodIn3SA(
  context: SpeelContext,
  partnerSeat: Speler,
  partnerUitkomstKleur: Kleur,
  eigenPerKleur: Readonly<Record<Kleur, readonly Kaart[]>>,
  dummyPerKleur: Readonly<Record<Kleur, readonly Kaart[]>>
): boolean {
  const slag1 = context.gespeeldeSlagen?.[0];
  if (!slag1) return false;
  const partnerSlag1Kaart = slag1.kaarten?.find((item) => item.speler === partnerSeat)?.kaart;
  if (!partnerSlag1Kaart || partnerSlag1Kaart.kleur !== partnerUitkomstKleur) {
    return false;
  }

  const pW = rangWaarde(partnerSlag1Kaart.rang);
  const dummyInUitkomst = dummyPerKleur[partnerUitkomstKleur] ?? [];
  const eigenInUitkomst = eigenPerKleur[partnerUitkomstKleur] ?? [];

  const dummyHeeftA = dummyInUitkomst.some((c) => c.rang === Rang.Aas);
  const dummyHeeftH = dummyInUitkomst.some((c) => c.rang === Rang.Heer);
  const dummyHeeftV = dummyInUitkomst.some((c) => c.rang === Rang.Vrouw);
  const dummyHeeftDichteStoppers =
    (dummyHeeftA && dummyHeeftH) ||
    (dummyHeeftA && dummyHeeftV && dummyInUitkomst.length >= 3);

  const eigenHeeftGeenHonneur =
    eigenInUitkomst.length === 0 || rangWaarde(eigenInUitkomst[0].rang) <= 10;

  // Passieve / korte slag-1 kaart (7/8/9/10 top-of-nothing) tegen sterke dummy-stoppers
  const isPassieveUitkomstKaart = pW >= 7 && pW <= 10;
  if (isPassieveUitkomstKaart && dummyHeeftDichteStoppers && eigenHeeftGeenHonneur) {
    return true;
  }

  // Ook als dummy A+H+V (of A+H over na winst slag 1) zichtbaar heeft en wij geen honneur hebben
  const slag1WonDummyMetHonneur =
    slag1.winnaar === context.dummyPositie &&
    slag1.winnendeKaart !== undefined &&
    rangWaarde(slag1.winnendeKaart.rang) >= rangWaarde(Rang.Vrouw);
  return (
    slag1WonDummyMetHonneur &&
    dummyHeeftA &&
    dummyHeeftH &&
    eigenHeeftGeenHonneur
  );
}

/**
 * Rood 09: Alertheid op passieve/onverwachte slag-1 uitkomsten tegen 3SA.
 * Schakelt direct over naar een sterke eigen aanvalskleur wanneer partners uitkomst
 * passief/dood blijkt tegen dummy's stoppers.
 */
export function evalueer3SATempoSwitch(params: {
  context: SpeelContext;
  perKleur: Readonly<Record<Kleur, readonly Kaart[]>>;
  dummyPerKleur?: Readonly<Record<Kleur, readonly Kaart[]>>;
  partnerUitkomstKleur?: Kleur;
  discouragedSuits?: ReadonlySet<Kleur>;
  doorLeiderAangevallenKleuren?: ReadonlySet<Kleur>;
}): TempoSwitchAdvies3SA | undefined {
  const {
    context,
    perKleur,
    dummyPerKleur,
    partnerUitkomstKleur,
    discouragedSuits,
    doorLeiderAangevallenKleuren,
  } = params;

  if (!isRood0910HeuristiekenActief(context.tactischeOpties)) return undefined;
  if (context.troef || !dummyPerKleur || !context.positie) return undefined;
  if (extraheerContractNiveau(context) !== 3) return undefined;
  if (!partnerUitkomstKleur || (context.gespeeldeSlagen?.length ?? 0) === 0) {
    return undefined;
  }

  const partnerSeat = partnerVan(context.positie);
  const partnerUitkomstPassief = isPartnerUitkomstPassiefOfDoodIn3SA(
    context,
    partnerSeat,
    partnerUitkomstKleur,
    perKleur,
    dummyPerKleur
  );
  if (!partnerUitkomstPassief) return undefined;

  const { tegenZijde } = bepaalGebodenKleurenPerPartij(context);
  let beste: { kleur: Kleur; kaart: Kaart; score: number } | undefined;

  for (const kl of ALLE_KLEUREN) {
    if (kl === partnerUitkomstKleur) continue;
    if (discouragedSuits?.has(kl)) continue;
    if (doorLeiderAangevallenKleuren?.has(kl)) continue;
    if (tegenZijde.has(kl)) continue;

    const eigen = perKleur[kl];
    const dummy = dummyPerKleur[kl];
    const check = heeftAanvalskleurVoorTempoSwitch(eigen, dummy);
    if (!check.geschikt || !check.kaart) continue;

    const dummyZwak = dummy.length > 0 && dummy.every((c) => rangWaarde(c.rang) <= 10);
    const score =
      eigen.length * 3 +
      eigen.filter((c) => rangWaarde(c.rang) >= 10).length * 2 +
      (dummyZwak ? 5 : 0);

    if (!beste || score > beste.score) {
      beste = { kleur: kl, kaart: check.kaart, score };
    }
  }

  if (!beste) return undefined;
  return {
    kleur: beste.kleur,
    kaart: beste.kaart,
    redenNl: `Tegenspel-tempo tegen 3SA (Rood 09): partners ${formatSuitSymbol(partnerUitkomstKleur)}-uitkomst is passief tegen dummy's stoppers; schakel direct over naar ${formatCardToTraceString(beste.kaart)}.`,
  };
}

/**
 * Rood 09: Controleert of ophouden tegen 3SA contraproductief is omdat dummy
 * duidelijke zij-entrees bezit én de verdediger direct een sterke tempo-switch
 * kan inzetten.
 */
export function moetHoldUpTegen3SAOnderbrekenVoorTempoSwitch(params: {
  context: SpeelContext;
  eigenHand: readonly Kaart[];
  voorgespeeldeKleur: Kleur;
}): boolean {
  const { context, eigenHand, voorgespeeldeKleur } = params;
  if (!isRood0910HeuristiekenActief(context.tactischeOpties)) return false;
  if (context.troef || extraheerContractNiveau(context) !== 3) return false;
  if (!context.dummy || context.dummy.length === 0) return false;

  const eigenPerKleur = groepeerEnSorteer(eigenHand);
  const dummyPerKleur = groepeerEnSorteer(context.dummy);

  // Dummy heeft duidelijke zij-entrees (een Aas of H+V in een andere kleur)
  const dummyZijEntrees = ALLE_KLEUREN.filter((kl) => {
    if (kl === voorgespeeldeKleur) return false;
    const d = dummyPerKleur[kl];
    return (
      d.some((c) => c.rang === Rang.Aas) ||
      (d.some((c) => c.rang === Rang.Heer) && d.some((c) => c.rang === Rang.Vrouw))
    );
  }).length;
  if (dummyZijEntrees === 0) return false;

  // Verdediger heeft zelf een directe, sterke aanvalskleur richting zwakke dummykleur
  return ALLE_KLEUREN.some((kl) => {
    if (kl === voorgespeeldeKleur) return false;
    const eigen = eigenPerKleur[kl];
    const dummy = dummyPerKleur[kl];
    const dummyZwak = dummy.length > 0 && dummy.every((c) => rangWaarde(c.rang) <= 10);
    return dummyZwak && heeftAanvalskleurVoorTempoSwitch(eigen, dummy).geschikt;
  });
}

function evalueer3SATempoTieBreaker(
  kaart: Kaart,
  eigenHand: readonly Kaart[],
  context: SpeelContext,
  wintSlagNu: boolean
): Rood0910TieBreakerEvaluatie {
  if (context.troef || extraheerContractNiveau(context) !== 3) {
    return { score: 0 };
  }
  if (!context.dummy || context.dummy.length === 0 || !context.positie) {
    return { score: 0 };
  }

  const eigenPerKleur = groepeerEnSorteer(eigenHand);
  const dummyPerKleur = groepeerEnSorteer(context.dummy);

  // Geval A: Verdediger aan slag -> tempo-switch na passieve uitkomst partner
  if (context.huidigeSlag.length === 0) {
    const slag1 = context.gespeeldeSlagen?.[0];
    const partnerSeat = partnerVan(context.positie);
    const slag1Uitkomer = slag1?.uitkomer ?? slag1?.kaarten?.[0]?.speler;
    const partnerUitkomstKleur =
      slag1 && slag1Uitkomer === partnerSeat ? slag1.voorgespeeldeKleur : undefined;
    const advies = evalueer3SATempoSwitch({
      context,
      perKleur: eigenPerKleur,
      dummyPerKleur,
      partnerUitkomstKleur,
    });
    if (advies) {
      if (
        kaart.kleur === advies.kaart.kleur &&
        rangWaarde(kaart.rang) === rangWaarde(advies.kaart.rang)
      ) {
        return {
          score: 1.8,
          regelId: 'ROOD09_3SA_TEMPO_SWITCH',
          reden: maakRood0910Reden('ROOD09_3SA_TEMPO_SWITCH', kaart),
        };
      }
      if (partnerUitkomstKleur && kaart.kleur === partnerUitkomstKleur) {
        return {
          score: -1.2,
          regelId: 'ROOD09_3SA_TEMPO_SWITCH',
          reden: maakRood0910Reden('ROOD09_3SA_TEMPO_SWITCH', advies.kaart),
        };
      }
    }
    return { score: 0 };
  }

  // Geval B: Verdediger bekent met Aas vs. ophouden tegen 3SA wanneer dummy zij-entrees heeft
  const voorgespeeld = context.huidigeSlag[0]?.kleur;
  if (
    voorgespeeld &&
    kaart.kleur === voorgespeeld &&
    moetHoldUpTegen3SAOnderbrekenVoorTempoSwitch({
      context,
      eigenHand,
      voorgespeeldeKleur: voorgespeeld,
    })
  ) {
    if (wintSlagNu && kaart.rang === Rang.Aas) {
      return {
        score: 1.8,
        regelId: 'ROOD09_3SA_TEMPO_SWITCH',
        reden: maakRood0910Reden('ROOD09_3SA_TEMPO_SWITCH', kaart),
      };
    }
    if (!wintSlagNu && eigenPerKleur[voorgespeeld].some((c) => c.rang === Rang.Aas)) {
      return {
        score: -1.2,
        regelId: 'ROOD09_3SA_TEMPO_SWITCH',
        reden: maakRood0910Reden('ROOD09_3SA_TEMPO_SWITCH', kaart),
      };
    }
  }

  return { score: 0 };
}

// ============================================================================
// 4. VERDELINGS-/OPEN-PLEKKEN-PRIOR & GEVAARLIJKE HAND (Rood 09)
// ============================================================================

/**
 * Rood 09: Berekent de beschikbare open plekken (`lege plekken`) per onbekende
 * tegenstander in `doelKleur` op basis van biedverloop (preëmpts, Ghestem,
 * Michaels, Unusual 2SA, volgbiedingen) en reeds gespeelde kaarten.
 */
export function berekenOpenPlekkenPrior(
  context: SpeelContext,
  verdeling: UitgeteldeVerdeling,
  doelKleur: Kleur
): OpenPlekkenPriorResultaat | undefined {
  if (verdeling.onbekendeSpelers.length !== 2) return undefined;
  const [sp1, sp2] = verdeling.onbekendeSpelers;
  const biedProfielen = leidProfielenAfUitBiedverloop(context.biedverloop ?? []);

  const gespeeldPerSpelerEnKleur: Record<Speler, Record<Kleur, number>> = {
    north: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    east: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    south: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
    west: { [Kleur.Schoppen]: 0, [Kleur.Harten]: 0, [Kleur.Ruiten]: 0, [Kleur.Klaveren]: 0 },
  };
  for (const slag of context.gespeeldeSlagen ?? []) {
    for (const item of slag.kaarten ?? []) {
      gespeeldPerSpelerEnKleur[item.speler][item.kaart.kleur] += 1;
    }
  }
  if (context.huidigeSlagSpelers) {
    for (const item of context.huidigeSlagSpelers) {
      gespeeldPerSpelerEnKleur[item.speler][item.kaart.kleur] += 1;
    }
  }

  const openPlekkenPerSpeler: Record<Speler, number> = {
    north: 0,
    east: 0,
    south: 0,
    west: 0,
  };

  for (const sp of [sp1, sp2]) {
    if (verdeling.bounds[sp][doelKleur].max === 0) {
      openPlekkenPerSpeler[sp] = 0;
      continue;
    }
    const profiel = biedProfielen[sp];
    let geclaimdBuitenDoelKleur = 0;
    for (const kl of ALLE_KLEUREN) {
      if (kl === doelKleur) continue;
      const minUitBod = profiel.minKleurlengtes[kl] ?? 0;
      const gespeeld = gespeeldPerSpelerEnKleur[sp][kl];
      const bekendeRestMin = verdeling.bounds[sp][kl].min;
      geclaimdBuitenDoelKleur += Math.max(minUitBod, gespeeld + bekendeRestMin);
    }
    const reedsGespeeldInDoel = gespeeldPerSpelerEnKleur[sp][doelKleur];
    openPlekkenPerSpeler[sp] = Math.max(
      0,
      13 - Math.min(13, geclaimdBuitenDoelKleur) - reedsGespeeldInDoel
    );
  }

  const diff = openPlekkenPerSpeler[sp1] - openPlekkenPerSpeler[sp2];
  const absDiff = Math.abs(diff);
  const voorkeurVoorHonorBij =
    absDiff >= 3 ? (diff > 0 ? sp1 : sp2) : undefined;

  return {
    kleur: doelKleur,
    openPlekkenPerSpeler,
    voorkeurVoorHonorBij,
    verschil: absDiff,
  };
}

/**
 * Rood 09: Identificeert of één van de twee verdedigers een duidelijke
 * "gevaarlijke hand" is (bijv. in SA de verdediger met een aangeboorde of
 * geboden lange dreigingskleur waarin leider/dummy geen meervoudige dekking heeft).
 */
export function identificeerGevaarlijkeHand(
  context: SpeelContext,
  verdeling: UitgeteldeVerdeling
): Speler | undefined {
  if (!context.leiderPositie) return undefined;
  const leider = context.leiderPositie;
  const dummy = context.dummyPositie ?? partnerVan(leider);
  const verdedigers = verdeling.onbekendeSpelers.filter(
    (sp) => sp !== leider && sp !== dummy
  );
  if (verdedigers.length !== 2) return undefined;

  const biedProfielen = leidProfielenAfUitBiedverloop(context.biedverloop ?? []);
  const slag1 = context.gespeeldeSlagen?.[0];
  const slag1Uitkomer = slag1?.uitkomer ?? slag1?.kaarten?.[0]?.speler;
  const slag1Kleur = slag1?.voorgespeeldeKleur;
  const slag1KaartUitkomer = slag1?.kaarten?.find(
    (item) => item.speler === slag1Uitkomer
  )?.kaart;

  const bekendeKaarten = [...(context.hand ?? []), ...(context.dummy ?? [])];
  const bekendePerKleur = groepeerEnSorteer(bekendeKaarten);

  const gevaarScore = (sp: Speler): number => {
    let score = 0;
    const prof = biedProfielen[sp];
    for (const kl of ALLE_KLEUREN) {
      const minLen = prof.minKleurlengtes[kl] ?? 0;
      if (minLen >= 5) {
        const eigenStoppers = bekendePerKleur[kl].filter(
          (c) => rangWaarde(c.rang) >= rangWaarde(Rang.Heer)
        ).length;
        if (!context.troef && eigenStoppers <= 1) {
          score += minLen >= 6 ? 4 : 3;
        } else if (context.troef && kl !== context.troef && minLen >= 6) {
          score += 2;
        }
      }
    }

    // In SA: slag-1 uitkomer met aanvallende uitkomst (honneur of 4e van boven) is gevaarlijk
    // wanneer leider/dummy in die kleur geen tweede zekere dekking meer hebben.
    if (!context.troef && slag1Uitkomer === sp && slag1Kleur && slag1KaartUitkomer) {
      const restInSlag1 = bekendePerKleur[slag1Kleur];
      const heeftZekereStopperOver =
        restInSlag1.some((c) => c.rang === Rang.Aas) ||
        (restInSlag1.some((c) => c.rang === Rang.Heer) && restInSlag1.length >= 2);
      const isAanvallendeUitkomst =
        rangWaarde(slag1KaartUitkomer.rang) >= rangWaarde(Rang.Boer) ||
        rangWaarde(slag1KaartUitkomer.rang) <= 6;
      if (isAanvallendeUitkomst && !heeftZekereStopperOver) {
        score += 3;
      }
    }
    return score;
  };

  const [v1, v2] = verdedigers;
  const s1 = gevaarScore(v1);
  const s2 = gevaarScore(v2);
  if (s1 >= 3 && s1 >= s2 + 2) return v1;
  if (s2 >= 3 && s2 >= s1 + 2) return v2;
  return undefined;
}

function evalueerOpenPlekkenEnGevaarlijkeHandTieBreaker(
  kaart: Kaart,
  inMarge: readonly PimcKandidaatScore[],
  context: SpeelContext,
  verdeling: UitgeteldeVerdeling,
  gespeeldeSleutels: ReadonlySet<string>
): Rood0910TieBreakerEvaluatie {
  const kleur = kaart.kleur;
  const kandidatenInKleur = inMarge.filter((c) => c.kaart.kleur === kleur);
  if (kandidatenInKleur.length < 2) {
    return { score: 0 };
  }

  // Controleer of er een relevante missende honneur (Vrouw of Heer) tussen de kandidaten zit
  const hoogsteKandW = Math.max(...kandidatenInKleur.map((c) => rangWaarde(c.kaart.rang)));
  const laagsteKandW = Math.min(...kandidatenInKleur.map((c) => rangWaarde(c.kaart.rang)));
  if (hoogsteKandW < rangWaarde(Rang.Heer)) {
    return { score: 0 };
  }

  let missendeTussenHonneur = false;
  for (let r = laagsteKandW + 1; r < hoogsteKandW; r++) {
    if (r >= rangWaarde(Rang.Vrouw) && !gespeeldeSleutels.has(`${kleur}:${r}`)) {
      const inEigenOfDummy = [
        ...(context.hand ?? []),
        ...(context.dummy ?? []),
      ].some((c) => c.kleur === kleur && rangWaarde(c.rang) === r);
      if (!inEigenOfDummy) {
        missendeTussenHonneur = true;
        break;
      }
    }
  }
  if (!missendeTussenHonneur) {
    return { score: 0 };
  }

  const rW = rangWaarde(kaart.rang);
  const isTopSlagKaart = rW === hoogsteKandW;
  const isSnitKaart = !isTopSlagKaart && rW >= rangWaarde(Rang.Tien);

  // 3e-hand snit vs. slaan (bijv. Noord speelt ♦2, Oost legt ♦3, Zuid kiest tussen ♦A en ♦B)
  if (context.huidigeSlag.length === 2 && context.huidigeSlag[0]?.kleur === kleur) {
    const aanZet = context.positie ?? verdeling.aanZet;
    const tweedeHand =
      context.huidigeSlagSpelers?.[1]?.speler ??
      volgendeSpeler(volgendeSpeler(volgendeSpeler(aanZet)));
    const vierdeHand = volgendeSpeler(aanZet);

    // 1. Gevaarlijke hand (hoogste prioriteit in tie-breaker): vermijd verliezende snit in de gevaarlijke 4e hand!
    const gevaarlijkeHand = identificeerGevaarlijkeHand(context, verdeling);
    if (gevaarlijkeHand && gevaarlijkeHand === vierdeHand) {
      if (isSnitKaart) {
        return {
          score: -1.8,
          regelId: 'ROOD09_GEVAARLIJKE_HAND',
          reden: maakRood0910Reden('ROOD09_GEVAARLIJKE_HAND', kaart),
        };
      }
      if (isTopSlagKaart) {
        return {
          score: 1.2,
          regelId: 'ROOD09_GEVAARLIJKE_HAND',
          reden: maakRood0910Reden('ROOD09_GEVAARLIJKE_HAND', kaart),
        };
      }
    }

    // 2. Open-plekken-prior (preëmpt / Ghestem / Michaels / Unusual 2SA):
    // Een snit in 3e hand wint als 2e hand de missende honneur bezit en verliest als 4e hand die bezit.
    const openPlekken = berekenOpenPlekkenPrior(context, verdeling, kleur);
    if (openPlekken && openPlekken.voorkeurVoorHonorBij) {
      if (openPlekken.voorkeurVoorHonorBij === tweedeHand) {
        // 2e hand heeft significant meer open plekken -> snijden kansrijker dan slaan
        if (isSnitKaart) {
          return {
            score: 1.6,
            regelId: 'ROOD09_OPEN_PLEKKEN_SNIT',
            reden: maakRood0910Reden('ROOD09_OPEN_PLEKKEN_SNIT', kaart),
          };
        }
        if (isTopSlagKaart) {
          return {
            score: -0.8,
            regelId: 'ROOD09_OPEN_PLEKKEN_SNIT',
            reden: maakRood0910Reden('ROOD09_OPEN_PLEKKEN_SNIT', kaart),
          };
        }
      } else if (openPlekken.voorkeurVoorHonorBij === vierdeHand) {
        // 4e hand heeft significant meer open plekken -> snit in 3e hand tegen de kansen in
        if (isSnitKaart) {
          return {
            score: -1.4,
            regelId: 'ROOD09_OPEN_PLEKKEN_SNIT',
            reden: maakRood0910Reden('ROOD09_OPEN_PLEKKEN_SNIT', kaart),
          };
        }
        if (isTopSlagKaart) {
          return {
            score: 1.2,
            regelId: 'ROOD09_OPEN_PLEKKEN_SNIT',
            reden: maakRood0910Reden('ROOD09_OPEN_PLEKKEN_SNIT', kaart),
          };
        }
      }
    }
  }

  return { score: 0 };
}

/**
 * Gecombineerde O(1) Rood 09/10 tie-breaker evaluatie voor gebruik binnen
 * `kiesTactischeTieBreakerVoorPimc` (uitsluitend binnen de strakke PIMC-marge).
 */
export function evalueerRood0910TieBreakerVoorKandidaat(params: {
  kaart: Kaart;
  inMarge: readonly PimcKandidaatScore[];
  context: SpeelContext;
  isVerdediger: boolean;
  verdeling: UitgeteldeVerdeling;
  gespeeldeSleutels: ReadonlySet<string>;
  eigenHand: readonly Kaart[];
  wintSlagNu: boolean;
}): Rood0910TieBreakerEvaluatie {
  const {
    kaart,
    inMarge,
    context,
    isVerdediger,
    verdeling,
    gespeeldeSleutels,
    eigenHand,
    wintSlagNu,
  } = params;

  if (isVerdediger) {
    // 1. Strategische troefuitkomst tegen geboden bijkleur (slag 1)
    const troefBonus = berekenTroefStartBonusTegenBijkleur(kaart, eigenHand, context);
    if (troefBonus.score !== 0) return troefBonus;

    // 2. Lavinthal spotkaart bij partners renonce (introever)
    const lavinthal = evalueerLavinthalIntroefTieBreaker(kaart, eigenHand, context, verdeling);
    if (lavinthal.score !== 0) return lavinthal;

    // 3. 3SA tempo-switch & hold-up alertheid
    const tempo3sa = evalueer3SATempoTieBreaker(kaart, eigenHand, context, wintSlagNu);
    if (tempo3sa.score !== 0) return tempo3sa;

    return { score: 0 };
  }

  // Leider / dummy: open-plekken-prior & gevaarlijke hand (Rood 09)
  return evalueerOpenPlekkenEnGevaarlijkeHandTieBreaker(
    kaart,
    inMarge,
    context,
    verdeling,
    gespeeldeSleutels
  );
}

/**
 * Controleert of `kaartSleutel` gelijk is aan een kaart (intern gedeelde helper indien gewenst).
 */
export function isZelfdeKaartRood0910(a: Kaart, b: Kaart): boolean {
  return kaartSleutel(a) === kaartSleutel(b);
}
