import { useState, useRef, useEffect, type ReactElement, type ChangeEvent } from 'react';
import {
  Trophy,
  BookOpen,
  Sliders,
  AlertCircle,
  FileUp,
  CalendarClock,
  Info,
} from 'lucide-react';
import { TournamentTraining } from './components/TournamentTraining';
import { ClubCompetitieView } from './components/ClubCompetitieView';
import { ClubavondReplayPanel } from './components/ClubavondReplayPanel';
import { SampleTournamentsList } from './components/SampleTournamentsList';
import { OnlineTournamentsView } from './components/OnlineTournamentsView';
import type { LiveSessionLaunchParams } from '../network/casualTableClient';
import type { TdSession } from '../components/TdDashboard';
import type { ClubCompetitieState } from '../engine/tournament/clubChampionship';
import type { ClubavondSpeelContext } from '../engine/tournament/clubavondReplay';
import {
  loadSampleTournamentsManifest,
  loadSampleTournamentSet,
  type SampleTournamentManifestEntry,
} from '../engine/competition/sampleTournamentsLoader';
import type { ToernooiSubTab } from '../utils/navigationHistory';
import type { ToernooiTelMethode } from '../engine/butlerScoring';
import { isViertallenTournament } from '../engine/tournament/teamsImpTournament';
import {
  analyseerEnParseImportBestand,
  type HistoricalBoard,
  type HistoricalTournament,
} from '../engine/tournament/historicalTournament';
import {
  decodeRrsBytes,
} from '../engine/rrsParser';
import { decodeDlmBytes } from '../engine/dlm';
import type { LoopschemaData } from '../utils/importers/loopschemaImporter';
import type { RollingTournamentStanding } from '../engine/tournament/rollingScore';
import { kiesWillekeurigPaarNummer } from '../engine/tournament/multiplexClubRotation';
import { formatEngineFoutVoorTaal } from '../i18n/errorFormatter';
import { useTranslation } from '../i18n';

