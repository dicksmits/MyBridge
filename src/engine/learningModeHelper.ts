/**
 * Helper- en evaluatiemodule voor de Training / Learning Modus (Opdracht 159).
 *
 * Biedt:
 * 1. Biedhints (`berekenBiedHint`) op basis van het actieve biedsysteem (incl. custom systemen zoals Bridge TV).
 * 2. Afspelhints (`berekenSpeelHint`) op basis van de 3-laags kaartspel-AI met tactische toelichting.
 * 3. Lichtgewicht geschiedenislijst (Undo-stack van snapshots) voor zowel de biedfase als de speelfase.
 */

import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type Speler,
} from '../types/bidding';
import { Kleur as CardsKleur, type Card } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type { CompletedTrick } from '../types/gameHistory';
import type { CardPlayTrace, SignalSystem } from '../types/cardPlayTracing';
import {
  bepaalSignalSystemUitConfig,
  resolveBiedTekst,
  type BiedRegel,
  type BiedSysteemProfiel,
  type SysteemUitkomstenConfig,
  type UitkomenEnSignalerenConfig,
} from './biddingSchema';
import { voegSysteemRegelsSamen } from './jsonBiddingEngine';
import { ALLE_BASIS_REGELS } from '../data/bidding';
import {
  bepaalBiedContext,
  getActiefJsonSysteem,
} from './biddingEngine';
import { kiesBiedingMetTrace, type BiddingTrace } from './bridge/tracing';
import {
  resolveBiddingRuleAndFamilyInfo,
  resolveSysteemVoorInspector,
} from './bridge/biddingRuleCatalog';
import { evalueerSpeelKaartSync, type GespeeldeSlagInfo } from './ai/playPipeline';
import { magKaartSpelen } from './play';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from '../types/play';
import { KLEUR_SYMBOLEN, RANG_NEDERLANDS } from '../ui/bridgeConstants';
import type { OndersteundeTaal } from '../i18n';

export type TafelSpelerNl = 'Noord' | 'Oost' | 'Zuid' | 'West';

const SPELER_NL_TO_EN: Readonly<Record<TafelSpelerNl, Speler>> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
};

const SPELERS_NL_VOLGORDE: readonly TafelSpelerNl[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
];

const BIED_KLEUR_SYMBOOL: Readonly<Record<BiedKleur, string>> = {
  [BiedKleur.Klaveren]: '♣',
  [BiedKleur.Ruiten]: '♦',
  [BiedKleur.Harten]: '♥',
  [BiedKleur.Schoppen]: '♠',
  [BiedKleur.SansAtout]: 'SA',
};

type RegelForcingStatus = NonNullable<BiedRegel['forcingStatus']>;

export const FORCING_LABELS: Readonly<Record<RegelForcingStatus, string>> = {
  'non-forcing': 'Non-forcing (NF)',
  inviterend: 'Inviterend (INV)',
  'forcing-1-ronde': 'Ronde-forcing (1RF)',
  'manche-forcing': 'Mancheforcing (GF)',
};

/**
 * Geeft het geformatteerde forcing status label per taal (NL/EN/FR).
 */
export function getForcingStatusLabel(
  status: RegelForcingStatus | string,
  taal: OndersteundeTaal = 'nl'
): string {
  const norm = String(status).trim().toLowerCase();
  if (
    norm === 'forcing-1-ronde' ||
    norm === '1rf' ||
    norm.includes('ronde-forcing') ||
    norm.includes('one-round') ||
    norm.includes('1 tour')
  ) {
    if (taal === 'en') return 'One-round forcing (1RF)';
    if (taal === 'fr') return 'Forcing 1 tour (1RF)';
    return 'Ronde-forcing (1RF)';
  }
  if (
    norm === 'manche-forcing' ||
    norm === 'gf' ||
    norm.includes('mancheforcing') ||
    norm.includes('game forcing') ||
    norm.includes('forcing de manche')
  ) {
    if (taal === 'en') return 'Game forcing (GF)';
    if (taal === 'fr') return 'Forcing de manche (GF)';
    return 'Mancheforcing (GF)';
  }
  if (
    norm === 'inviterend' ||
    norm === 'inv' ||
    norm.includes('invit') ||
    norm.includes('propositionnel')
  ) {
    if (taal === 'en') return 'Invitational (INV)';
    if (taal === 'fr') return 'Propositionnel (INV)';
    return 'Inviterend (INV)';
  }
  if (norm === 'non-forcing' || norm === 'nf' || norm.includes('non-forcing') || norm.includes('non forcing')) {
    if (taal === 'fr') return 'Non forcing (NF)';
    return 'Non-forcing (NF)';
  }
  if (taal === 'en') return 'System agreement (see explanation)';
  if (taal === 'fr') return 'Convention de système (voir explication)';
  return 'Systeemafspraak (zie toelichting)';
}

