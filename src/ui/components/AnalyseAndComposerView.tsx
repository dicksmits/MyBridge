import { useState, type ReactElement } from 'react';
import { Sliders, Layers, History } from 'lucide-react';
import { addCompletedGame } from '../../store/gameHistoryStore';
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
  geselecteerdSpelId?: string | null;
  huidigeDealFallback?: Deal;
  initialComposedInspectie?: ComposedInspectieData | null;
}

export function AnalyseAndComposerView({
  actieveSubTab = 'kaartentafel',
  onSubTabWissel,
  onSpeelAanTafel,
  initialComposedInspectie = null,
}: AnalyseAndComposerViewProps): ReactElement {
  const { t } = useTranslation();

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
      className="space-y-4 max-w-7xl mx-auto py-2 sm:py-3"
    >
      {/* Werkplek-balk (Analysetafel · Spelgeschiedenis · Handwerkplaats) op het overkoepelende geschiedenis-/werkplaatsniveau, niet op de actieve analysetafel */}
      {effectieveSubTab !== 'kaartentafel' && (
        <div
          data-testid="analyse-werkplek-balk"
          className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5"
        >
          <div
            role="tablist"
            aria-label={t('header.analyseWerkplaats')}
            className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={false}
              data-testid="tab-kaartentafel-replay"
              onClick={() => handleKiesSubTab('kaartentafel')}
              className="min-h-[40px] inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/70"
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>{t('analyseView.tabs.analysetafel')}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={effectieveSubTab === 'geschiedenis'}
              data-testid="tab-spelgeschiedenis"
              onClick={() => handleKiesSubTab('geschiedenis')}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                effectieveSubTab === 'geschiedenis'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/70'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              <span>{t('analyseView.tabs.geschiedenis')}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={effectieveSubTab === 'composer'}
              data-testid="tab-scenario-composer"
              onClick={() => handleKiesSubTab('composer')}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                effectieveSubTab === 'composer'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/70'
              }`}
            >
              <Sliders className="w-4 h-4 shrink-0" />
              <span>{t('analyseView.tabs.composer')}</span>
            </button>
          </div>
        </div>
      )}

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
            onOpenGeschiedenis={() => handleKiesSubTab('geschiedenis')}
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
