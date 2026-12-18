import { useState, useEffect, type ReactElement } from 'react';
import { FolderInput, Info, ShieldCheck } from 'lucide-react';
import { userPreferencesStore } from '../stores/userPreferencesStore';
import { userBiddingSystemStore } from '../storage/userBiddingSystemStore';
import { resolveSysteemVoorInspector } from '../engine/bridge/biddingRuleCatalog';
import { resolveBiedTekst } from '../engine/biddingSchema';
import { useTranslation } from '../i18n';
import { MyBridgeLogo } from './components/MyBridgeLogo';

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
  isStartscherm?: boolean;
  isSpeeltafelActief?: boolean;
  isAnalysetafelActief?: boolean;
  isToernooiActief?: boolean;
}

export function Header({
  actieveTab,
  onTabWissel,
  onNieuwSpel,
  onOpenPbn,
  actiefSysteemNaam,
  wedstrijdregels: propWedstrijdregels,
  onToggleWedstrijdregels,
  isStartscherm = false,
  isSpeeltafelActief = false,
  isAnalysetafelActief = false,
  isToernooiActief = false,
}: HeaderProps): ReactElement {
  const { t, taal } = useTranslation();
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
      if (gevonden) return resolveBiedTekst(gevonden.naamI18n ?? gevonden.naam, taal);
      const inspectorSysteem = resolveSysteemVoorInspector(storeSysteemId);
      return resolveBiedTekst(inspectorSysteem.naamI18n ?? inspectorSysteem.naam, taal);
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

  const handleNavClick = (tab: ActieveTab) => {
    onTabWissel(tab);
  };

  const isSpeeltafelModus = isSpeeltafelActief || actieveTab === 'speeltafel';
  const isAnalysetafelModus =
    isAnalysetafelActief || actieveTab === 'analyse' || actieveTab === 'kaartentafel';
  const isToernooiModus = isToernooiActief || actieveTab === 'toernooien';
  const isOverModus = actieveTab === 'over';
  const verbergZone3Volledig =
    isStartscherm || isOverModus || isPijlerBiedsystemen || isPijlerVoorkeuren;
  const verbergSecundaireHeaderActies =
    isSpeeltafelModus || isAnalysetafelModus || isToernooiModus;

  return (
    <header className="mybridge-header-bar w-full max-w-full box-border overflow-x-clip bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors">
      <div
        className={`w-full min-w-0 box-border mx-auto px-3 sm:px-4 xl:px-4 2xl:px-5 flex items-center justify-between gap-2 xl:gap-3 ${
          isSpeeltafelModus
            ? 'max-w-7xl xl:max-w-[1540px] 2xl:max-w-[1720px] min-[1800px]:max-w-[1820px] py-1'
            : isAnalysetafelModus
              ? 'max-w-[1440px] 2xl:max-w-[1720px] py-2.5'
              : 'max-w-7xl 2xl:max-w-[1440px] py-2.5'
        }`}
      >
        {/* Zone 1: Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('spelen')}
            className={`flex items-center gap-1.5 ${
              isSpeeltafelModus ? 'min-h-[34px]' : 'min-h-[40px]'
            } hover:opacity-90 transition-opacity cursor-pointer text-left`}
          >
            <MyBridgeLogo size="md" />
          </button>
        </div>

        {/* Zone 2: Vaste Hoofdnavigatie (4 Pijlers — zichtbaar op lg+, compacte strook op < lg) */}
        <nav
          aria-label={t('header.spelen')}
          className="hidden lg:flex items-center gap-3 xl:gap-4 2xl:gap-6 min-w-0 flex-initial overflow-hidden text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            data-testid="nav-spelen-btn"
            onClick={() => {
              if (isSpeeltafelModus || isToernooiModus) return;
              handleNavClick('spelen');
            }}
            className={`${
              isSpeeltafelModus ? 'min-h-[34px]' : 'min-h-[40px]'
            } px-1 hover:text-[#163E23] dark:hover:text-white transition-colors whitespace-nowrap min-w-0 truncate border-b-2 ${
              isSpeeltafelModus || isToernooiModus ? 'cursor-default' : 'cursor-pointer'
            } ${
              isPijlerSpelen
                ? 'text-[#163E23] dark:text-white font-semibold border-[#1E5631] dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.spelen')}
          </button>

          <button
            type="button"
            data-testid="nav-analyse-btn"
            onClick={() => handleNavClick('analyse')}
            className={`${
              isSpeeltafelModus ? 'min-h-[34px]' : 'min-h-[40px]'
            } px-1 hover:text-[#163E23] dark:hover:text-white transition-colors whitespace-nowrap min-w-0 truncate cursor-pointer border-b-2 ${
              isPijlerAnalyse
                ? 'text-[#163E23] dark:text-white font-semibold border-[#1E5631] dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.analyseWerkplaats')}
          </button>

          <button
            type="button"
            data-testid="nav-biedsystemen-btn"
            onClick={() => handleNavClick('biedsystemen')}
            className={`${
              isSpeeltafelModus ? 'min-h-[34px]' : 'min-h-[40px]'
            } px-1 hover:text-[#163E23] dark:hover:text-white transition-colors whitespace-nowrap min-w-0 truncate cursor-pointer border-b-2 ${
              isPijlerBiedsystemen
                ? 'text-[#163E23] dark:text-white font-semibold border-[#1E5631] dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.biedsysteem')}
          </button>

          <button
            type="button"
            data-testid="nav-voorkeuren-btn"
            onClick={() => handleNavClick('voorkeuren')}
            className={`${
              isSpeeltafelModus ? 'min-h-[34px]' : 'min-h-[40px]'
            } px-1 hover:text-[#163E23] dark:hover:text-white transition-colors whitespace-nowrap min-w-0 truncate cursor-pointer border-b-2 ${
              isPijlerVoorkeuren
                ? 'text-[#163E23] dark:text-white font-semibold border-[#1E5631] dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.voorkeuren')}
          </button>
        </nav>

        {/* Zone 3: Desktop Acties & Mobile Menu Trigger (verborgen op het rustige Startscherm en Over MyBridge) */}
        {!verbergZone3Volledig && (
          <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
            {/* Desktop secundaire acties + status (verborgen op Speeltafel en Analysetafel voor een rustige header) */}
            {!verbergSecundaireHeaderActies && (
            <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 min-w-0">
              <button
                type="button"
                data-testid="nav-active-system-pill"
                onClick={() => handleNavClick('biedsystemen')}
                title={t('header.systeemPilTooltip')}
                className="inline-flex items-center px-2.5 xl:px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer whitespace-nowrap max-w-[140px] xl:max-w-[180px] 2xl:max-w-[220px] truncate"
              >
                <span className="truncate">{t('header.systeemPrefix')} {effectieveSysteemNaam}</span>
              </button>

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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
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

              <button
                type="button"
                data-testid="nav-info-over-btn"
                onClick={() => handleNavClick('over')}
                title={t('header.overEnSpelregelsTooltip')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{t('header.overEnSpelregels')}</span>
              </button>

              {onOpenPbn && (
                <button
                  type="button"
                  data-testid="global-import-btn"
                  onClick={onOpenPbn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shadow-xs cursor-pointer"
                  title={t('header.importeerSpelTooltip')}
                >
                  <FolderInput className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('header.importeerSpel')}</span>
                </button>
              )}
            </div>
            )}

            {/* Primaire actie altijd direct bereikbaar */}
            {onNieuwSpel && (
              <button
                type="button"
                data-testid="header-nieuwe-deal-btn"
                onClick={onNieuwSpel}
                className={`${
                  isSpeeltafelModus ? 'min-h-[32px] px-3 py-1' : 'min-h-[40px] px-3.5 py-1.5'
                } text-xs font-bold text-white bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer`}
              >
                {t('header.nieuweDeal')}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