export interface BiedHintResultaat {
  aanbevolenBod: Bid;
  bodLabel: string;
  uitleg: string;
  regelId: string;
  regelNaam: string;
  familieId?: string;
  familieNaam: string;
  forcingStatus: string;
  handSamenvatting: string;
  systeemId: string;
  systeemNaam: string;
  isCustomSysteem: boolean;
  trace: BiddingTrace;
}

export interface BerekenBiedHintOpties {
  hand: readonly Card[];
  biedingen: readonly Bid[];
  speler?: TafelSpelerNl;
  gever?: TafelSpelerNl;
  vulnerability?: Vulnerability;
  systeemIdNZ?: string;
  systeemIdOW?: string;
  systeemOverride?: BiedSysteemProfiel;
  taal?: OndersteundeTaal;
}

export function formatteerBodLabel(bod: Bid): string {
  if (bod.type === BodType.Pas) return 'Pas';
  if (bod.type === BodType.Double) return 'X';
  if (bod.type === BodType.Redouble) return 'XX';
  const sym = bod.kleur ? BIED_KLEUR_SYMBOOL[bod.kleur] : 'SA';
  return `${bod.niveau ?? 1}${sym}`;
}

export function formatteerKaartLabel(kaart: Card): string {
  const sym = KLEUR_SYMBOLEN[kaart.kleur] ?? '♠';
  const rangInfo = RANG_NEDERLANDS[kaart.rang] ?? {
    letter: String(kaart.rang),
    naam: String(kaart.rang),
  };
  return `${sym}${rangInfo.letter}`;
}

/**
 * Berekent een onderbouwde biedhint voor de actieve speler op basis van het actieve biedsysteem
 * (inclusief custom/externe systemen zoals Bridge TV).
 */
