import { useState, useMemo, useRef, useEffect, type ReactElement, type ChangeEvent } from 'react';
import {
  Trophy,
  Sliders,
  Download,
  Upload,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUpCircle,
  ArrowDownCircle,
  CheckCircle2,
  Lock,
  Sparkles,
  Users,
  Eye,
  Info,
} from 'lucide-react';
import {
  type ClubCompetitieConfig,
  type ClubCompetitieState,
  type ClubZittingBord,
  type LijnLetter,
  type AantalLijnenOptie,
  type ZittingenPerRondeOptie,
  type SpellenPerZittingOptie,
  type PromotieDegradatieOptie,
  laadClubCompetitieState,
  maakNieuwClubSeizoen,
  slaClubCompetitieStateOp,
  startVolgendeClubZitting,
  promoveerEnStartVolgendeRonde,
  berekenLijnStand,
  berekenPromotieDegradatieOverzicht,
  bepaalLaatstGespeeldBordIndex,
  bepaalInitieelClubBordIndex,
  sorteerClubTafelsOpPctNz,
  exporteerClubCompetitieJson,
  importeerClubCompetitieJson,
  clubBordNaarHistoricalBoard,
  normaliseerClubContractKort,
  haalActiefSpelerBiedSysteem,
  haalClubSysteemNaam,
} from '../../engine/tournament/clubChampionship';
import { getStoredPreferences } from '../../utils/playerPreferences';
import {
  formatSpelerLijnTekst,
  formatSpelerPaarTekst,
} from '../../engine/tournament/multiplexClubRotation';
import {
  formatRrsContractVoorTaal,
  type HistoricalBoard,
} from '../../engine/tournament/historicalTournament';
import { useTranslation } from '../../i18n';
import { formatEngineFoutVoorTaal } from '../../i18n/errorFormatter';
import { formatHonneur } from '../../i18n/bridgeFormat';