const TOERNOOI_VIEW_TEKSTEN = {
  nl: {
    modusHistorisch: 'Historische Toernooien',
    modusClubavond: 'Clubzitting',
    modusClubcompetitie: 'Competitie',
    uitlegKortHistorisch:
      'Speel een compleet historisch toernooi via een clubloopschema en behaal een percentage ten opzichte van het originele toernooi.',
    tooltipHistorisch:
      'Je speelt het hele toernooi volgens een clubloopschema (waarbij een NBB Multiplex-schema wordt gevolgd) en wordt beloond met een percentage dat tot stand komt door vergelijking met het historische toernooi. Optioneel kun je ervoor kiezen om alleen Zuid te spelen via de instellingen.',
    uitlegKortClubavond:
      'Kies een paarnummer en speel de clubzitting na met frequentietabellen.',
    tooltipClubavond:
      'Kies een paarnummer en speel de clubzitting na volgens een clubloopschema (waarbij een NBB Multiplex-schema wordt gevolgd). Je kunt een echte clubzitting van je eigen club met frequentietabellen laden, waarbij je als je je eigen paarnummer kiest vergeleken wordt met jezelf en er geen mogelijkheid is om alleen Zuid te zitten.',
    uitlegKortClubcompetitie:
      'Speel een competitiezitting met een willekeurig paarnummer en een clubloopschema.',
    tooltipClubcompetitie:
      'Je speelt met een willekeurig paarnummer en een clubloopschema (waarbij een NBB Multiplex-schema wordt gevolgd) binnen de competitie, inclusief zittingen, standen per lijn en automatische promotie en degradatie.',
    infoKnopAria: 'Meer informatie en uitleg over',
    meerUitleg: 'Uitleg',
    alleenZuidOptie: 'Alleen Zuid spelen',
    alleenZuidToelichting: 'speel elk bord als Zuid in plaats van clubrotatie',
    telmethodeLabel: 'Telmethode:',
    parenPct: 'Paren (%)',
    butlerImp: 'Butler (IMP)',
    viertallenImp: 'Viertallen (IMP)',
    geenActiefToernooi: 'Geen actief toernooi geladen',
    geenActiefSubtitel:
      'Laad een toernooi- of zittingsbestand (.pbn, .lin, .rrs of .dlm) om de spellen mee te spelen en je score te vergelijken met het veld.',
    laadBestandBtn: 'Toernooibestand laden (.pbn / .lin / .rrs / .dlm)',
    toernooiGeladen: 'Toernooi succesvol geladen:',
    spellen: 'spellen',
    telling: 'Telling:',
    sluitMelding: 'Sluit melding',
    sluitenBtn: 'Sluiten',
  },
  en: {
    modusHistorisch: 'Historical Tournaments',
    modusClubavond: 'Club Session',
    modusClubcompetitie: 'Competition',
    uitlegKortHistorisch:
      'Play a full historical tournament following a club movement and earn a percentage against the historical event.',
    tooltipHistorisch:
      'You play the entire tournament using a club movement (following an NBB Multiplex movement) and earn a percentage calculated by comparing your results with the historical event. Optionally, you can choose to play South only in the settings.',
    uitlegKortClubavond:
      'Choose a pair number and replay the club session with frequency tables.',
    tooltipClubavond:
      'Choose a pair number and replay the club session using a club movement (following an NBB Multiplex movement). You can load a real club session from your own club with frequency tables. If you select your own pair number, you are compared with yourself. In this mode, there is no option to sit South only.',
    uitlegKortClubcompetitie:
      'Play a league session with a random pair number and a club movement.',
    tooltipClubcompetitie:
      'You play with a random pair number and a club movement (following an NBB Multiplex movement) in the competition, complete with sessions, division standings, and automatic promotion and relegation.',
    infoKnopAria: 'More information and explanation about',
    meerUitleg: 'Explanation',
    alleenZuidOptie: 'Play South only',
    alleenZuidToelichting: 'play every board as South instead of rotating',
    telmethodeLabel: 'Scoring:',
    parenPct: 'Pairs (%)',
    butlerImp: 'Butler (IMP)',
    viertallenImp: 'Teams (IMP)',
    geenActiefToernooi: 'No active tournament loaded',
    geenActiefSubtitel:
      'Load a tournament or session file (.pbn, .lin, .rrs or .dlm) to play along and compare your score against the field.',
    laadBestandBtn: 'Load tournament file (.pbn / .lin / .rrs / .dlm)',
    toernooiGeladen: 'Tournament loaded:',
    spellen: 'boards',
    telling: 'Scoring:',
    sluitMelding: 'Close notification',
    sluitenBtn: 'Close',
  },
  fr: {
    modusHistorisch: 'Tournois historiques',
    modusClubavond: 'Séance de club',
    modusClubcompetitie: 'Compétition',
    uitlegKortHistorisch:
      "Jouez un tournoi historique complet selon un schéma de club et obtenez un pourcentage par rapport au tournoi d'origine.",
    tooltipHistorisch:
      "Vous jouez l'intégralité du tournoi selon un schéma de club (en suivant un schéma NBB Multiplex) et obtenez un pourcentage calculé en comparaison avec l'événement historique. Vous pouvez facultativement choisir de jouer uniquement Sud dans les options.",
    uitlegKortClubavond:
      'Choisissez un numéro de paire et rejouez la séance de club avec les tableaux de fréquences.',
    tooltipClubavond:
      "Choisissez un numéro de paire et rejouez la séance de club selon un schéma de club (en suivant un schéma NBB Multiplex). Vous pouvez charger une vraie séance de votre propre club avec ses tableaux de fréquences. En choisissant votre propre numéro de paire, vous êtes comparé à vous-même. Dans ce mode, il n'est pas possible de jouer uniquement Sud.",
    uitlegKortClubcompetitie:
      'Jouez une séance de compétition avec un numéro de paire aléatoire et un schéma de club.',
    tooltipClubcompetitie:
      'Vous jouez avec un numéro de paire aléatoire et un schéma de club (en suivant un schéma NBB Multiplex) au sein de la compétition, avec séances, classements par division et promotions/relégations automatiques.',
    infoKnopAria: 'Plus d’informations et explications sur',
    meerUitleg: 'Explications',
    alleenZuidOptie: 'Jouer Sud uniquement',
    alleenZuidToelichting: 'jouer chaque donne en Sud plutôt que la rotation',
    telmethodeLabel: 'Calcul :',
    parenPct: 'Paires (%)',
    butlerImp: 'Butler (IMP)',
    viertallenImp: 'Quatre (IMP)',
    geenActiefToernooi: 'Aucun tournoi actif chargé',
    geenActiefSubtitel:
      'Chargez un fichier de tournoi ou de séance (.pbn, .lin, .rrs ou .dlm) pour rejouer les donnes et comparer votre score au champ.',
    laadBestandBtn: 'Charger un fichier de tournoi (.pbn / .lin / .rrs / .dlm)',
    toernooiGeladen: 'Tournoi chargé avec succès :',
    spellen: 'donnes',
    telling: 'Calcul :',
    sluitMelding: 'Fermer',
    sluitenBtn: 'Fermer',
  },
} as const;