export function berekenBiedHint(opties: BerekenBiedHintOpties): BiedHintResultaat {
  const spelerNl: TafelSpelerNl = opties.speler ?? 'Zuid';
  const geverNl: TafelSpelerNl = opties.gever ?? 'Noord';
  const spelerEn = SPELER_NL_TO_EN[spelerNl];
  const geverEn = SPELER_NL_TO_EN[geverNl];

  const context = bepaalBiedContext([...opties.biedingen], {
    speler: spelerEn,
    dealer: geverEn,
    kwetsbaarheid: opties.vulnerability ?? 'None',
    systeemIdNZ: opties.systeemIdNZ,
    systeemIdOW: opties.systeemIdOW,
  });

  const actiefSysteem =
    opties.systeemOverride ??
    (opties.systeemIdNZ && (spelerEn === 'north' || spelerEn === 'south')
      ? resolveSysteemVoorInspector(opties.systeemIdNZ)
      : opties.systeemIdOW && (spelerEn === 'east' || spelerEn === 'west')
      ? resolveSysteemVoorInspector(opties.systeemIdOW)
      : getActiefJsonSysteem(spelerEn, context));

  const { bid: aanbevolenBod, trace } = kiesBiedingMetTrace(
    [...opties.hand],
    context,
    undefined,
    actiefSysteem
  );

  const regelId = trace.selectedBid.triggeringRuleId;
  const resolvedInfo = resolveBiddingRuleAndFamilyInfo(regelId, actiefSysteem);
  const { alleRegels } = voegSysteemRegelsSamen(actiefSysteem, ALLE_BASIS_REGELS);
  const gematchteJsonRegel = alleRegels.find((r) => r.id === regelId);

  const taal = opties.taal ?? 'nl';
  const humanExplanation = trace.selectedBid.humanExplanation ?? '';
  const regelBeschrijving = gematchteJsonRegel
    ? resolveBiedTekst(gematchteJsonRegel.uitleg ?? gematchteJsonRegel.beschrijving, taal)
    : '';
  const uitlegLower = `${humanExplanation} ${regelBeschrijving}`.toLowerCase();

  const forcingKey = gematchteJsonRegel?.forcingStatus;
  const rawStatus = forcingKey
    ? forcingKey
    : aanbevolenBod.type === BodType.Pas
    ? 'non-forcing'
    : uitlegLower.includes('mancheforcing') ||
      uitlegLower.includes('manche-forcing') ||
      uitlegLower.includes('game forcing') ||
      uitlegLower.includes('forcing de manche') ||
      uitlegLower.includes('gf')
    ? 'manche-forcing'
    : uitlegLower.includes('invit') || uitlegLower.includes('propositionnel')
    ? 'inviterend'
    : uitlegLower.includes('forcing') ||
      uitlegLower.includes('transfer') ||
      Boolean(gematchteJsonRegel?.alert)
    ? 'forcing-1-ronde'
    : 'systeemafspraak';

  const forcingStatus = getForcingStatusLabel(rawStatus, taal);

  const regelNaam =
    trace.selectedBid.triggeringRuleName ??
    (gematchteJsonRegel ? resolveBiedTekst(gematchteJsonRegel.naam, taal) : undefined) ??
    resolvedInfo?.ruleName ??
    regelId;
  const familieId =
    trace.selectedBid.familieId ??
    gematchteJsonRegel?.familieId ??
    resolvedInfo?.familieId;
  const familieNaam =
    trace.selectedBid.familieNaam ??
    resolvedInfo?.familieNaam ??
    (taal === 'en' ? 'General Bidding Logic' : taal === 'fr' ? 'Logique générale des enchères' : 'Algemene biedlogica');

  const uitleg =
    aanbevolenBod.uitleg ??
    (regelBeschrijving || undefined) ??
    humanExplanation;

  const { hcp, distribution } = trace.handEvaluation;
  const [sLen = 0, hLen = 0, dLen = 0, cLen = 0] = distribution;
  const verdelingStr = `${sLen}=${hLen}=${dLen}=${cLen}`;
  const gesorteerd = [...distribution].sort((a, b) => b - a).join('');
  const isBalanced =
    gesorteerd === '4333' || gesorteerd === '4432' || gesorteerd === '5332';
  const balansStr = isBalanced
    ? (taal === 'en' ? 'balanced' : taal === 'fr' ? 'régulière' : 'evenwichtig')
    : (taal === 'en' ? 'unbalanced' : taal === 'fr' ? 'irrégulière' : 'onevenwichtig');
  const verdelingLabel =
    taal === 'en' ? 'distribution' : taal === 'fr' ? 'distribution' : 'verdeling';

  const fitDelen: string[] = [];
  const kaartSuffix = taal === 'en' ? '-card' : taal === 'fr' ? ' cartes' : '-kaart';
  if (sLen >= 4) fitDelen.push(`${sLen}${kaartSuffix} ♠`);
  if (hLen >= 4) fitDelen.push(`${hLen}${kaartSuffix} ♥`);
  if (dLen >= 4) fitDelen.push(`${dLen}${kaartSuffix} ♦`);
  if (cLen >= 4) fitDelen.push(`${cLen}${kaartSuffix} ♣`);
  const kleurSamenvatting = fitDelen.length > 0 ? ` (${fitDelen.join(', ')})` : '';

  const handSamenvatting = `${hcp} HCP · ${verdelingLabel} ${verdelingStr} (${balansStr})${kleurSamenvatting}`;

  return {
    aanbevolenBod,
    bodLabel: formatteerBodLabel(aanbevolenBod),
    uitleg,
    regelId,
    regelNaam,
    familieId,
    familieNaam,
    forcingStatus,
    handSamenvatting,
    systeemId: trace.systeemId ?? actiefSysteem.id,
    systeemNaam: trace.systeemNaam ?? actiefSysteem.naam,
    isCustomSysteem: Boolean(trace.isCustomSysteem ?? !actiefSysteem.ingebouwd),
    trace,
  };
}

export interface SpeelHintResultaat {
  aanbevolenKaart: Card;
  kaartLabel: string;
  regelId: string;
  tactischeToelichting: string;
  rolLabel: string;
  trace: CardPlayTrace;
}

