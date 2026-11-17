import { useState, useMemo, type ReactElement } from 'react';
import {
  Kleur,
  Rang,
  Speler,
  type Deal,
} from '../../types/cards';
import type { SpelState } from '../../types/pbn';
import type { Vulnerability } from '../../types/dealer';
import type { DoubleDummyResultaat, ParScoreResultaat } from '../../types/double-dummy';
import {
  berekenDoubleDummySlagen,
  berekenParScore,
} from '../../engine/double-dummy';
import {
  bepaalOptimaalContract,
  type DealOptimaalResultaat,
} from '../../engine/ddsOptimalContract';
import {
  generateDeal,
  type ComposerConstraints,
  type PlayerConstraints,
} from '../../engine/composer/handComposerEngine';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../../engine/dealer';
import { HandView } from '../HandView';
import {
  KLEUR_SYMBOLEN,
  KLEUR_NAMEN,
  RANG_NEDERLANDS,
  isRodeKleur,
} from '../bridgeConstants';
import { Sliders, Sparkles, RotateCcw, RotateCw, ArrowUpDown, BarChart2, ShieldAlert, Zap, Search } from 'lucide-react';
import {
  roteerHandenKlokgewijs,
  roteerHandenTegenKlok,
  draaiHanden180,
  roteerFixedCardsMapKlokgewijs,
  roteerFixedCardsMapTegenKlok,
  draaiFixedCardsMap180,
} from '../../engine/rotation';

export interface ComposerSessionPayload {
  deal: Deal;
  boardNumber?: number;
  dealer?: 'N' | 'E' | 'S' | 'W';
  vulnerable?: Vulnerability;
  ddsMatrix?: DoubleDummyResultaat;
  parResultaat?: ParScoreResultaat;
  optimaalContract?: DealOptimaalResultaat;
}

export interface HandComposerProps {
  initialDeal?: Deal;
  onStartSessieWithDeal?: (payload: ComposerSessionPayload) => void;
  onSpeelSpelState?: (spelState: SpelState) => void;
  onOpenOpKaartentafel?: (payload: ComposerSessionPayload) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  onTestBiedverloopInInspector?: (payload: ComposerSessionPayload) => void;
}

const SPELERS: { key: Speler; label: string; initial: string }[] = [
  { key: 'south', label: 'Zuid (Jij)', initial: 'Z' },
  { key: 'north', label: 'Noord (Partner)', initial: 'N' },
  { key: 'east', label: 'Oost (Tegenstander)', initial: 'O' },
  { key: 'west', label: 'West (Tegenstander)', initial: 'W' },
];

const KLEUREN: Kleur[] = [
  Kleur.Schoppen,
  Kleur.Harten,
  Kleur.Ruiten,
  Kleur.Klaveren,
];

const ALL_RANKS: Rang[] = [
  Rang.Aas,
  Rang.Heer,
  Rang.Vrouw,
  Rang.Boer,
  Rang.Tien,
  Rang.Negen,
  Rang.Acht,
  Rang.Zeven,
  Rang.Zes,
  Rang.Vijf,
  Rang.Vier,
  Rang.Drie,
  Rang.Twee,
];

function maakStandaardConstraints(): Record<Speler, PlayerConstraints> {
  return {
    south: { hcpRange: { min: 12, max: 14 }, suitLength: {} },
    north: { hcpRange: { min: 6, max: 10 }, suitLength: {} },
    east: { hcpRange: {}, suitLength: {} },
    west: { hcpRange: {}, suitLength: {} },
  };
}

