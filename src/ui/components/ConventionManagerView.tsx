import { useState, type ReactElement } from 'react';
import {
  type BiedSysteemDefinitie,
  type ConventieFamilie,
} from '../../types/bidding';
import {
  BESCHIKBARE_BIEDSYSTEMEN,
  getActiefBiedSysteem,
  setActiefBiedSysteem,
  getActiefJsonSysteem,
  setActiefJsonSysteem,
  maakBiedSysteem,
} from '../../engine/biddingEngine';
import type { BiedSysteem } from '../../engine/biddingSchema';
import { valideerBiedSysteemData } from '../../engine/biddingValidator';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../../data/bidding';
import { Settings2, ShieldCheck, ChevronDown, ChevronUp, X, Database, CheckCircle2, AlertTriangle } from 'lucide-react';

export interface ConventionManagerViewProps {
  actiefSysteem?: BiedSysteemDefinitie;
  onSysteemWissel?: (systeem: BiedSysteemDefinitie) => void;
  onFamilieToggle?: (familieId: string, ingeschakeld: boolean) => void;
  onSluiten?: () => void;
}

export function ConventionManagerView({
  actiefSysteem: propsSysteem,
  onSysteemWissel,
  onFamilieToggle,
  onSluiten,
}: ConventionManagerViewProps): ReactElement {
  const [systeem, setSysteem] = useState<BiedSysteemDefinitie>(
    () => propsSysteem ?? getActiefBiedSysteem()
  );
  const [jsonSysteem, setJsonSysteem] = useState<BiedSysteem>(() => {
    if (propsSysteem?.id === 'acol') {
      return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard') ?? getActiefJsonSysteem();
    }
    if (propsSysteem?.id === 'biedermeijer_rood') {
      return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen') ?? getActiefJsonSysteem();
    }
    return getActiefJsonSysteem();
  });
  const [uitgeklapteFamilies, setUitgeklapteFamilies] = useState<Record<string, boolean>>({
    '1sa_antwoorden': true,
  });
  const [uitgeklapteJsonFamilies, setUitgeklapteJsonFamilies] = useState<Record<string, boolean>>({});

  const validatie = valideerBiedSysteemData({
    systeem: jsonSysteem,
    regels: ALLE_BASIS_REGELS,
    families: ALLE_BASIS_FAMILIES,
  });

  const handleSysteemKiezen = (systeemId: string) => {
    const gekozen = BESCHIKBARE_BIEDSYSTEMEN.find((s) => s.id === systeemId);
    if (!gekozen) return;
    setSysteem(gekozen);
    setActiefBiedSysteem(gekozen);
    setJsonSysteem(getActiefJsonSysteem());
    onSysteemWissel?.(gekozen);
  };

  const handleJsonSysteemKiezen = (jsonId: string) => {
    const gekozen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === jsonId);
    if (!gekozen) return;
    setJsonSysteem(gekozen);
    setActiefJsonSysteem(gekozen);
  };

  const handleToggleJsonFamilie = (familieId: string) => {
    const huidigeStatus = jsonSysteem.actieveFamilies[familieId] ?? true;
    const geüpdatet: BiedSysteem = {
      ...jsonSysteem,
      actieveFamilies: {
        ...jsonSysteem.actieveFamilies,
        [familieId]: !huidigeStatus,
      },
    };
    setJsonSysteem(geüpdatet);
    setActiefJsonSysteem(geüpdatet);
  };

  const handleToggleFamilie = (familieId: string) => {
    const targetFamilie = systeem.families.find((f) => f.id === familieId);
    if (!targetFamilie) return;

    const nieuweStatus = !targetFamilie.ingeschakeld;
    const geüpdatet = maakBiedSysteem(systeem, {
      [nieuweStatus ? 'ingeschakeldeFamilies' : 'uitgeschakeldeFamilies']: [familieId],
    });

    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onFamilieToggle?.(familieId, nieuweStatus);
    onSysteemWissel?.(geüpdatet);
  };

  const toggleUitklappen = (familieId: string) => {
    setUitgeklapteFamilies((prev) => ({
      ...prev,
      [familieId]: !prev[familieId],
    }));
  };

  const handleToggleGerber = () => {
    const geüpdatet: BiedSysteemDefinitie = {
      ...systeem,
      basisParameters: {
        ...systeem.basisParameters,
        useGerber: !(systeem.basisParameters.useGerber ?? false),
      },
    };
    setSysteem(geüpdatet);
    setActiefBiedSysteem(geüpdatet);
    onSysteemWissel?.(geüpdatet);
  };

  return (
    <div
      data-testid="convention-manager-view"
      className="max-w-4xl mx-auto p-4 sm:p-6 bg-slate-900 text-slate-100 rounded-2xl shadow-xl border border-slate-800"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-600/20 text-emerald-400 rounded-lg border border-emerald-500/30">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              Biedsysteem & Conventiebeheer
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                3-Laags DSL
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Configureer het actieve biedsysteem (Niveau 3), conventiefamilies (Niveau 2) en atomaire regels (Niveau 1)
            </p>
          </div>
        </div>
        {onSluiten && (
          <button
            type="button"
            onClick={onSluiten}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Niveau 3: Systeemkiezer & Basisparameters */}
      <div className="bg-slate-800/60 rounded-xl p-4 border border-slate-700/60 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <label htmlFor="systeem-select" className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-1">
              Niveau 3: Actief Biedsysteem
            </label>
            <select
              id="systeem-select"
              data-testid="systeem-select"
              value={systeem.id}
              onChange={(e) => handleSysteemKiezen(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
            >
              {BESCHIKBARE_BIEDSYSTEMEN.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs text-slate-400 max-w-md">
            <p className="italic">{systeem.beschrijving}</p>
          </div>
        </div>

        {/* Basisparameters overzicht */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-700/50 text-xs">
          <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-700/40">
            <span className="text-slate-400 block mb-0.5">Hoge Kleuren</span>
            <span className="font-semibold text-slate-200">
              {systeem.basisParameters.vierKaartHoog ? '4-kaart hoog' : '5-kaart hoog'}
            </span>
          </div>
          <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-700/40">
            <span className="text-slate-400 block mb-0.5">1SA Bereik</span>
            <span className="font-semibold text-slate-200">
              {systeem.basisParameters.saMinHcp}–{systeem.basisParameters.saMaxHcp} HCP
            </span>
          </div>
          <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-700/40">
            <span className="text-slate-400 block mb-0.5">Openingskracht</span>
            <span className="font-semibold text-slate-200">
              {systeem.basisParameters.minHcpVoorOpening ?? 12}+ HCP / Zar 26+
            </span>
          </div>
          <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-700/40">
            <span className="text-slate-400 block mb-0.5">Status Motor</span>
            <span className="font-semibold text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Gekoppeld
            </span>
          </div>

          {/* Gerber 4♣ Optionele Schakelaar */}
          <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-700/40 flex items-center justify-between col-span-2 sm:col-span-4 mt-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-200">Gerber 4♣ Conventie</span>
              <span className="text-slate-400 text-2xs">(4♣ Azen vragen direct op 1SA/2SA opening)</span>
            </div>
            <button
              type="button"
              data-testid="toggle-use-gerber"
              onClick={handleToggleGerber}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                systeem.basisParameters.useGerber ? 'bg-emerald-600' : 'bg-slate-700'
              }`}
              aria-label="Toggle Gerber 4♣"
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  systeem.basisParameters.useGerber ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Niveau 2: Conventie Families */}
      <div>
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          Niveau 2: Conventiefamilies & Bundels
        </h3>
        <div className="space-y-3">
          {systeem.families.map((familie: ConventieFamilie) => {
            const isUitgeklapt = !!uitgeklapteFamilies[familie.id];
            return (
              <div
                key={familie.id}
                data-testid={`familie-card-${familie.id}`}
                className={`rounded-xl border transition-colors ${
                  familie.ingeschakeld
                    ? 'bg-slate-800/80 border-slate-700'
                    : 'bg-slate-900/40 border-slate-800 opacity-75'
                }`}
              >
                {/* Familie Header */}
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid={`familie-toggle-${familie.id}`}
                      onClick={() => handleToggleFamilie(familie.id)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                        familie.ingeschakeld ? 'bg-emerald-600' : 'bg-slate-700'
                      }`}
                      aria-label={`Toggle ${familie.naam}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          familie.ingeschakeld ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm">
                          {familie.naam}
                        </span>
                        <span
                          className={`text-2xs uppercase px-1.5 py-0.5 rounded font-mono ${
                            familie.ingeschakeld
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-700/50 text-slate-400 border border-slate-600/40'
                          }`}
                        >
                          {familie.ingeschakeld ? 'Ingeschakeld' : 'Uitgeschakeld'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {familie.beschrijving}
                      </p>
                    </div>
                  </div>

                  {/* Uitklapknop voor Niveau 1 regels */}
                  <button
                    type="button"
                    onClick={() => toggleUitklappen(familie.id)}
                    className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-xs"
                    aria-label="Toon regels"
                  >
                    <span>{familie.regels.length} regels</span>
                    {isUitgeklapt ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Niveau 1: Uitgeklapte Atomaire Regels */}
                {isUitgeklapt && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-700/40">
                    <span className="text-2xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                      Niveau 1: Atomaire Biedregels
                    </span>
                    <div className="space-y-2">
                      {familie.regels.map((regel) => (
                        <div
                          key={regel.id}
                          className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-200">
                              {regel.naam}
                            </span>
                            {regel.alert && (
                              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1 py-0.2 rounded text-2xs font-bold">
                                ALERT
                              </span>
                            )}
                            <span className="text-slate-400 text-2xs">
                              (prioriteit: {regel.prioriteit})
                            </span>
                          </div>
                          <div className="text-slate-400 flex items-center gap-2 text-2xs">
                            {regel.uitleg && (
                              <span className="italic">{regel.uitleg}</span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                              Bod: {regel.bod.niveau} {regel.bod.kleur ?? 'Pas'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* JSON-Regelbibliotheek & Actief Profiel (Fase 4) */}
      <div
        data-testid="json-bibliotheek-sectie"
        className="mt-6 bg-slate-800/50 rounded-xl p-4 border border-slate-700/60 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/50 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                JSON-Biedbibliotheek (Fase 5)
                <span
                  data-testid="json-validatie-badge"
                  className={`inline-flex items-center gap-1 text-2xs px-2 py-0.5 rounded-full border ${
                    validatie.isGeldig
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border-red-500/30'
                  }`}
                >
                  {validatie.isGeldig ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  {validatie.isGeldig
                    ? `Valide · ${ALLE_BASIS_FAMILIES.length} families · ${ALLE_BASIS_REGELS.length} regels`
                    : `${validatie.fouten.length} validatiefouten`}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Actief JSON-profiel: <strong className="text-slate-200">{jsonSysteem.naam}</strong> ({jsonSysteem.id})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="json-systeem-select" className="text-xs text-slate-400">
              JSON-Profiel:
            </label>
            <select
              id="json-systeem-select"
              data-testid="json-systeem-select"
              value={jsonSysteem.id}
              onChange={(e) => handleJsonSysteemKiezen(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-white text-xs rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none cursor-pointer"
            >
              {INGEBOUWDE_JSON_SYSTEMEN.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.naam}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ALLE_BASIS_FAMILIES.map((jf) => {
            const actief = jsonSysteem.actieveFamilies[jf.id] ?? jf.standaardActief;
            const familieRegels = ALLE_BASIS_REGELS.filter((r) => r.familieId === jf.id);
            const open = !!uitgeklapteJsonFamilies[jf.id];
            return (
              <div
                key={jf.id}
                data-testid={`json-familie-${jf.id}`}
                className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{jf.naam}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{jf.id} · {familieRegels.length} regels</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`json-familie-toggle-${jf.id}`}
                      onClick={() => handleToggleJsonFamilie(jf.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                        actief
                          ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {actief ? 'Aan' : 'Uit'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUitgeklapteJsonFamilies((prev) => ({ ...prev, [jf.id]: !prev[jf.id] }))
                      }
                      className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                      aria-label={`Toon JSON-regels voor ${jf.naam}`}
                    >
                      {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                {open && familieRegels.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    {familieRegels.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                        <span className="truncate font-mono text-slate-400">{r.id}</span>
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-800 font-mono text-emerald-300">
                          {r.bod} (p{r.prioriteit})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