export interface BerekenSpeelHintOpties {
  hand: readonly Card[];
  huidigeSlag: readonly { speler: string; kaart: Card }[];
  aanDeBeurt: TafelSpelerNl;
  leider?: TafelSpelerNl;
  dummy?: TafelSpelerNl;
  dummyHand?: readonly Card[];
  troef?: CardsKleur | null;
  legaleKaarten?: readonly Card[];
  biedingen?: readonly Bid[];
  gespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  signalSystem?: SignalSystem;
  uitkomenEnSignaleren?: UitkomenEnSignalerenConfig;
  uitkomsten?: SysteemUitkomstenConfig;
  tegenspel?: SysteemUitkomstenConfig;
  contract?: string;
  slagNummer?: number;
}

function naarPlayRang(rang: Card['rang']): PlayRang {
  if (rang === ('10' as Card['rang'])) {
    return 'T';
  }
  return rang as PlayRang;
}

export function bepaalLegaleSpeelKaarten(
  hand: readonly Card[],
  huidigeSlag: readonly { speler: string; kaart: Card }[],
  explicieteLegaleKaarten?: readonly Card[]
): Card[] {
  if (explicieteLegaleKaarten && explicieteLegaleKaarten.length > 0) {
    return [...explicieteLegaleKaarten];
  }
  if (huidigeSlag.length === 0) {
    return [...hand];
  }
  const voorgespeeld = huidigeSlag[0].kaart.kleur as PlayKleur;
  const playHand: PlayKaart[] = hand.map((k) => ({
    kleur: k.kleur as PlayKleur,
    rang: naarPlayRang(k.rang),
  }));
  const gefilterd = hand.filter((k) =>
    magKaartSpelen(playHand, voorgespeeld, {
      kleur: k.kleur as PlayKleur,
      rang: naarPlayRang(k.rang),
    })
  );
  return gefilterd.length > 0 ? gefilterd : [...hand];
}

/**
 * Berekent een onderbouwde speelkaart-hint tijdens het afspelen of tegenspelen
 * op basis van de bestaande 3-laags kaartspel-AI.
 */
export function berekenSpeelHint(opties: BerekenSpeelHintOpties): SpeelHintResultaat {
  const legaleKaarten = bepaalLegaleSpeelKaarten(
    opties.hand,
    opties.huidigeSlag,
    opties.legaleKaarten
  );

  const slagKaarten = opties.huidigeSlag.map((s) => s.kaart);
  const slagSpelers = opties.huidigeSlag.map((s) => ({
    speler: (SPELER_NL_TO_EN[s.speler as TafelSpelerNl] ?? 'south') as Speler,
    kaart: s.kaart,
  }));

  const positieEn = SPELER_NL_TO_EN[opties.aanDeBeurt];
  const leiderEn = opties.leider ? SPELER_NL_TO_EN[opties.leider] : undefined;
  const dummyEn = opties.dummy ? SPELER_NL_TO_EN[opties.dummy] : undefined;

  const sysUitkomsten = opties.uitkomsten ?? opties.tegenspel;
  const effectiveSignalSystem =
    opties.uitkomenEnSignaleren || sysUitkomsten
      ? bepaalSignalSystemUitConfig(
          opties.uitkomenEnSignaleren,
          opties.signalSystem ?? 'STANDARD_HIGH_LOW',
          sysUitkomsten
        )
      : opties.signalSystem;

  const { kaart: aanbevolenKaart, trace } = evalueerSpeelKaartSync({
    huidigeSlag: slagKaarten,
    huidigeSlagSpelers: slagSpelers,
    legaleKaarten,
    troef: opties.troef ?? undefined,
    hand: opties.hand,
    positie: positieEn,
    dummy: opties.dummyHand,
    dummyPositie: dummyEn,
    leiderPositie: leiderEn,
    gespeeldeSlagen: opties.gespeeldeSlagen,
    biedverloop: opties.biedingen,
    signalSystem: effectiveSignalSystem,
    uitkomenEnSignaleren: opties.uitkomenEnSignaleren,
    uitkomsten: sysUitkomsten,
    contract: opties.contract,
    trickNumber: opties.slagNummer ?? 1,
  });

  return {
    aanbevolenKaart,
    kaartLabel: formatteerKaartLabel(aanbevolenKaart),
    regelId: trace.matchedRuleId,
    tactischeToelichting: trace.trainerExplanation,
    rolLabel: trace.context.dutchRole,
    trace,
  };
}

