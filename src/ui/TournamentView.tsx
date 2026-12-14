import { useState, useMemo, useRef, useEffect, type ReactElement, type ChangeEvent } from 'react';
import { genereerMitchellSchema } from '../engine/pair-movements';
import { genereerHowellSchema } from '../engine/howell-movements';
import { genereerMultiplexNbb93Schema } from '../engine/multiplex-nbb93-movements';
import { verwerkParenToernooi } from '../engine/pair-tournament-orchestration';
import { berekenParenEindstand } from '../engine/pair-scoring';
import type { SpelResultaat } from '../types/pair-scoring';
import type { RondeInvoerUitslag } from '../types/pair-tournament-orchestration';
import {
  Trophy,
  Users,
  Layers,
  BookOpen,
  Sliders,
  Upload,
  Download,
  AlertCircle,
  FileUp,
  CheckCircle2,
  CalendarClock,
  Info,
} from 'lucide-react';
import { TournamentTraining } from './components/TournamentTraining';
import { ClubCompetitieView } from './components/ClubCompetitieView';
import { ClubavondReplayPanel } from './components/ClubavondReplayPanel';
import { SampleTournamentsList } from './components/SampleTournamentsList';
import type { ClubCompetitieState } from '../engine/tournament/clubChampionship';
import type { ClubavondSpeelContext } from '../engine/tournament/clubavondReplay';
import {
  loadSampleTournamentsManifest,
  loadSampleTournamentSet,
  type SampleTournamentManifestEntry,
} from '../engine/competition/sampleTournamentsLoader';
import type { ToernooiSubTab } from '../utils/navigationHistory';
import { userPreferencesStore } from '../stores/userPreferencesStore';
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
import {
  converteerStandaardBewegingNaarLoopschema,
  genereerPaarLoopbriefje,
  parseLoopschema,
  exporteerLoopschemaNaarJson,
  exporteerLoopschemaNaarNbbTekst,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';
import type { RollingTournamentStanding } from '../engine/tournament/rollingScore';
import { kiesWillekeurigPaarNummer } from '../engine/tournament/multiplexClubRotation';
import { useTranslation } from '../i18n';

const TOERNOOI_VIEW_TEKSTEN = {
  nl: {
    modusHistorisch: 'Historische Toernooien',
    modusClubavond: 'Clubzitting',
    modusClubcompetitie: 'Competitie',
    modusSimulator: 'Competitie Simulator',
    devBadge: 'Dev',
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
    modusSimulator: 'Competition Simulator',
    devBadge: 'Dev',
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
    modusSimulator: 'Simulateur de compétition',
    devBadge: 'Dev',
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
}

export function TournamentView({
  tournament,
  initialBoardCount,
  initialSubTab = 'training',
  onSubTabChange,
  isDeveloper: isDeveloperProp,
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
  importedLoopschema = null,
  initialSelectedPaar = 1,
  onImportLoopschema,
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
}: TournamentViewProps = {}): ReactElement {
  const { taal, t } = useTranslation();
  const txt = TOERNOOI_VIEW_TEKSTEN[taal] ?? TOERNOOI_VIEW_TEKSTEN.nl;
  const formatRichtingLabel = (richting: string) =>
    richting === 'NZ'
      ? t('speeltafel.paarNZ')
      : richting === 'OW'
        ? t('speeltafel.paarOW')
        : richting;

  const [storePrefs, setStorePrefs] = useState(() => userPreferencesStore.haalVoorkeurenOp());
  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      setStorePrefs(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const isDeveloperRol =
    isDeveloperProp ??
    (storePrefs.inspectieModus === 'developer' || storePrefs.analyseModus === 'developer');

  const [activeSubTab, setActiveSubTabState] = useState<ToernooiSubTab>(
    importedLoopschema ? 'simulator' : initialSubTab
  );
  useEffect(() => {
    if (!importedLoopschema) {
      setActiveSubTabState(initialSubTab);
    }
  }, [initialSubTab, importedLoopschema]);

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
  const [bewegingType, setBewegingType] = useState<
    'mitchell' | 'howell' | 'multiplex-nbb-93' | 'geimporteerd'
  >(importedLoopschema ? 'geimporteerd' : 'howell');
  const [aantalTafels, setAantalTafels] = useState<number>(3);
  const [spellenPerGroep, setSpellenPerGroep] = useState<number>(
    importedLoopschema?.spellenPerRonde ?? 4
  );
  const [customLoopschema, setCustomLoopschema] = useState<LoopschemaData | null>(
    importedLoopschema
  );
  const [selectedPaar, setSelectedPaar] = useState<number>(initialSelectedPaar);
  const [loopschemaTekst, setLoopschemaTekst] = useState<string>('');
  const [loopschemaFout, setLoopschemaFout] = useState<string | null>(null);
  const [toonLoopschemaInvoer, setToonLoopschemaInvoer] = useState<boolean>(false);

  const actiefGeimporteerdSchema = importedLoopschema ?? customLoopschema;

  const formatSpelGroepLabel = (
    spelSetNummer: number,
    serieLetter?: string
  ) => {
    const groepCode = serieLetter || String.fromCharCode(64 + spelSetNummer);
    const startSpel = (spelSetNummer - 1) * spellenPerGroep + 1;
    const eindSpel = spelSetNummer * spellenPerGroep;
    return t('toernooiSimulator.groepLabel', {
      code: groepCode,
      start: startSpel,
      eind: eindSpel,
    });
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

  const [rrsBevestiging, setRrsBevestiging] = useState<{
    titel: string;
    numBoards: number;
    tellingLabel: string;
  } | null>(null);

  const handleSluitToernooi = () => {
    setLoadedTournament(null);
    if (tournament) {
      setClosedPropTournamentId(tournament.id);
    }
    setSessionPaarNummer(undefined);
    setImportFout(null);
    setRrsBevestiging(null);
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
        if (res.formaat === 'rrs') {
          setRrsBevestiging({
            titel: res.tournament.title,
            numBoards: res.tournament.boards.length,
            tellingLabel:
              res.tournament.scoringType === 'imp' ? txt.viertallenImp : txt.parenPct,
          });
        } else {
          setRrsBevestiging(null);
        }
        setSessionPaarNummer(effectiveAlleenZuid ? undefined : kiesWillekeurigPaarNummer());
        setLoadedTournament(res.tournament);
        setScoringFormat(bepaalStandaardTelmethode(res.tournament));
        onLoadTournament?.(res.tournament);
        setActiveSubTab('training');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t('toernooiSimulator.voorbeeldLadenFout');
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
      if (res.formaat === 'rrs') {
        setRrsBevestiging({
          titel: res.tournament.title,
          numBoards: res.tournament.boards.length,
          tellingLabel: res.tournament.scoringType === 'imp' ? txt.viertallenImp : txt.parenPct,
        });
      } else {
        setRrsBevestiging(null);
      }
      setSessionPaarNummer(effectiveAlleenZuid ? undefined : kiesWillekeurigPaarNummer());
      setLoadedTournament(res.tournament);
      setScoringFormat(bepaalStandaardTelmethode(res.tournament));
      onLoadTournament?.(res.tournament);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : t('pbnModal.foutBestandLezen')
      );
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
        err instanceof Error ? err.message : t('pbnModal.foutBestandLezen')
      );
    }
  };

  // Actief LoopschemaData object (geïmporteerd of geconverteerd standaardschema)
  const actiefLoopschema = useMemo<LoopschemaData>(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema;
    }
    const stdType = bewegingType === 'geimporteerd' ? 'howell' : bewegingType;
    return converteerStandaardBewegingNaarLoopschema(stdType, aantalTafels, spellenPerGroep);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels, spellenPerGroep]);

  // Persoonlijk loopbriefje voor het geselecteerde paar
  const paarLoopbriefje = useMemo(() => {
    return genereerPaarLoopbriefje(actiefLoopschema, selectedPaar);
  }, [actiefLoopschema, selectedPaar]);

  // Gegenereerd bewegingsschema ophalen voor standaard-orkestrator
  const schema = useMemo(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema.ronden.map((r) => ({
        rondeNummer: r.rondeNummer,
        tafels: r.tafels.map((t) => ({
          tafelNummer: t.tafelNummer,
          nsPaar: t.nsPaar ?? undefined,
          ewPaar: t.ewPaar ?? undefined,
          spelSetNummer: t.spelSetNummer ?? undefined,
          serieLetter: t.serieLetter as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | undefined,
          spellenLabel: t.spellenLabel,
          isDoorgeeftafel: t.isDoorgeeftafel,
        })),
      }));
    }
    if (bewegingType === 'mitchell') return genereerMitchellSchema(aantalTafels);
    if (bewegingType === 'howell') return genereerHowellSchema(aantalTafels);
    return genereerMultiplexNbb93Schema(aantalTafels * 2);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels]);

  // Voorbeeldscores genereren over alle rondes en tafels om de eindstand live te demonstreren
  const uitslagen = useMemo<RondeInvoerUitslag[]>(() => {
    const list: RondeInvoerUitslag[] = [];
    const voorbeeldScores = [420, 140, -50, 400, 110, -100, 450, 170, -110, 150];
    let scoreIdx = 0;

    for (const ronde of schema) {
      for (const tafel of ronde.tafels) {
        if (tafel.isDoorgeeftafel || tafel.nsPaar === undefined || tafel.ewPaar === undefined) {
          continue;
        }
        list.push({
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          scoreNs: voorbeeldScores[scoreIdx % voorbeeldScores.length],
        });
        scoreIdx++;
      }
    }
    return list;
  }, [schema]);

  // Bereken de definitieve eindstand via onze end-to-end paren-orkestrator (of rechtstreeks via Law 78A voor aangepaste loopschema's)
  const eindstand = useMemo(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      const spelResultaten: SpelResultaat[] = [];
      let scoreIdx = 0;
      const voorbeeldScores = [420, 140, -50, 400, 110, -100, 450, 170, -110, 150];
      for (const ronde of actiefGeimporteerdSchema.ronden) {
        for (const tafel of ronde.tafels) {
          if (
            tafel.isDoorgeeftafel ||
            tafel.nsPaar === null ||
            tafel.ewPaar === null
          ) {
            continue;
          }
          spelResultaten.push({
            spelNummer: tafel.spelSetNummer ?? ronde.rondeNummer,
            tafelNummer: tafel.tafelNummer,
            nsPaar: tafel.nsPaar,
            owPaar:
              actiefGeimporteerdSchema.type === 'mitchell'
                ? actiefGeimporteerdSchema.aantalTafels + tafel.ewPaar
                : tafel.ewPaar,
            scoreNs: voorbeeldScores[scoreIdx % voorbeeldScores.length],
          });
          scoreIdx++;
        }
      }
      return spelResultaten.length > 0 ? berekenParenEindstand(spelResultaten) : [];
    }

    const stdType = bewegingType === 'geimporteerd' ? 'howell' : bewegingType;
    return verwerkParenToernooi({
      bewegingType: stdType,
      aantalTafels,
      uitslagenPerRonde: uitslagen,
    });
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels, uitslagen]);

  const handleLaadLoopschemaTekst = () => {
    setLoopschemaFout(null);
    try {
      const geparseerd = parseLoopschema(loopschemaTekst);
      setCustomLoopschema(geparseerd);
      setBewegingType('geimporteerd');
      setSpellenPerGroep(geparseerd.spellenPerRonde);
      setSelectedPaar(1);
      setToonLoopschemaInvoer(false);
      onImportLoopschema?.(geparseerd);
    } catch (err) {
      setLoopschemaFout(
        err instanceof Error ? err.message : t('pbnModal.foutLoopschema')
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

      {/* Compacte bovenbalk: 3 duidelijke modi + contextuele telmethode op één rustige regel */}
      <div
        data-testid="toernooi-compacte-bovenbalk"
        className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-xl shadow-xs"
      >
        <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
          <button
            type="button"
            data-testid="subtab-historisch-btn"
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

          <button
            type="button"
            data-testid="subtab-clubavond-btn"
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

          <button
            type="button"
            data-testid="subtab-clubcompetitie-btn"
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

          {isDeveloperRol && (
            <button
              type="button"
              data-testid="subtab-simulator-dev-btn"
              onClick={() => setActiveSubTab('simulator')}
              className={`py-1 px-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                activeSubTab === 'simulator'
                  ? 'bg-[#1E5631] dark:bg-slate-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>{txt.modusSimulator}</span>
              <span className="text-[10px] font-mono uppercase px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                {txt.devBadge}
              </span>
            </button>
          )}
        </div>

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
                    ? 'bg-emerald-700 text-white shadow-xs'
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
                    ? 'bg-indigo-700 text-white shadow-xs'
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
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {txt.viertallenImp}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Contextuele Uitleg & Info-tooltip (NL / EN / FR) */}
      <div
        data-testid="toernooi-modus-uitleg-balk"
        className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300 shadow-2xs"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-slate-700 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-slate-100 mr-1.5">
              {actieveModusInfo.label}:
            </strong>
            <span data-testid="toernooi-modus-korte-uitleg">
              {actieveModusInfo.korteUitleg}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
            className="px-2.5 py-1 rounded-lg text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-300/70 dark:border-emerald-700/70 cursor-pointer inline-flex items-center gap-1.5 font-bold transition-colors"
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{txt.meerUitleg}</span>
          </button>
        </div>

        {/* Verborgen toegankelijke tooltip-beschrijving voor screenreaders en static markup */}
        <div
          data-testid={`toernooi-uitgebreide-tooltip-tekst-${activeSubTab}`}
          className="sr-only"
        >
          {actieveModusInfo.tooltip}
        </div>
      </div>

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
          {rrsBevestiging && (
            <div
              data-testid="rrs-import-bevestiging"
              className="p-2.5 bg-purple-50 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800 rounded-xl text-xs text-purple-900 dark:text-purple-200 flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>
                  {txt.toernooiGeladen} <strong>{rrsBevestiging.titel}</strong> ({rrsBevestiging.numBoards} {txt.spellen}) · {txt.telling} <strong className="px-1.5 py-0.5 rounded bg-purple-200/60 dark:bg-purple-900/60">{rrsBevestiging.tellingLabel}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRrsBevestiging(null)}
                className="text-purple-500 hover:text-purple-700 dark:hover:text-purple-300 font-bold px-2 py-0.5 cursor-pointer text-sm"
                title={txt.sluitMelding}
              >
                ✕
              </button>
            </div>
          )}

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
            />
          ) : (
            <div
              data-testid="toernooi-lege-staat"
              className="p-6 sm:p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs text-center space-y-6"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Trophy className="w-7 h-7" />
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {txt.geenActiefToernooi}
                </h2>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {txt.geenActiefSubtitel}
                </p>
              </div>

              {/* Onopvallende keuze om alleen Zuid te spelen */}
              <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                <label
                  data-testid="toernooi-alleen-zuid-label"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <input
                    type="checkbox"
                    data-testid="toernooi-alleen-zuid-toggle"
                    checked={effectiveAlleenZuid}
                    onChange={(e) => handleAlleenZuidChange(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {txt.alleenZuidOptie}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    ({txt.alleenZuidToelichting})
                  </span>
                </label>
              </div>

              {importFout && (
                <div className="max-w-md mx-auto p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-800 dark:text-red-200 flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>{importFout}</span>
                </div>
              )}

              {/* Duidelijke hoofdactie */}
              <div className="flex justify-center">
                <button
                  type="button"
                  data-testid="btn-laad-toernooibestand"
                  onClick={() => bestandInputRef.current?.click()}
                  className="px-5 py-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
                >
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>{txt.laadBestandBtn}</span>
                </button>
              </div>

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
      ) : (
        <div className="space-y-6">
          {/* Header & Schermtitel */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {bewegingType === 'geimporteerd' && actiefGeimporteerdSchema
                    ? t('toernooiSimulator.geimporteerdLoopschemaTitel', { naam: actiefGeimporteerdSchema.naam })
                    : t('toernooiSimulator.simulatorTitel')}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('toernooiSimulator.simulatorSubtitel')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {t('toernooiSimulator.spellenPerGroep')}
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                {[2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpellenPerGroep(s)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      spellenPerGroep === s
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Keuzepaneel voor toernooivorm + Loopschema-Importer */}
          <div
            data-testid="loopschema-importer-paneel"
            className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('toernooiSimulator.bewegingsschema')}
                </span>
                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setBewegingType('howell');
                      setAantalTafels(3);
                    }}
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
                    onClick={() => {
                      setBewegingType('mitchell');
                      setAantalTafels(3);
                    }}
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
                    onClick={() => {
                      setBewegingType('multiplex-nbb-93');
                      setAantalTafels(4);
                    }}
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
                      onClick={() => setBewegingType('geimporteerd')}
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
                        onClick={() => setAantalTafels(n)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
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

          {/* Persoonlijk Loopbriefje per Paar */}
          <div
            data-testid="paar-loopbriefje-sectie"
            className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t('toernooiSimulator.loopbriefjeVoorPaar', { paar: selectedPaar })}
                  {actiefLoopschema.lijn ? t('toernooiSimulator.lijnSuffix', { lijn: actiefLoopschema.lijn }) : ''}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
                  {t('toernooiSimulator.kiesJouwPaar')}
                </span>
                {Array.from({ length: actiefLoopschema.aantalParen }, (_, i) => i + 1).map((pNr) => (
                  <button
                    key={pNr}
                    type="button"
                    data-testid={`select-paar-${pNr}`}
                    onClick={() => setSelectedPaar(pNr)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
              {paarLoopbriefje.map((regel) => {
                const richtingLabel = formatRichtingLabel(regel.richting);
                return (
                  <div
                    key={regel.rondeNummer}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 flex flex-col justify-between gap-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                      <span>{t('toernooiSimulator.rondeNummer', { nr: regel.rondeNummer })}</span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-400">
                        {regel.tafelNummer !== null
                          ? t('toernooiSimulator.tafelEnRichting', { tafel: regel.tafelNummer, richting: richtingLabel })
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
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      {regel.spellenLabel}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1 text-[11px] text-slate-400 font-mono">
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {t('toernooiSimulator.exportSamenvatting', {
                  bytes: exporteerLoopschemaNaarJson(actiefLoopschema).length,
                  regels: exporteerLoopschemaNaarNbbTekst(actiefLoopschema).split('\n').length - 1,
                })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Ronde-indeling / Bewegingsschema */}
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t('toernooiSimulator.tafelschemaTitel')}</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {t('toernooiSimulator.rondenEnTafels', {
                    ronden: schema.length,
                    tafels: schema[0]?.tafels.length ?? 0,
                  })}
                </span>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {schema.map((ronde) => (
                  <div
                    key={ronde.rondeNummer}
                    className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 space-y-2 text-xs"
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      {t('toernooiSimulator.rondeNummer', { nr: ronde.rondeNummer })}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ronde.tafels.map((tafel) => (
                        <div
                          key={tafel.tafelNummer}
                          className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                        >
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {t('toernooiSimulator.tafelPrefix', { nr: tafel.tafelNummer })}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-300">
                            {tafel.isDoorgeeftafel ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                {t('toernooiSimulator.doorgeeftafel')}
                              </span>
                            ) : (
                              <>
                                {t('toernooiSimulator.tafelWedstrijd', {
                                  ns: tafel.nsPaar ?? '-',
                                  ew: tafel.ewPaar ?? '-',
                                  groep: formatSpelGroepLabel(tafel.spelSetNummer ?? 1, tafel.serieLetter),
                                })}
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* WBF Law 78A Eindstand met Matchpoints & Percentages */}
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>{t('toernooiSimulator.eindstandTitel')}</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {t('toernooiSimulator.aantalDeelnemers', { count: eindstand.length })}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-medium">
                      <th className="py-2 px-2">{t('toernooiSimulator.kolomRang')}</th>
                      <th className="py-2 px-2">{t('toernooiSimulator.kolomPaar')}</th>
                      <th className="py-2 px-2 text-right">{t('toernooiSimulator.kolomBehaaldeMp')}</th>
                      <th className="py-2 px-2 text-right">{t('toernooiSimulator.kolomMaxMp')}</th>
                      <th className="py-2 px-2 text-right font-semibold">{t('toernooiSimulator.kolomPercentage')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-slate-800 dark:text-slate-200">
                    {eindstand.map((stand) => (
                      <tr
                        key={stand.paarNummer}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                          stand.ranglijstPositie === 1 ? 'bg-amber-50/40 dark:bg-amber-950/30 font-semibold' : ''
                        }`}
                      >
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] ${
                              stand.ranglijstPositie === 1
                                ? 'bg-amber-400 text-slate-900 font-bold'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {stand.ranglijstPositie}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-sans flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{t('toernooiSimulator.paarNummer', { nr: stand.paarNummer })}</span>
                        </td>
                        <td className="py-2 px-2 text-right">{stand.totaalMatchpoints}</td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          {stand.maxMatchpoints}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-slate-100">
                          {stand.percentage.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
