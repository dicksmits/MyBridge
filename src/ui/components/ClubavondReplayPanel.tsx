import { useMemo, useState, useEffect, type ReactElement } from 'react';
import {
  FileUp,
  Users,
  PlayCircle,
  CheckCircle2,
  Compass,
  LogOut,
  Search,
  AlertCircle,
  Sparkles,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Pencil,
} from 'lucide-react';
import type {
  HistoricalBoard,
  HistoricalTournament,
} from '../../engine/tournament/historicalTournament';
import type { RollingTournamentStanding } from '../../engine/tournament/rollingScore';
import {
  extraheerClubavondOverzicht,
  filterClubavondParenOpLijn,
  maakClubavondPaarTestId,
  maakClubavondSpeelContext,
  vergelijkClubavondResultaat,
  type ClubavondSpeelContext,
} from '../../engine/tournament/clubavondReplay';
import { useTranslation } from '../../i18n';
import { formatWindrichting } from '../../i18n/bridgeFormat';
import {
  ClubavondFrequentietabel,
  formatClubavondContract,
  formatClubavondScore,
  haalVergelijkingStatusLabel,
  haalVergelijkingStatusStijl,
} from './ClubavondVergelijkingKaart';
import { SampleTournamentsList } from './SampleTournamentsList';
import { BridgePlusAttribution } from './BridgePlusAttribution';
import { isBridgePlusTournament } from '../../engine/tournament/bridgePlusAttribution';
import type { SampleTournamentManifestEntry } from '../../engine/competition/sampleTournamentsLoader';