// ---------------------------------------------------------------------------
// Undo-stack & Snapshot-beheer voor Biedfase en Speelfase
// ---------------------------------------------------------------------------

export interface BiddingUndoSnapshot {
  type: 'bidding';
  biedingen: Bid[];
  aanDeBeurt: TafelSpelerNl;
}

export interface PlayUndoSnapshot {
  type: 'playing';
  handen: {
    Noord: Card[];
    Oost: Card[];
    Zuid: Card[];
    West: Card[];
  };
  huidigeSlag: { speler: string; kaart: Card }[];
  laatsteSlag: { speler: string; kaart: Card }[];
  slagenStand: { nz: number; ow: number };
  voltooideSlagen: CompletedTrick[];
  aanDeBeurt: TafelSpelerNl;
  cardPlayTraces: CardPlayTrace[];
}

export type LearningUndoSnapshot = BiddingUndoSnapshot | PlayUndoSnapshot;

export function maakLegeUndoStack(): LearningUndoSnapshot[] {
  return [];
}

export function pushBiedUndoSnapshot(
  stack: readonly LearningUndoSnapshot[],
  snapshot: Omit<BiddingUndoSnapshot, 'type'>
): LearningUndoSnapshot[] {
  return [
    ...stack,
    {
      type: 'bidding',
      biedingen: snapshot.biedingen.map((b) => ({ ...b })),
      aanDeBeurt: snapshot.aanDeBeurt,
    },
  ];
}

export function pushSpeelUndoSnapshot(
  stack: readonly LearningUndoSnapshot[],
  snapshot: Omit<PlayUndoSnapshot, 'type'>
): LearningUndoSnapshot[] {
  return [
    ...stack,
    {
      type: 'playing',
      handen: {
        Noord: snapshot.handen.Noord.map((k) => ({ ...k })),
        Oost: snapshot.handen.Oost.map((k) => ({ ...k })),
        Zuid: snapshot.handen.Zuid.map((k) => ({ ...k })),
        West: snapshot.handen.West.map((k) => ({ ...k })),
      },
      huidigeSlag: snapshot.huidigeSlag.map((s) => ({
        speler: s.speler,
        kaart: { ...s.kaart },
      })),
      laatsteSlag: snapshot.laatsteSlag.map((s) => ({
        speler: s.speler,
        kaart: { ...s.kaart },
      })),
      slagenStand: { ...snapshot.slagenStand },
      voltooideSlagen: snapshot.voltooideSlagen.map((sl) => ({
        ...sl,
        kaarten: sl.kaarten.map((k) => ({ speler: k.speler, kaart: { ...k.kaart } })),
      })),
      aanDeBeurt: snapshot.aanDeBeurt,
      cardPlayTraces: [...snapshot.cardPlayTraces],
    },
  ];
}

export function popUndoSnapshot(stack: readonly LearningUndoSnapshot[]): {
  snapshot: LearningUndoSnapshot | null;
  stack: LearningUndoSnapshot[];
} {
  if (stack.length === 0) {
    return { snapshot: null, stack: [] };
  }
  const nieuw = stack.slice(0, stack.length - 1);
  const laatste = stack[stack.length - 1];
  return { snapshot: laatste, stack: nieuw };
}

/**
 * Zoekt in een bestaand biedverloop het laatste bod van de menselijke speler
 * en geeft de veilingstatus terug van het exacte moment vóór dat bod
 * (inclusief terugdraaien van alle daaropvolgende AI-biedingen).
 */
export function herstelVeilingNaarLaatsteMensBeurt(
  biedingen: readonly Bid[],
  gever: TafelSpelerNl,
  mensPositie: TafelSpelerNl
): BiddingUndoSnapshot | null {
  const geverIdx = SPELERS_NL_VOLGORDE.indexOf(gever);
  if (geverIdx === -1) return null;

  let laatsteMensIndex = -1;
  for (let i = biedingen.length - 1; i >= 0; i--) {
    const spelerVanBod = SPELERS_NL_VOLGORDE[(geverIdx + i) % 4];
    if (spelerVanBod === mensPositie) {
      laatsteMensIndex = i;
      break;
    }
  }

  if (laatsteMensIndex === -1) {
    return null;
  }

  return {
    type: 'bidding',
    biedingen: biedingen.slice(0, laatsteMensIndex).map((b) => ({ ...b })),
    aanDeBeurt: mensPositie,
  };
}
