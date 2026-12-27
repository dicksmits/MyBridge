import { useState, useEffect, useRef, useMemo, type ReactElement } from 'react';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type BodKleur,
  type BodNiveau,
  type BiedCall,
  type Speler,
  type FinalContract,
} from '../../types/bidding';
import type { Dealer, Vulnerability } from '../../types/dealer';
import { Kleur as CardsKleur, Rang as CardsRang, type Card, type Deal } from '../../types/cards';
import type { Kaart as PlayKaart, Kleur as PlayKleur, Rang as PlayRang } from '../../types/play';
import {
  isContractCompleted,
  extractFinalContract,
} from '../../engine/bidding';
import { determineSlagWinnaar } from '../../engine/play';
import { maakStandaardDeck, createDealWithAudit } from '../../engine/shuffle';
import { GameTable as EngineGameTable, type SlagVoltooid } from '../../engine/table/gameTable';
import { MensSpeler } from '../../engine/players/humanPlayer';
import { RobotSpeler } from '../../engine/players/robotPlayer';
import type { SpelerInterface } from '../../engine/players/player';
import { sorteerKaarten, KLEUR_SYMBOLEN } from '../bridgeConstants';
import { Card as CardComponent } from '../Card';
import {
  BiddingBox,
  bepaalIsDesktopBiedPaneelCompact,
  getDesktopBiedboxHoogteClass,
  getDesktopBiedPaneelContainerClass,
} from './BiddingBox';
import { BiddingHistory } from './BiddingHistory';
import { PlayTable } from './PlayTable';
import { groepeerKaartenPerKleur } from '../HandView';
import { ScoreScreen, ResultaatSlagenOverzicht } from './ScoreScreen';
import { ClubavondVergelijkingKaart } from './ClubavondVergelijkingKaart';
import {
  maakClubavondReferentie,
  type ClubavondSpeelContext,
} from '../../engine/tournament/clubavondReplay';
import {
  ChallengeCompactOverlayHint,
  ChallengeStandingsCard,
  type ChallengeSubmitStatus,
} from './ChallengePanel';
import type { ChallengeErrorCode, ChallengeStandingEntry } from '../../network/challengeClient';
import { RotateCcw, Eye, Flag, Lightbulb, Undo2, ShieldCheck, Check, Terminal, X, ArrowLeft, Settings, BarChart3, Trophy, ChevronsLeftRight, ChevronsRightLeft, Maximize2, Minimize2, ChevronLeft, ChevronRight } from 'lucide-react';

export interface FullscreenDocumentLike {
  fullscreenEnabled?: boolean;
  fullscreenElement?: unknown;
  documentElement?: {
    requestFullscreen?: (() => Promise<void> | void) | unknown;
  };
}

export function isFullscreenOndersteund(doc?: FullscreenDocumentLike | null): boolean {
  const targetDoc =
    doc === undefined ? (typeof document !== 'undefined' ? document : null) : doc;
  if (!targetDoc || !targetDoc.fullscreenEnabled) {
    return false;
  }
  return typeof targetDoc.documentElement?.requestFullscreen === 'function';
}

export const FULLSCREEN_TIP_STORAGE_KEY = 'mybridge_fullscreen_tip_dismissed';

export interface FullscreenTipCheckParams {
  isMobielOfTablet: boolean;
  viewportWidth: number;
  viewportHeight: number;
  isFullscreenSupported: boolean;
  isFullscreen: boolean;
  isDismissed: boolean;
}

export function moetFullscreenTipTonen(params: FullscreenTipCheckParams): boolean {
  if (params.isMobielOfTablet || params.isDismissed) {
    return false;
  }
  if (!params.isFullscreenSupported || params.isFullscreen) {
    return false;
  }
  return params.viewportWidth <= 1920 && params.viewportHeight <= 1080;
}

function leesFullscreenTipDismissed(): boolean {
  if (typeof localStorage === 'undefined') {
    return false;
  }
  try {
    return localStorage.getItem(FULLSCREEN_TIP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}
import { calculateScore } from '../../engine/scoring';
import { addCompletedGame, getGameById, setActiveGameId } from '../../store/gameHistoryStore';
import type { CompletedGame, CompletedTrick, CompletedTrickCard } from '../../types/gameHistory';
import {
  type PlayerPreferences,
  getWeergaveSpelerNaam,
  savePreferences,
  sorteerHand,
  getFreePlayBoardNumber,
  incrementFreePlayBoardNumber,
  resetFreePlayBoardNumber,
  bepaalVrijSpelBordConfiguratie,
} from '../../utils/playerPreferences';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import {
  bepaalLegaleSpeelKaarten,
  berekenBiedHint,
  berekenSpeelHint,
  herstelVeilingNaarLaatsteMensBeurt,
  maakLegeUndoStack,
  popUndoSnapshot,
  pushBiedUndoSnapshot,
  pushSpeelUndoSnapshot,
  type LearningUndoSnapshot,
} from '../../engine/learningModeHelper';
import { BiddingTracePanel } from './BiddingTracePanel';
import {
  kiesBiedingMetTrace,
  createSuggestedBidTrace,
  type BiddingTrace,
} from '../../engine/bridge/tracing';
import {
  isDevBiddingTraceEnabled,
  useDevBiddingTraceEnabled,
} from '../../utils/devMode';
import { bepaalBiedContext, getActiefJsonSysteem } from '../../engine/biddingEngine';
import { bepaalSignalSystemUitConfig, resolveBiedTekst } from '../../engine/biddingSchema';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../../engine/systemCardHelpers';
import {
  berekenSpeelplanTraceOverzicht,
  type SpeelplanTraceOverzicht,
} from '../../engine/ai/planVanAanpak';
import type { GespeeldeSlagInfo } from '../../engine/ai/playPipeline';
import type { CardPlayTrace } from '../../types/cardPlayTracing';
import {
  clearCardPlayTraces,
  createManualPlayTrace,
  getCardPlayTraces,
  recordCardPlayTrace,
  setSignalSystem as setStoreSignalSystem,
  useCardPlayTracing,
} from '../../store/cardPlayTraceStore';
import { resetAnalyse } from '../../store/analyseStore';
import { AnalyseSidebar } from './AnalyseSidebar';
import { ClaimModal, berekenResterendeSlagen } from './ClaimModal';
import {
  evalueerClaim,
  detecteerRobotClaim,
  formatClaimToelichting,
  type ClaimEvaluatieResultaat,
  type ClaimVerzoek,
} from '../../engine/bridge/claimEngine';
import type { Denominatie } from '../../types/double-dummy';
import { useTranslation } from '../../i18n';
import { formatBod, formatKaart, formatWindrichting } from '../../i18n/bridgeFormat';
import {
  createHandHistoryRecordFromCompletedGame,
  saveHandHistoryRecord,
  type HandHistoryModus,
} from '../../utils/handHistory';
import { berekenTeamsImpVoorBord } from '../../engine/tournament/teamsImpTournament';
import {
  formatSpelerLijnTekst,
  formatSpelerPaarTekst,
} from '../../engine/tournament/multiplexClubRotation';
import {
  berekenDesktopSpeeltafelMaten,
  useResponsiveSpeeltafelLayout,
  berekenGegroepeerdeHandWaaier,
  berekenMobielTabletBiedKaartBreedte,
  berekenIntraSuitKaartOverlapPx,
} from '../responsiveLayout';
import { ResponsiveDrawer } from './ResponsiveDrawer';

export type SpelFase = 'bidding' | 'playing' | 'scored';

export interface SpelStatus {
  fase: SpelFase;
  biedingHistorie: readonly Bid[];
  contract?: {
    niveau: number;
    kleur: BiedKleur | 'NT';
    leider: 'Noord' | 'Oost' | 'Zuid' | 'West';
    dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West';
    dubbel: 'geen' | 'X' | 'XX';
  };
}

export interface GameTableProps {
  initialHanden?: {
    Noord: Card[];
    Oost: Card[];
    Zuid: Card[];
    West: Card[];
  };
  initialBiedingen?: readonly Bid[];
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onStatusChange?: (status: SpelStatus) => void;
  engineTable?: EngineGameTable;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  autoStartVeiling?: boolean;
  initialSlagenStand?: { nz: number; ow: number };
  initialFinalContract?: FinalContract;
  trickDelayMs?: number;
  vulnerability?: Vulnerability;
  onBekijkAnalyse?: (gameId: string) => void;
  onSpelVoltooid?: (result: {
    scoreNs: number;
    contract?: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    tricks?: number;
    openingLead?: string;
    finalContract?: FinalContract | null;
    tricksWon?: { NS: number; EW: number };
    isClaim?: boolean;
  }) => void;
  onTerugNaarToernooi?: () => void;
  onTerugNaarOverzicht?: () => void;
  terugDoel?: 'overzicht' | 'competitie' | 'clubzitting' | 'toernooi';
  isToernooiModus?: boolean;
  spelerPaarNummer?: number;
  systeemIdNZ?: string;
  systeemIdOW?: string;
  boardNumber?: number;
  spelModus?: HandHistoryModus;
  toernooiNaam?: string;
  closedRoomScoreNs?: number;
  initialHuidigeSlag?: { speler: string; kaart: Card }[];
  initialResultaatGeopend?: boolean;
  initialLearningHintOpen?: boolean;
  initialTandwielOpen?: boolean;
  autoStartMetInitialBiedingen?: boolean;
  initialGespeeldeSlagen?: readonly GespeeldeSlagInfo[];
  initialCompletedSlagen?: readonly CompletedTrick[];
  initialClaimMelding?: ClaimEvaluatieResultaat | null;
  initialBiedingBevestigd?: boolean;
  initialAanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onBoardNumberChange?: (
    boardNumber: number,
    dealer: Dealer,
    vulnerability: Vulnerability
  ) => void;
  viewportOverride?: {
    width: number;
    height: number;
  };
  clubavondContext?: ClubavondSpeelContext | null;
  challengeContext?: GameTableChallengeContext | null;
  pbnReeks?: PbnReeksNavigatie;
}

export interface GameTableChallengeContext {
  challengeId: string;
  boardNo: number;
  playerId: string;
  submitStatus: ChallengeSubmitStatus;
  serverScoreNs: number | null;
  submitErrorCode: ChallengeErrorCode | null;
  submitErrorMessage?: string;
  standings: readonly ChallengeStandingEntry[];
  fieldSize?: number | null;
  standingsLoading: boolean;
  standingsErrorCode: ChallengeErrorCode | null;
  standingsErrorMessage?: string;
  onRetrySubmit: () => void;
  onRefreshStandings: () => void;
  onNextBoard?: () => void;
  nextBoardLoading?: boolean;
  nextBoardErrorCode?: ChallengeErrorCode | null;
  nextBoardErrorMessage?: string;
  onExitChallenge?: () => void;
}

export interface PbnReeksNavigatie {
  huidigIndex: number;
  totaal: number;
  onVorig: () => void;
  onVolgend: () => void;
  onNieuweDeal: () => void;
}

/**
 * Bepaalt de weergave-speler voor een robotclaim (WBF Law 68A / Law 42 & 43):
 * wanneer de leider-partij claimt (ook vanaf de dummy), verwijst de claimtekst altijd naar de leider.
 */
export function bepaalRobotClaimWeergaveSpeler(
  claimendeSpeler: Speler,
  leider?: Speler
): Speler {
  if (!leider) return claimendeSpeler;
  const claimIsNs = claimendeSpeler === 'north' || claimendeSpeler === 'south';
  const leiderIsNs = leider === 'north' || leider === 'south';
  return claimIsNs === leiderIsNs ? leider : claimendeSpeler;
}

export const AUTO_SINGLETON_DELAY_MS = 400;

export interface AutoSingletonOpties {
  speelSingletonAutomatisch: boolean;
  isPlayingFase: boolean;
  isSpelVoltooid: boolean;
  isClaimVoltooid?: boolean;
  heeftActieveRobotClaim?: boolean;
  isMensAanDeBeurt: boolean;
  actieveSpeler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  hand: readonly Card[];
  huidigeSlag: readonly { speler: string; kaart: Card }[];
}

/**
 * Bepaalt of er een gedwongen singleton automatisch gespeeld moet worden (Law 44C: Requirement to Follow Suit).
 * Geldt uitsluitend wanneer:
 * - de voorkeur `speelSingletonAutomatisch` op Ja (true) staat,
 * - het spel in de speelfase is en niet voltooid,
 * - de menselijke speler aan de beurt is (voor eigen hand óf voor de dummy),
 * - er al minstens 1 kaart (en minder dan 4) in de huidige slag ligt (dus nooit bij het uitkomen van een nieuwe slag),
 * - de actieve speler nog geen kaart in deze slag heeft gespeeld, en
 * - kleur bekennen in de voorgespeelde kleur exact 1 legale kaart overlaat (en geen renonce is).
 */
export function bepaalAutoSingletonKaart(opties: AutoSingletonOpties): Card | null {
  if (
    !opties.speelSingletonAutomatisch ||
    !opties.isPlayingFase ||
    opties.isSpelVoltooid ||
    opties.isClaimVoltooid ||
    opties.heeftActieveRobotClaim ||
    !opties.isMensAanDeBeurt
  ) {
    return null;
  }

  if (opties.huidigeSlag.length < 1 || opties.huidigeSlag.length >= 4) {
    return null;
  }

  if (opties.huidigeSlag.some((b) => b.speler === opties.actieveSpeler)) {
    return null;
  }

  const resterendeHand = opties.hand.filter(
    (k) =>
      !opties.huidigeSlag.some(
        (b) => b.kaart.kleur === k.kleur && b.kaart.rang === k.rang
      )
  );
  if (resterendeHand.length === 0) {
    return null;
  }

  const voorgespeeldeKleur = opties.huidigeSlag[0]?.kaart.kleur;
  if (!voorgespeeldeKleur) {
    return null;
  }

  const legaleKaarten = bepaalLegaleSpeelKaarten(resterendeHand, opties.huidigeSlag);
  if (legaleKaarten.length === 1 && legaleKaarten[0].kleur === voorgespeeldeKleur) {
    return legaleKaarten[0];
  }

  return null;
}

/**
 * Plant het automatisch bijspelen van een gedwongen singleton na een korte, natuurlijke pauze (~400 ms).
 * Retourneert een cleanup-functie waarmee een lopende timer geannuleerd kan worden, of `null` wanneer er geen singleton is.
 */
export function planAutoSingletonTimer(
  opties: AutoSingletonOpties,
  onSpeelSingleton: (kaart: Card) => void,
  delayMs: number = AUTO_SINGLETON_DELAY_MS
): (() => void) | null {
  const singletonKaart = bepaalAutoSingletonKaart(opties);
  if (!singletonKaart) {
    return null;
  }

  const timer = setTimeout(() => {
    onSpeelSingleton(singletonKaart);
  }, delayMs);

  return () => {
    clearTimeout(timer);
  };
}

export function maakSchoneSpeelHandenUitDeal(bronDeal: Deal): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  return {
    Noord: [...bronDeal.north],
    Oost: [...bronDeal.east],
    Zuid: [...bronDeal.south],
    West: [...bronDeal.west],
  };
}

export interface TafelStateNaUndo {
  fase: 'bidding' | 'playing';
  biedingen?: Bid[];
  handen: {
    Noord: Card[];
    Oost: Card[];
    Zuid: Card[];
    West: Card[];
  };
  huidigeSlag: { speler: string; kaart: Card }[];
  laatsteSlag: { speler: string; kaart: Card }[];
  slagenStand: { nz: number; ow: number };
  overrideAanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West' | null;
}

export function pasUndoSnapshotToeOpTafelState(
  snapshot: LearningUndoSnapshot,
  bronDeal: Deal
): TafelStateNaUndo {
  if (snapshot.type === 'bidding') {
    return {
      fase: 'bidding',
      biedingen: [...snapshot.biedingen],
      handen: maakSchoneSpeelHandenUitDeal(bronDeal),
      huidigeSlag: [],
      laatsteSlag: [],
      slagenStand: { nz: 0, ow: 0 },
      overrideAanDeBeurt: null,
    };
  }
  return {
    fase: 'playing',
    handen: {
      Noord: [...snapshot.handen.Noord],
      Oost: [...snapshot.handen.Oost],
      Zuid: [...snapshot.handen.Zuid],
      West: [...snapshot.handen.West],
    },
    huidigeSlag: [...snapshot.huidigeSlag],
    laatsteSlag: [...snapshot.laatsteSlag],
    slagenStand: { ...snapshot.slagenStand },
    overrideAanDeBeurt: snapshot.aanDeBeurt,
  };
}

const SPELERS_NL: readonly ('Noord' | 'Oost' | 'Zuid' | 'West')[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
];

const SPELER_NL_TO_EN: Record<string, Speler> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
  north: 'north',
  east: 'east',
  south: 'south',
  west: 'west',
};

const SPELER_EN_TO_NL: Record<Speler, 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

const VOLGENDE_SPELER_NL: Record<
  'Noord' | 'Oost' | 'Zuid' | 'West',
  'Noord' | 'Oost' | 'Zuid' | 'West'
> = {
  Noord: 'Oost',
  Oost: 'Zuid',
  Zuid: 'West',
  West: 'Noord',
};

const PARTNER_NL: Record<
  'Noord' | 'Oost' | 'Zuid' | 'West',
  'Noord' | 'Oost' | 'Zuid' | 'West'
> = {
  Noord: 'Zuid',
  Zuid: 'Noord',
  Oost: 'West',
  West: 'Oost',
};

function bidToBiedCall(bod: Bid, spelerEn: Speler): BiedCall {
  if (bod.type === BodType.Pas) {
    return { callType: 'pass', bieder: spelerEn };
  }
  if (bod.type === BodType.Double) {
    return { callType: 'double', bieder: spelerEn };
  }
  if (bod.type === BodType.Redouble) {
    return { callType: 'redouble', bieder: spelerEn };
  }

  const kleurMap: Record<BiedKleur, BodKleur> = {
    [BiedKleur.Klaveren]: 'clubs',
    [BiedKleur.Ruiten]: 'diamonds',
    [BiedKleur.Harten]: 'hearts',
    [BiedKleur.Schoppen]: 'spades',
    [BiedKleur.SansAtout]: 'notrump',
  };

  const bodKleur = bod.kleur ? kleurMap[bod.kleur] : 'clubs';
  return {
    callType: 'bid',
    bieder: spelerEn,
    bod: {
      bieder: spelerEn,
      niveau: (bod.niveau ?? 1) as BodNiveau,
      kleur: bodKleur,
    },
  };
}

function converteerNaarBiedCalls(
  biedingen: readonly Bid[],
  gever: 'Noord' | 'Oost' | 'Zuid' | 'West'
): BiedCall[] {
  const geverIdx = SPELERS_NL.indexOf(gever);
  return biedingen.map((bod, idx) => {
    const spelerNl = SPELERS_NL[(geverIdx + idx) % 4];
    const spelerEn = SPELER_NL_TO_EN[spelerNl];
    return bidToBiedCall(bod, spelerEn);
  });
}

function biedCallToBid(call: BiedCall): Bid {
  if (call.callType === 'pass') {
    return { type: BodType.Pas, speler: call.bieder, alert: call.alert, uitleg: call.uitleg, trace: call.trace };
  }
  if (call.callType === 'double') {
    return { type: BodType.Double, speler: call.bieder, alert: call.alert, uitleg: call.uitleg, trace: call.trace };
  }
  if (call.callType === 'redouble') {
    return { type: BodType.Redouble, speler: call.bieder, alert: call.alert, uitleg: call.uitleg, trace: call.trace };
  }
  const kleurMap: Record<BodKleur, BiedKleur> = {
    clubs: BiedKleur.Klaveren,
    diamonds: BiedKleur.Ruiten,
    hearts: BiedKleur.Harten,
    spades: BiedKleur.Schoppen,
    notrump: BiedKleur.SansAtout,
  };
  return {
    type: BodType.Bod,
    niveau: call.bod?.niveau ?? 1,
    kleur: call.bod ? kleurMap[call.bod.kleur] : BiedKleur.SansAtout,
    speler: call.bieder,
    alert: call.alert,
    uitleg: call.uitleg,
    trace: call.trace,
  };
}

function generateNewDeal(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  const deck = maakStandaardDeck();
  const { deal } = createDealWithAudit(deck);
  return {
    Noord: sorteerKaarten(deal.slice(0, 13)),
    Oost: sorteerKaarten(deal.slice(13, 26)),
    Zuid: sorteerKaarten(deal.slice(26, 39)),
    West: sorteerKaarten(deal.slice(39, 52)),
  };
}

function valideerDealVoorTafel(deal: Deal): { pos: Speler; aantal: number } | null {
  const posities: readonly Speler[] = ['north', 'east', 'south', 'west'];
  for (const pos of posities) {
    const hand = deal[pos];
    if (!hand || !Array.isArray(hand) || hand.length !== 13) {
      return { pos, aantal: hand?.length ?? 0 };
    }
  }
  return null;
}

const DEFAULT_BIEDINGEN: readonly Bid[] = [];

export function moetResultaatSchermTonen({
  isSpelVoltooid,
  isRondgepast,
  heeftContract,
  isClaimVoltooid,
  huidigeSlagLengte,
  laatsteSlagLengte,
  isResultaatGeopend,
}: {
  isSpelVoltooid: boolean;
  isRondgepast: boolean;
  heeftContract: boolean;
  isClaimVoltooid: boolean;
  huidigeSlagLengte: number;
  laatsteSlagLengte: number;
  isResultaatGeopend: boolean;
}): boolean {
  if (!isSpelVoltooid || isRondgepast || !heeftContract) {
    return false;
  }
  if (isClaimVoltooid) {
    return true;
  }
  if (huidigeSlagLengte === 4 || laatsteSlagLengte === 4) {
    return isResultaatGeopend;
  }
  return true;
}

function mapCompletedTricksNaarGespeeldeSlagenInfo(
  slagen: readonly CompletedTrick[]
): GespeeldeSlagInfo[] {
  return slagen.map((slag) => {
    const winnendeKaart =
      slag.kaarten.find((c) => c.speler === slag.winnaar)?.kaart ??
      slag.kaarten[0]?.kaart;
    return {
      winnaar: SPELER_NL_TO_EN[slag.winnaar] ?? 'north',
      winnendeKaart,
      voorgespeeldeKleur: slag.leadKleur,
      troef: slag.troefKleur ?? undefined,
      uitkomer: slag.uitkomst ? SPELER_NL_TO_EN[slag.uitkomst] : undefined,
      kaarten: slag.kaarten.map((c) => ({
        speler: SPELER_NL_TO_EN[c.speler] ?? 'north',
        kaart: c.kaart,
      })),
    };
  });
}