const CLUBAVOND_TEKSTEN = {
  nl: {
    titel: 'Clubzitting Naspelen',
    subtitel:
      'Laad een clubzitting-bestand (.pbn, .lin, .rrs, .dlm), kies jouw paarnummer (en lijn) en speel precies jouw spellen na — automatisch vanuit NZ of OW.',
    laadBestandBtn: 'Clubzitting-bestand laden (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Of probeer met een voorbeeld:',
    voorbeeldClubavond: 'Voorbeeld clubzitting laden (Paren)',
    anderBestand: 'Ander bestand',
    afsluiten: 'Afsluiten',
    spellen: 'spellen',
    paren: 'paren',
    lijnen: 'lijnen',
    lijnLabel: 'Lijn:',
    alleLijnen: 'Alle lijnen',
    lijnPrefix: 'Lijn',
    kiesPaarTitel: 'Kies jouw paarnummer',
    wijzigPaar: 'Wijzig paar',
    sluitPaarKiezer: 'Inklappen',
    actiefPaarLabel: 'Gekozen paar:',
    fallbackOpmerking:
      'Dit bestand bevat geen aparte paarnummers per tafel; de spellen worden verdeeld via de standaard clubrotatie (NZ/OW).',
    paarPrefix: 'Paar',
    nzKort: 'NZ',
    owKort: 'OW',
    nzZitplaats: 'NZ · Zuid',
    owZitplaats: 'OW · West',
    tegenPaar: 'vs. Paar',
    gespeeld: 'Gespeeld',
    open: 'Open',
    speelAanTafel: 'Speel aan Speeltafel',
    speelVolgendSpel: 'Speel spel',
    alleSpellenGespeeld: 'Alle spellen van dit paar gespeeld',
    analyseer: 'Analyseer',
    frequentietabel: 'Frequentietabel',
    jijKort: 'Jij',
    clubKort: 'Clubzitting',
    spelPrefix: 'Spel',
    tafelPrefix: 'Tafel',
    voortgang: (gespeeld: number, totaal: number) => `${gespeeld} / ${totaal} gespeeld`,
  },
  en: {
    titel: 'Replay Club Session',
    subtitel:
      'Load a club session file (.pbn, .lin, .rrs, .dlm), choose your pair number (and section), and replay your exact boards — automatically oriented NS or EW.',
    laadBestandBtn: 'Load club session file (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Or try a sample:',
    voorbeeldClubavond: 'Load sample club session (Pairs)',
    anderBestand: 'Other file',
    afsluiten: 'Close',
    spellen: 'boards',
    paren: 'pairs',
    lijnen: 'sections',
    lijnLabel: 'Section:',
    alleLijnen: 'All sections',
    lijnPrefix: 'Section',
    kiesPaarTitel: 'Choose your pair number',
    wijzigPaar: 'Change pair',
    sluitPaarKiezer: 'Collapse',
    actiefPaarLabel: 'Selected pair:',
    fallbackOpmerking:
      'This file has no per-table pair numbers; boards are assigned using standard club rotation (NS/EW).',
    paarPrefix: 'Pair',
    nzKort: 'NS',
    owKort: 'EW',
    nzZitplaats: 'NS · South',
    owZitplaats: 'EW · West',
    tegenPaar: 'vs. Pair',
    gespeeld: 'Played',
    open: 'Open',
    speelAanTafel: 'Play at Table',
    speelVolgendSpel: 'Play board',
    alleSpellenGespeeld: 'All boards for this pair completed',
    analyseer: 'Analyze',
    frequentietabel: 'Frequency Table',
    jijKort: 'You',
    clubKort: 'Club session',
    spelPrefix: 'Board',
    tafelPrefix: 'Table',
    voortgang: (gespeeld: number, totaal: number) => `${gespeeld} / ${totaal} played`,
  },
  fr: {
    titel: 'Rejouer Séance Club',
    subtitel:
      'Chargez un fichier de séance club (.pbn, .lin, .rrs, .dlm), choisissez votre numéro de paire (et ligne) et rejouez vos donnes — automatiquement en NS ou EO.',
    laadBestandBtn: 'Charger un fichier de séance club (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Ou essayez un exemple :',
    voorbeeldClubavond: 'Charger une séance club exemple (Paires)',
    anderBestand: 'Autre fichier',
    afsluiten: 'Fermer',
    spellen: 'donnes',
    paren: 'paires',
    lijnen: 'lignes',
    lijnLabel: 'Ligne :',
    alleLijnen: 'Toutes les lignes',
    lijnPrefix: 'Ligne',
    kiesPaarTitel: 'Choisissez votre numéro de paire',
    wijzigPaar: 'Changer de paire',
    sluitPaarKiezer: 'Réduire',
    actiefPaarLabel: 'Paire choisie :',
    fallbackOpmerking:
      'Ce fichier ne contient pas de numéros de paires par table ; les donnes suivent la rotation club standard (NS/EO).',
    paarPrefix: 'Paire',
    nzKort: 'NS',
    owKort: 'EO',
    nzZitplaats: 'NS · Sud',
    owZitplaats: 'EO · Ouest',
    tegenPaar: 'vs. Paire',
    gespeeld: 'Jouée',
    open: 'Ouverte',
    speelAanTafel: 'Jouer à la table',
    speelVolgendSpel: 'Jouer donne',
    alleSpellenGespeeld: 'Toutes les donnes de cette paire sont jouées',
    analyseer: 'Analyser',
    frequentietabel: 'Table de fréquences',
    jijKort: 'Vous',
    clubKort: 'Séance club',
    spelPrefix: 'Donne',
    tafelPrefix: 'Table',
    voortgang: (gespeeld: number, totaal: number) => `${gespeeld} / ${totaal} jouées`,
  },
} as const;

export interface ClubavondReplayPanelProps {
  tournament: HistoricalTournament | null;
  standing?: RollingTournamentStanding;
  importFout?: string | null;
  selectedLijn?: string | null;
  onSelectLijn: (lijn: string | null) => void;
  selectedPaarId?: string | null;
  onSelectPaarId: (paarId: string) => void;
  onTriggerBestandLaden: () => void;
  onLaadVoorbeeldClubavond?: () => void;
  onSluitToernooi: () => void;
  onSpeelBord: (board: HistoricalBoard, context: ClubavondSpeelContext) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayClubavondBordInAnalysetafel?: (
    board: HistoricalBoard,
    context: ClubavondSpeelContext
  ) => void;
  initialPaarKiezerOpen?: boolean;
  initialOpenFreqBoard?: number | null;
  sampleSets?: readonly SampleTournamentManifestEntry[];
  isLoadingSampleSets?: boolean;
  loadingSampleId?: string | null;
  onSelectSampleSet?: (entry: SampleTournamentManifestEntry) => void;
}

