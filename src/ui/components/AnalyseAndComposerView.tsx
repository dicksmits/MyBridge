import { useEffect, useState, type ReactElement } from 'react';
import { Sliders, Layers, History, ChevronLeft } from 'lucide-react';
import { addCompletedGame, setActiveGameId } from '../../store/gameHistoryStore';
import type { Deal } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import { HandComposer, type ComposerSessionPayload } from './HandComposer';
import { HandHistoryView } from './HandHistoryView';
import { BoardTable } from '../BoardTable';
import type { WerkplaatsSpel } from '../../engine/composer/pbnWorkshop';
import {
  handHistoryRecordToCompletedGame,
  handHistoryRecordToWerkplaatsSpel,
  type HandHistoryRecord,
} from '../../utils/handHistory';
import { useTranslation } from '../../i18n';
import {
  formatAnalyseToernooiTerugLabel,
  formatTerugLabelVoorSnapshot,
  type AnalyseToernooiBronContext,
  type NavigatieSnapshot,
} from '../../utils/navigationHistory';

export type AnalyseSubTab = 'inspector' | 'composer' | 'kaartentafel' | 'geschiedenis';

export interface ComposedInspectieData {
  deal: Deal;
  boardNumber?: number;
  dealer?: 'N' | 'E' | 'S' | 'W';
  vulnerable?: Vulnerability;
  bids?: Bid[];
  comment?: string;
  contract?: string;
  declarer?: 'N' | 'E' | 'S' | 'W';
}

export interface AnalyseAndComposerViewProps {
  actieveSubTab?: AnalyseSubTab;
  onSubTabWissel?: (tab: AnalyseSubTab) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  onSpeelOpnieuwAanTafel?: (record: HandHistoryRecord) => void;
  geselecteerdSpelId?: string | null;
  huidigeDealFallback?: Deal;
  initialComposedInspectie?: ComposedInspectieData | null;
  onTerug?: () => void;
  terugLabel?: string;
  vorigeSnapshot?: NavigatieSnapshot | null;
  toernooiBronContext?: AnalyseToernooiBronContext | null;
  onTerugNaarToernooiBron?: (bron: AnalyseToernooiBronContext) => void;
  onClearToernooiBronContext?: () => void;
}