const CLUB_TEKSTEN = {
  nl: {
    titel: 'Clubcompetitie',
    rondeLabel: (r: number) => `Competitieronde ${r}`,
    lijnLabel: (l: LijnLetter) => `${l}-lijn`,
    zittingVoortgang: (z: number, totZ: number, b: number, totB: number) =>
      `Zitting ${z} / ${totZ} · Spel ${b} / ${totB}`,
    positieSamenvatting: (rang: number, pct: string) => `#${rang} van 12 · ${pct}%`,
    beheerBtn: 'Beheer',
    nieuwSeizoenBtn: 'Nieuw Seizoen instellen',
    exportBtn: 'Exporteer Stand (.json)',
    importBtn: 'Importeer Stand',
    seizoenConfigTitel: 'Nieuw Clubcompetitie-seizoen instellen',
    aantalLijnenLabel: 'Aantal lijnen (12 paren per lijn):',
    lijnenOptieTekst: (n: number, startLijn: string) =>
      `${n} lijnen (A t/m ${startLijn} · start in ${startLijn}-lijn)`,
    zittingenPerRondeLabel: 'Zittingen per competitieronde:',
    zittingenUnit: 'zittingen',
    spellenPerZittingLabel: 'Spellen per zitting (ronden van 4):',
    spellenUnit: 'spellen',
    promotiePlekkenLabel: 'Promotie-/degradatieplekken per lijn:',
    parenUnit: 'paren',
    startNieuwSeizoenBtn: 'Start Nieuw Seizoen',
    annulerenBtn: 'Annuleren',
    bordPrefix: 'Bord',
    vorigBord: 'Vorig bord',
    volgendBord: 'Volgend bord',
    gespeeld: 'Gespeeld',
    open: 'Open',
    speelAanSpeeltafel: 'Speel aan Speeltafel',
    speelVolgendBord: (bordNr: number) => `Volgend spel spelen (Bord ${bordNr})`,
    speelOpnieuw: 'Speel opnieuw',
    bekijkFrequentiestaatBord: (bordNr: number) =>
      `Bekijk frequentiestaat van Bord ${bordNr}`,
    naspelenAnalysetafel: 'Naspelen in Analysetafel',
    tegenstanderLabel: 'Tegen:',
    jouwSysteemLabel: 'Jouw systeem:',
    systeemkaartTooltipPrefix: 'Systeemkaart:',
    jouwResultaatLabel: 'Jouw resultaat:',
    ddsParLabel: 'DDS Par:',
    frequentiestaatTitel: (lijn: LijnLetter, bord: number) =>
      `Frequentiestaat van de 6 tafels (${lijn}-lijn · Bord ${bord})`,
    afgeschermdTitel: 'Frequentiestaat van de 6 tafels afgeschermd',
    afgeschermdUitleg:
      'Speel dit bord eerst aan de Speeltafel om de resultaten en systeemkaarten van de alle 6 tafels in jouw lijn te ontgrendelen.',
    kolomTafel: 'Tafel',
    kolomNzPaar: 'NZ-Paar',
    kolomOwPaar: 'OW-Paar',
    kolomContract: 'Contract',
    kolomLeider: 'Leider',
    kolomUitkomst: 'Uitkomst',
    kolomSlagen: 'Slagen',
    kolomScoreNs: 'Score NZ',
    kolomPctNs: '% NZ',
    kolomPctOw: '% OW',
    kolomLijn: 'Lijn',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Jouw %',
    lijnNzKort: 'NZ',
    lijnOwKort: 'OW',
    zittingSpellenOverzichtTitel: 'Speloverzicht van deze zitting',
    jijEnPartner: 'Jij & Partner',
    standenTitel: 'Standenoverzicht per Lijn',
    kolomRang: '#',
    kolomPaar: 'Paar',
    kolomSysteem: 'Systeemkaart',
    kolomGemiddelde: 'Gemiddelde %',
    zonePromotie: 'Promotie',
    zoneDegradatie: 'Degradatie',
    zoneHandhaving: 'Handhaving',
    zittingVoltooidTitel: (z: number, totZ: number) =>
      `Zitting ${z} van ${totZ} voltooid!`,
    startVolgendeZittingBtn: (volgendeZ: number, totZ: number) =>
      `Start volgende zitting (Zitting ${volgendeZ} / ${totZ})`,
    rondeVoltooidTitel: (r: number) =>
      `Afronding Competitieronde ${r} — Promotie & Degradatie`,
    spelerPromotieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Gefeliciteerd! Met plaats #${rang} (${pct}%) in de ${oud}-lijn promoveer je naar de ${nieuw}-lijn!`,
    spelerDegradatieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Met plaats #${rang} (${pct}%) in de ${oud}-lijn degradeer je naar de ${nieuw}-lijn.`,
    spelerHandhavingTekst: (lijn: LijnLetter, rang: number, pct: string) =>
      `Met plaats #${rang} (${pct}%) handhaaf je je in de ${lijn}-lijn.`,
    promoveertNaar: (lijn: LijnLetter) => `Promoveert uit ${lijn}-lijn`,
    degradeertUit: (lijn: LijnLetter) => `Degradeert uit ${lijn}-lijn`,
    geenPromotieHoogste: 'Hoogste lijn (geen promotie)',
    geenDegradatieLaagste: 'Laagste lijn (geen degradatie)',
    startVolgendeRondeBtn: 'Start volgende competitieronde',
    importSucces: 'Clubcompetitie-stand succesvol geïmporteerd en opgeslagen.',
    importFout: 'Kon het JSON-bestand niet importeren.',
    historieTitel: 'Eerdere Competitieronden',
    tabBordEnFrequentiestaat: 'Bord & Frequentiestaat',
    tabMijnZitting: 'Mijn Zitting',
    tabStandenPerLijn: 'Standen per Lijn',
    zittingKolomPrefix: (z: number) => `Z${z}`,
    windMap: { N: 'N', E: 'O', S: 'Z', W: 'W' } as const,
    geverLabel: 'Gever:',
    kwetsbaarMap: {
      None: 'Niemand',
      NS: 'NZ',
      EW: 'OW',
      All: 'Allen',
    } as const,
  },
  en: {
    titel: 'Club Championship',
    rondeLabel: (r: number) => `Championship Round ${r}`,
    lijnLabel: (l: LijnLetter) => `Division ${l}`,
    zittingVoortgang: (z: number, totZ: number, b: number, totB: number) =>
      `Session ${z} / ${totZ} · Board ${b} / ${totB}`,
    positieSamenvatting: (rang: number, pct: string) => `#${rang} of 12 · ${pct}%`,
    beheerBtn: 'Manage',
    nieuwSeizoenBtn: 'Configure New Season',
    exportBtn: 'Export Standings (.json)',
    importBtn: 'Import Standings',
    seizoenConfigTitel: 'Configure New Club Championship Season',
    aantalLijnenLabel: 'Number of divisions (12 pairs per division):',
    lijnenOptieTekst: (n: number, startLijn: string) =>
      `${n} divisions (A to ${startLijn} · start in Division ${startLijn})`,
    zittingenPerRondeLabel: 'Sessions per championship round:',
    zittingenUnit: 'sessions',
    spellenPerZittingLabel: 'Boards per session (rounds of 4):',
    spellenUnit: 'boards',
    promotiePlekkenLabel: 'Promotion/relegation spots per division:',
    parenUnit: 'pairs',
    startNieuwSeizoenBtn: 'Start New Season',
    annulerenBtn: 'Cancel',
    bordPrefix: 'Board',
    vorigBord: 'Previous board',
    volgendBord: 'Next board',
    gespeeld: 'Played',
    open: 'Open',
    speelAanSpeeltafel: 'Play at Table',
    speelVolgendBord: (bordNr: number) => `Play Next Board (Board ${bordNr})`,
    speelOpnieuw: 'Play Again',
    bekijkFrequentiestaatBord: (bordNr: number) =>
      `View Frequency Sheet for Board ${bordNr}`,
    naspelenAnalysetafel: 'Replay at Analysis Table',
    tegenstanderLabel: 'Vs:',
    jouwSysteemLabel: 'Your system:',
    systeemkaartTooltipPrefix: 'System card:',
    jouwResultaatLabel: 'Your result:',
    ddsParLabel: 'DDS Par:',
    frequentiestaatTitel: (lijn: LijnLetter, bord: number) =>
      `Frequency Sheet of the 6 Tables (Division ${lijn} · Board ${bord})`,
    afgeschermdTitel: '6-Table Frequency Sheet Locked',
    afgeschermdUitleg:
      'Play this board at the Play Table first to unlock the results and system cards of all 6 tables in your division.',
    kolomTafel: 'Table',
    kolomNzPaar: 'NS Pair',
    kolomOwPaar: 'EW Pair',
    kolomContract: 'Contract',
    kolomLeider: 'Decl.',
    kolomUitkomst: 'Lead',
    kolomSlagen: 'Tricks',
    kolomScoreNs: 'Score NS',
    kolomPctNs: '% NS',
    kolomPctOw: '% EW',
    kolomLijn: 'Line',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Your %',
    lijnNzKort: 'NS',
    lijnOwKort: 'EW',
    zittingSpellenOverzichtTitel: 'Session Board Overview',
    jijEnPartner: 'You & Partner',
    standenTitel: 'Division Standings',
    kolomRang: '#',
    kolomPaar: 'Pair',
    kolomSysteem: 'System Card',
    kolomGemiddelde: 'Average %',
    zonePromotie: 'Promotion',
    zoneDegradatie: 'Relegation',
    zoneHandhaving: 'Stay',
    zittingVoltooidTitel: (z: number, totZ: number) =>
      `Session ${z} of ${totZ} completed!`,
    startVolgendeZittingBtn: (volgendeZ: number, totZ: number) =>
      `Start next session (Session ${volgendeZ} / ${totZ})`,
    rondeVoltooidTitel: (r: number) =>
      `Championship Round ${r} Complete — Promotion & Relegation`,
    spelerPromotieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Congratulations! Finishing #${rang} (${pct}%) in Division ${oud} promotes you to Division ${nieuw}!`,
    spelerDegradatieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Finishing #${rang} (${pct}%) in Division ${oud} relegates you to Division ${nieuw}.`,
    spelerHandhavingTekst: (lijn: LijnLetter, rang: number, pct: string) =>
      `Finishing #${rang} (${pct}%) keeps you in Division ${lijn}.`,
    promoveertNaar: (lijn: LijnLetter) => `Promoted from Division ${lijn}`,
    degradeertUit: (lijn: LijnLetter) => `Relegated from Division ${lijn}`,
    geenPromotieHoogste: 'Top division (no promotion)',
    geenDegradatieLaagste: 'Lowest division (no relegation)',
    startVolgendeRondeBtn: 'Start Next Championship Round',
    importSucces: 'Club championship standings imported and saved.',
    importFout: 'Could not import JSON file.',
    historieTitel: 'Previous Championship Rounds',
    tabBordEnFrequentiestaat: 'Board & Frequency Sheet',
    tabMijnZitting: 'My Session',
    tabStandenPerLijn: 'Division Standings',
    zittingKolomPrefix: (z: number) => `S${z}`,
    windMap: { N: 'N', E: 'E', S: 'S', W: 'W' } as const,
    geverLabel: 'Dealer:',
    kwetsbaarMap: {
      None: 'None',
      NS: 'NS',
      EW: 'EW',
      All: 'All',
    } as const,
  },
  fr: {
    titel: 'Championnat de Club',
    rondeLabel: (r: number) => `Tour de championnat ${r}`,
    lijnLabel: (l: LijnLetter) => `Division ${l}`,
    zittingVoortgang: (z: number, totZ: number, b: number, totB: number) =>
      `Séance ${z} / ${totZ} · Donne ${b} / ${totB}`,
    positieSamenvatting: (rang: number, pct: string) => `#${rang} sur 12 · ${pct}%`,
    beheerBtn: 'Gestion',
    nieuwSeizoenBtn: 'Configurer une nouvelle saison',
    exportBtn: 'Exporter le classement (.json)',
    importBtn: 'Importer le classement',
    seizoenConfigTitel: 'Configurer une nouvelle saison de Championnat de Club',
    aantalLijnenLabel: 'Nombre de divisions (12 paires par division) :',
    lijnenOptieTekst: (n: number, startLijn: string) =>
      `${n} divisions (A à ${startLijn} · départ en Division ${startLijn})`,
    zittingenPerRondeLabel: 'Séances par tour de championnat :',
    zittingenUnit: 'séances',
    spellenPerZittingLabel: 'Donnes par séance (tours de 4) :',
    spellenUnit: 'donnes',
    promotiePlekkenLabel: 'Places de promotion/relégation par division :',
    parenUnit: 'paires',
    startNieuwSeizoenBtn: 'Démarrer la nouvelle saison',
    annulerenBtn: 'Annuler',
    bordPrefix: 'Donne',
    vorigBord: 'Donne précédente',
    volgendBord: 'Donne suivante',
    gespeeld: 'Jouée',
    open: 'Ouverte',
    speelAanSpeeltafel: 'Jouer à la table',
    speelVolgendBord: (bordNr: number) => `Jouer la donne suivante (Donne ${bordNr})`,
    speelOpnieuw: 'Rejouer',
    bekijkFrequentiestaatBord: (bordNr: number) =>
      `Voir la feuille de fréquences (Donne ${bordNr})`,
    naspelenAnalysetafel: 'Rejouer sur la table d’analyse',
    tegenstanderLabel: 'Contre :',
    jouwSysteemLabel: 'Votre système :',
    systeemkaartTooltipPrefix: 'Feuille de conventions :',
    jouwResultaatLabel: 'Votre résultat :',
    ddsParLabel: 'Par DDS :',
    frequentiestaatTitel: (lijn: LijnLetter, bord: number) =>
      `Feuille de fréquences des 6 tables (Division ${lijn} · Donne ${bord})`,
    afgeschermdTitel: 'Feuille de fréquences des 6 tables masquée',
    afgeschermdUitleg:
      'Jouez d’abord cette donne à la table de jeu pour déverrouiller les résultats et feuilles de conventions des 6 tables de votre division.',
    kolomTafel: 'Table',
    kolomNzPaar: 'Paire NS',
    kolomOwPaar: 'Paire EO',
    kolomContract: 'Contrat',
    kolomLeider: 'Décl.',
    kolomUitkomst: 'Entame',
    kolomSlagen: 'Levées',
    kolomScoreNs: 'Score NS',
    kolomPctNs: '% NS',
    kolomPctOw: '% EO',
    kolomLijn: 'Ligne',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Votre %',
    lijnNzKort: 'NS',
    lijnOwKort: 'EO',
    zittingSpellenOverzichtTitel: 'Aperçu des donnes de cette séance',
    jijEnPartner: 'Vous & Partenaire',
    standenTitel: 'Classement par Division',
    kolomRang: '#',
    kolomPaar: 'Paire',
    kolomSysteem: 'Feuille de système',
    kolomGemiddelde: 'Moyenne %',
    zonePromotie: 'Promotion',
    zoneDegradatie: 'Relégation',
    zoneHandhaving: 'Maintien',
    zittingVoltooidTitel: (z: number, totZ: number) =>
      `Séance ${z} sur ${totZ} terminée !`,
    startVolgendeZittingBtn: (volgendeZ: number, totZ: number) =>
      `Démarrer la séance suivante (Séance ${volgendeZ} / ${totZ})`,
    rondeVoltooidTitel: (r: number) =>
      `Fin du Tour de championnat ${r} — Promotion & Relégation`,
    spelerPromotieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Félicitations ! Avec la place #${rang} (${pct}%) en Division ${oud}, vous montez en Division ${nieuw} !`,
    spelerDegradatieTekst: (oud: LijnLetter, nieuw: LijnLetter, rang: number, pct: string) =>
      `Avec la place #${rang} (${pct}%) en Division ${oud}, vous descendez en Division ${nieuw}.`,
    spelerHandhavingTekst: (lijn: LijnLetter, rang: number, pct: string) =>
      `Avec la place #${rang} (${pct}%), vous vous maintenez en Division ${lijn}.`,
    promoveertNaar: (lijn: LijnLetter) => `Promus de la Division ${lijn}`,
    degradeertUit: (lijn: LijnLetter) => `Relégués de la Division ${lijn}`,
    geenPromotieHoogste: 'Division supérieure (pas de promotion)',
    geenDegradatieLaagste: 'Division inférieure (pas de relégation)',
    startVolgendeRondeBtn: 'Démarrer le tour de championnat suivant',
    importSucces: 'Classement du championnat de club importé et sauvegardé.',
    importFout: 'Impossible d’importer le fichier JSON.',
    historieTitel: 'Tours de championnat précédents',
    tabBordEnFrequentiestaat: 'Donne & Feuille de fréquences',
    tabMijnZitting: 'Ma séance',
    tabStandenPerLijn: 'Classement par division',
    zittingKolomPrefix: (z: number) => `S${z}`,
    windMap: { N: 'N', E: 'E', S: 'S', W: 'O' } as const,
    geverLabel: 'Donneur :',
    kwetsbaarMap: {
      None: 'Personne',
      NS: 'NS',
      EW: 'EO',
      All: 'Tous',
    } as const,
  },
} as const;

