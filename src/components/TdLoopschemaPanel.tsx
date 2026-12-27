import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  Layers,
  Printer,
  Sliders,
  Table2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { genereerMitchellSchema } from '../engine/pair-movements';
import { genereerHowellSchema } from '../engine/howell-movements';
import { genereerMultiplexNbb93Schema } from '../engine/multiplex-nbb93-movements';
import {
  converteerStandaardBewegingNaarLoopschema,
  exporteerLoopschemaNaarJson,
  exporteerLoopschemaNaarNbbTekst,
  genereerPaarLoopbriefje,
  maakPaarSleutel,
  parseLoopschema,
  type LoopschemaData,
  type PaarRichting,
} from '../utils/importers/loopschemaImporter';
import {
  isLoopschemaWeergaveKlaar,
  type TdRegisteredPair,
} from './tdTournamentSetup';
import { formatEngineFoutVoorTaal } from '../i18n/errorFormatter';
import { useTranslation } from '../i18n';

export type TdLoopschemaBewegingKeuze =
  | 'mitchell'
  | 'howell'
  | 'multiplex-nbb-93'
  | 'geimporteerd';

export interface TdLoopschemaPanelProps {
  /** Optioneel extern of vooraf geïmporteerd loopschema (bijv. via PbnModal of backend). */
  schema?: LoopschemaData | null;
  /** Optioneel voorgeselecteerd paar voor het loopbriefje (standaard 1). */
  initialSelectedPaar?: number;
  /** Optionele extra knop rechts in de header (bijv. "Schema opslaan" naar /movement). */
  headerAction?: ReactNode;
  /** Wordt aangeroepen zodra de gebruiker een preset wijzigt of een eigen schema importeert. */
  onSchemaChange?: (schema: LoopschemaData) => void;
  /** Actieve toernooi-ID (gebruikt voor vrijgave-controle wanneer `requireReady` aan staat). */
  tournamentId?: string;
  /** Ingevulde paren met optionele spelernamen (gebruikt voor vrijgave-controle & weergave). */
  pairs?: readonly TdRegisteredPair[];
  /**
   * Indien `true` (TD-scherm): loopbriefje & tafelschema worden pas als overlay/printbaar scherm
   * vrijgegeven zodra toernooi, schema en alle spelernamen bekend zijn.
   */
  requireReady?: boolean;
}

function formatPairNames(pair: TdRegisteredPair | undefined): string | null {
  if (!pair) return null;
  const n = pair.northName?.trim();
  const s = pair.southName?.trim();
  if (n && s) return `${n} & ${s}`;
  if (n) return n;
  if (s) return s;
  return null;
}

/**
 * Loopschema-beheer & importpaneel voor het TD-scherm (Sessie 426).
 * - Geen voorbeeld-eindstand meer.
 * - Loopbriefje en tafelschema worden pas vrijgegeven (overlay + print) zodra
 *   het toernooi gedefinieerd is en alle paren + spelernamen bekend zijn.
 */
