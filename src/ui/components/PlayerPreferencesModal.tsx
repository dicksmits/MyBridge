import { useState, type ReactElement } from 'react';
import { Settings, X, Layers, Languages, ArrowUpDown, Check, Sliders } from 'lucide-react';
import {
  type PlayerPreferences,
  type SorteerOptie,
  type KleurVolgordeOptie,
  type KaartRichtingOptie,
  type TaalOptie,
  DEFAULT_PREFERENCES,
} from '../../utils/playerPreferences';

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

  const handleSave = () => {
    onSave({
      sorteervolgorde,
      kleurVolgorde,
      kaartRichting,
      taal,
    });
    onClose();
  };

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
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400">
              <Settings className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Speler Voorkeuren
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Personaliseer hand-sortering en taalweergave voor de speeltafel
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
          {/* Sectie 1: Hoofdmodus Hand-sortering */}
          <div className="space-y-3">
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

          {/* Sectie 2: Kleurvolgorde (van links naar rechts) */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-600" />
              Kleurvolgorde (van links naar rechts)
            </label>

            <div className="grid grid-cols-1 gap-2">
              {/* Option A: shrk */}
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

              {/* Option B: shkr */}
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
                    (Schoppen, Harten, Klaveren, Ruiten - afwisselend zwart/rood)
                  </span>
                </div>
                {kleurVolgorde === 'shkr' && (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>

              {/* Option C: khsr */}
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
                    (Klaveren, Harten, Schoppen, Ruiten - afwisselend zwart/rood)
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

