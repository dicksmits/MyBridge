import { type ReactElement, type ReactNode } from 'react';
import {
  Play,
  BarChart3,
  BookOpen,
  SlidersHorizontal,
  FolderInput,
  Info,
  RotateCcw,
} from 'lucide-react';
import type { ActieveTab } from '../Header';
import { useTranslation } from '../../i18n';
import { MyBridgeLogo } from './MyBridgeLogo';

export interface AppShellProps {
  actieveTab: ActieveTab;
  onTabWissel: (tab: ActieveTab) => void;
  isSpeeltafelActief: boolean;
  isAnalysetafelActief?: boolean;
  isToernooiActief?: boolean;
  isStartscherm?: boolean;
  onNieuwSpel?: () => void;
  onOpenPbn?: () => void;
  children: ReactNode;
}

/**
 * Centrale AppShell voor tablet (< 1280px) en smartphone:
 * - Slanke bovenbalk (max 44px) op niet-speeltafel schermen
 * - Vaste onderbalk (max 52px + safe-area-inset-bottom) voor de 4 hoofdpijlers
 * - Op de actieve Speeltafel verborgen onderbalk & 100dvh fullscreen zonder scroll
 */
export function AppShell({
  actieveTab,
  onTabWissel,
  isSpeeltafelActief,
  isAnalysetafelActief = false,
  isToernooiActief = false,
  isStartscherm = false,
  onNieuwSpel,
  onOpenPbn,
  children,
}: AppShellProps): ReactElement {
  const { t } = useTranslation();

  const isPijlerSpelen =
    actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien';
  const isPijlerAnalyse =
    actieveTab === 'analyse' || actieveTab === 'composer' || actieveTab === 'kaartentafel';
  const isPijlerBiedsystemen = actieveTab === 'biedsystemen';
  const isPijlerVoorkeuren = actieveTab === 'voorkeuren';

  const tabs = [
    {
      id: 'spelen' as const,
      label: t('appShell.navSpelen'),
      icon: Play,
      active: isPijlerSpelen,
      testId: 'bottom-tab-spelen',
    },
    {
      id: 'analyse' as const,
      label: t('appShell.navAnalyse'),
      icon: BarChart3,
      active: isPijlerAnalyse,
      testId: 'bottom-tab-analyse',
    },
    {
      id: 'biedsystemen' as const,
      label: t('appShell.navBiedsysteem'),
      icon: BookOpen,
      active: isPijlerBiedsystemen,
      testId: 'bottom-tab-biedsysteem',
    },
    {
      id: 'voorkeuren' as const,
      label: t('appShell.navVoorkeuren'),
      icon: SlidersHorizontal,
      active: isPijlerVoorkeuren,
      testId: 'bottom-tab-voorkeuren',
    },
  ];

  return (
    <div
      data-testid="appshell-container"
      data-speeltafel-fullscreen={isSpeeltafelActief ? 'true' : 'false'}
      className={
        isSpeeltafelActief
          ? 'xl:contents flex flex-col w-full min-w-0 h-[100dvh] max-h-[100dvh] overflow-hidden'
          : 'xl:contents flex flex-col w-full min-w-0 min-h-[100dvh]'
      }
    >
      {/* Slanke bovenbalk (< 1280px) — op actieve Speeltafel levert GameTable de enkele 42px topbalk */}
      {!isSpeeltafelActief && (
        <div
          data-testid="appshell-topbar"
          className="xl:hidden sticky top-0 z-40 w-full max-w-full min-w-0 box-border h-[44px] max-h-[44px] px-3 flex items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 shrink-0"
        >
          <button
            type="button"
            onClick={() => onTabWissel('spelen')}
            className="flex items-center gap-1.5 text-left cursor-pointer min-w-0 shrink-0"
          >
            <MyBridgeLogo size="sm" />
          </button>

          {!isStartscherm &&
            actieveTab !== 'over' &&
            !isPijlerBiedsystemen &&
            !isPijlerVoorkeuren && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!isAnalysetafelActief && !isPijlerAnalyse && !isToernooiActief && actieveTab !== 'toernooien' && (
                <>
                  <button
                    type="button"
                    onClick={() => onTabWissel('over')}
                    aria-label={t('header.overEnSpelregels')}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg transition-colors cursor-pointer text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                  {onOpenPbn && (
                    <button
                      type="button"
                      onClick={onOpenPbn}
                      aria-label={t('header.importeerSpel')}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      <FolderInput className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span className="hidden sm:inline">{t('header.importeerSpel')}</span>
                    </button>
                  )}
                </>
              )}
              {onNieuwSpel && (
                <button
                  type="button"
                  data-testid="appshell-nieuwe-deal-btn"
                  onClick={onNieuwSpel}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-bold bg-[#1E5631] hover:bg-[#163E23] text-white cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>{t('header.nieuweDeal')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hoofdinhoud */}
      <div
        className={
          isSpeeltafelActief
            ? 'xl:contents w-full min-w-0 flex-1 min-h-0 flex flex-col overflow-hidden'
            : 'xl:contents w-full min-w-0 flex-1 min-h-0 flex flex-col pb-[calc(54px+env(safe-area-inset-bottom,0px))]'
        }
      >
        {children}
      </div>

      {/* Vaste onderbalk (Bottom Tab Bar) op tablet/mobiel voor niet-speeltafel schermen */}
      {!isSpeeltafelActief && (
        <nav
          data-testid="mobile-bottom-tab-bar"
          aria-label={t('nav.mobieleNavigatie')}
          className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-t border-slate-200 dark:border-slate-800 px-2 pb-[env(safe-area-inset-bottom,0px)] shadow-lg"
        >
          <div className="grid grid-cols-4 h-[52px] max-w-2xl mx-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  aria-current={tab.active ? 'page' : undefined}
                  onClick={() => {
                    if (tab.id === 'spelen' && (isSpeeltafelActief || isToernooiActief)) return;
                    onTabWissel(tab.id);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    tab.id === 'spelen' && (isSpeeltafelActief || isToernooiActief)
                      ? 'cursor-default'
                      : 'cursor-pointer'
                  } ${
                    tab.active
                      ? 'text-[#1E5631] dark:text-emerald-400 font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate max-w-full px-1">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