function formatClubContractVoorTaal(
  rawContract: string | null | undefined,
  taal: 'nl' | 'en' | 'fr'
): string {
  if (!rawContract) return '—';
  const { contractKort } = normaliseerClubContractKort(rawContract);
  return formatRrsContractVoorTaal(contractKort, taal) || '—';
}

function formatLeadVoorTaal(lead: string | null | undefined, taal: 'nl' | 'en' | 'fr'): string {
  if (!lead) return '—';
  const sym = lead.slice(0, 1);
  const rangDeel = lead.slice(1);
  if (rangDeel === '10') return `${sym}10`;
  const rEn =
    rangDeel === 'H'
      ? 'K'
      : rangDeel === 'V'
        ? 'Q'
        : rangDeel === 'B'
          ? 'J'
          : rangDeel;
  return `${sym}${formatHonneur(rEn, taal)}`;
}

export interface ClubCompetitieViewProps {
  clubState?: ClubCompetitieState;
  onClubStateChange?: (state: ClubCompetitieState) => void;
  initialBordIndex?: number;
  laatstGespeeldBordNummer?: number;
  initialDetailTab?: 'bord' | 'zitting' | 'standen';
  onBack?: () => void;
  onStartBord?: (boardNumber: number) => void;
  taal?: 'nl' | 'en' | 'fr';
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
  onReplayClubBordInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
}