export function bepaalActiefToernooi({
  propTournament,
  loadedTournament,
  closedPropTournamentId,
}: {
  propTournament?: HistoricalTournament;
  loadedTournament: HistoricalTournament | null;
  closedPropTournamentId: string | null;
}): HistoricalTournament | null {
  if (loadedTournament) {
    return loadedTournament;
  }
  if (propTournament && propTournament.id !== closedPropTournamentId) {
    return propTournament;
  }
  return null;
}

export interface TournamentViewProps {
  tournament?: HistoricalTournament;
  initialBoardCount?: number;
  initialSubTab?: ToernooiSubTab;
  onSubTabChange?: (subTab: ToernooiSubTab) => void;
  isDeveloper?: boolean;
  clubState?: ClubCompetitieState;
  onClubStateChange?: (state: ClubCompetitieState) => void;
  onSpeelClubBordAanTafel?: (
    board: HistoricalBoard,
    clubContext: {
      boardNumber: number;
      spelerPaarNummer: number;
      spelerPositieNl: 'Zuid' | 'West';
      toernooiTitel: string;
      tegenstanderSysteemId?: string;
    }
  ) => void;
  selectedClubavondLijn?: string | null;
  onSelectedClubavondLijnChange?: (lijn: string | null) => void;
  selectedClubavondPaarId?: string | null;
  onSelectedClubavondPaarIdChange?: (paarId: string | null) => void;
  clubzittingTournament?: HistoricalTournament | null;
  clubzittingStanding?: RollingTournamentStanding;
  onLoadClubzittingTournament?: (tournament: HistoricalTournament) => void;
  onCloseClubzittingTournament?: () => void;
  onSpeelClubavondBordAanTafel?: (
    board: HistoricalBoard,
    context: ClubavondSpeelContext
  ) => void;
  onReplayClubavondBordInAnalysetafel?: (
    board: HistoricalBoard,
    context: ClubavondSpeelContext
  ) => void;
  importedLoopschema?: LoopschemaData | null;
  initialSelectedPaar?: number;
  onImportLoopschema?: (schema: LoopschemaData) => void;
  onLoadTournament?: (tournament: HistoricalTournament) => void;
  onCloseTournament?: () => void;
  onOpenAtGameTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onOpenAtBoardTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayClubBordInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
  standing?: RollingTournamentStanding;
  onStandingChange?: (standing: RollingTournamentStanding) => void;
  activeBoardIndex?: number;
  onActiveBoardChange?: (index: number) => void;
  laatstGespeeldClubBordNummer?: number;
  sampleManifestSets?: readonly SampleTournamentManifestEntry[];
  alleenZuid?: boolean;
  onAlleenZuidChange?: (alleenZuid: boolean) => void;
  initialBoardTab?: 'spelen' | 'resultaten';
  onOpenTdDashboard?: () => void;
  onOpenOnlineTd?: (tournamentId: string, tdToken: string) => void;
  onlineTournamentsRefreshKey?: number;
  onGoToPlayerTable?: () => void;
  onLaunchTournamentTable?: (params: LiveSessionLaunchParams) => void;
  tdSession?: TdSession | null;
  onTdLoginSuccess?: (session: TdSession) => void;
  onTdLogout?: () => void;
}

