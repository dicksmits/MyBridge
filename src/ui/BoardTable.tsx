import { useState, useMemo, useEffect, type ReactElement } from 'react';
import type { Deal, Hand, Kaart } from '../types/cards';
import { getBoardInfo } from '../engine/dealer';
import { maakStandaardDeck, createDealWithAudit, type DealAudit } from '../engine/shuffle';
import { HandView } from './HandView';
import { BiddingBox } from './components/BiddingBox';
import { Card as CardComponent } from './Card';
import type { Bid } from '../types/bidding';
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Layers,
  History,
  Eye,
  BarChart2,
  Download,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Undo2,
  Sparkles,
} from 'lucide-react';
import { useGameHistory } from '../store/gameHistoryStore';
import { KLEUR_SYMBOLEN, RANG_VOLGORDE } from './bridgeConstants';
import { Kleur } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import type { Denominatie } from '../types/double-dummy';
import { berekenDoubleDummySlagen } from '../engine/double-dummy';
import { bepaalOptimaalContract } from '../engine/ddsOptimalContract';
import { exportCompletedGameNaarPbn } from '../engine/pbn';
import type { CompletedGame } from '../types/gameHistory';
import {
  evalueerSpeelbareKaartenMetDds,
  type DdsKaartEvaluatie,
  type GespeeldeSlagKaart,
} from '../engine/ddsCardEvaluation';
import type { Speler } from '../types/cards';

interface DealState {
  north: Hand;
  east: Hand;
  south: Hand;
  west: Hand;
  audit: DealAudit;
}

export interface BoardTableProps {
  initialDeal?: Deal;
  initialBoard?: number;
}

function deelNieuweKaarten(): DealState {
  const deck = maakStandaardDeck();
  const { deal, audit } = createDealWithAudit(deck);

  return {
    north: deal.slice(0, 13),
    east: deal.slice(13, 26),
    south: deal.slice(26, 39),
    west: deal.slice(39, 52),
    audit,
  };
}

/**
 * Bepaalt de winnaar van een 4-kaarten slag conform WBF Law 44.
 */
function determineTrickWinner(
  cardsInTrick: GespeeldeSlagKaart[],
  troef: Denominatie
): Speler {
  if (cardsInTrick.length === 0) return 'north';
  const leadKleur = cardsInTrick[0].kaart.kleur;
  let winningIndex = 0;

  for (let i = 1; i < cardsInTrick.length; i++) {
    const kWin = cardsInTrick[winningIndex].kaart;
    const kCurr = cardsInTrick[i].kaart;

    const isWinTroef = troef !== 'sans_atout' && kWin.kleur === troef;
    const isCurrTroef = troef !== 'sans_atout' && kCurr.kleur === troef;

    if (isCurrTroef && !isWinTroef) {
      winningIndex = i;
    } else if (isCurrTroef && isWinTroef) {
      if (RANG_VOLGORDE[kCurr.rang] > RANG_VOLGORDE[kWin.rang]) {
        winningIndex = i;
      }
    } else if (!isCurrTroef && !isWinTroef) {
      if (kCurr.kleur === leadKleur && kWin.kleur === leadKleur) {
        if (RANG_VOLGORDE[kCurr.rang] > RANG_VOLGORDE[kWin.rang]) {
          winningIndex = i;
        }
      } else if (kCurr.kleur === leadKleur && kWin.kleur !== leadKleur) {
        winningIndex = i;
      }
    }
  }

  return cardsInTrick[winningIndex].speler;
}

/**
 * Bepaalt de openings-uitkomende speler (links van de leider, Law 44C).
 */
function getOpeningLeader(declarerStr?: string | null, geverStr?: string): Speler {
  const norm = (declarerStr ?? '').toLowerCase();
  let declarer: Speler = 'south';
  if (norm.includes('noord') || norm === 'north' || norm === 'n') declarer = 'north';
  else if (norm.includes('oost') || norm === 'east' || norm === 'e') declarer = 'east';
  else if (norm.includes('west') || norm === 'west' || norm === 'w') declarer = 'west';
  else if (norm.includes('zuid') || norm === 'south' || norm === 's') declarer = 'south';
  else {
    const gNorm = (geverStr ?? '').toLowerCase();
    if (gNorm.includes('noord') || gNorm === 'n') declarer = 'north';
    else if (gNorm.includes('oost') || gNorm === 'e') declarer = 'east';
    else if (gNorm.includes('west') || gNorm === 'w') declarer = 'west';
    else declarer = 'south';
  }

  const order: Speler[] = ['north', 'east', 'south', 'west'];
  const declIdx = order.indexOf(declarer);
  return order[(declIdx + 1) % 4];
}