export function ClubavondReplayPanel({
  tournament,
  standing,
  importFout,
  selectedLijn = null,
  onSelectLijn,
  selectedPaarId = null,
  onSelectPaarId,
  onTriggerBestandLaden,
  onLaadVoorbeeldClubavond,
  onSluitToernooi,
  onSpeelBord,
  onReplayBoardInAnalysetafel,
  onReplayClubavondBordInAnalysetafel,
  initialPaarKiezerOpen,
  initialOpenFreqBoard = null,
  sampleSets,
  isLoadingSampleSets = false,
  loadingSampleId = null,
  onSelectSampleSet,
}: ClubavondReplayPanelProps): ReactElement {
  const { taal } = useTranslation();
  const txt = CLUBAVOND_TEKSTEN[taal] ?? CLUBAVOND_TEKSTEN.nl;

  const [isPaarKiezerOpen, setIsPaarKiezerOpen] = useState<boolean>(
    () => initialPaarKiezerOpen ?? !selectedPaarId
  );
  const [openFreqBoard, setOpenFreqBoard] = useState<number | null>(initialOpenFreqBoard);

  useEffect(() => {
    if (!selectedPaarId) {
      setIsPaarKiezerOpen(true);
    }
  }, [selectedPaarId]);

  const overzicht = useMemo(
    () => (tournament ? extraheerClubavondOverzicht(tournament) : null),
    [tournament]
  );

  const actieveLijn = useMemo(() => {
    if (!overzicht || overzicht.lijnen.length === 0) return null;
    if (selectedLijn && overzicht.lijnen.includes(selectedLijn)) {
      return selectedLijn;
    }
    return null;
  }, [overzicht, selectedLijn]);

  const zichtbareParen = useMemo(() => {
    if (!overzicht) return [];
    return filterClubavondParenOpLijn(overzicht.paren, actieveLijn);
  }, [overzicht, actieveLijn]);

  const geselecteerdPaar = useMemo(() => {
    if (zichtbareParen.length === 0) return null;
    if (selectedPaarId) {
      const exact = zichtbareParen.find((p) => p.id === selectedPaarId);
      if (exact) return exact;
      const inAlle = overzicht?.paren.find((p) => p.id === selectedPaarId);
      if (inAlle) return inAlle;
    }
    return zichtbareParen[0];
  }, [zichtbareParen, selectedPaarId, overzicht]);

  const heeftExplicietePaarKeuze = Boolean(selectedPaarId && geselecteerdPaar);
  const toonPaarKiezer = isPaarKiezerOpen || !heeftExplicietePaarKeuze;

  if (!tournament || !overzicht) {
    return (
      <div
        data-testid="clubavond-lege-staat"
        className="p-6 sm:p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs text-center space-y-6"
      >
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
          <Users className="w-7 h-7" />
        </div>

        <div className="space-y-2 max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {txt.titel}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {txt.subtitel}
          </p>
        </div>

        {importFout && (
          <div className="max-w-md mx-auto p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-800 dark:text-red-200 flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{importFout}</span>
          </div>
        )}

        <div className="flex justify-center">
          <button
            type="button"
            data-testid="btn-laad-clubavondbestand"
            onClick={onTriggerBestandLaden}
            className="px-5 py-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
          >
            <FileUp className="w-4 h-4 shrink-0" />
            <span>{txt.laadBestandBtn}</span>
          </button>
        </div>

        {sampleSets !== undefined && onSelectSampleSet && (
          <SampleTournamentsList
            entries={sampleSets}
            isLoadingManifest={isLoadingSampleSets}
            loadingEntryId={loadingSampleId}
            onSelectEntry={onSelectSampleSet}
          />
        )}

        {sampleSets === undefined && onLaadVoorbeeldClubavond && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{txt.ofProbeer}</span>
            <button
              type="button"
              data-testid="btn-laad-voorbeeld-clubavond"
              onClick={onLaadVoorbeeldClubavond}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 underline underline-offset-2 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{txt.voorbeeldClubavond}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  const standingResults =
    standing && (!standing.tournamentId || standing.tournamentId === tournament.id)
      ? standing.results
      : {};

  const gespeeldVoorPaar = geselecteerdPaar
    ? geselecteerdPaar.borden.filter((b) => standingResults[b.boardNumber] !== undefined).length
    : 0;
  const volgendOngespeeldBord = geselecteerdPaar
    ? geselecteerdPaar.borden.find((b) => standingResults[b.boardNumber] === undefined) ?? null
    : null;

  const actiefPaarSamenvatting = geselecteerdPaar
    ? geselecteerdPaar.lijn
      ? `${txt.paarPrefix} ${geselecteerdPaar.paarLabel} · ${txt.lijnPrefix} ${geselecteerdPaar.lijn}`
      : `${txt.paarPrefix} ${geselecteerdPaar.paarLabel}`
    : '';

  return (
    <div data-testid="clubavond-naspelen-paneel" className="space-y-3">
      {/* Kopstrook van het geladen clubavond-bestand */}
      <div className="px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
            {tournament.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {tournament.boards.length} {txt.spellen}
            {' · '}
            {overzicht.paren.length} {txt.paren}
            {overzicht.lijnen.length > 0 && ` · ${overzicht.lijnen.length} ${txt.lijnen}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="clubavond-ander-bestand-btn"
            onClick={onTriggerBestandLaden}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <FileUp className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>{txt.anderBestand}</span>
          </button>
          <button
            type="button"
            data-testid="clubavond-sluit-btn"
            onClick={onSluitToernooi}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{txt.afsluiten}</span>
          </button>
        </div>
      </div>

      {isBridgePlusTournament(tournament) && (
        <BridgePlusAttribution variant="tournament" taal={taal} />
      )}

      {/* Compacte samenvattingsregel (ingeklapt zodra paar gekozen) OF compacte paar-kiezer */}
      {!toonPaarKiezer && geselecteerdPaar ? (
        <div
          data-testid="clubavond-actief-paar-balk"
          className="px-4 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200/90 dark:border-emerald-800/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{actiefPaarSamenvatting}</span>
            </span>
            {geselecteerdPaar.namen && (
              <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {geselecteerdPaar.namen}
              </span>
            )}
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              · {geselecteerdPaar.borden.length} {txt.spellen} (
              {geselecteerdPaar.aantalNz > 0 ? `${geselecteerdPaar.aantalNz}× ${txt.nzKort}` : ''}
              {geselecteerdPaar.aantalNz > 0 && geselecteerdPaar.aantalOw > 0 ? ' / ' : ''}
              {geselecteerdPaar.aantalOw > 0 ? `${geselecteerdPaar.aantalOw}× ${txt.owKort}` : ''})
            </span>
          </div>

          <button
            type="button"
            data-testid="clubavond-wijzig-paar-btn"
            onClick={() => setIsPaarKiezerOpen(true)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer inline-flex items-center gap-1.5 shrink-0"
          >
            <Pencil className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{txt.wijzigPaar}</span>
          </button>
        </div>
      ) : (
        <div className="px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          {overzicht.lijnen.length > 0 && (
            <div
              data-testid="clubavond-lijn-kiezer"
              className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {txt.lijnLabel}
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    data-testid="clubavond-lijn-alle"
                    onClick={() => onSelectLijn(null)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      actieveLijn === null
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {txt.alleLijnen}
                  </button>
                  {overzicht.lijnen.map((lijn) => (
                    <button
                      key={lijn}
                      type="button"
                      data-testid={`clubavond-lijn-${lijn}`}
                      onClick={() => onSelectLijn(lijn)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        actieveLijn === lijn
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {txt.lijnPrefix} {lijn}
                    </button>
                  ))}
                </div>
              </div>

              {heeftExplicietePaarKeuze && (
                <button
                  type="button"
                  onClick={() => setIsPaarKiezerOpen(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>{txt.sluitPaarKiezer}</span>
                </button>
              )}
            </div>
          )}

          <div data-testid="clubavond-paar-kiezer" className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{txt.kiesPaarTitel}</span>
              </h3>
              <div className="flex items-center gap-2">
                {!overzicht.heeftExplicieteParen && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {txt.fallbackOpmerking}
                  </span>
                )}
                {overzicht.lijnen.length === 0 && heeftExplicietePaarKeuze && (
                  <button
                    type="button"
                    onClick={() => setIsPaarKiezerOpen(false)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer inline-flex items-center gap-1"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>{txt.sluitPaarKiezer}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Compact grid van paar-pills zodat spellenlijst direct zichtbaar blijft */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1.5">
              {zichtbareParen.map((paar) => {
                const isActief = selectedPaarId === paar.id;
                return (
                  <button
                    key={paar.id}
                    type="button"
                    data-testid={maakClubavondPaarTestId(paar)}
                    aria-pressed={isActief}
                    title={
                      paar.namen
                        ? `${txt.paarPrefix} ${paar.paarLabel}${paar.lijn ? ` · ${txt.lijnPrefix} ${paar.lijn}` : ''} — ${paar.namen}`
                        : `${txt.paarPrefix} ${paar.paarLabel}`
                    }
                    onClick={() => {
                      onSelectPaarId(paar.id);
                      setIsPaarKiezerOpen(false);
                    }}
                    className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-center ${
                      isActief
                        ? 'border-emerald-600 bg-emerald-50/90 dark:bg-emerald-950/50 dark:border-emerald-500 ring-1 ring-emerald-600/30'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-emerald-400 dark:hover:border-emerald-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {txt.paarPrefix} {paar.paarLabel}
                      </span>
                      {paar.lijn && !actieveLijn && (
                        <span className="text-[10px] font-semibold px-1 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                          {paar.lijn}
                        </span>
                      )}
                    </div>
                    {paar.namen && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate block leading-tight">
                        {paar.namen}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Spellenlijst voor het geselecteerde paar */}
      {geselecteerdPaar && (
        <div
          data-testid="clubavond-spellenlijst"
          className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                <span>{actiefPaarSamenvatting}</span>
                {geselecteerdPaar.namen && (
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ({geselecteerdPaar.namen})
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {txt.voortgang(gespeeldVoorPaar, geselecteerdPaar.borden.length)}
              </p>
            </div>

            {volgendOngespeeldBord ? (
              <button
                type="button"
                data-testid="clubavond-speel-volgende-btn"
                onClick={() =>
                  onSpeelBord(
                    volgendOngespeeldBord.board,
                    maakClubavondSpeelContext(tournament, geselecteerdPaar, volgendOngespeeldBord)
                  )
                }
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-xs shrink-0"
              >
                <PlayCircle className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">
                  {txt.speelVolgendSpel} {volgendOngespeeldBord.boardNumber} (
                  {volgendOngespeeldBord.richting === 'NS' ? txt.nzKort : txt.owKort})
                </span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{txt.alleSpellenGespeeld}</span>
              </span>
            )}
          </div>

          <div className="space-y-2">
            {geselecteerdPaar.borden.map((item) => {
              const resultaat = standingResults[item.boardNumber];
              const isGespeeld = resultaat !== undefined;
              const isNs = item.richting === 'NS';
              const speelContext = maakClubavondSpeelContext(tournament, geselecteerdPaar, item);

              const vergelijking = isGespeeld
                ? vergelijkClubavondResultaat({
                    richting: item.richting,
                    spelerPaarLabel: geselecteerdPaar.paarLabel,
                    lijn: geselecteerdPaar.lijn,
                    eigenResultaat: {
                      contract: resultaat.contract,
                      declarer: resultaat.declarer,
                      tricksMade: resultaat.tricks,
                      scoreNs: resultaat.scoreNs,
                    },
                    clubavondResultaat: item.origineelResultaat,
                    frequenties: item.frequenties,
                  })
                : null;

              const eigenPct =
                vergelijking?.eigenResultaat.eigenPct ??
                (resultaat
                  ? isNs
                    ? resultaat.matchpointPctNs
                    : resultaat.matchpointPctEw
                  : undefined);

              const isFreqOpen = openFreqBoard === item.boardNumber;
              const heeftFreq = item.frequenties.length > 0;

              return (
                <div
                  key={`${geselecteerdPaar.id}-b${item.boardNumber}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="min-w-[64px] text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {txt.spelPrefix} {item.boardNumber}
                      </span>

                      <span
                        data-testid={`clubavond-richting-bord-${item.boardNumber}`}
                        className={`inline-flex items-center justify-center gap-1 min-w-[92px] px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isNs
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                        }`}
                      >
                        <Compass className="w-3 h-3 shrink-0" />
                        <span>{isNs ? txt.nzZitplaats : txt.owZitplaats}</span>
                      </span>

                      {item.tegenstanderPaar && (
                        <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {txt.tegenPaar} {item.tegenstanderPaar}
                          {item.tegenstanderNamen ? ` (${item.tegenstanderNamen})` : ''}
                        </span>
                      )}

                      {item.tafelNummer !== undefined && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          · {txt.tafelPrefix} {item.tafelNummer}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 shrink-0">
                      {isGespeeld && vergelijking && vergelijking.status !== 'onbekend' ? (
                        <span
                          data-testid={`clubavond-vergelijking-badge-${item.boardNumber}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums ${haalVergelijkingStatusStijl(
                            vergelijking.status
                          )}`}
                        >
                          <span>{haalVergelijkingStatusLabel(vergelijking.status, taal)}</span>
                          {vergelijking.verschilScore !== undefined &&
                            vergelijking.verschilScore !== 0 && (
                              <span>({formatClubavondScore(vergelijking.verschilScore)})</span>
                            )}
                        </span>
                      ) : isGespeeld ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {txt.gespeeld}
                            {eigenPct !== undefined ? ` · ${eigenPct.toFixed(1)}%` : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1.5">
                          {txt.open}
                        </span>
                      )}

                      {heeftFreq && (
                        <button
                          type="button"
                          data-testid={`clubavond-freq-toggle-${item.boardNumber}`}
                          aria-expanded={isFreqOpen}
                          onClick={() =>
                            setOpenFreqBoard((prev) =>
                              prev === item.boardNumber ? null : item.boardNumber
                            )
                          }
                          className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>{txt.frequentietabel}</span>
                          {isFreqOpen ? (
                            <ChevronUp className="w-3 h-3 shrink-0" />
                          ) : (
                            <ChevronDown className="w-3 h-3 shrink-0" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`clubavond-speel-bord-${item.boardNumber}`}
                        onClick={() => onSpeelBord(item.board, speelContext)}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{txt.speelAanTafel}</span>
                      </button>

                      {(onReplayClubavondBordInAnalysetafel || onReplayBoardInAnalysetafel) && (
                        <button
                          type="button"
                          data-testid={`clubavond-analyseer-bord-${item.boardNumber}`}
                          onClick={() => {
                            if (onReplayClubavondBordInAnalysetafel) {
                              onReplayClubavondBordInAnalysetafel(item.board, speelContext);
                            } else {
                              onReplayBoardInAnalysetafel?.(item.board, item.boardIndex);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <Search className="w-3.5 h-3.5 shrink-0" />
                          <span>{txt.analyseer}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Compacte vergelijkingsregel zodra dit spel gespeeld is */}
                  {isGespeeld && vergelijking && (
                    <div
                      data-testid={`clubavond-vergelijking-detail-${item.boardNumber}`}
                      className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 dark:text-slate-300"
                    >
                      <span>
                        <strong className="text-emerald-800 dark:text-emerald-300">
                          {txt.jijKort}:
                        </strong>{' '}
                        {formatClubavondContract(vergelijking.eigenResultaat.contract, taal)}
                        {vergelijking.eigenResultaat.declarer
                          ? ` ${formatWindrichting(vergelijking.eigenResultaat.declarer, taal)}`
                          : ''}{' '}
                        ({formatClubavondScore(vergelijking.eigenResultaat.eigenScore)}
                        {vergelijking.eigenResultaat.eigenPct !== undefined
                          ? ` · ${vergelijking.eigenResultaat.eigenPct.toFixed(1)}%`
                          : ''}
                        {vergelijking.eigenPlaatsing
                          ? ` · #${vergelijking.eigenPlaatsing.rangNummer}/${vergelijking.eigenPlaatsing.totaalParen}`
                          : ''}
                        )
                      </span>
                      {vergelijking.clubavondResultaat && (
                        <span>
                          <strong className="text-slate-800 dark:text-slate-100">
                            {txt.clubKort}:
                          </strong>{' '}
                          {formatClubavondContract(
                            vergelijking.clubavondResultaat.contract,
                            taal
                          )}
                          {vergelijking.clubavondResultaat.declarer
                            ? ` ${formatWindrichting(
                                vergelijking.clubavondResultaat.declarer,
                                taal
                              )}`
                            : ''}{' '}
                          ({formatClubavondScore(vergelijking.clubavondResultaat.eigenScore)}
                          {vergelijking.clubavondResultaat.eigenPct !== undefined
                            ? ` · ${vergelijking.clubavondResultaat.eigenPct.toFixed(1)}%`
                            : ''}
                          )
                        </span>
                      )}
                    </div>
                  )}

                  {/* Uitklapbare frequentietabel uit het PBN-bestand */}
                  {isFreqOpen && heeftFreq && (
                    <div className="pt-1.5">
                      <ClubavondFrequentietabel
                        frequenties={item.frequenties}
                        richting={item.richting}
                        eigenScoreNs={resultaat?.scoreNs}
                        clubavondScoreNs={item.origineelResultaat?.scoreNs}
                        testId={`clubavond-freq-tabel-${item.boardNumber}`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