export function TournamentView({
  tournament,
  initialBoardCount,
  initialSubTab = 'training',
  onSubTabChange,
  isDeveloper: _isDeveloperProp,
  clubState,
  onClubStateChange,
  onSpeelClubBordAanTafel,
  selectedClubavondLijn: selectedClubavondLijnProp,
  onSelectedClubavondLijnChange,
  selectedClubavondPaarId: selectedClubavondPaarIdProp,
  onSelectedClubavondPaarIdChange,
  clubzittingTournament,
  clubzittingStanding,
  onLoadClubzittingTournament,
  onCloseClubzittingTournament,
  onSpeelClubavondBordAanTafel,
  onReplayClubavondBordInAnalysetafel,
  importedLoopschema: _importedLoopschema = null,
  initialSelectedPaar: _initialSelectedPaar = 1,
  onImportLoopschema: _onImportLoopschema,
  onLoadTournament,
  onCloseTournament,
  onOpenAtGameTable,
  onOpenAtBoardTable,
  onReplayBoardInAnalysetafel,
  onReplayClubBordInAnalysetafel,
  standing,
  onStandingChange,
  activeBoardIndex,
  onActiveBoardChange,
  laatstGespeeldClubBordNummer,
  sampleManifestSets,
  alleenZuid: alleenZuidProp,
  onAlleenZuidChange,
  initialBoardTab,
  onOpenTdDashboard,
  onOpenOnlineTd,
  onlineTournamentsRefreshKey = 0,
  onGoToPlayerTable,
  onLaunchTournamentTable,
  tdSession,
  onTdLoginSuccess,
  onTdLogout,
}: TournamentViewProps = {}): ReactElement {
  const { taal, t } = useTranslation();
  const txt = TOERNOOI_VIEW_TEKSTEN[taal] ?? TOERNOOI_VIEW_TEKSTEN.nl;

  const [activeSubTab, setActiveSubTabState] = useState<ToernooiSubTab>(
    initialSubTab === 'simulator' ? 'simulator' : initialSubTab
  );
  useEffect(() => {
    setActiveSubTabState(initialSubTab);
  }, [initialSubTab]);

  const setActiveSubTab = (tab: ToernooiSubTab) => {
    setActiveSubTabState(tab);
    onSubTabChange?.(tab);
  };

  const [internalClubavondLijn, setInternalClubavondLijn] = useState<string | null>(
    selectedClubavondLijnProp ?? null
  );
  const [internalClubavondPaarId, setInternalClubavondPaarId] = useState<string | null>(
    selectedClubavondPaarIdProp ?? null
  );

  const actieveClubavondLijn =
    selectedClubavondLijnProp !== undefined ? selectedClubavondLijnProp : internalClubavondLijn;
  const actiefClubavondPaarId =
    selectedClubavondPaarIdProp !== undefined
      ? selectedClubavondPaarIdProp
      : internalClubavondPaarId;

  const handleSelectClubavondLijn = (lijn: string | null) => {
    setInternalClubavondLijn(lijn);
    onSelectedClubavondLijnChange?.(lijn);
    setInternalClubavondPaarId(null);
    onSelectedClubavondPaarIdChange?.(null);
  };

  const handleSelectClubavondPaarId = (paarId: string) => {
    setInternalClubavondPaarId(paarId);
    onSelectedClubavondPaarIdChange?.(paarId);
  };

  const [loadedTournament, setLoadedTournament] = useState<HistoricalTournament | null>(null);
  const [closedPropTournamentId, setClosedPropTournamentId] = useState<string | null>(null);
  const [sessionPaarNummer, setSessionPaarNummer] = useState<number | undefined>(undefined);
  const [internalAlleenZuid, setInternalAlleenZuid] = useState<boolean>(false);
  const effectiveAlleenZuid = alleenZuidProp ?? internalAlleenZuid;
  const handleAlleenZuidChange = (nextVal: boolean) => {
    setInternalAlleenZuid(nextVal);
    if (nextVal) {
      setSessionPaarNummer(undefined);
    } else if (activeTournament && !standing && sessionPaarNummer === undefined) {
      setSessionPaarNummer(kiesWillekeurigPaarNummer());
    }
    onAlleenZuidChange?.(nextVal);
  };
  const [toonTooltipModal, setToonTooltipModal] = useState<boolean>(false);
  const [actieveTooltipModus, setActieveTooltipModus] = useState<
    'training' | 'clubavond' | 'clubcompetitie'
  >('training');

  const getModusInfo = (tab: ToernooiSubTab) => {
    switch (tab) {
      case 'clubavond':
        return {
          label: txt.modusClubavond,
          korteUitleg: txt.uitlegKortClubavond,
          tooltip: txt.tooltipClubavond,
        };
      case 'clubcompetitie':
        return {
          label: txt.modusClubcompetitie,
          korteUitleg: txt.uitlegKortClubcompetitie,
          tooltip: txt.tooltipClubcompetitie,
        };
      case 'training':
      default:
        return {
          label: txt.modusHistorisch,
          korteUitleg: txt.uitlegKortHistorisch,
          tooltip: txt.tooltipHistorisch,
        };
    }
  };
  const actieveModusInfo = getModusInfo(activeSubTab);
  const [importFout, setImportFout] = useState<string | null>(null);
  const bestandInputRef = useRef<HTMLInputElement | null>(null);
  const activeTournament = bepaalActiefToernooi({
    propTournament: tournament,
    loadedTournament,
    closedPropTournamentId,
  });

  // 2) Volledig gescheiden staat voor Clubzitting Naspelen
  const [loadedClubzittingTournament, setLoadedClubzittingTournament] =
    useState<HistoricalTournament | null>(null);
  const [closedPropClubzittingId, setClosedPropClubzittingId] = useState<string | null>(null);
  const [clubzittingImportFout, setClubzittingImportFout] = useState<string | null>(null);
  const clubzittingBestandInputRef = useRef<HTMLInputElement | null>(null);
  const isClubzittingApartAangestuurd =
    clubzittingTournament !== undefined ||
    onLoadClubzittingTournament !== undefined ||
    onCloseClubzittingTournament !== undefined;
  const effectivePropClubzitting: HistoricalTournament | undefined = isClubzittingApartAangestuurd
    ? (clubzittingTournament ?? undefined)
    : initialSubTab === 'clubavond'
      ? tournament
      : undefined;
  const activeClubzittingTournament = bepaalActiefToernooi({
    propTournament: effectivePropClubzitting,
    loadedTournament: loadedClubzittingTournament,
    closedPropTournamentId: closedPropClubzittingId,
  });
  const effectiveClubzittingStanding =
    clubzittingStanding !== undefined
      ? clubzittingStanding
      : !isClubzittingApartAangestuurd && initialSubTab === 'clubavond'
        ? standing
        : undefined;

  const bepaalStandaardTelmethode = (tour: HistoricalTournament | null): ToernooiTelMethode => {
    if (!tour) return 'matchpoints';
    if (tour.scoringType === 'butler') return 'butler';
    if (isViertallenTournament(tour)) return 'viertallen';
    return 'matchpoints';
  };

  const [scoringFormat, setScoringFormat] = useState<ToernooiTelMethode>(() =>
    bepaalStandaardTelmethode(activeTournament)
  );
  const [trackedTourIdForScoring, setTrackedTourIdForScoring] = useState<string | null>(
    activeTournament?.id ?? null
  );
  if ((activeTournament?.id ?? null) !== trackedTourIdForScoring) {
    setTrackedTourIdForScoring(activeTournament?.id ?? null);
    setScoringFormat(bepaalStandaardTelmethode(activeTournament));
  }

  const handleSluitToernooi = () => {
    setLoadedTournament(null);
    if (tournament) {
      setClosedPropTournamentId(tournament.id);
    }
    setSessionPaarNummer(undefined);
    setImportFout(null);
    onCloseTournament?.();
  };

  const handleSluitClubzitting = () => {
    setLoadedClubzittingTournament(null);
    if (effectivePropClubzitting) {
      setClosedPropClubzittingId(effectivePropClubzitting.id);
    }
    setClubzittingImportFout(null);
    setInternalClubavondLijn(null);
    setInternalClubavondPaarId(null);
    onSelectedClubavondLijnChange?.(null);
    onSelectedClubavondPaarIdChange?.(null);
    onCloseClubzittingTournament?.();
  };

  const [fetchedSampleSets, setFetchedSampleSets] = useState<SampleTournamentManifestEntry[]>([]);
  const [isLoadingSampleManifest, setIsLoadingSampleManifest] = useState<boolean>(
    () => sampleManifestSets === undefined
  );
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  useEffect(() => {
    if (sampleManifestSets !== undefined) {
      setIsLoadingSampleManifest(false);
      return;
    }
    let cancelled = false;
    setIsLoadingSampleManifest(true);
    loadSampleTournamentsManifest().then((res) => {
      if (cancelled) return;
      setFetchedSampleSets(res.manifest.sets);
      setIsLoadingSampleManifest(false);
    });
    return () => {
      cancelled = true;
    };
  }, [sampleManifestSets]);

  const effectiveSampleSets = sampleManifestSets ?? fetchedSampleSets;

  const handleStartSampleSet = async (entry: SampleTournamentManifestEntry) => {
    if (loadingSampleId) return;
    setLoadingSampleId(entry.id);
    setImportFout(null);
    setClubzittingImportFout(null);
    try {
      const res = await loadSampleTournamentSet(entry, { language: taal });
      if (entry.type === 'club_session') {
        setClosedPropClubzittingId(null);
        setLoadedClubzittingTournament(res.tournament);
        setInternalClubavondLijn(null);
        setInternalClubavondPaarId(null);
        onSelectedClubavondLijnChange?.(null);
        onSelectedClubavondPaarIdChange?.(null);
        onLoadClubzittingTournament?.(res.tournament);
        setActiveSubTab('clubavond');
      } else {
        setClosedPropTournamentId(null);
        setSessionPaarNummer(effectiveAlleenZuid ? undefined : kiesWillekeurigPaarNummer());
        setLoadedTournament(res.tournament);
        setScoringFormat(bepaalStandaardTelmethode(res.tournament));
        onLoadTournament?.(res.tournament);
        setActiveSubTab('training');
      }
    } catch (err) {
      const msg = formatEngineFoutVoorTaal(
        err,
        taal,
        t('toernooiSimulator.voorbeeldLadenFout')
      );
      if (entry.type === 'club_session') {
        setClubzittingImportFout(msg);
      } else {
        setImportFout(msg);
      }
    } finally {
      setLoadingSampleId(null);
    }
  };

  const leesImportBestandAlsToernooi = async (file: File) => {
    const fileName = file.name.toLowerCase();
    let tekst: string;
    if (fileName.endsWith('.rrs') || fileName.endsWith('.txt')) {
      const buffer = await file.arrayBuffer();
      tekst = decodeRrsBytes(buffer);
    } else {
      tekst =
        typeof file.arrayBuffer === 'function'
          ? decodeDlmBytes(await file.arrayBuffer())
          : await file.text();
    }
    return analyseerEnParseImportBestand(tekst, { bestandsnaam: file.name });
  };

  const handleBestandSelectie = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFout(null);
    try {
      const res = await leesImportBestandAlsToernooi(file);
      setClosedPropTournamentId(null);
      setSessionPaarNummer(effectiveAlleenZuid ? undefined : kiesWillekeurigPaarNummer());
      setLoadedTournament(res.tournament);
      setScoringFormat(bepaalStandaardTelmethode(res.tournament));
      onLoadTournament?.(res.tournament);
    } catch (err) {
      setImportFout(formatEngineFoutVoorTaal(err, taal, t('pbnModal.foutBestandLezen')));
    }
  };

  const handleClubzittingBestandSelectie = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setClubzittingImportFout(null);
    try {
      const res = await leesImportBestandAlsToernooi(file);
      setClosedPropClubzittingId(null);
      setLoadedClubzittingTournament(res.tournament);
      setInternalClubavondLijn(null);
      setInternalClubavondPaarId(null);
      onSelectedClubavondLijnChange?.(null);
      onSelectedClubavondPaarIdChange?.(null);
      onLoadClubzittingTournament?.(res.tournament);
    } catch (err) {
      setClubzittingImportFout(
        formatEngineFoutVoorTaal(err, taal, t('pbnModal.foutBestandLezen'))
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Gescheiden bestandsinvoer voor Historische Toernooien en Clubzitting Naspelen */}
      <input
        ref={bestandInputRef}
        type="file"
        accept=".pbn,.lin,.rrs,.dlm,.txt"
        onChange={handleBestandSelectie}
        className="hidden"
      />
      <input
        ref={clubzittingBestandInputRef}
        type="file"
        accept=".pbn,.lin,.rrs,.dlm,.txt"
        onChange={handleClubzittingBestandSelectie}
        className="hidden"
      />

      {/* Compacte bovenbalk: 3 duidelijke modi + contextuele telmethode op één rustige regel (verborgen op losse Online toernooien-pagina) */}
      {activeSubTab !== 'online' && (
      <div
        data-testid="toernooi-compacte-bovenbalk"
        className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-xl shadow-xs"
      >
        <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
          <button
            type="button"
            data-testid="subtab-historisch-btn"
            title={t('toernooiModi.historisch.tooltip')}
            aria-describedby="toernooi-modus-tooltip-historisch"
            onClick={() => setActiveSubTab('training')}
            className={`py-1 px-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeSubTab === 'training'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{txt.modusHistorisch}</span>
            {activeTournament && (
              <span
                data-testid="subtab-historisch-actief-stip"
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  activeSubTab === 'training' ? 'bg-emerald-200' : 'bg-emerald-600 dark:bg-emerald-400'
                }`}
              />
            )}
          </button>
          <span id="toernooi-modus-tooltip-historisch" className="sr-only">
            {t('toernooiModi.historisch.tooltip')}
          </span>

          <button
            type="button"
            data-testid="subtab-clubavond-btn"
            title={t('toernooiModi.clubavond.tooltip')}
            aria-describedby="toernooi-modus-tooltip-clubavond"
            onClick={() => setActiveSubTab('clubavond')}
            className={`py-1 px-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeSubTab === 'clubavond'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 shrink-0" />
            <span>{txt.modusClubavond}</span>
            {activeClubzittingTournament && (
              <span
                data-testid="subtab-clubavond-actief-stip"
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  activeSubTab === 'clubavond' ? 'bg-emerald-200' : 'bg-emerald-600 dark:bg-emerald-400'
                }`}
              />
            )}
          </button>
          <span id="toernooi-modus-tooltip-clubavond" className="sr-only">
            {t('toernooiModi.clubavond.tooltip')}
          </span>

          <button
            type="button"
            data-testid="subtab-clubcompetitie-btn"
            title={t('toernooiModi.clubcompetitie.tooltip')}
            aria-describedby="toernooi-modus-tooltip-clubcompetitie"
            onClick={() => setActiveSubTab('clubcompetitie')}
            className={`py-1 px-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeSubTab === 'clubcompetitie'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>{txt.modusClubcompetitie}</span>
          </button>
          <span id="toernooi-modus-tooltip-clubcompetitie" className="sr-only">
            {t('toernooiModi.clubcompetitie.tooltip')}
          </span>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {activeSubTab === 'training' && (
            <div
              data-testid="telmethode-schakelaar"
              className="inline-flex items-center gap-1.5"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 hidden sm:inline">
                {txt.telmethodeLabel}
              </span>
              <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  type="button"
                  data-testid="telmethode-matchpoints-btn"
                  title={t('toernooiTelling.parenMatchpoints')}
                  onClick={() => {
                    setScoringFormat('matchpoints');
                    setActiveSubTab('training');
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                    scoringFormat === 'matchpoints'
                      ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {txt.parenPct}
                </button>
                <button
                  type="button"
                  data-testid="telmethode-butler-btn"
                  title={t('toernooiTelling.butlerImp')}
                  onClick={() => {
                    setScoringFormat('butler');
                    setActiveSubTab('training');
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                    scoringFormat === 'butler'
                      ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {txt.butlerImp}
                </button>
                <button
                  type="button"
                  data-testid="telmethode-viertallen-btn"
                  title={t('toernooiTelling.viertallenImp')}
                  onClick={() => {
                    setScoringFormat('viertallen');
                    setActiveSubTab('training');
                  }}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                    scoringFormat === 'viertallen'
                      ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {txt.viertallenImp}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            data-testid={`toernooi-info-tooltip-btn-${activeSubTab}`}
            aria-label={`${txt.infoKnopAria} ${actieveModusInfo.label}`}
            title={actieveModusInfo.tooltip}
            onClick={() => {
              setActieveTooltipModus(
                activeSubTab === 'clubavond' || activeSubTab === 'clubcompetitie'
                  ? activeSubTab
                  : 'training'
              );
              setToonTooltipModal(true);
            }}
            className="w-7 h-7 rounded-lg text-[#1E5631] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-700/70 cursor-pointer inline-flex items-center justify-center font-bold transition-colors shrink-0"
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{txt.meerUitleg}</span>
          </button>

          {/* Verborgen toegankelijke tooltip-beschrijving voor screenreaders en static markup */}
          <div
            data-testid={`toernooi-uitgebreide-tooltip-tekst-${activeSubTab}`}
            className="sr-only"
          >
            {actieveModusInfo.tooltip}
          </div>
        </div>
      </div>
      )}

      {/* Uitgebreide modal dialog */}
      {toonTooltipModal && (
        <div
          data-testid="toernooi-uitgebreide-tooltip-modal"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {getModusInfo(actieveTooltipModus).label} — {txt.meerUitleg}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setToonTooltipModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer"
                aria-label={txt.sluitenBtn}
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {getModusInfo(actieveTooltipModus).tooltip}
            </p>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setToonTooltipModal(false)}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                {txt.sluitenBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'training' ? (
        <div className="space-y-3">
          {activeTournament ? (
            <TournamentTraining
              key={activeTournament.id}
              tournament={activeTournament}
              initialBoardCount={initialBoardCount}
              scoringFormat={scoringFormat}
              onScoringFormatChange={setScoringFormat}
              hideTopScoringBar={true}
              onOpenAtGameTable={onOpenAtGameTable ?? onOpenAtBoardTable}
              onOpenAtBoardTable={onOpenAtBoardTable}
              onReplayBoardInAnalysetafel={onReplayBoardInAnalysetafel}
              onCloseTournament={handleSluitToernooi}
              standing={standing}
              onStandingChange={onStandingChange}
              spelerPaarNummer={
                effectiveAlleenZuid ? undefined : (standing?.spelerPaarNummer ?? sessionPaarNummer)
              }
              alleenZuid={effectiveAlleenZuid}
              onAlleenZuidChange={handleAlleenZuidChange}
              activeBoardIndex={activeBoardIndex}
              onActiveBoardChange={onActiveBoardChange}
              initialBoardTab={initialBoardTab}
            />
          ) : (
            <div
              data-testid="toernooi-lege-staat"
              className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3.5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {txt.geenActiefToernooi}
                  </h2>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {txt.geenActiefSubtitel}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <label
                    data-testid="toernooi-alleen-zuid-label"
                    title={txt.alleenZuidToelichting}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <input
                      type="checkbox"
                      data-testid="toernooi-alleen-zuid-toggle"
                      checked={effectiveAlleenZuid}
                      onChange={(e) => handleAlleenZuidChange(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-[#1E5631] focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                    />
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {txt.alleenZuidOptie}
                    </span>
                  </label>

                  <button
                    type="button"
                    data-testid="btn-laad-toernooibestand"
                    onClick={() => bestandInputRef.current?.click()}
                    className="px-4 py-2 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span>{txt.laadBestandBtn}</span>
                  </button>
                </div>
              </div>

              {importFout && (
                <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>{importFout}</span>
                </div>
              )}

              {/* Gebundelde Voorbeeldtoernooien & Clubzittingen uit public/data/tournaments/ */}
              <SampleTournamentsList
                entries={effectiveSampleSets}
                isLoadingManifest={isLoadingSampleManifest}
                loadingEntryId={loadingSampleId}
                onSelectEntry={handleStartSampleSet}
              />
            </div>
          )}
        </div>
      ) : activeSubTab === 'clubavond' ? (
        <ClubavondReplayPanel
          key={activeClubzittingTournament?.id ?? 'clubzitting-leeg'}
          tournament={activeClubzittingTournament}
          standing={effectiveClubzittingStanding}
          importFout={clubzittingImportFout}
          selectedLijn={actieveClubavondLijn}
          onSelectLijn={handleSelectClubavondLijn}
          selectedPaarId={actiefClubavondPaarId}
          onSelectPaarId={handleSelectClubavondPaarId}
          onTriggerBestandLaden={() => clubzittingBestandInputRef.current?.click()}
          onSluitToernooi={handleSluitClubzitting}
          onSpeelBord={(board, ctx) => {
            if (onSpeelClubavondBordAanTafel) {
              onSpeelClubavondBordAanTafel(board, ctx);
            } else {
              (onOpenAtGameTable ?? onOpenAtBoardTable)?.(board, ctx.boardIndex);
            }
          }}
          onReplayBoardInAnalysetafel={onReplayBoardInAnalysetafel}
          onReplayClubavondBordInAnalysetafel={onReplayClubavondBordInAnalysetafel}
          sampleSets={effectiveSampleSets}
          isLoadingSampleSets={isLoadingSampleManifest}
          loadingSampleId={loadingSampleId}
          onSelectSampleSet={handleStartSampleSet}
        />
      ) : activeSubTab === 'clubcompetitie' ? (
        <ClubCompetitieView
          clubState={clubState}
          onClubStateChange={onClubStateChange}
          laatstGespeeldBordNummer={laatstGespeeldClubBordNummer}
          onSpeelClubBordAanTafel={onSpeelClubBordAanTafel}
          onReplayClubBordInAnalysetafel={onReplayClubBordInAnalysetafel ?? onReplayBoardInAnalysetafel}
        />
      ) : activeSubTab === 'online' ? (
        <OnlineTournamentsView
          refreshKey={onlineTournamentsRefreshKey}
          tdSession={tdSession}
          onTdLoginSuccess={onTdLoginSuccess}
          onTdLogout={onTdLogout}
          onOpenTdForTournament={onOpenOnlineTd}
          onGoToPlayerTable={onGoToPlayerTable ? () => onGoToPlayerTable() : undefined}
          onLaunchTournamentTable={onLaunchTournamentTable}
        />
      ) : (
        <div
          data-testid="simulator-verhuisd-melding"
          className="p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
        >
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
            <Sliders className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{t('tdDashboard.loopschemaVerhuisdTitel')}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {t('tdDashboard.loopschemaVerhuisdUitleg')}
          </p>
          {onOpenTdDashboard && (
            <button
              type="button"
              data-testid="open-td-vanuit-toernooi-btn"
              onClick={onOpenTdDashboard}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
            >
              {t('tdDashboard.openTdSchermKnop')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