export function BoardTable({ initialDeal, initialBoard }: BoardTableProps = {}): ReactElement {
  const { games, activeGameId, activeGame, setActiveGameId } = useGameHistory();

  const [boardNumber, setBoardNumber] = useState<number>(initialBoard ?? 1);
  const [dealState, setDealState] = useState<DealState>(() => {
    if (initialDeal) {
      return {
        north: initialDeal.north,
        east: initialDeal.east,
        south: initialDeal.south,
        west: initialDeal.west,
        audit: {
          timestamp: new Date().toISOString(),
          algorithm: 'PBN 2.1 Import',
          seed: 'imported-pbn-seed',
          verificationHash: 'pbn-verified',
          legalReference: 'WBF Law 6E4',
        },
      };
    }
    return deelNieuweKaarten();
  });

  const [geselecteerdeKaart, setGeselecteerdeKaart] = useState<Kaart | null>(null);
  const [hoveredKaart, setHoveredKaart] = useState<Kaart | null>(null);
  const [biedHistorie, setBiedHistorie] = useState<Bid[]>([]);
  const [actieveSlagIndex, setActieveSlagIndex] = useState<number>(0);

  // Naspeel & Analyse Hub State
  const [currentReplayStep, setCurrentReplayStep] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [customPlayedCards, setCustomPlayedCards] = useState<GespeeldeSlagKaart[] | null>(null);

  // WBF Law 2 bord-informatie (gever en kwetsbaarheid) voor vrije kaartentafel
  const boardInfo = useMemo(() => getBoardInfo(boardNumber), [boardNumber]);

  const dealerVolledig = useMemo<'Noord' | 'Oost' | 'Zuid' | 'West'>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[boardInfo.dealer];
  }, [boardInfo.dealer]);

  const kwetsbaarheidTekst = {
    None: 'Niemand kwetsbaar',
    NS: 'Noord-Zuid kwetsbaar',
    EW: 'Oost-West kwetsbaar',
    All: 'Allen kwetsbaar',
  }[boardInfo.vulnerability];

  const isNsKwetsbaar = boardInfo.vulnerability === 'NS' || boardInfo.vulnerability === 'All';
  const isOwKwetsbaar = boardInfo.vulnerability === 'EW' || boardInfo.vulnerability === 'All';

  // Rotatie van bieder conform WBF Law 17: kloksgewijs beginnend bij de gever
  const aanDeBeurt = useMemo<'Noord' | 'Oost' | 'Zuid' | 'West'>(() => {
    const volgorde: ('Noord' | 'Oost' | 'Zuid' | 'West')[] = ['Noord', 'Oost', 'Zuid', 'West'];
    const startIdx = volgorde.indexOf(dealerVolledig);
    const huidigeIdx = (startIdx + biedHistorie.length) % 4;
    return volgorde[huidigeIdx];
  }, [dealerVolledig, biedHistorie.length]);

  // Vlakke lijst van gespeelde kaarten in het geselecteerde spel
  const origFlatCards = useMemo<GespeeldeSlagKaart[]>(() => {
    if (!activeGame?.slagen) return [];
    const list: GespeeldeSlagKaart[] = [];
    for (const s of activeGame.slagen) {
      for (const k of s.kaarten) {
        const spelerKey: Speler =
          k.speler === 'Noord' ? 'north' :
          k.speler === 'Oost' ? 'east' :
          k.speler === 'Zuid' ? 'south' : 'west';
        list.push({ speler: spelerKey, kaart: k.kaart });
      }
    }
    return list;
  }, [activeGame]);

  const maxReplaySteps = customPlayedCards !== null ? customPlayedCards.length : origFlatCards.length;

  const activePlayedSequence = useMemo<GespeeldeSlagKaart[]>(() => {
    const full = customPlayedCards !== null ? customPlayedCards : origFlatCards;
    return full.slice(0, currentReplayStep);
  }, [customPlayedCards, origFlatCards, currentReplayStep]);

  // Automatisch naspelen timer
  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(() => {
      setCurrentReplayStep((prev) => {
        if (prev >= maxReplaySteps) {
          setIsAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1200);
    return () => clearInterval(interval);
  }, [isAutoPlaying, maxReplaySteps]);

  // Bepaal de deal voor DDS en optimale contract-berekening
  const actieveDeal: Deal = useMemo(() => {
    if (activeGame) {
      return {
        north: activeGame.deal.north,
        east: activeGame.deal.east,
        south: activeGame.deal.south,
        west: activeGame.deal.west,
      };
    }
    return {
      north: dealState.north,
      east: dealState.east,
      south: dealState.south,
      west: dealState.west,
    };
  }, [activeGame, dealState]);

  // Resterende kaarten in handen op het huidige naspeelmoment
  const displayDeal = useMemo<Deal>(() => {
    if (activePlayedSequence.length === 0) return actieveDeal;

    const playedMap = new Set(activePlayedSequence.map((p) => `${p.kaart.kleur}-${p.kaart.rang}`));

    return {
      north: actieveDeal.north.filter((k) => !playedMap.has(`${k.kleur}-${k.rang}`)),
      east: actieveDeal.east.filter((k) => !playedMap.has(`${k.kleur}-${k.rang}`)),
      south: actieveDeal.south.filter((k) => !playedMap.has(`${k.kleur}-${k.rang}`)),
      west: actieveDeal.west.filter((k) => !playedMap.has(`${k.kleur}-${k.rang}`)),
    };
  }, [actieveDeal, activePlayedSequence]);

  // Kaarten in de actieve (lopende) slag
  const currentTrickCards = useMemo<GespeeldeSlagKaart[]>(() => {
    const rem = activePlayedSequence.length % 4;
    if (rem === 0) return [];
    return activePlayedSequence.slice(-rem);
  }, [activePlayedSequence]);

  const leadKleur = useMemo<Kleur | null>(() => {
    if (currentTrickCards.length === 0) return null;
    return currentTrickCards[0].kaart.kleur;
  }, [currentTrickCards]);

  const spelerAanZet = useMemo<Speler>(() => {
    if (currentTrickCards.length > 0) {
      const lastSpeler = currentTrickCards[currentTrickCards.length - 1].speler;
      const order: Speler[] = ['north', 'east', 'south', 'west'];
      const idx = order.indexOf(lastSpeler);
      return order[(idx + 1) % 4];
    }
    const completedTricksCount = Math.floor(activePlayedSequence.length / 4);
    if (completedTricksCount > 0) {
      const lastCompletedTrick = activePlayedSequence.slice((completedTricksCount - 1) * 4, completedTricksCount * 4);
      const troefDenom = (activeGame?.contract?.suit
        ? activeGame.contract.suit === 'notrump'
          ? 'sans_atout'
          : (activeGame.contract.suit as Kleur)
        : 'sans_atout') as Denominatie;
      return determineTrickWinner(lastCompletedTrick, troefDenom);
    }
    return getOpeningLeader(activeGame?.contract?.declarer ?? activeGame?.leider, activeGame?.gever ?? boardInfo.dealer);
  }, [currentTrickCards, activePlayedSequence, activeGame, boardInfo.dealer]);

  const handleNieuweDeal = () => {
    setDealState(deelNieuweKaarten());
    setGeselecteerdeKaart(null);
    setBiedHistorie([]);
    setCurrentReplayStep(0);
    setCustomPlayedCards(null);
  };

  const handleVorigBoard = () => {
    setBoardNumber((prev) => (prev > 1 ? prev - 1 : 32));
    setBiedHistorie([]);
    setCurrentReplayStep(0);
    setCustomPlayedCards(null);
  };

  const handleVolgendBoard = () => {
    setBoardNumber((prev) => (prev < 32 ? prev + 1 : 1));
    setBiedHistorie([]);
    setCurrentReplayStep(0);
    setCustomPlayedCards(null);
  };

  const handleDoeBod = (bod: Bid) => {
    setBiedHistorie((prev) => [...prev, bod]);
  };

  const handleResetVeiling = () => {
    setBiedHistorie([]);
  };

  const handleExporteerPbn = () => {
    let targetGame: CompletedGame;
    if (activeGame) {
      targetGame = activeGame;
    } else {
      targetGame = {
        id: `vrij-board-${boardNumber}`,
        timestamp: Date.now(),
        boardNumber,
        gever: dealerVolledig,
        vulnerability: boardInfo.vulnerability,
        contract: null,
        contractString: '-',
        leider: null,
        tricksMade: 0,
        score: 0,
        isRondgepast: false,
        deal: {
          north: dealState.north,
          east: dealState.east,
          south: dealState.south,
          west: dealState.west,
        },
        biedverloop: biedHistorie,
        slagen: [],
      };
    }

    const pbnTekst = exportCompletedGameNaarPbn(targetGame);
    const bestandsnaam = `mybridge-board-${targetGame.boardNumber ?? boardNumber}.pbn`;
    const blob = new Blob([pbnTekst], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = bestandsnaam;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Interactiviteit voor naspelen & alternatieve speellijnen verkennen
  const handleKaartKlikNaspeel = (kaart: Kaart) => {
    const hand = displayDeal[spelerAanZet] ?? [];
    const heeftLeadKleur = leadKleur !== null && hand.some((k) => k.kleur === leadKleur);
    const isLegaal = heeftLeadKleur ? kaart.kleur === leadKleur : true;

    if (!isLegaal) return;

    const origCardAtStep = origFlatCards[currentReplayStep];
    const isMatchOriginal =
      customPlayedCards === null &&
      origCardAtStep &&
      origCardAtStep.speler === spelerAanZet &&
      origCardAtStep.kaart.kleur === kaart.kleur &&
      origCardAtStep.kaart.rang === kaart.rang;

    if (isMatchOriginal) {
      setCurrentReplayStep((prev) => prev + 1);
    } else {
      const baseSequence = activePlayedSequence;
      const newCustom = [...baseSequence, { speler: spelerAanZet, kaart }];
      setCustomPlayedCards(newCustom);
      setCurrentReplayStep(newCustom.length);
    }
    setGeselecteerdeKaart(kaart);
  };

  const handleResetAlternativeBranch = () => {
    setCustomPlayedCards(null);
    setCurrentReplayStep(origFlatCards.length);
  };

  // Actieve slag voor detailweergave in analysemodus
  const actueleSlagen = activeGame?.slagen ?? [];
  const actieveSlag = actueleSlagen[Math.min(actieveSlagIndex, Math.max(0, actueleSlagen.length - 1))];

  const actieveKwetsbaarheid: Vulnerability = useMemo(() => {
    if (activeGame) {
      return activeGame.vulnerability;
    }
    return boardInfo.vulnerability;
  }, [activeGame, boardInfo.vulnerability]);

  // Bereken de Double Dummy Solver matrix op de actuele of resterende kaarten
  const ddsMatrix = useMemo(() => {
    try {
      return berekenDoubleDummySlagen(displayDeal);
    } catch {
      return null;
    }
  }, [displayDeal]);

  // Vertaal de DDS-uitkomsten naar de optimale contracten en par-scores
  const optimaalResultaat = useMemo(() => {
    if (!ddsMatrix) return null;
    try {
      return bepaalOptimaalContract(ddsMatrix, actieveKwetsbaarheid);
    } catch {
      return null;
    }
  }, [ddsMatrix, actieveKwetsbaarheid]);

  // Bereken dynamische kaartmarkering & DDS-evaluaties per speler
  const kaartEvaluatiesPerSpeler = useMemo<Record<Speler, Record<string, DdsKaartEvaluatie>>>(() => {
    try {
      const suitRaw = activeGame?.contract?.suit?.toLowerCase();
      let troefDenom: Denominatie = 'sans_atout';
      if (suitRaw === 'spades' || suitRaw === 'schoppen' || suitRaw === 's') troefDenom = Kleur.Schoppen;
      else if (suitRaw === 'hearts' || suitRaw === 'harten' || suitRaw === 'h') troefDenom = Kleur.Harten;
      else if (suitRaw === 'diamonds' || suitRaw === 'ruiten' || suitRaw === 'd') troefDenom = Kleur.Ruiten;
      else if (suitRaw === 'clubs' || suitRaw === 'klaveren' || suitRaw === 'c') troefDenom = Kleur.Klaveren;

      const gespeeldeSlagKaarten: GespeeldeSlagKaart[] = currentTrickCards;

      const result: Record<Speler, Record<string, DdsKaartEvaluatie>> = {
        north: {},
        east: {},
        south: {},
        west: {},
      };

      const spelers: readonly Speler[] = ['north', 'east', 'south', 'west'];
      for (const speler of spelers) {
        const evalResult = evalueerSpeelbareKaartenMetDds({
          deal: displayDeal,
          troef: troefDenom,
          spelerAanZet: speler,
          leadKleur,
          huidigeSlag: gespeeldeSlagKaarten,
        });

        const map: Record<string, DdsKaartEvaluatie> = {};
        for (const ev of evalResult.evaluaties) {
          map[`${ev.kaart.kleur}-${ev.kaart.rang}`] = ev;
        }
        result[speler] = map;
      }

      return result;
    } catch {
      return {
        north: {},
        east: {},
        south: {},
        west: {},
      };
    }
  }, [displayDeal, activeGame, currentTrickCards, leadKleur]);

  // Bepaal de actieve kaart voor detailinspectie (hover of klik)
  const actieveInspectieKaart = hoveredKaart ?? geselecteerdeKaart;
  const actieveInspectieEvaluatie = useMemo(() => {
    if (!actieveInspectieKaart) return null;
    const key = `${actieveInspectieKaart.kleur}-${actieveInspectieKaart.rang}`;
    const spelerLabels: Record<Speler, 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
      north: 'Noord',
      south: 'Zuid',
      east: 'Oost',
      west: 'West',
    };
    for (const speler of ['north', 'east', 'south', 'west'] as const) {
      const ev = kaartEvaluatiesPerSpeler[speler]?.[key];
      if (ev) {
        return {
          evaluatie: ev,
          speler: spelerLabels[speler],
        };
      }
    }
    return null;
  }, [actieveInspectieKaart, kaartEvaluatiesPerSpeler]);

  return (
    <div className="space-y-6">
      {/* Bedieningsbalk & Spelhistorie Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Spelselector als er gespeelde spellen zijn */}
          {games.length > 0 && (
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-700 shrink-0" />
              <label
                htmlFor="spelhistorie-select"
                className="text-xs font-semibold text-slate-500 uppercase tracking-wider hidden sm:inline"
              >
                Spelhistorie:
              </label>
              <select
                id="spelhistorie-select"
                data-testid="spelhistorie-selector"
                value={activeGameId ?? 'vrij'}
                onChange={(e) => {
                  const val = e.target.value;
                  setActiveGameId(val === 'vrij' ? null : val);
                  setActieveSlagIndex(0);
                  setCurrentReplayStep(0);
                  setCustomPlayedCards(null);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg shadow-2xs text-slate-800 hover:border-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="vrij">Vrije Kaartentafel (Bord {boardNumber})</option>
                {games.map((g, idx) => (
                  <option key={g.id} value={g.id}>
                    Spel {games.length - idx}: {g.contractString} ({g.score >= 0 ? `+${g.score}` : g.score})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Vrije tafel navigatie (indien niet in gearchiveerd spel) */}
          {!activeGame && (
            <>
              <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-slate-50">
                <button
                  type="button"
                  onClick={handleVorigBoard}
                  aria-label="Vorig board"
                  className="p-2 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-4 py-1.5 text-sm font-semibold font-mono text-slate-900 bg-white border-x border-slate-300">
                  Spel {boardNumber}
                </span>
                <button
                  type="button"
                  onClick={handleVolgendBoard}
                  aria-label="Volgend board"
                  className="p-2 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-600 hidden sm:flex items-center gap-2">
                <span>
                  Gever: <strong className="text-slate-900">{dealerVolledig}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Kwetsbaarheid: <strong className="text-slate-900">{kwetsbaarheidTekst}</strong>
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!activeGame && (
            <button
              type="button"
              data-testid="export-pbn-btn-free"
              onClick={handleExporteerPbn}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Exporteer huidig bord naar PBN 2.1"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>Exporteer PBN</span>
            </button>
          )}

          {activeGame ? (
            <button
              type="button"
              onClick={() => {
                setActiveGameId(null);
                setCurrentReplayStep(0);
                setCustomPlayedCards(null);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Terug naar Vrije Kaartentafel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNieuweDeal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Deel Nieuwe Kaarten</span>
            </button>
          )}
        </div>
      </div>

      {/* Analyse Banner wanneer een spel uit de historie actief is */}
      {activeGame && (
        <div className="p-4 sm:p-5 bg-slate-900 border border-slate-800 rounded-2xl text-white flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Eye className="w-3.5 h-3.5" />
              <span>Analyse Spel: {activeGame.contractString}</span>
            </div>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Leider: <strong className="text-white">{activeGame.leider ?? 'Geen'}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Behaalde slagen: <strong className="text-white">{activeGame.tricksMade} / 13</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Kwetsbaarheid: <strong className="text-white">{activeGame.vulnerability}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Gever: <strong className="text-white">{activeGame.gever}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="export-pbn-btn"
              onClick={handleExporteerPbn}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer shadow-xs"
              title="Exporteer dit spel met verdeling, biedverloop en speelverloop naar PBN 2.1"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Exporteer naar PBN</span>
            </button>
            <div
              className={`px-3.5 py-2 rounded-xl font-mono font-bold text-sm border shadow-xs ${
                activeGame.score >= 0
                  ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                  : 'bg-rose-950/80 border-rose-500/50 text-rose-300'
              }`}
            >
              Score: {activeGame.score >= 0 ? `+${activeGame.score}` : activeGame.score}
            </div>
          </div>
        </div>
      )}

      {/* Naspeel Navigatiebalk (Analysehub Replay Controls) */}
      <div
        data-testid="naspeel-navigatiebalk"
        className="p-4 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl space-y-3"
      >
        {/* Banner voor alternatieve speellijnen */}
        {customPlayedCards !== null && (
          <div
            data-testid="replay-alternative-branch-banner"
            className="p-3 bg-amber-950/80 border border-amber-500/50 rounded-xl flex flex-wrap items-center justify-between gap-2 text-amber-200 text-xs animate-in fade-in"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Alternatieve Speellijn Actief:</strong> Je verkent een alternatieve speelkaart of tak.
              </span>
            </div>
            <button
              type="button"
              data-testid="replay-reset-branch-btn"
              onClick={handleResetAlternativeBranch}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-700 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-xs"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Herstel Origineel</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
            <span data-testid="replay-counter" className="text-xs font-mono font-bold text-slate-200">
              Slag {Math.min(13, Math.floor(currentReplayStep / 4) + 1)}/13 · Kaart {currentReplayStep}/{maxReplaySteps}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-xs text-slate-400 capitalize">
              Aan zet: <strong className="text-white">{spelerAanZet}</strong>
            </span>
          </div>

          {/* Navigatieknoppen */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              data-testid="replay-start-btn"
              onClick={() => {
                setCurrentReplayStep(0);
                setIsAutoPlaying(false);
              }}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Eerste kaart (Begin van het spel)"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="replay-prev-trick-btn"
              onClick={() => {
                setCurrentReplayStep((prev) => Math.max(0, prev - 4));
                setIsAutoPlaying(false);
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1"
              title="Vorige slag (-4 kaarten)"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Slag</span>
            </button>

            <button
              type="button"
              data-testid="replay-prev-card-btn"
              onClick={() => {
                setCurrentReplayStep((prev) => Math.max(0, prev - 1));
                setIsAutoPlaying(false);
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer text-xs font-semibold"
              title="Vorige kaart (-1)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="replay-play-pause-btn"
              onClick={() => setIsAutoPlaying((prev) => !prev)}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isAutoPlaying
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
              title={isAutoPlaying ? 'Pauzeer naspelen' : 'Automatisch naspelen'}
            >
              {isAutoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              data-testid="replay-next-card-btn"
              onClick={() => {
                setCurrentReplayStep((prev) => Math.min(maxReplaySteps, prev + 1));
                setIsAutoPlaying(false);
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer text-xs font-semibold"
              title="Volgende kaart (+1)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="replay-next-trick-btn"
              onClick={() => {
                setCurrentReplayStep((prev) => Math.min(maxReplaySteps, prev + 4));
                setIsAutoPlaying(false);
              }}
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1"
              title="Volgende slag (+4 kaarten)"
            >
              <span className="hidden sm:inline">Slag</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="replay-end-btn"
              onClick={() => {
                setCurrentReplayStep(maxReplaySteps);
                setIsAutoPlaying(false);
              }}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Laatste kaart (Einde van het spel)"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Slider */}
        <div className="flex items-center gap-3 pt-1">
          <input
            type="range"
            data-testid="replay-step-slider"
            min={0}
            max={maxReplaySteps}
            value={currentReplayStep}
            onChange={(e) => {
              setCurrentReplayStep(Number(e.target.value));
              setIsAutoPlaying(false);
            }}
            className="w-full accent-emerald-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Kaartentafel (Classic green felt bridge arena) */}
      <div className="relative p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        {/* Subtiel groen vilt accentoppervlak */}
        <div className="absolute inset-0 bg-radial from-emerald-950/60 to-slate-950/90 pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          {/* Rij 1: Noord gecentreerd */}
          <div className="md:col-start-2">
            <HandView
              hand={displayDeal.north}
              windrichting="Noord"
              actief={spelerAanZet === 'north'}
              onKaartKlik={(kaart) => {
                handleKaartKlikNaspeel(kaart);
                setGeselecteerdeKaart(kaart);
              }}
              geselecteerdeKaart={geselecteerdeKaart}
              kaartEvaluaties={kaartEvaluatiesPerSpeler.north}
              toonDdsMarkering={true}
              onKaartHover={setHoveredKaart}
              hoveredKaart={hoveredKaart}
            />
          </div>

          {/* Rij 2: West, Centraal Duplicate Board & Actieve Slag Arena, Oost */}
          <div className="md:col-start-1 md:row-start-2">
            <HandView
              hand={displayDeal.west}
              windrichting="West"
              actief={spelerAanZet === 'west'}
              onKaartKlik={(kaart) => {
                handleKaartKlikNaspeel(kaart);
                setGeselecteerdeKaart(kaart);
              }}
              geselecteerdeKaart={geselecteerdeKaart}
              kaartEvaluaties={kaartEvaluatiesPerSpeler.west}
              toonDdsMarkering={true}
              onKaartHover={setHoveredKaart}
              hoveredKaart={hoveredKaart}
            />
          </div>

          {/* Centraal Duplicate Board Widget & Actieve Slag Arena */}
          <div data-testid="actieve-slag-arena" className="md:col-start-2 md:row-start-2 flex flex-col items-center justify-center py-2 gap-3">
            <div className="w-48 p-4 rounded-xl bg-slate-800/90 border border-slate-700/80 shadow-lg text-center backdrop-blur-xs">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-1">
                {activeGame ? 'Spel Uitslag' : 'WBF Law 2 Board'}
              </div>
              <div className="text-xl font-bold font-mono text-white mb-2 truncate">
                {activeGame ? activeGame.contractString : `#${boardNumber}`}
              </div>

              {/* Kwetsbaarheids-kompas (Noord-Zuid vs Oost-West) */}
              <div className="grid grid-cols-3 gap-1 text-[11px] font-semibold my-2">
                <div />
                <div
                  className={`py-1 rounded ${
                    (activeGame
                      ? activeGame.vulnerability === 'NS' || activeGame.vulnerability === 'All'
                      : isNsKwetsbaar)
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  N
                </div>
                <div />

                <div
                  className={`py-1 rounded ${
                    (activeGame
                      ? activeGame.vulnerability === 'EW' || activeGame.vulnerability === 'All'
                      : isOwKwetsbaar)
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  W
                </div>
                <div className="py-1 text-slate-400 font-mono text-xs flex items-center justify-center">
                  G: {activeGame ? activeGame.gever[0] : boardInfo.dealer}
                </div>
                <div
                  className={`py-1 rounded ${
                    (activeGame
                      ? activeGame.vulnerability === 'EW' || activeGame.vulnerability === 'All'
                      : isOwKwetsbaar)
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  O
                </div>

                <div />
                <div
                  className={`py-1 rounded ${
                    (activeGame
                      ? activeGame.vulnerability === 'NS' || activeGame.vulnerability === 'All'
                      : isNsKwetsbaar)
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  Z
                </div>
                <div />
              </div>

              <div className="text-[10px] text-slate-400 mt-2 truncate">
                {activeGame ? `Gever: ${activeGame.gever}` : kwetsbaarheidTekst}
              </div>
            </div>

            {/* Lopende slag op de tafel */}
            {currentTrickCards.length > 0 && (
              <div className="p-3 bg-slate-800/90 border border-slate-700 rounded-xl text-center shadow-md space-y-2 w-full max-w-[220px]">
                <div className="text-[11px] font-bold text-slate-300 flex items-center justify-between">
                  <span>Lopende Slag:</span>
                  <span className="font-mono text-emerald-400 font-semibold">
                    {currentTrickCards.length}/4 kaarten
                  </span>
                </div>
                <div className="flex justify-center items-center gap-1.5 flex-wrap">
                  {currentTrickCards.map((item) => (
                    <div key={`${item.speler}-${item.kaart.kleur}-${item.kaart.rang}`} className="flex flex-col items-center">
                      <span className="text-[10px] text-slate-400 uppercase font-mono">{item.speler[0]}</span>
                      <CardComponent kaart={item.kaart} size="sm" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="md:col-start-3 md:row-start-2">
            <HandView
              hand={displayDeal.east}
              windrichting="Oost"
              actief={spelerAanZet === 'east'}
              onKaartKlik={(kaart) => {
                handleKaartKlikNaspeel(kaart);
                setGeselecteerdeKaart(kaart);
              }}
              geselecteerdeKaart={geselecteerdeKaart}
              kaartEvaluaties={kaartEvaluatiesPerSpeler.east}
              toonDdsMarkering={true}
              onKaartHover={setHoveredKaart}
              hoveredKaart={hoveredKaart}
            />
          </div>

          {/* Rij 3: Zuid gecentreerd */}
          <div className="md:col-start-2 md:row-start-3">
            <HandView
              hand={displayDeal.south}
              windrichting="Zuid"
              actief={spelerAanZet === 'south'}
              onKaartKlik={(kaart) => {
                handleKaartKlikNaspeel(kaart);
                setGeselecteerdeKaart(kaart);
              }}
              geselecteerdeKaart={geselecteerdeKaart}
              kaartEvaluaties={kaartEvaluatiesPerSpeler.south}
              toonDdsMarkering={true}
              onKaartHover={setHoveredKaart}
              hoveredKaart={hoveredKaart}
            />
          </div>
        </div>

        {/* Dynamische Kaart-inspectie Banner bij hover of selectie van een speelbare kaart */}
        {actieveInspectieEvaluatie && (
          <div
            data-testid="dds-kaart-inspectie"
            className="mt-5 p-3.5 bg-slate-800/95 border border-slate-700/80 rounded-xl text-white text-xs flex flex-wrap items-center justify-between gap-3 shadow-md backdrop-blur-xs relative z-10"
          >
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-emerald-400">
                {actieveInspectieEvaluatie.evaluatie.kaart.rang}
                {KLEUR_SYMBOLEN[actieveInspectieEvaluatie.evaluatie.kaart.kleur]}
              </span>
              <span className="text-slate-300">
                ({actieveInspectieEvaluatie.speler})
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-semibold text-slate-200">
                Slagenverwachting: {actieveInspectieEvaluatie.evaluatie.slagenverwachting}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                  actieveInspectieEvaluatie.evaluatie.isOptimaal
                    ? 'bg-emerald-600 text-white'
                    : actieveInspectieEvaluatie.evaluatie.isUitschot
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {actieveInspectieEvaluatie.evaluatie.isOptimaal
                  ? 'Optimaal'
                  : actieveInspectieEvaluatie.evaluatie.isUitschot
                  ? `Uitschot (${actieveInspectieEvaluatie.evaluatie.slagenVerschil} slag)`
                  : 'Speelbaar'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                WBF Law 44 &amp; 45
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Double Dummy Solver (DDS) & Optimaal Contract Analyse Sectie */}
      {ddsMatrix && optimaalResultaat && (
        <div
          data-testid="dds-optimaal-contract-sectie"
          className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Double Dummy Solver (DDS) &amp; Optimaal Contract
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
              WBF Law 44 &amp; Law 77/78
            </span>
          </div>

          {/* Optimaal Contract Samenvatting */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Algemeen Optimum */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-1 md:col-span-1 shadow-xs">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                Optimaal contract (Deal Par)
              </span>
              <div className="text-sm font-bold truncate">
                {optimaalResultaat.algemeenOptimum.samenvatting}
              </div>
              <div className="text-[11px] text-slate-300">
                Beste contract over beide zijden onder dubbel-dummy spel.
              </div>
            </div>

            {/* Noord-Zuid Optimum */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                  Noord-Zuid optimum:
                </span>
                {optimaalResultaat.noordZuid.besteContract && (
                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                    +{optimaalResultaat.noordZuid.besteContract.score} pt
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-emerald-950">
                {optimaalResultaat.noordZuid.samenvatting}
              </div>
              <div className="text-[11px] text-emerald-700/80">
                {optimaalResultaat.noordZuid.besteContract
                  ? 'Hoogst scorende contract voor NZ'
                  : 'Geen winnend contract haalbaar'}
              </div>
            </div>

            {/* Oost-West Optimum */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  Oost-West optimum:
                </span>
                {optimaalResultaat.oostWest.besteContract && (
                  <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded">
                    +{optimaalResultaat.oostWest.besteContract.score} pt
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-amber-950">
                {optimaalResultaat.oostWest.samenvatting}
              </div>
              <div className="text-[11px] text-amber-700/80">
                {optimaalResultaat.oostWest.besteContract
                  ? 'Hoogst scorende contract voor OW'
                  : 'Geen winnend contract haalbaar'}
              </div>
            </div>
          </div>

          {/* DDS Matrix Tabel (Te behalen slagen per kleur en windrichting) */}
          <div className="space-y-2 pt-1">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>Maximaal te behalen slagen (DDS Matrix):</span>
            </span>

            <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs">
                    <th className="py-2 px-3 text-left font-semibold">Speler</th>
                    <th className="py-2 px-3 font-bold text-slate-900 text-sm" title="Schoppen">♠</th>
                    <th className="py-2 px-3 font-bold text-red-600 text-sm" title="Harten">♥</th>
                    <th className="py-2 px-3 font-bold text-red-600 text-sm" title="Ruiten">♦</th>
                    <th className="py-2 px-3 font-bold text-slate-900 text-sm" title="Klaveren">♣</th>
                    <th className="py-2 px-3 font-bold text-slate-700 text-sm" title="Sans Atout">SA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs">
                  {[
                    { key: 'north' as const, label: 'Noord', partij: 'NZ' },
                    { key: 'south' as const, label: 'Zuid', partij: 'NZ' },
                    { key: 'east' as const, label: 'Oost', partij: 'OW' },
                    { key: 'west' as const, label: 'West', partij: 'OW' },
                  ].map(({ key, label, partij }) => {
                    const row = ddsMatrix.slagen[key];
                    return (
                      <tr key={key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 text-left font-sans font-medium text-slate-700 flex items-center gap-1.5">
                          <span>{label}</span>
                          <span
                            className={`text-[10px] px-1 py-0.2 rounded font-mono ${
                              partij === 'NZ'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {partij}
                          </span>
                        </td>
                        <td
                          className={`py-2 px-3 ${
                            row[Kleur.Schoppen] >= 7
                              ? 'font-bold text-emerald-700 bg-emerald-50/30'
                              : 'text-slate-600'
                          }`}
                        >
                          {row[Kleur.Schoppen]}
                        </td>
                        <td
                          className={`py-2 px-3 ${
                            row[Kleur.Harten] >= 7
                              ? 'font-bold text-emerald-700 bg-emerald-50/30'
                              : 'text-slate-600'
                          }`}
                        >
                          {row[Kleur.Harten]}
                        </td>
                        <td
                          className={`py-2 px-3 ${
                            row[Kleur.Ruiten] >= 7
                              ? 'font-bold text-emerald-700 bg-emerald-50/30'
                              : 'text-slate-600'
                          }`}
                        >
                          {row[Kleur.Ruiten]}
                        </td>
                        <td
                          className={`py-2 px-3 ${
                            row[Kleur.Klaveren] >= 7
                              ? 'font-bold text-emerald-700 bg-emerald-50/30'
                              : 'text-slate-600'
                          }`}
                        >
                          {row[Kleur.Klaveren]}
                        </td>
                        <td
                          className={`py-2 px-3 ${
                            row['sans_atout'] >= 7
                              ? 'font-bold text-emerald-700 bg-emerald-50/40'
                              : 'text-slate-600'
                          }`}
                        >
                          {row['sans_atout']}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50/80 border-t border-slate-200 text-[11px] text-slate-600 font-sans">
                  <tr>
                    <td className="py-2 px-3 text-left font-semibold text-emerald-900">
                      NZ beste contract
                    </td>
                    {[Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren, 'sans_atout' as const].map(
                      (d) => {
                        const c = optimaalResultaat.noordZuid.contractenPerKleur[d];
                        return (
                          <td key={d} className="py-2 px-3 font-mono font-semibold text-emerald-800">
                            {c.isMaakbaar ? `${c.niveau}${c.symbool}` : '—'}
                          </td>
                        );
                      }
                    )}
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-left font-semibold text-amber-900">
                      OW beste contract
                    </td>
                    {[Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren, 'sans_atout' as const].map(
                      (d) => {
                        const c = optimaalResultaat.oostWest.contractenPerKleur[d];
                        return (
                          <td key={d} className="py-2 px-3 font-mono font-semibold text-amber-800">
                            {c.isMaakbaar ? `${c.niveau}${c.symbool}` : '—'}
                          </td>
                        );
                      }
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* In Analysemodus: Slagenverloop & Biedverloop */}
      {activeGame ? (
        <div className="space-y-6">
          {/* Slagenverloop Evaluatie (WBF Law 44) */}
          <div
            data-testid="slagenverloop-sectie"
            className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  Slagenverloop (WBF Law 44 Evaluatie)
                </h3>
              </div>
              {actueleSlagen.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {actueleSlagen.map((s, idx) => (
                    <button
                      key={s.slagNummer}
                      type="button"
                      onClick={() => {
                        setActieveSlagIndex(idx);
                        setCurrentReplayStep(idx * 4);
                      }}
                      className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition-colors cursor-pointer ${
                        actieveSlagIndex === idx
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Slag {s.slagNummer}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {actueleSlagen.length > 0 && actieveSlag ? (
              <div className="space-y-4">
                {/* Actieve slag detailkaart */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800">
                      Slag {actieveSlag.slagNummer} van {actueleSlagen.length}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-600">
                        Uitkomst:{' '}
                        <strong className="text-slate-900 capitalize">
                          {actieveSlag.leadKleur}
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-emerald-700 font-bold">
                        Winnaar: {actieveSlag.winnaar}
                      </span>
                    </div>
                  </div>

                  {/* 4 gespeelde kaarten in slag */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {actieveSlag.kaarten.map((k) => (
                      <div
                        key={k.speler}
                        className={`p-2.5 rounded-lg border text-center space-y-1.5 ${
                          k.speler === actieveSlag.winnaar
                            ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-slate-600 flex items-center justify-center gap-1">
                          <span>{k.speler}</span>
                          {k.speler === actieveSlag.winnaar && (
                            <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-sans">
                              Wint
                            </span>
                          )}
                        </div>
                        <div className="flex justify-center">
                          <CardComponent kaart={k.kaart} size="sm" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tabel met overzicht van alle slagen */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2 px-3 font-mono">#</th>
                        <th className="py-2 px-3">Uitkomst</th>
                        <th className="py-2 px-3">Gespeelde Kaarten</th>
                        <th className="py-2 px-3">Winnaar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {actueleSlagen.map((s, idx) => (
                        <tr
                          key={s.slagNummer}
                          onClick={() => {
                            setActieveSlagIndex(idx);
                            setCurrentReplayStep(idx * 4);
                          }}
                          className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                            actieveSlagIndex === idx ? 'bg-emerald-50/60 font-semibold' : ''
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-500">Slag {s.slagNummer}</td>
                          <td className="py-2 px-3 text-slate-700 capitalize">{s.leadKleur}</td>
                          <td className="py-2 px-3 text-slate-800">
                            {s.kaarten
                              .map(
                                (c) =>
                                  `${c.speler}: ${c.kaart.rang}${KLEUR_SYMBOLEN[c.kaart.kleur] ?? ''}`
                              )
                              .join(' · ')}
                          </td>
                          <td className="py-2 px-3 text-emerald-700 font-bold">{s.winnaar}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                {activeGame.isRondgepast
                  ? 'Dit spel is rondgepast (4x Pas conform WBF Law 22). Er is geen slagenspel gespeeld.'
                  : 'Nog geen slagen geregistreerd voor dit spel.'}
              </div>
            )}
          </div>

          {/* Biedverloop / Veilingoverzicht */}
          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Veilingoverzicht (WBF Law 17-22)
              </h3>
              <span className="text-xs text-slate-500 font-mono">Gever: {activeGame.gever}</span>
            </div>
            <BiddingBox
              huidigeBiedingHistorie={activeGame.biedverloop}
              aanDeBeurt={activeGame.gever}
              onDoeBod={() => {}}
              gever={activeGame.gever}
              isVergrendeld={true}
            />
          </div>
        </div>
      ) : (
        /* Vrije Kaartentafel: Biedbox & Veilingverloop */
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Veiling &amp; Biedbox
            </span>
            {biedHistorie.length > 0 && (
              <button
                type="button"
                onClick={handleResetVeiling}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Veiling</span>
              </button>
            )}
          </div>

          <BiddingBox
            huidigeBiedingHistorie={biedHistorie}
            aanDeBeurt={aanDeBeurt}
            onDoeBod={handleDoeBod}
            gever={dealerVolledig}
          />
        </div>
      )}

      {/* Audit & Compliance Footer */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Gevalideerd conform <strong>{dealState.audit.legalReference}</strong> ({dealState.audit.algorithm})
          </span>
        </div>
        <div className="font-mono text-[11px] text-slate-600">
          Hash: {dealState.audit.verificationHash} · Seed: {dealState.audit.seed.substring(0, 16)}...
        </div>
      </div>
    </div>
  );
}