export function ClubCompetitieView({
  clubState: externalState,
  onClubStateChange,
  initialBordIndex,
  laatstGespeeldBordNummer,
  initialDetailTab,
  taal: taalProp,
  onSpeelClubBordAanTafel,
  onReplayClubBordInAnalysetafel,
}: ClubCompetitieViewProps = {}): ReactElement {
  const { taal: i18nTaal } = useTranslation();
  const taal = taalProp ?? i18nTaal;
  const txt = CLUB_TEKSTEN[taal] ?? CLUB_TEKSTEN.nl;

  const [actieveDetailTab, setActieveDetailTab] = useState<'bord' | 'zitting' | 'standen'>(
    initialDetailTab ?? 'bord'
  );

  const [internalState, setInternalState] = useState<ClubCompetitieState>(() =>
    laadClubCompetitieState()
  );
  const state = externalState ?? internalState;

  const updateState = (next: ClubCompetitieState) => {
    setInternalState(next);
    slaClubCompetitieStateOp(next);
    onClubStateChange?.(next);
  };

  const [actieveBordIndex, setActieveBordIndex] = useState<number>(() =>
    bepaalInitieelClubBordIndex(state, {
      initialBordIndex,
      laatstGespeeldBordNummer,
    })
  );

  useEffect(() => {
    if (initialBordIndex !== undefined || laatstGespeeldBordNummer === undefined) return;
    const matchIdx = state.huidigeZitting.borden.findIndex(
      (b) => b.boardNumber === laatstGespeeldBordNummer && b.spelerResultaat !== null
    );
    if (matchIdx >= 0) {
      setActieveBordIndex(matchIdx);
    }
  }, [laatstGespeeldBordNummer, initialBordIndex, state.huidigeZitting.borden]);

  const [actieveStandLijn, setActieveStandLijn] = useState<LijnLetter>(state.spelerLijn);
  const [toonSeizoenConfig, setToonSeizoenConfig] = useState<boolean>(false);
  const [configDraft, setConfigDraft] = useState<ClubCompetitieConfig>(state.config);
  const [statusMelding, setStatusMelding] = useState<string | null>(null);
  const [foutMelding, setFoutMelding] = useState<string | null>(null);
  const [actiefSysteemTooltipKey, setActiefSysteemTooltipKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const beheerMenuRef = useRef<HTMLDetailsElement | null>(null);
  const sluitBeheerMenu = () => {
    if (beheerMenuRef.current) {
      beheerMenuRef.current.open = false;
    }
  };

  const renderPaarMetSysteemTooltip = ({
    keyId,
    label,
    systeemNaam,
    tooltipTestId,
    direction = 'up',
    extraClassName,
  }: {
    keyId: string;
    label: string;
    systeemNaam: string;
    tooltipTestId: string;
    direction?: 'up' | 'down';
    extraClassName?: string;
  }) => (
    <span className="relative inline-flex items-center group/systip">
      <button
        type="button"
        title={`${txt.systeemkaartTooltipPrefix} ${systeemNaam}`}
        onClick={() => setActiefSysteemTooltipKey((prev) => (prev === keyId ? null : keyId))}
        onBlur={() => setActiefSysteemTooltipKey((prev) => (prev === keyId ? null : prev))}
        className={`inline-flex items-center gap-1 underline decoration-dotted decoration-slate-400/80 dark:decoration-slate-500 underline-offset-2 cursor-help text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600 rounded-xs ${extraClassName ?? ''}`}
      >
        <span>{label}</span>
        <Info
          className="w-3 h-3 text-slate-400 group-hover/systip:text-[#1E5631] dark:group-hover/systip:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
      </button>
      <span
        role="tooltip"
        data-testid={tooltipTestId}
        className={`pointer-events-none absolute left-0 ${
          direction === 'down' ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        } z-40 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-slate-100 shadow-lg text-[11px] font-medium whitespace-nowrap transition-opacity duration-100 ${
          actiefSysteemTooltipKey === keyId
            ? 'opacity-100'
            : 'opacity-0 group-hover/systip:opacity-100 group-focus-within/systip:opacity-100'
        }`}
      >
        <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">
          {txt.systeemkaartTooltipPrefix}
        </span>
        <span className="font-bold text-[#1E5631] dark:text-emerald-300">{systeemNaam}</span>
      </span>
    </span>
  );

  const veiligeBordIndex = Math.max(
    0,
    Math.min(state.huidigeZitting.borden.length - 1, actieveBordIndex)
  );
  const actiefBord = state.huidigeZitting.borden[veiligeBordIndex] ?? state.huidigeZitting.borden[0];
  const eersteOngespeeldIndex = useMemo(() => {
    const idx = state.huidigeZitting.borden.findIndex((b) => b.spelerResultaat === null);
    return idx >= 0 ? idx : null;
  }, [state.huidigeZitting.borden]);
  const volgendOngespeeldBord =
    eersteOngespeeldIndex !== null
      ? state.huidigeZitting.borden[eersteOngespeeldIndex] ?? null
      : null;
  const laatstGespeeldIndex = useMemo(
    () => bepaalLaatstGespeeldBordIndex(state),
    [state]
  );
  const laatstGespeeldBord =
    laatstGespeeldIndex !== null
      ? state.huidigeZitting.borden[laatstGespeeldIndex] ?? null
      : null;

  const spelerLijnStand = useMemo(
    () => berekenLijnStand(state, state.spelerLijn, taal),
    [state, taal]
  );
  const spelerRij = useMemo(
    () => spelerLijnStand.find((r) => r.isSpeler) ?? spelerLijnStand[0],
    [spelerLijnStand]
  );

  const gekozenLijn = state.actieveLijnen.includes(actieveStandLijn)
    ? actieveStandLijn
    : state.spelerLijn;
  const gekozenLijnStand = useMemo(
    () => berekenLijnStand(state, gekozenLijn, taal),
    [state, gekozenLijn, taal]
  );

  const promotieOverzicht = useMemo(
    () => (state.isRondeVoltooid ? berekenPromotieDegradatieOverzicht(state) : null),
    [state]
  );

  const formatPct = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return '—';
    const str = val.toFixed(1);
    return taal === 'en' ? str : str.replace('.', ',');
  };

  const formatPaarNaam = (naam: string, isSpeler: boolean): string => {
    if (!isSpeler) return naam;
    const customNaam = getStoredPreferences()?.playerName?.trim();
    if (customNaam) {
      if (taal === 'en') return `${customNaam} & Partner`;
      if (taal === 'fr') return `${customNaam} & Partenaire`;
      return `${customNaam} & Partner`;
    }
    return txt.jijEnPartner;
  };

  const handleStartNieuwSeizoen = () => {
    const nieuw = maakNieuwClubSeizoen(configDraft);
    updateState(nieuw);
    setActieveStandLijn(nieuw.spelerLijn);
    setActieveBordIndex(0);
    setToonSeizoenConfig(false);
    setFoutMelding(null);
  };

  const handleExportJson = () => {
    const json = exporteerClubCompetitieJson(state);
    if (typeof window !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mybridge-clubcompetitie-ronde-${state.competitieRonde}-zitting-${state.huidigeZitting.zittingNummer}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleImportBestand = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFoutMelding(null);
    setStatusMelding(null);
    try {
      const tekst = await file.text();
      const hersteld = importeerClubCompetitieJson(tekst);
      updateState(hersteld);
      setActieveStandLijn(hersteld.spelerLijn);
      setActieveBordIndex(bepaalInitieelClubBordIndex(hersteld));
      setStatusMelding(txt.importSucces);
    } catch (err) {
      setFoutMelding(formatEngineFoutVoorTaal(err, taal, txt.importFout));
    }
  };

  const handleStartVolgendeZitting = () => {
    const volgende = startVolgendeClubZitting(state);
    updateState(volgende);
    setActieveBordIndex(0);
  };

  const handleStartVolgendeRonde = () => {
    const volgende = promoveerEnStartVolgendeRonde(state);
    updateState(volgende);
    setActieveStandLijn(volgende.spelerLijn);
    setActieveBordIndex(0);
  };

  const spelerActiefSysteem = haalActiefSpelerBiedSysteem();
  const spelerActiefSysteemNaam = haalClubSysteemNaam(
    spelerActiefSysteem.id,
    taal,
    spelerActiefSysteem.naam
  );
  const tegenstanderSysteemIdActief =
    actiefBord.tegenstanderSysteemId ??
    state.paren.find(
      (p) =>
        !p.isSpeler &&
        p.huidigeLijn === state.spelerLijn &&
        p.paarNummerInLijn === actiefBord.tegenstanderPaarNummer
    )?.systeemId;
  const tegenstanderSysteemNaamActief = haalClubSysteemNaam(
    tegenstanderSysteemIdActief,
    taal,
    actiefBord.tegenstanderSysteemKaart
  );

  const speelSpecifiekBordAanTafel = (doelBord: ClubZittingBord) => {
    const tegenId =
      doelBord.tegenstanderSysteemId ??
      state.paren.find(
        (p) =>
          !p.isSpeler &&
          p.huidigeLijn === state.spelerLijn &&
          p.paarNummerInLijn === doelBord.tegenstanderPaarNummer
      )?.systeemId;
    const histBoard = clubBordNaarHistoricalBoard(state, doelBord.boardNumber);
    onSpeelClubBordAanTafel?.(histBoard, {
      boardNumber: doelBord.boardNumber,
      spelerPaarNummer: state.spelerPaarNummer,
      spelerPositieNl: doelBord.spelerPositieNl,
      toernooiTitel: `${txt.titel} · ${txt.lijnLabel(state.spelerLijn)}`,
      tegenstanderSysteemId: tegenId,
    });
  };

  const handleSpeelBordAanTafel = () => {
    speelSpecifiekBordAanTafel(actiefBord);
  };

  const handleNaspelenInAnalysetafel = () => {
    const histBoard = clubBordNaarHistoricalBoard(state, actiefBord.boardNumber);
    onReplayClubBordInAnalysetafel?.(histBoard, veiligeBordIndex);
  };

  const tafelsVoorActiefBord = useMemo(
    () => sorteerClubTafelsOpPctNz(actiefBord.tafelResultatenPerLijn[state.spelerLijn] ?? []),
    [actiefBord.tafelResultatenPerLijn, state.spelerLijn]
  );

  return (
    <div data-testid="clubcompetitie-view" className="space-y-4">
      {/* 1. Rustige, compacte Competitie-header (één regel metadata + zwevend Beheer-menu zonder layout-shift) */}
      <div
        data-testid="clubcompetitie-header"
        className="min-h-[48px] px-4 py-2.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums min-w-0">
          <div className="inline-flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            <Trophy className="w-4 h-4 shrink-0 text-[#1E5631] dark:text-emerald-400" aria-hidden="true" />
            <span>{txt.titel}</span>
          </div>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span
            data-testid="club-actieve-lijn-badge"
            className="font-bold text-[#1E5631] dark:text-emerald-300 whitespace-nowrap"
          >
            {txt.lijnLabel(state.spelerLijn)}
          </span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
            {txt.rondeLabel(state.competitieRonde)}
          </span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
            {formatSpelerPaarTekst(state.spelerPaarNummer, taal)}
          </span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {txt.zittingVoortgang(
              state.huidigeZitting.zittingNummer,
              state.config.zittingenPerRonde,
              actiefBord.boardNumber,
              state.config.spellenPerZitting
            )}
          </span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap tabular-nums">
            {txt.positieSamenvatting(
              spelerRij?.rang ?? 1,
              formatPct(spelerRij?.gemiddeldePercentage ?? 50)
            )}
          </span>
        </div>

        <div className="flex items-center shrink-0">
          <details
            ref={beheerMenuRef}
            data-testid="club-beheer-menu"
            className="relative group"
          >
            <summary
              data-testid="club-beheer-menu-btn"
              className="list-none [&::-webkit-details-marker]:hidden min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap select-none"
            >
              <Sliders className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
              <span>{txt.beheerBtn}</span>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div
              data-testid="club-beheer-menu-paneel"
              className="absolute right-0 top-full mt-1.5 z-30 w-60 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg p-1.5 space-y-0.5"
            >
              <button
                type="button"
                data-testid="club-nieuw-seizoen-btn"
                onClick={() => {
                  sluitBeheerMenu();
                  setConfigDraft(state.config);
                  setToonSeizoenConfig((prev) => !prev);
                }}
                className="w-full px-2.5 py-2 text-left text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Sliders className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{txt.nieuwSeizoenBtn}</span>
              </button>

              <button
                type="button"
                data-testid="club-export-json-btn"
                onClick={() => {
                  sluitBeheerMenu();
                  handleExportJson();
                }}
                className="w-full px-2.5 py-2 text-left text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <span>{txt.exportBtn}</span>
              </button>

              <button
                type="button"
                data-testid="club-import-json-btn"
                onClick={() => {
                  sluitBeheerMenu();
                  fileInputRef.current?.click();
                }}
                className="w-full px-2.5 py-2 text-left text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                <span>{txt.importBtn}</span>
              </button>
            </div>
          </details>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBestand}
            className="hidden"
          />
        </div>
      </div>

      {statusMelding && (
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>{statusMelding}</span>
          <button
            type="button"
            onClick={() => setStatusMelding(null)}
            className="font-bold px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {foutMelding && (
        <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200 flex items-center justify-between">
          <span>{foutMelding}</span>
          <button
            type="button"
            onClick={() => setFoutMelding(null)}
            className="font-bold px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Instelpaneel voor Nieuw Seizoen */}
      {toonSeizoenConfig && (
        <div
          data-testid="club-seizoen-config-paneel"
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-600" />
              <span>{txt.seizoenConfigTitel}</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {txt.aantalLijnenLabel}
              </span>
              <select
                data-testid="club-config-aantal-lijnen"
                value={configDraft.aantalLijnen}
                onChange={(e) =>
                  setConfigDraft((prev) => ({
                    ...prev,
                    aantalLijnen: Number(e.target.value) as AantalLijnenOptie,
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                <option value={3}>{txt.lijnenOptieTekst(3, 'C')}</option>
                <option value={4}>{txt.lijnenOptieTekst(4, 'D')}</option>
                <option value={5}>{txt.lijnenOptieTekst(5, 'E')}</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {txt.zittingenPerRondeLabel}
              </span>
              <select
                data-testid="club-config-zittingen"
                value={configDraft.zittingenPerRonde}
                onChange={(e) =>
                  setConfigDraft((prev) => ({
                    ...prev,
                    zittingenPerRonde: Number(e.target.value) as ZittingenPerRondeOptie,
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {([2, 3, 4, 5, 6] as const).map((z) => (
                  <option key={z} value={z}>
                    {z} {txt.zittingenUnit}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {txt.spellenPerZittingLabel}
              </span>
              <select
                data-testid="club-config-spellen"
                value={configDraft.spellenPerZitting}
                onChange={(e) =>
                  setConfigDraft((prev) => ({
                    ...prev,
                    spellenPerZitting: Number(e.target.value) as SpellenPerZittingOptie,
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {([4, 8, 12, 16, 20, 24] as const).map((s) => (
                  <option key={s} value={s}>
                    {s} {txt.spellenUnit}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {txt.promotiePlekkenLabel}
              </span>
              <select
                data-testid="club-config-promotie-plekken"
                value={configDraft.promotieDegradatiePlekken}
                onChange={(e) =>
                  setConfigDraft((prev) => ({
                    ...prev,
                    promotieDegradatiePlekken: Number(
                      e.target.value
                    ) as PromotieDegradatieOptie,
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {([2, 3, 4] as const).map((p) => (
                  <option key={p} value={p}>
                    {p} {txt.parenUnit}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setToonSeizoenConfig(false)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {txt.annulerenBtn}
            </button>
            <button
              type="button"
              data-testid="club-bevestig-nieuw-seizoen-btn"
              onClick={handleStartNieuwSeizoen}
              className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
            >
              {txt.startNieuwSeizoenBtn}
            </button>
          </div>
        </div>
      )}

      {/* 4. Afronding Competitieronde & Promotie/Degradatie-overzicht */}
      {state.isRondeVoltooid && promotieOverzicht && (
        <div
          data-testid="club-promotie-degradatie-overzicht"
          className="p-4 bg-emerald-50/70 dark:bg-slate-900 text-slate-900 dark:text-white rounded-xl border border-emerald-200 dark:border-emerald-700/60 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1E5631] dark:text-emerald-300">
                <Sparkles className="w-4 h-4" />
                <span>{txt.rondeVoltooidTitel(state.competitieRonde)}</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 font-medium">
                {promotieOverzicht.spelerMutatie === 'promotie'
                  ? txt.spelerPromotieTekst(
                      promotieOverzicht.spelerHuidigeLijn,
                      promotieOverzicht.nieuweSpelerLijn,
                      promotieOverzicht.spelerEindRang,
                      formatPct(promotieOverzicht.spelerGemiddeldePct)
                    )
                  : promotieOverzicht.spelerMutatie === 'degradatie'
                    ? txt.spelerDegradatieTekst(
                        promotieOverzicht.spelerHuidigeLijn,
                        promotieOverzicht.nieuweSpelerLijn,
                        promotieOverzicht.spelerEindRang,
                        formatPct(promotieOverzicht.spelerGemiddeldePct)
                      )
                    : txt.spelerHandhavingTekst(
                        promotieOverzicht.spelerHuidigeLijn,
                        promotieOverzicht.spelerEindRang,
                        formatPct(promotieOverzicht.spelerGemiddeldePct)
                      )}
              </p>
            </div>

            <button
              type="button"
              data-testid="club-start-volgende-ronde-btn"
              onClick={handleStartVolgendeRonde}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-xs cursor-pointer transition-colors"
            >
              {txt.startVolgendeRondeBtn}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
            {promotieOverzicht.mutatiesPerLijn.map((mut) => (
              <div
                key={mut.lijn}
                className="p-2.5 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 text-xs space-y-2"
              >
                <div className="font-bold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-1">
                  {txt.lijnLabel(mut.lijn)}
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#1E5631] dark:text-emerald-400 flex items-center gap-1">
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    <span>{txt.promoveertNaar(mut.lijn)}</span>
                  </div>
                  {mut.promovendi.length > 0 ? (
                    mut.promovendi.map((p) => (
                      <div
                        key={p.paarId}
                        className="text-[11px] text-emerald-800 dark:text-emerald-200 truncate"
                      >
                        #{p.rang} {formatPaarNaam(p.naam, p.isSpeler)} ({formatPct(p.gemiddeldePercentage)}%)
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                      {txt.geenPromotieHoogste}
                    </div>
                  )}
                </div>

                <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800/80">
                  <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                    <ArrowDownCircle className="w-3.5 h-3.5" />
                    <span>{txt.degradeertUit(mut.lijn)}</span>
                  </div>
                  {mut.degradanten.length > 0 ? (
                    mut.degradanten.map((p) => (
                      <div key={p.paarId} className="text-[11px] text-rose-700 dark:text-rose-300 truncate">
                        #{p.rang} {formatPaarNaam(p.naam, p.isSpeler)} ({formatPct(p.gemiddeldePercentage)}%)
                      </div>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                      {txt.geenDegradatieLaagste}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tussentijdse zitting-voltooid melding wanneer er nog een volgende zitting in deze ronde is */}
      {state.isZittingVoltooid && !state.isRondeVoltooid && (
        <div
          data-testid="club-zitting-voltooid-banner"
          className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 rounded-xl flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              {txt.zittingVoltooidTitel(
                state.huidigeZitting.zittingNummer,
                state.config.zittingenPerRonde
              )}
            </span>
          </div>
          <button
            type="button"
            data-testid="club-start-volgende-zitting-btn"
            onClick={handleStartVolgendeZitting}
            className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
          >
            {txt.startVolgendeZittingBtn(
              state.huidigeZitting.zittingNummer + 1,
              state.config.zittingenPerRonde
            )}
          </button>
        </div>
      )}

      {/* 2. Actieve Zitting & Bord-stepper */}
      <div
        data-testid="club-bord-stepper-balk"
        className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="club-bord-prev-btn"
            disabled={veiligeBordIndex <= 0}
            onClick={() => setActieveBordIndex((i) => Math.max(0, i - 1))}
            title={txt.vorigBord}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <select
            data-testid="club-bord-select"
            value={veiligeBordIndex}
            onChange={(e) => setActieveBordIndex(Number(e.target.value))}
            className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            {state.huidigeZitting.borden.map((b, idx) => {
              const statusTekst = b.spelerResultaat
                ? `✓ ${formatPct(b.spelerResultaat.matchpointPct)}%`
                : txt.open;
              return (
                <option key={b.boardNumber} value={idx}>
                  {txt.bordPrefix} {b.boardNumber} / {state.config.spellenPerZitting} ({statusTekst})
                </option>
              );
            })}
          </select>

          <button
            type="button"
            data-testid="club-bord-next-btn"
            disabled={veiligeBordIndex >= state.huidigeZitting.borden.length - 1}
            onClick={() =>
              setActieveBordIndex((i) =>
                Math.min(state.huidigeZitting.borden.length - 1, i + 1)
              )
            }
            title={txt.volgendBord}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="relative inline-flex items-center group/systip">
            <button
              type="button"
              data-testid="club-speler-lijn-positie-badge"
              title={`${txt.jouwSysteemLabel} ${spelerActiefSysteemNaam}`}
              onClick={() =>
                setActiefSysteemTooltipKey((prev) =>
                  prev === 'bord-speler' ? null : 'bord-speler'
                )
              }
              onBlur={() =>
                setActiefSysteemTooltipKey((prev) => (prev === 'bord-speler' ? null : prev))
              }
              className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-help focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-600 ${
                actiefBord.spelerLijn === 'EW'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-300 dark:border-amber-800'
                  : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
              }`}
            >
              <span>{formatSpelerLijnTekst(actiefBord.spelerLijn, taal)}</span>
              <Info className="w-3 h-3 opacity-75 shrink-0" aria-hidden="true" />
            </button>
            <span
              role="tooltip"
              data-testid="club-bord-speler-systeem-tooltip"
              className={`pointer-events-none absolute left-0 top-full mt-1.5 z-40 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-slate-100 shadow-lg text-[11px] font-medium whitespace-nowrap transition-opacity duration-100 ${
                actiefSysteemTooltipKey === 'bord-speler'
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/systip:opacity-100 group-focus-within/systip:opacity-100'
              }`}
            >
              <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1">
                {txt.jouwSysteemLabel}
              </span>
              <span className="font-bold text-[#1E5631] dark:text-emerald-300">
                {spelerActiefSysteemNaam}
              </span>
            </span>
          </span>

          <span className="text-xs text-slate-600 dark:text-slate-300">
            {txt.geverLabel} <strong>{txt.windMap[actiefBord.dealer]}</strong> ·{' '}
            <strong>{txt.kwetsbaarMap[actiefBord.vulnerability]}</strong> ·{' '}
            {txt.tegenstanderLabel}{' '}
            {renderPaarMetSysteemTooltip({
              keyId: 'bord-tegenstander',
              label: `${formatSpelerPaarTekst(actiefBord.tegenstanderPaarNummer, taal)} (${actiefBord.tegenstanderPaarNaam})`,
              systeemNaam: tegenstanderSysteemNaamActief,
              tooltipTestId: 'club-bord-tegenstander-systeem-tooltip',
              direction: 'down',
              extraClassName: 'font-bold text-slate-900 dark:text-slate-100',
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actiefBord.spelerResultaat && (
            <button
              type="button"
              data-testid="club-naspelen-analysetafel-btn"
              onClick={handleNaspelenInAnalysetafel}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#1E5631] border border-emerald-300 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 dark:text-emerald-200 dark:border-emerald-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{txt.naspelenAnalysetafel}</span>
            </button>
          )}

          {actiefBord.spelerResultaat &&
            volgendOngespeeldBord &&
            volgendOngespeeldBord.boardNumber !== actiefBord.boardNumber && (
              <button
                type="button"
                data-testid="club-speel-volgend-bord-btn"
                onClick={() => speelSpecifiekBordAanTafel(volgendOngespeeldBord)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                <span>{txt.speelVolgendBord(volgendOngespeeldBord.boardNumber)}</span>
              </button>
            )}

          <button
            type="button"
            data-testid="club-speel-aan-speeltafel-btn"
            onClick={handleSpeelBordAanTafel}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              actiefBord.spelerResultaat &&
              volgendOngespeeldBord &&
              volgendOngespeeldBord.boardNumber !== actiefBord.boardNumber
                ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white'
            }`}
          >
            <PlayCircle className="w-4 h-4" />
            <span>
              {actiefBord.spelerResultaat ? txt.speelOpnieuw : txt.speelAanSpeeltafel}
            </span>
          </button>
        </div>
      </div>

      {/* 2b. Detailtab-navigatie: Bord & Frequentiestaat / Mijn Zitting / Standen per Lijn */}
      <div
        data-testid="club-detail-nav-tabs"
        className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs w-fit"
      >
        <button
          type="button"
          data-testid="club-detail-tab-bord"
          onClick={() => setActieveDetailTab('bord')}
          className={`px-3 py-1.5 font-bold rounded-lg cursor-pointer transition-colors ${
            actieveDetailTab === 'bord'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {txt.tabBordEnFrequentiestaat}
        </button>

        <button
          type="button"
          data-testid="club-detail-tab-zitting"
          onClick={() => setActieveDetailTab('zitting')}
          className={`px-3 py-1.5 font-bold rounded-lg cursor-pointer transition-colors ${
            actieveDetailTab === 'zitting'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {txt.tabMijnZitting}
        </button>

        <button
          type="button"
          data-testid="club-detail-tab-standen"
          onClick={() => setActieveDetailTab('standen')}
          className={`px-3 py-1.5 font-bold rounded-lg cursor-pointer transition-colors ${
            actieveDetailTab === 'standen'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {txt.tabStandenPerLijn}
        </button>
      </div>

      {/* Tab 1: Frequentiestaat van de 6 tafels in de lijn van de speler */}
      {actieveDetailTab === 'bord' && (
        actiefBord.spelerResultaat ? (
          <div
            data-testid="club-frequentiestaat-6-tafels"
            className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {txt.frequentiestaatTitel(state.spelerLijn, actiefBord.boardNumber)}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span>
                  {txt.jouwResultaatLabel}{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {formatClubContractVoorTaal(actiefBord.spelerResultaat.contract, taal)}
                  </strong>{' '}
                  {(() => {
                    const res = actiefBord.spelerResultaat;
                    const isEW =
                      res.playerSeat !== undefined
                        ? res.playerSeat === 'E' || res.playerSeat === 'W'
                        : (res.playedLine ?? res.spelerLijn) === 'EW';
                    const pScore =
                      res.playerScore !== undefined
                        ? res.playerScore
                        : isEW
                          ? -res.scoreNs
                          : res.scoreNs;
                    const pPct =
                      res.playerPct !== undefined ? res.playerPct : res.matchpointPct;
                    const lijnKort = isEW ? txt.lijnOwKort : txt.lijnNzKort;
                    return (
                      <>
                        ({lijnKort} · {pScore > 0 ? `+${pScore}` : pScore} ·{' '}
                        <strong>{formatPct(pPct)}%</strong>)
                      </>
                    );
                  })()}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-300">
                  {txt.ddsParLabel}{' '}
                  <strong>
                    {formatClubContractVoorTaal(actiefBord.ddsParContractTekst, taal)} (
                    {actiefBord.ddsParScoreNs > 0 ? `+${actiefBord.ddsParScoreNs}` : actiefBord.ddsParScoreNs})
                  </strong>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto md:overflow-visible">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                    <th className="py-1.5 px-1.5">{txt.kolomTafel}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomNzPaar}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomOwPaar}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomContract}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomLeider}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomUitkomst}</th>
                    <th className="py-1.5 px-1.5">{txt.kolomSlagen}</th>
                    <th className="py-1.5 px-1.5 text-right">{txt.kolomScoreNs}</th>
                    <th
                      data-testid="club-frequentiestaat-pct-ns-header"
                      className="py-1.5 px-1.5 text-right font-bold text-[#1E5631] dark:text-emerald-400"
                    >
                      {txt.kolomPctNs} ↓
                    </th>
                    <th className="py-1.5 px-1.5 text-right">{txt.kolomPctOw}</th>
                  </tr>
                </thead>
                <tbody>
                  {tafelsVoorActiefBord.map((tafel, rowIdx) => {
                    const leiderCode =
                      tafel.declarer ?? normaliseerClubContractKort(tafel.contract).afgeleideLeider;
                    const nsSysteemNaam =
                      tafel.nsPaarId === 'speler-paar'
                        ? spelerActiefSysteemNaam
                        : haalClubSysteemNaam(tafel.nsSysteemId, taal, tafel.nsSysteemKaart);
                    const ewSysteemNaam =
                      tafel.ewPaarId === 'speler-paar'
                        ? spelerActiefSysteemNaam
                        : haalClubSysteemNaam(tafel.ewSysteemId, taal, tafel.ewSysteemKaart);
                    const tipDir = rowIdx < 2 ? 'down' : 'up';
                    return (
                    <tr
                      key={tafel.tafelNummer}
                      data-testid={tafel.isSpelerTafel ? 'club-frequentiestaat-speler-rij' : undefined}
                      className={`border-b border-slate-100 dark:border-slate-800 ${
                        tafel.isSpelerTafel
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 font-semibold'
                          : ''
                      }`}
                    >
                      <td className="py-1.5 px-1.5 font-mono">T{tafel.tafelNummer}</td>
                      <td className="py-1.5 px-1.5" title={nsSysteemNaam}>
                        {renderPaarMetSysteemTooltip({
                          keyId: `freq-${tafel.tafelNummer}-ns`,
                          label: `#${tafel.nsPaarNummer} ${formatPaarNaam(
                            tafel.nsPaarNaam,
                            tafel.nsPaarId === 'speler-paar'
                          )}`,
                          systeemNaam: nsSysteemNaam,
                          tooltipTestId: `club-freq-${tafel.tafelNummer}-ns-systeem-tooltip`,
                          direction: tipDir,
                        })}
                      </td>
                      <td className="py-1.5 px-1.5" title={ewSysteemNaam}>
                        {renderPaarMetSysteemTooltip({
                          keyId: `freq-${tafel.tafelNummer}-ew`,
                          label: `#${tafel.ewPaarNummer} ${formatPaarNaam(
                            tafel.ewPaarNaam,
                            tafel.ewPaarId === 'speler-paar'
                          )}`,
                          systeemNaam: ewSysteemNaam,
                          tooltipTestId: `club-freq-${tafel.tafelNummer}-ew-systeem-tooltip`,
                          direction: tipDir,
                        })}
                      </td>
                      <td className="py-1.5 px-1.5 font-bold">
                        {formatClubContractVoorTaal(tafel.contract, taal)}
                      </td>
                      <td className="py-1.5 px-1.5">
                        {leiderCode ? txt.windMap[leiderCode] : '—'}
                      </td>
                      <td className="py-1.5 px-1.5 font-mono">
                        {formatLeadVoorTaal(tafel.openingLead, taal)}
                      </td>
                      <td className="py-1.5 px-1.5">{tafel.tricksMade ?? '—'}</td>
                      <td className="py-1.5 px-1.5 text-right font-mono">
                        {tafel.scoreNs !== null
                          ? tafel.scoreNs > 0
                            ? `+${tafel.scoreNs}`
                            : tafel.scoreNs
                          : '—'}
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-mono">
                        {formatPct(tafel.matchpointPctNs)}%
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-mono">
                        {formatPct(tafel.matchpointPctEw)}%
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div
            data-testid="club-frequentiestaat-afgeschermd"
            className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-slate-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {txt.afgeschermdTitel}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {txt.afgeschermdUitleg}
                </p>
              </div>
            </div>
            {laatstGespeeldBord && laatstGespeeldIndex !== null && (
              <button
                type="button"
                data-testid="club-bekijk-laatst-gespeeld-btn"
                onClick={() => setActieveBordIndex(laatstGespeeldIndex)}
                className="px-3 py-1.5 text-xs font-bold rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer transition-colors"
              >
                {txt.bekijkFrequentiestaatBord(laatstGespeeldBord.boardNumber)}
              </button>
            )}
          </div>
        )
      )}

      {/* Tab 2: Speloverzicht van deze zitting */}
      {actieveDetailTab === 'zitting' && (
        <div
          data-testid="club-zitting-speloverzicht"
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-2.5"
        >
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {txt.zittingSpellenOverzichtTitel}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-1.5 px-1.5">{txt.bordPrefix}</th>
                  <th className="py-1.5 px-1.5">{txt.kolomLijn}</th>
                  <th className="py-1.5 px-1.5">{txt.kolomContract}</th>
                  <th className="py-1.5 px-1.5 text-right">{txt.kolomPersoonlijkeScore}</th>
                  <th className="py-1.5 px-1.5 text-right">{txt.kolomJouwPct}</th>
                </tr>
              </thead>
              <tbody>
                {state.huidigeZitting.borden.map((b, idx) => {
                  const res = b.spelerResultaat;
                  const isEW =
                    res?.playerSeat !== undefined
                      ? res.playerSeat === 'E' || res.playerSeat === 'W'
                      : b.spelerLijn === 'EW';
                  const lijnKort = isEW ? txt.lijnOwKort : txt.lijnNzKort;
                  const pScore = res
                    ? (res.playerScore ?? (isEW ? -res.scoreNs : res.scoreNs))
                    : null;
                  const pPct = res ? (res.playerPct ?? res.matchpointPct) : null;
                  return (
                    <tr
                      key={b.boardNumber}
                      onClick={() => setActieveBordIndex(idx)}
                      className={`border-b border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        idx === veiligeBordIndex ? 'bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold' : ''
                      }`}
                    >
                      <td className="py-1.5 px-1.5 font-mono">
                        {txt.bordPrefix} {b.boardNumber}
                      </td>
                      <td className="py-1.5 px-1.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            isEW
                              ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                              : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                          }`}
                        >
                          {lijnKort}
                        </span>
                      </td>
                      <td className="py-1.5 px-1.5">
                        {res ? formatClubContractVoorTaal(res.contract, taal) : txt.open}
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-mono">
                        {pScore !== null ? (pScore > 0 ? `+${pScore}` : pScore) : '—'}
                      </td>
                      <td className="py-1.5 px-1.5 text-right font-mono font-bold text-[#1E5631] dark:text-emerald-400">
                        {pPct !== null ? `${formatPct(pPct)}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Standenoverzicht per Lijn */}
      {actieveDetailTab === 'standen' && (
        <div
          data-testid="club-standen-sectie"
          className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {txt.standenTitel}
              </h3>
            </div>

            <div
              data-testid="club-lijn-tabs"
              className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg"
            >
              {state.actieveLijnen.map((lijn) => (
                <button
                  key={lijn}
                  type="button"
                  data-testid={`club-lijn-tab-${lijn}`}
                  onClick={() => setActieveStandLijn(lijn)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                    gekozenLijn === lijn
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {txt.lijnLabel(lijn)}
                  {lijn === state.spelerLijn ? ' ★' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto md:overflow-visible">
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-1.5 px-1.5">{txt.kolomRang}</th>
                  <th className="py-1.5 px-1.5">{txt.kolomPaar}</th>
                  {Array.from({ length: state.config.zittingenPerRonde }, (_, i) => (
                    <th key={i} className="py-1.5 px-1.5 text-right font-mono">
                      {txt.zittingKolomPrefix(i + 1)}
                    </th>
                  ))}
                  <th className="py-1.5 px-1.5 text-right">{txt.kolomGemiddelde}</th>
                </tr>
              </thead>
              <tbody>
                {gekozenLijnStand.map((rij, rowIdx) => {
                  const rijKleur =
                    rij.zone === 'promotie'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : rij.zone === 'degradatie'
                        ? 'bg-rose-50/70 dark:bg-rose-950/30'
                        : '';
                  const spelerRing = rij.isSpeler
                    ? 'ring-2 ring-inset ring-emerald-600 dark:ring-emerald-400 font-bold'
                    : '';

                  return (
                    <tr
                      key={rij.paarId}
                      data-testid={rij.isSpeler ? 'club-stand-speler-rij' : undefined}
                      className={`border-b border-slate-100 dark:border-slate-800 ${rijKleur} ${spelerRing}`}
                    >
                      <td className="py-1.5 px-1.5 font-mono">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{rij.rang}</span>
                          {rij.zone === 'promotie' && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-600 text-white">
                              ↑ {txt.zonePromotie}
                            </span>
                          )}
                          {rij.zone === 'degradatie' && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-600 text-white">
                              ↓ {txt.zoneDegradatie}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-1.5 px-1.5" title={rij.systeemKaart}>
                        {renderPaarMetSysteemTooltip({
                          keyId: `stand-${rij.paarId}`,
                          label: `#${rij.paarNummerInLijn} ${formatPaarNaam(rij.naam, rij.isSpeler)}`,
                          systeemNaam: rij.systeemKaart,
                          tooltipTestId: `club-stand-${rij.paarId}-systeem-tooltip`,
                          direction: rowIdx < 2 ? 'down' : 'up',
                        })}
                      </td>
                      {rij.zittingPercentages.map((zPct, zIdx) => (
                        <td key={zIdx} className="py-1.5 px-1.5 text-right font-mono">
                          {zPct !== null ? `${formatPct(zPct)}%` : '—'}
                        </td>
                      ))}
                      <td className="py-1.5 px-1.5 text-right font-mono font-bold">
                        {formatPct(rij.gemiddeldePercentage)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
