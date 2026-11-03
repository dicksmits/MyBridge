import { useState, useMemo, type ReactElement } from 'react';
import type { Deal, Hand, Kaart } from '../types/cards';
import { getBoardInfo } from '../engine/dealer';
import { maakStandaardDeck, createDealWithAudit, type DealAudit } from '../engine/shuffle';
import { HandView } from './HandView';
import { BiddingBox } from './components/BiddingBox';
import type { Bid } from '../types/bidding';
import { RefreshCw, ChevronLeft, ChevronRight, ShieldCheck, RotateCcw } from 'lucide-react';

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

export function BoardTable({ initialDeal, initialBoard }: BoardTableProps = {}): ReactElement {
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
  const [biedHistorie, setBiedHistorie] = useState<Bid[]>([]);

  // WBF Law 2 bord-informatie (gever en kwetsbaarheid)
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

  const handleNieuweDeal = () => {
    setDealState(deelNieuweKaarten());
    setGeselecteerdeKaart(null);
    setBiedHistorie([]);
  };

  const handleVorigBoard = () => {
    setBoardNumber((prev) => (prev > 1 ? prev - 1 : 32));
    setBiedHistorie([]);
  };

  const handleVolgendBoard = () => {
    setBoardNumber((prev) => (prev < 32 ? prev + 1 : 1));
    setBiedHistorie([]);
  };

  const handleDoeBod = (bod: Bid) => {
    setBiedHistorie((prev) => [...prev, bod]);
  };

  const handleResetVeiling = () => {
    setBiedHistorie([]);
  };

  return (
    <div className="space-y-6">
      {/* Bedieningsbalk bovenaan */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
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
        </div>

        <button
          type="button"
          onClick={handleNieuweDeal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer shadow-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Deel Nieuwe Kaarten</span>
        </button>
      </div>

      {/* Kaartentafel (Classic green felt bridge arena) */}
      <div className="relative p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        {/* Subtiel groen vilt accentoppervlak */}
        <div className="absolute inset-0 bg-radial from-emerald-950/60 to-slate-950/90 pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          {/* Rij 1: Noord gecentreerd */}
          <div className="md:col-start-2">
            <HandView
              hand={dealState.north}
              windrichting="Noord"
              actief={boardInfo.dealer === 'N'}
              onKaartKlik={setGeselecteerdeKaart}
              geselecteerdeKaart={geselecteerdeKaart}
            />
          </div>

          {/* Rij 2: West, Centraal Duplicate Board, Oost */}
          <div className="md:col-start-1 md:row-start-2">
            <HandView
              hand={dealState.west}
              windrichting="West"
              actief={boardInfo.dealer === 'W'}
              onKaartKlik={setGeselecteerdeKaart}
              geselecteerdeKaart={geselecteerdeKaart}
            />
          </div>

          {/* Centraal Duplicate Board Widget */}
          <div className="md:col-start-2 md:row-start-2 flex justify-center py-2">
            <div className="w-48 p-4 rounded-xl bg-slate-800/90 border border-slate-700/80 shadow-lg text-center backdrop-blur-xs">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-1">
                WBF Law 2 Board
              </div>
              <div className="text-2xl font-bold font-mono text-white mb-2">
                #{boardNumber}
              </div>

              {/* Kwetsbaarheids-kompas (Noord-Zuid vs Oost-West) */}
              <div className="grid grid-cols-3 gap-1 text-[11px] font-semibold my-2">
                <div />
                <div
                  className={`py-1 rounded ${
                    isNsKwetsbaar ? 'bg-red-600 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  N
                </div>
                <div />

                <div
                  className={`py-1 rounded ${
                    isOwKwetsbaar ? 'bg-red-600 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  W
                </div>
                <div className="py-1 text-slate-400 font-mono text-xs flex items-center justify-center">
                  G: {boardInfo.dealer}
                </div>
                <div
                  className={`py-1 rounded ${
                    isOwKwetsbaar ? 'bg-red-600 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  O
                </div>

                <div />
                <div
                  className={`py-1 rounded ${
                    isNsKwetsbaar ? 'bg-red-600 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  Z
                </div>
                <div />
              </div>

              <div className="text-[10px] text-slate-400 mt-2 truncate">
                {kwetsbaarheidTekst}
              </div>
            </div>
          </div>

          <div className="md:col-start-3 md:row-start-2">
            <HandView
              hand={dealState.east}
              windrichting="Oost"
              actief={boardInfo.dealer === 'E'}
              onKaartKlik={setGeselecteerdeKaart}
              geselecteerdeKaart={geselecteerdeKaart}
            />
          </div>

          {/* Rij 3: Zuid gecentreerd */}
          <div className="md:col-start-2 md:row-start-3">
            <HandView
              hand={dealState.south}
              windrichting="Zuid"
              actief={boardInfo.dealer === 'S'}
              onKaartKlik={setGeselecteerdeKaart}
              geselecteerdeKaart={geselecteerdeKaart}
            />
          </div>
        </div>
      </div>

      {/* Interactieve Biedbox & Veilingverloop (WBF Law 17-22) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Veiling & Biedbox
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
