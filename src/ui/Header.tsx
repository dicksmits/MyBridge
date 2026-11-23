import { useState, useEffect, type ReactElement } from 'react';
import { FolderInput, Info, ShieldCheck } from 'lucide-react';
import { userPreferencesStore } from '../stores/userPreferencesStore';
import { userBiddingSystemStore } from '../storage/userBiddingSystemStore';
import { resolveSysteemVoorInspector } from '../engine/bridge/biddingRuleCatalog';
import { useTranslation } from '../i18n';

export type HoofdNavigatiePijler =
  | 'spelen'
  | 'analyse'
  | 'biedsystemen'
  | 'voorkeuren'
  | 'over';

export type ActieveTab =
  | HoofdNavigatiePijler
  | 'kaartentafel'
  | 'speeltafel'
  | 'toernooien'
  | 'composer';

export interface HeaderProps {
  actieveTab: ActieveTab;
  onTabWissel: (tab: ActieveTab) => void;
  onNieuwSpel?: () => void;
  onOpenPbn?: () => void;
  actiefSysteemNaam?: string;
  wedstrijdregels?: boolean;
  onToggleWedstrijdregels?: () => void;
}

export function Header({
  actieveTab,
  onTabWissel,
  onNieuwSpel,
  onOpenPbn,
  actiefSysteemNaam,
  wedstrijdregels: propWedstrijdregels,
  onToggleWedstrijdregels,
}: HeaderProps): ReactElement {
  const { t } = useTranslation();
  const [storePrefs, setStorePrefs] = useState(() => userPreferencesStore.haalVoorkeurenOp());
  const [storeSysteemId, setStoreSysteemId] = useState(() => userPreferencesStore.haalActiefSysteemIdOp());

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setStorePrefs(userPreferencesStore.haalVoorkeurenOp());
      setStoreSysteemId(userPreferencesStore.haalActiefSysteemIdOp());
    });
  }, []);

  const isWedstrijdregels = propWedstrijdregels ?? Boolean(storePrefs.wedstrijdregels);

  const effectieveSysteemNaam =
    actiefSysteemNaam ??
    (() => {
      const gevonden = userBiddingSystemStore.haalSysteemOp(storeSysteemId);
      if (gevonden) return gevonden.naam;
      return resolveSysteemVoorInspector(storeSysteemId).naam;
    })();

  const handleToggleWedstrijdregels = () => {
    if (onToggleWedstrijdregels) {
      onToggleWedstrijdregels();
      return;
    }
    userPreferencesStore.stelWedstrijdregelsIn(!isWedstrijdregels);
  };

  // Bepaal welke van de 4 pijlers actief is
  const isPijlerSpelen =
    actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien';
  const isPijlerAnalyse =
    actieveTab === 'analyse' || actieveTab === 'composer' || actieveTab === 'kaartentafel';
  const isPijlerBiedsystemen = actieveTab === 'biedsystemen';
  const isPijlerVoorkeuren = actieveTab === 'voorkeuren';

  return (
    <header className="mybridge-header-bar flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors">
      {/* Zone 1: Wordmark */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onTabWissel('spelen')}
          className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer text-left"
        >
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            MyBridge
          </span>
          <span className="text-emerald-700 dark:text-emerald-400 text-lg leading-none" aria-hidden="true">
            ♠
          </span>
        </button>
      </div>

      {/* Zone 2: Vaste Hoofdnavigatie (4 Pijlers) */}
      <nav className="flex items-center gap-2 sm:gap-6 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 overflow-x-auto py-1">
        {/* Pijler 1: Spelen */}
        <button
          type="button"
          data-testid="nav-spelen-btn"
          onClick={() => onTabWissel('spelen')}
          className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPijlerSpelen
              ? 'text-slate-900 dark:text-white font-semibold border-b-2 border-emerald-700 dark:border-emerald-400 pb-1 -mb-1'
              : ''
          }`}
        >
          {t('header.spelen')}
        </button>

        {/* Pijler 2: Analyse & Handwerkplaats */}
        <button
          type="button"
          data-testid="nav-analyse-btn"
          onClick={() => onTabWissel('analyse')}
          className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPijlerAnalyse
              ? 'text-slate-900 dark:text-white font-semibold border-b-2 border-emerald-700 dark:border-emerald-400 pb-1 -mb-1'
              : ''
          }`}
        >
          {t('header.analyseWerkplaats')}
        </button>

        {/* Pijler 3: Biedsysteem */}
        <button
          type="button"
          data-testid="nav-biedsystemen-btn"
          onClick={() => onTabWissel('biedsystemen')}
          className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPijlerBiedsystemen
              ? 'text-slate-900 dark:text-white font-semibold border-b-2 border-emerald-700 dark:border-emerald-400 pb-1 -mb-1'
              : ''
          }`}
        >
          {t('header.biedsysteem')}
        </button>

        {/* Pijler 4: Voorkeuren */}
        <button
          type="button"
          data-testid="nav-voorkeuren-btn"
          onClick={() => onTabWissel('voorkeuren')}
          className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPijlerVoorkeuren
              ? 'text-slate-900 dark:text-white font-semibold border-b-2 border-emerald-700 dark:border-emerald-400 pb-1 -mb-1'
              : ''
          }`}
        >
          {t('header.voorkeuren')}
        </button>
      </nav>

      {/* Zone 3: Compacte Statusbalk (Systeempil, Leermodus & Over/Info) */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap">
        {/* Statuspil Actief Biedsysteem */}
        <button
          type="button"
          data-testid="nav-active-system-pill"
          onClick={() => onTabWissel('biedsystemen')}
          title={t('header.systeemPilTooltip')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer shadow-2xs whitespace-nowrap max-w-[220px] truncate"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
          <span className="truncate">{t('header.systeemPrefix')} {effectieveSysteemNaam}</span>
        </button>

        {/* Snelle Wedstrijdregels Toggle / Badge */}
        <button
          type="button"
          data-testid="nav-wedstrijdregels-toggle"
          aria-pressed={isWedstrijdregels}
          onClick={handleToggleWedstrijdregels}
          title={
            isWedstrijdregels
              ? t('header.wedstrijdregelsAanTooltip')
              : t('header.wedstrijdregelsUitTooltip')
          }
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer shadow-2xs whitespace-nowrap ${
            isWedstrijdregels
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold'
              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ShieldCheck
            className={`w-3.5 h-3.5 ${isWedstrijdregels ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}
          />
          <span>
            {isWedstrijdregels
              ? t('header.wedstrijdregelsAan')
              : t('header.wedstrijdregelsUit')}
          </span>
        </button>

        {/* Subtiel Info-icoon Over & Spelregels */}
        <button
          type="button"
          data-testid="nav-info-over-btn"
          onClick={() => onTabWissel('over')}
          title={t('header.overEnSpelregelsTooltip')}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
            actieveTab === 'over'
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('header.overEnSpelregels')}</span>
        </button>

        {/* Optionele Import-knop */}
        {onOpenPbn && (
          <button
            type="button"
            data-testid="global-import-btn"
            onClick={onOpenPbn}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shadow-xs cursor-pointer"
            title={t('header.importeerSpelTooltip')}
          >
            <FolderInput className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>{t('header.importeerSpel')}</span>
          </button>
        )}

        {/* Optionele Nieuwe Deal-knop */}
        {onNieuwSpel && (
          <button
            type="button"
            onClick={onNieuwSpel}
            className="px-3.5 py-1.5 text-xs font-bold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shadow-xs cursor-pointer"
          >
            {t('header.nieuweDeal')}
          </button>
        )}
      </div>
    </header>
  );
}
