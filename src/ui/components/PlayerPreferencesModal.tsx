import {
  useState,
  useRef,
  useEffect,
  type ReactElement,
  type ChangeEvent,
} from 'react';
import {
  Settings,
  X,
  Layers,
  Languages,
  ArrowUpDown,
  Check,
  Sliders,
  Palette,
  Image as ImageIcon,
  Clock,
  Search,
  Sun,
  Moon,
  Monitor,
  User,
  Terminal,
  Database,
  Download,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Cpu,
  Server,
} from 'lucide-react';
import {
  isDevBiddingTraceEnabled,
  setDevBiddingTraceEnabled,
} from '../../utils/devMode';
import {
  type PlayerPreferences,
  type SorteerOptie,
  type KleurVolgordeOptie,
  type KaartRichtingOptie,
  type TaalOptie,
  type KaartSetOptie,
  type KaartRugOptie,
  type SlagDelayModus,
  type InspectieModus,
  type ThemeOptie,
  type BiedboxWeergaveOptie,
  type BiedboxPositieOptie,
  type KaartWeergaveModus,
  DEFAULT_PREFERENCES,
  normaliseerTdWorkerUrl,
} from '../../utils/playerPreferences';
import {
  getCardAssetPath,
  getCardBackPath,
} from '../../utils/cardAssets';
import { Kleur, Rang, type Kaart } from '../../types/cards';
import { useTranslation } from '../../i18n';
import { formatKaart } from '../../i18n/bridgeFormat';
import {
  exporteerVolledigProfielNaarJson,
  herstelVolledigProfielUitJson,
  type ProfielHerstelModus,
} from '../../stores/userPreferencesStore';
import {
  getHandHistory,
  usePersistentHandHistory,
} from '../../utils/handHistory';
import { userBiddingSystemStore } from '../../storage/userBiddingSystemStore';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  ROBOT_REKENBUDGET_CONFIGS,
  normaliseerRobotRekenBudgetProfiel,
  type RobotRekenBudgetProfiel,
} from '../../engine/ai/robotRekenBudget';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  DEFAULT_ROBOT_SPEELPAUZE,
  ROBOT_SPEELPAUZE_CONFIGS,
  normaliseerRobotBiedAgressiviteit,
  normaliseerRobotSpeelPauze,
  type RobotBiedAgressiviteit,
  type RobotSpeelPauze,
} from '../../engine/ai/robotGedrag';
import { ThreeStepSlider } from './ThreeStepSlider';

export type VoorkeurenTabId =
  | 'presentatie'
  | 'sortering'
  | 'niveau'
  | 'robots'
  | 'backup'
  | 'td';

export interface PlayerPreferencesModalProps {
  preferences?: PlayerPreferences;
  onSave: (preferences: PlayerPreferences) => void;
  onSaveConfirmed?: () => void;
  onClose: () => void;
  initieleTab?: VoorkeurenTabId;
  initieelDevTraceBevestigingOpen?: boolean;
  variant?: 'modal' | 'pagina';
}

export interface DevTraceKlikResultaat {
  volgendeAan: boolean;
  bevestigingOpen: boolean;
}

export function verwerkDevTraceToggleKlik(
  huidigAan: boolean,
  inspectieModus: InspectieModus
): DevTraceKlikResultaat {
  if (huidigAan) {
    return { volgendeAan: false, bevestigingOpen: false };
  }
  if (inspectieModus !== 'developer') {
    return { volgendeAan: false, bevestigingOpen: false };
  }
  return { volgendeAan: false, bevestigingOpen: true };
}

const WAAIER_KAARTEN: readonly Kaart[] = [
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Boer },
  { kleur: Kleur.Klaveren, rang: Rang.Aas },
] as const;

const WAAIER_TRANSFORMS: readonly string[] = [
  '-rotate-12 translate-y-1',
  '-rotate-4 translate-y-0',
  'rotate-4 translate-y-0',
  'rotate-12 translate-y-1',
] as const;

const KAARTRUG_ACCENT_RINGS: Record<KaartRugOptie, string> = {
  blauw_grijs: 'border-sky-800/35',
  groen_salie: 'border-emerald-800/35',
  lila_pastel: 'border-violet-800/35',
  terracotta_perzik: 'border-amber-900/35',
};

interface VoorkeurInfoTooltipProps {
  tekst: string;
  titel: string;
  testId: string;
}

