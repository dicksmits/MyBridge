import { useState, type ReactElement } from 'react';
import { Settings, X, Layers, Languages, ArrowUpDown, Check, Sliders, Palette, Image as ImageIcon, Clock, Search, Radio } from 'lucide-react';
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
  const [learningMode, setLearningMode] = useState<boolean>(
    Boolean(preferences.learningMode)
  );

  const handleSave = () => {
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
      learningMode,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400">
              <Settings className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Speler Voorkeuren &amp; Kaartsets
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Personaliseer kaartstijl, kaartrug, hand-sortering en taalweergave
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
          {/* Sectie A: Kaartset Kiezen */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-emerald-600" />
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
                        ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                    }`}
                  >
                    {/* Visual Card Preview */}
                    <div className="w-10 h-14 rounded-md shadow-xs overflow-hidden shrink-0 flex items-center justify-center bg-white border border-slate-200">
                      <img
                        src={samplePath}
                        alt={`Preview ${opt.label}`}
                        className="w-full h-full object-cover pointer-events-none rounded-md"
                      />
                    </div>

                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="font-semibold text-xs text-slate-900 flex items-center justify-between gap-1">
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sectie B: Kaartrug Kiezen */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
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
                        ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                    }`}
                  >
                    {/* Visual Card Back Swatch */}
                    <div className="relative w-12 h-16 rounded-md border border-slate-300 shadow-xs overflow-hidden bg-slate-900">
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

                    <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                      {KAART_RUG_NAMES[rugKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sectie 1: Hoofdmodus Hand-sortering */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ArrowUpDown className="w-4 h-4 text-emerald-600" />
              Sorteervolgorde van je Hand
            </label>

            <div className="grid grid-cols-1 gap-2">
              {/* Option 1: Standaard (per kleur) */}
              <button
                type="button"
                onClick={() => setSorteervolgorde('standaard')}
                className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  sorteervolgorde === 'standaard'
                    ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 flex items-center gap-2">
                    <span>Standaard (♠ ♥ ♦ ♣)</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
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
                    ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Op Kleurlengte</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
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
                    ? 'bg-emerald-50/80 border-emerald-500 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-xs text-slate-900 flex items-center gap-2">
                    <span>Op HCP-waarde</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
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
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-600" />
              Kleurvolgorde (van links naar rechts)
            </label>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setKleurVolgorde('shrk')}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                  kleurVolgorde === 'shrk'
                    ? 'bg-emerald-50/80 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="text-xs text-slate-900 flex items-center gap-2">
                  <span className="font-bold">♠ ♥ ♦ ♣</span>
                  <span className="text-slate-500 text-[11px]">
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
                    ? 'bg-emerald-50/80 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="text-xs text-slate-900 flex items-center gap-2">
                  <span className="font-bold">♠ ♥ ♣ ♦</span>
                  <span className="text-slate-500 text-[11px]">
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
                    ? 'bg-emerald-50/80 border-emerald-500 font-medium ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                }`}
              >
                <div className="text-xs text-slate-900 flex items-center gap-2">
                  <span className="font-bold">♣ ♥ ♠ ♦</span>
                  <span className="text-slate-500 text-[11px]">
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
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ArrowUpDown className="w-4 h-4 text-emerald-600" />
              Binnen kleur (van links naar rechts)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setKaartRichting('hoog_naar_laag')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  kaartRichting === 'hoog_naar_laag'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span>Hoog naar Laag (Aas ➔ 2)</span>
                {kaartRichting === 'hoog_naar_laag' && (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setKaartRichting('laag_naar_hoog')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  kaartRichting === 'laag_naar_hoog'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span>Laag naar Hoog (2 ➔ Aas)</span>
                {kaartRichting === 'laag_naar_hoog' && (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                )}
              </button>
            </div>
          </div>

          {/* Sectie 4: Taalvoorkeur */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-emerald-600" />
              Taal
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTaal('nl')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  taal === 'nl'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span>🇳🇱 Nederlands</span>
                {taal === 'nl' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </button>

              <button
                type="button"
                onClick={() => setTaal('en')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 text-xs ${
                  taal === 'en'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <span>🇬🇧 English</span>
                {taal === 'en' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </button>
            </div>
          </div>

          {/* Sectie 5: Slag-afhandeling (Slagdelay Modus) */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-600" />
              Slag-afhandeling (Slagdelay Modus)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="slagdelay-option-automatisch"
                onClick={() => setSlagDelayModus('automatisch')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 text-xs ${
                  slagDelayModus === 'automatisch'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>Automatisch (Timer)</span>
                  {slagDelayModus === 'automatisch' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal">
                  Slag verdwijnt na ingestelde pauze
                </span>
              </button>

              <button
                type="button"
                data-testid="slagdelay-option-handmatig"
                onClick={() => setSlagDelayModus('handmatig')}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 text-xs ${
                  slagDelayModus === 'handmatig'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>Handmatig (Klik op knop)</span>
                  {slagDelayModus === 'handmatig' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal">
                  Bevestig met &quot;Volgende slag&quot;-knop
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 6: Biedinspector & Developer/Trainer Modus */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-600" />
              Biedinspector &amp; Traceer Modus
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                data-testid="inspectiemodus-option-off"
                onClick={() => setInspectieModus('off')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'off'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-900 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Uitgeschakeld</span>
                  {inspectieModus === 'off' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Standaard veiling zonder inspectiepaneel
                </span>
              </button>

              <button
                type="button"
                data-testid="inspectiemodus-option-trainer"
                onClick={() => setInspectieModus('trainer')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'trainer'
                    ? 'bg-sky-50 border-sky-500 font-bold text-sky-950 shadow-xs ring-1 ring-sky-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-900">Trainer Modus</span>
                  {inspectieModus === 'trainer' && (
                    <Check className="w-3.5 h-3.5 text-sky-600" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Educatieve toelichting en hand-evaluatie
                </span>
              </button>

              <button
                type="button"
                data-testid="inspectiemodus-option-developer"
                onClick={() => setInspectieModus('developer')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  inspectieModus === 'developer'
                    ? 'bg-amber-50 border-amber-500 font-bold text-amber-950 shadow-xs ring-1 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900">Developer Mode</span>
                  {inspectieModus === 'developer' && (
                    <Check className="w-3.5 h-3.5 text-amber-600" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Volledige rule hierarchy, triggers &amp; afwijzingen
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 7: Signaleersysteem (Tegenspel & Afwerpen) */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-600" />
              Signaleersysteem (Tegenspel &amp; Afwerpen)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="signalsystem-option-STANDARD_HIGH_LOW"
                onClick={() => setSignalSystem('STANDARD_HIGH_LOW')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  signalSystem === 'STANDARD_HIGH_LOW'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-950 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Standaard Hoog-Laag</span>
                  {signalSystem === 'STANDARD_HIGH_LOW' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Hoog = aan / even aantal · Laag = af / oneven aantal.
                </span>
              </button>

              <button
                type="button"
                data-testid="signalsystem-option-SCHIEDAMS_DISCARD"
                onClick={() => setSignalSystem('SCHIEDAMS_DISCARD')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  signalSystem === 'SCHIEDAMS_DISCARD'
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-950 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Schiedams seinen</span>
                  {signalSystem === 'SCHIEDAMS_DISCARD' && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Laag = aan; afwerpen: zwart vraagt rood, rood vraagt zwart (6 neutraal).
                </span>
              </button>
            </div>
          </div>

          {/* Sectie 8: Leermodus / Training (Hints & Actie Terugdraaien) */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-600" />
              Leermodus / Training (Hints &amp; Actie Terugdraaien)
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="learningmode-option-off"
                onClick={() => setLearningMode(false)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  !learningMode
                    ? 'bg-emerald-50/80 border-emerald-500 font-bold text-emerald-950 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">Uitgeschakeld (Wedstrijdmodus)</span>
                  {!learningMode && (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Geen hints of terugdraaien van acties tijdens het spelen.
                </span>
              </button>

              <button
                type="button"
                data-testid="learningmode-option-on"
                onClick={() => setLearningMode(true)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  learningMode
                    ? 'bg-indigo-50 border-indigo-500 font-bold text-indigo-950 shadow-xs ring-1 ring-indigo-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-900">Leermodus / Training Actief</span>
                  {learningMode && (
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-normal mt-1 leading-tight">
                  Toont de Hint-knop (bieden &amp; afspelen) en de knop &quot;Actie terugdraaien&quot; (Undo).
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors shadow-xs cursor-pointer"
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