export function TdLoopschemaPanel({
  schema: schemaProp = null,
  initialSelectedPaar = 1,
  headerAction,
  onSchemaChange,
  tournamentId = '',
  pairs = [],
  requireReady = false,
}: TdLoopschemaPanelProps): ReactElement {
  const { taal, t } = useTranslation();

  const [bewegingType, setBewegingType] = useState<TdLoopschemaBewegingKeuze>(
    schemaProp ? 'geimporteerd' : 'mitchell'
  );
  const [aantalTafels, setAantalTafels] = useState<number>(
    schemaProp?.aantalTafels ?? 4
  );
  const [spellenPerGroep, setSpellenPerGroep] = useState<number>(
    schemaProp?.spellenPerRonde ?? 4
  );
  const [customLoopschema, setCustomLoopschema] = useState<LoopschemaData | null>(
    schemaProp
  );
  const [selectedPaar, setSelectedPaar] = useState<number>(initialSelectedPaar);
  const [selectedRichting, setSelectedRichting] = useState<PaarRichting>('NZ');
  const [loopschemaTekst, setLoopschemaTekst] = useState<string>('');
  const [loopschemaFout, setLoopschemaFout] = useState<string | null>(null);
  const [toonLoopschemaInvoer, setToonLoopschemaInvoer] = useState<boolean>(false);
  const [activeOverlay, setActiveOverlay] = useState<'loopbriefje' | 'tafelschema' | null>(
    null
  );

  useEffect(() => {
    if (!activeOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveOverlay(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeOverlay]);

  const actiefGeimporteerdSchema = schemaProp ?? customLoopschema;

  const formatRichtingLabel = (richting: string) =>
    richting === 'NZ'
      ? t('speeltafel.paarNZ')
      : richting === 'OW'
        ? t('speeltafel.paarOW')
        : richting;

  const formatSpelGroepLabel = (spelSetNummer: number, serieLetter?: string) => {
    const groepCode = serieLetter || String.fromCharCode(64 + spelSetNummer);
    const startSpel = (spelSetNummer - 1) * spellenPerGroep + 1;
    const eindSpel = spelSetNummer * spellenPerGroep;
    return t('toernooiSimulator.groepLabel', {
      code: groepCode,
      start: startSpel,
      eind: eindSpel,
    });
  };

  // Actief LoopschemaData object (geïmporteerd of geconverteerd standaardschema)
  const actiefLoopschema = useMemo<LoopschemaData>(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema;
    }
    const stdType = bewegingType === 'geimporteerd' ? 'mitchell' : bewegingType;
    return converteerStandaardBewegingNaarLoopschema(stdType, aantalTafels, spellenPerGroep);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels, spellenPerGroep]);

  const isWeergaveKlaar = useMemo(() => {
    if (!requireReady) return true;
    return isLoopschemaWeergaveKlaar({
      tournamentId,
      hasMovement: Boolean(actiefLoopschema),
      pairs,
      expectedPairCount: actiefLoopschema.aantalParen,
    });
  }, [requireReady, tournamentId, actiefLoopschema, pairs]);

  const pairLookup = useMemo(() => {
    const map = new Map<string, TdRegisteredPair>();
    for (const pair of pairs) {
      map.set(pair.pairKey.trim().toUpperCase(), pair);
    }
    return map;
  }, [pairs]);

  const getPairDisplayNames = (paarNummer: number, richting: PaarRichting): string | null => {
    const key = maakPaarSleutel(actiefLoopschema.type, paarNummer, richting).toUpperCase();
    return formatPairNames(pairLookup.get(key));
  };

  const paarLoopbriefje = useMemo(() => {
    return genereerPaarLoopbriefje(actiefLoopschema, selectedPaar);
  }, [actiefLoopschema, selectedPaar]);

  const schemaRonden = useMemo(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema.ronden.map((r) => ({
        rondeNummer: r.rondeNummer,
        tafels: r.tafels.map((tafel) => ({
          tafelNummer: tafel.tafelNummer,
          nsPaar: tafel.nsPaar ?? undefined,
          ewPaar: tafel.ewPaar ?? undefined,
          spelSetNummer: tafel.spelSetNummer ?? undefined,
          serieLetter: tafel.serieLetter as
            | 'A'
            | 'B'
            | 'C'
            | 'D'
            | 'E'
            | 'F'
            | undefined,
          spellenLabel: tafel.spellenLabel,
          isDoorgeeftafel: Boolean(
            tafel.isDoorgeeftafel ??
              (tafel as { isDoorgeefTafel?: boolean }).isDoorgeefTafel
          ),
        })),
      }));
    }
    if (bewegingType === 'mitchell') return genereerMitchellSchema(aantalTafels);
    if (bewegingType === 'howell') return genereerHowellSchema(aantalTafels);
    return genereerMultiplexNbb93Schema(aantalTafels * 2);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels]);

  const notifyPreset = (
    nextType: 'mitchell' | 'howell' | 'multiplex-nbb-93',
    nextTafels: number,
    nextSpellen: number
  ) => {
    setBewegingType(nextType);
    setAantalTafels(nextTafels);
    setSpellenPerGroep(nextSpellen);
    setSelectedPaar(1);
    setSelectedRichting('NZ');
    if (onSchemaChange) {
      onSchemaChange(
        converteerStandaardBewegingNaarLoopschema(nextType, nextTafels, nextSpellen)
      );
    }
  };

  const handleLaadLoopschemaTekst = () => {
    setLoopschemaFout(null);
    try {
      const geparseerd = parseLoopschema(loopschemaTekst, taal);
      setCustomLoopschema(geparseerd);
      setBewegingType('geimporteerd');
      setSpellenPerGroep(geparseerd.spellenPerRonde);
      setSelectedPaar(1);
      setSelectedRichting('NZ');
      setToonLoopschemaInvoer(false);
      onSchemaChange?.(geparseerd);
    } catch (err) {
      setLoopschemaFout(
        formatEngineFoutVoorTaal(err, taal, t('pbnModal.foutLoopschema'))
      );
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const geselecteerdePaarNamen = getPairDisplayNames(
    selectedPaar,
    actiefLoopschema.type === 'mitchell' ? selectedRichting : 'NZ'
  );

  const renderLoopbriefjeContent = () => (
    <div
      data-testid="paar-loopbriefje-sectie"
      className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {t('toernooiSimulator.loopbriefjeVoorPaar', { paar: selectedPaar })}
            {actiefLoopschema.lijn
              ? t('toernooiSimulator.lijnSuffix', { lijn: actiefLoopschema.lijn })
              : ''}
            {geselecteerdePaarNamen ? ` — ${geselecteerdePaarNamen}` : ''}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 print:hidden">
          {actiefLoopschema.type === 'mitchell' && (
            <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 p-0.5 mr-1">
              {(['NZ', 'OW'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setSelectedRichting(dir)}
                  className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded cursor-pointer ${
                    selectedRichting === dir
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {formatRichtingLabel(dir)}
                </button>
              ))}
            </div>
          )}
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
            {t('toernooiSimulator.kiesJouwPaar')}
          </span>
          {Array.from(
            {
              length:
                actiefLoopschema.type === 'mitchell'
                  ? actiefLoopschema.aantalTafels
                  : actiefLoopschema.aantalParen,
            },
            (_, i) => i + 1
          ).map((pNr) => (
            <button
              key={pNr}
              type="button"
              data-testid={`select-paar-${pNr}`}
              onClick={() => setSelectedPaar(pNr)}
              className={`px-2 py-0.5 text-[11px] font-mono tabular-nums font-semibold rounded-md transition-colors cursor-pointer ${
                selectedPaar === pNr
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t('toernooiSimulator.paarNummer', { nr: pNr })}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs tabular-nums">
        {paarLoopbriefje.map((regel) => {
          const richtingLabel = formatRichtingLabel(regel.richting);
          const oppDir: PaarRichting = regel.richting === 'NZ' ? 'OW' : 'NZ';
          const oppNames =
            regel.tegenstanderPaar !== null
              ? getPairDisplayNames(regel.tegenstanderPaar, oppDir)
              : null;
          return (
            <div
              key={regel.rondeNummer}
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 flex flex-col justify-between gap-1"
            >
              <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                <span>{t('toernooiSimulator.rondeNummer', { nr: regel.rondeNummer })}</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  {regel.tafelNummer !== null
                    ? t('toernooiSimulator.tafelEnRichting', {
                        tafel: regel.tafelNummer,
                        richting: richtingLabel,
                      })
                    : t('toernooiSimulator.stilzit')}
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300 font-mono">
                {regel.tegenstanderPaar !== null
                  ? t('toernooiSimulator.richtingTegenPaar', {
                      richting: richtingLabel,
                      tegenstander: regel.tegenstanderPaar,
                    })
                  : t('toernooiSimulator.geenTegenstanderStilzit')}
              </div>
              {oppNames && (
                <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                  {oppNames}
                </div>
              )}
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {regel.spellenLabel}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 text-[11px] text-slate-400 font-mono tabular-nums print:hidden">
        <Download className="w-3.5 h-3.5 text-slate-400" />
        <span>
          {t('toernooiSimulator.exportSamenvatting', {
            bytes: exporteerLoopschemaNaarJson(actiefLoopschema).length,
            regels: exporteerLoopschemaNaarNbbTekst(actiefLoopschema).split('\n').length - 1,
          })}
        </span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header & Schermtitel */}
      <div className="p-4 bg-slate-50/70 dark:bg-slate-950/40 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              {bewegingType === 'geimporteerd' && actiefGeimporteerdSchema
                ? t('toernooiSimulator.geimporteerdLoopschemaTitel', {
                    naam: actiefGeimporteerdSchema.naam,
                  })
                : t('toernooiSimulator.simulatorTitel')}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('toernooiSimulator.simulatorSubtitel')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('toernooiSimulator.spellenPerGroep')}
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-800">
              {[2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    if (bewegingType === 'geimporteerd') {
                      setSpellenPerGroep(s);
                      if (actiefGeimporteerdSchema) {
                        const bijgewerkt: LoopschemaData = {
                          ...actiefGeimporteerdSchema,
                          spellenPerRonde: s,
                          ronden: actiefGeimporteerdSchema.ronden.map((ronde) => ({
                            ...ronde,
                            tafels: ronde.tafels.map((tafel) => {
                              if (tafel.isDoorgeeftafel || tafel.spelSetNummer === null) {
                                return tafel;
                              }
                              const start = (tafel.spelSetNummer - 1) * s + 1;
                              const borden = Array.from({ length: s }, (_, idx) => start + idx);
                              const groepLetter =
                                tafel.serieLetter ?? String.fromCharCode(64 + tafel.spelSetNummer);
                              const eind = start + s - 1;
                              return {
                                ...tafel,
                                borden,
                                spellenLabel:
                                  start === eind
                                    ? `Groep ${groepLetter} (spellen ${start})`
                                    : `Groep ${groepLetter} (spellen ${start}–${eind})`,
                              };
                            }),
                          })),
                        };
                        setCustomLoopschema(bijgewerkt);
                        onSchemaChange?.(bijgewerkt);
                      }
                    } else {
                      notifyPreset(bewegingType, aantalTafels, s);
                    }
                  }}
                  className={`px-2 py-1 text-xs font-medium tabular-nums rounded-md transition-colors cursor-pointer ${
                    spellenPerGroep === s
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {headerAction}
        </div>
      </div>

      {/* Keuzepaneel voor toernooivorm + Loopschema-Importer */}
      <div
        data-testid="loopschema-importer-paneel"
        className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('toernooiSimulator.bewegingsschema')}
            </span>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => notifyPreset('howell', 3, spellenPerGroep)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  bewegingType === 'howell'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('toernooiSimulator.howellLabel')}
              </button>
              <button
                type="button"
                onClick={() => notifyPreset('mitchell', 3, spellenPerGroep)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  bewegingType === 'mitchell'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('toernooiSimulator.mitchellLabel')}
              </button>
              <button
                type="button"
                onClick={() => notifyPreset('multiplex-nbb-93', 4, spellenPerGroep)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  bewegingType === 'multiplex-nbb-93'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('toernooiSimulator.multiplexLabel')}
              </button>
              {actiefGeimporteerdSchema && (
                <button
                  type="button"
                  data-testid="beweging-geimporteerd-btn"
                  onClick={() => {
                    setBewegingType('geimporteerd');
                    onSchemaChange?.(actiefGeimporteerdSchema);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    bewegingType === 'geimporteerd'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300'
                  }`}
                >
                  {actiefGeimporteerdSchema.naam}
                </button>
              )}
            </div>
          </div>

          {bewegingType !== 'geimporteerd' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {t('toernooiSimulator.aantalTafels')}
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                {(bewegingType === 'multiplex-nbb-93' ? [4, 5, 6, 7, 8] : [3, 4]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => notifyPreset(bewegingType, n, spellenPerGroep)}
                    className={`px-3 py-1.5 text-xs font-medium tabular-nums rounded-md transition-colors cursor-pointer ${
                      aantalTafels === n
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {t('toernooiSimulator.tafelsEnParen', { tafels: n, paren: n * 2 })}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="toggle-loopschema-import-btn"
              onClick={() => setToonLoopschemaInvoer((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('toernooiSimulator.loopschemaImporteren')}</span>
            </button>
          </div>
        </div>

        {toonLoopschemaInvoer && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
            {loopschemaFout && (
              <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                <span>{loopschemaFout}</span>
              </div>
            )}
            <textarea
              data-testid="loopschema-invoer-textarea"
              value={loopschemaTekst}
              onChange={(e) => setLoopschemaTekst(e.target.value)}
              placeholder={t('toernooiSimulator.loopschemaPlaceholder')}
              className="w-full h-32 p-3 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-hidden"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                data-testid="laad-loopschema-btn"
                onClick={handleLaadLoopschemaTekst}
                className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {t('toernooiSimulator.laadLoopschema')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Vrijgave van Loopbriefje & Tafelschema (alleen zodra toernooi + paren + spelernamen bekend zijn) */}
      {requireReady ? (
        <div className="min-h-[44px] flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40">
          {isWeergaveKlaar ? (
            <>
              <span className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                {t('tdDashboard.loopschemaKlaarTekst')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-open-loopbriefje-btn"
                  onClick={() => setActiveOverlay('loopbriefje')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.loopbriefjeOpenenKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-open-tafelschema-btn"
                  onClick={() => setActiveOverlay('tafelschema')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                >
                  <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.tafelschemaOpenenKnop')}</span>
                </button>
              </div>
            </>
          ) : (
            <p
              data-testid="td-loopschema-niet-klaar-hint"
              className="text-xs text-slate-600 dark:text-slate-300"
            >
              {t('tdDashboard.loopschemaNietKlaarHint')}
            </p>
          )}
        </div>
      ) : (
        renderLoopbriefjeContent()
      )}

      {/* Overlay: Loopbriefje (bekijken & printen) */}
      {activeOverlay === 'loopbriefje' && isWeergaveKlaar && (
        <div
          data-testid="td-loopbriefje-overlay"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setActiveOverlay(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <FileText className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>{t('tdDashboard.loopbriefjeOverlayTitel')}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="td-print-loopbriefje-btn"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.printenKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-close-overlay-btn"
                  onClick={() => setActiveOverlay(null)}
                  aria-label={t('tdDashboard.sluitOverlayAria')}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {renderLoopbriefjeContent()}
          </div>
        </div>
      )}

      {/* Overlay: Volledig Tafelschema */}
      {activeOverlay === 'tafelschema' && isWeergaveKlaar && (
        <div
          data-testid="td-tafelschema-overlay"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setActiveOverlay(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800 print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>{t('toernooiSimulator.tafelschemaTitel')}</span>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  ({t('toernooiSimulator.rondenEnTafels', {
                    ronden: schemaRonden.length,
                    tafels: schemaRonden[0]?.tafels.length ?? 0,
                  })})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="td-print-tafelschema-btn"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.printenKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-close-overlay-btn"
                  onClick={() => setActiveOverlay(null)}
                  aria-label={t('tdDashboard.sluitOverlayAria')}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {schemaRonden.map((ronde) => (
                <div
                  key={ronde.rondeNummer}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 space-y-2 text-xs"
                >
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {t('toernooiSimulator.rondeNummer', { nr: ronde.rondeNummer })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ronde.tafels.map((tafel) => {
                      const nsNames =
                        tafel.nsPaar !== undefined
                          ? getPairDisplayNames(tafel.nsPaar, 'NZ')
                          : null;
                      const ewNames =
                        tafel.ewPaar !== undefined
                          ? getPairDisplayNames(tafel.ewPaar, 'OW')
                          : null;
                      return (
                        <div
                          key={tafel.tafelNummer}
                          className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1 tabular-nums"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {t('toernooiSimulator.tafelPrefix', { nr: tafel.tafelNummer })}
                            </span>
                            <span className="font-mono text-slate-600 dark:text-slate-300">
                              {tafel.isDoorgeeftafel ? (
                                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                  {t('toernooiSimulator.doorgeeftafel')}
                                </span>
                              ) : (
                                t('toernooiSimulator.tafelWedstrijd', {
                                  ns: tafel.nsPaar ?? '-',
                                  ew: tafel.ewPaar ?? '-',
                                  groep: formatSpelGroepLabel(
                                    tafel.spelSetNummer ?? 1,
                                    tafel.serieLetter
                                  ),
                                })
                              )}
                            </span>
                          </div>
                          {!tafel.isDoorgeeftafel && (nsNames || ewNames) && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-2">
                              <span>
                                <strong>{t('speeltafel.paarNZ')}:</strong> {nsNames ?? '—'}
                              </span>
                              <span>·</span>
                              <span>
                                <strong>{t('speeltafel.paarOW')}:</strong> {ewNames ?? '—'}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
