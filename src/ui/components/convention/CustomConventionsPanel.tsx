import {
  useState,
  useEffect,
  useRef,
  type ReactElement,
  type ChangeEvent,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  validateConventionJson,
  type ConventionDefinition,
  type ConventionValidationResult,
} from '../../../types/customConventions';
import {
  customConventionsStore,
  type CustomConventionsStore,
} from '../../../storage/customConventionsStore';
import {
  getSandboxScenarioVoorTaal,
  maakKopieVoorToevoegen,
  resolveVoorbeeldDefinitieVoorTaal,
  type CustomConventionExample,
} from '../../../data/customConventionExamples';
import { useTranslation } from '../../../i18n';
import { CustomConventionExamplesSection } from './CustomConventionExamplesSection';
import {
  CustomConventionSandbox,
  type CustomConventionSandboxScenario,
} from './CustomConventionSandbox';

export interface CustomConventionsPanelProps {
  store?: CustomConventionsStore;
  initieleJsonInvoer?: string;
  initieelGevalideerd?: boolean;
  onWijziging?: (conventies: ConventionDefinition[]) => void;
}

export function maakConventieExportBestandsnaam(naam: string): string {
  const slug = naam
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'eigen-conventie'}.json`;
}

function downloadTekstAlsBestand(inhoud: string, bestandsnaam: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([inhoud], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = bestandsnaam;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function CustomConventionsPanel({
  store = customConventionsStore,
  initieleJsonInvoer = '',
  initieelGevalideerd = false,
  onWijziging,
}: CustomConventionsPanelProps): ReactElement {
  const { t, taal } = useTranslation();

  const initieelGeladen = useRef(store.laadConventiesMetStatus(taal));
  const [conventies, setConventies] = useState<ConventionDefinition[]>(
    () => initieelGeladen.current.conventies
  );
  const [herstelMelding, setHerstelMelding] = useState<string | null>(
    () => (initieelGeladen.current.hersteld ? initieelGeladen.current.melding : null)
  );

  const [jsonInvoer, setJsonInvoer] = useState<string>(initieleJsonInvoer);
  const [validatieResultaat, setValidatieResultaat] =
    useState<ConventionValidationResult | null>(() =>
      initieelGevalideerd && initieleJsonInvoer.trim().length > 0
        ? validateConventionJson(initieleJsonInvoer, taal)
        : null
    );
  const [invoerFout, setInvoerFout] = useState<string | null>(null);
  const [feedbackMelding, setFeedbackMelding] = useState<string | null>(null);
  const [bevestigVerwijderId, setBevestigVerwijderId] = useState<string | null>(null);
  const [laatstVerwijderd, setLaatstVerwijderd] = useState<ConventionDefinition | null>(null);
  const [sandboxScenario, setSandboxScenario] = useState<
    (CustomConventionSandboxScenario & { versie: number }) | null
  >(null);
  const bestandsInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = store.registreerWijzigingsListener((bijgewerkt) => {
      setConventies(bijgewerkt);
      onWijziging?.(bijgewerkt);
    });
    return unsubscribe;
  }, [store, onWijziging]);

  const aantalActief = conventies.filter((c) => c.enabled).length;

  const handleToggle = (conv: ConventionDefinition) => {
    store.zetIngeschakeld(conv.id, !conv.enabled);
    setBevestigVerwijderId(null);
  };

  const handleExporteer = (conv: ConventionDefinition) => {
    const jsonTekst = store.exporteerNaarJson(conv.id);
    const bestandsnaam = maakConventieExportBestandsnaam(conv.name || conv.id);
    downloadTekstAlsBestand(jsonTekst, bestandsnaam);
    setLaatstVerwijderd(null);
    setFeedbackMelding(
      t('eigenConventies.geexporteerdMelding', {
        naam: conv.name,
        bestand: bestandsnaam,
      })
    );
  };

  const handleBevestigVerwijder = (conv: ConventionDefinition) => {
    const verwijderd = store.verwijderConventie(conv.id);
    setBevestigVerwijderId(null);
    if (verwijderd) {
      setLaatstVerwijderd(verwijderd);
      setFeedbackMelding(
        t('eigenConventies.verwijderdMelding', { naam: verwijderd.name })
      );
    }
  };

  const handleOngedaanMaken = () => {
    if (!laatstVerwijderd) return;
    const hersteld = store.herstelConventie(laatstVerwijderd, taal);
    setLaatstVerwijderd(null);
    setFeedbackMelding(
      t('eigenConventies.hersteldMelding', { naam: hersteld.name })
    );
  };

  const handleValideer = (): ConventionValidationResult | null => {
    if (jsonInvoer.trim().length === 0) {
      setValidatieResultaat(null);
      setInvoerFout(t('eigenConventies.legeInvoerFout'));
      return null;
    }
    setInvoerFout(null);
    const res = validateConventionJson(jsonInvoer, taal);
    setValidatieResultaat(res);
    return res;
  };

  const handleOpslaan = () => {
    const validatie = handleValideer();
    if (!validatie || !validatie.valid) {
      return;
    }
    const importRes = store.importeerUitJson(jsonInvoer, taal);
    if (!importRes.ok) {
      setValidatieResultaat({ valid: false, errors: importRes.errors });
      return;
    }
    setLaatstVerwijderd(null);
    setJsonInvoer('');
    setValidatieResultaat(null);
    setInvoerFout(null);
    setFeedbackMelding(
      importRes.overschreven
        ? t('eigenConventies.bijgewerktMelding', { naam: importRes.conventie.name })
        : t('eigenConventies.opgeslagenMelding', { naam: importRes.conventie.name })
    );
  };

  const handleBestandUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    try {
      const tekst = await bestand.text();
      setJsonInvoer(tekst);
      setInvoerFout(null);
      const res = validateConventionJson(tekst, taal);
      setValidatieResultaat(res);
      setLaatstVerwijderd(null);
      setFeedbackMelding(
        t('eigenConventies.bestandGeladenMelding', { bestand: bestand.name })
      );
    } catch {
      setInvoerFout(t('eigenConventies.bestandLeesFout'));
      setValidatieResultaat(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleWisInvoer = () => {
    setJsonInvoer('');
    setValidatieResultaat(null);
    setInvoerFout(null);
  };

  const handleKopieerVoorbeeld = (voorbeeld: CustomConventionExample) => {
    const gelokaliseerd = resolveVoorbeeldDefinitieVoorTaal(voorbeeld, taal);
    const jsonTekst = JSON.stringify(gelokaliseerd, null, 2);
    setJsonInvoer(jsonTekst);
    setInvoerFout(null);
    setValidatieResultaat(validateConventionJson(jsonTekst, taal));
    setLaatstVerwijderd(null);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(jsonTekst).catch(() => {
        // Negeer wanneer klembord geblokkeerd is
      });
    }
    const naam = voorbeeld.title[taal] ?? voorbeeld.title.nl;
    setFeedbackMelding(t('eigenConventies.voorbeeldGekopieerdMelding', { naam }));
  };

  const handleVoegVoorbeeldToe = (voorbeeld: CustomConventionExample) => {
    const kopie = maakKopieVoorToevoegen(voorbeeld, false, taal);
    store.slaConventieOp(kopie, taal);
    setLaatstVerwijderd(null);
    const naam = voorbeeld.title[taal] ?? voorbeeld.title.nl;
    setFeedbackMelding(t('eigenConventies.voorbeeldToegevoegdMelding', { naam }));
  };

  const handleLaadEnActiveerVoorbeeld = (voorbeeld: CustomConventionExample) => {
    const actief = maakKopieVoorToevoegen(voorbeeld, true, taal);
    store.slaConventieOp(actief, taal);
    setLaatstVerwijderd(null);
    const scenario = getSandboxScenarioVoorTaal(voorbeeld, taal);
    setSandboxScenario((prev) => ({
      ...scenario,
      versie: (prev?.versie ?? 0) + 1,
    }));
    const naam = voorbeeld.title[taal] ?? voorbeeld.title.nl;
    setFeedbackMelding(t('eigenConventies.voorbeeldGeladenEnGeactiveerdMelding', { naam }));
  };

  const handleLaadVoorbeeldInSandbox = (voorbeeld: CustomConventionExample) => {
    const scenario = getSandboxScenarioVoorTaal(voorbeeld, taal);
    setSandboxScenario((prev) => ({
      ...scenario,
      versie: (prev?.versie ?? 0) + 1,
    }));
  };

  const opgeslagenIds = new Set(conventies.map((c) => c.id));
  const geldigConcept =
    validatieResultaat && validatieResultaat.valid ? validatieResultaat.convention : null;

  return (
    <section
      data-testid="custom-conventions-panel"
      className="space-y-5 print:hidden"
    >
      {/* Koptekst & teller */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {t('eigenConventies.titel')}
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t('eigenConventies.subtitel')}
          </p>
        </div>
        <span
          data-testid="custom-conventions-counter"
          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums self-start sm:self-center whitespace-nowrap"
        >
          {t('eigenConventies.totaalTeller', {
            totaal: conventies.length,
            actief: aantalActief,
          })}
        </span>
      </div>

      {/* Corruptie-herstelwaarschuwing */}
      {herstelMelding && (
        <div
          data-testid="custom-conventions-recovery-banner"
          role="alert"
          className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 text-xs flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block">
                {t('eigenConventies.herstelWaarschuwingTitel')}
              </strong>
              <span>{herstelMelding}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHerstelMelding(null)}
            className="text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white cursor-pointer"
            aria-label={t('algemeen.sluiten')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Status- en Undo-balk */}
      {feedbackMelding && (
        <div
          data-testid="custom-conventions-feedback-banner"
          className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 text-emerald-900 dark:text-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
            <span>{feedbackMelding}</span>
          </div>
          <div className="flex items-center gap-2">
            {laatstVerwijderd && (
              <button
                type="button"
                data-testid="custom-convention-undo-btn"
                onClick={handleOngedaanMaken}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-[#1E5631] dark:text-emerald-300 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('eigenConventies.ongedaanMakenKnop')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFeedbackMelding(null);
                setLaatstVerwijderd(null);
              }}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white cursor-pointer"
              aria-label={t('algemeen.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Overzicht van opgeslagen conventies */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('eigenConventies.lijstTitel')}
        </h4>

        {conventies.length === 0 ? (
          <div
            data-testid="custom-conventions-empty"
            className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1"
          >
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t('eigenConventies.leegTitel')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('eigenConventies.leegOmschrijving')}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5" data-testid="custom-conventions-list">
            {conventies.map((conv) => {
              const isVerwijderBevestiging = bevestigVerwijderId === conv.id;
              return (
                <article
                  key={conv.id}
                  data-testid={`custom-convention-card-${conv.id}`}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 shadow-sm space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                          {conv.name}
                        </h5>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            conv.enabled
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700/60 text-[#1E5631] dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {conv.enabled
                            ? t('eigenConventies.statusAan')
                            : t('eigenConventies.statusUit')}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                          {t('eigenConventies.prioriteitLabel')}: {conv.priority}
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                          {t('eigenConventies.regelsLabel', { aantal: conv.rules.length })}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {conv.description}
                      </p>

                      {(conv.author || conv.version) && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {conv.author
                            ? `${t('eigenConventies.auteurLabel')}: ${conv.author}`
                            : ''}
                          {conv.author && conv.version ? ' · ' : ''}
                          {conv.version
                            ? `${t('eigenConventies.versieLabel')}: ${conv.version}`
                            : ''}
                        </p>
                      )}
                    </div>

                    {/* Actieknoppen per conventie */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={conv.enabled}
                        aria-label={t('eigenConventies.schakelaarAria', { naam: conv.name })}
                        data-testid={`custom-convention-toggle-${conv.id}`}
                        onClick={() => handleToggle(conv)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors cursor-pointer ${
                          conv.enabled
                            ? 'bg-[#1E5631] border-[#1E5631]'
                            : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                            conv.enabled ? 'translate-x-5' : 'translate-x-1'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        data-testid={`custom-convention-export-${conv.id}`}
                        aria-label={t('eigenConventies.exporteerAria', { naam: conv.name })}
                        onClick={() => handleExporteer(conv)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('eigenConventies.exporteerKnop')}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`custom-convention-delete-${conv.id}`}
                        aria-label={t('eigenConventies.verwijderAria', { naam: conv.name })}
                        onClick={() =>
                          setBevestigVerwijderId(isVerwijderBevestiging ? null : conv.id)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 border border-slate-200 dark:border-slate-700 hover:border-red-300 dark:hover:border-red-700 text-xs font-medium text-red-700 dark:text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('eigenConventies.verwijderKnop')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline bevestiging bij verwijderen */}
                  {isVerwijderBevestiging && (
                    <div
                      data-testid={`custom-convention-confirm-delete-${conv.id}`}
                      className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-red-900 dark:text-red-200 font-medium">
                        {t('eigenConventies.bevestigVerwijderVraag', { naam: conv.name })}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid={`custom-convention-confirm-delete-btn-${conv.id}`}
                          onClick={() => handleBevestigVerwijder(conv)}
                          className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors cursor-pointer"
                        >
                          {t('eigenConventies.bevestigVerwijderKnop')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setBevestigVerwijderId(null)}
                          className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium transition-colors cursor-pointer"
                        >
                          {t('eigenConventies.annuleerKnop')}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Live "Test je conventie"-sandbox */}
      <CustomConventionSandbox
        actieveConventies={conventies}
        conceptConventie={geldigConcept}
        externScenario={sandboxScenario}
      />

      {/* Kant-en-klare voorbeeld-bibliotheek */}
      <CustomConventionExamplesSection
        opgeslagenIds={opgeslagenIds}
        onKopieerNaarEditor={handleKopieerVoorbeeld}
        onVoegToe={handleVoegVoorbeeldToe}
        onLaadEnActiveer={handleLaadEnActiveerVoorbeeld}
        onLaadInSandbox={handleLaadVoorbeeldInSandbox}
      />

      {/* Nieuwe conventie toevoegen (plakken of .json uploaden) */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/45 border border-slate-200 dark:border-slate-700/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {t('eigenConventies.toevoegenTitel')}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t('eigenConventies.toevoegenHint')}
            </p>
          </div>

          <div className="shrink-0">
            <input
              ref={bestandsInputRef}
              type="file"
              accept=".json,application/json"
              data-testid="custom-convention-file-input"
              aria-label={t('eigenConventies.uploadBestandAria')}
              onChange={(e) => {
                void handleBestandUpload(e);
              }}
              className="sr-only"
            />
            <button
              type="button"
              data-testid="custom-convention-upload-btn"
              onClick={() => bestandsInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400" />
              <span>{t('eigenConventies.uploadBestandKnop')}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="custom-convention-json-textarea"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {t('eigenConventies.jsonLabel')}
          </label>
          <textarea
            id="custom-convention-json-textarea"
            data-testid="custom-convention-json-input"
            value={jsonInvoer}
            onChange={(e) => {
              setJsonInvoer(e.target.value);
              setInvoerFout(null);
              if (validatieResultaat) {
                setValidatieResultaat(null);
              }
            }}
            rows={10}
            spellCheck={false}
            placeholder={t('eigenConventies.jsonPlaceholder')}
            className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#1E5631]/40 focus:border-[#1E5631]"
          />
        </div>

        {/* Lege invoer / bestandleesfout */}
        {invoerFout && (
          <div
            data-testid="custom-convention-input-error"
            role="alert"
            className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-200 text-xs flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{invoerFout}</span>
          </div>
        )}

        {/* Validatieresultaat */}
        {validatieResultaat && !validatieResultaat.valid && (
          <div
            data-testid="custom-convention-validation-errors"
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200 text-xs space-y-2"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>
                {t('eigenConventies.validatieFoutTitel', {
                  aantal: validatieResultaat.errors.length,
                })}
              </span>
            </div>
            <ul className="list-disc pl-5 space-y-1">
              {validatieResultaat.errors.map((err, idx) => (
                <li key={`${err.path}-${err.code}-${idx}`}>
                  <code className="font-mono font-semibold">{err.path}</code>: {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {validatieResultaat && validatieResultaat.valid && (
          <div
            data-testid="custom-convention-validation-ok"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-200 text-xs flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block">
                {t('eigenConventies.validatieGeslaagdTitel')}
              </strong>
              <span className="tabular-nums">
                {t('eigenConventies.validatieGeslaagdSamenvatting', {
                  naam: validatieResultaat.convention.name,
                  prioriteit: validatieResultaat.convention.priority,
                  aantal: validatieResultaat.convention.rules.length,
                })}
              </span>
            </div>
          </div>
        )}

        {/* Knoppenbalk voor editor */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="custom-convention-validate-btn"
            onClick={() => {
              handleValideer();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400" />
            <span>{t('eigenConventies.valideerKnop')}</span>
          </button>

          <button
            type="button"
            data-testid="custom-convention-save-btn"
            onClick={handleOpslaan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E5631] hover:bg-[#174426] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>{t('eigenConventies.opslaanKnop')}</span>
          </button>

          {jsonInvoer.length > 0 && (
            <button
              type="button"
              data-testid="custom-convention-clear-btn"
              onClick={handleWisInvoer}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-transparent hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <span>{t('eigenConventies.wissenKnop')}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