export function AnalyseAndComposerView({
  actieveSubTab = 'kaartentafel',
  onSubTabWissel,
  onSpeelAanTafel,
  onSpeelOpnieuwAanTafel,
  geselecteerdSpelId,
  initialComposedInspectie = null,
  onTerug,
  terugLabel,
  vorigeSnapshot,
  toernooiBronContext = null,
  onTerugNaarToernooiBron,
  onClearToernooiBronContext,
}: AnalyseAndComposerViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const bronTerugLabel = toernooiBronContext
    ? toernooiBronContext.modus === 'clubcompetitie'
      ? t('analysetafel.terugNaarCompetitie')
      : toernooiBronContext.modus === 'clubavond'
        ? t('analysetafel.terugNaarClubzitting')
        : t('analysetafel.terugNaarHistorischToernooi')
    : undefined;
  const effectiefTerugLabel =
    terugLabel ??
    bronTerugLabel ??
    formatAnalyseToernooiTerugLabel(toernooiBronContext, taal) ??
    formatTerugLabelVoorSnapshot(vorigeSnapshot, taal);
  const effectiefOnTerug =
    toernooiBronContext && onTerugNaarToernooiBron
      ? () => onTerugNaarToernooiBron(toernooiBronContext)
      : onTerug;

  const [interneSubTab, setInterneSubTab] = useState<AnalyseSubTab>(actieveSubTab);
  const gewensteSubTab = onSubTabWissel ? actieveSubTab : interneSubTab;
  // Verenigde Analyse: eventuele legacy 'inspector'-route opent direct in de Analysetafel (Bieden-tabblad)
  const effectieveSubTab: Exclude<AnalyseSubTab, 'inspector'> =
    gewensteSubTab === 'inspector' ? 'kaartentafel' : gewensteSubTab;

  const [composedInspectie, setComposedInspectie] = useState<ComposedInspectieData | null>(
    initialComposedInspectie
  );
  const [openInBiedenTab, setOpenInBiedenTab] = useState<boolean>(
    gewensteSubTab === 'inspector' || Boolean(initialComposedInspectie)
  );
  const [composerSpelOverride, setComposerSpelOverride] = useState<WerkplaatsSpel | null>(null);
  const [composerRefreshCounter, setComposerRefreshCounter] = useState<number>(0);

  useEffect(() => {
    if (geselecteerdSpelId) {
      setComposedInspectie(null);
      setOpenInBiedenTab(false);
      setActiveGameId(geselecteerdSpelId);
    }
  }, [geselecteerdSpelId]);

  const handleKiesSubTab = (tab: Exclude<AnalyseSubTab, 'inspector'>) => {
    setInterneSubTab(tab);
    onSubTabWissel?.(tab);
  };

  const handleTestComposerDealInInspector = (payload: ComposerSessionPayload) => {
    setComposedInspectie({
      deal: payload.deal,
      boardNumber: payload.boardNumber,
      dealer: payload.dealer,
      vulnerable: payload.vulnerable,
      bids: payload.bids,
      comment: payload.comment,
      contract: payload.contract,
      declarer: payload.declarer,
    });
    setOpenInBiedenTab(true);
    handleKiesSubTab('kaartentafel');
  };

  const handleOpenHistoryInAnalysetafel = (record: HandHistoryRecord) => {
    const completed = handHistoryRecordToCompletedGame(record);
    onClearToernooiBronContext?.();
    setComposedInspectie(null);
    setOpenInBiedenTab(false);
    addCompletedGame(completed);
    handleKiesSubTab('kaartentafel');
  };

  const handleOpenHistoryInHandwerkplaats = (record: HandHistoryRecord) => {
    const werkplaatsSpel = handHistoryRecordToWerkplaatsSpel(record);
    setComposerSpelOverride(werkplaatsSpel);
    setComposerRefreshCounter((prev) => prev + 1);
    handleKiesSubTab('composer');
  };

  return (
    <div
      data-testid="analyse-and-composer-view"
      className="space-y-3 max-w-[1440px] mx-auto"
    >
      {/* Rustige subnavigatiebalk direct onder de hoofdheader van Analyse voor directe toegang tot Analysetafel, Spelgeschiedenis en Handwerkplaats */}
      <div
        data-testid="analyse-werkplek-balk"
        className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800"
      >
        <div
          role="tablist"
          aria-label={t('header.analyseWerkplaats')}
          className="inline-flex flex-wrap items-center gap-1 sm:gap-2 max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectieveSubTab === 'kaartentafel'}
            data-testid="tab-kaartentafel-replay"
            onClick={() => handleKiesSubTab('kaartentafel')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
              effectieveSubTab === 'kaartentafel'
                ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>{t('analyseView.tabs.analysetafel')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectieveSubTab === 'geschiedenis'}
            data-testid="tab-spelgeschiedenis"
            onClick={() => handleKiesSubTab('geschiedenis')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
              effectieveSubTab === 'geschiedenis'
                ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>{t('analyseView.tabs.geschiedenis')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectieveSubTab === 'composer'}
            data-testid="tab-scenario-composer"
            onClick={() => handleKiesSubTab('composer')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap ${
              effectieveSubTab === 'composer'
                ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span>{t('analyseView.tabs.composer')}</span>
          </button>
        </div>

        {effectiefOnTerug && (
          <button
            type="button"
            data-testid="analyse-terug-btn"
            onClick={effectiefOnTerug}
            className="mb-1 shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{effectiefTerugLabel}</span>
          </button>
        )}
      </div>

      {/* Tab 1: Analysetafel (direct gefocust op het te analyseren spel) */}
      {effectieveSubTab === 'kaartentafel' && (
        <div data-testid="kaartentafel-tab-container">
          <BoardTable
            key={
              composedInspectie
                ? `composed-${composedInspectie.boardNumber ?? 1}-${composedInspectie.bids?.length ?? 0}`
                : 'standard-boardtable'
            }
            initialDeal={composedInspectie?.deal}
            initialBoard={composedInspectie?.boardNumber}
            initialSidebarTab={openInBiedenTab ? 'bidding' : undefined}
            composedInspectie={composedInspectie}
            onClearComposedInspectie={() => {
              setComposedInspectie(null);
              setOpenInBiedenTab(false);
            }}
          />
        </div>
      )}

      {/* Tab 2: Spelgeschiedenis */}
      {effectieveSubTab === 'geschiedenis' && (
        <div data-testid="spelgeschiedenis-tab-container">
          <HandHistoryView
            onOpenInAnalysetafel={handleOpenHistoryInAnalysetafel}
            onOpenInHandwerkplaats={handleOpenHistoryInHandwerkplaats}
            onSpeelOpnieuwAanTafel={onSpeelOpnieuwAanTafel}
          />
        </div>
      )}

      {/* Tab 3: Handwerkplaats */}
      {effectieveSubTab === 'composer' && (
        <div data-testid="scenario-composer-tab-container">
          <HandComposer
            key={composerSpelOverride ? `${composerSpelOverride.id}-${composerRefreshCounter}` : 'default'}
            initialWerkplaatsSpellen={composerSpelOverride ? [composerSpelOverride] : undefined}
            onSpeelAanTafel={onSpeelAanTafel}
            onStartSessieWithDeal={onSpeelAanTafel}
            onTestBiedverloopInInspector={handleTestComposerDealInInspector}
          />
        </div>
      )}
    </div>
  );
}
