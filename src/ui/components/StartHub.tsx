import { useState, useEffect, type ReactElement } from 'react';
import { Play, Trophy, RotateCcw, Search, History } from 'lucide-react';
import type { CompletedGame } from '../../types/gameHistory';
import { resolveSysteemVoorInspector } from '../../engine/bridge/biddingRuleCatalog';
import { getActiefSysteemIdNZ } from '../../engine/biddingEngine';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import { useTranslation } from '../../i18n';
import { KofiSupportLink } from './SupportAndCredits';

export interface StartHubProps {
  onStartVrijSpel: () => void;
  onOpenToernooien: () => void;
  onOpenInspectorMetSpel: (gameId?: string) => void;
  onOpenGeschiedenis?: () => void;
  aantalGeschiedenisSpellen?: number;
  onHervatTafel?: () => void;
  heeftLopendSpel?: boolean;
  laatsteSpel?: CompletedGame | null;
  actiefSysteemNaam?: string;
  onOpenOver?: () => void;
}

export function StartHub({
  onStartVrijSpel,
  onOpenToernooien,
  onOpenInspectorMetSpel,
  onOpenGeschiedenis,
  aantalGeschiedenisSpellen = 0,
  onHervatTafel,
  heeftLopendSpel = false,
  laatsteSpel,
  actiefSysteemNaam,
  onOpenOver,
}: StartHubProps): ReactElement {
  const { t } = useTranslation();
  const [userPrefs, setUserPrefs] = useState(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setUserPrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const actiefSysteemId = getActiefSysteemIdNZ();
  const actiefSysteem = resolveSysteemVoorInspector(actiefSysteemId);
  const weergaveSysteemNaam = actiefSysteemNaam ?? actiefSysteem.naam;
  const isWedstrijdregels = userPrefs.wedstrijdregels;
  const isDeveloperModus =
    userPrefs.inspectieModus === 'developer' ||
    userPrefs.analyseModus === 'developer';

  return (
    <div
      data-testid="start-hub-container"
      className="max-w-5xl mx-auto space-y-8 py-4 sm:py-6"
    >
      {/* Welkom & Status Overzicht (met gereserveerd logo-slot & CSS-variabelen voor toekomstige achtergrond/laken-textuur) */}
      <div
        data-testid="start-hub-hero-banner"
        className="start-hub-hero-banner relative overflow-hidden bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-4 bg-[image:var(--mybridge-hero-bg-image,none)] bg-cover bg-center"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex items-start sm:items-center gap-4">
            {/* Gereserveerd logo-slot links naast de titel */}
            <div
              data-testid="start-hub-logo-slot"
              aria-hidden="true"
              className="start-hub-logo-slot shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-800 dark:bg-emerald-900/90 border border-emerald-700/60 dark:border-emerald-700/80 shadow-xs flex items-center justify-center select-none"
            >
              <div className="grid grid-cols-2 gap-0.5 text-xs sm:text-sm font-bold leading-none">
                <span className="text-white">♠</span>
                <span className="text-red-300">♥</span>
                <span className="text-red-300">♦</span>
                <span className="text-white">♣</span>
              </div>
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('startHub.welkomTitel')}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t('startHub.welkomSubtitel')}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-1 text-xs">
            <div className="text-slate-500 dark:text-slate-400">
              {t('startHub.actiefBiedsysteemLabel')}{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {weergaveSysteemNaam}
              </strong>
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {t('startHub.wedstrijdregelsLabel')}{' '}
              <strong
                className={
                  isWedstrijdregels
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-indigo-700 dark:text-indigo-400'
                }
              >
                {isWedstrijdregels
                  ? t('startHub.wedstrijdregelsAan')
                  : t('startHub.wedstrijdregelsUit')}
              </strong>
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t('startHub.welkomToelichting')}
        </p>
      </div>

      {/* 3 Keuzekaarten */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Kaart 1: Vrij Spel / Oefenen */}
        <div
          data-testid="start-hub-card-vrij-spel"
          className="flex flex-col justify-between p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-600/60 dark:hover:border-emerald-500/70 hover:shadow-md transition-all space-y-4"
        >
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 flex items-center justify-center text-emerald-800 dark:text-emerald-300">
              <Play className="w-5 h-5 fill-emerald-800 dark:fill-emerald-300" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t('startHub.kaart1Titel')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t('startHub.kaart1Tekst', { systeem: weergaveSysteemNaam })}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="start-hub-vrij-spel-btn"
            onClick={onStartVrijSpel}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer shadow-xs"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{t('startHub.kaart1Knop')}</span>
          </button>
        </div>

        {/* Kaart 2: Toernooien & Competitie */}
        <div
          data-testid="start-hub-card-toernooi"
          className="flex flex-col justify-between p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-600/60 dark:hover:border-amber-500/70 hover:shadow-md transition-all space-y-4"
        >
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 flex items-center justify-center text-amber-800 dark:text-amber-300">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t('startHub.kaart2Titel')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t('startHub.kaart2Tekst')}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="start-hub-toernooi-btn"
            onClick={onOpenToernooien}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer shadow-xs"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{t('startHub.kaart2Knop')}</span>
          </button>
        </div>

        {/* Kaart 3: Verder waar je gebleven was */}
        <div
          data-testid="start-hub-card-verder"
          className="flex flex-col justify-between p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-indigo-600/60 dark:hover:border-indigo-500/70 hover:shadow-md transition-all space-y-4"
        >
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 flex items-center justify-center text-indigo-800 dark:text-indigo-300">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t('startHub.kaart3Titel')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {heeftLopendSpel
                  ? t('startHub.kaart3TekstLopend')
                  : laatsteSpel
                    ? t('startHub.kaart3TekstLaatste', {
                        contract: laatsteSpel.contractString,
                      })
                    : t('startHub.kaart3TekstStandaard')}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {(heeftLopendSpel || onHervatTafel) && (
              <button
                type="button"
                data-testid="start-hub-hervat-spel-btn"
                onClick={onHervatTafel ?? onStartVrijSpel}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 border dark:border-slate-700 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('startHub.hervatSpelKnop')}</span>
              </button>
            )}

            {onOpenGeschiedenis && (
              <button
                type="button"
                data-testid="start-hub-geschiedenis-btn"
                onClick={onOpenGeschiedenis}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {t('startHub.geschiedenisKnop', {
                    count: aantalGeschiedenisSpellen,
                  })}
                </span>
              </button>
            )}

            {isDeveloperModus && (
              <button
                type="button"
                data-testid="start-hub-verder-btn"
                onClick={() => onOpenInspectorMetSpel(laatsteSpel?.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-indigo-900 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Search className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" />
                <span>
                  {laatsteSpel
                    ? t('startHub.bekijkInInspectorKnop', {
                        contract: laatsteSpel.contractString,
                      })
                    : t('startHub.openInspectorKnop')}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bescheiden steunlink & credits-verwijzing */}
      <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <KofiSupportLink compact />
        {onOpenOver && (
          <button
            type="button"
            data-testid="start-hub-over-credits-btn"
            onClick={onOpenOver}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-4 transition-colors cursor-pointer"
          >
            {t('steunEnCredits.overEnCreditsKnop')}
          </button>
        )}
      </div>
    </div>
  );
}