export function GameTable({
  initialHanden,
  initialBiedingen = DEFAULT_BIEDINGEN,
  gever: geverProp,
  onStatusChange,
  engineTable,
  mensPositie = 'Zuid',
  autoStartVeiling = true,
  initialSlagenStand,
  initialFinalContract,
  trickDelayMs = 1500,
  vulnerability: vulnerabilityProp,
  onBekijkAnalyse,
  onSpelVoltooid,
  onTerugNaarToernooi,
  onTerugNaarOverzicht,
  terugDoel,
  isToernooiModus,
  spelerPaarNummer,
  systeemIdNZ,
  systeemIdOW,
  boardNumber: boardNumberProp,
  spelModus,
  toernooiNaam,
  closedRoomScoreNs,
  initialHuidigeSlag,
  initialResultaatGeopend = false,
  initialLearningHintOpen = false,
  initialTandwielOpen = false,
  autoStartMetInitialBiedingen = false,
  initialGespeeldeSlagen,
  initialCompletedSlagen,
  initialClaimMelding = null,
  initialBiedingBevestigd = false,
  initialAanDeBeurt,
  onBoardNumberChange,
  viewportOverride,
  clubavondContext = null,
  challengeContext = null,
  pbnReeks,
}: GameTableProps): ReactElement {
  const kanTerugNaarToernooi = Boolean(onTerugNaarToernooi) && isToernooiModus !== false;
  const heeftActievePbnReeks = Boolean(pbnReeks && pbnReeks.totaal > 1);
  const heeftVolgendPbnSpel = Boolean(
    pbnReeks && pbnReeks.totaal > 1 && pbnReeks.huidigIndex < pbnReeks.totaal - 1
  );
  const initieelBord =
    boardNumberProp ?? (isToernooiModus ? 1 : getFreePlayBoardNumber());
  const initieleConfig = bepaalVrijSpelBordConfiguratie(initieelBord);
  const [actiefBordNummer, setActiefBordNummer] = useState<number>(initieelBord);
  const [actieveGever, setActieveGever] = useState<'Noord' | 'Oost' | 'Zuid' | 'West'>(
    geverProp ?? initieleConfig.geverNl
  );
  const [actieveVulnerability, setActieveVulnerability] = useState<Vulnerability>(
    vulnerabilityProp ?? initieleConfig.vulnerability
  );

  useEffect(() => {
    if (boardNumberProp !== undefined) {
      setActiefBordNummer(boardNumberProp);
    }
  }, [boardNumberProp]);

  useEffect(() => {
    if (geverProp !== undefined) {
      setActieveGever(geverProp);
    }
  }, [geverProp]);

  useEffect(() => {
    if (vulnerabilityProp !== undefined) {
      setActieveVulnerability(vulnerabilityProp);
    }
  }, [vulnerabilityProp]);

  const boardNumber = actiefBordNummer;
  const gever = actieveGever;
  const vulnerability = actieveVulnerability;

  const spelIdRef = useRef<string>(`game-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const voltooideSlagenRef = useRef<CompletedTrick[]>(
    initialCompletedSlagen ? [...initialCompletedSlagen] : []
  );
  const engineSlagenRef = useRef<SlagVoltooid[]>([]);
  const heeftSpelOpgeslagenRef = useRef<boolean>(false);

  const [dealNummer, setDealNummer] = useState<number>(0);
  const [initieleHandenSnapshot] = useState(() => initialHanden ?? generateNewDeal());
  const [handen, setHanden] = useState(() => initieleHandenSnapshot);
  const [deal, setDeal] = useState<Deal>(() => ({
    north: [...initieleHandenSnapshot.Noord],
    east: [...initieleHandenSnapshot.Oost],
    south: [...initieleHandenSnapshot.Zuid],
    west: [...initieleHandenSnapshot.West],
  }));
  const dealFout = useMemo(
    () =>
      !engineTable && autoStartVeiling && initialBiedingen.length === 0
        ? valideerDealVoorTafel(deal)
        : null,
    [deal, engineTable, autoStartVeiling, initialBiedingen.length]
  );
  const [biedingen, setBiedingen] = useState<readonly Bid[]>(() => initialBiedingen);
  const [huidigeSlag, setHuidigeSlag] = useState<{ speler: string; kaart: Card }[]>(
    () => (initialHuidigeSlag ? [...initialHuidigeSlag] : [])
  );
  const [laatsteSlag, setLaatsteSlag] = useState<{ speler: string; kaart: Card }[]>(
    () => (initialHuidigeSlag && initialHuidigeSlag.length === 4 ? [...initialHuidigeSlag] : [])
  );
  const [isResultaatGeopend, setIsResultaatGeopend] = useState<boolean>(
    () => initialResultaatGeopend
  );
  const [slagenStand, setSlagenStand] = useState(() => initialSlagenStand ?? { nz: 0, ow: 0 });
  const [overrideAanDeBeurt, setOverrideAanDeBeurt] = useState<
    'Noord' | 'Oost' | 'Zuid' | 'West' | null
  >(() => initialAanDeBeurt ?? null);
  const [actueleTrickDelay, setActueleTrickDelay] = useState<number>(trickDelayMs);
  const actueleTrickDelayRef = useRef<number>(trickDelayMs);
  actueleTrickDelayRef.current = actueleTrickDelay;

  const sysNZ = useMemo(
    () => getActiefJsonSysteem('north', { systeemIdNZ, systeemIdOW }),
    [systeemIdNZ, systeemIdOW]
  );
  const sysOW = useMemo(
    () => getActiefJsonSysteem('east', { systeemIdNZ, systeemIdOW }),
    [systeemIdNZ, systeemIdOW]
  );
  const [isBiedverloopHudOpen, setIsBiedverloopHudOpen] = useState<boolean>(false);

  const leadsNZ = useMemo(() => {
    return bepaalStandaardUitkomenEnSignaleren(sysNZ);
  }, [sysNZ]);

  const leadsOW = useMemo(() => {
    return bepaalStandaardUitkomenEnSignaleren(sysOW);
  }, [sysOW]);

  const uitkomstenNZ = useMemo(() => {
    return bepaalStandaardUitkomsten(sysNZ);
  }, [sysNZ]);

  const uitkomstenOW = useMemo(() => {
    return bepaalStandaardUitkomsten(sysOW);
  }, [sysOW]);
  const volgendeSlagResolverRef = useRef<(() => void) | null>(null);
  const bevestigStartSpelResolverRef = useRef<(() => void) | null>(null);
  const heeftInitieelSpelVoortgang = Boolean(
    initialFinalContract ||
      initialResultaatGeopend ||
      (initialSlagenStand && initialSlagenStand.nz + initialSlagenStand.ow > 0) ||
      (initialHuidigeSlag && initialHuidigeSlag.length > 0) ||
      initialBiedingBevestigd
  );
  const [isBiedingBevestigd, setIsBiedingBevestigd] = useState<boolean>(
    () => heeftInitieelSpelVoortgang
  );
  const isBiedingBevestigdRef = useRef<boolean>(isBiedingBevestigd);
  isBiedingBevestigdRef.current = isBiedingBevestigd;

  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );
  const preferencesRef = useRef<PlayerPreferences>(preferences);
  preferencesRef.current = preferences;
  const [isHintOpen, setIsHintOpen] = useState<boolean>(() => initialLearningHintOpen);
  const isFullscreenSupported = isFullscreenOndersteund();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [isFullscreenTipDismissed, setIsFullscreenTipDismissed] = useState<boolean>(() =>
    leesFullscreenTipDismissed()
  );

  const handleDismissFullscreenTip = () => {
    setIsFullscreenTipDismissed(true);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(FULLSCREEN_TIP_STORAGE_KEY, '1');
      } catch {
        // Negeer opslagfouten (bijv. privémodus)
      }
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') {
      return;
    }
    try {
      if (document.fullscreenElement) {
        const exitRes = document.exitFullscreen?.();
        if (exitRes && typeof exitRes.catch === 'function') {
          exitRes.catch(() => {});
        }
      } else {
        const reqRes = document.documentElement?.requestFullscreen?.();
        if (reqRes && typeof reqRes.catch === 'function') {
          reqRes.catch(() => {});
        }
      }
    } catch {
      // Negeer wanneer de browser fullscreen weigert of niet ondersteunt
    }
  };
  const [undoStack, setUndoStack] = useState<LearningUndoSnapshot[]>(() => maakLegeUndoStack());
  const [engineResumeState, setEngineResumeState] = useState<
    | null
    | { id: number; fase: 'bidding'; biedverloop: BiedCall[] }
    | {
        id: number;
        fase: 'playing';
        biedverloop: BiedCall[];
        handen: Deal;
        huidigeSlag: Array<{ speler: Speler; kaart: Card }>;
        slagen: SlagVoltooid[];
        slagenNs: number;
        slagenEw: number;
        huidigeAanBeurt: Speler;
      }
  >(null);

  const { t, taal } = useTranslation();
  const eindscorePrimaireActie = () => {
    if (challengeContext?.onNextBoard) {
      challengeContext.onNextBoard();
      return;
    }
    if (pbnReeks && pbnReeks.totaal > 1) {
      if (heeftVolgendPbnSpel) {
        pbnReeks.onVolgend();
      } else {
        pbnReeks.onNieuweDeal();
      }
      return;
    }
    handleNieuwSpel();
  };
  const eindscorePrimaireLabel = challengeContext?.onNextBoard
    ? challengeContext.nextBoardLoading
      ? t('challenge.volgendBordLaden', { boardNo: challengeContext.boardNo + 1 })
      : t('challenge.volgendBordKnop', { boardNo: challengeContext.boardNo + 1 })
    : pbnReeks && pbnReeks.totaal > 1
      ? heeftVolgendPbnSpel
        ? t('speeltafel.pbnReeksVolgendSpelKnop', {
            nr: pbnReeks.huidigIndex + 2,
            totaal: pbnReeks.totaal,
          })
        : t('speeltafel.pbnReeksNieuweDealKnop')
      : undefined;
  const eindscoreNieuweDealActie =
    pbnReeks && heeftVolgendPbnSpel ? pbnReeks.onNieuweDeal : undefined;
  const isMensNZ = mensPositie === 'Noord' || mensPositie === 'Zuid';
  const sysNZNaam =
    (sysNZ.ingebouwd || sysNZ.isStandaard) && sysNZ.naamI18n
      ? resolveBiedTekst(sysNZ.naamI18n, taal)
      : sysNZ.naam;
  const sysOWNaam =
    (sysOW.ingebouwd || sysOW.isStandaard) && sysOW.naamI18n
      ? resolveBiedTekst(sysOW.naamI18n, taal)
      : sysOW.naam;
  const actieveTegenstandersSysteemNaam = isMensNZ ? sysOWNaam : sysNZNaam;
  const actieveEigenSysteemNaam = isMensNZ ? sysNZNaam : sysOWNaam;
  const [isClaimModalOpen, setIsClaimModalOpen] = useState<boolean>(false);
  const [claimMelding, setClaimMelding] = useState<ClaimEvaluatieResultaat | null>(
    initialClaimMelding
  );
  const [isClaimVoltooid, setIsClaimVoltooid] = useState<boolean>(
    Boolean(initialClaimMelding?.isGoedgekeurd)
  );
  const [isRobotClaimAfgewezen, setIsRobotClaimAfgewezen] = useState<boolean>(false);
  const robotClaimAfgewezenRef = useRef<boolean>(false);

  const cardPlayTracing = useCardPlayTracing();
  const robotsRef = useRef<Partial<Record<Speler, RobotSpeler>>>({});
  const actieveSlagKaartenRef = useRef<{ speler: Speler; kaart: Card }[]>([]);

  useEffect(() => {
    const activeSignalNZ = bepaalSignalSystemUitConfig(
      leadsNZ,
      preferences.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenNZ
    );
    const activeSignalOW = bepaalSignalSystemUitConfig(
      leadsOW,
      preferences.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenOW
    );
    setStoreSignalSystem(activeSignalNZ);
    robotsRef.current.north?.setSignalSystem(activeSignalNZ);
    robotsRef.current.south?.setSignalSystem(activeSignalNZ);
    robotsRef.current.east?.setSignalSystem(activeSignalOW);
    robotsRef.current.west?.setSignalSystem(activeSignalOW);
    robotsRef.current.north?.setUitkomsten(uitkomstenNZ);
    robotsRef.current.south?.setUitkomsten(uitkomstenNZ);
    robotsRef.current.east?.setUitkomsten(uitkomstenOW);
    robotsRef.current.west?.setUitkomsten(uitkomstenOW);
  }, [leadsNZ, leadsOW, uitkomstenNZ, uitkomstenOW, preferences.signalSystem]);

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setPreferences(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const handleSavePreferences = (newPrefs: PlayerPreferences) => {
    savePreferences(newPrefs);
    userPreferencesStore.werkVoorkeurenBij(newPrefs);
    setPreferences(newPrefs);
    if (newPrefs.wedstrijdregels) {
      setIsHintOpen(false);
    }
    const activeSignalNZ = bepaalSignalSystemUitConfig(
      leadsNZ,
      newPrefs.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenNZ
    );
    const activeSignalOW = bepaalSignalSystemUitConfig(
      leadsOW,
      newPrefs.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenOW
    );
    setStoreSignalSystem(activeSignalNZ);
    robotsRef.current.north?.setSignalSystem(activeSignalNZ);
    robotsRef.current.south?.setSignalSystem(activeSignalNZ);
    robotsRef.current.east?.setSignalSystem(activeSignalOW);
    robotsRef.current.west?.setSignalSystem(activeSignalOW);
  };

  const handleToggleWedstrijdregels = () => {
    const nieuw = !preferences.wedstrijdregels;
    handleSavePreferences({
      ...preferences,
      wedstrijdregels: nieuw,
    });
  };

  const isTrainerModus = preferences.inspectieModus === 'trainer';

  const korteTrainerSamenvatting = useMemo<string | null>(() => {
    if (!isTrainerModus) return null;

    if (cardPlayTracing.traces.length > 0 && biedingen.length >= 4) {
      const laatstePlay = cardPlayTracing.traces[cardPlayTracing.traces.length - 1];
      if (laatstePlay?.trainerExplanation) {
        return t('tafelUi.trainerAfspelBeslissing', {
          kaart: laatstePlay.chosenCard,
          speler: laatstePlay.context.seat,
          uitleg: laatstePlay.trainerExplanation,
        });
      }
    }

    if (biedingen.length > 0) {
      const targetIdx = biedingen.length - 1;
      const bod = biedingen[targetIdx];
      const geverIdx = SPELERS_NL.indexOf(gever);
      const spelerNl = bod.speler
        ? SPELER_EN_TO_NL[bod.speler]
        : SPELERS_NL[(geverIdx + targetIdx) % 4];
      const spelerEn = SPELER_NL_TO_EN[spelerNl];
      const trace = bod.trace as BiddingTrace | undefined;
      const korteReden = trace?.selectedBid.humanExplanation ?? bod.uitleg ?? null;
      if (korteReden) {
        return t('tafelUi.trainerBiedBeslissing', {
          bod: formatBod(bod, taal),
          speler: formatWindrichting(spelerEn, taal, { volledig: true }),
          uitleg: korteReden,
        });
      }
    }

    return null;
  }, [isTrainerModus, cardPlayTracing.traces, biedingen, gever, t, taal]);

  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();
  const [devTraceIndex, setDevTraceIndex] = useState<number | null>(null);
  const [isTracePanelOpen, setIsTracePanelOpen] = useState<boolean>(true);
  const [gespeeldeSlagenVoorPlan, setGespeeldeSlagenVoorPlan] = useState<
    readonly GespeeldeSlagInfo[]
  >(initialGespeeldeSlagen ?? []);
  const isSpelerProfiel = (preferences.inspectieModus ?? 'off') === 'off';
  const isDeveloperTraceZichtbaar =
    !isSpelerProfiel &&
    devBiddingTraceEnabled &&
    preferences.inspectieModus === 'developer';

  const mensSpelerRef = useRef<MensSpeler | null>(null);
  const engineTafelRef = useRef<EngineGameTable | null>(engineTable ?? null);
  const annuleerActieveEngineRunRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (engineTable) {
      engineTafelRef.current = engineTable;
      const mens = Object.values(engineTable.spelers).find(
        (p) => p instanceof MensSpeler
      ) as MensSpeler | undefined;
      if (mens) {
        mensSpelerRef.current = mens;
      }
      return;
    }

    if (
      !autoStartVeiling ||
      (initialBiedingen.length > 0 && !engineResumeState && !autoStartMetInitialBiedingen)
    ) {
      return;
    }

    const dealEn: Deal = {
      north: [...deal.north],
      east: [...deal.east],
      south: [...deal.south],
      west: [...deal.west],
    };

    if (valideerDealVoorTafel(dealEn) !== null) {
      return;
    }

    const mensPositieEn = SPELER_NL_TO_EN[mensPositie];
    const mens = new MensSpeler('mens-' + mensPositieEn, `Jij (${mensPositie})`, mensPositieEn);
    mensSpelerRef.current = mens;

    const activeSignalNZ = bepaalSignalSystemUitConfig(
      leadsNZ,
      preferencesRef.current.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenNZ
    );
    const activeSignalOW = bepaalSignalSystemUitConfig(
      leadsOW,
      preferencesRef.current.signalSystem ?? 'STANDARD_HIGH_LOW',
      uitkomstenOW
    );

    if (!engineResumeState || engineResumeState.fase === 'bidding') {
      clearCardPlayTraces();
      resetAnalyse();
      actieveSlagKaartenRef.current = [];
      engineSlagenRef.current = [];
      voltooideSlagenRef.current = [];
    }

    const bronHandenVoorBots: Deal =
      engineResumeState?.fase === 'playing' ? engineResumeState.handen : dealEn;

    const botNorth = new RobotSpeler('bot-n', 'Robot Noord', 'north', {
      hand: bronHandenVoorBots.north,
      gebruikActieveSpeelPauze: true,
      signalSystem: activeSignalNZ,
      uitkomenEnSignaleren: leadsNZ,
      uitkomsten: uitkomstenNZ,
    });
    const botEast = new RobotSpeler('bot-e', 'Robot Oost', 'east', {
      hand: bronHandenVoorBots.east,
      gebruikActieveSpeelPauze: true,
      signalSystem: activeSignalOW,
      uitkomenEnSignaleren: leadsOW,
      uitkomsten: uitkomstenOW,
    });
    const botSouth = new RobotSpeler('bot-s', 'Robot Zuid', 'south', {
      hand: bronHandenVoorBots.south,
      gebruikActieveSpeelPauze: true,
      signalSystem: activeSignalNZ,
      uitkomenEnSignaleren: leadsNZ,
      uitkomsten: uitkomstenNZ,
    });
    const botWest = new RobotSpeler('bot-w', 'Robot West', 'west', {
      hand: bronHandenVoorBots.west,
      gebruikActieveSpeelPauze: true,
      signalSystem: activeSignalOW,
      uitkomenEnSignaleren: leadsOW,
      uitkomsten: uitkomstenOW,
    });
    robotsRef.current = {
      north: botNorth,
      east: botEast,
      south: botSouth,
      west: botWest,
    };

    const robots: Record<Speler, SpelerInterface> = {
      north: botNorth,
      east: botEast,
      south: botSouth,
      west: botWest,
    };
    robots[mensPositieEn] = mens;

    let isGeannuleerd = false;

    const tafel = new EngineGameTable({
      spelers: robots,
      dealer: SPELER_NL_TO_EN[gever],
      deal: dealEn,
      systeemIdNZ,
      systeemIdOW,
      events: {
        onBodGedaan: (call: BiedCall) => {
          if (!isGeannuleerd) {
            const nieuwBod = biedCallToBid(call);
            setBiedingen((prev) => [...prev, nieuwBod]);
          }
        },
        onFaseWijziging: () => {},
        onKaartGespeeld: (speler: Speler, kaart: Card, trace?: CardPlayTrace) => {
          if (!isGeannuleerd) {
            if (actieveSlagKaartenRef.current.length >= 4) {
              actieveSlagKaartenRef.current = [];
            }
            const playIndexInTrick = actieveSlagKaartenRef.current.length + 1;
            const ledSuit = actieveSlagKaartenRef.current[0]?.kaart.kleur ?? null;
            actieveSlagKaartenRef.current.push({ speler, kaart });

            if (trace) {
              recordCardPlayTrace(trace);
            } else {
              const trickNumber = voltooideSlagenRef.current.length + 1;
              const troefMap: Readonly<Record<BodKleur, CardsKleur | null>> = {
                spades: CardsKleur.Schoppen,
                hearts: CardsKleur.Harten,
                diamonds: CardsKleur.Ruiten,
                clubs: CardsKleur.Klaveren,
                notrump: null,
              };
              const suitMap: Readonly<Record<BodKleur, string>> = {
                spades: '♠',
                hearts: '♥',
                diamonds: '♦',
                clubs: '♣',
                notrump: taal === 'en' ? 'NT' : 'SA',
              };
              const contractStr = tafel.contract
                ? `${tafel.contract.level}${suitMap[tafel.contract.suit]}`
                : undefined;
              const manualTrace = createManualPlayTrace({
                kaart,
                speler,
                trickNumber,
                playIndexInTrick,
                contract: contractStr,
                troef: tafel.contract ? troefMap[tafel.contract.suit] : null,
                ledSuit,
                leiderPositie: tafel.leider,
                dummyPositie: tafel.dummy,
                activeSignalSystem:
                  speler === 'north' || speler === 'south' ? activeSignalNZ : activeSignalOW,
              });
              recordCardPlayTrace(manualTrace);
            }

            const spelerNl = SPELER_EN_TO_NL[speler];
            setHanden((prev) => ({
              ...prev,
              [spelerNl]: prev[spelerNl].filter(
                (k) => !(k.kleur === kaart.kleur && k.rang === kaart.rang)
              ),
            }));
            setHuidigeSlag((prev) => {
              if (prev.length >= 4) {
                return [{ speler: spelerNl, kaart }];
              }
              return [...prev, { speler: spelerNl, kaart }];
            });
            setOverrideAanDeBeurt(VOLGENDE_SPELER_NL[spelerNl]);
          }
        },
        onSlagVoltooid: async (slag: SlagVoltooid) => {
          if (!isGeannuleerd) {
            engineSlagenRef.current.push(slag);
            const vastgelegdeVolgorde =
              slag.kaarten && slag.kaarten.length > 0
                ? slag.kaarten
                : [...actieveSlagKaartenRef.current];
            actieveSlagKaartenRef.current = [];
            const winnaarNl = SPELER_EN_TO_NL[slag.winnaar];
            const isNz = winnaarNl === 'Noord' || winnaarNl === 'Zuid';
            setSlagenStand((prev) => ({
              nz: prev.nz + (isNz ? 1 : 0),
              ow: prev.ow + (isNz ? 0 : 1),
            }));
            setOverrideAanDeBeurt(winnaarNl);

            // Registreer slag in exacte uitgespeelde volgorde voor analyse in gameHistory
            const kaartenInSlag: CompletedTrickCard[] =
              vastgelegdeVolgorde.length > 0
                ? vastgelegdeVolgorde.map((item) => ({
                    speler: SPELER_EN_TO_NL[item.speler],
                    kaart: item.kaart,
                  }))
                : (['north', 'east', 'south', 'west'] as const)
                    .filter((sp) => slag.bieders[sp] !== null)
                    .map((sp) => ({
                      speler: SPELER_EN_TO_NL[sp],
                      kaart: slag.bieders[sp]!,
                    }));

            const completedTrick: CompletedTrick = {
              slagNummer: voltooideSlagenRef.current.length + 1,
              leadKleur: slag.voorgespeeldeKleur,
              troefKleur: slag.troef ?? null,
              winnaar: winnaarNl,
              uitkomst: kaartenInSlag[0]?.speler,
              kaarten: kaartenInSlag,
            };
            voltooideSlagenRef.current.push(completedTrick);
            setGespeeldeSlagenVoorPlan(
              mapCompletedTricksNaarGespeeldeSlagenInfo(voltooideSlagenRef.current)
            );

            const voltooideSlagKaarten = kaartenInSlag.map((item) => ({
              speler: item.speler,
              kaart: item.kaart,
            }));
            setLaatsteSlag(voltooideSlagKaarten);

            // Slag 13: houd alle 4 kaarten zichtbaar op tafel totdat de speler het resultaat opent
            if (voltooideSlagenRef.current.length >= 13) {
              setHuidigeSlag(voltooideSlagKaarten);
              return;
            }

            // Wacht op de slag-delay
            if (preferencesRef.current.slagDelayModus === 'handmatig') {
              await new Promise<void>((resolve) => {
                volgendeSlagResolverRef.current = resolve;
              });
            } else {
              const delay = actueleTrickDelayRef.current;
              if (delay > 0) {
                await new Promise<void>((resolve) => {
                  volgendeSlagResolverRef.current = resolve;
                  setTimeout(() => {
                    if (volgendeSlagResolverRef.current === resolve) {
                      volgendeSlagResolverRef.current = null;
                      resolve();
                    }
                  }, delay);
                });
              }
            }
            if (!isGeannuleerd) {
              setHuidigeSlag([]);
            }
          }
        },
        onVoorSlagStart: (_slagNummer: number, aanBeurt: Speler, huidigeHanden: Deal) => {
          if (isGeannuleerd || robotClaimAfgewezenRef.current) {
            return;
          }
          const isNzMensEnLeider =
            (mensPositieEn === 'north' || mensPositieEn === 'south') &&
            (tafel.leider === 'north' || tafel.leider === 'south');
          const isOwMensEnLeider =
            (mensPositieEn === 'east' || mensPositieEn === 'west') &&
            (tafel.leider === 'east' || tafel.leider === 'west');
          const isMensBestuurd = isNzMensEnLeider
            ? aanBeurt === 'north' || aanBeurt === 'south'
            : isOwMensEnLeider
              ? aanBeurt === 'east' || aanBeurt === 'west'
              : aanBeurt === mensPositieEn;
          if (isMensBestuurd) {
            return;
          }
          const troefDenomMap: Readonly<Record<BodKleur, Denominatie>> = {
            spades: CardsKleur.Schoppen,
            hearts: CardsKleur.Harten,
            diamonds: CardsKleur.Ruiten,
            clubs: CardsKleur.Klaveren,
            notrump: 'sans_atout',
          };
          const troefDenom: Denominatie = tafel.contract
            ? troefDenomMap[tafel.contract.suit]
            : 'sans_atout';
          const voorstel = detecteerRobotClaim({
            robotSpeler: aanBeurt,
            leider: tafel.leider,
            mensPositie: mensPositieEn,
            huidigeSlagLengte: 0,
            reedsBehaaldeSlagen: { ns: tafel.slagenNs, ew: tafel.slagenEw },
            troef: troefDenom,
            aanZet: aanBeurt,
            resterendeHanden: huidigeHanden,
          });
          if (voorstel) {
            const claimendePartij: 'NS' | 'EW' =
              voorstel.claimendeSpeler === 'north' || voorstel.claimendeSpeler === 'south'
                ? 'NS'
                : 'EW';
            tafel.pauzeerVoorClaim(claimendePartij);
          }
        },
      },
    });

    engineTafelRef.current = tafel;
    annuleerActieveEngineRunRef.current = () => {
      isGeannuleerd = true;
      tafel.stopSpelfaseVoorClaim(0, 0);
    };

    const runTafel = async () => {
      if (engineResumeState?.fase === 'playing') {
        tafel.biedverloop = [...engineResumeState.biedverloop];
        tafel.contract = initialFinalContract ?? extractFinalContract(tafel.biedverloop);
        tafel.leider = tafel.contract.declarer;
        const partnerMap: Record<Speler, Speler> = {
          north: 'south',
          south: 'north',
          east: 'west',
          west: 'east',
        };
        tafel.dummy = partnerMap[tafel.leider];
        if (
          (tafel.leider === 'north' || tafel.leider === 'south') &&
          (mensPositieEn === 'north' || mensPositieEn === 'south')
        ) {
          tafel.spelers.north = mens;
          tafel.spelers.south = mens;
        } else if (
          (tafel.leider === 'east' || tafel.leider === 'west') &&
          (mensPositieEn === 'east' || mensPositieEn === 'west')
        ) {
          tafel.spelers.east = mens;
          tafel.spelers.west = mens;
        }
        await tafel.speelSpelfase({
          handen: engineResumeState.handen,
          huidigeSlag: engineResumeState.huidigeSlag,
          slagen: engineResumeState.slagen,
          slagenNs: engineResumeState.slagenNs,
          slagenEw: engineResumeState.slagenEw,
          huidigeAanBeurt: engineResumeState.huidigeAanBeurt,
        });
        return;
      }

      const initieleCallsVoorStart =
        engineResumeState?.fase === 'bidding'
          ? engineResumeState.biedverloop
          : autoStartMetInitialBiedingen && initialBiedingen.length > 0
            ? converteerNaarBiedCalls(initialBiedingen, gever)
            : undefined;
      await tafel.startBiedfase(initieleCallsVoorStart);
      if (!isGeannuleerd && !tafel.isIngegooid && tafel.contract && !isBiedingBevestigdRef.current) {
        await new Promise<void>((resolve) => {
          bevestigStartSpelResolverRef.current = resolve;
        });
      }
      if (!isGeannuleerd && !tafel.isIngegooid && tafel.contract) {
        if (
          (tafel.leider === 'north' || tafel.leider === 'south') &&
          (mensPositieEn === 'north' || mensPositieEn === 'south')
        ) {
          tafel.spelers.north = mens;
          tafel.spelers.south = mens;
        } else if (
          (tafel.leider === 'east' || tafel.leider === 'west') &&
          (mensPositieEn === 'east' || mensPositieEn === 'west')
        ) {
          tafel.spelers.east = mens;
          tafel.spelers.west = mens;
        }
        setHanden(maakSchoneSpeelHandenUitDeal(dealEn));
        setHuidigeSlag([]);
        setLaatsteSlag([]);
        setSlagenStand({ nz: 0, ow: 0 });
        setOverrideAanDeBeurt(null);
        voltooideSlagenRef.current = [];
        setGespeeldeSlagenVoorPlan([]);
        engineSlagenRef.current = [];
        actieveSlagKaartenRef.current = [];
        clearCardPlayTraces();
        resetAnalyse();
        await tafel.speelSpelfase();
      }
    };

    runTafel().catch((err) => {
      if (!isGeannuleerd) {
        console.error('Fout in spelverloop:', err);
      }
    });

    return () => {
      isGeannuleerd = true;
      tafel.stopSpelfaseVoorClaim(0, 0);
      if (annuleerActieveEngineRunRef.current) {
        annuleerActieveEngineRunRef.current = null;
      }
      if (bevestigStartSpelResolverRef.current) {
        bevestigStartSpelResolverRef.current();
        bevestigStartSpelResolverRef.current = null;
      }
      if (volgendeSlagResolverRef.current) {
        volgendeSlagResolverRef.current();
        volgendeSlagResolverRef.current = null;
      }
      if (mens.isAanDeBeurt) {
        mens.annuleerBeurt('Spel herstart of component ontkoppeld');
      }
    };
  }, [
    dealNummer,
    deal,
    gever,
    mensPositie,
    autoStartVeiling,
    autoStartMetInitialBiedingen,
    engineTable,
    initialBiedingen.length,
    engineResumeState,
  ]);

  // Evalueer de status van de veiling via de pure engine
  const veilingStatus = useMemo(() => {
    const calls = converteerNaarBiedCalls(biedingen, gever);
    const geverIdx = SPELERS_NL.indexOf(gever);

    // Law 22: 4x achtereenvolgens Pas op openingsronde -> rondgepast (pass out)
    if (calls.length === 4 && calls.every((c) => c.callType === 'pass')) {
      const status: SpelStatus = {
        fase: 'scored',
        biedingHistorie: biedingen,
      };
      return {
        status,
        contractString: t('speeltafel.rondgepastKort'),
        troef: null as CardsKleur | null,
        aanDeBeurt: gever,
        isRondgepast: true,
        finalContract: null,
      };
    }

    // Law 22: Veiling gesloten na 3 opeenvolgende passen na een geldig bod
    if (initialFinalContract || isContractCompleted(calls)) {
      const finalContract = initialFinalContract ?? extractFinalContract(calls);
      const leiderNl = SPELER_EN_TO_NL[finalContract.declarer];
      const dummyNl = PARTNER_NL[leiderNl];
      // Law 44A: De speler links van de leider leidt uit (opening lead)
      const uitkomerNl = VOLGENDE_SPELER_NL[leiderNl];

      const SUIT_TO_CARDS_KLEUR: Record<BodKleur, CardsKleur | null> = {
        spades: CardsKleur.Schoppen,
        hearts: CardsKleur.Harten,
        diamonds: CardsKleur.Ruiten,
        clubs: CardsKleur.Klaveren,
        notrump: null,
      };

      const SUIT_SYMBOLEN: Record<BodKleur, string> = {
        spades: '♠',
        hearts: '♥',
        diamonds: '♦',
        clubs: '♣',
        notrump: taal === 'en' ? 'NT' : 'SA',
      };

      const BIED_KLEUR_MAP: Record<BodKleur, BiedKleur | 'NT'> = {
        spades: BiedKleur.Schoppen,
        hearts: BiedKleur.Harten,
        diamonds: BiedKleur.Ruiten,
        clubs: BiedKleur.Klaveren,
        notrump: 'NT',
      };

      const troef = SUIT_TO_CARDS_KLEUR[finalContract.suit];
      const dubbelStr = finalContract.isRedouble ? ' XX' : finalContract.isDouble ? ' X' : '';
      const contractZonderDubbel = `${finalContract.level}${SUIT_SYMBOLEN[finalContract.suit]}`;
      const contractBase = `${contractZonderDubbel}${dubbelStr}`;
      const leiderLabel = formatWindrichting(finalContract.declarer, taal, { volledig: true });
      const contractString = t('speeltafel.contractDoor', {
        contract: contractBase,
        leider: leiderLabel,
      });
      const bevestigingContractTekst = finalContract.isRedouble
        ? t('speeltafel.eindcontractGeredoubleerd', {
            contract: contractZonderDubbel,
            leider: leiderLabel,
          })
        : finalContract.isDouble
          ? t('speeltafel.eindcontractGedoubleerd', {
              contract: contractZonderDubbel,
              leider: leiderLabel,
            })
          : contractString;
      const isAfrondingBevestigd = isBiedingBevestigd || Boolean(initialFinalContract);

      const status: SpelStatus = {
        fase: isAfrondingBevestigd ? 'playing' : 'bidding',
        biedingHistorie: biedingen,
        contract: {
          niveau: finalContract.level,
          kleur: BIED_KLEUR_MAP[finalContract.suit],
          leider: leiderNl,
          dummy: dummyNl,
          dubbel: finalContract.isRedouble ? 'XX' : finalContract.isDouble ? 'X' : 'geen',
        },
      };

      return {
        status,
        contractString,
        bevestigingContractTekst,
        uitkomerNl,
        troef,
        aanDeBeurt: uitkomerNl,
        isRondgepast: false,
        finalContract,
      };
    }

    // Veiling is nog actief
    const huidigeSpelerIdx = (geverIdx + biedingen.length) % 4;
    const aanDeBeurt = SPELERS_NL[huidigeSpelerIdx];
    const status: SpelStatus = {
      fase: 'bidding',
      biedingHistorie: biedingen,
    };

    return {
      status,
      contractString: t('speeltafel.faseVeiling'),
      bevestigingContractTekst: null as string | null,
      uitkomerNl: null as 'Noord' | 'Oost' | 'Zuid' | 'West' | null,
      troef: null as CardsKleur | null,
      aanDeBeurt,
      isRondgepast: false,
      finalContract: null,
    };
  }, [biedingen, gever, initialFinalContract, isBiedingBevestigd, t, taal]);

  // Breng optionele ouder-componenten op de hoogte van statuswijzigingen
  useEffect(() => {
    onStatusChange?.(veilingStatus.status);
  }, [veilingStatus.status, onStatusChange]);

  const [isTandwielMenuOpen, setIsTandwielMenuOpen] = useState<boolean>(initialTandwielOpen);
  const [isScoreverloopDrawerOpen, setIsScoreverloopDrawerOpen] = useState<boolean>(false);

  const responsiveLayout = useResponsiveSpeeltafelLayout(
    veilingStatus.status.fase === 'bidding'
      ? 'bidding'
      : veilingStatus.status.fase === 'scored'
        ? 'scored'
        : 'playing',
    viewportOverride
  );

  // Law 44B (Subsequent Players): na de uitkomst spelen de overige spelers met de klok mee
  const afgeleideSpelerInSlag =
    veilingStatus.status.fase === 'playing' &&
    huidigeSlag.length > 0 &&
    huidigeSlag.length < 4
      ? VOLGENDE_SPELER_NL[
          huidigeSlag[huidigeSlag.length - 1].speler as 'Noord' | 'Oost' | 'Zuid' | 'West'
        ] ?? veilingStatus.aanDeBeurt
      : veilingStatus.aanDeBeurt;

  const actieveSpeler = overrideAanDeBeurt ?? afgeleideSpelerInSlag;

  const activeDevTraceIndex = useMemo(() => {
    if (devTraceIndex !== null && devTraceIndex < biedingen.length) {
      return devTraceIndex;
    }
    return Math.max(0, biedingen.length - 1);
  }, [devTraceIndex, biedingen.length]);

  const activeDevTrace = useMemo<BiddingTrace | null>(() => {
    if (!isDeveloperTraceZichtbaar) return null;
    if (biedingen.length > 0) {
      const targetIdx =
        devTraceIndex !== null && devTraceIndex < biedingen.length
          ? devTraceIndex
          : biedingen.length - 1;
      const bod = biedingen[targetIdx];
      if (bod.trace) {
        return bod.trace as BiddingTrace;
      }
      const geverIdx = SPELERS_NL.indexOf(gever);
      const biederNl = SPELERS_NL[(geverIdx + targetIdx) % 4];
      const spelerEn = bod.speler ?? SPELER_NL_TO_EN[biederNl];
      const dealerEn = SPELER_NL_TO_EN[gever];
      const hand = handen[biederNl] ?? deal[spelerEn];
      if (!hand || hand.length === 0) return null;
      const isNz = spelerEn === 'north' || spelerEn === 'south';
      const kw = {
        wij: vulnerability === 'All' || (isNz ? vulnerability === 'NS' : vulnerability === 'EW'),
        zij: vulnerability === 'All' || (isNz ? vulnerability === 'EW' : vulnerability === 'NS'),
      };
      const context = bepaalBiedContext(biedingen.slice(0, targetIdx), {
        speler: spelerEn,
        dealer: dealerEn,
        kwetsbaarheid: kw,
        systeemIdNZ,
        systeemIdOW,
      });
      const sysId = isNz ? systeemIdNZ : systeemIdOW;
      return kiesBiedingMetTrace(hand, context, { dealer: dealerEn }, sysId).trace;
    }

    const spelerEn = SPELER_NL_TO_EN[actieveSpeler];
    const dealerEn = SPELER_NL_TO_EN[gever];
    const hand = handen[actieveSpeler] ?? deal[spelerEn];
    if (!hand || hand.length === 0) return null;
    const isNz = spelerEn === 'north' || spelerEn === 'south';
    const kw = {
      wij: vulnerability === 'All' || (isNz ? vulnerability === 'NS' : vulnerability === 'EW'),
      zij: vulnerability === 'All' || (isNz ? vulnerability === 'EW' : vulnerability === 'NS'),
    };
    const context = bepaalBiedContext([...biedingen], {
      speler: spelerEn,
      dealer: dealerEn,
      kwetsbaarheid: kw,
      systeemIdNZ,
      systeemIdOW,
    });
    const sysId = isNz ? systeemIdNZ : systeemIdOW;
    return kiesBiedingMetTrace(hand, context, { dealer: dealerEn }, sysId).trace;
  }, [
    isDeveloperTraceZichtbaar,
    biedingen,
    devTraceIndex,
    gever,
    handen,
    deal,
    vulnerability,
    systeemIdNZ,
    systeemIdOW,
    actieveSpeler,
  ]);

  const speelplanOverzicht = useMemo<SpeelplanTraceOverzicht | null>(() => {
    if (
      !isDeveloperTraceZichtbaar ||
      veilingStatus.status.fase !== 'playing' ||
      !veilingStatus.finalContract
    ) {
      return null;
    }
    const contract = veilingStatus.finalContract;
    const leiderEn = contract.declarer;
    const dummyEn: Speler =
      leiderEn === 'north'
        ? 'south'
        : leiderEn === 'south'
          ? 'north'
          : leiderEn === 'east'
            ? 'west'
            : 'east';
    const leiderNl = SPELER_EN_TO_NL[leiderEn];
    const dummyNl = SPELER_EN_TO_NL[dummyEn];
    const huidigeSlagKaarten = huidigeSlag.map((item) => item.kaart);

    return berekenSpeelplanTraceOverzicht({
      contract: {
        niveau: contract.level,
        kleur: veilingStatus.troef ?? undefined,
        isSansAtout: contract.suit === 'notrump',
        leider: leiderEn,
        gedoubleerd: contract.isDouble || contract.isRedouble,
      },
      leiderHand: handen[leiderNl] ?? [],
      dummyHand: handen[dummyNl] ?? [],
      dummyPositie: dummyEn,
      gespeeldeSlagen: gespeeldeSlagenVoorPlan,
      gespeeldeKaarten: huidigeSlagKaarten,
      uitkomstKleur:
        gespeeldeSlagenVoorPlan[0]?.voorgespeeldeKleur ??
        huidigeSlag[0]?.kaart.kleur,
    });
  }, [
    isDeveloperTraceZichtbaar,
    veilingStatus.status.fase,
    veilingStatus.finalContract,
    veilingStatus.troef,
    handen,
    gespeeldeSlagenVoorPlan,
    huidigeSlag,
  ]);
  const leiderNl = veilingStatus.status.contract?.leider;
  const isNzContract = leiderNl === 'Noord' || leiderNl === 'Zuid';
  const isOwContract = leiderNl === 'Oost' || leiderNl === 'West';
  const isMensNz = mensPositie === 'Noord' || mensPositie === 'Zuid';
  const isMensOw = mensPositie === 'Oost' || mensPositie === 'West';
  const isMensAanDeBeurt =
    veilingStatus.status.fase === 'bidding'
      ? actieveSpeler === mensPositie
      : isMensNz && isNzContract
      ? actieveSpeler === 'Zuid' || actieveSpeler === 'Noord'
      : isMensOw && isOwContract
      ? actieveSpeler === 'Oost' || actieveSpeler === 'West'
      : actieveSpeler === mensPositie;
  const isVergrendeld =
    veilingStatus.status.fase === 'bidding' ? actieveSpeler !== mensPositie : !isMensAanDeBeurt;
  const spelerLijnTekst = isToernooiModus
    ? formatSpelerLijnTekst(isMensOw ? 'EW' : 'NS', taal)
    : undefined;
  const spelerLijnBadge = spelerLijnTekst
    ? spelerPaarNummer !== undefined
      ? `${formatSpelerPaarTekst(spelerPaarNummer, taal)} · ${spelerLijnTekst}`
      : spelerLijnTekst
    : undefined;

  const isWedstrijdregels = Boolean(preferences.wedstrijdregels);
  const kanHintsEnUndoGebruiken = !isWedstrijdregels;

  const actieveBiedHint = useMemo(() => {
    if (!kanHintsEnUndoGebruiken || !isHintOpen || veilingStatus.status.fase !== 'bidding') {
      return null;
    }
    const mensHand = handen[mensPositie] ?? [];
    if (mensHand.length === 0) return null;
    return berekenBiedHint({
      hand: mensHand,
      biedingen,
      speler: mensPositie,
      gever,
      vulnerability,
      systeemIdNZ,
      systeemIdOW,
    });
  }, [
    kanHintsEnUndoGebruiken,
    isHintOpen,
    veilingStatus.status.fase,
    handen,
    mensPositie,
    biedingen,
    gever,
    vulnerability,
    systeemIdNZ,
    systeemIdOW,
  ]);

  const actieveSpeelHint = useMemo(() => {
    if (!kanHintsEnUndoGebruiken || !isHintOpen || veilingStatus.status.fase !== 'playing') {
      return null;
    }
    const actieveHand = handen[actieveSpeler] ?? [];
    if (actieveHand.length === 0) return null;
    const dummyPos =
      veilingStatus.status.contract?.dummy ??
      (veilingStatus.status.contract?.leider
        ? PARTNER_NL[veilingStatus.status.contract.leider]
        : undefined);
    const isActieveSpelerNZ = actieveSpeler === 'Noord' || actieveSpeler === 'Zuid';
    const actieveLeads = isActieveSpelerNZ ? leadsNZ : leadsOW;
    const actieveUitkomsten = isActieveSpelerNZ ? uitkomstenNZ : uitkomstenOW;
    const actieveSignal = bepaalSignalSystemUitConfig(
      actieveLeads,
      preferences.signalSystem ?? 'STANDARD_HIGH_LOW',
      actieveUitkomsten
    );
    const gespeeldeSlagenVoorHint = voltooideSlagenRef.current.map((slag) => {
      const winnendeKaart =
        slag.kaarten.find((c) => c.speler === slag.winnaar)?.kaart ??
        slag.kaarten[0]?.kaart;
      return {
        winnaar: SPELER_NL_TO_EN[slag.winnaar] ?? 'north',
        winnendeKaart,
        voorgespeeldeKleur: slag.leadKleur,
        troef: slag.troefKleur ?? undefined,
        uitkomer: slag.uitkomst ? SPELER_NL_TO_EN[slag.uitkomst] : undefined,
        kaarten: slag.kaarten.map((c) => ({
          speler: SPELER_NL_TO_EN[c.speler] ?? 'north',
          kaart: c.kaart,
        })),
      };
    });

    return berekenSpeelHint({
      hand: actieveHand,
      huidigeSlag,
      aanDeBeurt: actieveSpeler,
      leider: veilingStatus.status.contract?.leider,
      dummy: dummyPos,
      dummyHand: dummyPos ? handen[dummyPos] : undefined,
      troef: veilingStatus.troef,
      legaleKaarten: mensSpelerRef.current?.actieveLegaleKaarten,
      gespeeldeSlagen: gespeeldeSlagenVoorHint,
      biedingen,
      signalSystem: actieveSignal,
      uitkomenEnSignaleren: actieveLeads,
      uitkomsten: actieveUitkomsten,
      contract: veilingStatus.contractString,
      slagNummer: voltooideSlagenRef.current.length + 1,
    });
  }, [
    kanHintsEnUndoGebruiken,
    isHintOpen,
    veilingStatus.status.fase,
    veilingStatus.status.contract?.leider,
    veilingStatus.status.contract?.dummy,
    veilingStatus.troef,
    veilingStatus.contractString,
    handen,
    actieveSpeler,
    huidigeSlag,
    biedingen,
    preferences.signalSystem,
    leadsNZ,
    leadsOW,
    uitkomstenNZ,
    uitkomstenOW,
  ]);

  const fallbackBiedUndoSnapshot = useMemo(() => {
    if (veilingStatus.status.fase !== 'bidding') return null;
    return herstelVeilingNaarLaatsteMensBeurt(biedingen, gever, mensPositie);
  }, [veilingStatus.status.fase, biedingen, gever, mensPositie]);

  const kanUndo =
    kanHintsEnUndoGebruiken && (undoStack.length > 0 || fallbackBiedUndoSnapshot !== null);

  const handleUndo = () => {
    if (!kanUndo) return;
    setIsHintOpen(false);

    annuleerActieveEngineRunRef.current?.();
    if (bevestigStartSpelResolverRef.current) {
      bevestigStartSpelResolverRef.current();
      bevestigStartSpelResolverRef.current = null;
    }
    if (volgendeSlagResolverRef.current) {
      volgendeSlagResolverRef.current();
      volgendeSlagResolverRef.current = null;
    }
    if (mensSpelerRef.current && mensSpelerRef.current.isAanDeBeurt) {
      mensSpelerRef.current.annuleerBeurt('Laatste actie teruggedraaid');
    }

    const gepopt = popUndoSnapshot(undoStack);
    const snapshot = gepopt.snapshot ?? fallbackBiedUndoSnapshot;
    if (!snapshot) return;

    setUndoStack(gepopt.stack);
    const hersteldeTafelState = pasUndoSnapshotToeOpTafelState(snapshot, deal);

    if (snapshot.type === 'bidding') {
      setBiedingen(snapshot.biedingen);
      setHanden(hersteldeTafelState.handen);
      setHuidigeSlag([]);
      setLaatsteSlag([]);
      setSlagenStand({ nz: 0, ow: 0 });
      setIsBiedingBevestigd(false);
      isBiedingBevestigdRef.current = false;
      setOverrideAanDeBeurt(null);
      setIsResultaatGeopend(false);
      setIsScoreverloopDrawerOpen(false);
      setIsClaimVoltooid(false);
      setIsRobotClaimAfgewezen(false);
      robotClaimAfgewezenRef.current = false;
      setClaimMelding(null);
      setIsClaimModalOpen(false);
      voltooideSlagenRef.current = [];
      setGespeeldeSlagenVoorPlan([]);
      engineSlagenRef.current = [];
      actieveSlagKaartenRef.current = [];
      clearCardPlayTraces();
      resetAnalyse();
      heeftSpelOpgeslagenRef.current = false;
      if (autoStartVeiling && !engineTable) {
        setEngineResumeState({
          id: Date.now(),
          fase: 'bidding',
          biedverloop: converteerNaarBiedCalls(snapshot.biedingen, gever),
        });
      }
      return;
    }

    // snapshot.type === 'playing'
    setHanden(hersteldeTafelState.handen);
    setHuidigeSlag(hersteldeTafelState.huidigeSlag);
    setLaatsteSlag(hersteldeTafelState.laatsteSlag);
    setSlagenStand(hersteldeTafelState.slagenStand);
    setOverrideAanDeBeurt(hersteldeTafelState.overrideAanDeBeurt);
    setIsResultaatGeopend(false);
    setIsClaimVoltooid(false);
    setClaimMelding(null);
    voltooideSlagenRef.current = [...snapshot.voltooideSlagen];
    setGespeeldeSlagenVoorPlan(
      mapCompletedTricksNaarGespeeldeSlagenInfo(voltooideSlagenRef.current)
    );
    engineSlagenRef.current = engineSlagenRef.current.slice(
      0,
      snapshot.voltooideSlagen.length
    );
    actieveSlagKaartenRef.current = snapshot.huidigeSlag.map((s) => ({
      speler: SPELER_NL_TO_EN[s.speler],
      kaart: s.kaart,
    }));
    clearCardPlayTraces();
    for (const tr of snapshot.cardPlayTraces) {
      recordCardPlayTrace(tr);
    }

    if (autoStartVeiling && !engineTable) {
      setEngineResumeState({
        id: Date.now(),
        fase: 'playing',
        biedverloop: converteerNaarBiedCalls(biedingen, gever),
        handen: {
          north: [...snapshot.handen.Noord],
          east: [...snapshot.handen.Oost],
          south: [...snapshot.handen.Zuid],
          west: [...snapshot.handen.West],
        },
        huidigeSlag: snapshot.huidigeSlag.map((s) => ({
          speler: SPELER_NL_TO_EN[s.speler],
          kaart: s.kaart,
        })),
        slagen: [...engineSlagenRef.current],
        slagenNs: snapshot.slagenStand.nz,
        slagenEw: snapshot.slagenStand.ow,
        huidigeAanBeurt: SPELER_NL_TO_EN[snapshot.aanDeBeurt],
      });
    }
  };

  const handleDoeBod = (bod: Bid) => {
    setIsHintOpen(false);
    setUndoStack((prev) =>
      pushBiedUndoSnapshot(prev, {
        biedingen: [...biedingen],
        aanDeBeurt: actieveSpeler,
      })
    );

    let bodMetTrace: Bid = bod;
    if (isDevBiddingTraceEnabled() && !bod.trace) {
      const spelerEn = SPELER_NL_TO_EN[actieveSpeler];
      const dealerEn = SPELER_NL_TO_EN[gever];
      const hand = handen[actieveSpeler] ?? deal[spelerEn];
      if (hand && hand.length > 0) {
        const isNz = spelerEn === 'north' || spelerEn === 'south';
        const kw = {
          wij: vulnerability === 'All' || (isNz ? vulnerability === 'NS' : vulnerability === 'EW'),
          zij: vulnerability === 'All' || (isNz ? vulnerability === 'EW' : vulnerability === 'NS'),
        };
        const context = bepaalBiedContext([...biedingen], {
          speler: spelerEn,
          dealer: dealerEn,
          kwetsbaarheid: kw,
          systeemIdNZ,
          systeemIdOW,
        });
        const sysId = isNz ? systeemIdNZ : systeemIdOW;
        bodMetTrace = {
          ...bod,
          speler: spelerEn,
          trace: createSuggestedBidTrace(
            hand,
            context,
            { ...bod, speler: spelerEn },
            { dealer: dealerEn, kwetsbaarheid: kw },
            sysId
          ),
        };
      }
    }

    if (mensSpelerRef.current && mensSpelerRef.current.isAanDeBeurt) {
      mensSpelerRef.current.ontvangBod(bodMetTrace);
    } else {
      setBiedingen((prev) => [...prev, bodMetTrace]);
    }
  };

  const startNieuweDealOpTafel = (doelBordNummer: number) => {
    annuleerActieveEngineRunRef.current?.();
    if (bevestigStartSpelResolverRef.current) {
      bevestigStartSpelResolverRef.current();
      bevestigStartSpelResolverRef.current = null;
    }
    if (volgendeSlagResolverRef.current) {
      volgendeSlagResolverRef.current();
      volgendeSlagResolverRef.current = null;
    }
    if (mensSpelerRef.current && mensSpelerRef.current.isAanDeBeurt) {
      mensSpelerRef.current.annuleerBeurt('Nieuw spel gestart');
    }
    if (!isToernooiModus) {
      const config = bepaalVrijSpelBordConfiguratie(doelBordNummer);
      setActiefBordNummer(config.boardNumber);
      setActieveGever(config.geverNl);
      setActieveVulnerability(config.vulnerability);
      onBoardNumberChange?.(config.boardNumber, config.dealer, config.vulnerability);
    }
    const nieuw = generateNewDeal();
    setHanden(nieuw);
    setDeal({
      north: [...nieuw.Noord],
      east: [...nieuw.Oost],
      south: [...nieuw.Zuid],
      west: [...nieuw.West],
    });
    setBiedingen([]);
    setIsBiedingBevestigd(false);
    isBiedingBevestigdRef.current = false;
    setHuidigeSlag([]);
    setLaatsteSlag([]);
    setIsResultaatGeopend(false);
    setIsScoreverloopDrawerOpen(false);
    setSlagenStand({ nz: 0, ow: 0 });
    setOverrideAanDeBeurt(null);
    setIsClaimVoltooid(false);
    setIsRobotClaimAfgewezen(false);
    robotClaimAfgewezenRef.current = false;
    setClaimMelding(null);
    setIsClaimModalOpen(false);
    setIsHintOpen(false);
    setUndoStack(maakLegeUndoStack());
    setEngineResumeState(null);
    setDealNummer((prev) => prev + 1);
    voltooideSlagenRef.current = [];
    setGespeeldeSlagenVoorPlan([]);
    engineSlagenRef.current = [];
    actieveSlagKaartenRef.current = [];
    clearCardPlayTraces();
    resetAnalyse();
    heeftSpelOpgeslagenRef.current = false;
    spelIdRef.current = `game-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  };

  const handleNieuwSpel = () => {
    if (challengeContext?.onNextBoard) {
      challengeContext.onNextBoard();
      return;
    }
    if (pbnReeks) {
      pbnReeks.onNieuweDeal();
      return;
    }
    const volgendBord = isToernooiModus
      ? actiefBordNummer
      : incrementFreePlayBoardNumber(actiefBordNummer);
    startNieuweDealOpTafel(volgendBord);
  };

  const handleResetSpelNummer = () => {
    const eersteBord = resetFreePlayBoardNumber();
    startNieuweDealOpTafel(eersteBord);
  };

  const handleSpeelKaart = (kaart: Card) => {
    setIsHintOpen(false);
    const huidigeSlagVoorActie = huidigeSlag.length >= 4 ? [] : [...huidigeSlag];
    setUndoStack((prev) =>
      pushSpeelUndoSnapshot(prev, {
        handen,
        huidigeSlag: huidigeSlagVoorActie,
        laatsteSlag,
        slagenStand,
        voltooideSlagen: [...voltooideSlagenRef.current],
        aanDeBeurt: actieveSpeler,
        cardPlayTraces: [...getCardPlayTraces()],
      })
    );

    if (mensSpelerRef.current && mensSpelerRef.current.isAanDeBeurt) {
      mensSpelerRef.current.ontvangKaart(kaart);
      return;
    }

    if (huidigeSlag.length >= 4) {
      return;
    }

    const huidigeSpeler = actieveSpeler;
    const spelerEn = SPELER_NL_TO_EN[huidigeSpeler];
    const trickNumber = voltooideSlagenRef.current.length + 1;
    const playIndexInTrick = huidigeSlag.length + 1;
    const ledSuit = huidigeSlag[0]?.kaart.kleur ?? null;
    if (spelerEn) {
      const leiderEn = veilingStatus.status.contract?.leider
        ? SPELER_NL_TO_EN[veilingStatus.status.contract.leider]
        : undefined;
      const dummyEn = veilingStatus.status.contract?.dummy
        ? SPELER_NL_TO_EN[veilingStatus.status.contract.dummy]
        : undefined;
      recordCardPlayTrace(
        createManualPlayTrace({
          kaart,
          speler: spelerEn,
          trickNumber,
          playIndexInTrick,
          contract: veilingStatus.contractString,
          troef: veilingStatus.troef,
          ledSuit,
          leiderPositie: leiderEn,
          dummyPositie: dummyEn,
          activeSignalSystem: bepaalSignalSystemUitConfig(
            spelerEn === 'north' || spelerEn === 'south' ? leadsNZ : leadsOW,
            preferencesRef.current.signalSystem ?? 'STANDARD_HIGH_LOW'
          ),
        })
      );
    }

    const nieuweHand = handen[huidigeSpeler].filter(
      (k) => !(k.kleur === kaart.kleur && k.rang === kaart.rang)
    );

    const bijgewerkteSlag = [...huidigeSlag, { speler: huidigeSpeler, kaart }];

    if (bijgewerkteSlag.length === 4) {
      const slagObject: {
        north: PlayKaart | null;
        east: PlayKaart | null;
        south: PlayKaart | null;
        west: PlayKaart | null;
      } = { north: null, east: null, south: null, west: null };

      for (const b of bijgewerkteSlag) {
        const enSpeler = SPELER_NL_TO_EN[b.speler];
        if (enSpeler) {
          slagObject[enSpeler] = {
            kleur: b.kaart.kleur as PlayKleur,
            rang: (b.kaart.rang === '10' ? 'T' : b.kaart.rang) as PlayRang,
          };
        }
      }

      const leadKleur = bijgewerkteSlag[0].kaart.kleur as PlayKleur;
      const troefKleur = veilingStatus.troef as PlayKleur;
      const uitslag = determineSlagWinnaar(slagObject, leadKleur, troefKleur);
      const winnaarNl = SPELER_EN_TO_NL[uitslag.winnaar];

      const isNz = winnaarNl === 'Noord' || winnaarNl === 'Zuid';
      const nieuweStand = {
        nz: slagenStand.nz + (isNz ? 1 : 0),
        ow: slagenStand.ow + (isNz ? 0 : 1),
      };

      // Registreer slag voor analyse in gameHistory
      const completedTrick: CompletedTrick = {
        slagNummer: voltooideSlagenRef.current.length + 1,
        leadKleur: bijgewerkteSlag[0].kaart.kleur,
        troefKleur: veilingStatus.troef,
        winnaar: winnaarNl,
        uitkomst: bijgewerkteSlag[0]?.speler as 'Noord' | 'Oost' | 'Zuid' | 'West',
        kaarten: bijgewerkteSlag.map((b) => ({
          speler: b.speler as 'Noord' | 'Oost' | 'Zuid' | 'West',
          kaart: b.kaart,
        })),
      };
      voltooideSlagenRef.current.push(completedTrick);
      setGespeeldeSlagenVoorPlan(
        mapCompletedTricksNaarGespeeldeSlagenInfo(voltooideSlagenRef.current)
      );

      setHanden((prev) => ({
        ...prev,
        [huidigeSpeler]: nieuweHand,
      }));
      setHuidigeSlag(bijgewerkteSlag);
      setSlagenStand(nieuweStand);
      setLaatsteSlag(bijgewerkteSlag);
    } else {
      const volgende = VOLGENDE_SPELER_NL[huidigeSpeler];
      setHanden((prev) => ({
        ...prev,
        [huidigeSpeler]: nieuweHand,
      }));
      setHuidigeSlag(bijgewerkteSlag);
      setOverrideAanDeBeurt(volgende);
    }
  };

  const handleVolgendeSlag = () => {
    if (slagenStand.nz + slagenStand.ow >= 13) {
      return;
    }
    if (volgendeSlagResolverRef.current) {
      volgendeSlagResolverRef.current();
      volgendeSlagResolverRef.current = null;
    }
    setHuidigeSlag([]);
  };

  const getActueleDenominatie = (): Denominatie => {
    return veilingStatus.troef ?? 'sans_atout';
  };

  const getActueleHandenAsDeal = (): Deal => ({
    north: [...handen.Noord],
    east: [...handen.Oost],
    south: [...handen.Zuid],
    west: [...handen.West],
  });

  const handleUserSubmitClaim = (geclaimdeSlagen: number) => {
    const claimSpelerEn = SPELER_NL_TO_EN[mensPositie];
    const res = evalueerClaim({
      claimendeSpeler: claimSpelerEn,
      geclaimdeSlagen,
      reedsBehaaldeSlagen: { ns: slagenStand.nz, ew: slagenStand.ow },
      troef: getActueleDenominatie(),
      aanZet: SPELER_NL_TO_EN[actieveSpeler],
      resterendeHanden: getActueleHandenAsDeal(),
      taal,
    });

    setClaimMelding(res);

    if (res.isGoedgekeurd) {
      engineTafelRef.current?.stopSpelfaseVoorClaim(res.eindSlagenNs, res.eindSlagenEw);
      setSlagenStand({ nz: res.eindSlagenNs, ow: res.eindSlagenEw });
      setIsClaimVoltooid(true);
      setIsResultaatGeopend(true);
    }
  };

  // Eerlijke Single-Dummy + DDS Robot-Claim detectie (WBF Law 68)
  const actieveRobotClaim = useMemo<ClaimVerzoek | null>(() => {
    if (
      veilingStatus.status.fase !== 'playing' ||
      isClaimVoltooid ||
      isRobotClaimAfgewezen ||
      huidigeSlag.length !== 0 ||
      slagenStand.nz + slagenStand.ow >= 13
    ) {
      return null;
    }

    // Als een robot aan slag is (niet bediend door de menselijke speler)
    if (isMensAanDeBeurt) {
      return null;
    }

    const actueelEn = SPELER_NL_TO_EN[actieveSpeler];
    const leiderEn = veilingStatus.status.contract?.leider
      ? SPELER_NL_TO_EN[veilingStatus.status.contract.leider]
      : undefined;

    return detecteerRobotClaim({
      robotSpeler: actueelEn,
      leider: leiderEn,
      mensPositie: SPELER_NL_TO_EN[mensPositie],
      huidigeSlagLengte: huidigeSlag.length,
      reedsBehaaldeSlagen: { ns: slagenStand.nz, ew: slagenStand.ow },
      troef: getActueleDenominatie(),
      aanZet: actueelEn,
      resterendeHanden: getActueleHandenAsDeal(),
    });
  }, [
    veilingStatus.status.fase,
    veilingStatus.status.contract?.leider,
    veilingStatus.troef,
    isClaimVoltooid,
    isRobotClaimAfgewezen,
    huidigeSlag.length,
    slagenStand.nz,
    slagenStand.ow,
    isMensAanDeBeurt,
    actieveSpeler,
    mensPositie,
    handen,
  ]);

  const robotClaimWeergaveSpeler: Speler | null = actieveRobotClaim
    ? bepaalRobotClaimWeergaveSpeler(
        actieveRobotClaim.claimendeSpeler,
        veilingStatus.status.contract?.leider
          ? SPELER_NL_TO_EN[veilingStatus.status.contract.leider]
          : undefined
      )
    : null;

  const handleAccepteerRobotClaim = () => {
    if (!actieveRobotClaim) return;
    const res = evalueerClaim({ ...actieveRobotClaim, taal });
    setClaimMelding(res);
    if (res.isGoedgekeurd) {
      engineTafelRef.current?.stopSpelfaseVoorClaim(res.eindSlagenNs, res.eindSlagenEw);
      setSlagenStand({ nz: res.eindSlagenNs, ow: res.eindSlagenEw });
      setIsClaimVoltooid(true);
      setIsResultaatGeopend(true);
    }
  };

  const handleWeigerRobotClaim = () => {
    const claimendePartij: 'NS' | 'EW' | undefined = actieveRobotClaim
      ? actieveRobotClaim.claimendeSpeler === 'north' ||
        actieveRobotClaim.claimendeSpeler === 'south'
        ? 'NS'
        : 'EW'
      : undefined;
    robotClaimAfgewezenRef.current = true;
    setIsRobotClaimAfgewezen(true);
    engineTafelRef.current?.hervatNaClaimWeigering(claimendePartij);
  };

  const isSpelVoltooid =
    slagenStand.nz + slagenStand.ow === 13 ||
    veilingStatus.status.fase === 'scored' ||
    isClaimVoltooid;

  const handleSpeelKaartRef = useRef(handleSpeelKaart);
  handleSpeelKaartRef.current = handleSpeelKaart;

  // Speel gedwongen singleton automatisch bij kleur bekennen (voor eigen hand én dummy) na ~400 ms wanneer ingeschakeld
  useEffect(() => {
    const cleanup = planAutoSingletonTimer(
      {
        speelSingletonAutomatisch: Boolean(preferences.speelSingletonAutomatisch),
        isPlayingFase: veilingStatus.status.fase === 'playing',
        isSpelVoltooid,
        isMensAanDeBeurt,
        actieveSpeler,
        hand: handen[actieveSpeler] ?? [],
        huidigeSlag,
      },
      (singletonKaart) => {
        handleSpeelKaartRef.current(singletonKaart);
      },
      AUTO_SINGLETON_DELAY_MS
    );
    return cleanup ?? undefined;
  }, [
    preferences.speelSingletonAutomatisch,
    veilingStatus.status.fase,
    isSpelVoltooid,
    isMensAanDeBeurt,
    actieveSpeler,
    handen,
    huidigeSlag,
  ]);

  const effectiefFinalContract = veilingStatus.finalContract ?? initialFinalContract;
  const getoondeSlag =
    huidigeSlag.length === 4
      ? huidigeSlag
      : isSpelVoltooid && laatsteSlag.length === 4
      ? laatsteSlag
      : huidigeSlag;
  const toonResultaatScherm = moetResultaatSchermTonen({
    isSpelVoltooid,
    isRondgepast: Boolean(veilingStatus.isRondgepast),
    heeftContract: Boolean(effectiefFinalContract),
    isClaimVoltooid,
    huidigeSlagLengte: huidigeSlag.length,
    laatsteSlagLengte: laatsteSlag.length,
    isResultaatGeopend,
  });

  const slagenVoorLeider = effectiefFinalContract
    ? effectiefFinalContract.declarer === 'north' || effectiefFinalContract.declarer === 'south'
      ? slagenStand.nz
      : slagenStand.ow
    : 0;

  const postGameAnalyseModel = useMemo<CompletedGame | null>(() => {
    if (!isSpelVoltooid) return null;
    const effectiefContract = effectiefFinalContract ?? null;
    let scoreWaarde = 0;
    if (effectiefContract) {
      try {
        scoreWaarde = calculateScore(effectiefContract, slagenVoorLeider, vulnerability).score;
      } catch {
        scoreWaarde = 0;
      }
    }
    const geverIdx = SPELERS_NL.indexOf(gever);
    const bTraces: BiddingTrace[] = [];
    const verrijktBiedverloop: Bid[] = biedingen.map((bod, idx) => {
      const spelerNl = SPELERS_NL[(geverIdx + idx) % 4];
      const spelerEn = bod.speler ?? SPELER_NL_TO_EN[spelerNl];
      if (bod.trace) {
        bTraces.push(bod.trace as BiddingTrace);
        return bod;
      }
      const spelerHand = deal[spelerEn];
      if (spelerHand && spelerHand.length > 0) {
        try {
          const isNz = spelerEn === 'north' || spelerEn === 'south';
          const ctx = bepaalBiedContext(biedingen.slice(0, idx), {
            speler: spelerEn,
            dealer: SPELER_NL_TO_EN[gever],
            systeemIdNZ,
            systeemIdOW,
          });
          const generatedTrace = kiesBiedingMetTrace(
            spelerHand,
            ctx,
            undefined,
            isNz ? systeemIdNZ : systeemIdOW
          ).trace;
          bTraces.push(generatedTrace);
          return { ...bod, speler: spelerEn, trace: generatedTrace };
        } catch {
          // Negeer bij incomplete hand
        }
      }
      return bod;
    });

    return {
      id: spelIdRef.current,
      timestamp: Date.now(),
      boardNumber,
      contract: effectiefContract,
      contractString: veilingStatus.contractString,
      leider: veilingStatus.status.contract?.leider ?? null,
      tricksMade: slagenVoorLeider,
      score: scoreWaarde,
      vulnerability,
      isRondgepast: veilingStatus.isRondgepast ?? false,
      deal: {
        north: deal.north,
        east: deal.east,
        south: deal.south,
        west: deal.west,
      },
      biedverloop: verrijktBiedverloop,
      biddingTraces: bTraces,
      slagen: [...voltooideSlagenRef.current],
      gever,
      cardPlayTraces: [...cardPlayTracing.traces],
      mensPositie,
    };
  }, [
    isSpelVoltooid,
    boardNumber,
    effectiefFinalContract,
    slagenVoorLeider,
    vulnerability,
    gever,
    biedingen,
    deal,
    veilingStatus.contractString,
    veilingStatus.status.contract?.leider,
    veilingStatus.isRondgepast,
    cardPlayTracing.traces,
    mensPositie,
  ]);

  const bouwEnSlaVoltooidSpelOp = () => {
    const effectiefContract = veilingStatus.finalContract ?? initialFinalContract ?? null;
    let scoreWaarde = 0;
    let scoreNsWaarde = 0;
    if (effectiefContract) {
      try {
        const scoreObj = calculateScore(effectiefContract, slagenVoorLeider, vulnerability);
        scoreWaarde = scoreObj.score;
        scoreNsWaarde = scoreObj.nsScore;
      } catch {
        scoreWaarde = 0;
        scoreNsWaarde = 0;
      }
    }

    const declarerLetter = effectiefContract?.declarer
      ? (effectiefContract.declarer[0].toUpperCase() as 'N' | 'S' | 'E' | 'W')
      : undefined;

    const eersteKaart = voltooideSlagenRef.current[0]?.kaarten[0]?.kaart;
    const openingLead = eersteKaart
      ? `${KLEUR_SYMBOLEN[eersteKaart.kleur]}${
          eersteKaart.rang === CardsRang.Tien
            ? '10'
            : eersteKaart.rang === CardsRang.Aas
              ? 'A'
              : eersteKaart.rang === CardsRang.Heer
                ? 'H'
                : eersteKaart.rang === CardsRang.Vrouw
                  ? 'V'
                  : eersteKaart.rang === CardsRang.Boer
                    ? 'B'
                    : eersteKaart.rang
        }`
      : undefined;

    onSpelVoltooid?.({
      scoreNs: scoreNsWaarde,
      contract: veilingStatus.contractString,
      declarer: declarerLetter,
      tricks: slagenVoorLeider,
      openingLead,
      finalContract: effectiefContract,
      tricksWon: { NS: slagenStand.nz, EW: slagenStand.ow },
      isClaim: isClaimVoltooid,
    });

    const geverIdx = SPELERS_NL.indexOf(gever);
    const biddingTraces: BiddingTrace[] = [];
    const verrijktBiedverloop: Bid[] = biedingen.map((bod, idx) => {
      const spelerNl = SPELERS_NL[(geverIdx + idx) % 4];
      const spelerEn = bod.speler ?? SPELER_NL_TO_EN[spelerNl];
      if (bod.trace) {
        biddingTraces.push(bod.trace as BiddingTrace);
        return bod;
      }
      const spelerHand = deal[spelerEn];
      if (spelerHand && spelerHand.length > 0) {
        try {
          const isNz = spelerEn === 'north' || spelerEn === 'south';
          const ctx = bepaalBiedContext(biedingen.slice(0, idx), {
            speler: spelerEn,
            dealer: SPELER_NL_TO_EN[gever],
            systeemIdNZ,
            systeemIdOW,
          });
          const generatedTrace = kiesBiedingMetTrace(
            spelerHand,
            ctx,
            undefined,
            isNz ? systeemIdNZ : systeemIdOW
          ).trace;
          biddingTraces.push(generatedTrace);
          return { ...bod, speler: spelerEn, trace: generatedTrace };
        } catch {
          // Fallback als mock-hand incompleet is
        }
      }
      return bod;
    });

    const sysNZ = getActiefJsonSysteem('north', { systeemIdNZ, systeemIdOW });
    const sysOW = getActiefJsonSysteem('east', { systeemIdNZ, systeemIdOW });
    const effectieveModus: HandHistoryModus =
      spelModus ?? (isToernooiModus ? 'Paren' : 'Vrij spel');
    const impResultaat =
      closedRoomScoreNs !== undefined
        ? berekenTeamsImpVoorBord(
            isMensOw ? -scoreNsWaarde : scoreNsWaarde,
            isMensOw ? -closedRoomScoreNs : closedRoomScoreNs
          ).imps
        : undefined;

    const completedGame: CompletedGame = {
      id: spelIdRef.current,
      timestamp: Date.now(),
      boardNumber,
      contract: effectiefContract,
      contractString: veilingStatus.contractString,
      leider: veilingStatus.status.contract?.leider ?? null,
      tricksMade: slagenVoorLeider,
      score: scoreWaarde,
      vulnerability,
      isRondgepast: veilingStatus.isRondgepast ?? false,
      deal: {
        north: deal.north,
        east: deal.east,
        south: deal.south,
        west: deal.west,
      },
      biedverloop: verrijktBiedverloop,
      biddingTraces,
      slagen: [...voltooideSlagenRef.current],
      gever,
      cardPlayTraces: [...getCardPlayTraces()],
      mensPositie,
      spelers: {
        [SPELER_NL_TO_EN[mensPositie]]: getWeergaveSpelerNaam(preferencesRef.current, taal),
      },
      modus: effectieveModus,
      systeemIdNZ: sysNZ.id,
      systeemIdOW: sysOW.id,
      systeemNaamNZ: sysNZ.naam,
      systeemNaamOW: sysOW.naam,
      ...(impResultaat !== undefined ? { impResultaat } : {}),
      ...(toernooiNaam ? { toernooiNaam } : {}),
      ...(clubavondContext
        ? { clubavondReferentie: maakClubavondReferentie(clubavondContext) }
        : {}),
    };
    addCompletedGame(completedGame);
    saveHandHistoryRecord(
      createHandHistoryRecordFromCompletedGame(completedGame, {
        modus: effectieveModus,
        systeemIdNZ: sysNZ.id,
        systeemIdOW: sysOW.id,
        systeemNaamNZ: sysNZ.naam,
        systeemNaamOW: sysOW.naam,
        impResultaat,
        toernooiNaam,
      })
    );
  };

  const handleOpenAnalyseVanafResultaat = () => {
    if (!heeftSpelOpgeslagenRef.current || !getGameById(spelIdRef.current)) {
      heeftSpelOpgeslagenRef.current = true;
      bouwEnSlaVoltooidSpelOp();
    }
    setActiveGameId(spelIdRef.current);
    onBekijkAnalyse?.(spelIdRef.current);
  };

  // Sla afgesloten spel automatisch op in de centrale spelhistorie
  useEffect(() => {
    if (isSpelVoltooid && !heeftSpelOpgeslagenRef.current) {
      heeftSpelOpgeslagenRef.current = true;
      bouwEnSlaVoltooidSpelOp();
    }
  }, [
    isSpelVoltooid,
    veilingStatus.finalContract,
    initialFinalContract,
    veilingStatus.contractString,
    veilingStatus.status.contract?.leider,
    veilingStatus.isRondgepast,
    slagenVoorLeider,
    vulnerability,
    deal,
    biedingen,
    gever,
    mensPositie,
    boardNumber,
    spelModus,
    toernooiNaam,
    closedRoomScoreNs,
    isToernooiModus,
    systeemIdNZ,
    systeemIdOW,
    clubavondContext,
  ]);

  if (dealFout) {
    return (
      <div className="p-6 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl space-y-3" role="alert">
        <h3 className="text-sm font-bold text-red-900 dark:text-red-200">
          {t('speeltafel.ongeldigeKaartverdelingTitel')}
        </h3>
        <p className="text-xs text-red-700 dark:text-red-300">
          {t('speeltafel.ongeldigAantalKaarten', {
            speler: formatWindrichting(dealFout.pos, taal, { volledig: true }),
            aantal: dealFout.aantal,
          })}
        </p>
        <button
          type="button"
          onClick={handleNieuwSpel}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('speeltafel.nieuwSpelStarten')}</span>
        </button>
      </div>
    );
  }

  const effectiefTerugDoel: 'overzicht' | 'competitie' | 'clubzitting' | 'toernooi' =
    terugDoel ??
    (clubavondContext
      ? 'clubzitting'
      : kanTerugNaarToernooi
        ? 'toernooi'
        : 'overzicht');
  const compactTerugLabel =
    effectiefTerugDoel === 'competitie'
      ? t('speeltafel.terugNaarCompetitie')
      : effectiefTerugDoel === 'clubzitting'
        ? t('scoreScreen.terugNaarClubzittingKnop')
        : effectiefTerugDoel === 'toernooi'
          ? t('speeltafel.terugNaarToernooiTitel')
          : t('speeltafel.terugNaarOverzicht');
  const handleCompactTerug = () => {
    if (
      effectiefTerugDoel === 'competitie' ||
      effectiefTerugDoel === 'clubzitting' ||
      effectiefTerugDoel === 'toernooi'
    ) {
      if (onTerugNaarToernooi) {
        onTerugNaarToernooi();
        return;
      }
    }
    if (onTerugNaarOverzicht) {
      onTerugNaarOverzicht();
      return;
    }
    if (kanTerugNaarToernooi && onTerugNaarToernooi) {
      onTerugNaarToernooi();
      return;
    }
    handleNieuwSpel();
  };
  const isLandscapeViewport = responsiveLayout.width > responsiveLayout.height;
  const isWachtenOpStartSpelen =
    !veilingStatus.isRondgepast &&
    Boolean(veilingStatus.finalContract) &&
    !isBiedingBevestigd &&
    !isSpelVoltooid;

  const handleBevestigStartSpelen = () => {
    setHanden(maakSchoneSpeelHandenUitDeal(deal));
    setHuidigeSlag([]);
    setLaatsteSlag([]);
    setSlagenStand({ nz: 0, ow: 0 });
    setOverrideAanDeBeurt(null);
    voltooideSlagenRef.current = [];
    setGespeeldeSlagenVoorPlan([]);
    engineSlagenRef.current = [];
    actieveSlagKaartenRef.current = [];
    clearCardPlayTraces();
    resetAnalyse();
    isBiedingBevestigdRef.current = true;
    setIsBiedingBevestigd(true);
    if (bevestigStartSpelResolverRef.current) {
      const resolve = bevestigStartSpelResolverRef.current;
      bevestigStartSpelResolverRef.current = null;
      resolve();
    }
  };

  useEffect(() => {
    if (!isWachtenOpStartSpelen || isBiedverloopHudOpen || isTandwielMenuOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }
      if (
        tag === 'button' &&
        target?.getAttribute('data-testid') !== 'bevestig-start-afspelen-btn'
      ) {
        return;
      }
      e.preventDefault();
      handleBevestigStartSpelen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWachtenOpStartSpelen, isBiedverloopHudOpen, isTandwielMenuOpen]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      (!isBiedverloopHudOpen && !isTandwielMenuOpen && !isScoreverloopDrawerOpen)
    ) {
      return;
    }
    const handleOverlayEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isBiedverloopHudOpen) {
        event.preventDefault();
        setIsBiedverloopHudOpen(false);
      } else if (isScoreverloopDrawerOpen) {
        event.preventDefault();
        setIsScoreverloopDrawerOpen(false);
      } else if (isTandwielMenuOpen) {
        event.preventDefault();
        setIsTandwielMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleOverlayEscape);
    return () => window.removeEventListener('keydown', handleOverlayEscape);
  }, [isBiedverloopHudOpen, isTandwielMenuOpen, isScoreverloopDrawerOpen]);

  const heeftOnafgemaakteSlag = huidigeSlag.length > 0 && huidigeSlag.length < 4;
  const isMensContract = (isMensNz && isNzContract) || (isMensOw && isOwContract);
  // // Law 68: Claim or Concession of Tricks
  // Sta claimen toe wanneer de partij van de mens speelt en hijzelf of dummy aan de beurt is (om bij te spelen of uit te komen),
  // of tussen slagen wanneer geen onafgeronde slag loopt.
  const isMensOfDummyAanBeurt =
    isMensContract &&
    (!heeftOnafgemaakteSlag ||
      (isMensNz
        ? actieveSpeler === 'Zuid' || actieveSpeler === 'Noord'
        : actieveSpeler === 'West' || actieveSpeler === 'Oost'));

  const kanClaimInTopbar =
    !isSpelVoltooid &&
    !veilingStatus.isRondgepast &&
    veilingStatus.status.fase === 'playing' &&
    slagenStand.nz + slagenStand.ow < 13;

  const isClaimKnopActief = kanClaimInTopbar && isMensOfDummyAanBeurt;

  const tafelContractKort = useMemo<string | undefined>(() => {
    if (veilingStatus.isRondgepast) {
      return t('speeltafel.rondgepastBadge');
    }
    if (!effectiefFinalContract) {
      return undefined;
    }
    const suitSym: Record<BodKleur, string> = {
      spades: '♠',
      hearts: '♥',
      diamonds: '♦',
      clubs: '♣',
      notrump: taal === 'en' ? 'NT' : 'SA',
    };
    const dbl = effectiefFinalContract.isRedouble
      ? ' XX'
      : effectiefFinalContract.isDouble
        ? ' X'
        : '';
    const declarerKort = formatWindrichting(effectiefFinalContract.declarer, taal);
    return `${effectiefFinalContract.level}${suitSym[effectiefFinalContract.suit]}${dbl} ${declarerKort}`;
  }, [effectiefFinalContract, veilingStatus.isRondgepast, taal, t]);

  const bevestigingLeiderUitkomerTekst = useMemo(() => {
    if (!veilingStatus.finalContract || !veilingStatus.uitkomerNl) {
      return '';
    }
    const leiderLabel = formatWindrichting(veilingStatus.finalContract.declarer, taal, {
      volledig: true,
    });
    const uitkomerLabel = formatWindrichting(SPELER_NL_TO_EN[veilingStatus.uitkomerNl], taal, {
      volledig: true,
    });
    return t('speeltafel.leiderEnUitkomer', {
      leider: leiderLabel,
      uitkomer: uitkomerLabel,
    });
  }, [veilingStatus.finalContract, veilingStatus.uitkomerNl, taal, t]);

  return (
    <div
      data-testid="gametable-viewport-container"
      data-viewport-profiel={responsiveLayout.profiel}
      data-compact-landscape={responsiveLayout.isCompactLandscape ? 'true' : 'false'}
      data-bidding-layout={responsiveLayout.biddingLayout}
      data-fixed-100dvh={responsiveLayout.isMobielOfTablet ? 'true' : undefined}
      className={
        responsiveLayout.isMobielOfTablet
          ? `mybridge-speeltafel-viewport h-full flex-1 min-h-0 w-full max-w-full min-w-0 grid grid-cols-[minmax(0,1fr)] ${
              responsiveLayout.isCompactLandscape
                ? 'grid-rows-[34px_minmax(0,1fr)] gap-0.5'
                : 'grid-rows-[42px_minmax(0,1fr)] gap-1'
            } overflow-hidden relative`
          : 'mybridge-speeltafel-viewport space-y-1.5 w-full max-w-full min-w-0'
      }
    >
      {/* Eén enkele slanke werkbalk direct boven het groene laken (Desktop + Tablet + Smartphone) */}
      <div
        data-testid="speeltafel-compact-topbar"
        className={`mybridge-topbar-compact relative flex items-center justify-between gap-1.5 w-full max-w-full min-w-0 overflow-x-clip box-border ${
          responsiveLayout.isCompactLandscape
            ? 'h-[34px] min-h-[34px] max-h-[34px] px-1.5'
            : 'h-[42px] min-h-[42px] max-h-[42px] xl:h-8 xl:min-h-[32px] xl:max-h-[32px] px-2 sm:px-2.5'
        } rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-sm shrink-0`}
      >
        {/* Links: Alleen contextgevoelige terugknop (spel/kwetsbaarheid/contract staat eenmalig linksboven op het groene laken) */}
        <div className="flex items-center gap-1.5 min-w-0 shrink overflow-hidden">
          <button
            type="button"
            data-testid="speeltafel-terug-btn"
            onClick={handleCompactTerug}
            className={`inline-flex items-center justify-center gap-1 ${
              responsiveLayout.isCompactLandscape ? 'h-7 w-7 sm:w-auto' : 'h-8 w-8 sm:w-auto'
            } px-0 sm:px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700 text-[11px] font-bold cursor-pointer transition-colors min-w-0 max-w-full shrink`}
            title={compactTerugLabel}
            aria-label={compactTerugLabel}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate max-w-[160px]">{compactTerugLabel}</span>
          </button>
        </div>

        {/* Midden: Actieve robotclaim OF compacte PBN-reeks teller (0px layout-shift in vaste bovenbalk) */}
        {actieveRobotClaim ? (
          <div className="flex-1 min-w-0 flex items-center justify-center overflow-hidden px-1">
            <div
              data-testid="topbar-robot-claim-indicator"
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 min-w-0 max-w-full ${
                responsiveLayout.isCompactLandscape ? 'h-7' : 'h-8'
              } px-2 sm:px-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 dark:bg-emerald-950/90 dark:border-emerald-500/75 dark:text-emerald-100 text-[11px] font-bold tabular-nums shadow-xs`}
            >
              <Flag className="w-3 h-3 text-[#1E5631] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t('claim.topbarStatusKort', {
                  speler: formatWindrichting(
                    robotClaimWeergaveSpeler ?? actieveRobotClaim.claimendeSpeler,
                    taal,
                    { volledig: true }
                  ),
                  aantal: actieveRobotClaim.geclaimdeSlagen,
                })}
              </span>
            </div>
          </div>
        ) : heeftActievePbnReeks && pbnReeks ? (
          <div className="flex-1 min-w-0 flex items-center justify-center overflow-hidden px-1 gap-1.5">
            <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden shrink-0">
              <button
                type="button"
                data-testid="pbn-reeks-vorig-btn"
                disabled={pbnReeks.huidigIndex <= 0}
                onClick={pbnReeks.onVorig}
                title={t('speeltafel.pbnReeksVorig')}
                aria-label={t('speeltafel.pbnReeksVorig')}
                className="inline-flex items-center justify-center h-7 w-7 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                data-testid="pbn-reeks-teller"
                className="px-2 text-[11px] font-bold font-mono tabular-nums text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-700 h-7 inline-flex items-center whitespace-nowrap"
              >
                {t('speeltafel.pbnReeksTeller', {
                  nr: pbnReeks.huidigIndex + 1,
                  totaal: pbnReeks.totaal,
                })}
              </span>
              <button
                type="button"
                data-testid="pbn-reeks-volgend-btn"
                disabled={pbnReeks.huidigIndex >= pbnReeks.totaal - 1}
                onClick={pbnReeks.onVolgend}
                title={t('speeltafel.pbnReeksVolgend')}
                aria-label={t('speeltafel.pbnReeksVolgend')}
                className="inline-flex items-center justify-center h-7 w-7 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              data-testid="pbn-reeks-nieuwe-deal-btn"
              onClick={pbnReeks.onNieuweDeal}
              title={t('speeltafel.pbnReeksStoppenTooltip')}
              className="hidden md:inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{t('speeltafel.pbnReeksNieuweDealKnop')}</span>
            </button>
          </div>
        ) : null}

        {/* Rechts: Claim, Undo, Hint, Laatste slag, Biedverloop, Systeemkaart & Tandwiel-instellingen */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
          {kanClaimInTopbar ? (
            <button
              type="button"
              data-testid="claim-btn"
              disabled={!isClaimKnopActief}
              onClick={() => {
                if (isClaimKnopActief) {
                  setIsClaimModalOpen(true);
                }
              }}
              className={`inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg border font-semibold text-[11px] transition-colors shrink-0 whitespace-nowrap ${
                !isClaimKnopActief
                  ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/50 dark:text-slate-500 dark:border-slate-800 cursor-not-allowed'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100 dark:border-slate-700 cursor-pointer'
              }`}
              title={
                !isClaimKnopActief
                  ? (heeftOnafgemaakteSlag ? t('speeltafel.claimVerbodenHalveSlagTooltip') : t('speeltafel.claimNietAanDeBeurtTooltip'))
                  : t('speeltafel.claimTooltip')
              }
            >
              <Flag className="w-3 h-3 shrink-0" />
              <span>{t('speeltafel.claimKnop')}</span>
            </button>
          ) : !toonResultaatScherm &&
            (isSpelVoltooid || slagenStand.nz + slagenStand.ow >= 13) &&
            !veilingStatus.isRondgepast ? (
            <button
              type="button"
              data-testid="bekijk-resultaat-btn"
              onClick={() => setIsResultaatGeopend(true)}
              className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg font-bold text-[11px] bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-xs shrink-0 whitespace-nowrap cursor-pointer"
              title={t('speeltafel.bekijkResultaat')}
            >
              <Trophy className="w-3 h-3 shrink-0" />
              <span>{t('speeltafel.bekijkResultaat')}</span>
            </button>
          ) : null}

          {kanHintsEnUndoGebruiken && (
            <button
              type="button"
              data-testid="learning-undo-btn"
              data-undo-enabled={kanUndo ? 'true' : 'false'}
              disabled={!kanUndo}
              onClick={handleUndo}
              className={`inline-flex items-center justify-center gap-1 h-8 w-8 lg:w-auto px-0 lg:px-2.5 rounded-lg text-[11px] font-bold transition-colors border whitespace-nowrap shrink-0 ${
                kanUndo
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700 dark:hover:bg-indigo-900 cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/60 dark:text-slate-500 dark:border-slate-800 cursor-not-allowed opacity-60'
              }`}
              title={t('speeltafel.undoTooltip')}
              aria-label={t('speeltafel.undoKnop')}
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t('speeltafel.undoKnop')}</span>
            </button>
          )}

          {kanHintsEnUndoGebruiken && !isSpelVoltooid && isMensAanDeBeurt && (
            <button
              type="button"
              data-testid="learning-hint-btn"
              onClick={() => setIsHintOpen((prev) => !prev)}
              className={`inline-flex items-center justify-center gap-1 h-8 w-8 sm:w-auto px-0 sm:px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border whitespace-nowrap shrink-0 ${
                isHintOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-500'
                  : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40 dark:hover:bg-amber-500/30'
              }`}
              title={t('speeltafel.hintTooltip')}
              aria-label={t('speeltafel.hintKnop')}
            >
              <Lightbulb className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('speeltafel.hintKnop')}</span>
            </button>
          )}

          {isDeveloperTraceZichtbaar && (
            <button
              type="button"
              data-testid="bidding-and-playplan-trace-btn"
              aria-pressed={isTracePanelOpen}
              onClick={() => {
                setIsTracePanelOpen((prev) => {
                  const next = !prev;
                  if (next && typeof document !== 'undefined') {
                    setTimeout(() => {
                      document
                        .getElementById('gametable-trace-panel')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 50);
                  }
                  return next;
                });
              }}
              className={`hidden sm:inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border whitespace-nowrap shrink-0 ${
                isTracePanelOpen
                  ? 'bg-amber-500 text-slate-950 border-amber-600'
                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700 dark:hover:bg-amber-900/60'
              }`}
              title={t('biddingTrace.biedEnSpeelplanKnop')}
              aria-label={t('biddingTrace.biedEnSpeelplanKnop')}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">{t('biddingTrace.biedEnSpeelplanKnop')}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="speeltafel-tandwiel-btn"
            aria-expanded={isTandwielMenuOpen}
            onClick={() => setIsTandwielMenuOpen((prev) => !prev)}
            className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              isTandwielMenuOpen
                ? 'bg-[#1E5631] text-white border-[#1E5631]'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
            }`}
            title={t('speeltafel.instellingenMenuTitel')}
            aria-label={t('speeltafel.instellingenMenuTitel')}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {isFullscreenSupported && (
            <button
              type="button"
              data-testid="speeltafel-fullscreen-btn"
              aria-pressed={isFullscreen}
              onClick={handleToggleFullscreen}
              className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                isFullscreen
                  ? 'bg-[#1E5631] text-white border-[#1E5631]'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
              }`}
              title={t(
                isFullscreen ? 'speeltafel.volledigSchermVerlaten' : 'speeltafel.volledigScherm'
              )}
              aria-label={t(
                isFullscreen ? 'speeltafel.volledigSchermVerlaten' : 'speeltafel.volledigScherm'
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Tandwiel-instellingen (Slag-pauze, Wedstrijdregels, Biedverloop, Nieuw Spel) */}
        {!isTandwielMenuOpen && (
          <div data-testid="speeltafel-tandwiel-menu" className="hidden" aria-hidden="true" />
        )}
        <ResponsiveDrawer
          isOpen={isTandwielMenuOpen}
          onClose={() => setIsTandwielMenuOpen(false)}
          titel={t('speeltafel.instellingenMenuTitel')}
          testId="speeltafel-tandwiel-menu"
        >
          <div className="space-y-2.5 text-xs">
            {/* Slagpauze 0s - 3s + Handmatig */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                {t('speeltafel.slagPauzeLabel')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '0s', value: 0 },
                  { label: '1s', value: 1000 },
                  { label: '1.5s', value: 1500 },
                  { label: '2s', value: 2000 },
                  { label: '3s', value: 3000 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setActueleTrickDelay(opt.value);
                      handleSavePreferences({ ...preferences, slagDelayModus: 'automatisch' });
                    }}
                    className={`px-2 py-1 rounded-lg text-xs font-mono font-bold cursor-pointer border ${
                      preferences.slagDelayModus !== 'handmatig' && actueleTrickDelay === opt.value
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    handleSavePreferences({ ...preferences, slagDelayModus: 'handmatig' })
                  }
                  className={`px-2 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    preferences.slagDelayModus === 'handmatig'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t('speeltafel.slagPauzeHandmatig')}
                </button>
              </div>
            </div>

            {/* Biedbox-weergave (Automatisch, Altijd uitgeklapt, Altijd compact) */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                {t('voorkeuren.sortering.biedboxWeergaveLabel')}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    { key: 'auto', label: t('voorkeuren.sortering.biedboxAuto') },
                    { key: 'uitgeklapt', label: t('voorkeuren.sortering.biedboxUitgeklapt') },
                    { key: 'compact', label: t('voorkeuren.sortering.biedboxCompact') },
                  ] as const
                ).map((opt) => {
                  const actief = (preferences.biedboxWeergave ?? 'auto') === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      data-testid={`tandwiel-biedbox-weergave-${opt.key}`}
                      onClick={() =>
                        handleSavePreferences({ ...preferences, biedboxWeergave: opt.key })
                      }
                      className={`px-2 py-1.5 rounded-lg text-[11px] leading-tight font-semibold text-left cursor-pointer border flex items-center justify-between gap-1 ${
                        actief
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {actief && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Biedbox-positie (Links / Rechts) — gelijk aan Voorkeuren */}
            <div
              data-testid="tandwiel-biedbox-positie-sectie"
              className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                {t('voorkeuren.sortering.biedboxPositieLabel')}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'links', label: t('voorkeuren.sortering.biedboxPositieLinks') },
                    { key: 'rechts', label: t('voorkeuren.sortering.biedboxPositieRechts') },
                  ] as const
                ).map((opt) => {
                  const actief = (preferences.biedboxPositie ?? 'links') === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      data-testid={`tandwiel-biedbox-positie-${opt.key}`}
                      onClick={() =>
                        handleSavePreferences({ ...preferences, biedboxPositie: opt.key })
                      }
                      className={`px-2 py-1.5 rounded-lg text-[11px] leading-tight font-semibold text-left cursor-pointer border flex items-center justify-between gap-1 ${
                        actief
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {actief && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speel singleton automatisch: Ja / Nee */}
            <div
              data-testid="tandwiel-auto-singleton-sectie"
              className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('speeltafel.speelSingletonAutomatischLabel')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="tandwiel-auto-singleton-ja"
                  aria-pressed={Boolean(preferences.speelSingletonAutomatisch)}
                  onClick={() =>
                    handleSavePreferences({
                      ...preferences,
                      speelSingletonAutomatisch: true,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    preferences.speelSingletonAutomatisch
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t('algemeen.ja')}
                </button>
                <button
                  type="button"
                  data-testid="tandwiel-auto-singleton-nee"
                  aria-pressed={!preferences.speelSingletonAutomatisch}
                  onClick={() =>
                    handleSavePreferences({
                      ...preferences,
                      speelSingletonAutomatisch: false,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    !preferences.speelSingletonAutomatisch
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t('algemeen.nee')}
                </button>
              </div>
            </div>

            {/* Kaartweergave op speeltafel (Gespreid / Overlappend) — synchroon met Voorkeuren */}
            <div
              data-testid="tandwiel-kaartweergave-sectie"
              className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('speeltafel.kaartWeergaveLabel')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="tandwiel-kaartweergave-gespreid"
                  aria-pressed={(preferences.kaartWeergaveModus ?? 'gespreid') === 'gespreid'}
                  onClick={() =>
                    handleSavePreferences({
                      ...preferences,
                      kaartWeergaveModus: 'gespreid',
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    (preferences.kaartWeergaveModus ?? 'gespreid') === 'gespreid'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t('speeltafel.kaartWeergaveGespreid')}
                </button>
                <button
                  type="button"
                  data-testid="tandwiel-kaartweergave-overlappend"
                  aria-pressed={preferences.kaartWeergaveModus === 'overlappend'}
                  onClick={() =>
                    handleSavePreferences({
                      ...preferences,
                      kaartWeergaveModus: 'overlappend',
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    preferences.kaartWeergaveModus === 'overlappend'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t('speeltafel.kaartWeergaveOverlappend')}
                </button>
              </div>
            </div>

            {/* Wedstrijdregels aan/uit */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                data-testid="toggle-wedstrijdregels-btn"
                aria-pressed={isWedstrijdregels}
                onClick={handleToggleWedstrijdregels}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer border ${
                  isWedstrijdregels
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isWedstrijdregels
                    ? t('speeltafel.wedstrijdregelsAan')
                    : t('speeltafel.wedstrijdregelsUit')}
                </span>
              </button>
            </div>

            {/* Biedverloop & Traces (verborgen in Speler-profiel) + Nieuw Spel */}
            <div
              className={`pt-2 border-t border-slate-200 dark:border-slate-800 grid gap-2 ${
                isSpelerProfiel ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {!isSpelerProfiel && (
                <button
                  type="button"
                  data-testid="tandwiel-biedverloop-traces-btn"
                  onClick={() => {
                    setIsTandwielMenuOpen(false);
                    setIsBiedverloopHudOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <span>{t('speeltafel.biedverloopEnTraces')}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="tandwiel-nieuw-spel-btn"
                onClick={() => {
                  setIsTandwielMenuOpen(false);
                  handleNieuwSpel();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('speeltafel.nieuwSpelHerstarten')}</span>
              </button>
            </div>
          </div>
        </ResponsiveDrawer>
      </div>

      {/* Vaste speeltafel-inhoud (Rij 2 van het 100dvh grid op mobiel/tablet zodat er nul verticale verschuiving is) */}
      <div className={responsiveLayout.isMobielOfTablet ? 'relative min-h-0 h-full w-full min-w-0 overflow-hidden flex flex-col' : 'relative space-y-1.5 xl:space-y-2 w-full min-w-0'}>
        {moetFullscreenTipTonen({
          isMobielOfTablet: responsiveLayout.isMobielOfTablet,
          viewportWidth: responsiveLayout.width,
          viewportHeight: responsiveLayout.height,
          isFullscreenSupported,
          isFullscreen,
          isDismissed: isFullscreenTipDismissed,
        }) && (
          <div
            data-testid="fullscreen-tip-banner"
            role="status"
            className="absolute right-2 top-1 z-40 max-w-sm flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-emerald-300 dark:border-emerald-700 shadow-lg text-xs text-slate-800 dark:text-slate-100"
          >
            <span className="leading-snug">{t('speeltafel.fullscreenTipTekst')}</span>
            <button
              type="button"
              data-testid="fullscreen-tip-activate-btn"
              onClick={() => {
                handleDismissFullscreenTip();
                handleToggleFullscreen();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span>{t('speeltafel.fullscreenTipKnop')}</span>
            </button>
            <button
              type="button"
              data-testid="fullscreen-tip-close-btn"
              onClick={handleDismissFullscreenTip}
              title={t('speeltafel.sluit')}
              aria-label={t('speeltafel.sluit')}
              className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {/* Trainermodus: Korte bied- of afspeelbeslissing (in normale flow om overlap te voorkomen) */}
        {isTrainerModus && korteTrainerSamenvatting && (
          <div
            data-testid="trainer-beslissing-uitleg"
            className={`${
              responsiveLayout.isMobielOfTablet
                ? 'shrink-0 mb-1 shadow-xs'
                : 'shadow-2xs'
            } px-3.5 py-2 rounded-xl bg-sky-50/95 dark:bg-sky-950/90 border border-sky-200 dark:border-sky-800 text-xs text-sky-950 dark:text-sky-100 flex items-center gap-2`}
          >
            <span className="font-bold text-sky-800 dark:text-sky-300 shrink-0">
              {t('tafelUi.trainerBeslissingLabel')}:
            </span>
            <span className="leading-snug truncate sm:whitespace-normal">{korteTrainerSamenvatting}</span>
          </div>
        )}

        {/* Fase 1: Veiling (BiddingBox) en Hand van actieve bieder */}
        {!isSpelVoltooid && veilingStatus.status.fase === 'bidding' && (
          <div className={responsiveLayout.isMobielOfTablet ? 'relative h-full min-h-0 w-full min-w-0 flex flex-col' : 'relative space-y-1.5 xl:space-y-2 w-full min-w-0'}>
            {actieveBiedHint && (
              <div
                data-testid="learning-bidding-hint-card"
                className={`${
                  responsiveLayout.isMobielOfTablet
                    ? 'absolute inset-x-2 top-1/2 -translate-y-1/2 z-30 max-h-[75%] overflow-y-auto'
                    : 'absolute inset-x-4 top-2 z-30 max-w-2xl mx-auto'
                } p-4 rounded-xl bg-white dark:bg-indigo-950 text-slate-900 dark:text-indigo-50 border-2 border-[#1E5631] dark:border-indigo-400 shadow-2xl space-y-3`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-base shadow-sm">
                      {actieveBiedHint.bodLabel}
                    </span>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#1E5631] dark:text-indigo-200">
                        {t('speeltafel.aanbevolenBod', { systeem: actieveBiedHint.systeemNaam })}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {actieveBiedHint.uitleg}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="learning-apply-hint-btn"
                      onClick={() => handleDoeBod(actieveBiedHint.aanbevolenBod)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs rounded-lg shadow-sm cursor-pointer transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('speeltafel.speelSuggestie', { label: actieveBiedHint.bodLabel })}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="learning-close-hint-btn"
                      onClick={() => setIsHintOpen(false)}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-indigo-900 dark:hover:bg-indigo-800 dark:text-indigo-200 text-xs font-semibold rounded-lg border border-slate-300 dark:border-indigo-700 cursor-pointer"
                    >
                      {t('speeltafel.sluit')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-indigo-800/80 text-xs">
                  <div className="bg-slate-50 dark:bg-indigo-900/60 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-800">
                    <span className="text-slate-500 dark:text-indigo-300 block text-[10px] uppercase font-semibold">
                      {t('speeltafel.regelEnFamilie')}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {actieveBiedHint.regelNaam} · {actieveBiedHint.familieNaam}
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-indigo-900/60 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-800">
                    <span className="text-slate-500 dark:text-indigo-300 block text-[10px] uppercase font-semibold">
                      {t('speeltafel.forcingStatus')}
                    </span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {actieveBiedHint.forcingStatus}
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-indigo-900/60 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-indigo-800">
                    <span className="text-slate-500 dark:text-indigo-300 block text-[10px] uppercase font-semibold">
                      {t('speeltafel.handevaluatieEnFit')}
                    </span>
                    <span className="font-mono text-[#1E5631] dark:text-emerald-300">
                      {actieveBiedHint.handSamenvatting}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {responsiveLayout.isMobielOfTablet ? (
              /* Mobiel & Tablet (< 1280px, Portrait + Landscape): Vaste 100dvh laken-indeling zonder scroll of verspringen */
              (() => {
                const isVergroteBiedHand =
                  veilingStatus.status.fase === 'bidding' &&
                  getoondeSlag.length === 0 &&
                  slagenStand.nz + slagenStand.ow === 0;
                const mensNaam = formatWindrichting(SPELER_NL_TO_EN[mensPositie], taal, { volledig: true });
                const gesorteerdeBiedHand = sorteerHand(handen[mensPositie] ?? [], preferences);
                const kleurGroepen = groepeerKaartenPerKleur(gesorteerdeBiedHand);
                const biedKaartBreedte = berekenMobielTabletBiedKaartBreedte(
                  responsiveLayout.width,
                  responsiveLayout.height,
                  responsiveLayout.isCompactLandscape
                );
                const suitGapPx = responsiveLayout.width < 640 ? 6 : 10;
                const beschikbareHandBreedte = Math.max(
                  200,
                  responsiveLayout.width - (responsiveLayout.width < 640 ? 40 : 56)
                );
                const biedWaaier = berekenGegroepeerdeHandWaaier(
                  beschikbareHandBreedte,
                  Math.max(1, gesorteerdeBiedHand.length),
                  Math.max(1, kleurGroepen.length),
                  biedKaartBreedte,
                  suitGapPx
                );
                const huidigeKaartWeergaveModus = preferences.kaartWeergaveModus ?? 'gespreid';
                const isKaartWeergaveOverlappend = huidigeKaartWeergaveModus === 'overlappend';
                const biedIntraSuitOverlapPx = berekenIntraSuitKaartOverlapPx({
                  kaartWeergaveModus: huidigeKaartWeergaveModus,
                  cardWidthPx: biedWaaier.cardWidthPx,
                  waaierOverlapPx: biedWaaier.overlapMarginLeftPx,
                  standaardDesktopOverlapPx: biedWaaier.overlapMarginLeftPx,
                  isMobielOfTablet: true,
                });
                const biedToggleLabel = isKaartWeergaveOverlappend
                  ? t('speeltafel.kaartWeergaveToggleNaarGespreid')
                  : t('speeltafel.kaartWeergaveToggleNaarOverlappend');
                const isZuidAanZet = !isWachtenOpStartSpelen && actieveSpeler === mensPositie;
                return (
                  <div
                    data-testid="speeltafel-laken"
                    data-kaart-weergave={huidigeKaartWeergaveModus}
                    className={`relative flex-1 min-h-0 w-full max-w-full min-w-0 box-border flex flex-col justify-between ${
                      responsiveLayout.isCompactLandscape
                        ? 'gap-0.5 p-1 border-2'
                        : 'gap-1.5 p-2 sm:p-2.5 border-4'
                    } bg-[#246637] border-[#184524] rounded-2xl shadow-2xl overflow-hidden transition-all duration-200`}
                  >
                    {/* Zwevende Biedbox of Eindcontract-bevestiging + 4-koloms Veilinghistorie midden op het laken */}
                    <div
                      data-testid="floating-laken-bidding-box"
                      className="relative z-10 flex-1 min-h-0 w-full max-w-full min-w-0 flex items-start sm:items-center justify-center py-0.5 overflow-y-auto"
                    >
                      {isWachtenOpStartSpelen && veilingStatus.bevestigingContractTekst ? (
                        (() => {
                          const isBiedboxRechts = (preferences.biedboxPositie ?? 'rechts') === 'rechts';
                          const confirmNode = (
                            <div
                              key="confirm"
                              className={`${
                                isLandscapeViewport
                                  ? responsiveLayout.isCompactLandscape
                                    ? 'min-h-[151px]'
                                    : 'min-h-[175px] sm:min-h-[187px]'
                                  : 'order-2'
                              } flex flex-col items-center justify-center text-center gap-2 p-2.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 min-w-0`}
                            >
                              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                {t('speeltafel.eindcontractTitel')}
                              </span>
                              <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                                {veilingStatus.bevestigingContractTekst}
                              </div>
                              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {bevestigingLeiderUitkomerTekst}
                              </div>
                              <button
                                type="button"
                                data-testid="bevestig-start-afspelen-btn"
                                onClick={handleBevestigStartSpelen}
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-md cursor-pointer transition-colors"
                              >
                                <Check className="w-4 h-4 shrink-0" />
                                <span>{t('speeltafel.bevestigStartSpelen')}</span>
                              </button>
                            </div>
                          );
                          const historyNode = (
                            <div
                              key="history"
                              className={
                                isLandscapeViewport
                                  ? 'max-h-[140px] overflow-y-auto min-w-0'
                                  : 'order-1 min-w-0'
                              }
                            >
                              <BiddingHistory
                                biedingen={biedingen}
                                gever={gever}
                                aanDeBeurt={actieveSpeler}
                                isCompact={true}
                                isCompactLandscape={responsiveLayout.isCompactLandscape}
                                handen={handen}
                                deal={deal}
                                mensPositie={mensPositie}
                                isSpelVoltooid={isSpelVoltooid}
                                isAnalyseTafel={false}
                                wedstrijdregels={isWedstrijdregels}
                                tegenstandersSysteemNaam={actieveTegenstandersSysteemNaam}
                                eigenSysteemNaam={actieveEigenSysteemNaam}
                                boardNumber={boardNumber}
                                vulnerability={vulnerability}
                                onResetSpelNummer={!isToernooiModus ? handleResetSpelNummer : undefined}
                                spelerLijnBadge={spelerLijnBadge}
                              />
                            </div>
                          );
                          return (
                            <div
                              data-testid="bieding-eindcontract-bevestiging"
                              className={
                                isLandscapeViewport
                                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-2 items-start bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2 sm:p-2.5 rounded-2xl border-2 border-emerald-500/80 dark:border-emerald-600 shadow-2xl w-full max-w-full sm:max-w-3xl lg:max-w-4xl min-w-0 box-border mx-auto'
                                  : 'flex flex-col gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-2 sm:p-3 rounded-2xl border-2 border-emerald-500/80 dark:border-emerald-600 shadow-2xl w-full max-w-full sm:max-w-xl min-w-0 box-border mx-auto'
                              }
                            >
                              {isBiedboxRechts ? [historyNode, confirmNode] : [confirmNode, historyNode]}
                            </div>
                          );
                        })()
                      ) : (
                        <BiddingBox
                          huidigeBiedingHistorie={biedingen}
                          aanDeBeurt={actieveSpeler}
                          gever={gever}
                          onDoeBod={handleDoeBod}
                          isVergrendeld={isVergrendeld}
                          handen={handen}
                          deal={deal}
                          mensPositie={mensPositie}
                          isSpelVoltooid={isSpelVoltooid}
                          isAnalyseTafel={false}
                          wedstrijdregels={isWedstrijdregels}
                          tegenstandersSysteemNaam={actieveTegenstandersSysteemNaam}
                          eigenSysteemNaam={actieveEigenSysteemNaam}
                          isCompactLandscape={responsiveLayout.isCompactLandscape}
                          isFloatingLaken={true}
                          isLandscapeLayout={isLandscapeViewport}
                          viewportBreedte={responsiveLayout.width}
                          viewportHoogte={responsiveLayout.height}
                          biedboxWeergave={preferences.biedboxWeergave}
                          biedboxPositie={preferences.biedboxPositie ?? 'rechts'}
                          onWisselBiedboxPositie={() =>
                            handleSavePreferences({
                              ...preferences,
                              biedboxPositie:
                                (preferences.biedboxPositie ?? 'rechts') === 'links'
                                  ? 'rechts'
                                  : 'links',
                            })
                          }
                          boardNumber={boardNumber}
                          vulnerability={vulnerability}
                          onResetSpelNummer={!isToernooiModus ? handleResetSpelNummer : undefined}
                          spelerLijnBadge={spelerLijnBadge}
                        />
                      )}
                    </div>

                    {/* Zuid (menselijke speler) onderaan het laken op 1 enkele horizontale rij gegroepeerd per kleur */}
                    <div
                      data-testid={isVergroteBiedHand ? 'zuid-biedhand-vergroot' : undefined}
                      data-fixed-seat-row="true"
                      className={`space-y-0.5 shrink-0 w-full max-w-full min-w-0 rounded-xl px-1 py-0.5 transition-all ring-1 ${
                        isZuidAanZet
                          ? 'ring-amber-400/50 bg-[#1e592f]/60'
                          : 'ring-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between flex-nowrap gap-1.5 px-1 min-h-[18px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            data-testid="hand-beurt-indicator"
                            aria-hidden="true"
                            className={`inline-block w-2 h-2 rounded-full bg-amber-400 shrink-0 transition-opacity ${
                              isZuidAanZet ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                          <span
                            className={`text-[11px] uppercase tracking-wider truncate transition-colors ${
                              isZuidAanZet
                                ? 'text-amber-300 font-bold'
                                : 'text-emerald-200/70 font-semibold'
                            }`}
                          >
                            {mensNaam}
                          </span>
                        </div>
                        <button
                          type="button"
                          data-testid="speeltafel-kaartweergave-toggle"
                          aria-pressed={isKaartWeergaveOverlappend}
                          aria-label={biedToggleLabel}
                          title={biedToggleLabel}
                          onClick={() =>
                            handleSavePreferences({
                              ...preferences,
                              kaartWeergaveModus: isKaartWeergaveOverlappend
                                ? 'gespreid'
                                : 'overlappend',
                            })
                          }
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isKaartWeergaveOverlappend
                              ? 'bg-emerald-900/90 border-amber-400/60 text-amber-200 hover:bg-emerald-800'
                              : 'bg-[#102b18]/75 border-[#388e53]/65 text-emerald-200/80 hover:text-white hover:bg-[#184524]'
                          }`}
                        >
                          {isKaartWeergaveOverlappend ? (
                            <ChevronsLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronsRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <div
                        data-single-row-fan="true"
                        style={{
                          height: `${biedWaaier.cardHeightPx + (responsiveLayout.isCompactLandscape ? 4 : 10)}px`,
                          gap: `${suitGapPx}px`,
                        }}
                        className="mybridge-hand-fan w-full max-w-full min-w-0 flex items-center justify-center flex-nowrap overflow-hidden px-0.5 py-0.5"
                      >
                        {kleurGroepen.map((groep) => (
                          <div
                            key={groep.kleur}
                            data-suit-group={groep.kleur}
                            className="inline-flex items-center flex-nowrap shrink-0"
                          >
                            {groep.kaarten.map((k, idx) => (
                              <div
                                key={`${k.kleur}-${k.rang}`}
                                style={
                                  idx > 0
                                    ? { marginLeft: `${biedIntraSuitOverlapPx}px` }
                                    : undefined
                                }
                                className="inline-flex shrink-0"
                              >
                                <CardComponent
                                  kaart={k}
                                  size="md"
                                  customDimensions={{
                                    widthPx: biedWaaier.cardWidthPx,
                                    heightPx: biedWaaier.cardHeightPx,
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                {/* Desktop Weergave: 50/50 Eindcontract-bevestiging of BiddingBox */}
                {isWachtenOpStartSpelen && veilingStatus.bevestigingContractTekst ? (
                  (() => {
                    const isDesktopCompactBiedPaneel = bepaalIsDesktopBiedPaneelCompact(
                      preferences.biedboxWeergave,
                      responsiveLayout.width,
                      responsiveLayout.height
                    );
                    const isBiedboxRechts = (preferences.biedboxPositie ?? 'rechts') === 'rechts';
                    const desktopConfirmCol = (
                      <div
                        key="confirm"
                        className={`${getDesktopBiedboxHoogteClass(isDesktopCompactBiedPaneel)} ${
                          isDesktopCompactBiedPaneel
                            ? 'self-stretch gap-1 p-2'
                            : 'gap-2 p-3 sm:p-4'
                        } flex flex-col items-center justify-center text-center rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 min-w-0 overflow-hidden`}
                      >
                        <span
                          className={`${
                            isDesktopCompactBiedPaneel ? 'text-[11px] leading-tight' : 'text-xs'
                          } font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300`}
                        >
                          {t('speeltafel.eindcontractTitel')}
                        </span>
                        <div
                          className={`${
                            isDesktopCompactBiedPaneel
                              ? 'text-lg sm:text-xl leading-tight'
                              : 'text-2xl'
                          } font-black text-slate-900 dark:text-white tracking-tight`}
                        >
                          {veilingStatus.bevestigingContractTekst}
                        </div>
                        <div
                          className={`${
                            isDesktopCompactBiedPaneel ? 'text-xs leading-tight' : 'text-sm'
                          } font-medium text-slate-600 dark:text-slate-300`}
                        >
                          {bevestigingLeiderUitkomerTekst}
                        </div>
                        <button
                          type="button"
                          data-testid="bevestig-start-afspelen-btn"
                          onClick={handleBevestigStartSpelen}
                          className={`inline-flex items-center justify-center gap-2 ${
                            isDesktopCompactBiedPaneel ? 'px-5 py-1.5' : 'px-6 py-2.5'
                          } rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-md cursor-pointer transition-colors`}
                        >
                          <Check className="w-4 h-4 shrink-0" />
                          <span>{t('speeltafel.bevestigStartSpelen')}</span>
                        </button>
                        <span
                          className={`text-[11px] ${
                            isDesktopCompactBiedPaneel ? 'leading-tight' : ''
                          } text-slate-500 dark:text-slate-400`}
                        >
                          {t('speeltafel.bevestigStartSpelenHint')}
                        </span>
                      </div>
                    );
                    const desktopHistoryCol = (
                      <div
                        key="history"
                        className={`min-w-0 ${
                          isDesktopCompactBiedPaneel
                            ? 'self-start'
                            : 'self-stretch relative min-h-[220px] lg:min-h-0'
                        } ${
                          isBiedboxRechts
                            ? 'border-b lg:border-b-0 lg:border-r border-slate-100 dark:border-slate-800 pb-3 lg:pb-0 lg:pr-3'
                            : 'border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 pt-3 lg:pt-0 lg:pl-3'
                        }`}
                      >
                        <div
                          className={
                            isDesktopCompactBiedPaneel
                              ? ''
                              : `flex flex-col min-h-0 h-full lg:absolute lg:inset-0 ${
                                  isBiedboxRechts ? 'lg:pr-3' : 'lg:pl-3'
                                }`
                          }
                        >
                          <BiddingHistory
                            biedingen={biedingen}
                            gever={gever}
                            aanDeBeurt={actieveSpeler}
                            isCompact={false}
                            desktopCompactHoogte={isDesktopCompactBiedPaneel}
                            fillHeight={!isDesktopCompactBiedPaneel}
                            handen={handen}
                            deal={deal}
                            mensPositie={mensPositie}
                            isSpelVoltooid={isSpelVoltooid}
                            isAnalyseTafel={false}
                            wedstrijdregels={isWedstrijdregels}
                            tegenstandersSysteemNaam={actieveTegenstandersSysteemNaam}
                            eigenSysteemNaam={actieveEigenSysteemNaam}
                            boardNumber={boardNumber}
                            vulnerability={vulnerability}
                            onResetSpelNummer={!isToernooiModus ? handleResetSpelNummer : undefined}
                            spelerLijnBadge={spelerLijnBadge}
                          />
                        </div>
                      </div>
                    );
                    return (
                      <div
                        data-testid="bieding-eindcontract-bevestiging"
                        className={`${getDesktopBiedPaneelContainerClass(
                          isDesktopCompactBiedPaneel,
                          isBiedboxRechts
                        )} bg-white dark:bg-slate-900 p-2 sm:p-2.5 rounded-2xl border border-emerald-500/80 dark:border-emerald-600 ring-1 ring-emerald-500/40 shadow-md`}
                      >
                        {isBiedboxRechts
                          ? [desktopHistoryCol, desktopConfirmCol]
                          : [desktopConfirmCol, desktopHistoryCol]}
                      </div>
                    );
                  })()
                ) : (
                  <BiddingBox
                    huidigeBiedingHistorie={biedingen}
                    aanDeBeurt={actieveSpeler}
                    gever={gever}
                    onDoeBod={handleDoeBod}
                    isVergrendeld={isVergrendeld}
                    handen={handen}
                    deal={deal}
                    mensPositie={mensPositie}
                    isSpelVoltooid={isSpelVoltooid}
                    isAnalyseTafel={false}
                    wedstrijdregels={isWedstrijdregels}
                    tegenstandersSysteemNaam={actieveTegenstandersSysteemNaam}
                    eigenSysteemNaam={actieveEigenSysteemNaam}
                    isCompactLandscape={responsiveLayout.isCompactLandscape}
                    viewportBreedte={responsiveLayout.width}
                    viewportHoogte={responsiveLayout.height}
                    biedboxWeergave={preferences.biedboxWeergave}
                    biedboxPositie={preferences.biedboxPositie ?? 'rechts'}
                    onWisselBiedboxPositie={() =>
                      handleSavePreferences({
                        ...preferences,
                        biedboxPositie:
                          (preferences.biedboxPositie ?? 'rechts') === 'links'
                            ? 'rechts'
                            : 'links',
                      })
                    }
                    boardNumber={boardNumber}
                    vulnerability={vulnerability}
                    onResetSpelNummer={!isToernooiModus ? handleResetSpelNummer : undefined}
                    spelerLijnBadge={spelerLijnBadge}
                  />
                )}

                {/* Kaarten van de menselijke speler tijdens de veiling (gegroepeerd per kleur met rustig windlabel en subtiele beurt-indicatie) */}
                {(() => {
                  const isVergroteBiedHand =
                    veilingStatus.status.fase === 'bidding' &&
                    getoondeSlag.length === 0 &&
                    slagenStand.nz + slagenStand.ow === 0;
                  const mensNaam = formatWindrichting(SPELER_NL_TO_EN[mensPositie], taal, { volledig: true });
                  const gesorteerdeBiedHand = sorteerHand(handen[mensPositie] ?? [], preferences);
                  const kleurGroepen = groepeerKaartenPerKleur(gesorteerdeBiedHand);
                  const isZuidAanZet = !isWachtenOpStartSpelen && actieveSpeler === mensPositie;
                  const desktopBiedMaten = berekenDesktopSpeeltafelMaten(
                    responsiveLayout.width,
                    responsiveLayout.height
                  );
                  const biedKaartDims = isVergroteBiedHand
                    ? {
                        widthPx: desktopBiedMaten.biddingCardWidthPx,
                        heightPx: desktopBiedMaten.biddingCardHeightPx,
                      }
                    : {
                        widthPx: desktopBiedMaten.biddingCompactCardWidthPx,
                        heightPx: desktopBiedMaten.biddingCompactCardHeightPx,
                      };
                  const biedSuitGapPx = isVergroteBiedHand
                    ? desktopBiedMaten.suitGapPx
                    : 10;
                  const biedWaaier = berekenGegroepeerdeHandWaaier(
                    desktopBiedMaten.beschikbareHandBreedtePx,
                    Math.max(1, gesorteerdeBiedHand.length),
                    Math.max(1, kleurGroepen.length),
                    biedKaartDims.widthPx,
                    biedSuitGapPx
                  );
                  const huidigeKaartWeergaveModus = preferences.kaartWeergaveModus ?? 'gespreid';
                  const isKaartWeergaveOverlappend = huidigeKaartWeergaveModus === 'overlappend';
                  const biedOverlapPx = berekenIntraSuitKaartOverlapPx({
                    kaartWeergaveModus: huidigeKaartWeergaveModus,
                    cardWidthPx: biedKaartDims.widthPx,
                    waaierOverlapPx: biedWaaier.overlapMarginLeftPx,
                    standaardDesktopOverlapPx: desktopBiedMaten.beschikbareHandBreedtePx >= 1580 ? -2 : -4,
                    isMobielOfTablet: false,
                  });
                  const biedToggleLabel = isKaartWeergaveOverlappend
                    ? t('speeltafel.kaartWeergaveToggleNaarGespreid')
                    : t('speeltafel.kaartWeergaveToggleNaarOverlappend');
                  return (
                    <div
                      data-testid={isVergroteBiedHand ? 'zuid-biedhand-vergroot' : undefined}
                      data-kaart-weergave={huidigeKaartWeergaveModus}
                      className={`${
                        desktopBiedMaten.isCompactDesktop
                          ? 'px-3 py-2 space-y-1'
                          : 'px-4 py-3 sm:px-6 sm:py-4 min-[1800px]:py-5 space-y-2'
                      } w-full max-w-[1700px] min-[2100px]:max-w-[1880px] mx-auto bg-[#246637] border-4 border-[#184524] rounded-2xl shadow-2xl transition-all duration-200 ring-1 overflow-hidden ${
                        isZuidAanZet ? 'ring-amber-400/50' : 'ring-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between min-h-[24px]">
                        <div className="flex items-center gap-2">
                          <span
                            data-testid="hand-beurt-indicator"
                            aria-hidden="true"
                            className={`inline-block w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0 transition-opacity ${
                              isZuidAanZet ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                          <span
                            className={`text-xs uppercase tracking-wider transition-colors ${
                              isZuidAanZet
                                ? 'text-amber-300 font-bold'
                                : 'text-emerald-200/70 font-semibold'
                            }`}
                          >
                            {mensNaam}
                          </span>
                        </div>
                        <button
                          type="button"
                          data-testid="speeltafel-kaartweergave-toggle"
                          aria-pressed={isKaartWeergaveOverlappend}
                          aria-label={biedToggleLabel}
                          title={biedToggleLabel}
                          onClick={() =>
                            handleSavePreferences({
                              ...preferences,
                              kaartWeergaveModus: isKaartWeergaveOverlappend
                                ? 'gespreid'
                                : 'overlappend',
                            })
                          }
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isKaartWeergaveOverlappend
                              ? 'bg-emerald-900/90 border-amber-400/60 text-amber-200 hover:bg-emerald-800'
                              : 'bg-[#102b18]/80 border-[#388e53]/65 text-emerald-200/80 hover:text-white hover:bg-[#184524]'
                          }`}
                        >
                          {isKaartWeergaveOverlappend ? (
                            <ChevronsLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronsRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <div
                        style={{
                          minHeight: `${biedKaartDims.heightPx + (desktopBiedMaten.isCompactDesktop ? 4 : 8)}px`,
                          gap: `${biedSuitGapPx}px`,
                        }}
                        className={`flex items-center justify-center flex-nowrap transition-all duration-200 py-0.5 px-1 ${
                          isVergroteBiedHand && !desktopBiedMaten.isCompactDesktop
                            ? 'min-h-[clamp(152px,24vh,288px)]'
                            : ''
                        }`}
                      >
                        {kleurGroepen.map((groep) => (
                          <div
                            key={groep.kleur}
                            data-suit-group={groep.kleur}
                            className="inline-flex items-center flex-nowrap"
                          >
                            {groep.kaarten.map((k, idx) => (
                              <div
                                key={`${k.kleur}-${k.rang}`}
                                style={idx > 0 ? { marginLeft: `${biedOverlapPx}px` } : undefined}
                                className="inline-flex"
                              >
                                <CardComponent
                                  kaart={k}
                                  size={isVergroteBiedHand ? 'lg' : 'md'}
                                  customDimensions={biedKaartDims}
                                />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* Fase 3: Eindscherm & Scoretelling + Rolbewust Rechterpaneel */}
        {toonResultaatScherm && effectiefFinalContract && (() => {
          const resultaatClaimStatus = claimMelding?.isGoedgekeurd
            ? {
                isGoedgekeurd: true,
                toelichting: formatClaimToelichting(
                  claimMelding,
                  claimMelding.resterendeSlagen ?? berekenResterendeSlagen(slagenStand),
                  taal
                ).replace(/\s*\((?:WBF\s+)?Law\s+[^)]+\)/gi, ''),
              }
            : null;
          const resultaatSlagen = postGameAnalyseModel?.slagen ?? voltooideSlagenRef.current;

          return (
            <div className={responsiveLayout.isMobielOfTablet ? 'h-full min-h-0 flex flex-col' : 'space-y-4'}>
              {responsiveLayout.isMobielOfTablet ? (
                (() => {
                  const eindScore = calculateScore(
                    effectiefFinalContract,
                    slagenVoorLeider,
                    vulnerability
                  );
                  const benodigdeSlagen = effectiefFinalContract.level + 6;
                  const verschilSlagen = slagenVoorLeider - benodigdeSlagen;
                  const leiderNaam = formatWindrichting(
                    effectiefFinalContract.declarer,
                    taal,
                    { volledig: true }
                  );
                  return (
                    <>
                      <PlayTable
                        huidigeSlag={[]}
                        handSpeler={deal.south}
                        aanDeBeurt={actieveSpeler}
                        onSpeelKaart={() => {}}
                        troef={veilingStatus.troef}
                        alleHanden={{
                          Noord: deal.north,
                          Oost: deal.east,
                          Zuid: deal.south,
                          West: deal.west,
                        }}
                        deal={deal}
                        slagenStand={slagenStand}
                        contract={veilingStatus.contractString}
                        leider={veilingStatus.status.contract?.leider}
                        dummy={
                          veilingStatus.status.contract?.dummy ??
                          (veilingStatus.status.contract?.leider
                            ? PARTNER_NL[veilingStatus.status.contract.leider]
                            : undefined)
                        }
                        isDummyOpen={true}
                        isMensAanDeBeurt={false}
                        mensPositie={mensPositie}
                        toonDds={false}
                        alleHandenOpen={true}
                        boardNumber={boardNumber}
                        vulnerability={vulnerability}
                        spelerLijnBadge={spelerLijnBadge}
                        isMobielOfTablet={true}
                        renderedInsideGameTable={true}
                        containerBreedtePx={responsiveLayout.width}
                        containerHoogtePx={responsiveLayout.height}
                        kaartWeergaveModus={preferences.kaartWeergaveModus ?? 'gespreid'}
                        onToggleKaartWeergaveModus={() =>
                          handleSavePreferences({
                            ...preferences,
                            kaartWeergaveModus:
                              preferences.kaartWeergaveModus === 'overlappend'
                                ? 'gespreid'
                                : 'overlappend',
                          })
                        }
                        eindscoreOverlayContent={
                          <div className="space-y-2 text-center w-full tabular-nums">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                {t('scoreScreen.einduitslagBadge')}
                              </span>
                              {resultaatClaimStatus && (
                                <span
                                  data-testid="scorescreen-claim-status"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"
                                >
                                  <Flag className="w-2.5 h-2.5" />
                                  <span>{t('scoreScreen.claimGeaccepteerdBadge')}</span>
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">
                              {veilingStatus.contractString} ({leiderNaam}) · {slagenVoorLeider} / {benodigdeSlagen}
                            </div>
                            <div className="flex items-center justify-center gap-3 text-xs font-mono">
                              <span
                                className={`font-black text-base ${
                                  verschilSlagen >= 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {eindScore.score >= 0 ? `+${eindScore.score}` : eindScore.score}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {t('speeltafel.paarNZ')}: {eindScore.nsScore >= 0 ? `+${eindScore.nsScore}` : eindScore.nsScore} · {t('speeltafel.paarOW')}: {eindScore.ewScore >= 0 ? `+${eindScore.ewScore}` : eindScore.ewScore}
                              </span>
                            </div>
                            {challengeContext && (
                              <ChallengeCompactOverlayHint
                                submitStatus={challengeContext.submitStatus}
                                serverScoreNs={challengeContext.serverScoreNs}
                                fieldSize={challengeContext.fieldSize}
                                standings={challengeContext.standings}
                              />
                            )}
                            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                              <button
                                type="button"
                                data-testid="eindscore-volgend-spel-btn"
                                onClick={eindscorePrimaireActie}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 font-semibold text-xs cursor-pointer shadow-2xs transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>
                                  {eindscorePrimaireLabel ??
                                    (isSpelerProfiel
                                      ? t('scoreScreen.nieuwSpelKort')
                                      : t('speeltafel.volgendSpelKnop'))}
                                </span>
                              </button>
                              {eindscoreNieuweDealActie && (
                                <button
                                  type="button"
                                  data-testid="eindscore-nieuwe-deal-btn"
                                  onClick={eindscoreNieuweDealActie}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-semibold text-xs cursor-pointer transition-colors"
                                >
                                  <span>{t('speeltafel.pbnReeksNieuweDealKnop')}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                data-testid="eindscore-analyse-dds-btn"
                                onClick={handleOpenAnalyseVanafResultaat}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer shadow-xs transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>
                                  {isSpelerProfiel
                                    ? t('scoreScreen.analyseKnop')
                                    : t('speeltafel.analyseEnDdsKnop')}
                                </span>
                              </button>
                              <button
                                type="button"
                                data-testid="eindscore-scoreverloop-drawer-btn"
                                onClick={() => setIsScoreverloopDrawerOpen(true)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-semibold text-xs cursor-pointer shadow-2xs transition-colors border ${
                                  challengeContext
                                    ? 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-700'
                                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {challengeContext ? (
                                  <Trophy className="w-3.5 h-3.5 text-[#8A6D14] dark:text-amber-300" />
                                ) : (
                                  <BarChart3 className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {challengeContext
                                    ? t('challenge.tussenstandKnop')
                                    : isSpelerProfiel
                                      ? t('scoreScreen.slagenoverzichtTitel')
                                      : t('speeltafel.detailsEnScoreverloop')}
                                </span>
                              </button>
                            </div>
                          </div>
                        }
                      />
                      <ResponsiveDrawer
                        isOpen={isScoreverloopDrawerOpen}
                        onClose={() => setIsScoreverloopDrawerOpen(false)}
                        titel={
                          challengeContext
                            ? t('challenge.resultaatTitel')
                            : isSpelerProfiel
                              ? t('scoreScreen.slagenoverzichtTitel')
                              : t('speeltafel.detailsEnScoreverloop')
                        }
                        maxWidthClass="max-w-2xl"
                        testId="scoreverloop-drawer"
                      >
                        <div className="space-y-4">
                          <ScoreScreen
                            contract={effectiefFinalContract}
                            tricksMade={slagenVoorLeider}
                            vulnerability={vulnerability}
                            boardNumber={boardNumber}
                            claimStatus={resultaatClaimStatus}
                            isSpelerProfiel={isSpelerProfiel}
                            onNieuwSpel={eindscorePrimaireActie}
                            volgendSpelLabel={eindscorePrimaireLabel}
                            onNieuweDeal={eindscoreNieuweDealActie}
                            onBekijkAnalyse={
                              onBekijkAnalyse ? handleOpenAnalyseVanafResultaat : undefined
                            }
                            onTerugNaarToernooi={kanTerugNaarToernooi ? onTerugNaarToernooi : undefined}
                            isToernooiModus={kanTerugNaarToernooi}
                            isClubzitting={Boolean(clubavondContext)}
                            spelerLijn={
                              clubavondContext?.richting ??
                              (mensPositie === 'Oost' || mensPositie === 'West' ? 'EW' : 'NS')
                            }
                            onBekijkLaatsteSlag={
                              !isSpelerProfiel && !isClaimVoltooid && getoondeSlag.length === 4
                                ? () => {
                                    setIsScoreverloopDrawerOpen(false);
                                    setIsResultaatGeopend(false);
                                  }
                                : undefined
                            }
                          />
                          {clubavondContext && (() => {
                            let scoreNsEigen = 0;
                            try {
                              scoreNsEigen = calculateScore(
                                effectiefFinalContract,
                                slagenVoorLeider,
                                vulnerability
                              ).nsScore;
                            } catch {
                              scoreNsEigen = 0;
                            }
                            const declLetter = effectiefFinalContract.declarer
                              ? (effectiefFinalContract.declarer[0].toUpperCase() as
                                  | 'N'
                                  | 'S'
                                  | 'E'
                                  | 'W')
                              : undefined;
                            const suitCodeMap: Record<BodKleur, string> = {
                              clubs: 'C',
                              diamonds: 'D',
                              hearts: 'H',
                              spades: 'S',
                              notrump: 'NT',
                            };
                            const canonContract = `${effectiefFinalContract.level}${suitCodeMap[effectiefFinalContract.suit]}${
                              effectiefFinalContract.isRedouble
                                ? 'XX'
                                : effectiefFinalContract.isDouble
                                  ? 'X'
                                  : ''
                            }`;
                            return (
                              <ClubavondVergelijkingKaart
                                referentie={maakClubavondReferentie(clubavondContext)}
                                eigenResultaat={{
                                  contract: canonContract,
                                  declarer: declLetter,
                                  tricksMade: slagenVoorLeider,
                                  scoreNs: scoreNsEigen,
                                }}
                                testId="speeltafel-clubavond-vergelijking-mobiel"
                              />
                            );
                          })()}
                          {challengeContext && (
                            <ChallengeStandingsCard
                              challengeId={challengeContext.challengeId}
                              boardNo={challengeContext.boardNo}
                              playerId={challengeContext.playerId}
                              submitStatus={challengeContext.submitStatus}
                              serverScoreNs={challengeContext.serverScoreNs}
                              submitErrorCode={challengeContext.submitErrorCode}
                              submitErrorMessage={challengeContext.submitErrorMessage}
                              standings={challengeContext.standings}
                              fieldSize={challengeContext.fieldSize}
                              standingsLoading={challengeContext.standingsLoading}
                              standingsErrorCode={challengeContext.standingsErrorCode}
                              standingsErrorMessage={challengeContext.standingsErrorMessage}
                              onRetrySubmit={challengeContext.onRetrySubmit}
                              onRefreshStandings={challengeContext.onRefreshStandings}
                              onNextBoard={challengeContext.onNextBoard}
                              nextBoardLoading={challengeContext.nextBoardLoading}
                              nextBoardErrorCode={challengeContext.nextBoardErrorCode}
                              nextBoardErrorMessage={challengeContext.nextBoardErrorMessage}
                              onExitChallenge={challengeContext.onExitChallenge}
                            />
                          )}
                          {isSpelerProfiel ? (
                            <ResultaatSlagenOverzicht
                              slagen={resultaatSlagen}
                              kaartSet={preferences.kaartSet}
                            />
                          ) : (
                            <AnalyseSidebar
                              game={postGameAnalyseModel}
                              biddingTraces={postGameAnalyseModel?.biddingTraces}
                              cardPlayTraces={cardPlayTracing.traces}
                              mode={preferences.analyseModus ?? 'speler'}
                              onToggleMode={(newMode) =>
                                handleSavePreferences({ ...preferences, analyseModus: newMode })
                              }
                              kaartSet={preferences.kaartSet}
                              signalSystem={preferences.signalSystem ?? 'STANDARD_HIGH_LOW'}
                            />
                          )}
                        </div>
                      </ResponsiveDrawer>
                    </>
                  );
                })()
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-5 items-start">
                  <div className="min-w-0 space-y-4">
                    <ScoreScreen
                      contract={effectiefFinalContract}
                      tricksMade={slagenVoorLeider}
                      vulnerability={vulnerability}
                      boardNumber={boardNumber}
                      claimStatus={resultaatClaimStatus}
                      isSpelerProfiel={isSpelerProfiel}
                      onNieuwSpel={eindscorePrimaireActie}
                      volgendSpelLabel={eindscorePrimaireLabel}
                      onNieuweDeal={eindscoreNieuweDealActie}
                      onBekijkAnalyse={onBekijkAnalyse ? handleOpenAnalyseVanafResultaat : undefined}
                      onTerugNaarToernooi={kanTerugNaarToernooi ? onTerugNaarToernooi : undefined}
                      isToernooiModus={kanTerugNaarToernooi}
                      isClubzitting={Boolean(clubavondContext)}
                      spelerLijn={
                        clubavondContext?.richting ??
                        (mensPositie === 'Oost' || mensPositie === 'West' ? 'EW' : 'NS')
                      }
                      onBekijkLaatsteSlag={
                        !isSpelerProfiel && !isClaimVoltooid && getoondeSlag.length === 4
                          ? () => setIsResultaatGeopend(false)
                          : undefined
                      }
                    />
                    {clubavondContext && (() => {
                      let scoreNsEigen = 0;
                      try {
                        scoreNsEigen = calculateScore(
                          effectiefFinalContract,
                          slagenVoorLeider,
                          vulnerability
                        ).nsScore;
                      } catch {
                        scoreNsEigen = 0;
                      }
                      const declLetter = effectiefFinalContract.declarer
                        ? (effectiefFinalContract.declarer[0].toUpperCase() as
                            | 'N'
                            | 'S'
                            | 'E'
                            | 'W')
                        : undefined;
                      const suitCodeMap: Record<BodKleur, string> = {
                        clubs: 'C',
                        diamonds: 'D',
                        hearts: 'H',
                        spades: 'S',
                        notrump: 'NT',
                      };
                      const canonContract = `${effectiefFinalContract.level}${suitCodeMap[effectiefFinalContract.suit]}${
                        effectiefFinalContract.isRedouble
                          ? 'XX'
                          : effectiefFinalContract.isDouble
                            ? 'X'
                            : ''
                      }`;
                      return (
                        <ClubavondVergelijkingKaart
                          referentie={maakClubavondReferentie(clubavondContext)}
                          eigenResultaat={{
                            contract: canonContract,
                            declarer: declLetter,
                            tricksMade: slagenVoorLeider,
                            scoreNs: scoreNsEigen,
                          }}
                          testId="speeltafel-clubavond-vergelijking"
                        />
                      );
                    })()}
                    {challengeContext && (
                      <ChallengeStandingsCard
                        challengeId={challengeContext.challengeId}
                        boardNo={challengeContext.boardNo}
                        playerId={challengeContext.playerId}
                        submitStatus={challengeContext.submitStatus}
                        serverScoreNs={challengeContext.serverScoreNs}
                        submitErrorCode={challengeContext.submitErrorCode}
                        submitErrorMessage={challengeContext.submitErrorMessage}
                        standings={challengeContext.standings}
                        fieldSize={challengeContext.fieldSize}
                        standingsLoading={challengeContext.standingsLoading}
                        standingsErrorCode={challengeContext.standingsErrorCode}
                        standingsErrorMessage={challengeContext.standingsErrorMessage}
                        onRetrySubmit={challengeContext.onRetrySubmit}
                        onRefreshStandings={challengeContext.onRefreshStandings}
                        onNextBoard={challengeContext.onNextBoard}
                        nextBoardLoading={challengeContext.nextBoardLoading}
                        nextBoardErrorCode={challengeContext.nextBoardErrorCode}
                        nextBoardErrorMessage={challengeContext.nextBoardErrorMessage}
                        onExitChallenge={challengeContext.onExitChallenge}
                      />
                    )}
                  </div>
                  <div className="w-full">
                    {isSpelerProfiel ? (
                      <ResultaatSlagenOverzicht
                        slagen={resultaatSlagen}
                        kaartSet={preferences.kaartSet}
                      />
                    ) : (
                      <AnalyseSidebar
                        game={postGameAnalyseModel}
                        biddingTraces={postGameAnalyseModel?.biddingTraces}
                        cardPlayTraces={cardPlayTracing.traces}
                        mode={preferences.analyseModus ?? 'speler'}
                        onToggleMode={(newMode) =>
                          handleSavePreferences({ ...preferences, analyseModus: newMode })
                        }
                        kaartSet={preferences.kaartSet}
                        signalSystem={preferences.signalSystem ?? 'STANDARD_HIGH_LOW'}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Fase 2: Slagenspel (PlayTable) + Optionele niet-blokkerende Robot-Claim Dock */}
        {!toonResultaatScherm &&
          !veilingStatus.isRondgepast &&
          veilingStatus.status.fase === 'playing' && (
          <div className={responsiveLayout.isMobielOfTablet ? 'h-full min-h-0 w-full min-w-0 flex flex-col gap-1.5' : 'space-y-3 w-full min-w-0'}>
            <div
              data-testid="speeltafel-stage-wrapper"
              className={responsiveLayout.isMobielOfTablet ? 'relative flex-1 min-h-0 w-full min-w-0 flex flex-col' : 'relative w-full min-w-0'}
            >
              {actieveSpeelHint && (
                <div
                  data-testid="learning-play-hint-card"
                  className={`${
                    responsiveLayout.isMobielOfTablet
                      ? 'absolute inset-x-2 top-1/2 -translate-y-1/2 z-30 max-h-[75%] overflow-y-auto p-3.5 flex flex-wrap items-center justify-between gap-3'
                      : 'absolute right-3 top-14 z-30 w-[min(360px,calc(100%-24px))] max-w-sm p-3.5 space-y-2.5'
                  } rounded-xl bg-white/95 dark:bg-indigo-950/95 backdrop-blur-xs text-slate-900 dark:text-indigo-50 border-2 border-[#1E5631] dark:border-indigo-400 shadow-2xl`}
                >
                  <div className="flex items-start justify-between gap-2.5 w-full">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-base shadow-sm shrink-0">
                        {actieveSpeelHint.kaartLabel}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E5631] dark:text-indigo-200 leading-tight">
                          {t('speeltafel.aanbevolenSpeelkaart', { rol: actieveSpeelHint.rolLabel })}
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {actieveSpeelHint.tactischeToelichting}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="learning-close-play-hint-btn"
                      onClick={() => setIsHintOpen(false)}
                      title={t('speeltafel.sluit')}
                      aria-label={t('speeltafel.sluit')}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-indigo-900 dark:hover:bg-indigo-800 dark:text-indigo-200 border border-slate-300 dark:border-indigo-700 cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      data-testid="learning-apply-play-hint-btn"
                      onClick={() => handleSpeelKaart(actieveSpeelHint.aanbevolenKaart)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-xs rounded-lg shadow-sm cursor-pointer transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('speeltafel.speelSuggestie', { label: actieveSpeelHint.kaartLabel })}</span>
                    </button>
                  </div>
                </div>
              )}

              <PlayTable
                huidigeSlag={getoondeSlag}
                handSpeler={handen[actieveSpeler]}
                aanDeBeurt={actieveSpeler}
                onSpeelKaart={handleSpeelKaart}
                troef={veilingStatus.troef}
                alleHanden={handen}
                deal={deal}
                slagenStand={slagenStand}
                contract={veilingStatus.contractString}
                contractKort={tafelContractKort}
                leider={veilingStatus.status.contract?.leider}
                dummy={veilingStatus.status.contract?.dummy ?? (veilingStatus.status.contract?.leider ? PARTNER_NL[veilingStatus.status.contract.leider] : undefined)}
                isMensAanDeBeurt={isMensAanDeBeurt && !actieveRobotClaim && !isSpelVoltooid}
                mensPositie={mensPositie}
                legaleKaarten={mensSpelerRef.current?.actieveLegaleKaarten}
                onVolgendeSlag={isSpelVoltooid ? undefined : handleVolgendeSlag}
                trickDelayMs={actueleTrickDelay}
                onTrickDelayChange={(ms) => setActueleTrickDelay(ms)}
                slagDelayModus={preferences.slagDelayModus}
                onSlagDelayModusChange={(modus) => handleSavePreferences({ ...preferences, slagDelayModus: modus })}
                toonDds={false}
                onClaimClick={() => setIsClaimModalOpen(true)}
                alleHandenOpen={Boolean(actieveRobotClaim)}
                isLaatsteSlagVoltooid={isSpelVoltooid && getoondeSlag.length === 4}
                onBekijkResultaat={
                  isSpelVoltooid && getoondeSlag.length === 4
                    ? () => setIsResultaatGeopend(true)
                    : undefined
                }
                hintedKaart={actieveSpeelHint?.aanbevolenKaart ?? null}
                boardNumber={boardNumber}
                vulnerability={vulnerability}
                onResetSpelNummer={!isToernooiModus ? handleResetSpelNummer : undefined}
                spelerLijnBadge={spelerLijnBadge}
                onOpenBiedverloop={() => setIsBiedverloopHudOpen(true)}
                vorigeSlag={laatsteSlag}
                renderedInsideGameTable={true}
                extraOnderRuimtePx={actieveRobotClaim ? 96 : 0}
                isMobielOfTablet={responsiveLayout.isMobielOfTablet}
                containerBreedtePx={responsiveLayout.width}
                containerHoogtePx={responsiveLayout.height}
                kaartWeergaveModus={preferences.kaartWeergaveModus ?? 'gespreid'}
                onToggleKaartWeergaveModus={() =>
                  handleSavePreferences({
                    ...preferences,
                    kaartWeergaveModus:
                      preferences.kaartWeergaveModus === 'overlappend'
                        ? 'gespreid'
                        : 'overlappend',
                  })
                }
              />
            </div>

            {actieveRobotClaim && (
              <div
                data-testid="robot-claim-banner"
                data-claim-layout="dock"
                data-viewport-pinned={responsiveLayout.isMobielOfTablet ? 'flex' : 'sticky'}
                role="region"
                aria-label={t('claim.robotClaimTitel', {
                  speler: formatWindrichting(
                    robotClaimWeergaveSpeler ?? actieveRobotClaim.claimendeSpeler,
                    taal,
                    { volledig: true }
                  ),
                  aantal: actieveRobotClaim.geclaimdeSlagen,
                })}
                className={`shrink-0 w-full rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 border-2 border-emerald-500/75 dark:border-emerald-400/75 flex flex-col lg:flex-row lg:items-center lg:justify-between ${
                  responsiveLayout.isMobielOfTablet
                    ? responsiveLayout.isCompactLandscape
                      ? 'px-2.5 py-1.5 gap-1.5 shadow-lg'
                      : 'px-3 py-2 gap-2 shadow-lg'
                    : 'sticky bottom-2 z-30 px-4 py-2.5 gap-2.5 shadow-xl backdrop-blur-sm'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <div className="inline-flex items-center gap-1.5 min-w-0">
                      <Flag className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <h4 className="font-bold text-xs sm:text-sm tracking-tight text-slate-900 dark:text-white">
                        {t('claim.robotClaimTitel', {
                          speler: formatWindrichting(
                            robotClaimWeergaveSpeler ?? actieveRobotClaim.claimendeSpeler,
                            taal,
                            { volledig: true }
                          ),
                          aantal: actieveRobotClaim.geclaimdeSlagen,
                        })}
                      </h4>
                    </div>
                    <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {t('claim.eindstandPreview', {
                        nz:
                          actieveRobotClaim.claimendeSpeler === 'north' ||
                          actieveRobotClaim.claimendeSpeler === 'south'
                            ? slagenStand.nz + actieveRobotClaim.geclaimdeSlagen
                            : slagenStand.nz,
                        ow:
                          actieveRobotClaim.claimendeSpeler === 'east' ||
                          actieveRobotClaim.claimendeSpeler === 'west'
                            ? slagenStand.ow + actieveRobotClaim.geclaimdeSlagen
                            : slagenStand.ow,
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                    {t(
                      actieveRobotClaim.redenCode === 'top_winners_trump_control'
                        ? 'claim.uitlegMetTroef'
                        : 'claim.uitlegZonderTroef',
                      {
                        speler: formatWindrichting(
                          robotClaimWeergaveSpeler ?? actieveRobotClaim.claimendeSpeler,
                          taal,
                          { volledig: true }
                        ),
                        aantal: actieveRobotClaim.geclaimdeSlagen,
                        kaarten: (actieveRobotClaim.topKaarten ?? [])
                          .map((kaart) => formatKaart(kaart, taal))
                          .join(', '),
                      }
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="weiger-robot-claim-btn"
                    onClick={handleWeigerRobotClaim}
                    className="px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-semibold rounded-xl text-xs cursor-pointer shadow-2xs transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                  >
                    {t('claim.weigerKnop')}
                  </button>
                  <button
                    type="button"
                    data-testid="accepteer-robot-claim-btn"
                    onClick={handleAccepteerRobotClaim}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs cursor-pointer shadow-xs transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    {t('claim.accepteerKnop')}
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* Claim Adjudication Toast Banner (verborgen op resultaatscherm bij geaccepteerde claim; daar geïntegreerd in kopblok) */}
        {claimMelding && !(toonResultaatScherm && claimMelding.isGoedgekeurd) && (
          <div
            data-testid="claim-adjudication-banner"
            className={`${
              responsiveLayout.isMobielOfTablet
                ? 'absolute top-2 inset-x-2 z-30 shadow-xl'
                : 'shadow-md'
            } p-4 rounded-xl border flex items-center justify-between gap-3 text-xs animate-in fade-in transition-colors ${
              claimMelding.isGoedgekeurd
                ? 'bg-emerald-50 dark:bg-emerald-950/90 text-emerald-950 dark:text-emerald-100 border-emerald-300 dark:border-emerald-700'
                : 'bg-amber-50 dark:bg-amber-950/90 text-amber-950 dark:text-amber-100 border-amber-300 dark:border-amber-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Flag className={`w-5 h-5 shrink-0 ${claimMelding.isGoedgekeurd ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`} />
              <div>
                <strong className="block text-sm font-bold">
                  {claimMelding.isGoedgekeurd
                    ? t('speeltafel.claimGoedgekeurd')
                    : t('speeltafel.claimAfgewezen')}
                </strong>
                <span>
                  {formatClaimToelichting(
                    claimMelding,
                    claimMelding.resterendeSlagen ?? berekenResterendeSlagen(slagenStand),
                    taal
                  ).replace(/\s*\((?:WBF\s+)?Law\s+[^)]+\)/gi, '')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setClaimMelding(null)}
              className="px-3 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shadow-2xs"
            >
              {t('speeltafel.sluit')}
            </button>
          </div>
        )}

      {/* Claim Modal Dialog */}
      <ClaimModal
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        resterendeSlagenAantal={berekenResterendeSlagen(slagenStand)}
        onSubmitClaim={handleUserSubmitClaim}
        claimendeSpelerNaam={
          mensPositie === 'Zuid'
            ? t('claimModal.standaardClaimer')
            : `${formatWindrichting(SPELER_NL_TO_EN[mensPositie], taal, { volledig: true })} (${taal === 'en' ? 'You' : taal === 'fr' ? 'Vous' : 'Jij'})`
        }
        contract={veilingStatus.contractString}
      />

      {/* Rondgepast Status */}
      {veilingStatus.isRondgepast && (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-xs">
          <div className="inline-block px-3 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-xs font-semibold uppercase tracking-wider">
            {t('speeltafel.rondgepastBadge')}
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t('speeltafel.rondgepastTitel')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {t('speeltafel.rondgepastUitleg')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleNieuwSpel}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs transition-colors"
            >
              {t('speeltafel.deelNieuwSpel')}
            </button>
            {onBekijkAnalyse && (
              <button
                type="button"
                data-testid="bekijk-analyse-rondgepast-btn"
                onClick={handleOpenAnalyseVanafResultaat}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white dark:border-slate-700 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs transition-colors"
              >
                <Eye className="w-4 h-4 text-[#1E5631] dark:text-emerald-400" />
                <span>{t('speeltafel.bekijkAnalyse')}</span>
              </button>
            )}
          </div>
          {challengeContext && (
            <div className="max-w-xl mx-auto text-left pt-2">
              <ChallengeStandingsCard
                challengeId={challengeContext.challengeId}
                boardNo={challengeContext.boardNo}
                playerId={challengeContext.playerId}
                submitStatus="passed_out"
                serverScoreNs={null}
                submitErrorCode={null}
                standings={challengeContext.standings}
                fieldSize={challengeContext.fieldSize}
                standingsLoading={challengeContext.standingsLoading}
                standingsErrorCode={challengeContext.standingsErrorCode}
                standingsErrorMessage={challengeContext.standingsErrorMessage}
                onRetrySubmit={challengeContext.onRetrySubmit}
                onRefreshStandings={challengeContext.onRefreshStandings}
                onNextBoard={challengeContext.onNextBoard}
                nextBoardLoading={challengeContext.nextBoardLoading}
                nextBoardErrorCode={challengeContext.nextBoardErrorCode}
                nextBoardErrorMessage={challengeContext.nextBoardErrorMessage}
                onExitChallenge={challengeContext.onExitChallenge}
              />
            </div>
          )}
        </div>
      )}

      {/* Biedverloop HUD modal tijdens afspel (PlayTable) */}
      {isBiedverloopHudOpen && (
        <div
          data-testid="biedverloop-hud-modal"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsBiedverloopHudOpen(false);
            }
          }}
        >
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                {t('speeltafel.biedverloopEnTraces')}
              </h3>
              <button
                type="button"
                onClick={() => setIsBiedverloopHudOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title={t('algemeen.sluiten')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <BiddingHistory
              biedingen={biedingen}
              gever={gever}
              isCompact={false}
              mensPositie={mensPositie}
              isSpelVoltooid={isSpelVoltooid}
              isAnalyseTafel={false}
              wedstrijdregels={isWedstrijdregels}
              tegenstandersSysteemNaam={actieveTegenstandersSysteemNaam}
              eigenSysteemNaam={actieveEigenSysteemNaam}
            />
          </div>
        </div>
      )}

      {/* Developer Bied- & Speelplan Trace Paneel (alleen zichtbaar wanneer zowel Developer-modus als Developer Trace aan staan; nooit in Speler-profiel) */}
      {isDeveloperTraceZichtbaar && (
        <BiddingTracePanel
          enabled={isTracePanelOpen}
          panelId="gametable-trace-panel"
          trace={activeDevTrace}
          bids={biedingen}
          selectedIndex={activeDevTraceIndex}
          onSelectBidIndex={(idx) => setDevTraceIndex(idx)}
          speelplan={speelplanOverzicht}
          isSpelVoltooid={isSpelVoltooid}
          mensPositie={mensPositie}
        />
      )}
      </div>
    </div>
  );
}
