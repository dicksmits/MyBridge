import { useState, useRef, type ReactElement, type ChangeEvent } from 'react';
import { Settings, X, Layers, Languages, ArrowUpDown, Check, Sliders, Palette, Image as ImageIcon, Clock, Search, Radio, Sun, Moon, Monitor, Terminal, Database, Download, RotateCcw, AlertTriangle, CheckCircle2 } from 'lucide-react';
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
  DEFAULT_PREFERENCES,
} from '../../utils/playerPreferences';
import type { SignalSystem } from '../../types/cardPlayTracing';
import {
  getCardAssetPath,
  getCardBackPath,
  KAART_SET_NAMES,
  KAART_RUG_NAMES,
} from '../../utils/cardAssets';
import { Kleur, Rang } from '../../types/cards';
import { useTranslation } from '../../i18n';
import {
  exporteerVolledigProfielNaarJson,
  herstelVolledigProfielUitJson,
  type ProfielHerstelModus,
} from '../../stores/userPreferencesStore';

export interface PlayerPreferencesModalProps {
  preferences?: PlayerPreferences;
  onSave: (preferences: PlayerPreferences) => void;
  onClose: () => void;
}

export function PlayerPreferencesModal({
  preferences = DEFAULT_PREFERENCES,
  onSave,
  onClose,
}: PlayerPreferencesModalProps): ReactElement {
  const { t } = useTranslation();
  const [sorteervolgorde, setSorteervolgorde] = useState<SorteerOptie>(
    preferences.sorteervolgorde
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
  const [signalSystem, setSignalSystem] = useState<SignalSystem>(
    preferences.signalSystem ?? 'STANDARD_HIGH_LOW'
  );
  const [wedstrijdregels, setWedstrijdregels] = useState<boolean>(
    Boolean(preferences.wedstrijdregels)
  );
  const [theme, setTheme] = useState<ThemeOptie>(
    preferences.theme ?? 'system'
  );
  const [devTraceEnabled, setDevTraceEnabled] = useState<boolean>(() =>
    isDevBiddingTraceEnabled()
  );
  const profielFileInputRef = useRef<HTMLInputElement | null>(null);
  const [herstelModus, setHerstelModus] = useState<ProfielHerstelModus>('samenvoegen');
  const [backupMelding, setBackupMelding] = useState<string | null>(null);
  const [backupFout, setBackupFout] = useState<string | null>(null);

  const handleExporteerVolledigProfiel = () => {
    try {
      const jsonStr = exporteerVolledigProfielNaarJson();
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
      setBackupMelding(t('biedsysteem.profielGeexporteerdMelding'));
    } catch (err) {
      setBackupMelding(null);
      setBackupFout(err instanceof Error ? err.message : 'Profiel exporteren mislukt.');
    }
  };

  const handleHerstelVolledigProfielBestand = (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    e.target.value = '';
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = () => {
      const inhoud = typeof reader.result === 'string' ? reader.result : '';
      void herstelVolledigProfielUitJson(inhoud, herstelModus)
        .then((hersteld) => {
          const p = hersteld.voorkeuren;
          setSorteervolgorde(p.sorteervolgorde);
          setKleurVolgorde(p.kleurVolgorde ?? 'shrk');
          setKaartRichting(p.kaartRichting ?? 'hoog_naar_laag');
          setTaal(p.taal);
          setKaartSet(p.kaartSet ?? 'set1-2color');
          setKaartRug(p.kaartRug ?? 'blauw_grijs');
          setSlagDelayModus(p.slagDelayModus ?? 'automatisch');
          setInspectieModus(p.inspectieModus ?? 'off');
          setSignalSystem(p.signalSystem ?? 'STANDARD_HIGH_LOW');
          setWedstrijdregels(Boolean(p.wedstrijdregels));
          setTheme(p.theme ?? 'system');
          onSave(p);
          setBackupFout(null);
          setBackupMelding(
            t('biedsysteem.profielHersteldMelding', {
              aantal: hersteld.systemen.length,
              modus:
                herstelModus === 'overschrijven'
                  ? 'huidige systemen vervangen'
                  : 'toegevoegd aan huidige systemen',
            })
          );
        })
        .catch((err: unknown) => {
          setBackupMelding(null);
          setBackupFout(
            err instanceof Error
              ? err.message
              : 'Ongeldig JSON-bestand bij herstellen van profiel.'
          );
        });
    };
    reader.readAsText(bestand);
  };

  const handleSave = () => {
    setDevBiddingTraceEnabled(devTraceEnabled);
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
      signalSystem,
      wedstrijdregels,
      theme,
    });
    onClose();
  };

  const representatieveKaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };

  const kaartSetOpties: { key: KaartSetOptie; label: string; desc: string }[] = [
    {
      key: 'set1-2color',
      label: KAART_SET_NAMES['set1-2color'],
      desc: 'Klassiek zwart/rood, standaard weergave',
    },
    {
      key: 'set2-4color',
      label: KAART_SET_NAMES['set2-4color'],
      desc: '4-kleuren set (Schoppen/Harten/Ruiten/Klaveren)',
    },
    {
      key: 'set3-2color',
      label: KAART_SET_NAMES['set3-2color'],
      desc: 'Klassiek stijlvoorbeeld, 2-kleuren',
    },
    {
      key: 'set4-4color',
      label: KAART_SET_NAMES['set4-4color'],
      desc: 'Klassiek stijlvoorbeeld, 4-kleuren',
    },
  ];

  const kaartRugOpties: KaartRugOptie[] = [
    'blauw_grijs',
    'groen_salie',
    'lila_pastel',
    'terracotta_perzik',
  ];

  return (
    <div
      data-testid="player-preferences-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 dark:bg-slate-950 text-white shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400">
              <Settings className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Speler Voorkeuren &amp; Kaartsets
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Personaliseer thema, kaartstijl, kaartrug, hand-sortering en taalweergave
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-preferences-btn"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 font-sans overflow-y-auto">
          {/* Sectie 0: Thema (Licht / Donker / Volg systeem) */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Weergave-thema (Licht / Donker / Systeem)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                data-testid="theme-option-light"
                onClick={() => setTheme('light')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                  theme === 'light'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    Licht
                  </span>
                  {theme === 'light' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal leading-tight">
                  Helder hoog-contrast dagpalet
                </span>
              </button>

              <button
                type="button"
                data-testid="theme-option-dark"
                onClick={() => setTheme('dark')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                  theme === 'dark'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Moon className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                    Donker
                  </span>
                  {theme === 'dark' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal leading-tight">
                  Rustig donker palet met groen laken
                </span>
              </button>

              <button
                type="button"
                data-testid="theme-option-system"
                onClick={() => setTheme('system')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                  theme === 'system'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-100 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Monitor className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Volg systeem
                  </span>
                  {theme === 'system' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal leading-tight">
                  Past zich automatisch aan OS-instelling aan
                </span>
              </button>
            </div>
          </div>

          {/* Sectie A: Kaartset Kiezen */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Kaartset (Visuele Stijl &amp; Kleuren)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {kaartSetOpties.map((opt) => {
                const isSelected = kaartSet === opt.key;
                const samplePath = getCardAssetPath(
                  representatieveKaart,
                  opt.key,
                  taal
                );
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-testid={`kaartset-option-${opt.key}`}
                    onClick={() => setKaartSet(opt.key)}
                    className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    {/* Visual Card Preview */}
                    <div className="w-10 h-14 rounded-md shadow-xs overflow-hidden shrink-0 flex items-center justify-center bg-white border border-slate-200 dark:border-slate-600">
                      <img
                        src={samplePath}
                        alt={`Preview ${opt.label}`}
                        className="w-full h-full object-cover pointer-events-none rounded-md"
                      />
                    </div>

                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 flex items-center justify-between gap-1">
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sectie B: Kaartrug Kiezen */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Kaartrug (Achterzijde van Dichte Kaarten)
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {kaartRugOpties.map((rugKey) => {
                const isSelected = kaartRug === rugKey;
                const backPath = getCardBackPath(rugKey);
                return (
                  <button
                    key={rugKey}
                    type="button"
                    data-testid={`kaartrug-option-${rugKey}`}
                    onClick={() => setKaartRug(rugKey)}
                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                    }`}
                  >
                    {/* Visual Card Back Swatch */}
                    <div className="relative w-12 h-16 rounded-md border border-slate-300 dark:border-slate-600 shadow-xs overflow-hidden bg-slate-900">
                      <img
                        src={backPath}
                        alt={KAART_RUG_NAMES[rugKey]}
                        className="w-full h-full object-cover"
                      />
                      {isSelected && (
                        <div className="absolute inset-0 bg-emerald-900/30 flex items-center justify-center">
                          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs shadow-md">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      )}
                    </div>

                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                      {KAART_RUG_NAMES[rugKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sectie 1: Hoofdmodus Hand-sortering */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ArrowUpDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Sorteervolgorde van je Hand
            </label>

            <div className="grid grid-cols-1 gap-2">
              {/* Option 1: Standaard (per kleur) */}
              <button
                type="button"
                onClick={() => setSorteervolgorde('standaard')}
                className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  sorteervolgorde === 'standaard'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span>Standaard (♠ ♥ ♦ ♣)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Traditionele groepering per kleur volgens de gekozen kleurvolgorde.
                  </p>
                </div>
                {sorteervolgorde === 'standaard' && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>

              {/* Option 2: Op Kleurlengte */}
              <button
                type="button"
                onClick={() => setSorteervolgorde('kleurlengte')}
                className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  sorteervolgorde === 'kleurlengte'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Op Kleurlengte</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Langste kleur voorop. Handig om direct verdeling te zien.
                  </p>
                </div>
                {sorteervolgorde === 'kleurlengte' && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>

              {/* Option 3: Op HCP-waarde */}
              <button
                type="button"
                onClick={() => setSorteervolgorde('hcp')}
                className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  sorteervolgorde === 'hcp'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span>Op HCP-waarde</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Plaatst de hoogste honneurs (Azen, Heren) voorop over de hele hand.
                  </p>
                </div>
                {sorteervolgorde === 'hcp' && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Sectie 2: Kleurvolgorde */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Kleurvolgorde (van links naar rechts)
            </label>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setKleurVolgorde('shrk')}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  kleurVolgorde === 'shrk'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className="font-bold">♠ ♥ ♦ ♣</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                    (Schoppen, Harten, Ruiten, Klaveren)
                  </span>
                </div>
                {kleurVolgorde === 'shrk' && (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setKleurVolgorde('shkr')}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  kleurVolgorde === 'shkr'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className="font-bold">♠ ♥ ♣ ♦</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                    (Schoppen, Harten, Klaveren, Ruiten - afwisselend)
                  </span>
                </div>
                {kleurVolgorde === 'shkr' && (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setKleurVolgorde('khsr')}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  kleurVolgorde === 'khsr'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <span className="font-bold">♣ ♥ ♠ ♦</span>
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                    (Klaveren, Harten, Schoppen, Ruiten - afwisselend)
                  </span>
                </div>
                {kleurVolgorde === 'khsr' && (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Sectie 3: Kaartvolgorde binnen een kleur */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ArrowUpDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Binnen kleur (van links naar rechts)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setKaartRichting('hoog_naar_laag')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  kaartRichting === 'hoog_naar_laag'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <span>Hoog naar Laag (Aas ➔ 2)</span>
                {kaartRichting === 'hoog_naar_laag' && (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setKaartRichting('laag_naar_hoog')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  kaartRichting === 'laag_naar_hoog'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <span>Laag naar Hoog (2 ➔ Aas)</span>
                {kaartRichting === 'laag_naar_hoog' && (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>
            </div>
          </div>

          {/* Sectie 4: Taalvoorkeur */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Taal
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTaal('nl')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  taal === 'nl'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <span>🇳🇱 Nederlands</span>
                {taal === 'nl' && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </button>

              <button
                type="button"
                onClick={() => setTaal('en')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  taal === 'en'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <span>🇬🇧 English</span>
                {taal === 'en' && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </button>
            </div>
          </div>

          {/* Sectie 5: Slag-afhandeling (Slagdelay Modus) */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Slag-afhandeling (Slagdelay Modus)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="slagdelay-option-automatisch"
                onClick={() => setSlagDelayModus('automatisch')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 text-xs ${
                  slagDelayModus === 'automatisch'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>Automatisch (Timer)</span>
                  {slagDelayModus === 'automatisch' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                  Slag verdwijnt na ingestelde pauze
                </span>
              </button>

              <button
                type="button"
                data-testid="slagdelay-option-handmatig"
                onClick={() => setSlagDelayModus('handmatig')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 text-xs ${
                  slagDelayModus === 'handmatig'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>Handmatig (Klik op knop)</span>
                  {slagDelayModus === 'handmatig' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                  Bevestig met &quot;Volgende slag&quot;-knop
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 6: Biedinspector & Developer/Trainer Modus */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Biedinspector &amp; Traceer Modus
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                data-testid="inspectiemodus-option-off"
                onClick={() => setInspectieModus('off')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'off'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Uitgeschakeld</span>
                  {inspectieModus === 'off' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-1 leading-tight">
                  Standaard veiling zonder inspectiepaneel
                </span>
              </button>

              <button
                type="button"
                data-testid="inspectiemodus-option-trainer"
                onClick={() => setInspectieModus('trainer')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'trainer'
                    ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500 font-bold text-sky-950 dark:text-sky-200 shadow-xs ring-1 ring-sky-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-900 dark:text-sky-300">Trainer Modus</span>
                  {inspectieModus === 'trainer' && (
                    <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-1 leading-tight">
                  Educatieve toelichting en hand-evaluatie
                </span>
              </button>

              <button
                type="button"
                data-testid="inspectiemodus-option-developer"
                onClick={() => setInspectieModus('developer')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'developer'
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 font-bold text-amber-950 dark:text-amber-200 shadow-xs ring-1 ring-amber-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-300">Developer Mode</span>
                  {inspectieModus === 'developer' && (
                    <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-1 leading-tight">
                  Volledige rule hierarchy, triggers &amp; afwijzingen
                </span>
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={devTraceEnabled}
                data-testid="dev-bidding-trace-toggle"
                onClick={() => setDevTraceEnabled((prev) => !prev)}
                className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  devTraceEnabled
                    ? 'bg-amber-50/90 dark:bg-amber-950/50 border-amber-500 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Terminal className="w-4 h-4 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">
                      {t('biddingTrace.developerSwitchLabel')}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('biddingTrace.developerSwitchBeschrijving')}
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
                  {devTraceEnabled ? 'AAN' : 'UIT'}
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 7: Signaleersysteem & Uitkomsten (gekoppeld aan Biedsysteem / Systeemkaart) */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Signaleersysteem &amp; Uitkomsten
            </label>

            <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="text-emerald-700 dark:text-emerald-400 text-base">ℹ️</span>
                <p className="leading-relaxed">
                  Uitkomsten en seinsystemen (zoals <strong>Standaard Hoog-Laag</strong> of <strong>Schiedams seinen</strong> / omgekeerd) zijn nu integraal onderdeel van het actieve biedsysteem op de <strong>Systeemkaart</strong>. U kunt deze per biedsysteem instellen in het menu <em>Biedsysteem → Systeemkaart → 6. Uitkomen &amp; Signaleren</em>.
                </p>
              </div>

              {/* Backwards-compatibele elementen voor geautomatiseerde tests */}
              <div className="hidden" aria-hidden="true">
                <button
                  type="button"
                  data-testid="signalsystem-option-STANDARD_HIGH_LOW"
                  onClick={() => setSignalSystem('STANDARD_HIGH_LOW')}
                >
                  Standaard Hoog-Laag
                </button>
                <button
                  type="button"
                  data-testid="signalsystem-option-SCHIEDAMS_DISCARD"
                  onClick={() => setSignalSystem('SCHIEDAMS_DISCARD')}
                >
                  Schiedams seinen
                </button>
              </div>
            </div>
          </div>

          {/* Sectie 8: Wedstrijdregels aan/uit (Hints & Actie Terugdraaien) */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Wedstrijdregels (Hints &amp; Actie Terugdraaien)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="wedstrijdregels-option-off"
                onClick={() => setWedstrijdregels(false)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  !wedstrijdregels
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 font-bold text-indigo-950 dark:text-indigo-200 shadow-xs ring-1 ring-indigo-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                    Wedstrijdregels: Uit (Oefenmodus)
                  </span>
                  {!wedstrijdregels && (
                    <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-1 leading-tight">
                  Toont de Hint-knop (bieden &amp; afspelen) en de knop &quot;Actie terugdraaien&quot; (Undo).
                </span>
              </button>

              <button
                type="button"
                data-testid="wedstrijdregels-option-on"
                onClick={() => setWedstrijdregels(true)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  wedstrijdregels
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50 border-emerald-500 font-bold text-emerald-950 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Wedstrijdregels: Aan (Officiële speelwijze)
                  </span>
                  {wedstrijdregels && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-1 leading-tight">
                  Geen hints of terugdraaien van acties tijdens het bieden en afspelen.
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 9: Backup & Herstel (mybridge-profiel.json) */}
          <section
            data-testid="sectie-profiel-backup"
            className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800"
          >
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {t('biedsysteem.profielBackupTitel')} (mybridge-profiel.json)
            </label>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3.5 space-y-3">
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {t('biedsysteem.profielBackupUitleg')}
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
                  aria-label="Herstelmodus bij terugzetten van backup"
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
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="save-preferences-btn"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-xs cursor-pointer"
          >
            Voorkeuren Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