function VoorkeurInfoTooltip({
  tekst,
  titel,
  testId,
}: VoorkeurInfoTooltipProps): ReactElement {
  const { t } = useTranslation();
  const [gepind, setGepind] = useState<boolean>(false);
  const [zweeft, setZweeft] = useState<boolean>(false);
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const open = gepind || zweeft;

  useEffect(() => {
    if (!gepind || typeof document === 'undefined') return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setGepind(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGepind(false);
        setZweeft(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [gepind]);

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle shrink-0"
      onMouseEnter={() => setZweeft(true)}
      onMouseLeave={() => setZweeft(false)}
    >
      <button
        type="button"
        data-testid={testId}
        aria-label={t('voorkeuren.uitlegAriaLabel', { titel })}
        aria-expanded={open}
        onFocus={() => setZweeft(true)}
        onBlur={() => setZweeft(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setGepind((prev) => !prev);
        }}
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
          open
            ? 'bg-emerald-600 text-white border border-emerald-600'
            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:text-emerald-800 dark:hover:text-emerald-200'
        }`}
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="absolute left-0 top-full mt-1.5 w-64 sm:w-72 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-[11px] font-normal normal-case tracking-normal text-slate-700 dark:text-slate-200 leading-relaxed z-40 text-left whitespace-pre-line"
        >
          <span className="block font-semibold text-slate-900 dark:text-white mb-0.5">
            {titel}
          </span>
          {tekst}
        </span>
      )}
    </span>
  );
}

export function PlayerPreferencesModal({
  preferences = DEFAULT_PREFERENCES,
  onSave,
  onSaveConfirmed,
  onClose,
  initieleTab = 'presentatie',
  initieelDevTraceBevestigingOpen = false,
  variant = 'modal',
}: PlayerPreferencesModalProps): ReactElement {
  const { t, taal: appTaal, setTaal: setActieveAppTaal } = useTranslation();

  const [actieveTab, setActieveTab] = useState<VoorkeurenTabId>(initieleTab);
  const [sorteervolgorde, setSorteervolgorde] = useState<SorteerOptie>(
    preferences.sorteervolgorde === 'kleurlengte' ? 'kleurlengte' : 'standaard'
  );
  const [kleurVolgorde, setKleurVolgorde] = useState<KleurVolgordeOptie>(
    preferences.kleurVolgorde ?? 'shrk'
  );
  const [kaartRichting, setKaartRichting] = useState<KaartRichtingOptie>(
    preferences.kaartRichting ?? 'hoog_naar_laag'
  );
  const [taal, setTaal] = useState<TaalOptie>(preferences.taal);
  const [kaartSet, setKaartSet] = useState<KaartSetOptie>(
    preferences.kaartSet ?? 'set1-2color'
  );
  const [kaartRug, setKaartRug] = useState<KaartRugOptie>(
    preferences.kaartRug ?? 'blauw_grijs'
  );
  const [slagDelayModus, setSlagDelayModus] = useState<SlagDelayModus>(
    preferences.slagDelayModus ?? 'automatisch'
  );
  const [inspectieModus, setInspectieModus] = useState<InspectieModus>(
    preferences.inspectieModus ?? 'off'
  );
  const [wedstrijdregels, setWedstrijdregels] = useState<boolean>(
    Boolean(preferences.wedstrijdregels)
  );
  const [theme, setTheme] = useState<ThemeOptie>(
    preferences.theme ?? 'system'
  );
  const [biedboxWeergave, setBiedboxWeergave] = useState<BiedboxWeergaveOptie>(
    preferences.biedboxWeergave ?? 'auto'
  );
  const [biedboxPositie, setBiedboxPositie] = useState<BiedboxPositieOptie>(
    preferences.biedboxPositie ?? 'links'
  );
  const [speelSingletonAutomatisch, setSpeelSingletonAutomatisch] = useState<boolean>(
    Boolean(preferences.speelSingletonAutomatisch)
  );
  const [kaartWeergaveModus, setKaartWeergaveModus] = useState<KaartWeergaveModus>(
    preferences.kaartWeergaveModus ?? 'gespreid'
  );
  const [playerName, setPlayerName] = useState<string>(
    preferences.playerName ?? ''
  );
  const [robotRekenBudget, setRobotRekenBudget] = useState<RobotRekenBudgetProfiel>(
    normaliseerRobotRekenBudgetProfiel(
      preferences.robotRekenBudget,
      DEFAULT_ROBOT_REKENBUDGET
    )
  );
  const [robotBiedAgressiviteit, setRobotBiedAgressiviteit] =
    useState<RobotBiedAgressiviteit>(
      normaliseerRobotBiedAgressiviteit(
        preferences.robotBiedAgressiviteit,
        DEFAULT_ROBOT_BIED_AGRESSIVITEIT
      )
    );
  const [robotSpeelPauze, setRobotSpeelPauze] = useState<RobotSpeelPauze>(
    normaliseerRobotSpeelPauze(
      preferences.robotSpeelPauze,
      DEFAULT_ROBOT_SPEELPAUZE
    )
  );
  const [tdWorkerUrl, setTdWorkerUrl] = useState<string>(
    preferences.tdWorkerUrl ?? ''
  );

  useEffect(() => {
    setBiedboxWeergave(preferences.biedboxWeergave ?? 'auto');
    setBiedboxPositie(preferences.biedboxPositie ?? 'links');
    setSpeelSingletonAutomatisch(Boolean(preferences.speelSingletonAutomatisch));
    setKaartWeergaveModus(preferences.kaartWeergaveModus ?? 'gespreid');
    setRobotRekenBudget(
      normaliseerRobotRekenBudgetProfiel(
        preferences.robotRekenBudget,
        DEFAULT_ROBOT_REKENBUDGET
      )
    );
    setRobotBiedAgressiviteit(
      normaliseerRobotBiedAgressiviteit(
        preferences.robotBiedAgressiviteit,
        DEFAULT_ROBOT_BIED_AGRESSIVITEIT
      )
    );
    setRobotSpeelPauze(
      normaliseerRobotSpeelPauze(
        preferences.robotSpeelPauze,
        DEFAULT_ROBOT_SPEELPAUZE
      )
    );
    setTdWorkerUrl(preferences.tdWorkerUrl ?? '');
  }, [
    preferences.biedboxWeergave,
    preferences.biedboxPositie,
    preferences.speelSingletonAutomatisch,
    preferences.kaartWeergaveModus,
    preferences.robotRekenBudget,
    preferences.robotBiedAgressiviteit,
    preferences.robotSpeelPauze,
    preferences.tdWorkerUrl,
  ]);
  const [devTraceEnabled, setDevTraceEnabled] = useState<boolean>(() => {
    const isDev = (preferences.inspectieModus ?? 'off') === 'developer';
    if (!isDev && isDevBiddingTraceEnabled()) {
      setDevBiddingTraceEnabled(false);
      return false;
    }
    return isDev && isDevBiddingTraceEnabled();
  });
  const [bevestigDevTraceOpen, setBevestigDevTraceOpen] = useState<boolean>(
    initieelDevTraceBevestigingOpen
  );

  const profielFileInputRef = useRef<HTMLInputElement | null>(null);
  const geschiedenisRecords = usePersistentHandHistory();
  const [aantalEigenSystemen, setAantalEigenSystemen] = useState<number>(
    () => userBiddingSystemStore.laadAlleGebruikersSystemen().length
  );
  const [herstelModus, setHerstelModus] = useState<ProfielHerstelModus>('samenvoegen');
  const [backupMelding, setBackupMelding] = useState<string | null>(null);
  const [backupFout, setBackupFout] = useState<string | null>(null);

  const handleExporteerVolledigProfiel = () => {
    try {
      const jsonStr = exporteerVolledigProfielNaarJson();
      const aantalSystemen = userBiddingSystemStore.laadAlleGebruikersSystemen().length;
      const aantalSpellen = getHandHistory().length;
      setAantalEigenSystemen(aantalSystemen);
      if (
        typeof window !== 'undefined' &&
        typeof Blob !== 'undefined' &&
        typeof URL.createObjectURL === 'function'
      ) {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mybridge-profiel.json';
        link.click();
        URL.revokeObjectURL(url);
      }
      setBackupFout(null);
      setBackupMelding(
        t('voorkeuren.backup.exportSamenvattingMelding', {
          systemen: aantalSystemen,
          spellen: aantalSpellen,
        })
      );
    } catch (err) {
      setBackupMelding(null);
      setBackupFout(
        err instanceof Error ? err.message : t('voorkeuren.backup.exportMislukt')
      );
    }
  };

  const handleHerstelVolledigProfielBestand = (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    e.target.value = '';
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = () => {
      const inhoud = typeof reader.result === 'string' ? reader.result : '';
      void herstelVolledigProfielUitJson(inhoud, herstelModus, appTaal)
        .then((hersteld) => {
          const p = hersteld.voorkeuren;
          setSorteervolgorde(p.sorteervolgorde === 'kleurlengte' ? 'kleurlengte' : 'standaard');
          setKleurVolgorde(p.kleurVolgorde ?? 'shrk');
          setKaartRichting(p.kaartRichting ?? 'hoog_naar_laag');
          setTaal(p.taal);
          setKaartSet(p.kaartSet ?? 'set1-2color');
          setKaartRug(p.kaartRug ?? 'blauw_grijs');
          setSlagDelayModus(p.slagDelayModus ?? 'automatisch');
          setInspectieModus(p.inspectieModus ?? 'off');
          setWedstrijdregels(Boolean(p.wedstrijdregels));
          setTheme(p.theme ?? 'system');
          setBiedboxWeergave(p.biedboxWeergave ?? 'auto');
          setBiedboxPositie(p.biedboxPositie ?? 'links');
          setSpeelSingletonAutomatisch(Boolean(p.speelSingletonAutomatisch));
          setKaartWeergaveModus(p.kaartWeergaveModus ?? 'gespreid');
          setPlayerName(p.playerName ?? '');
          setRobotRekenBudget(
            normaliseerRobotRekenBudgetProfiel(
              p.robotRekenBudget,
              DEFAULT_ROBOT_REKENBUDGET
            )
          );
          setRobotBiedAgressiviteit(
            normaliseerRobotBiedAgressiviteit(
              p.robotBiedAgressiviteit,
              DEFAULT_ROBOT_BIED_AGRESSIVITEIT
            )
          );
          setRobotSpeelPauze(
            normaliseerRobotSpeelPauze(
              p.robotSpeelPauze,
              DEFAULT_ROBOT_SPEELPAUZE
            )
          );
          setTdWorkerUrl(p.tdWorkerUrl ?? '');
          if (p.taal === 'nl' || p.taal === 'en' || p.taal === 'fr') {
            setActieveAppTaal(p.taal);
          }
          setAantalEigenSystemen(userBiddingSystemStore.laadAlleGebruikersSystemen().length);
          onSave(p);
          setBackupFout(null);
          const modusLabel =
            herstelModus === 'overschrijven'
              ? t('voorkeuren.backup.modusOverschreven')
              : t('voorkeuren.backup.modusSamengevoegd');
          const samenvatting = hersteld.herstelSamenvatting;
          if (samenvatting?.spelgeschiedenisAanwezig) {
            setBackupMelding(
              t('voorkeuren.backup.herstelSamenvattingMelding', {
                modus: modusLabel,
                systemen: samenvatting.aantalSystemenGeimporteerd,
                spellen: samenvatting.aantalSpellenGeimporteerd,
              })
            );
          } else {
            setBackupMelding(
              t('voorkeuren.backup.herstelSamenvattingZonderGeschiedenisMelding', {
                modus: modusLabel,
                systemen: samenvatting?.aantalSystemenGeimporteerd ?? hersteld.systemen.length,
              })
            );
          }
        })
        .catch((err: unknown) => {
          setBackupMelding(null);
          setBackupFout(
            err instanceof Error
              ? err.message
              : t('voorkeuren.backup.ongeldigJson')
          );
        });
    };
    reader.readAsText(bestand);
  };

  const handleSave = () => {
    const volgendeTraceAan = inspectieModus === 'developer' && devTraceEnabled;
    setDevBiddingTraceEnabled(volgendeTraceAan);
    if (taal === 'nl' || taal === 'en' || taal === 'fr') {
      setActieveAppTaal(taal);
    }
    onSave({
      ...preferences,
      sorteervolgorde,
      kleurVolgorde,
      kaartRichting,
      taal,
      kaartSet,
      kaartRug,
      slagDelayModus,
      inspectieModus,
      analyseModus: inspectieModus === 'off' ? 'speler' : inspectieModus,
      wedstrijdregels,
      theme,
      biedboxWeergave,
      biedboxPositie,
      speelSingletonAutomatisch,
      kaartWeergaveModus,
      playerName: playerName.trim().slice(0, 28),
      robotRekenBudget,
      robotBiedAgressiviteit,
      robotSpeelPauze,
      tdWorkerUrl: normaliseerTdWorkerUrl(tdWorkerUrl),
    });
    onSaveConfirmed?.();
    onClose();
  };

  const handleSelectTaal = (nieuweTaal: 'nl' | 'en' | 'fr') => {
    setTaal(nieuweTaal);
    setActieveAppTaal(nieuweTaal);
  };

  const handleAnnuleer = () => {
    const oorspronkelijkeTaal =
      preferences.taal === 'en' || preferences.taal === 'fr' ? preferences.taal : 'nl';
    setActieveAppTaal(oorspronkelijkeTaal);
    onClose();
  };

  const handleKlikDevTraceToggle = () => {
    const resultaat = verwerkDevTraceToggleKlik(devTraceEnabled, inspectieModus);
    setDevTraceEnabled(resultaat.volgendeAan);
    setBevestigDevTraceOpen(resultaat.bevestigingOpen);
  };

  const kaartSetOpties: { key: KaartSetOptie; label: string; desc: string }[] = [
    {
      key: 'set1-2color',
      label: t('voorkeuren.presentatie.kaartsetSet1Label'),
      desc: t('voorkeuren.presentatie.kaartsetSet1Desc'),
    },
    {
      key: 'set2-4color',
      label: t('voorkeuren.presentatie.kaartsetSet2Label'),
      desc: t('voorkeuren.presentatie.kaartsetSet2Desc'),
    },
    {
      key: 'set3-2color',
      label: t('voorkeuren.presentatie.kaartsetSet3Label'),
      desc: t('voorkeuren.presentatie.kaartsetSet3Desc'),
    },
    {
      key: 'set4-4color',
      label: t('voorkeuren.presentatie.kaartsetSet4Label'),
      desc: t('voorkeuren.presentatie.kaartsetSet4Desc'),
    },
  ];

  const kaartRugOpties: { key: KaartRugOptie; label: string }[] = [
    { key: 'blauw_grijs', label: t('voorkeuren.presentatie.kaartrugBlauwGrijs') },
    { key: 'groen_salie', label: t('voorkeuren.presentatie.kaartrugGroenSalie') },
    { key: 'lila_pastel', label: t('voorkeuren.presentatie.kaartrugLilaPastel') },
    { key: 'terracotta_perzik', label: t('voorkeuren.presentatie.kaartrugTerracottaPerzik') },
  ];

  const isDeveloperModus = inspectieModus === 'developer';
  const effectieveTab: VoorkeurenTabId =
    actieveTab === 'td' && !isDeveloperModus ? 'presentatie' : actieveTab;
  const tdWorkerUrlTrimmed = tdWorkerUrl.trim();
  const tdWorkerUrlOngeldig =
    tdWorkerUrlTrimmed.length > 0 &&
    normaliseerTdWorkerUrl(tdWorkerUrlTrimmed) === '';

  const tabs: { id: VoorkeurenTabId; label: string }[] = [
    { id: 'presentatie', label: t('voorkeuren.tabs.presentatie') },
    { id: 'sortering', label: t('voorkeuren.tabs.sortering') },
    { id: 'niveau', label: t('voorkeuren.tabs.niveau') },
    { id: 'robots', label: t('voorkeuren.tabs.robots') },
    { id: 'backup', label: t('voorkeuren.tabs.backup') },
    ...(isDeveloperModus ? [{ id: 'td' as const, label: t('voorkeuren.tabs.td') }] : []),
  ];

  const previewKaartTaal: TaalOptie =
    taal === 'en' || taal === 'fr' || taal === 'de' ? taal : 'nl';
  const kanDevTraceBedienen = isDeveloperModus;

  const isPaginaVariant = variant === 'pagina';

  return (
    <div
      data-testid="player-preferences-modal"
      data-variant={variant}
      className={
        isPaginaVariant
          ? 'w-full'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200'
      }
      onClick={
        isPaginaVariant
          ? undefined
          : (e) => {
              if (e.target === e.currentTarget) {
                handleAnnuleer();
              }
            }
      }
    >
      <div
        className={
          isPaginaVariant
            ? 'relative w-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col'
            : 'relative w-full max-w-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[92vh]'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#163E23] dark:bg-slate-950 text-white shrink-0 border-b border-[#1E5631]/60 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2 rounded-xl bg-[#1E5631] dark:bg-slate-800 border border-[#D4AF37]/40 dark:border-slate-700 text-[#D4AF37] shrink-0">
              <Settings className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold tracking-tight truncate">
                {t('voorkeuren.titel')}
              </h3>
              <p className="text-xs text-emerald-100/80 dark:text-slate-400 mt-0.5 truncate">
                {t('voorkeuren.subtitel')}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-preferences-btn"
            onClick={handleAnnuleer}
            className="p-1.5 text-emerald-100/80 hover:text-white rounded-lg hover:bg-[#1E5631] dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            title={t('algemeen.sluiten')}
            aria-label={t('algemeen.sluiten')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pill-tab navigatie (zelfde stijl als Biedsystemen) */}
        <nav
          role="tablist"
          aria-label={t('voorkeuren.categorieenAriaLabel')}
          className="px-6 pt-3 pb-3 bg-slate-50/80 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5 shrink-0"
        >
          {tabs.map((tab) => {
            const isActief = effectieveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActief}
                data-testid={`voorkeuren-tab-${tab.id}`}
                onClick={() => setActieveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] ${
                  isActief
                    ? 'bg-[#1E5631] text-white font-semibold'
                    : 'bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Content per actief tabblad */}
        <div
          className={
            isPaginaVariant
              ? 'p-5 sm:p-6 space-y-5 font-sans'
              : 'p-5 sm:p-6 space-y-5 font-sans overflow-y-auto flex-1'
          }
        >
          {effectieveTab === 'presentatie' && (
            <div data-testid="voorkeuren-paneel-presentatie" className="space-y-5">
              {/* Spelersnaam (Algemeen / Profiel) */}
              <div className="space-y-1.5" data-testid="voorkeuren-spelersnaam-groep">
                <label
                  htmlFor="voorkeuren-spelersnaam-input"
                  className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5"
                >
                  <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.presentatie.spelersnaamLabel')}
                </label>
                <input
                  id="voorkeuren-spelersnaam-input"
                  data-testid="voorkeuren-spelersnaam-input"
                  type="text"
                  maxLength={28}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder={t('voorkeuren.presentatie.spelersnaamPlaceholder')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors shadow-xs"
                />
              </div>

              {/* 1. Taal (NL / EN / FR altijd in eigen taal / endoniem) */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Languages className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.presentatie.taalLabel')}
                </label>

                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="taal-option-nl"
                    onClick={() => handleSelectTaal('nl')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs whitespace-nowrap ${
                      taal === 'nl'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>🇳🇱 Nederlands</span>
                    {taal === 'nl' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="taal-option-en"
                    onClick={() => handleSelectTaal('en')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs whitespace-nowrap ${
                      taal === 'en'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>🇬🇧 English</span>
                    {taal === 'en' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="taal-option-fr"
                    onClick={() => handleSelectTaal('fr')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs whitespace-nowrap ${
                      taal === 'fr'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>🇫🇷 Français</span>
                    {taal === 'fr' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Weergave-thema */}
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.presentatie.themaLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="theme-option-light"
                    onClick={() => setTheme('light')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      theme === 'light'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap">
                      <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      {t('voorkeuren.presentatie.themaLicht')}
                    </span>
                    {theme === 'light' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="theme-option-dark"
                    onClick={() => setTheme('dark')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      theme === 'dark'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap">
                      <Moon className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                      {t('voorkeuren.presentatie.themaDonker')}
                    </span>
                    {theme === 'dark' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="theme-option-system"
                    onClick={() => setTheme('system')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      theme === 'system'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap">
                      <Monitor className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      {t('voorkeuren.presentatie.themaSysteem')}
                    </span>
                    {theme === 'system' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 3. Kaartset (4-kaarten mini-waaier per stijl) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.presentatie.kaartsetLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {kaartSetOpties.map((opt) => {
                    const isSelected = kaartSet === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        data-testid={`kaartset-option-${opt.key}`}
                        onClick={() => setKaartSet(opt.key)}
                        className={`p-3 rounded-xl border text-left flex flex-col gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/20'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                              {opt.label}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                              {opt.desc}
                            </p>
                          </div>
                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        {/* Mini-waaier van 4 kaarten (♠ Heer, ♥ Vrouw, ♦ Boer, ♣ Aas) */}
                        <div
                          data-testid={`kaartset-waaier-${opt.key}`}
                          className="flex items-center justify-center py-2 px-3 rounded-lg bg-[#1d542d] dark:bg-[#174223] border border-emerald-900/40"
                        >
                          <div className="flex items-center justify-center">
                            {WAAIER_KAARTEN.map((kaart, idx) => {
                              const pad = getCardAssetPath(kaart, opt.key, previewKaartTaal);
                              const transformClass = WAAIER_TRANSFORMS[idx] ?? '';
                              return (
                                <div
                                  key={`${opt.key}-${kaart.kleur}-${kaart.rang}`}
                                  className={`w-10 aspect-[224/348] bg-transparent rounded-md border-0 overflow-hidden shrink-0 transition-transform ${
                                    idx > 0 ? '-ml-3.5' : ''
                                  } ${transformClass}`}
                                >
                                  <img
                                    src={pad}
                                    alt={`${opt.label} ${formatKaart(kaart, appTaal)}`}
                                    className="w-full h-full object-fill bg-transparent pointer-events-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Kaartrug (Vergrote kaartverhouding + witte speelkaartrand + patroonlijst) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.presentatie.kaartrugLabel')}
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {kaartRugOpties.map((rugOpt) => {
                    const isSelected = kaartRug === rugOpt.key;
                    const backPath = getCardBackPath(rugOpt.key);
                    const accentRing = KAARTRUG_ACCENT_RINGS[rugOpt.key];
                    return (
                      <button
                        key={rugOpt.key}
                        type="button"
                        data-testid={`kaartrug-option-${rugOpt.key}`}
                        onClick={() => setKaartRug(rugOpt.key)}
                        className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/20'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div
                          data-testid={`kaartrug-preview-${rugOpt.key}`}
                          className="relative w-16 sm:w-[4.5rem] aspect-[5/7] p-1 bg-white rounded-lg border border-slate-300 dark:border-slate-500 shadow-sm"
                        >
                          <div
                            className={`relative w-full h-full rounded-[4px] border ${accentRing} overflow-hidden bg-slate-900`}
                          >
                            <img
                              src={backPath}
                              alt={rugOpt.label}
                              className="w-full h-full object-cover"
                            />
                            <div className="pointer-events-none absolute inset-[3px] rounded-[2px] border border-white/50" />
                          </div>
                          {isSelected && (
                            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-tight whitespace-nowrap">
                          {rugOpt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {effectieveTab === 'sortering' && (
            <div data-testid="voorkeuren-paneel-sortering" className="space-y-4">
              {/* 1. Sorteervolgorde van je hand (alleen Standaard en Op Kleurlengte) */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ArrowUpDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.sortering.sorteervolgordeLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="sorteer-option-standaard"
                    onClick={() => setSorteervolgorde('standaard')}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      sorteervolgorde === 'standaard'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                        {t('voorkeuren.sortering.standaardTitel')}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('voorkeuren.sortering.standaardDesc')}
                      </p>
                    </div>
                    {sorteervolgorde === 'standaard' && (
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="sorteer-option-kleurlengte"
                    onClick={() => setSorteervolgorde('kleurlengte')}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      sorteervolgorde === 'kleurlengte'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{t('voorkeuren.sortering.kleurlengteTitel')}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('voorkeuren.sortering.kleurlengteDesc')}
                      </p>
                    </div>
                    {sorteervolgorde === 'kleurlengte' && (
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Kleurvolgorde */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.sortering.kleurvolgordeLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="kleurvolgorde-option-shrk"
                    onClick={() => setKleurVolgorde('shrk')}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      kleurVolgorde === 'shrk'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        ♠ ♥ ♦ ♣
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {t('voorkeuren.sortering.kleurvolgordeStandaard')}
                      </div>
                    </div>
                    {kleurVolgorde === 'shrk' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="kleurvolgorde-option-shkr"
                    onClick={() => setKleurVolgorde('shkr')}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      kleurVolgorde === 'shkr'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        ♠ ♥ ♣ ♦
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {t('voorkeuren.sortering.kleurvolgordeAfwisselend')}
                      </div>
                    </div>
                    {kleurVolgorde === 'shkr' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="kleurvolgorde-option-khsr"
                    onClick={() => setKleurVolgorde('khsr')}
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      kleurVolgorde === 'khsr'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        ♣ ♥ ♠ ♦
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {t('voorkeuren.sortering.kleurvolgordeKlaverenEerst')}
                      </div>
                    </div>
                    {kleurVolgorde === 'khsr' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 3. Binnen kleur */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ArrowUpDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.sortering.binnenKleurLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setKaartRichting('hoog_naar_laag')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs whitespace-nowrap ${
                      kaartRichting === 'hoog_naar_laag'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{t('voorkeuren.sortering.hoogNaarLaag')}</span>
                    {kaartRichting === 'hoog_naar_laag' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setKaartRichting('laag_naar_hoog')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs whitespace-nowrap ${
                      kaartRichting === 'laag_naar_hoog'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{t('voorkeuren.sortering.laagNaarHoog')}</span>
                    {kaartRichting === 'laag_naar_hoog' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 4. Slag-afhandeling (met compact ?-tooltip) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.sortering.slagDelayLabel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-slagdelay"
                    titel={t('voorkeuren.sortering.slagDelayTooltipTitel')}
                    tekst={t('voorkeuren.sortering.slagDelayTooltipTekst')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="slagdelay-option-automatisch"
                    onClick={() => setSlagDelayModus('automatisch')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs whitespace-nowrap ${
                      slagDelayModus === 'automatisch'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{t('voorkeuren.sortering.slagDelayAutomatisch')}</span>
                    {slagDelayModus === 'automatisch' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="slagdelay-option-handmatig"
                    onClick={() => setSlagDelayModus('handmatig')}
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs whitespace-nowrap ${
                      slagDelayModus === 'handmatig'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{t('voorkeuren.sortering.slagDelayHandmatig')}</span>
                    {slagDelayModus === 'handmatig' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 5. Wedstrijdregels (met compact ?-tooltip) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.sortering.wedstrijdregelsLabel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-wedstrijdregels"
                    titel={t('voorkeuren.sortering.wedstrijdregelsTooltipTitel')}
                    tekst={t('voorkeuren.sortering.wedstrijdregelsTooltipTekst')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="wedstrijdregels-option-off"
                    onClick={() => setWedstrijdregels(false)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      !wedstrijdregels
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 font-bold text-indigo-950 dark:text-indigo-200 ring-1 ring-indigo-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.wedstrijdregelsUitOptie')}
                    </span>
                    {!wedstrijdregels && (
                      <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="wedstrijdregels-option-on"
                    onClick={() => setWedstrijdregels(true)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      wedstrijdregels
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.wedstrijdregelsAanOptie')}
                    </span>
                    {wedstrijdregels && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 6. Biedbox-weergave (Automatisch, Altijd uitgeklapt, Altijd compact) */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('voorkeuren.sortering.biedboxWeergaveLabel')}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="biedbox-weergave-option-auto"
                    aria-pressed={biedboxWeergave === 'auto'}
                    onClick={() => setBiedboxWeergave('auto')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      biedboxWeergave === 'auto'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.biedboxAuto')}
                    </span>
                    {biedboxWeergave === 'auto' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="biedbox-weergave-option-uitgeklapt"
                    aria-pressed={biedboxWeergave === 'uitgeklapt'}
                    onClick={() => setBiedboxWeergave('uitgeklapt')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      biedboxWeergave === 'uitgeklapt'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.biedboxUitgeklapt')}
                    </span>
                    {biedboxWeergave === 'uitgeklapt' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="biedbox-weergave-option-compact"
                    aria-pressed={biedboxWeergave === 'compact'}
                    onClick={() => setBiedboxWeergave('compact')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      biedboxWeergave === 'compact'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.biedboxCompact')}
                    </span>
                    {biedboxWeergave === 'compact' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 6b. Positie Biedbox & Veilinghistorie (Links / Rechts) */}
              <div
                data-testid="biedbox-positie-sectie"
                className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.sortering.biedboxPositieLabel')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="biedbox-positie-option-links"
                    aria-pressed={biedboxPositie === 'links'}
                    onClick={() => setBiedboxPositie('links')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      biedboxPositie === 'links'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.biedboxPositieLinks')}
                    </span>
                    {biedboxPositie === 'links' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="biedbox-positie-option-rechts"
                    aria-pressed={biedboxPositie === 'rechts'}
                    onClick={() => setBiedboxPositie('rechts')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      biedboxPositie === 'rechts'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.biedboxPositieRechts')}
                    </span>
                    {biedboxPositie === 'rechts' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 7. Speel singleton automatisch (Ja / Nee) */}
              <div
                data-testid="voorkeuren-auto-singleton-sectie"
                className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.sortering.speelSingletonAutomatischLabel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-auto-singleton"
                    titel={t('voorkeuren.sortering.speelSingletonTooltipTitel')}
                    tekst={t('voorkeuren.sortering.speelSingletonTooltipTekst')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="auto-singleton-option-ja"
                    aria-pressed={speelSingletonAutomatisch}
                    onClick={() => setSpeelSingletonAutomatisch(true)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      speelSingletonAutomatisch
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">{t('algemeen.ja')}</span>
                    {speelSingletonAutomatisch && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="auto-singleton-option-nee"
                    aria-pressed={!speelSingletonAutomatisch}
                    onClick={() => setSpeelSingletonAutomatisch(false)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      !speelSingletonAutomatisch
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">{t('algemeen.nee')}</span>
                    {!speelSingletonAutomatisch && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 8. Kaartweergave op speeltafel (Gespreid / Overlappend) */}
              <div
                data-testid="voorkeuren-kaartweergave-sectie"
                className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800"
              >
                <div className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.sortering.kaartWeergaveLabel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-kaartweergave"
                    titel={t('voorkeuren.sortering.kaartWeergaveTooltipTitel')}
                    tekst={t('voorkeuren.sortering.kaartWeergaveTooltipTekst')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="kaartweergave-option-gespreid"
                    aria-pressed={kaartWeergaveModus === 'gespreid'}
                    onClick={() => setKaartWeergaveModus('gespreid')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      kaartWeergaveModus === 'gespreid'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.kaartWeergaveGespreid')}
                    </span>
                    {kaartWeergaveModus === 'gespreid' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="kaartweergave-option-overlappend"
                    aria-pressed={kaartWeergaveModus === 'overlappend'}
                    onClick={() => setKaartWeergaveModus('overlappend')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      kaartWeergaveModus === 'overlappend'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-bold">
                      {t('voorkeuren.sortering.kaartWeergaveOverlappend')}
                    </span>
                    {kaartWeergaveModus === 'overlappend' && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {effectieveTab === 'niveau' && (
            <div data-testid="voorkeuren-paneel-niveau" className="space-y-5">
              {/* 1. Bied- & Speelniveau */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('voorkeuren.niveau.titel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-niveau"
                    titel={t('voorkeuren.niveau.tooltipTitel')}
                    tekst={t('voorkeuren.niveau.tooltipTekst')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="inspectiemodus-option-off"
                    onClick={() => {
                      setInspectieModus('off');
                      setDevTraceEnabled(false);
                      setDevBiddingTraceEnabled(false);
                      setBevestigDevTraceOpen(false);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                      inspectieModus === 'off'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">
                        {t('voorkeuren.niveau.spelerTitel')}{' '}
                        <span className="font-normal text-[10px] text-slate-500 dark:text-slate-400">
                          {t('voorkeuren.niveau.spelerStandaard')}
                        </span>
                      </span>
                      {inspectieModus === 'off' && (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {t('voorkeuren.niveau.spelerDesc')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="inspectiemodus-option-trainer"
                    onClick={() => {
                      setInspectieModus('trainer');
                      setDevTraceEnabled(false);
                      setDevBiddingTraceEnabled(false);
                      setBevestigDevTraceOpen(false);
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                      inspectieModus === 'trainer'
                        ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 text-sky-950 dark:text-sky-200 ring-1 ring-sky-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-900 dark:text-sky-300">
                        {t('voorkeuren.niveau.trainerTitel')}
                      </span>
                      {inspectieModus === 'trainer' && (
                        <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {t('voorkeuren.niveau.trainerDesc')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="inspectiemodus-option-developer"
                    onClick={() => setInspectieModus('developer')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                      inspectieModus === 'developer'
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                        {t('voorkeuren.niveau.developerTitel')}
                      </span>
                      {inspectieModus === 'developer' && (
                        <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {t('voorkeuren.niveau.developerDesc')}
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. Developer Trace schakelaar met tweestaps-bevestiging */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('biddingTrace.developerSwitchLabel')}
                  </span>
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-dev-trace"
                    titel={t('biddingTrace.developerSwitchLabel')}
                    tekst={t('biddingTrace.developerSwitchBeschrijving')}
                  />
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={devTraceEnabled}
                  disabled={!kanDevTraceBedienen}
                  data-testid="dev-bidding-trace-toggle"
                  onClick={handleKlikDevTraceToggle}
                  className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                    !kanDevTraceBedienen
                      ? 'bg-slate-100/70 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-75'
                      : devTraceEnabled
                        ? 'bg-amber-50/90 dark:bg-amber-950/50 border-amber-500 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/20 cursor-pointer'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Terminal className="w-4 h-4 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        {t('biddingTrace.developerSwitchLabel')}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {!kanDevTraceBedienen
                          ? t('voorkeuren.niveau.devTraceVergrendeld')
                          : devTraceEnabled
                            ? t('voorkeuren.niveau.devTraceIngeschakeld')
                            : t('voorkeuren.niveau.devTraceUitgeschakeld')}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      devTraceEnabled
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {devTraceEnabled
                      ? t('voorkeuren.niveau.badgeAan')
                      : t('voorkeuren.niveau.badgeUit')}
                  </span>
                </button>

                {bevestigDevTraceOpen && !devTraceEnabled && (
                  <div
                    role="alertdialog"
                    aria-labelledby="dev-trace-bevestig-titel"
                    data-testid="dev-trace-bevestig-dialoog"
                    className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/70 text-amber-950 dark:text-amber-100 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p id="dev-trace-bevestig-titel" className="text-xs leading-relaxed">
                        {t('voorkeuren.niveau.devTraceBevestigVraag')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        data-testid="btn-annuleer-dev-trace"
                        onClick={() => setBevestigDevTraceOpen(false)}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t('algemeen.annuleren')}
                      </button>
                      <button
                        type="button"
                        data-testid="btn-bevestig-dev-trace"
                        onClick={() => {
                          setDevTraceEnabled(true);
                          setBevestigDevTraceOpen(false);
                        }}
                        className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 border border-amber-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {t('voorkeuren.niveau.devTraceBevestigKnop')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {effectieveTab === 'robots' && (
            <section
              data-testid="voorkeuren-paneel-robots"
              className="space-y-4"
            >
              <ThreeStepSlider<RobotRekenBudgetProfiel>
                id="robot-rekenbudget-slider"
                testId="slider-robot-rekenbudget"
                label={t('voorkeuren.robots.sectieLabel')}
                intro={t('voorkeuren.robots.intro')}
                icon={<Cpu className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />}
                tooltip={
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-robots-budget"
                    titel={t('voorkeuren.robots.sectieLabel')}
                    tekst={t('voorkeuren.robots.uitlegTooltip')}
                  />
                }
                value={robotRekenBudget}
                onChange={setRobotRekenBudget}
                options={[
                  {
                    value: 'vlot',
                    label: t('voorkeuren.robots.vlotTitel'),
                    badge: t('voorkeuren.robots.vlotBadge'),
                    description: t('voorkeuren.robots.vlotDesc'),
                    meta: t('voorkeuren.robots.vlotMeta', {
                      werelden: ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdWerelden,
                      ms: ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdMaxTijdMs,
                    }),
                    testId: 'robot-budget-option-vlot',
                  },
                  {
                    value: 'wedstrijd',
                    label: t('voorkeuren.robots.wedstrijdTitel'),
                    badge: t('voorkeuren.robots.wedstrijdBadge'),
                    description: t('voorkeuren.robots.wedstrijdDesc'),
                    meta: t('voorkeuren.robots.wedstrijdMeta', {
                      werelden: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdWerelden,
                      ms: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdMaxTijdMs,
                    }),
                    testId: 'robot-budget-option-wedstrijd',
                  },
                  {
                    value: 'doordacht',
                    label: t('voorkeuren.robots.doordachtTitel'),
                    badge: t('voorkeuren.robots.doordachtBadge'),
                    description: t('voorkeuren.robots.doordachtDesc'),
                    meta: t('voorkeuren.robots.doordachtMeta', {
                      werelden: ROBOT_REKENBUDGET_CONFIGS.doordacht.hoofdWerelden,
                      ms: ROBOT_REKENBUDGET_CONFIGS.doordacht.hoofdMaxTijdMs,
                    }),
                    testId: 'robot-budget-option-doordacht',
                  },
                ]}
              />

              <ThreeStepSlider<RobotBiedAgressiviteit>
                id="robot-bied-agressiviteit-slider"
                testId="slider-robot-bied-agressiviteit"
                label={t('voorkeuren.robots.agressiviteitLabel')}
                intro={t('voorkeuren.robots.agressiviteitIntro')}
                icon={<Sliders className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />}
                tooltip={
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-robots-agressiviteit"
                    titel={t('voorkeuren.robots.agressiviteitLabel')}
                    tekst={t('voorkeuren.robots.agressiviteitTooltip')}
                  />
                }
                value={robotBiedAgressiviteit}
                onChange={setRobotBiedAgressiviteit}
                options={[
                  {
                    value: 'defensive',
                    label: t('voorkeuren.robots.agressiviteitVerdedigendTitel'),
                    description: t('voorkeuren.robots.agressiviteitVerdedigendDesc'),
                    testId: 'robot-agressiviteit-option-defensive',
                  },
                  {
                    value: 'normal',
                    label: t('voorkeuren.robots.agressiviteitNormaalTitel'),
                    badge: t('voorkeuren.robots.agressiviteitNormaalBadge'),
                    description: t('voorkeuren.robots.agressiviteitNormaalDesc'),
                    testId: 'robot-agressiviteit-option-normal',
                  },
                  {
                    value: 'aggressive',
                    label: t('voorkeuren.robots.agressiviteitAgressiefTitel'),
                    description: t('voorkeuren.robots.agressiviteitAgressiefDesc'),
                    testId: 'robot-agressiviteit-option-aggressive',
                  },
                ]}
              />

              <ThreeStepSlider<RobotSpeelPauze>
                id="robot-speelpauze-slider"
                testId="slider-robot-speelpauze"
                label={t('voorkeuren.robots.speelPauzeLabel')}
                intro={t('voorkeuren.robots.speelPauzeIntro')}
                icon={<Clock className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />}
                tooltip={
                  <VoorkeurInfoTooltip
                    testId="info-tooltip-robots-speelpauze"
                    titel={t('voorkeuren.robots.speelPauzeLabel')}
                    tekst={t('voorkeuren.robots.speelPauzeTooltip')}
                  />
                }
                value={robotSpeelPauze}
                onChange={setRobotSpeelPauze}
                options={[
                  {
                    value: 'fast',
                    label: t('voorkeuren.robots.speelPauzeSnelTitel'),
                    description: t('voorkeuren.robots.speelPauzeSnelDesc'),
                    meta: t('voorkeuren.robots.speelPauzeMeta', {
                      ms: ROBOT_SPEELPAUZE_CONFIGS.fast.actieVertragingMs,
                    }),
                    testId: 'robot-speelpauze-option-fast',
                  },
                  {
                    value: 'normal',
                    label: t('voorkeuren.robots.speelPauzeNormaalTitel'),
                    badge: t('voorkeuren.robots.speelPauzeNormaalBadge'),
                    description: t('voorkeuren.robots.speelPauzeNormaalDesc'),
                    meta: t('voorkeuren.robots.speelPauzeMeta', {
                      ms: ROBOT_SPEELPAUZE_CONFIGS.normal.actieVertragingMs,
                    }),
                    testId: 'robot-speelpauze-option-normal',
                  },
                  {
                    value: 'relaxed',
                    label: t('voorkeuren.robots.speelPauzeRustigTitel'),
                    description: t('voorkeuren.robots.speelPauzeRustigDesc'),
                    meta: t('voorkeuren.robots.speelPauzeMeta', {
                      ms: ROBOT_SPEELPAUZE_CONFIGS.relaxed.actieVertragingMs,
                    }),
                    testId: 'robot-speelpauze-option-relaxed',
                  },
                ]}
              />

              <div
                data-testid="robot-budget-bieden-toelichting"
                className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-3.5 space-y-1"
              >
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {t('voorkeuren.robots.biedenToelichtingTitel')}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {t('voorkeuren.robots.biedenToelichting')}
                </p>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 pt-1">
                  {t('voorkeuren.robots.toekomstHint')}
                </p>
              </div>
            </section>
          )}

          {effectieveTab === 'backup' && (
            <section
              data-testid="sectie-profiel-backup"
              className="space-y-3"
            >
              <div className="flex items-center gap-1.5">
                <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('biedsysteem.profielBackupTitel')} (mybridge-profiel.json)
                </span>
                <VoorkeurInfoTooltip
                  testId="info-tooltip-backup"
                  titel={t('biedsysteem.profielBackupTitel')}
                  tekst={t('biedsysteem.profielBackupUitleg')}
                />
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                <p
                  data-testid="backup-opslag-toelichting"
                  className="text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  {t('voorkeuren.backup.opslagToelichting')}
                </p>

                <p
                  data-testid="backup-inhoud-samenvatting"
                  className="text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums"
                >
                  {t('voorkeuren.backup.inhoudSamenvatting', {
                    systemen: aantalEigenSystemen,
                    spellen: geschiedenisRecords.length,
                  })}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-exporteer-volledig-profiel"
                    onClick={handleExporteerVolledigProfiel}
                    className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('biedsysteem.exporteerVolledigProfielKnop')}
                  </button>

                  <select
                    data-testid="select-herstel-modus"
                    aria-label={t('voorkeuren.backup.herstelModusAriaLabel')}
                    value={herstelModus}
                    onChange={(e) =>
                      setHerstelModus(
                        e.target.value === 'overschrijven' ? 'overschrijven' : 'samenvoegen'
                      )
                    }
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value="samenvoegen">{t('biedsysteem.herstelModusSamenvoegen')}</option>
                    <option value="overschrijven">{t('biedsysteem.herstelModusOverschrijven')}</option>
                  </select>

                  <input
                    ref={profielFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleHerstelVolledigProfielBestand}
                    className="hidden"
                    data-testid="input-herstel-volledig-profiel"
                  />
                  <button
                    type="button"
                    data-testid="btn-herstel-volledig-profiel"
                    onClick={() => profielFileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('biedsysteem.herstelVolledigProfielKnop')}
                  </button>
                </div>

                <p
                  data-testid="backup-herstel-modus-uitleg"
                  className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 min-h-[2.25rem]"
                >
                  {herstelModus === 'overschrijven'
                    ? t('voorkeuren.backup.herstelModusOverschrijvenUitleg')
                    : t('voorkeuren.backup.herstelModusSamenvoegenUitleg')}
                </p>

                {backupFout && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-700/60 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {backupFout}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBackupFout(null)}
                      className="cursor-pointer"
                      aria-label={t('algemeen.sluiten')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {backupMelding && (
                  <div
                    data-testid="backup-actie-melding"
                    className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {backupMelding}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBackupMelding(null)}
                      className="cursor-pointer"
                      aria-label={t('algemeen.sluiten')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {isDeveloperModus && effectieveTab === 'td' && (
            <section
              data-testid="voorkeuren-paneel-td"
              className="space-y-4"
            >
              <div className="flex items-center gap-1.5">
                <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('voorkeuren.td.titel')}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 space-y-3">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {t('voorkeuren.td.uitleg')}
                </p>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t('voorkeuren.td.wedstrijdserverLabel')}
                  </span>
                  <input
                    type="url"
                    data-testid="voorkeuren-td-worker-url-input"
                    value={tdWorkerUrl}
                    onChange={(e) => setTdWorkerUrl(e.target.value)}
                    placeholder={t('voorkeuren.td.wedstrijdserverPlaceholder')}
                    className={`w-full px-3 py-2 text-xs font-mono rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                      tdWorkerUrlOngeldig
                        ? 'border-red-400 dark:border-red-600 focus:ring-red-500'
                        : 'border-slate-300 dark:border-slate-700 focus:ring-[#1E5631]'
                    }`}
                  />
                </label>

                <p
                  data-testid="voorkeuren-td-worker-url-error"
                  className={`text-[11px] min-h-[1rem] text-red-600 dark:text-red-400 ${
                    tdWorkerUrlOngeldig ? 'visible' : 'invisible'
                  }`}
                >
                  {t('voorkeuren.td.ongeldigeUrlMelding')}
                </p>

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700/70 pt-2.5">
                  {t('voorkeuren.td.beveiligingOpmerking')}
                </p>
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={handleAnnuleer}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('algemeen.annuleren')}
          </button>
          <button
            type="button"
            data-testid="save-preferences-btn"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-bold text-white bg-[#1E5631] rounded-lg hover:bg-[#163E23] transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('voorkeuren.opslaanKnop')}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface VoorkeurenOpgeslagenToastProps {
  zichtbaar: boolean;
  onSluiten: () => void;
}

export function VoorkeurenOpgeslagenToast({
  zichtbaar,
  onSluiten,
}: VoorkeurenOpgeslagenToastProps): ReactElement | null {
  const { t } = useTranslation();
  if (!zichtbaar) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="voorkeuren-opgeslagen-toast"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#1E5631] dark:bg-emerald-700 text-white shadow-lg border border-[#D4AF37]/45 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#D4AF37]" />
      <span>{t('voorkeuren.opgeslagenBevestiging')}</span>
      <button
        type="button"
        data-testid="voorkeuren-opgeslagen-toast-sluit"
        onClick={onSluiten}
        aria-label={t('algemeen.sluiten')}
        className="ml-1 p-0.5 rounded-md text-emerald-100 hover:text-white hover:bg-emerald-800/50 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