export function HandComposer({
  initialDeal,
  onStartSessieWithDeal,
  onSpeelSpelState,
  onOpenOpKaartentafel,
  onSpeelAanTafel,
  onTestBiedverloopInInspector,
}: HandComposerProps): ReactElement {
  const [actieveSpeler, setActieveSpeler] = useState<Speler>('south');
  const [playerConstraints, setPlayerConstraints] = useState<Record<Speler, PlayerConstraints>>(
    () => maakStandaardConstraints()
  );
  const [fixedCardsMap, setFixedCardsMap] = useState<Map<string, Speler>>(new Map());
  const [generatedDeal, setGeneratedDeal] = useState<Deal | null>(initialDeal ?? null);
  const [foutmelding, setFoutmelding] = useState<string | null>(null);
  const [boardNumber, setBoardNumber] = useState<number>(1);
  const [dealer, setDealer] = useState<'N' | 'E' | 'S' | 'W'>('N');
  const [vulnerable, setVulnerable] = useState<Vulnerability>('None');
  const [autoBoardSettings, setAutoBoardSettings] = useState<boolean>(true);

  // Initialiseer een eerste deal bij eerste render indien geen initialDeal
  const initieleDeal = useMemo<Deal | null>(() => {
    if (initialDeal) return initialDeal;
    try {
      return generateDeal({
        players: playerConstraints,
      });
    } catch {
      return null;
    }
  }, [initialDeal]);

  const actieveDeal = generatedDeal ?? initieleDeal;

  const handleRotateCw = () => {
    if (!actieveDeal) return;
    setGeneratedDeal(roteerHandenKlokgewijs(actieveDeal));
    setFixedCardsMap((prev) => roteerFixedCardsMapKlokgewijs(prev));
  };

  const handleRotateCcw = () => {
    if (!actieveDeal) return;
    setGeneratedDeal(roteerHandenTegenKlok(actieveDeal));
    setFixedCardsMap((prev) => roteerFixedCardsMapTegenKlok(prev));
  };

  const handleRotate180 = () => {
    if (!actieveDeal) return;
    setGeneratedDeal(draaiHanden180(actieveDeal));
    setFixedCardsMap((prev) => draaiFixedCardsMap180(prev));
  };

  const handleUpdateHcpMin = (val: number) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        hcpRange: {
          ...prev[actieveSpeler]?.hcpRange,
          min: val,
        },
      },
    }));
  };

  const handleUpdateHcpMax = (val: number) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        hcpRange: {
          ...prev[actieveSpeler]?.hcpRange,
          max: val,
        },
      },
    }));
  };

  const handleUpdateSuitMin = (kleur: Kleur, val: number | undefined) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        suitLength: {
          ...prev[actieveSpeler]?.suitLength,
          [kleur]: {
            ...prev[actieveSpeler]?.suitLength?.[kleur],
            min: val,
          },
        },
      },
    }));
  };

  const handleUpdateSuitMax = (kleur: Kleur, val: number | undefined) => {
    setPlayerConstraints((prev) => ({
      ...prev,
      [actieveSpeler]: {
        ...prev[actieveSpeler],
        suitLength: {
          ...prev[actieveSpeler]?.suitLength,
          [kleur]: {
            ...prev[actieveSpeler]?.suitLength?.[kleur],
            max: val,
          },
        },
      },
    }));
  };

  const handleToggleFixedCard = (kleur: Kleur, rang: Rang) => {
    const key = `${kleur}-${rang}`;
    setFixedCardsMap((prev) => {
      const next = new Map(prev);
      const huidig = next.get(key);
      if (huidig === actieveSpeler) {
        next.delete(key);
      } else {
        next.set(key, actieveSpeler);
      }
      return next;
    });
  };

  const handleGenereerSpel = () => {
    setFoutmelding(null);
    try {
      const fixedCardsList = Array.from(fixedCardsMap.entries()).map(([key, speler]) => {
        const [kleurStr, rangStr] = key.split('-');
        return {
          player: speler,
          card: { kleur: kleurStr as Kleur, rang: rangStr as Rang },
        };
      });

      const constraints: ComposerConstraints = {
        players: playerConstraints,
        fixedCards: fixedCardsList,
        maxAttempts: 5000,
      };

      const deal = generateDeal(constraints);
      setGeneratedDeal(deal);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Kon geen valide spel genereren met de huidige criteria.';
      setFoutmelding(message);
    }
  };

  const handleReset = () => {
    setPlayerConstraints(maakStandaardConstraints());
    setFixedCardsMap(new Map());
    setFoutmelding(null);
    try {
      const deal = generateDeal({ players: maakStandaardConstraints() });
      setGeneratedDeal(deal);
    } catch {
      setGeneratedDeal(null);
    }
  };

  const maakPayload = (): ComposerSessionPayload | null => {
    if (!actieveDeal) return null;

    let ddsMatrix: DoubleDummyResultaat | undefined;
    let parResultaat: ParScoreResultaat | undefined;
    let optimaalContract: DealOptimaalResultaat | undefined;

    try {
      ddsMatrix = berekenDoubleDummySlagen(actieveDeal);
      parResultaat = berekenParScore(actieveDeal, vulnerable);
      optimaalContract = bepaalOptimaalContract(ddsMatrix, vulnerable);
    } catch {
      // Achtergrond DDS opvang
    }

    return {
      deal: actieveDeal,
      boardNumber,
      dealer,
      vulnerable,
      ddsMatrix,
      parResultaat,
      optimaalContract,
    };
  };

  const handleStartSessie = () => {
    const payload = maakPayload();
    if (!payload || !actieveDeal) return;

    if (onSpeelAanTafel) {
      onSpeelAanTafel(payload);
    } else if (onStartSessieWithDeal) {
      onStartSessieWithDeal(payload);
    } else if (onSpeelSpelState) {
      const spelState: SpelState = {
        event: 'Composer Gegenereerd Spel',
        site: 'MyBridge Composer',
        board: boardNumber,
        dealer,
        vulnerable,
        deal: actieveDeal,
      };
      onSpeelSpelState(spelState);
    }
  };

  const handleTestInspector = () => {
    const payload = maakPayload();
    if (!payload) return;
    onTestBiedverloopInInspector?.(payload);
  };

  const handleOpenKaartentafel = () => {
    if (!actieveDeal) return;
    const payload: ComposerSessionPayload = {
      deal: actieveDeal,
      boardNumber,
      dealer,
      vulnerable,
    };
    onOpenOpKaartentafel?.(payload);
  };

  const huidigeConstraints = playerConstraints[actieveSpeler];

  return (
    <div
      data-testid="composer-container"
      className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6"
    >
      {/* Header Banner */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
            <Sliders className="w-4 h-4" />
            <span>Hand &amp; Scenario Composer</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Ontwerp Gerichte Bridgehanden &amp; Train Scenario&apos;s
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl">
            Stel punten (HCP), minimale/maximale kleurlengtes en gefixeerde sleutelkaarten in per windrichting. De constraint-solver genereert direct een mathematisch valide spel.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="composer-reset-btn"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Criteria</span>
          </button>
          <button
            type="button"
            data-testid="composer-generate-btn"
            onClick={handleGenereerSpel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors shadow-xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
            <span>Genereer Spel</span>
          </button>
        </div>
      </div>

      {/* Bordnummer, Gever & Kwetsbaarheid instellingen */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-wrap items-center gap-4 justify-between">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
            <span>Bordnummer:</span>
            <input
              type="number"
              min={1}
              data-testid="composer-board-input"
              value={boardNumber}
              onChange={(e) => {
                const bNum = Math.max(1, parseInt(e.target.value) || 1);
                setBoardNumber(bNum);
                const info = bepaalGeverEnKwetsbaarheidVoorBord(bNum);
                if (autoBoardSettings) {
                  setDealer(info.dealer);
                  setVulnerable(info.vulnerability);
                }
              }}
              className="w-20 px-2.5 py-1 text-xs font-bold font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>
        </div>

        <div className="flex items-center gap-4">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <span>Gever:</span>
            <select
              data-testid="composer-dealer-select"
              value={dealer}
              onChange={(e) => {
                setAutoBoardSettings(false);
                setDealer(e.target.value as 'N' | 'E' | 'S' | 'W');
              }}
              className="px-2.5 py-1 text-xs font-bold border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="N">Noord (N)</option>
              <option value="E">Oost (E)</option>
              <option value="S">Zuid (S)</option>
              <option value="W">West (W)</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <span>Kwetsbaarheid:</span>
            <select
              data-testid="composer-vulnerability-select"
              value={vulnerable}
              onChange={(e) => {
                setAutoBoardSettings(false);
                setVulnerable(e.target.value as Vulnerability);
              }}
              className="px-2.5 py-1 text-xs font-bold border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="None">Niemand (None)</option>
              <option value="NS">Noord-Zuid (NS)</option>
              <option value="EW">Oost-West (EW)</option>
              <option value="All">Allen (All)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Foutmelding Banner */}
      {foutmelding && (
        <div
          data-testid="composer-error-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-start gap-3 shadow-xs"
        >
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold">Generatie niet gelukt:</span>
            <p className="text-amber-800">{foutmelding}</p>
          </div>
        </div>
      )}

      {/* Hoofdraster: Links Criteria & Matrix, Rechts Vierhanden Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom 1: Criteria & Sleutelkaart Matrix (5/12) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Speler Selector Tabs */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              1. Selecteer Windrichting voor Criteria
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SPELERS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  data-testid={`speler-tab-${s.key}`}
                  onClick={() => setActieveSpeler(s.key)}
                  className={`px-2.5 py-2 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                    actieveSpeler === s.key
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* HCP Invoervelden */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  HCP Marges ({SPELERS.find((s) => s.key === actieveSpeler)?.label})
                </span>
                <span className="text-xs font-mono text-emerald-700 font-bold">
                  {huidigeConstraints?.hcpRange?.min ?? 0} – {huidigeConstraints?.hcpRange?.max ?? 37} HCP
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-500 font-medium block mb-1">
                    Minimum HCP
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-min-input"
                    value={huidigeConstraints?.hcpRange?.min ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMin(e.target.value === '' ? 0 : Number(e.target.value))
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 font-medium block mb-1">
                    Maximum HCP
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={37}
                    data-testid="hcp-max-input"
                    value={huidigeConstraints?.hcpRange?.max ?? ''}
                    onChange={(e) =>
                      handleUpdateHcpMax(e.target.value === '' ? 37 : Number(e.target.value))
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    placeholder="37"
                  />
                </div>
              </div>
            </div>

            {/* Kleurlengten Invoervelden */}
            <div data-testid="suit-length-inputs" className="pt-3 border-t border-slate-100 space-y-3">
              <span className="text-xs font-bold text-slate-800 block">
                Kleurlengtes per kleur
              </span>
              <div className="space-y-2">
                {KLEUREN.map((kleur) => {
                  const isRood = isRodeKleur(kleur);
                  const minVal = huidigeConstraints?.suitLength?.[kleur]?.min;
                  const maxVal = huidigeConstraints?.suitLength?.[kleur]?.max;

                  return (
                    <div
                      key={kleur}
                      className="flex items-center justify-between gap-3 p-2 bg-slate-50/70 rounded-lg border border-slate-200/80 text-xs"
                    >
                      <div className="flex items-center gap-1.5 min-w-[100px]">
                        <span
                          className={`font-bold text-sm ${
                            isRood ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {KLEUR_SYMBOLEN[kleur]}
                        </span>
                        <span className="font-medium text-slate-700">
                          {KLEUR_NAMEN[kleur]}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">Min:</span>
                          <input
                            type="number"
                            min={0}
                            max={13}
                            value={minVal ?? ''}
                            onChange={(e) =>
                              handleUpdateSuitMin(
                                kleur,
                                e.target.value === '' ? undefined : Number(e.target.value)
                              )
                            }
                            className="w-12 px-1.5 py-1 text-xs font-mono border border-slate-300 rounded bg-white text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                            placeholder="0"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">Max:</span>
                          <input
                            type="number"
                            min={0}
                            max={13}
                            value={maxVal ?? ''}
                            onChange={(e) =>
                              handleUpdateSuitMax(
                                kleur,
                                e.target.value === '' ? undefined : Number(e.target.value)
                              )
                            }
                            className="w-12 px-1.5 py-1 text-xs font-mono border border-slate-300 rounded bg-white text-center focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                            placeholder="13"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Kaartfixatie-matrix */}
          <div
            data-testid="kaartfixatie-matrix"
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                2. Kaartfixatie-matrix (Sleutelkaarten)
              </span>
              <span className="text-[11px] text-slate-500">
                Klik om kaart toe te wijzen aan{' '}
                <strong className="text-slate-900">
                  {SPELERS.find((s) => s.key === actieveSpeler)?.label}
                </strong>
              </span>
            </div>

            <div className="space-y-2 overflow-x-auto py-1">
              {KLEUREN.map((kleur) => {
                const isRood = isRodeKleur(kleur);
                return (
                  <div key={kleur} className="flex items-center gap-1.5 min-w-max">
                    <span
                      className={`w-5 text-center font-bold text-sm ${
                        isRood ? 'text-red-600' : 'text-slate-900'
                      }`}
                    >
                      {KLEUR_SYMBOLEN[kleur]}
                    </span>
                    <div className="flex items-center gap-1">
                      {ALL_RANKS.slice(0, 8).map((rang) => {
                        const key = `${kleur}-${rang}`;
                        const toegewezen = fixedCardsMap.get(key);
                        const isSelectedForActive = toegewezen === actieveSpeler;

                        const rangLabel = RANG_NEDERLANDS[rang].letter;

                        return (
                          <button
                            key={rang}
                            type="button"
                            data-testid={`fix-kaart-${kleur === Kleur.Schoppen ? 'schoppen' : kleur === Kleur.Harten ? 'harten' : kleur === Kleur.Ruiten ? 'ruiten' : 'klaveren'}-${rangLabel}`}
                            onClick={() => handleToggleFixedCard(kleur, rang)}
                            className={`w-7 h-7 text-xs font-mono font-bold rounded flex items-center justify-center transition-all cursor-pointer ${
                              isSelectedForActive
                                ? 'bg-emerald-700 text-white shadow-2xs ring-2 ring-emerald-500'
                                : toegewezen
                                ? 'bg-slate-800 text-slate-200'
                                : isRood
                                ? 'bg-red-50/80 text-red-700 hover:bg-red-100'
                                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                            }`}
                            title={`${RANG_NEDERLANDS[rang].naam} van ${KLEUR_NAMEN[kleur]} ${
                              toegewezen ? `(Gefixeerd in ${toegewezen})` : ''
                            }`}
                          >
                            <span>{rangLabel}</span>
                            {toegewezen && (
                              <span className="text-[8px] font-mono leading-none ml-0.5 opacity-80">
                                {toegewezen[0].toUpperCase()}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kolom 2: Vierhanden Preview Layout (7/12) */}
        <div className="lg:col-span-7 space-y-6">
          <div
            data-testid="composer-preview-container"
            className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Gegenereerde Vierhanden Preview
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold text-emerald-800 bg-emerald-100 rounded-full">
                  52 Unieke Kaarten
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="composer-speel-aan-tafel-btn"
                  onClick={handleStartSessie}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer shadow-xs rounded-lg"
                >
                  <Zap className="w-3.5 h-3.5 text-emerald-200 fill-emerald-200" />
                  <span>Speel deze deal aan tafel</span>
                  <span data-testid="composer-start-session-btn" className="sr-only">
                    Start Speel-/Biedsessie met dit bord
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="composer-test-inspector-btn"
                  onClick={handleTestInspector}
                  disabled={!actieveDeal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs rounded-lg"
                >
                  <Search className="w-3.5 h-3.5 text-indigo-700" />
                  <span>Test biedverloop in Inspector</span>
                </button>

                {onOpenOpKaartentafel && (
                  <button
                    type="button"
                    data-testid="composer-analyse-btn"
                    onClick={handleOpenKaartentafel}
                    disabled={!actieveDeal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs rounded-lg"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Bekijk in Analyse</span>
                  </button>
                )}
              </div>
            </div>

            {/* Rotatie Toolbar */}
            <div
              data-testid="composer-rotation-toolbar"
              className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200"
            >
              <span className="text-xs font-bold text-slate-700">Handen Draaien:</span>
              <button
                type="button"
                data-testid="composer-rotate-cw-btn"
                onClick={handleRotateCw}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCw className="w-3.5 h-3.5 text-emerald-700" />
                <span>Draai 90° rechtsom</span>
              </button>
              <button
                type="button"
                data-testid="composer-rotate-ccw-btn"
                onClick={handleRotateCcw}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                <span>Draai 90° linksom</span>
              </button>
              <button
                type="button"
                data-testid="composer-rotate-180-btn"
                onClick={handleRotate180}
                disabled={!actieveDeal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-emerald-700" />
                <span>Draai 180° (NZ ↔ OW)</span>
              </button>
            </div>

            {/* Vierhanden Grid Layout (Noord top, West/Oost mid, Zuid bottom) */}
            {actieveDeal ? (
              <div className="space-y-3 bg-emerald-900/10 p-4 rounded-xl border border-emerald-900/20">
                {/* Noord */}
                <div className="max-w-md mx-auto">
                  <HandView hand={actieveDeal.north} windrichting="Noord" />
                </div>

                {/* West & Oost */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <HandView hand={actieveDeal.west} windrichting="West" />
                  <HandView hand={actieveDeal.east} windrichting="Oost" />
                </div>

                {/* Zuid */}
                <div className="max-w-md mx-auto">
                  <HandView hand={actieveDeal.south} windrichting="Zuid" />
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                Nog geen spel gegenereerd. Klik op &quot;Genereer Spel&quot; om een hand met de gekozen criteria op te bouwen.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
