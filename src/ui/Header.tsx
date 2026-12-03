import { useState, useEffect, type ReactElement } from 'react';
import { FolderInput, Info, Menu, ShieldCheck, X } from 'lucide-react';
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
  const { t } = useTranslation();
  const [storePrefs, setStorePrefs] = useState(() => userPreferencesStore.haalVoorkeurenOp());
  const [storeSysteemId, setStoreSysteemId] = useState(() => userPreferencesStore.haalActiefSysteemIdOp());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setStorePrefs(userPreferencesStore.haalVoorkeurenOp());
      setStoreSysteemId(userPreferencesStore.haalActiefSysteemIdOp());
    });
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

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

  const handleNavClick = (tab: ActieveTab) => {
    setIsMobileMenuOpen(false);
    onTabWissel(tab);
  };

  const isSpeeltafelModus = isSpeeltafelActief || actieveTab === 'speeltafel';
  const isAnalysetafelModus =
    isAnalysetafelActief || actieveTab === 'analyse' || actieveTab === 'kaartentafel';
  const isToernooiModus = isToernooiActief || actieveTab === 'toernooien';
  const isOverModus = actieveTab === 'over';
  const verbergZone3Volledig = isStartscherm || isOverModus || isPijlerBiedsystemen;
  const verbergSecundaireHeaderActies =
    isSpeeltafelModus || isAnalysetafelModus || isToernooiModus;

  return (
    <header className="mybridge-header-bar bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors">
      <div
        className={`max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-3 ${
          isSpeeltafelModus ? 'py-1.5' : 'py-2.5'
        }`}
      >
        {/* Zone 1: Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('spelen')}
            className="flex items-center gap-1.5 min-h-[40px] hover:opacity-90 transition-opacity cursor-pointer text-left"
          >
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              MyBridge
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 text-lg leading-none" aria-hidden="true">
              ♠
            </span>
          </button>
        </div>

        {/* Zone 2: Vaste Hoofdnavigatie (4 Pijlers — zichtbaar op lg+, compacte strook op < lg) */}
        <nav
          aria-label={t('header.spelen')}
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            data-testid="nav-spelen-btn"
            onClick={() => handleNavClick('spelen')}
            className={`min-h-[40px] px-1 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              isPijlerSpelen
                ? 'text-slate-900 dark:text-white font-semibold border-emerald-700 dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.spelen')}
          </button>

          <button
            type="button"
            data-testid="nav-analyse-btn"
            onClick={() => handleNavClick('analyse')}
            className={`min-h-[40px] px-1 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              isPijlerAnalyse
                ? 'text-slate-900 dark:text-white font-semibold border-emerald-700 dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.analyseWerkplaats')}
          </button>

          <button
            type="button"
            data-testid="nav-biedsystemen-btn"
            onClick={() => handleNavClick('biedsystemen')}
            className={`min-h-[40px] px-1 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              isPijlerBiedsystemen
                ? 'text-slate-900 dark:text-white font-semibold border-emerald-700 dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.biedsysteem')}
          </button>

          <button
            type="button"
            data-testid="nav-voorkeuren-btn"
            onClick={() => handleNavClick('voorkeuren')}
            className={`min-h-[40px] px-1 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              isPijlerVoorkeuren
                ? 'text-slate-900 dark:text-white font-semibold border-emerald-700 dark:border-emerald-400'
                : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            {t('header.voorkeuren')}
          </button>
        </nav>

        {/* Zone 3: Desktop Acties & Mobile Menu Trigger (verborgen op het rustige Startscherm en Over MyBridge) */}
        {!verbergZone3Volledig && (
          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop secundaire acties + status (verborgen op Speeltafel en Analysetafel voor een rustige header) */}
            {!verbergSecundaireHeaderActies && (
            <div className="hidden lg:flex items-center gap-2">
              <button
                type="button"
                data-testid="nav-active-system-pill"
                onClick={() => handleNavClick('biedsystemen')}
                title={t('header.systeemPilTooltip')}
                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer whitespace-nowrap max-w-[220px] truncate"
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
                onClick={onNieuwSpel}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-bold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shadow-xs cursor-pointer"
              >
                {t('header.nieuweDeal')}
              </button>
            )}

            {/* Mobiel / Tablet drawer-trigger (< lg) */}
            <button
              type="button"
              data-testid="header-mobile-menu-btn"
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? t('header.menuSluiten') : t('header.menuOpenen')}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Compacte 4-koloms hoofdnavigatie voor mobiel/tablet wanneer Header direct gebruikt wordt (< lg) */}
      <nav
        aria-label={t('header.secundaireActies')}
        className="lg:hidden grid grid-cols-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 px-1"
      >
        {(
          [
            { id: 'spelen' as const, label: t('header.spelen'), actief: isPijlerSpelen },
            { id: 'analyse' as const, label: t('header.analyseWerkplaats'), actief: isPijlerAnalyse },
            { id: 'biedsystemen' as const, label: t('header.biedsysteem'), actief: isPijlerBiedsystemen },
            { id: 'voorkeuren' as const, label: t('header.voorkeuren'), actief: isPijlerVoorkeuren },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavClick(item.id)}
            className={`min-h-[40px] px-1 text-xs font-semibold truncate border-b-2 transition-colors cursor-pointer ${
              item.actief
                ? 'border-emerald-700 dark:border-emerald-400 text-emerald-900 dark:text-emerald-300 font-bold'
                : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Uitklapbare secundaire acties op mobiel/tablet */}
      {!verbergZone3Volledig && isMobileMenuOpen && (
        <div
          data-testid="header-mobile-drawer"
          className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-3 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('biedsystemen')}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold text-left rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 truncate cursor-pointer"
            >
              {t('header.systeemPrefix')} {effectieveSysteemNaam}
            </button>

            <button
              type="button"
              aria-pressed={isWedstrijdregels}
              onClick={handleToggleWedstrijdregels}
              className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-2 cursor-pointer ${
                isWedstrijdregels
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isWedstrijdregels
                  ? t('header.wedstrijdregelsAan')
                  : t('header.wedstrijdregelsUit')}
              </span>
            </button>

            {onOpenPbn && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenPbn();
                }}
                className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <FolderInput className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{t('header.importeerSpel')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavClick('over')}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <Info className="w-4 h-4 shrink-0" />
              <span>{t('header.overEnSpelregels')}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
