import { useMemo, type ReactElement } from 'react';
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
  type ClubavondSpeelContext,
} from '../../engine/tournament/clubavondReplay';
import { useTranslation } from '../../i18n';

const CLUBAVOND_TEKSTEN = {
  nl: {
    titel: 'Clubavond Naspelen',
    subtitel:
      'Laad een clubavond- of zittingsbestand (.pbn, .lin, .rrs, .dlm), kies jouw paarnummer (en lijn) en speel precies jouw spellen na — automatisch vanuit NZ of OW.',
    laadBestandBtn: 'Clubavond-bestand laden (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Of probeer met een voorbeeld:',
    voorbeeldClubavond: 'Voorbeeld clubavond laden (Paren)',
    anderBestand: 'Ander bestand',
    afsluiten: 'Afsluiten',
    spellen: 'spellen',
    paren: 'paren',
    lijnen: 'lijnen',
    lijnLabel: 'Lijn:',
    alleLijnen: 'Alle lijnen',
    lijnPrefix: 'Lijn',
    kiesPaarTitel: 'Kies jouw paarnummer',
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
    spelPrefix: 'Spel',
    tafelPrefix: 'Tafel',
    voortgang: (gespeeld: number, totaal: number) => `${gespeeld} / ${totaal} gespeeld`,
  },
  en: {
    titel: 'Replay Club Evening',
    subtitel:
      'Load a club evening or session file (.pbn, .lin, .rrs, .dlm), choose your pair number (and section), and replay your exact boards — automatically oriented NS or EW.',
    laadBestandBtn: 'Load club evening file (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Or try a sample:',
    voorbeeldClubavond: 'Load sample club evening (Pairs)',
    anderBestand: 'Other file',
    afsluiten: 'Close',
    spellen: 'boards',
    paren: 'pairs',
    lijnen: 'sections',
    lijnLabel: 'Section:',
    alleLijnen: 'All sections',
    lijnPrefix: 'Section',
    kiesPaarTitel: 'Choose your pair number',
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
    spelPrefix: 'Board',
    tafelPrefix: 'Table',
    voortgang: (gespeeld: number, totaal: number) => `${gespeeld} / ${totaal} played`,
  },
  fr: {
    titel: 'Rejouer Soirée Club',
    subtitel:
      'Chargez un fichier de soirée club ou de séance (.pbn, .lin, .rrs, .dlm), choisissez votre numéro de paire (et ligne) et rejouez vos donnes — automatiquement en NS ou EO.',
    laadBestandBtn: 'Charger un fichier de soirée club (.pbn / .lin / .rrs / .dlm)',
    ofProbeer: 'Ou essayez un exemple :',
    voorbeeldClubavond: 'Charger une soirée club exemple (Paires)',
    anderBestand: 'Autre fichier',
    afsluiten: 'Fermer',
    spellen: 'donnes',
    paren: 'paires',
    lijnen: 'lignes',
    lijnLabel: 'Ligne :',
    alleLijnen: 'Toutes les lignes',
    lijnPrefix: 'Ligne',
    kiesPaarTitel: 'Choisissez votre numéro de paire',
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
  onLaadVoorbeeldClubavond: () => void;
  onSluitToernooi: () => void;
  onSpeelBord: (board: HistoricalBoard, context: ClubavondSpeelContext) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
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
}: ClubavondReplayPanelProps): ReactElement {
  const { taal } = useTranslation();
  const txt = CLUBAVOND_TEKSTEN[taal] ?? CLUBAVOND_TEKSTEN.nl;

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
    }
    return zichtbareParen[0];
  }, [zichtbareParen, selectedPaarId]);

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

  return (
    <div data-testid="clubavond-naspelen-paneel" className="space-y-4">
      {/* Kopstrook van het geladen clubavond-bestand */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

      {/* Lijn- en paarselectie */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        {overzicht.lijnen.length > 0 && (
          <div
            data-testid="clubavond-lijn-kiezer"
            className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {txt.lijnLabel}
            </span>
            <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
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
        )}

        <div data-testid="clubavond-paar-kiezer" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{txt.kiesPaarTitel}</span>
            </h3>
            {!overzicht.heeftExplicieteParen && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {txt.fallbackOpmerking}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {zichtbareParen.map((paar) => {
              const isActief = geselecteerdPaar?.id === paar.id;
              return (
                <button
                  key={paar.id}
                  type="button"
                  data-testid={maakClubavondPaarTestId(paar)}
                  aria-pressed={isActief}
                  onClick={() => onSelectPaarId(paar.id)}
                  className={`min-h-[60px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                    isActief
                      ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50 dark:border-emerald-500 ring-1 ring-emerald-600/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {txt.paarPrefix} {paar.paarLabel}
                    </span>
                    {paar.lijn && !actieveLijn && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                        {paar.lijn}
                      </span>
                    )}
                  </div>
                  {paar.namen && (
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate block">
                      {paar.namen}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {paar.borden.length} {txt.spellen}
                    {' · '}
                    {paar.aantalNz > 0 ? `${paar.aantalNz}× ${txt.nzKort}` : ''}
                    {paar.aantalNz > 0 && paar.aantalOw > 0 ? ' / ' : ''}
                    {paar.aantalOw > 0 ? `${paar.aantalOw}× ${txt.owKort}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Spellenlijst voor het geselecteerde paar */}
      {geselecteerdPaar && (
        <div
          data-testid="clubavond-spellenlijst"
          className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                <span>
                  {txt.paarPrefix} {geselecteerdPaar.paarLabel}
                  {geselecteerdPaar.lijn ? ` · ${txt.lijnPrefix} ${geselecteerdPaar.lijn}` : ''}
                </span>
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
              const eigenPct = resultaat
                ? isNs
                  ? resultaat.matchpointPctNs
                  : resultaat.matchpointPctEw
                : undefined;

              return (
                <div
                  key={`${geselecteerdPaar.id}-b${item.boardNumber}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="min-w-[66px] text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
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

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                    {isGespeeld ? (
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

                    <button
                      type="button"
                      data-testid={`clubavond-speel-bord-${item.boardNumber}`}
                      onClick={() =>
                        onSpeelBord(
                          item.board,
                          maakClubavondSpeelContext(tournament, geselecteerdPaar, item)
                        )
                      }
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{txt.speelAanTafel}</span>
                    </button>

                    {onReplayBoardInAnalysetafel && (
                      <button
                        type="button"
                        data-testid={`clubavond-analyseer-bord-${item.boardNumber}`}
                        onClick={() => onReplayBoardInAnalysetafel(item.board, item.boardIndex)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <Search className="w-3.5 h-3.5 shrink-0" />
                        <span>{txt.analyseer}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
