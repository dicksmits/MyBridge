import { useState, useEffect, useMemo, useRef, useCallback, type ReactElement } from 'react';
import { Header, type ActieveTab } from './ui/Header';
import { TournamentView } from './ui/TournamentView';
import { GameTable } from './ui/components/GameTable';
import { AppShell } from './ui/components/AppShell';
import { PbnModal } from './ui/components/PbnModal';
import { ConventionManagerView } from './ui/components/ConventionManagerView';
import { StartHub } from './ui/components/StartHub';
import { AnalyseAndComposerView, type AnalyseSubTab } from './ui/components/AnalyseAndComposerView';
import {
  PlayerPreferencesModal,
  VoorkeurenOpgeslagenToast,
} from './ui/components/PlayerPreferencesModal';
import { type ComposerSessionPayload } from './ui/components/HandComposer';
import { MyBridgeIcon } from './ui/components/MyBridgeLogo';
import {
  CheckCircle,
  ChevronLeft,
  Download,
  ExternalLink,
  Info,
  Layers,
  MessageSquare,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { CreditsSection, KofiSupportLink } from './ui/components/SupportAndCredits';
import { BRIDGEWIJS_URL, GITHUB_RELEASES_URL } from './config/support';
import { AlphaFeedbackModal } from './ui/components/AlphaFeedbackModal';
import { PWAInstallButton } from './ui/components/PWAInstallButton';
import { WebUserNoticeModal } from './ui/components/WebUserNoticeModal';
import { UpdateNoticeModal } from './ui/components/UpdateNoticeModal';
import { LiveBridgeTable } from './network/LiveBridgeTable';
import { heeftLiveUrlParams, leesVerbindingsParamsUitUrl } from './network/liveTableState';
import {
  buildLiveSessionHash,
  type LiveSessionLaunchParams,
} from './network/casualTableClient';
import {
  clearStoredParticipantPlayerSlot,
  getStoredTdToken,
  isTournamentTdToken,
  saveStoredTdToken,
  type OnlineTournamentFlag,
} from './network/onlineTournamentClient';
import {
  CasualTableModal,
  type CasualModalView,
} from './ui/components/CasualTableModal';
import { TdDashboard, heeftTdRoute, type TdSession } from './components/TdDashboard';
import {
  clearSuperadminSessionKey,
  isSuperadminQueryActive,
  removeSuperadminFromSearch,
} from './network/superadminClient';
import { SuperadminTdPanel } from './ui/components/SuperadminTdPanel';
import {
  ChallengeLaunchModal,
  type ChallengeSubmitStatus,
} from './ui/components/ChallengePanel';
import {
  challengeBoardToLocalDeal,
  fetchChallengeBoard,
  fetchChallengeStandings,
  finalContractToChallengePayload,
  submitChallengeResult,
  type ChallengeBoard,
  type ChallengeErrorCode,
  type ChallengeStandingEntry,
  type ChallengeSubmitPayload,
} from './network/challengeClient';
import type { FinalContract } from './types/bidding';
import type { SpelState } from './types/pbn';
import {
  historicalBoardToCompletedGame,
  type HistoricalBoard,
  type HistoricalTournament,
} from './engine/tournament/historicalTournament';
import type { LoopschemaData } from './utils/importers/loopschemaImporter';
import type { RollingTournamentStanding } from './engine/tournament/rollingScore';
import {
  kiesWillekeurigPaarNummer,
  haalSpelerPositieVoorBord,
} from './engine/tournament/multiplexClubRotation';
import {
  bepaalClubTafelSystemen,
  laadClubCompetitieState,
  registreerClubSpelResultaat,
  slaClubCompetitieStateOp,
  synchroniseerSpelerSysteemInClubState,
  type ClubCompetitieState,
} from './engine/tournament/clubChampionship';
import { maakStandaardDeck, createDealWithAudit } from './engine/shuffle';
import {
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  registreerActiefSysteemListener,
} from './engine/biddingEngine';
import { addCompletedGame, setActiveGameId, useGameHistory } from './store/gameHistoryStore';
import {
  I18nProvider,
  useTranslation,
  bepaalInitieleAppTaal,
  t,
  type OndersteundeTaal,
} from './i18n';
import { userPreferencesStore } from './stores/userPreferencesStore';
import {
  getOpgeslagenTaalVoorkeur,
  getFreePlayBoardNumber,
  incrementFreePlayBoardNumber,
  bepaalVrijSpelBordConfiguratie,
} from './utils/playerPreferences';
import { abonneerOpSysteemThema, pasThemaToeOpRoot } from './utils/themeManager';
import { parsePbnBiedreeksNaarBids } from './engine/composer/pbnWorkshop';
import {
  handHistoryRecordToSpelState,
  usePersistentHandHistory,
  type HandHistoryRecord,
} from './utils/handHistory';
import { APP_RELEASE_NUMBER, getFormattedVersion } from './config/version';
import { getReleaseNotes } from './data/releaseNotes';
import {
  isViertallenTournament,
  haalKamersUitBord,
} from './engine/tournament/teamsImpTournament';
import {
  maakClubavondReferentie,
  maakInitieleToernooiSessies,
  laadHistorischToernooiInSessies,
  sluitHistorischToernooiInSessies,
  laadClubzittingInSessies,
  sluitClubzittingInSessies,
  registreerBordResultaatInSessies,
  type ClubavondSpeelContext,
  type ToernooiModusSessies,
} from './engine/tournament/clubavondReplay';
import {
  bepaalActieveToernooiTerugBestemming,
  bepaalNavigatieSneltoetsActie,
  bepaalTabWisselDoel,
  duwBrowserHistorie,
  duwOpNavigatieStapel,
  formatTerugLabelVoorSnapshot,
  haalVorigeNavigatieSnapshotOp,
  heeftOpenModalDialogInDom,
  isFormulierInvoerElement,
  isGeldigeNavigatieSnapshot,
  maakNavigatieSnapshot,
  parseSnapshotUitHash,
  popVanNavigatieStapel,
  synchroniseerNavigatieStapelNaExterneNavigatie,
  vervangBrowserHistorie,
  type AnalyseToernooiBronContext,
  type NavigatieSnapshot,
  type ToernooiSubTab,
} from './utils/navigationHistory';

function maakDefaultSpelState(bordNummer?: number): SpelState {
  const deck = maakStandaardDeck();
  const { deal } = createDealWithAudit(deck);
  const config = bepaalVrijSpelBordConfiguratie(bordNummer);
  return {
    event: 'MyBridge Spel',
    site: 'MyBridge App',
    board: config.boardNumber,
    dealer: config.dealer,
    vulnerable: config.vulnerability,
    deal: {
      north: deal.slice(0, 13),
      east: deal.slice(13, 26),
      south: deal.slice(26, 39),
      west: deal.slice(39, 52),
    },
  };
}

function naOndersteundeTaal(taal: string | undefined): OndersteundeTaal {
  return taal === 'en' || taal === 'fr' ? taal : 'nl';
}

function I18nPreferencesSync(): null {
  const { setTaal } = useTranslation();

  useEffect(() => {
    const syncVanStore = () => {
      const storeTaal = naOndersteundeTaal(userPreferencesStore.haalVoorkeurenOp().taal);
      setTaal(storeTaal);
    };
    return userPreferencesStore.abonneer(syncVanStore);
  }, [setTaal]);

  return null;
}

export type OverSubTab = 'overzicht' | 'vernieuwingen' | 'installatie';

function OverMyBridgeView({
  activeSubTab,
  onSubTabChange,
}: {
  activeSubTab: OverSubTab;
  onSubTabChange: (tab: OverSubTab) => void;
}): ReactElement {
  const { t, taal } = useTranslation();
  const releaseNotes = getReleaseNotes(taal);
  const toolsBestandsnaam = `MyBridge-tools-${APP_RELEASE_NUMBER}.zip`;

  const sterkePunten = [
    {
      titel: t('overScherm.punt1Titel'),
      tekst: t('overScherm.punt1Tekst'),
    },
    {
      titel: t('overScherm.punt2Titel'),
      tekst: t('overScherm.punt2Tekst'),
    },
    {
      titel: t('overScherm.punt3Titel'),
      tekst: t('overScherm.punt3Tekst'),
    },
    {
      titel: t('overScherm.punt4Titel'),
      tekst: t('overScherm.punt4Tekst'),
    },
  ];

  const overTabs: Array<{ id: OverSubTab; label: string }> = [
    { id: 'overzicht', label: t('overScherm.tabOverzicht') },
    {
      id: 'vernieuwingen',
      label: t('overScherm.tabVernieuwingen', { versie: releaseNotes.version }),
    },
    { id: 'installatie', label: t('overScherm.tabInstallatie') },
  ];

  return (
    <div
      data-testid="over-mybridge-container"
      className="max-w-3xl mx-auto space-y-4"
    >
      <div
        role="tablist"
        aria-label={t('overScherm.tabsAriaLabel')}
        className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs"
      >
        {overTabs.map((tab) => {
          const isActief = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActief}
              data-testid={`over-tab-${tab.id}`}
              onClick={() => onSubTabChange(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActief
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'overzicht' && (
        <>
          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <MyBridgeIcon size={28} variant="badge" />
                <h1 className="font-display text-lg font-bold tracking-tight text-[#163E23] dark:text-slate-100">
                  {t('overScherm.titel')}
                </h1>
              </div>
              <span
                data-testid="app-version-badge"
                className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0"
              >
                {getFormattedVersion(taal)}
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t('overScherm.introductie')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {sterkePunten.map((punt, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span>{punt.titel}</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {punt.tekst}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section
            data-testid="over-voorbeeldsystemen-sectie"
            className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('overScherm.voorbeeldsystemenTitel')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.precisionNaam')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.precisionKorteInfo')}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {t('overScherm.bridgeTvNaam')}
                  </span>
                  <a
                    data-testid="link-bridgewijs"
                    href={BRIDGEWIJS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    <span>{t('overScherm.bridgeTvLinkLabel')}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.bridgeTvKorteInfo')}
                </p>
              </div>
            </div>
          </section>

          <section
            data-testid="over-alpha-privacy-sectie"
            className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('overScherm.alphaPrivacyTitel')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.alphaPrivacyLokaalTitel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.alphaPrivacyLokaalTekst')}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.alphaPrivacyFeedbackTitel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.alphaPrivacyFeedbackTekst')}
                </p>
              </div>
            </div>
          </section>

          <CreditsSection />
        </>
      )}

      {activeSubTab === 'vernieuwingen' && (
        <div data-testid="over-vernieuwingen-sectie" className="space-y-4">
          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h1 className="font-display text-lg font-bold tracking-tight text-[#163E23] dark:text-slate-100">
                  {t('overScherm.vernieuwingenTitel', { versie: releaseNotes.version })}
                </h1>
              </div>
              <span
                data-testid="app-version-badge"
                className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0"
              >
                {getFormattedVersion(taal)}
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t('overScherm.vernieuwingenIntro')}
            </p>

            <div className="space-y-2 pt-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('overScherm.vernieuwingenHighlightsTitel')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {releaseNotes.highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1"
                  >
                    <div className="flex items-start gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                      <span>{hl.title}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {hl.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {t('overScherm.vernieuwingenChangelogTitel')}
              </h2>
            </div>

            <div className="space-y-3">
              {releaseNotes.changelog.map((categorie) => (
                <div
                  key={categorie.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 space-y-2"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {categorie.title}
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-4">
                    {categorie.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {releaseNotes.previousVersions.length > 0 && (
              <div
                data-testid="over-versiehistorie"
                className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs text-slate-500 dark:text-slate-400"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('overScherm.versieHistorieTitel')}:
                  </span>
                  {releaseNotes.previousVersions.map((ver) => (
                    <span
                      key={ver}
                      className="font-mono tabular-nums px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                    >
                      {ver}
                    </span>
                  ))}
                </div>
                {releaseNotes.archivedChangelogs.map((arch) => (
                  <details
                    key={arch.version}
                    data-testid={`over-archived-changelog-${arch.version.replace(/\s+/g, '-').toLowerCase()}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3"
                  >
                    <summary className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      {arch.version}
                    </summary>
                    <div className="mt-2.5 space-y-2.5">
                      {arch.categories.map((cat) => (
                        <div key={cat.id} className="space-y-1">
                          <h4 className="font-bold text-slate-800 dark:text-slate-100">
                            {cat.title}
                          </h4>
                          <ul className="space-y-1 list-disc pl-4 text-slate-600 dark:text-slate-300">
                            {cat.items.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeSubTab === 'installatie' && (
        <div data-testid="over-installatie-sectie" className="space-y-4">
          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Download className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h1 className="font-display text-lg font-bold tracking-tight text-[#163E23] dark:text-slate-100">
                  {t('overScherm.installatieTitel')}
                </h1>
              </div>
              <span
                data-testid="app-version-badge"
                className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0"
              >
                {getFormattedVersion(taal)}
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {t('overScherm.installatieIntro')}
            </p>
          </section>

          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {t('overScherm.pwaSectieTitel')}
                </h2>
              </div>
              <PWAInstallButton />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.pwaDesktopTitel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.pwaDesktopTekst')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.pwaAndroidTitel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.pwaAndroidTekst')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.pwaIosTitel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.pwaIosTekst')}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 space-y-1">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                {t('overScherm.pwaAutoUpdateTitel')}
              </div>
              <p className="text-xs text-emerald-950/85 dark:text-emerald-100/90 leading-relaxed">
                {t('overScherm.pwaAutoUpdateTekst')}
              </p>
            </div>
          </section>

          <section className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {t('overScherm.desktopSectieTitel')}
                </h2>
              </div>
              <a
                data-testid="over-github-releases-link"
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('overScherm.releasesLinkLabel')}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {t('overScherm.desktopSectieIntro')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.desktopWindowsLabel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.desktopWindowsFormat')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.desktopMacLabel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.desktopMacFormat')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('overScherm.desktopLinuxLabel')}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {t('overScherm.desktopLinuxFormat')}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {t('overScherm.desktopToolsTitel')}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {t('overScherm.desktopToolsTekst', { bestandsnaam: toolsBestandsnaam })}
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function AppFooterContent({
  onOpenOver,
  onOpenFeedback,
  compact = false,
}: {
  onOpenOver: () => void;
  onOpenFeedback: () => void;
  compact?: boolean;
}): ReactElement {
  const { t } = useTranslation();

  return (
    <footer
      data-testid="app-footer"
      className={`mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
        compact
          ? 'hidden'
          : 'py-2.5 px-4 sm:py-3 sm:px-6'
      } [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 text-xs text-slate-500 dark:text-slate-400 transition-colors`}
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MyBridgeIcon size={18} />
          <span className="font-display font-semibold text-[#163E23] dark:text-slate-200">MyBridge</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-400">
            <span className="text-slate-900 dark:text-slate-100">♠</span>{' '}
            <span className="text-red-600 dark:text-red-400">♥</span>{' '}
            <span className="text-red-600 dark:text-red-400">♦</span>{' '}
            <span className="text-slate-900 dark:text-slate-100">♣</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            data-testid="footer-over-btn"
            onClick={onOpenOver}
            className={`inline-flex items-center gap-1 px-2.5 ${
              compact ? 'py-1' : 'py-1.5'
            } rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{t('header.overEnSpelregels')}</span>
          </button>

          <button
            type="button"
            data-testid="alpha-feedback-trigger-btn"
            onClick={onOpenFeedback}
            className={`inline-flex items-center gap-1.5 px-2.5 ${
              compact ? 'py-1' : 'py-1.5'
            } rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 transition-colors cursor-pointer whitespace-nowrap`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>{t('alphaFeedback.triggerKnop')}</span>
          </button>

          <PWAInstallButton />
          <KofiSupportLink compact />
        </div>
      </div>
    </footer>
  );
}

const TOP_TERUG_BALK_TEKSTEN = {
  nl: {
    terugNaarStartscherm: 'Terug naar Startscherm',
    toernooimodus: 'Toernooimodus',
    speeltafelActief: 'Speeltafel Actief',
    biedsysteem: 'Biedsysteem',
    voorkeuren: 'Voorkeuren',
    overMyBridge: 'Over MyBridge',
  },
  en: {
    terugNaarStartscherm: 'Back to Home',
    toernooimodus: 'Tournament Mode',
    speeltafelActief: 'Play Table Active',
    biedsysteem: 'Bidding System',
    voorkeuren: 'Preferences',
    overMyBridge: 'About MyBridge',
  },
  fr: {
    terugNaarStartscherm: "Retour à l'accueil",
    toernooimodus: 'Mode Tournoi',
    speeltafelActief: 'Table de jeu active',
    biedsysteem: "Système d'enchères",
    voorkeuren: 'Préférences',
    overMyBridge: 'À propos de MyBridge',
  },
} as const;

export function TopTerugBalk({
  modus,
  onTerug,
  terugLabel,
  vorigeSnapshot,
}: {
  modus: 'tafel' | 'toernooi' | 'biedsystemen' | 'voorkeuren' | 'over';
  onTerug: () => void;
  terugLabel?: string;
  vorigeSnapshot?: NavigatieSnapshot | null;
}): ReactElement {
  const { taal } = useTranslation();
  const txt = TOP_TERUG_BALK_TEKSTEN[taal] ?? TOP_TERUG_BALK_TEKSTEN.nl;
  const label =
    modus === 'toernooi'
      ? txt.toernooimodus
      : modus === 'biedsystemen'
        ? txt.biedsysteem
        : modus === 'voorkeuren'
          ? txt.voorkeuren
          : modus === 'over'
            ? txt.overMyBridge
            : txt.speeltafelActief;
  const effectiefTerugLabel =
    terugLabel ??
    (vorigeSnapshot !== undefined
      ? formatTerugLabelVoorSnapshot(vorigeSnapshot, taal)
      : txt.terugNaarStartscherm);

  return (
    <div
      data-testid="top-terug-balk"
      className="flex items-center justify-between min-h-[38px] pb-2 border-b border-slate-200 dark:border-slate-800"
    >
      <button
        type="button"
        data-testid="terug-naar-start-hub-btn"
        onClick={onTerug}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span>{effectiefTerugLabel}</span>
      </button>
      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</span>
    </div>
  );
}

export interface AppProps {
  initieleTab?: ActieveTab;
  initieleSpeelModus?: 'hub' | 'tafel' | 'toernooi';
  initieleOverSubTab?: OverSubTab;
  initieleUrlSearch?: string;
  initieleUrlHash?: string;
}

export function App({
  initieleTab,
  initieleSpeelModus,
  initieleOverSubTab,
  initieleUrlSearch,
  initieleUrlHash,
}: AppProps = {}): ReactElement {
  const effectiveUrlSearch =
    initieleUrlSearch !== undefined
      ? initieleUrlSearch
      : typeof window !== 'undefined'
        ? window.location?.search ?? ''
        : '';
  const effectiveUrlHash =
    initieleUrlHash !== undefined
      ? initieleUrlHash
      : typeof window !== 'undefined'
        ? window.location?.hash ?? ''
        : '';
  const initialUrlParams = leesVerbindingsParamsUitUrl(effectiveUrlSearch, effectiveUrlHash);
  const initialCasualJoinTableId =
    !heeftTdRoute(effectiveUrlSearch, effectiveUrlHash) &&
    initialUrlParams.tableId &&
    !initialUrlParams.token &&
    !initialUrlParams.playerToken &&
    !initialUrlParams.debug
      ? initialUrlParams.tableId
      : null;
  const [isSuperadminMode, setIsSuperadminMode] = useState<boolean>(() =>
    isSuperadminQueryActive(effectiveUrlSearch)
  );
  const [isTdMode, setIsTdMode] = useState<boolean>(() =>
    !isSuperadminQueryActive(effectiveUrlSearch) &&
    heeftTdRoute(effectiveUrlSearch, effectiveUrlHash)
  );
  const [tdLaunchTarget, setTdLaunchTarget] = useState<{
    tournamentId: string;
    tdToken: string;
    mode?: 'online' | 'physical';
  } | null>(null);
  const [onlineTournamentsRefreshKey, setOnlineTournamentsRefreshKey] = useState<number>(0);
  // TD-sessie (Bearer token) uitsluitend in React-geheugen; nooit in opslag of back-up.
  const [activeTdSession, setActiveTdSession] = useState<TdSession | null>(null);
  const hasOnlineTournamentQuery = Boolean(
    new URLSearchParams(
      effectiveUrlSearch.startsWith('?') ? effectiveUrlSearch.slice(1) : effectiveUrlSearch
    )
      .get('onlineTournament')
      ?.trim()
  );
  const [isLiveTableMode, setIsLiveTableMode] = useState<boolean>(
    () =>
      !isSuperadminQueryActive(effectiveUrlSearch) &&
      !heeftTdRoute(effectiveUrlSearch, effectiveUrlHash) &&
      !(hasOnlineTournamentQuery && !initialUrlParams.tableId) &&
      !initialCasualJoinTableId &&
      heeftLiveUrlParams(effectiveUrlSearch, effectiveUrlHash)
  );
  const [liveLaunchOverride, setLiveLaunchOverride] = useState<LiveSessionLaunchParams | null>(null);
  const [tdLiveTableTarget, setTdLiveTableTarget] = useState<{
    hash: string;
    tournamentId: string;
    tableId: string;
    tdToken: string;
    openTdCall: OnlineTournamentFlag | null;
  } | null>(null);
  const [isCasualModalOpen, setIsCasualModalOpen] = useState<boolean>(() =>
    Boolean(initialCasualJoinTableId)
  );
  const [casualModalInitialView, setCasualModalInitialView] = useState<CasualModalView>(() =>
    initialCasualJoinTableId ? 'join' : 'lobby'
  );
  const [casualModalTableId, setCasualModalTableId] = useState<string | null>(
    initialCasualJoinTableId
  );
  const hashInit = useMemo(() => {
    if (initieleTab !== undefined || initieleSpeelModus !== undefined) {
      return null;
    }
    if (typeof window === 'undefined') {
      return null;
    }
    return parseSnapshotUitHash(window.location?.hash);
  }, []);

  const [actieveTab, setActieveTab] = useState<ActieveTab>(
    initieleTab ?? hashInit?.actieveTab ?? 'spelen'
  );
  const [speelModus, setSpeelModus] = useState<'hub' | 'tafel' | 'toernooi'>(
    initieleSpeelModus ?? hashInit?.speelModus ?? (hasOnlineTournamentQuery ? 'toernooi' : 'hub')
  );
  const [analyseSubTab, setAnalyseSubTab] = useState<AnalyseSubTab>(
    hashInit?.analyseSubTab ?? 'kaartentafel'
  );
  const [overSubTab, setOverSubTab] = useState<OverSubTab>(
    initieleOverSubTab ?? 'overzicht'
  );
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [actueleSpelState, setActueleSpelState] = useState<SpelState>(() => maakDefaultSpelState());
  const [pbnSpeelReeks, setPbnSpeelReeks] = useState<{
    spellen: SpelState[];
    index: number;
  } | null>(null);
  const [isPbnModalOpen, setIsPbnModalOpen] = useState<boolean>(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [isChallengeModalOpen, setIsChallengeModalOpen] = useState<boolean>(false);
  const [activeChallengeSession, setActiveChallengeSession] = useState<{
    board: ChallengeBoard;
    workerUrl: string;
    playerId: string;
  } | null>(null);
  const [challengeSubmitStatus, setChallengeSubmitStatus] =
    useState<ChallengeSubmitStatus>('idle');
  const [challengeServerScoreNs, setChallengeServerScoreNs] = useState<number | null>(null);
  const [challengeSubmitError, setChallengeSubmitError] = useState<{
    code: ChallengeErrorCode;
    message?: string;
  } | null>(null);
  const [challengeStandings, setChallengeStandings] = useState<ChallengeStandingEntry[]>([]);
  const [challengeFieldSize, setChallengeFieldSize] = useState<number | null>(null);
  const [challengeStandingsLoading, setChallengeStandingsLoading] = useState<boolean>(false);
  const [challengeStandingsError, setChallengeStandingsError] = useState<{
    code: ChallengeErrorCode;
    message?: string;
  } | null>(null);
  const [challengeNextBoardLoading, setChallengeNextBoardLoading] = useState<boolean>(false);
  const [challengeNextBoardError, setChallengeNextBoardError] = useState<{
    code: ChallengeErrorCode;
    message?: string;
  } | null>(null);
  const challengeSubmitInFlightRef = useRef<boolean>(false);
  const lastChallengePayloadRef = useRef<ChallengeSubmitPayload | null>(null);

  const { games, activeGameId } = useGameHistory();
  const persistedHistory = usePersistentHandHistory();

  useEffect(() => {
    let actief = true;
    const pasHuidigeThemaToe = () => {
      const prefs = userPreferencesStore.haalVoorkeurenOp();
      pasThemaToeOpRoot(prefs.theme);
    };

    pasHuidigeThemaToe();
    const unsubscribePrefs = userPreferencesStore.abonneer(pasHuidigeThemaToe);
    const unsubscribeOs = abonneerOpSysteemThema(() => {
      if ((userPreferencesStore.haalVoorkeurenOp().theme ?? 'system') === 'system') {
        pasHuidigeThemaToe();
      }
    });

    void userPreferencesStore.initialiseer().then(() => {
      if (actief) {
        pasHuidigeThemaToe();
        setClubCompetitieState((prev) => {
          const synced = synchroniseerSpelerSysteemInClubState(prev);
          if (synced !== prev) {
            slaClubCompetitieStateOp(synced);
          }
          return synced;
        });
        setRefreshKey((prev) => prev + 1);
      }
    });
    const unsubscribeSysteem = registreerActiefSysteemListener(() => {
      setClubCompetitieState((prev) => {
        const synced = synchroniseerSpelerSysteemInClubState(prev);
        if (synced !== prev) {
          slaClubCompetitieStateOp(synced);
        }
        return synced;
      });
    });
    return () => {
      actief = false;
      unsubscribePrefs();
      unsubscribeOs();
      unsubscribeSysteem();
    };
  }, []);

  const [toernooiSessies, setToernooiSessies] = useState<ToernooiModusSessies>(() =>
    maakInitieleToernooiSessies()
  );
  const importedTournament = toernooiSessies.historisch.tournament;
  const tournamentStanding = toernooiSessies.historisch.standing;
  const activeTournamentBoardIndex = toernooiSessies.historisch.activeBoardIndex;
  const clubzittingTournament = toernooiSessies.clubzitting.tournament;
  const clubzittingStanding = toernooiSessies.clubzitting.standing;
  const selectedClubavondLijn = toernooiSessies.clubzitting.selectedLijn;
  const selectedClubavondPaarId = toernooiSessies.clubzitting.selectedPaarId;

  const setTournamentStanding = (
    updater:
      | RollingTournamentStanding
      | undefined
      | ((prev: RollingTournamentStanding | undefined) => RollingTournamentStanding | undefined)
  ) => {
    setToernooiSessies((prev) => ({
      ...prev,
      historisch: {
        ...prev.historisch,
        standing: typeof updater === 'function' ? updater(prev.historisch.standing) : updater,
      },
    }));
  };

  const setActiveTournamentBoardIndex = (index: number) => {
    setToernooiSessies((prev) => ({
      ...prev,
      historisch: {
        ...prev.historisch,
        activeBoardIndex: index,
      },
    }));
  };

  const setSelectedClubavondLijn = (lijn: string | null) => {
    setToernooiSessies((prev) => ({
      ...prev,
      clubzitting: {
        ...prev.clubzitting,
        selectedLijn: lijn,
      },
    }));
  };

  const setSelectedClubavondPaarId = (paarId: string | null) => {
    setToernooiSessies((prev) => ({
      ...prev,
      clubzitting: {
        ...prev.clubzitting,
        selectedPaarId: paarId,
      },
    }));
  };

  const [importedLoopschema, setImportedLoopschema] = useState<LoopschemaData | null>(null);
  const [tournamentSessionKey, setTournamentSessionKey] = useState<number>(0);
  const [historischAlleenZuid, setHistorischAlleenZuid] = useState<boolean>(false);
  const [activeTournamentBoard, setActiveTournamentBoard] = useState<HistoricalBoard | null>(null);
  const [activeTournamentSubTab, setActiveTournamentSubTab] = useState<ToernooiSubTab>(
    hashInit?.toernooiSubTab ?? (hasOnlineTournamentQuery ? 'online' : 'training')
  );
  const [clubCompetitieState, setClubCompetitieState] = useState<ClubCompetitieState>(() =>
    laadClubCompetitieState()
  );
  const [activeClubBordContext, setActiveClubBordContext] = useState<{
    boardNumber: number;
    spelerPaarNummer: number;
    spelerPositieNl: 'Zuid' | 'West';
    toernooiTitel: string;
    tegenstanderSysteemId?: string;
  } | null>(null);
  const [laatstGespeeldClubBordNummer, setLaatstGespeeldClubBordNummer] = useState<
    number | undefined
  >(undefined);
  const [activeClubavondContext, setActiveClubavondContext] =
    useState<ClubavondSpeelContext | null>(null);
  const [analyseToernooiBronContext, setAnalyseToernooiBronContext] =
    useState<AnalyseToernooiBronContext | null>(null);
  const [voorkeurenOpgeslagenToastOpen, setVoorkeurenOpgeslagenToastOpen] =
    useState<boolean>(false);

  useEffect(() => {
    if (!voorkeurenOpgeslagenToastOpen) return;
    const timer = window.setTimeout(() => {
      setVoorkeurenOpgeslagenToastOpen(false);
    }, 2800);
    return () => {
      window.clearTimeout(timer);
    };
  }, [voorkeurenOpgeslagenToastOpen]);

  const isApplyingPopstateRef = useRef<boolean>(false);
  const hasMountedNavRef = useRef<boolean>(false);
  const hasActiefToernooiBordRef = useRef<boolean>(false);
  const hasActiefClubBordRef = useRef<boolean>(false);
  hasActiefToernooiBordRef.current = activeTournamentBoard !== null;
  hasActiefClubBordRef.current = activeClubBordContext !== null;
  const huidigeBordContext: 'vrij' | 'toernooi' | 'club' | null =
    speelModus !== 'tafel'
      ? null
      : activeClubBordContext !== null
        ? 'club'
        : activeTournamentBoard !== null
          ? 'toernooi'
          : 'vrij';

  const huidigeNavigatieSnapshot: NavigatieSnapshot = useMemo(
    () =>
      maakNavigatieSnapshot({
        actieveTab,
        speelModus,
        analyseSubTab,
        toernooiSubTab: activeTournamentSubTab,
        bordActief: huidigeBordContext,
      }),
    [actieveTab, speelModus, analyseSubTab, activeTournamentSubTab, huidigeBordContext]
  );

  const [navigatieStapel, setNavigatieStapel] = useState<NavigatieSnapshot[]>(() => [
    huidigeNavigatieSnapshot,
  ]);
  const navigatieStapelRef = useRef<NavigatieSnapshot[]>(navigatieStapel);
  navigatieStapelRef.current = navigatieStapel;
  const isApplyingBackNavRef = useRef<boolean>(false);

  const vorigeNavigatieSnapshot = useMemo(
    () => haalVorigeNavigatieSnapshotOp(navigatieStapel),
    [navigatieStapel]
  );

  const pasNavigatieSnapshotToe = useCallback((snapshot: Partial<NavigatieSnapshot>) => {
    isApplyingPopstateRef.current = true;
    if (snapshot.actieveTab) {
      setActieveTab(snapshot.actieveTab);
    }
    if (snapshot.speelModus) {
      if (snapshot.speelModus !== 'tafel') {
        setActiveTournamentBoard(null);
        setActiveClubBordContext(null);
        setActiveClubavondContext(null);
        setSpeelModus(snapshot.speelModus);
      } else if (
        (snapshot.bordActief === 'toernooi' && !hasActiefToernooiBordRef.current) ||
        (snapshot.bordActief === 'club' && !hasActiefClubBordRef.current)
      ) {
        setSpeelModus('toernooi');
      } else {
        setSpeelModus('tafel');
      }
    }
    if (snapshot.analyseSubTab) {
      setAnalyseSubTab(snapshot.analyseSubTab);
    }
    if (snapshot.toernooiSubTab) {
      setActiveTournamentSubTab(snapshot.toernooiSubTab);
    }
  }, []);

  const isPbnModalOpenRef = useRef<boolean>(false);
  const isFeedbackModalOpenRef = useRef<boolean>(false);
  isPbnModalOpenRef.current = isPbnModalOpen;
  isFeedbackModalOpenRef.current = isFeedbackModalOpen;

  const wisActieveBordContexten = useCallback(() => {
    setActiveTournamentBoard(null);
    setActiveClubBordContext(null);
    setActiveClubavondContext(null);
    setPbnSpeelReeks(null);
    setActiveChallengeSession(null);
    setChallengeSubmitStatus('idle');
    setChallengeServerScoreNs(null);
    setChallengeSubmitError(null);
    setChallengeStandings([]);
    setChallengeFieldSize(null);
    setChallengeStandingsError(null);
    setChallengeNextBoardLoading(false);
    setChallengeNextBoardError(null);
    lastChallengePayloadRef.current = null;
    challengeSubmitInFlightRef.current = false;
  }, []);

  const handleGaTerug = useCallback(() => {
    const { doel, volgendeStapel } = popVanNavigatieStapel(navigatieStapelRef.current);
    isApplyingBackNavRef.current = true;
    navigatieStapelRef.current = volgendeStapel;
    setNavigatieStapel(volgendeStapel);
    pasNavigatieSnapshotToe(doel);
    vervangBrowserHistorie(doel);
  }, [pasNavigatieSnapshotToe]);

  useEffect(() => {
    if (typeof window === 'undefined' || isLiveTableMode || isTdMode) {
      return;
    }
    vervangBrowserHistorie(huidigeNavigatieSnapshot);

    const handlePopstate = (event: PopStateEvent) => {
      if (isGeldigeNavigatieSnapshot(event.state)) {
        pasNavigatieSnapshotToe(event.state);
        return;
      }
      const parsed = parseSnapshotUitHash(window.location?.hash);
      if (parsed) {
        pasNavigatieSnapshotToe(parsed);
      }
    };

    const handleHashChange = () => {
      const parsed = parseSnapshotUitHash(window.location?.hash);
      if (parsed) {
        pasNavigatieSnapshotToe(parsed);
      }
    };

    const isOpStartschermZonderGeschiedenis = (): boolean => {
      const huidigeStapel = navigatieStapelRef.current;
      const top = huidigeStapel[huidigeStapel.length - 1];
      return (
        huidigeStapel.length < 2 &&
        top?.actieveTab === 'spelen' &&
        top?.speelModus === 'hub'
      );
    };

    const handleDesktopNavigatieSneltoets = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const heeftAppModalOpen = isPbnModalOpenRef.current || isFeedbackModalOpenRef.current;
      const heeftOpenOverlay = heeftAppModalOpen || heeftOpenModalDialogInDom();
      const actie = bepaalNavigatieSneltoetsActie({
        key: event.key,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        isInFormulierVeld: isFormulierInvoerElement(event.target),
        heeftOpenOverlay,
        opStartschermZonderGeschiedenis: isOpStartschermZonderGeschiedenis(),
      });

      if (actie === 'sluit-overlay') {
        if (isFeedbackModalOpenRef.current) {
          event.preventDefault();
          setIsFeedbackModalOpen(false);
        } else if (isPbnModalOpenRef.current) {
          event.preventDefault();
          setIsPbnModalOpen(false);
        }
        return;
      }

      if (actie === 'terug') {
        event.preventDefault();
        handleGaTerug();
      }
    };

    const handleExterneTerugActie = () => {
      const heeftOpenOverlay =
        isPbnModalOpenRef.current ||
        isFeedbackModalOpenRef.current ||
        heeftOpenModalDialogInDom();
      const actiefElement = typeof document !== 'undefined' ? document.activeElement : null;
      if (
        heeftOpenOverlay ||
        isFormulierInvoerElement(actiefElement) ||
        isOpStartschermZonderGeschiedenis()
      ) {
        return;
      }
      handleGaTerug();
    };

    window.addEventListener('popstate', handlePopstate);
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleDesktopNavigatieSneltoets);
    window.addEventListener('mybridge:navigate-back', handleExterneTerugActie);
    return () => {
      window.removeEventListener('popstate', handlePopstate);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleDesktopNavigatieSneltoets);
      window.removeEventListener('mybridge:navigate-back', handleExterneTerugActie);
    };
  }, [handleGaTerug, isLiveTableMode, isTdMode, pasNavigatieSnapshotToe]);

  useEffect(() => {
    if (!hasMountedNavRef.current) {
      hasMountedNavRef.current = true;
      return;
    }
    if (isApplyingBackNavRef.current) {
      isApplyingBackNavRef.current = false;
      isApplyingPopstateRef.current = false;
      return;
    }
    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      setNavigatieStapel((prev) =>
        synchroniseerNavigatieStapelNaExterneNavigatie(prev, huidigeNavigatieSnapshot)
      );
      return;
    }
    if (isLiveTableMode || isTdMode) {
      return;
    }
    setNavigatieStapel((prev) => duwOpNavigatieStapel(prev, huidigeNavigatieSnapshot));
    duwBrowserHistorie(huidigeNavigatieSnapshot);
  }, [huidigeNavigatieSnapshot, isLiveTableMode, isTdMode]);

  const handleNieuwSpel = () => {
    const volgendBord =
      speelModus === 'tafel' && activeTournamentBoard === null && activeClubBordContext === null
        ? incrementFreePlayBoardNumber(actueleSpelState.board)
        : getFreePlayBoardNumber();
    setActiveTournamentBoard(null);
    setActiveClubBordContext(null);
    setActiveClubavondContext(null);
    setAnalyseToernooiBronContext(null);
    setPbnSpeelReeks(null);
    setActiveChallengeSession(null);
    setChallengeSubmitStatus('idle');
    setChallengeServerScoreNs(null);
    setChallengeSubmitError(null);
    setChallengeStandings([]);
    setChallengeFieldSize(null);
    setChallengeStandingsError(null);
    setChallengeNextBoardLoading(false);
    setChallengeNextBoardError(null);
    lastChallengePayloadRef.current = null;
    challengeSubmitInFlightRef.current = false;
    setActueleSpelState(maakDefaultSpelState(volgendBord));
    setSpeelModus('tafel');
    setActieveTab('spelen');
    setRefreshKey((prev) => prev + 1);
  };

  const handleImporteerSpelState = (state: SpelState, alleStates?: SpelState[]) => {
    setActiveTournamentBoard(null);
    setActiveClubBordContext(null);
    setActiveClubavondContext(null);
    setAnalyseToernooiBronContext(null);
    if (alleStates && alleStates.length > 1) {
      setPbnSpeelReeks({ spellen: alleStates, index: 0 });
      setActueleSpelState(alleStates[0]);
    } else {
      setPbnSpeelReeks(null);
      setActueleSpelState(state);
    }
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSelecteerPbnReeksIndex = (volgendeIndex: number) => {
    if (!pbnSpeelReeks) return;
    const veilig = Math.max(0, Math.min(pbnSpeelReeks.spellen.length - 1, volgendeIndex));
    const doelSpel = pbnSpeelReeks.spellen[veilig];
    if (!doelSpel) return;
    setPbnSpeelReeks({ spellen: pbnSpeelReeks.spellen, index: veilig });
    setActueleSpelState(doelSpel);
    setRefreshKey((prev) => prev + 1);
  };

  const handleHistorischAlleenZuidChange = (nextVal: boolean) => {
    setHistorischAlleenZuid(nextVal);
    setToernooiSessies((prev) => {
      const currentStanding = prev.historisch.standing;
      if (!currentStanding) return prev;
      if (nextVal) {
        const nextStanding: RollingTournamentStanding = { ...currentStanding };
        delete nextStanding.spelerPaarNummer;
        return {
          ...prev,
          historisch: {
            ...prev.historisch,
            standing: nextStanding,
          },
        };
      }
      if (currentStanding.spelerPaarNummer !== undefined) return prev;
      return {
        ...prev,
        historisch: {
          ...prev.historisch,
          standing: {
            ...currentStanding,
            spelerPaarNummer: kiesWillekeurigPaarNummer(),
          },
        },
      };
    });
  };

  const handleImporteerToernooi = (tournament: HistoricalTournament) => {
    setToernooiSessies((prev) =>
      laadHistorischToernooiInSessies(
        prev,
        tournament,
        historischAlleenZuid ? undefined : kiesWillekeurigPaarNummer()
      )
    );
    setActiveTournamentBoard(null);
    setActiveTournamentSubTab('training');
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleSluitToernooi = () => {
    setToernooiSessies((prev) => sluitHistorischToernooiInSessies(prev));
    if (!activeClubavondContext) {
      setActiveTournamentBoard(null);
    }
  };

  const handleImporteerClubzitting = (tournament: HistoricalTournament) => {
    setToernooiSessies((prev) => laadClubzittingInSessies(prev, tournament));
    setActiveClubavondContext(null);
    setActiveTournamentSubTab('clubavond');
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleSluitClubzitting = () => {
    setToernooiSessies((prev) => sluitClubzittingInSessies(prev));
    if (activeClubavondContext) {
      setActiveClubavondContext(null);
      setActiveTournamentBoard(null);
    }
  };

  const handleImporteerLoopschema = (schema: LoopschemaData) => {
    setImportedLoopschema(schema);
    setTournamentSessionKey((prev) => prev + 1);
    setIsTdMode(true);
  };

  const handleBekijkAnalyse = (gameId: string) => {
    if (activeClubBordContext) {
      setAnalyseToernooiBronContext({
        modus: 'clubcompetitie',
        bordNummer: activeClubBordContext.boardNumber,
        toernooiTitel: activeClubBordContext.toernooiTitel,
      });
    } else if (activeClubavondContext) {
      setAnalyseToernooiBronContext({
        modus: 'clubavond',
        bordNummer: activeClubavondContext.boardNumber,
        boardIndex: activeClubavondContext.boardIndex,
        toernooiTitel: activeClubavondContext.toernooiTitel,
      });
    } else if (activeTournamentBoard) {
      setAnalyseToernooiBronContext({
        modus: 'training',
        bordNummer: activeTournamentBoard.boardNumber,
        boardIndex: activeTournamentBoardIndex,
        toernooiTitel: importedTournament?.title,
      });
    } else {
      setAnalyseToernooiBronContext(null);
    }
    setActiveGameId(gameId);
    setActieveTab('analyse');
    setAnalyseSubTab('kaartentafel');
  };

  const handleSpeelHistorischBord = (board: HistoricalBoard, boardIndex?: number) => {
    setActiveClubBordContext(null);
    setActiveClubavondContext(null);
    setActiveTournamentBoard(board);
    setActiveTournamentSubTab('training');
    if (boardIndex !== undefined) {
      setActiveTournamentBoardIndex(boardIndex);
    }
    setActueleSpelState({
      event: importedTournament?.title || t('toernooiUiExtra.historischToernooiFallback'),
      site: 'MyBridge App',
      board: board.boardNumber,
      dealer: board.dealer,
      vulnerable: board.vulnerability,
      deal: board.deal,
      // In toernooimodus moet het spel volledig door de speler gespeeld worden:
      // Geen vooraf ingevulde biedingen of contracten!
    });
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSpeelClubavondBord = (
    board: HistoricalBoard,
    context: ClubavondSpeelContext
  ) => {
    setActiveClubBordContext(null);
    setActiveClubavondContext(context);
    setActiveTournamentBoard(board);
    setToernooiSessies((prev) => ({
      ...prev,
      clubzitting: {
        ...prev.clubzitting,
        activeBoardIndex: context.boardIndex,
      },
    }));
    setActiveTournamentSubTab('clubavond');
    setActueleSpelState({
      event: context.toernooiTitel,
      site: 'MyBridge App',
      board: board.boardNumber,
      dealer: board.dealer,
      vulnerable: board.vulnerability,
      deal: board.deal,
    });
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSpeelClubBord = (
    board: HistoricalBoard,
    clubContext: {
      boardNumber: number;
      spelerPaarNummer: number;
      spelerPositieNl: 'Zuid' | 'West';
      toernooiTitel: string;
      tegenstanderSysteemId?: string;
    }
  ) => {
    setActiveTournamentBoard(null);
    setActiveClubavondContext(null);
    setActiveClubBordContext(clubContext);
    setActiveTournamentSubTab('clubcompetitie');
    setActueleSpelState({
      event: clubContext.toernooiTitel,
      site: 'MyBridge App',
      board: board.boardNumber,
      dealer: board.dealer,
      vulnerable: board.vulnerability,
      deal: board.deal,
    });
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const verversChallengeTussenstand = useCallback(
    async (session: { board: ChallengeBoard; workerUrl: string; playerId: string }) => {
      setChallengeStandingsLoading(true);
      setChallengeStandingsError(null);
      const standingsRes = await fetchChallengeStandings(
        session.board.challengeId,
        session.board.boardNo,
        { workerUrl: session.workerUrl }
      );
      setChallengeStandingsLoading(false);
      if (!standingsRes.ok) {
        setChallengeStandingsError({
          code: standingsRes.errorCode,
          message: standingsRes.errorMessage,
        });
        return;
      }
      setChallengeStandings(standingsRes.entries);
      setChallengeFieldSize(standingsRes.fieldSize ?? null);
    },
    []
  );

  const verstuurChallengeResultaat = useCallback(
    async (
      session: { board: ChallengeBoard; workerUrl: string; playerId: string },
      payload: ChallengeSubmitPayload
    ) => {
      if (challengeSubmitInFlightRef.current) return;
      challengeSubmitInFlightRef.current = true;
      lastChallengePayloadRef.current = payload;
      setChallengeSubmitStatus('submitting');
      setChallengeSubmitError(null);
      try {
        const res = await submitChallengeResult(
          session.board.challengeId,
          session.board.boardNo,
          payload,
          { workerUrl: session.workerUrl }
        );
        if (!res.ok) {
          setChallengeSubmitStatus('error');
          setChallengeSubmitError({ code: res.errorCode, message: res.errorMessage });
          return;
        }
        setChallengeServerScoreNs(res.entry.scoreNS);
        setChallengeSubmitStatus(res.duplicate ? 'duplicate' : 'submitted');
        await verversChallengeTussenstand(session);
      } finally {
        challengeSubmitInFlightRef.current = false;
      }
    },
    [verversChallengeTussenstand]
  );

  const handleStartChallengeBoard = useCallback(
    (payload: { board: ChallengeBoard; workerUrl: string; playerId: string }) => {
      wisActieveBordContexten();
      const { deal, dealer, vulnerability } = challengeBoardToLocalDeal(payload.board);
      setActiveChallengeSession(payload);
      setChallengeSubmitStatus('idle');
      setChallengeServerScoreNs(null);
      setChallengeSubmitError(null);
      setChallengeStandings([]);
      setChallengeFieldSize(null);
      setChallengeStandingsError(null);
      lastChallengePayloadRef.current = null;
      challengeSubmitInFlightRef.current = false;
      setActueleSpelState({
        event: `Daylong ${payload.board.challengeId}`,
        site: 'MyBridge App',
        board: payload.board.boardNo,
        dealer,
        vulnerable: vulnerability,
        deal,
      });
      setIsChallengeModalOpen(false);
      setActieveTab('spelen');
      setSpeelModus('tafel');
      setRefreshKey((prev) => prev + 1);
    },
    [wisActieveBordContexten]
  );

  const handleNextChallengeBoard = useCallback(async () => {
    if (!activeChallengeSession || challengeNextBoardLoading) return;
    setChallengeNextBoardLoading(true);
    setChallengeNextBoardError(null);
    const nextBoardNo = activeChallengeSession.board.boardNo + 1;
    const res = await fetchChallengeBoard(
      activeChallengeSession.board.challengeId,
      nextBoardNo,
      { workerUrl: activeChallengeSession.workerUrl }
    );
    setChallengeNextBoardLoading(false);
    if (!res.ok) {
      setChallengeNextBoardError({ code: res.errorCode, message: res.errorMessage });
      return;
    }
    handleStartChallengeBoard({
      board: res.board,
      workerUrl: activeChallengeSession.workerUrl,
      playerId: activeChallengeSession.playerId,
    });
  }, [activeChallengeSession, challengeNextBoardLoading, handleStartChallengeBoard]);

  const handleSpelVoltooid = (result: {
    scoreNs: number;
    contract?: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    tricks?: number;
    openingLead?: string;
    finalContract?: FinalContract | null;
    tricksWon?: { NS: number; EW: number };
    isClaim?: boolean;
  }) => {
    if (activeChallengeSession) {
      if (!result.finalContract || !result.tricksWon) {
        setChallengeSubmitStatus('passed_out');
        void verversChallengeTussenstand(activeChallengeSession);
        return;
      }
      const submitPayload = finalContractToChallengePayload(
        result.finalContract,
        result.tricksWon,
        activeChallengeSession.playerId,
        activeChallengeSession.board.verificationHash,
        result.isClaim ? 'claim' : 'tricks'
      );
      void verstuurChallengeResultaat(activeChallengeSession, submitPayload);
      return;
    }
    if (activeClubBordContext) {
      setLaatstGespeeldClubBordNummer(activeClubBordContext.boardNumber);
      setClubCompetitieState((prev) =>
        registreerClubSpelResultaat(prev, {
          boardNumber: activeClubBordContext.boardNumber,
          contract: result.contract || 'Pas',
          declarer: result.declarer,
          openingLead: result.openingLead,
          tricksMade: result.tricks,
          scoreNs: result.scoreNs,
        })
      );
      return;
    }
    if (activeClubavondContext && activeTournamentBoard) {
      setToernooiSessies((prev) =>
        registreerBordResultaatInSessies(
          prev,
          'clubzitting',
          activeTournamentBoard,
          result.scoreNs,
          {
            contract: result.contract,
            declarer: result.declarer,
            tricks: result.tricks,
            playerSeat: activeClubavondContext.richting === 'EW' ? 'W' : 'S',
            playedLine: activeClubavondContext.richting,
            fallbackPaarNummer: activeClubavondContext.spelerPaarNummer,
          }
        )
      );
      return;
    }
    if (activeTournamentBoard) {
      setToernooiSessies((prev) =>
        registreerBordResultaatInSessies(
          prev,
          'historisch',
          activeTournamentBoard,
          result.scoreNs,
          {
            contract: result.contract,
            declarer: result.declarer,
            tricks: result.tricks,
            playerSeat: historischAlleenZuid ? 'S' : undefined,
            playedLine: historischAlleenZuid ? 'NS' : undefined,
            fallbackPaarNummer: historischAlleenZuid
              ? undefined
              : (tournamentStanding?.spelerPaarNummer ?? kiesWillekeurigPaarNummer()),
          }
        )
      );
    }
  };

  const actieveToernooiTerugBestemming = bepaalActieveToernooiTerugBestemming({
    heeftClubCompetitieBord: activeClubBordContext !== null,
    heeftClubzittingContext: activeClubavondContext !== null,
    heeftHistorischToernooiBord: activeTournamentBoard !== null,
  });

  const handleTerugNaarToernooi = () => {
    const doelSubTab = actieveToernooiTerugBestemming.toernooiSubTab;
    const vorige = haalVorigeNavigatieSnapshotOp(navigatieStapelRef.current);
    if (
      vorige?.actieveTab === 'spelen' &&
      vorige.speelModus === 'toernooi' &&
      (doelSubTab === null || vorige.toernooiSubTab === doelSubTab)
    ) {
      handleGaTerug();
      return;
    }
    setActiveTournamentBoard(null);
    setActiveClubBordContext(null);
    setActiveClubavondContext(null);
    if (doelSubTab) {
      setActiveTournamentSubTab(doelSubTab);
    }
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleReplayBoardInAnalysetafel = (board: HistoricalBoard, boardIndex?: number) => {
    if (boardIndex !== undefined) {
      setActiveTournamentBoardIndex(boardIndex);
    }
    setActiveTournamentSubTab('training');
    setAnalyseToernooiBronContext({
      modus: 'training',
      bordNummer: board.boardNumber,
      boardIndex,
      toernooiTitel: importedTournament?.title,
    });
    const completed = historicalBoardToCompletedGame(board, importedTournament?.title);
    addCompletedGame(completed);
    setActiveGameId(completed.id);
    setActieveTab('analyse');
    setAnalyseSubTab('kaartentafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleReplayClubBordInAnalysetafel = (board: HistoricalBoard, boardIndex?: number) => {
    setActiveTournamentSubTab('clubcompetitie');
    setLaatstGespeeldClubBordNummer(board.boardNumber);
    const titel = t('toernooiUiExtra.competitieLijnTitel', {
      lijn: clubCompetitieState.spelerLijn,
    });
    setAnalyseToernooiBronContext({
      modus: 'clubcompetitie',
      bordNummer: board.boardNumber,
      boardIndex,
      toernooiTitel: titel,
    });
    const completed = historicalBoardToCompletedGame(board, titel);
    addCompletedGame(completed);
    setActiveGameId(completed.id);
    setActieveTab('analyse');
    setAnalyseSubTab('kaartentafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleReplayClubavondBordInAnalysetafel = (
    board: HistoricalBoard,
    context: ClubavondSpeelContext
  ) => {
    setToernooiSessies((prev) => ({
      ...prev,
      clubzitting: {
        ...prev.clubzitting,
        activeBoardIndex: context.boardIndex,
      },
    }));
    setActiveTournamentSubTab('clubavond');
    setAnalyseToernooiBronContext({
      modus: 'clubavond',
      bordNummer: board.boardNumber,
      boardIndex: context.boardIndex,
      toernooiTitel: context.toernooiTitel,
    });
    const basis = historicalBoardToCompletedGame(board, context.toernooiTitel);
    const standingResult =
      clubzittingStanding &&
      (!clubzittingStanding.tournamentId ||
        clubzittingStanding.tournamentId === clubzittingTournament?.id)
        ? clubzittingStanding.results[board.boardNumber]
        : undefined;
    const leiderUitStanding: 'Noord' | 'Oost' | 'Zuid' | 'West' | null =
      standingResult?.declarer === 'N'
        ? 'Noord'
        : standingResult?.declarer === 'E'
          ? 'Oost'
          : standingResult?.declarer === 'S'
            ? 'Zuid'
            : standingResult?.declarer === 'W'
              ? 'West'
              : basis.leider;
    const scoreUitStanding =
      standingResult !== undefined
        ? leiderUitStanding === 'Oost' || leiderUitStanding === 'West'
          ? -standingResult.scoreNs
          : standingResult.scoreNs
        : basis.score;
    const completed = {
      ...basis,
      ...(standingResult
        ? {
            contractString: standingResult.contract ?? basis.contractString,
            leider: leiderUitStanding,
            tricksMade: standingResult.tricks ?? basis.tricksMade,
            score: scoreUitStanding,
          }
        : {}),
      clubavondReferentie: maakClubavondReferentie(context),
    };
    addCompletedGame(completed);
    setActiveGameId(completed.id);
    setActieveTab('analyse');
    setAnalyseSubTab('kaartentafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleTerugNaarToernooiBron = (bron: AnalyseToernooiBronContext) => {
    wisActieveBordContexten();
    setAnalyseToernooiBronContext(null);
    if (bron.modus === 'clubcompetitie') {
      if (bron.bordNummer !== undefined) {
        setLaatstGespeeldClubBordNummer(bron.bordNummer);
      }
      setActiveTournamentSubTab('clubcompetitie');
    } else if (bron.modus === 'clubavond') {
      if (bron.boardIndex !== undefined) {
        setToernooiSessies((prev) => ({
          ...prev,
          clubzitting: {
            ...prev.clubzitting,
            activeBoardIndex: bron.boardIndex!,
          },
        }));
      }
      setActiveTournamentSubTab('clubavond');
    } else {
      if (bron.boardIndex !== undefined) {
        setActiveTournamentBoardIndex(bron.boardIndex);
      }
      setActiveTournamentSubTab('training');
    }
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleSpeelComposerDealAanTafel = (payload: ComposerSessionPayload) => {
    wisActieveBordContexten();
    setAnalyseToernooiBronContext(null);
    setActueleSpelState({
      event: t('toernooiUiExtra.handwerkplaatsSpelTitel'),
      site: 'MyBridge App',
      board: payload.boardNumber ?? 1,
      dealer: payload.dealer ?? 'N',
      vulnerable: payload.vulnerable ?? 'None',
      deal: payload.deal,
      bids: payload.pbnBids && payload.pbnBids.length > 0 ? payload.pbnBids : undefined,
      contract: payload.contract,
      declarer: payload.declarer,
      comment: payload.comment,
    });
    if (payload.queueStates && payload.queueStates.length > 1) {
      const veiligIdx = Math.max(
        0,
        Math.min(payload.queueStates.length - 1, payload.queueIndex ?? 0)
      );
      setPbnSpeelReeks({ spellen: payload.queueStates, index: veiligIdx });
    }
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSpeelHistoryRecordAanTafel = (record: HandHistoryRecord) => {
    wisActieveBordContexten();
    setAnalyseToernooiBronContext(null);
    setActueleSpelState(handHistoryRecordToSpelState(record));
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleTabWissel = (tab: ActieveTab) => {
    const doel = bepaalTabWisselDoel(tab);
    if (doel.wisActieveBordContext) {
      wisActieveBordContexten();
    }
    if (
      tab === 'spelen' ||
      tab === 'toernooien' ||
      tab === 'analyse' ||
      tab === 'kaartentafel' ||
      tab === 'composer'
    ) {
      setAnalyseToernooiBronContext(null);
    }
    if (tab === 'over') {
      setOverSubTab('overzicht');
    }
    setActieveTab(doel.actieveTab);
    if (doel.speelModus) {
      setSpeelModus(doel.speelModus);
    }
    if (doel.analyseSubTab) {
      setAnalyseSubTab(doel.analyseSubTab);
    }
  };

  const geverNl = useMemo<'Noord' | 'Oost' | 'Zuid' | 'West'>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[actueleSpelState.dealer ?? 'N'];
  }, [actueleSpelState.dealer]);

  const opgeslagenTaal = getOpgeslagenTaalVoorkeur();
  const effectieveOpgeslagenTaal =
    typeof window === 'undefined' && opgeslagenTaal === 'nl'
      ? null
      : opgeslagenTaal
        ? naOndersteundeTaal(opgeslagenTaal)
        : null;
  const initieleAppTaal = bepaalInitieleAppTaal({
    opgeslagenTaal: effectieveOpgeslagenTaal,
  });

  const isSpeeltafelActief =
    (actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien') &&
    speelModus === 'tafel';
  const isToernooiActief =
    (actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien') &&
    speelModus === 'toernooi';
  const isAnalysetafelActief =
    actieveTab === 'analyse' || actieveTab === 'kaartentafel' || actieveTab === 'composer';
  const isStartschermActief =
    (actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien') &&
    speelModus === 'hub';
  const terugDoel = actieveToernooiTerugBestemming.terugDoel;

  if (isSuperadminMode) {
    return (
      <I18nProvider initieleTaal={initieleAppTaal}>
        <I18nPreferencesSync />
        <SuperadminTdPanel
          initialWorkerUrl={userPreferencesStore.haalVoorkeurenOp().tdWorkerUrl ?? ''}
          onExit={() => {
            clearSuperadminSessionKey();
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              try {
                const nextSearch = removeSuperadminFromSearch(window.location.search ?? '');
                window.history.replaceState(
                  window.history.state,
                  '',
                  `${window.location.pathname}${nextSearch}${window.location.hash ?? ''}`
                );
              } catch {
                // Negeer in sandboxed webviews waar replaceState geblokkeerd is.
              }
            }
            setIsSuperadminMode(false);
          }}
        />
      </I18nProvider>
    );
  }

  if (isTdMode) {
    return (
      <I18nProvider initieleTaal={initieleAppTaal}>
        <I18nPreferencesSync />
        <TdDashboard
          initialWorkerUrl={userPreferencesStore.haalVoorkeurenOp().tdWorkerUrl ?? ''}
          initialTournamentId={tdLaunchTarget?.tournamentId ?? ''}
          initialTdToken={tdLaunchTarget?.tdToken ?? ''}
          initialTdSession={activeTdSession}
          initialMode={tdLaunchTarget?.mode}
          initialMovement={importedLoopschema}
          onTdSessionChange={setActiveTdSession}
          onOnlineTournamentStatusChanged={() => setOnlineTournamentsRefreshKey((k) => k + 1)}
          onGoToTable={(params) => {
            const rawHashIdx = params.url.indexOf('#');
            const safeHash = rawHashIdx >= 0 ? params.url.slice(rawHashIdx) : '';
            const candidateTok =
              params.tdToken?.trim() ||
              tdLaunchTarget?.tdToken?.trim() ||
              getStoredTdToken(params.tournamentId)?.trim() ||
              '';
            const resolvedTdToken = isTournamentTdToken(candidateTok) ? candidateTok : '';
            setTdLaunchTarget((prev) => ({
              tournamentId: params.tournamentId,
              tdToken: resolvedTdToken || prev?.tdToken || '',
              mode: 'online',
            }));
            setLiveLaunchOverride(null);
            setTdLiveTableTarget({
              hash: safeHash,
              tournamentId: params.tournamentId,
              tableId: params.tableId,
              tdToken: resolvedTdToken,
              openTdCall: params.flag ?? null,
            });
            setIsTdMode(false);
            setIsLiveTableMode(true);
          }}
          onExit={() => {
            setIsTdMode(false);
            setTdLiveTableTarget(null);
            setTdLaunchTarget(null);
            setOnlineTournamentsRefreshKey((k) => k + 1);
          }}
        />
      </I18nProvider>
    );
  }

  if (isLiveTableMode) {
    const launchHash = tdLiveTableTarget
      ? tdLiveTableTarget.hash
      : liveLaunchOverride
        ? buildLiveSessionHash(liveLaunchOverride)
        : effectiveUrlHash;
    const launchSearch = tdLiveTableTarget || liveLaunchOverride ? '' : effectiveUrlSearch;
    const launchKey = tdLiveTableTarget
      ? `td-${tdLiveTableTarget.tableId}`
      : liveLaunchOverride
        ? `${liveLaunchOverride.tableId}-${liveLaunchOverride.seat}`
        : 'url';
    return (
      <I18nProvider initieleTaal={initieleAppTaal}>
        <I18nPreferencesSync />
        <LiveBridgeTable
          key={launchKey}
          initialUrlSearch={launchSearch}
          initialUrlHash={launchHash}
          defaultClientName={
            liveLaunchOverride?.name ||
            userPreferencesStore.haalVoorkeurenOp().playerName?.trim() ||
            ''
          }
          participantToken={tdLiveTableTarget ? undefined : liveLaunchOverride?.participantToken}
          tdToken={tdLiveTableTarget?.tdToken || undefined}
          initialOpenTdCall={tdLiveTableTarget?.openTdCall ?? null}
          initialPlayerSeatRound={tdLiveTableTarget ? null : (liveLaunchOverride?.round ?? null)}
          onSwitchPlayer={
            !tdLiveTableTarget &&
            liveLaunchOverride?.tournamentId &&
            liveLaunchOverride?.participantToken
              ? () => {
                  const tid = liveLaunchOverride.tournamentId as string;
                  const tok = liveLaunchOverride.participantToken as string;
                  clearStoredParticipantPlayerSlot(tid, tok);
                  if (typeof window !== 'undefined' && window.history?.replaceState) {
                    try {
                      const nextSearch = `?onlineTournament=${encodeURIComponent(tid)}&token=${encodeURIComponent(tok)}`;
                      window.history.replaceState(
                        window.history.state,
                        '',
                        `${window.location.pathname}${nextSearch}`
                      );
                    } catch {
                      // Negeer in sandboxed webviews waar replaceState geblokkeerd is.
                    }
                  }
                  setLiveLaunchOverride(null);
                  setIsLiveTableMode(false);
                  setActieveTab('spelen');
                  setSpeelModus('toernooi');
                  setActiveTournamentSubTab('online');
                }
              : undefined
          }
          onExit={() => {
            if (tdLiveTableTarget) {
              setTdLiveTableTarget(null);
              setIsLiveTableMode(false);
              setIsTdMode(true);
              return;
            }
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              try {
                window.history.replaceState(window.history.state, '', window.location.pathname);
              } catch {
                // Negeer in sandboxed webviews waar replaceState geblokkeerd is.
              }
            }
            setLiveLaunchOverride(null);
            setIsLiveTableMode(false);
          }}
        />
      </I18nProvider>
    );
  }

  return (
    <I18nProvider initieleTaal={initieleAppTaal}>
      <I18nPreferencesSync />
      <div
        className={
          isSpeeltafelActief
            ? 'h-[100dvh] max-h-[100dvh] overflow-hidden xl:h-auto xl:max-h-none xl:min-h-[100dvh] xl:overflow-y-visible xl:overflow-x-clip bg-[#F9F7F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full min-w-0 font-sans transition-colors'
            : 'min-h-[100dvh] w-full max-w-full overflow-x-clip bg-[#F9F7F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors'
        }
      >
        <AppShell
          actieveTab={actieveTab}
          onTabWissel={handleTabWissel}
          isSpeeltafelActief={isSpeeltafelActief}
          isAnalysetafelActief={isAnalysetafelActief}
          isToernooiActief={isToernooiActief}
          isStartscherm={isStartschermActief}
          onNieuwSpel={
            isStartschermActief || actieveTab === 'biedsystemen' || actieveTab === 'voorkeuren'
              ? undefined
              : handleNieuwSpel
          }
          onOpenPbn={
            isStartschermActief || actieveTab === 'biedsystemen' || actieveTab === 'voorkeuren'
              ? undefined
              : () => setIsPbnModalOpen(true)
          }
        >
          <div className="hidden xl:block w-full max-w-full min-w-0">
            <Header
              actieveTab={actieveTab}
              onTabWissel={handleTabWissel}
              isStartscherm={isStartschermActief}
              isSpeeltafelActief={isSpeeltafelActief}
              isAnalysetafelActief={isAnalysetafelActief}
              isToernooiActief={isToernooiActief}
              onNieuwSpel={
                isStartschermActief || actieveTab === 'biedsystemen' || actieveTab === 'voorkeuren'
                  ? undefined
                  : handleNieuwSpel
              }
              onOpenPbn={
                isStartschermActief || actieveTab === 'biedsystemen' || actieveTab === 'voorkeuren'
                  ? undefined
                  : () => setIsPbnModalOpen(true)
              }
            />
          </div>

          <PbnModal
            isOpen={isPbnModalOpen}
            onClose={() => setIsPbnModalOpen(false)}
            huidigeSpelState={actueleSpelState}
            onImporteerSpelState={handleImporteerSpelState}
            onImporteerToernooi={handleImporteerToernooi}
            onImporteerLoopschema={handleImporteerLoopschema}
          />

          <AlphaFeedbackModal
            isOpen={isFeedbackModalOpen}
            onClose={() => setIsFeedbackModalOpen(false)}
          />

          <WebUserNoticeModal />

          <UpdateNoticeModal
            onBekijkOver={() => {
              handleTabWissel('over');
              setOverSubTab('vernieuwingen');
            }}
          />

          <main
            className={
              isSpeeltafelActief
                ? 'flex-1 min-h-0 min-w-0 w-full max-w-full mx-auto p-1 sm:p-1.5 [@media(max-height:540px)_and_(orientation:landscape)]:p-0.5 xl:max-w-[1500px] 2xl:max-w-[1780px] min-[2100px]:max-w-[1960px] xl:px-3 2xl:px-4 xl:py-1 2xl:py-1 flex flex-col overflow-hidden xl:overflow-y-visible xl:overflow-x-clip'
                : isStartschermActief
                  ? 'flex-1 min-w-0 flex flex-col max-w-7xl 2xl:max-w-[1440px] w-full mx-auto p-2.5 sm:p-4 lg:p-6 [@media(orientation:landscape)_and_(max-height:520px)]:py-1.5 [@media(orientation:landscape)_and_(max-height:520px)]:px-3'
                  : isAnalysetafelActief
                    ? 'flex-1 min-w-0 max-w-[1440px] 2xl:max-w-[1720px] w-full mx-auto px-3 sm:px-5 lg:px-6 py-2.5 sm:py-3.5'
                    : 'flex-1 min-w-0 max-w-7xl 2xl:max-w-[1440px] w-full mx-auto p-3 sm:p-5 lg:p-8'
            }
          >
            {/* Pijler 1: Spelen (Start-Hub, Speeltafel of Toernooien) */}
            {(actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien') && (
              <div
                className={
                  isSpeeltafelActief
                    ? 'flex-1 min-h-0 w-full min-w-0 flex flex-col xl:block'
                    : isStartschermActief
                      ? 'flex-1 flex flex-col w-full min-w-0'
                      : undefined
                }
              >
              {speelModus === 'hub' && (
                <StartHub
                  onStartVrijSpel={() => {
                    wisActieveBordContexten();
                    setActueleSpelState(maakDefaultSpelState());
                    setSpeelModus('tafel');
                    setRefreshKey((prev) => prev + 1);
                  }}
                  onImporteerSpel={() => {
                    setIsPbnModalOpen(true);
                  }}
                  onOpenToernooien={() => {
                    setActiveTournamentSubTab((prev) => (prev === 'online' ? 'training' : prev));
                    setSpeelModus('toernooi');
                  }}
                  onOpenOnlineTournaments={() => {
                    setActiveTournamentSubTab('online');
                    setSpeelModus('toernooi');
                  }}
                  onOpenChallenge={() => {
                    setIsChallengeModalOpen(true);
                  }}
                  onOpenCasualTables={() => {
                    setCasualModalTableId(null);
                    setCasualModalInitialView('lobby');
                    setIsCasualModalOpen(true);
                  }}
                  onOpenHandwerkplaats={() => {
                    setActieveTab('analyse');
                    setAnalyseSubTab('composer');
                  }}
                  onOpenInspectorMetSpel={(gameId) => {
                    if (gameId) setActiveGameId(gameId);
                    setActieveTab('analyse');
                    setAnalyseSubTab('kaartentafel');
                  }}
                  onOpenGeschiedenis={() => {
                    setActieveTab('analyse');
                    setAnalyseSubTab('geschiedenis');
                  }}
                  aantalGeschiedenisSpellen={persistedHistory.length}
                  onHervatTafel={() => {
                    setSpeelModus('tafel');
                  }}
                  heeftLopendSpel={Boolean(actueleSpelState)}
                  laatsteSpel={games.length > 0 ? games[0] : null}
                />
              )}

              {speelModus === 'tafel' && (
                <div className={isSpeeltafelActief ? 'flex-1 min-h-0 w-full min-w-0 flex flex-col xl:block' : 'space-y-4 w-full min-w-0'}>
                  <GameTable
                    key={refreshKey}
                    initialHanden={{
                      Noord: actueleSpelState.deal.north,
                      Oost: actueleSpelState.deal.east,
                      Zuid: actueleSpelState.deal.south,
                      West: actueleSpelState.deal.west,
                    }}
                    initialBiedingen={
                      activeTournamentBoard === null &&
                      actueleSpelState.bids &&
                      actueleSpelState.bids.length > 0
                        ? parsePbnBiedreeksNaarBids(
                            actueleSpelState.bids,
                            actueleSpelState.dealer ?? 'N'
                          )
                        : undefined
                    }
                    autoStartMetInitialBiedingen={Boolean(
                      activeTournamentBoard === null &&
                        actueleSpelState.bids &&
                        actueleSpelState.bids.length > 0
                    )}
                    gever={geverNl}
                    vulnerability={actueleSpelState.vulnerable}
                    {...(() => {
                      if (activeClubBordContext === null) {
                        return {
                          systeemIdNZ: getActiefSysteemIdNZ(),
                          systeemIdOW: getActiefSysteemIdOW(),
                        };
                      }
                      const clubSystemen = bepaalClubTafelSystemen(
                        clubCompetitieState,
                        activeClubBordContext.boardNumber
                      );
                      const isSpelerNs = activeClubBordContext.spelerPositieNl === 'Zuid';
                      const tegenId =
                        activeClubBordContext.tegenstanderSysteemId ??
                        clubSystemen.tegenstanderSysteemId;
                      return {
                        systeemIdNZ: isSpelerNs ? clubSystemen.spelerSysteemId : tegenId,
                        systeemIdOW: isSpelerNs ? tegenId : clubSystemen.spelerSysteemId,
                      };
                    })()}
                    boardNumber={actueleSpelState.board ?? 1}
                    spelModus={
                      activeClubBordContext !== null || activeClubavondContext !== null
                        ? 'Paren'
                        : activeTournamentBoard !== null
                          ? importedTournament && isViertallenTournament(importedTournament)
                            ? 'Viertallen IMP'
                            : 'Paren'
                          : 'Vrij spel'
                    }
                    toernooiNaam={
                      activeChallengeSession
                        ? `Daylong #${activeChallengeSession.board.boardNo}`
                        : activeClubBordContext !== null
                          ? activeClubBordContext.toernooiTitel
                          : activeClubavondContext !== null
                            ? activeClubavondContext.toernooiTitel
                            : activeTournamentBoard !== null
                              ? importedTournament?.title
                              : undefined
                    }
                    closedRoomScoreNs={
                      activeTournamentBoard !== null &&
                      activeClubavondContext === null &&
                      importedTournament &&
                      isViertallenTournament(importedTournament)
                        ? haalKamersUitBord(activeTournamentBoard).closedRoom.scoreNs
                        : undefined
                    }
                    onBekijkAnalyse={handleBekijkAnalyse}
                    onSpelVoltooid={handleSpelVoltooid}
                    isToernooiModus={activeTournamentBoard !== null || activeClubBordContext !== null}
                    spelerPaarNummer={
                      activeClubBordContext !== null
                        ? activeClubBordContext.spelerPaarNummer
                        : activeClubavondContext !== null
                          ? activeClubavondContext.spelerPaarNummer
                          : activeTournamentBoard !== null
                            ? (historischAlleenZuid
                                ? undefined
                                : tournamentStanding?.spelerPaarNummer)
                            : undefined
                    }
                    mensPositie={
                      activeChallengeSession
                        ? 'Zuid'
                        : activeClubBordContext !== null
                          ? activeClubBordContext.spelerPositieNl
                          : activeClubavondContext !== null
                            ? activeClubavondContext.spelerPositieNl
                            : activeTournamentBoard !== null
                              ? historischAlleenZuid
                                ? 'Zuid'
                                : haalSpelerPositieVoorBord(
                                    tournamentStanding?.spelerPaarNummer,
                                    activeTournamentBoard.boardNumber
                                  ).spelerPositieNl
                              : 'Zuid'
                    }
                    onTerugNaarToernooi={
                      activeTournamentBoard !== null || activeClubBordContext !== null
                        ? handleTerugNaarToernooi
                        : undefined
                    }
                    terugDoel={terugDoel}
                    clubavondContext={activeClubavondContext}
                    challengeContext={
                      activeChallengeSession
                        ? {
                            challengeId: activeChallengeSession.board.challengeId,
                            boardNo: activeChallengeSession.board.boardNo,
                            playerId: activeChallengeSession.playerId,
                            submitStatus: challengeSubmitStatus,
                            serverScoreNs: challengeServerScoreNs,
                            submitErrorCode: challengeSubmitError?.code ?? null,
                            submitErrorMessage: challengeSubmitError?.message,
                            standings: challengeStandings,
                            fieldSize: challengeFieldSize,
                            standingsLoading: challengeStandingsLoading,
                            standingsErrorCode: challengeStandingsError?.code ?? null,
                            standingsErrorMessage: challengeStandingsError?.message,
                            onRetrySubmit: () => {
                              if (activeChallengeSession && lastChallengePayloadRef.current) {
                                void verstuurChallengeResultaat(
                                  activeChallengeSession,
                                  lastChallengePayloadRef.current
                                );
                              }
                            },
                            onRefreshStandings: () => {
                              if (activeChallengeSession) {
                                void verversChallengeTussenstand(activeChallengeSession);
                              }
                            },
                            onNextBoard: () => {
                              void handleNextChallengeBoard();
                            },
                            nextBoardLoading: challengeNextBoardLoading,
                            nextBoardErrorCode: challengeNextBoardError?.code ?? null,
                            nextBoardErrorMessage: challengeNextBoardError?.message,
                            onExitChallenge: () => {
                              wisActieveBordContexten();
                              setSpeelModus('hub');
                            },
                          }
                        : null
                    }
                    onTerugNaarOverzicht={handleGaTerug}
                    pbnReeks={
                      pbnSpeelReeks &&
                      pbnSpeelReeks.spellen.length > 1 &&
                      activeTournamentBoard === null &&
                      activeClubBordContext === null
                        ? {
                            huidigIndex: pbnSpeelReeks.index,
                            totaal: pbnSpeelReeks.spellen.length,
                            onVorig: () => handleSelecteerPbnReeksIndex(pbnSpeelReeks.index - 1),
                            onVolgend: () => handleSelecteerPbnReeksIndex(pbnSpeelReeks.index + 1),
                            onNieuweDeal: handleNieuwSpel,
                          }
                        : undefined
                    }
                    onBoardNumberChange={(nieuwBord, nieuweDealer, nieuweVul) => {
                      setActueleSpelState((prev) => ({
                        ...prev,
                        board: nieuwBord,
                        dealer: nieuweDealer,
                        vulnerable: nieuweVul,
                      }));
                    }}
                  />
                </div>
              )}

              {speelModus === 'toernooi' && (
                <div className="space-y-4">
                  <TopTerugBalk
                    modus="toernooi"
                    onTerug={handleGaTerug}
                    vorigeSnapshot={vorigeNavigatieSnapshot}
                  />

                  <TournamentView
                    key={`tour-${importedLoopschema?.id ?? 'std'}-${tournamentSessionKey}`}
                    tournament={importedTournament ?? undefined}
                    initialSubTab={activeTournamentSubTab}
                    onSubTabChange={setActiveTournamentSubTab}
                    clubState={clubCompetitieState}
                    onClubStateChange={setClubCompetitieState}
                    laatstGespeeldClubBordNummer={laatstGespeeldClubBordNummer}
                    onSpeelClubBordAanTafel={handleSpeelClubBord}
                    selectedClubavondLijn={selectedClubavondLijn}
                    onSelectedClubavondLijnChange={setSelectedClubavondLijn}
                    selectedClubavondPaarId={selectedClubavondPaarId}
                    onSelectedClubavondPaarIdChange={setSelectedClubavondPaarId}
                    clubzittingTournament={clubzittingTournament}
                    clubzittingStanding={clubzittingStanding}
                    onLoadClubzittingTournament={handleImporteerClubzitting}
                    onCloseClubzittingTournament={handleSluitClubzitting}
                    onSpeelClubavondBordAanTafel={handleSpeelClubavondBord}
                    importedLoopschema={importedLoopschema}
                    onImportLoopschema={setImportedLoopschema}
                    onLoadTournament={handleImporteerToernooi}
                    onCloseTournament={handleSluitToernooi}
                    standing={tournamentStanding}
                    onStandingChange={setTournamentStanding}
                    alleenZuid={historischAlleenZuid}
                    onAlleenZuidChange={handleHistorischAlleenZuidChange}
                    activeBoardIndex={activeTournamentBoardIndex}
                    onActiveBoardChange={setActiveTournamentBoardIndex}
                    onOpenAtGameTable={handleSpeelHistorischBord}
                    onOpenAtBoardTable={handleSpeelHistorischBord}
                    onReplayBoardInAnalysetafel={handleReplayBoardInAnalysetafel}
                    onReplayClubBordInAnalysetafel={handleReplayClubBordInAnalysetafel}
                    onReplayClubavondBordInAnalysetafel={handleReplayClubavondBordInAnalysetafel}
                    onOpenTdDashboard={() => setIsTdMode(true)}
                    tdSession={activeTdSession}
                    onTdLoginSuccess={setActiveTdSession}
                    onTdLogout={() => setActiveTdSession(null)}
                    onOpenOnlineTd={(tournamentId, tdToken) => {
                      const trimmedId = tournamentId.trim();
                      const trimmedTok = tdToken.trim();
                      if (trimmedId && isTournamentTdToken(trimmedTok)) {
                        saveStoredTdToken(trimmedId, trimmedTok);
                      }
                      setTdLaunchTarget({
                        tournamentId: trimmedId,
                        tdToken: trimmedTok,
                        mode: 'online',
                      });
                      setIsTdMode(true);
                    }}
                    onlineTournamentsRefreshKey={onlineTournamentsRefreshKey}
                    onGoToPlayerTable={() => {
                      setCasualModalInitialView('join');
                      setIsCasualModalOpen(true);
                    }}
                    onLaunchTournamentTable={(params) => {
                      setLiveLaunchOverride(params);
                      setIsLiveTableMode(true);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Pijler 2: Analyse & Handwerkplaats */}
          {(actieveTab === 'analyse' || actieveTab === 'composer' || actieveTab === 'kaartentafel') && (
            <AnalyseAndComposerView
              key={refreshKey}
              actieveSubTab={analyseSubTab}
              onSubTabWissel={setAnalyseSubTab}
              onSpeelAanTafel={handleSpeelComposerDealAanTafel}
              onSpeelOpnieuwAanTafel={handleSpeelHistoryRecordAanTafel}
              geselecteerdSpelId={activeGameId}
              onTerug={handleGaTerug}
              vorigeSnapshot={vorigeNavigatieSnapshot}
              toernooiBronContext={analyseToernooiBronContext}
              onTerugNaarToernooiBron={handleTerugNaarToernooiBron}
              onClearToernooiBronContext={() => setAnalyseToernooiBronContext(null)}
            />
          )}

          {/* Pijler 3: Biedsysteem */}
          {actieveTab === 'biedsystemen' && (
            <div data-testid="biedsystemen-pagina-container" className="max-w-5xl mx-auto space-y-3">
              <TopTerugBalk
                modus="biedsystemen"
                onTerug={handleGaTerug}
                vorigeSnapshot={vorigeNavigatieSnapshot}
              />
              <ConventionManagerView
                initieleWeergave="overzicht"
                onGaNaarSpeeltafel={() => {
                  wisActieveBordContexten();
                  setActieveTab('spelen');
                  setSpeelModus('tafel');
                  setRefreshKey((prev) => prev + 1);
                }}
                onSysteemWissel={() => {
                  wisActieveBordContexten();
                  setActieveTab('spelen');
                  setSpeelModus('tafel');
                  setRefreshKey((prev) => prev + 1);
                }}
              />
            </div>
          )}

          {/* Pijler 4: Voorkeuren */}
          {actieveTab === 'voorkeuren' && (
            <div className="max-w-4xl mx-auto space-y-4">
              <TopTerugBalk
                modus="voorkeuren"
                onTerug={handleGaTerug}
                vorigeSnapshot={vorigeNavigatieSnapshot}
              />
              <PlayerPreferencesModal
                variant="pagina"
                preferences={userPreferencesStore.haalVoorkeurenOp()}
                onSave={(newPrefs) => {
                  userPreferencesStore.werkVoorkeurenBij(newPrefs);
                  setRefreshKey((prev) => prev + 1);
                }}
                onSaveConfirmed={() => setVoorkeurenOpgeslagenToastOpen(true)}
                onClose={handleGaTerug}
              />
            </div>
          )}

            {/* Secundair: Over MyBridge & Credits */}
            {actieveTab === 'over' && (
              <div className="space-y-4">
                <TopTerugBalk
                  modus="over"
                  onTerug={handleGaTerug}
                  vorigeSnapshot={vorigeNavigatieSnapshot}
                />
                <OverMyBridgeView
                  activeSubTab={overSubTab}
                  onSubTabChange={setOverSubTab}
                />
              </div>
            )}
          </main>

          <div className="mt-auto">
            <AppFooterContent
              compact={isSpeeltafelActief}
              onOpenOver={() => handleTabWissel('over')}
              onOpenFeedback={() => setIsFeedbackModalOpen(true)}
            />
          </div>
        </AppShell>
        <VoorkeurenOpgeslagenToast
          zichtbaar={voorkeurenOpgeslagenToastOpen}
          onSluiten={() => setVoorkeurenOpgeslagenToastOpen(false)}
        />
        <ChallengeLaunchModal
          isOpen={isChallengeModalOpen}
          initialWorkerUrl={userPreferencesStore.haalVoorkeurenOp().tdWorkerUrl ?? ''}
          onClose={() => setIsChallengeModalOpen(false)}
          onStartBoard={handleStartChallengeBoard}
        />
        <CasualTableModal
          isOpen={isCasualModalOpen}
          initialView={casualModalInitialView}
          initialTableId={casualModalTableId}
          initialPlayerName={userPreferencesStore.haalVoorkeurenOp().playerName?.trim() || ''}
          onClose={() => {
            setIsCasualModalOpen(false);
            setCasualModalTableId(null);
          }}
          onEnterLiveTable={(params) => {
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              try {
                window.history.replaceState(
                  window.history.state,
                  '',
                  `${window.location.pathname}${buildLiveSessionHash(params)}`
                );
              } catch {
                // Negeer in sandboxed webviews waar replaceState geblokkeerd is.
              }
            }
            setIsCasualModalOpen(false);
            setCasualModalTableId(null);
            setLiveLaunchOverride(params);
            setIsLiveTableMode(true);
          }}
        />
      </div>
    </I18nProvider>
  );
}

export default App;
