import { useState, useEffect, useRef, type ReactElement } from 'react';
import { Play, Trophy, RotateCcw, History, FolderInput, Sliders, Users, Globe, HelpCircle } from 'lucide-react';
import type { CompletedGame } from '../../types/gameHistory';
import { resolveSysteemVoorInspector } from '../../engine/bridge/biddingRuleCatalog';
import { resolveBiedTekst } from '../../engine/biddingSchema';
import { getActiefSysteemIdNZ } from '../../engine/biddingEngine';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import { useTranslation } from '../../i18n';
import { MyBridgeIcon } from './MyBridgeLogo';

export interface StartHubProps {
  onStartVrijSpel: () => void;
  onOpenToernooien: () => void;
  onOpenChallenge?: () => void;
  onOpenOnlineTournaments?: () => void;
  onOpenCasualTables?: () => void;
  onOpenInspectorMetSpel?: (gameId?: string) => void;
  onOpenGeschiedenis?: () => void;
  aantalGeschiedenisSpellen?: number;
  onHervatTafel?: () => void;
  heeftLopendSpel?: boolean;
  laatsteSpel?: CompletedGame | null;
  actiefSysteemNaam?: string;
  onImporteerSpel?: () => void;
  onOpenHandwerkplaats?: () => void;
}

export function StartHub({
  onStartVrijSpel,
  onOpenToernooien,
  onOpenChallenge,
  onOpenOnlineTournaments,
  onOpenCasualTables,
  onOpenInspectorMetSpel,
  onOpenGeschiedenis,
  aantalGeschiedenisSpellen = 0,
  onHervatTafel,
  heeftLopendSpel = false,
  laatsteSpel,
  actiefSysteemNaam,
  onImporteerSpel,
  onOpenHandwerkplaats,
}: StartHubProps): ReactElement {
  const { t, taal } = useTranslation();
  const [userPrefs, setUserPrefs] = useState(() =>
    userPreferencesStore.haalVoorkeurenOp()
  );
  const [openHelpCard, setOpenHelpCard] = useState<'vrij-spel' | 'toernooi' | null>(null);
  const [pinnedHelpCard, setPinnedHelpCard] = useState<'vrij-spel' | 'toernooi' | null>(null);
  const helpCard1Ref = useRef<HTMLDivElement | null>(null);
  const helpCard2Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setUserPrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  useEffect(() => {
    if (!openHelpCard && !pinnedHelpCard) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpenHelpCard(null);
        setPinnedHelpCard(null);
      }
    };
    const handleMouseDown = (event: MouseEvent): void => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        (helpCard1Ref.current && helpCard1Ref.current.contains(target)) ||
        (helpCard2Ref.current && helpCard2Ref.current.contains(target))
      ) {
        return;
      }
      setOpenHelpCard(null);
      setPinnedHelpCard(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openHelpCard, pinnedHelpCard]);

  const isHelpOpen1 = openHelpCard === 'vrij-spel' || pinnedHelpCard === 'vrij-spel';
  const isHelpOpen2 = openHelpCard === 'toernooi' || pinnedHelpCard === 'toernooi';

  const actiefSysteemId = getActiefSysteemIdNZ();
  const actiefSysteem = resolveSysteemVoorInspector(actiefSysteemId);
  const weergaveSysteemNaam =
    actiefSysteemNaam ?? resolveBiedTekst(actiefSysteem.naamI18n ?? actiefSysteem.naam, taal);
  const isWedstrijdregels = userPrefs.wedstrijdregels;

  return (
    <div
      data-testid="start-hub-container"
      className="w-full max-w-5xl mx-auto flex-1 flex flex-col space-y-3 sm:space-y-5 pt-1 pb-24 sm:py-3 [@media(orientation:landscape)_and_(max-height:520px)]:space-y-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-0.5"
    >
      {/* Compacte eenregelige introductiebalk (titel/slogan vanaf lg+, op tablet/mobiel alleen compacte statusstrook) */}
      <div
        data-testid="start-hub-hero-banner"
        className="start-hub-hero-banner relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-3.5 py-2 sm:px-5 sm:py-3 [@media(orientation:landscape)_and_(max-height:520px)]:px-3 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 shadow-xs bg-[image:var(--mybridge-hero-bg-image,none)] bg-cover bg-center"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4 [@media(orientation:landscape)_and_(max-height:520px)]:flex-row [@media(orientation:landscape)_and_(max-height:520px)]:items-center">
          <div
            data-testid="start-hub-intro-brand"
            className="hidden lg:flex items-center gap-3 min-w-0"
          >
            {/* MyBridge Classic Light merkicoon verborgen op Mobile Portrait & Mobile Landscape */}
            <div
              data-testid="start-hub-logo-slot"
              aria-hidden="true"
              className="start-hub-logo-slot hidden sm:flex [@media(orientation:landscape)_and_(max-height:520px)]:hidden shrink-0 w-10 h-10 rounded-xl items-center justify-center select-none"
            >
              <MyBridgeIcon size={40} variant="badge" />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <h1 className="font-display text-base sm:text-lg [@media(orientation:landscape)_and_(max-height:520px)]:text-sm font-bold tracking-tight text-[#163E23] dark:text-slate-100 whitespace-nowrap">
                {t('startHub.welkomTitel')}
              </h1>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
                —
              </span>
              <p className="text-xs sm:text-sm [@media(orientation:landscape)_and_(max-height:520px)]:text-xs text-slate-600 dark:text-slate-400">
                {t('startHub.welkomSubtitel')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-start lg:justify-end lg:ml-auto gap-x-3 gap-y-1 text-[11px] sm:text-xs shrink-0 tabular-nums">
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {t('startHub.actiefBiedsysteemLabel')}{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {weergaveSysteemNaam}
              </strong>
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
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
            </span>
          </div>
        </div>
      </div>

      {/* 3 Keuzekaarten (3 kolommen op Desktop, Tablet & Mobile Landscape; subgrid lijnt de 3 gekleurde hoofdknoppen exact op één hoogte uit) */}
      <div
        data-testid="start-hub-cards-grid"
        className="grid grid-cols-1 md:grid-cols-3 md:grid-rows-[auto_auto_1fr] [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-[auto_auto_1fr] gap-3 sm:gap-4 md:gap-y-0 [@media(orientation:landscape)_and_(max-height:520px)]:gap-x-2 [@media(orientation:landscape)_and_(max-height:520px)]:gap-y-0"
      >
        {/* Kaart 1: Vrij Spel */}
        <div
          data-testid="start-hub-card-vrij-spel"
          className="relative flex flex-col md:grid md:row-span-3 md:grid-rows-subgrid [@media(orientation:landscape)_and_(max-height:520px)]:grid [@media(orientation:landscape)_and_(max-height:520px)]:row-span-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-subgrid p-3.5 sm:p-5 [@media(orientation:landscape)_and_(max-height:520px)]:p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-[#1E5631]/55 dark:hover:border-emerald-500/70 hover:shadow-md transition-all"
        >
          <div
            ref={helpCard1Ref}
            className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 [@media(orientation:landscape)_and_(max-height:520px)]:top-1.5 [@media(orientation:landscape)_and_(max-height:520px)]:right-1.5 z-20"
            onMouseEnter={() => setOpenHelpCard('vrij-spel')}
            onMouseLeave={() => {
              if (pinnedHelpCard !== 'vrij-spel') setOpenHelpCard(null);
            }}
          >
            <button
              type="button"
              data-testid="start-hub-card-vrij-spel-help-btn"
              aria-label={t('startHub.kaart1HelpLabel')}
              aria-expanded={isHelpOpen1}
              aria-controls="start-hub-card-vrij-spel-help-popover"
              onClick={() => {
                setPinnedHelpCard((prev) => {
                  const next = prev === 'vrij-spel' ? null : 'vrij-spel';
                  setOpenHelpCard(next);
                  return next;
                });
              }}
              className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-transparent text-slate-300 hover:text-slate-500 focus-visible:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:text-slate-600 dark:hover:text-slate-400 dark:focus-visible:text-slate-300 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <div
              id="start-hub-card-vrij-spel-help-popover"
              data-testid="start-hub-card-vrij-spel-help-popover"
              role="tooltip"
              className={`absolute right-0 top-7 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-lg text-left transition-opacity duration-150 ${
                isHelpOpen1
                  ? 'visible opacity-100 pointer-events-auto'
                  : 'invisible opacity-0 pointer-events-none'
              }`}
            >
              <ul className="space-y-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('startHub.kaart1Knop')}:
                  </span>{' '}
                  {t('startHub.tooltipStartVrijSpel')}
                </li>
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('startHub.importeerSpelKnop')}:
                  </span>{' '}
                  {t('startHub.tooltipImporteerSpel')}
                </li>
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('casualTables.startHubKnop')}:
                  </span>{' '}
                  {t('startHub.tooltipNetwerktafel')}
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-1.5 sm:space-y-2 pb-2.5 sm:pb-4 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1.5">
            <div className="flex items-center gap-2.5 pr-6">
              <div className="w-8 h-8 [@media(orientation:landscape)_and_(max-height:520px)]:w-6 [@media(orientation:landscape)_and_(max-height:520px)]:h-6 rounded-lg bg-[#1E5631]/10 dark:bg-emerald-950/70 flex items-center justify-center text-[#1E5631] dark:text-emerald-300 shrink-0">
                <Play className="w-4 h-4 [@media(orientation:landscape)_and_(max-height:520px)]:w-3 [@media(orientation:landscape)_and_(max-height:520px)]:h-3 fill-[#1E5631] dark:fill-emerald-300" />
              </div>
              <h2 className="font-display text-sm sm:text-base [@media(orientation:landscape)_and_(max-height:520px)]:text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {t('startHub.kaart1Titel')}
              </h2>
            </div>
            <p className="text-xs [@media(orientation:landscape)_and_(max-height:520px)]:text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {t('startHub.kaart1Tekst', { systeem: weergaveSysteemNaam })}
            </p>
          </div>

          <div data-testid="start-hub-primary-action-slot" className="self-start w-full">
            <button
              type="button"
              data-testid="start-hub-vrij-spel-btn"
              title={t('startHub.tooltipStartVrijSpel')}
              onClick={onStartVrijSpel}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-white bg-[#1E5631] hover:bg-[#163E23] rounded-xl transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-white shrink-0" />
              <span>{t('startHub.kaart1Knop')}</span>
            </button>
          </div>

          {Boolean(onImporteerSpel || onOpenCasualTables) ? (
            <div className="space-y-1.5 pt-1.5">
              {onImporteerSpel && (
                <button
                  type="button"
                  data-testid="start-hub-importeer-btn"
                  title={t('startHub.tooltipImporteerSpel')}
                  onClick={onImporteerSpel}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-[#163E23] dark:text-emerald-200 bg-[#1E5631]/8 dark:bg-emerald-950/60 hover:bg-[#1E5631]/14 dark:hover:bg-emerald-900/70 border border-[#1E5631]/20 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <FolderInput className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                  <span>{t('startHub.importeerSpelKnop')}</span>
                </button>
              )}
              {onOpenCasualTables && (
                <button
                  type="button"
                  data-testid="start-hub-casual-tables-btn"
                  title={t('startHub.tooltipNetwerktafel')}
                  onClick={onOpenCasualTables}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-[#163E23] dark:text-emerald-200 bg-[#1E5631]/8 dark:bg-emerald-950/60 hover:bg-[#1E5631]/14 dark:hover:bg-emerald-900/70 border border-[#1E5631]/20 dark:border-emerald-800 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                  <span>{t('casualTables.startHubKnop')}</span>
                </button>
              )}
            </div>
          ) : (
            <div aria-hidden="true" />
          )}
        </div>

        {/* Kaart 2: Toernooien & Competitie */}
        <div
          data-testid="start-hub-card-toernooi"
          className="relative flex flex-col md:grid md:row-span-3 md:grid-rows-subgrid [@media(orientation:landscape)_and_(max-height:520px)]:grid [@media(orientation:landscape)_and_(max-height:520px)]:row-span-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-subgrid p-3.5 sm:p-5 [@media(orientation:landscape)_and_(max-height:520px)]:p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-[#D4AF37]/80 dark:hover:border-amber-500/70 hover:shadow-md transition-all"
        >
          <div
            ref={helpCard2Ref}
            className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 [@media(orientation:landscape)_and_(max-height:520px)]:top-1.5 [@media(orientation:landscape)_and_(max-height:520px)]:right-1.5 z-20"
            onMouseEnter={() => setOpenHelpCard('toernooi')}
            onMouseLeave={() => {
              if (pinnedHelpCard !== 'toernooi') setOpenHelpCard(null);
            }}
          >
            <button
              type="button"
              data-testid="start-hub-card-toernooi-help-btn"
              aria-label={t('startHub.kaart2HelpLabel')}
              aria-expanded={isHelpOpen2}
              aria-controls="start-hub-card-toernooi-help-popover"
              onClick={() => {
                setPinnedHelpCard((prev) => {
                  const next = prev === 'toernooi' ? null : 'toernooi';
                  setOpenHelpCard(next);
                  return next;
                });
              }}
              className="inline-flex items-center justify-center w-6 h-6 rounded-full border border-transparent text-slate-300 hover:text-slate-500 focus-visible:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 dark:text-slate-600 dark:hover:text-slate-400 dark:focus-visible:text-slate-300 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <div
              id="start-hub-card-toernooi-help-popover"
              data-testid="start-hub-card-toernooi-help-popover"
              role="tooltip"
              className={`absolute right-0 top-7 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-lg text-left transition-opacity duration-150 ${
                isHelpOpen2
                  ? 'visible opacity-100 pointer-events-auto'
                  : 'invisible opacity-0 pointer-events-none'
              }`}
            >
              <ul className="space-y-1.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('startHub.kaart2Knop')}:
                  </span>{' '}
                  {t('startHub.tooltipToernooienBots')}
                </li>
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('onlineTournaments.subtabLabel')}:
                  </span>{' '}
                  {t('startHub.tooltipOnlineToernooien')}
                </li>
                <li>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('challenge.startHubKnop')}:
                  </span>{' '}
                  {t('startHub.tooltipDaylong')}
                </li>
              </ul>
            </div>
          </div>

          <div className="space-y-1.5 sm:space-y-2 pb-2.5 sm:pb-4 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1.5">
            <div className="flex items-center gap-2.5 pr-6">
              <div className="w-8 h-8 [@media(orientation:landscape)_and_(max-height:520px)]:w-6 [@media(orientation:landscape)_and_(max-height:520px)]:h-6 rounded-lg bg-[#D4AF37]/18 dark:bg-amber-950/70 flex items-center justify-center text-[#8A6D14] dark:text-amber-300 shrink-0">
                <Trophy className="w-4 h-4 [@media(orientation:landscape)_and_(max-height:520px)]:w-3 [@media(orientation:landscape)_and_(max-height:520px)]:h-3" />
              </div>
              <h2 className="font-display text-sm sm:text-base [@media(orientation:landscape)_and_(max-height:520px)]:text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {t('startHub.kaart2Titel')}
              </h2>
            </div>
            <p className="text-xs [@media(orientation:landscape)_and_(max-height:520px)]:text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {t('startHub.kaart2Tekst')}
            </p>
          </div>

          <div data-testid="start-hub-primary-action-slot" className="self-start w-full">
            <button
              type="button"
              data-testid="start-hub-toernooi-btn"
              title={t('startHub.tooltipToernooienBots')}
              onClick={onOpenToernooien}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-[#163E23] bg-[#D4AF37] hover:bg-[#c5a02c] rounded-xl transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>{t('startHub.kaart2Knop')}</span>
            </button>
          </div>

          {Boolean(onOpenChallenge || onOpenOnlineTournaments) ? (
            <div className="space-y-1.5 pt-1.5">
              {onOpenOnlineTournaments && (
                <button
                  type="button"
                  data-testid="start-hub-online-tournaments-btn"
                  title={t('startHub.tooltipOnlineToernooien')}
                  onClick={onOpenOnlineTournaments}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-[#8A6D14] dark:text-amber-200 bg-[#D4AF37]/12 dark:bg-amber-950/50 hover:bg-[#D4AF37]/22 dark:hover:bg-amber-900/60 border border-[#D4AF37]/40 dark:border-amber-700/70 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('onlineTournaments.subtabLabel')}</span>
                </button>
              )}
              {onOpenChallenge && (
                <button
                  type="button"
                  data-testid="start-hub-daylong-btn"
                  title={t('startHub.tooltipDaylong')}
                  onClick={onOpenChallenge}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-[#8A6D14] dark:text-amber-200 bg-[#D4AF37]/12 dark:bg-amber-950/50 hover:bg-[#D4AF37]/22 dark:hover:bg-amber-900/60 border border-[#D4AF37]/40 dark:border-amber-700/70 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('challenge.startHubKnop')}</span>
                </button>
              )}
            </div>
          ) : (
            <div aria-hidden="true" />
          )}
        </div>

        {/* Kaart 3: Verder, Geschiedenis & Spellen */}
        <div
          data-testid="start-hub-card-verder"
          className="flex flex-col md:grid md:row-span-3 md:grid-rows-subgrid [@media(orientation:landscape)_and_(max-height:520px)]:grid [@media(orientation:landscape)_and_(max-height:520px)]:row-span-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-rows-subgrid p-3.5 sm:p-5 [@media(orientation:landscape)_and_(max-height:520px)]:p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-indigo-600/60 dark:hover:border-indigo-500/70 hover:shadow-md transition-all"
        >
          <div className="space-y-1.5 sm:space-y-2 pb-2.5 sm:pb-4 [@media(orientation:landscape)_and_(max-height:520px)]:pb-1.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 [@media(orientation:landscape)_and_(max-height:520px)]:w-6 [@media(orientation:landscape)_and_(max-height:520px)]:h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 flex items-center justify-center text-indigo-800 dark:text-indigo-300 shrink-0">
                <RotateCcw className="w-4 h-4 [@media(orientation:landscape)_and_(max-height:520px)]:w-3 [@media(orientation:landscape)_and_(max-height:520px)]:h-3" />
              </div>
              <h2 className="font-display text-sm sm:text-base [@media(orientation:landscape)_and_(max-height:520px)]:text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {t('startHub.kaart3Titel')}
              </h2>
            </div>
            <p className="text-xs [@media(orientation:landscape)_and_(max-height:520px)]:text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {t('startHub.kaart3TekstStandaard')}
            </p>
          </div>

          <div data-testid="start-hub-primary-action-slot" className="self-start w-full">
            {(heeftLopendSpel || onHervatTafel) && (
              <button
                type="button"
                data-testid="start-hub-hervat-spel-btn"
                onClick={onHervatTafel ?? onStartVrijSpel}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-xl transition-colors cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>{t('startHub.hervatSpelKnop')}</span>
              </button>
            )}
          </div>

          {Boolean(onOpenGeschiedenis || onOpenHandwerkplaats || onOpenInspectorMetSpel) ? (
            <div className="space-y-1.5 pt-1.5">
              {onOpenGeschiedenis && (
                <button
                  type="button"
                  data-testid="start-hub-geschiedenis-btn"
                  onClick={onOpenGeschiedenis}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>
                    {t('startHub.geschiedenisKnop', {
                      count: aantalGeschiedenisSpellen,
                    })}
                  </span>
                </button>
              )}

              {Boolean(onOpenHandwerkplaats || onOpenInspectorMetSpel) && (
                <button
                  type="button"
                  data-testid="start-hub-handwerkplaats-btn"
                  onClick={() => {
                    if (onOpenHandwerkplaats) {
                      onOpenHandwerkplaats();
                    } else if (onOpenInspectorMetSpel) {
                      onOpenInspectorMetSpel(laatsteSpel?.id);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <Sliders className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400 shrink-0" />
                  <span>{t('startHub.handwerkplaatsKnop')}</span>
                </button>
              )}
            </div>
          ) : (
            <div aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
