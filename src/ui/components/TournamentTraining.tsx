import { useState, useMemo, useEffect, type ReactElement } from 'react';
import type {
  HistoricalTournament,
  HistoricalBoard,
  ScoreFrequencyResult,
} from '../../engine/tournament/historicalTournament';
import {
  evaluateScoreAgainstFrequency,
  formatRrsContractVoorTaal,
  formatRrsLeadVoorTaal,
  bouwVierKolomsBiedTabel,
  historicalBoardToCompletedGame,
  bepaalEducatiefCommentaarVoorTaal,
} from '../../engine/tournament/historicalTournament';
import { addCompletedGame, setActiveGameId } from '../../store/gameHistoryStore';
import { useTranslation } from '../../i18n';
import { isBridgePlusTournament } from '../../engine/tournament/bridgePlusAttribution';
import { BridgePlusAttribution } from './BridgePlusAttribution';
import {
  type RollingTournamentStanding,
  type RollingMatchpointStandSummary,
  type BoardPlayResult,
  createInitialTournamentStanding,
  recordBoardResult,
  resetBoardResult,
  resetAllResults,
  exportTournamentResultsAsJson,
  exportTournamentResultsAsPbn,
} from '../../engine/tournament/rollingScore';
import { Kleur, Rang, type Hand, type Kaart } from '../../types/cards';
import { KLEUR_VERTALINGEN } from '../../types/cards';
import { formatHonneur } from '../../i18n/bridgeFormat';
import { evaluerenHand } from '../../engine/evaluator';
import {
  KLEUR_SYMBOLEN,
  KLEUR_VOLGORDE,
  RANG_VOLGORDE,
} from '../bridgeConstants';
import { getStoredPreferences } from '../../utils/playerPreferences';
import { getSuitColorClass } from '../../utils/suitColors';
import {
  Trophy,
  BookOpen,
  BarChart3,
  Award,
  RefreshCw,
  Download,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileCode,
  RotateCcw,
  Lock,
  Eye,
  LogOut,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
} from 'lucide-react';
import {
  isViertallenTournament,
  berekenTeamsMatchStanding,
  haalKamersUitBord,
} from '../../engine/tournament/teamsImpTournament';
import {
  type ToernooiTelMethode,
  berekenButlerToernooiStand,
  berekenButlerVoorSpel,
  haalZaalScoresUitBord,
  formatDatumScore,
  formatButlerImp,
} from '../../engine/butlerScoring';
import { impVerschil } from '../../engine/tournament';
import { t } from '../../i18n';
import {
  haalSpelerPositieVoorBord,
  formatSpelerLijnTekst,
  formatSpelerPaarTekst,
  kiesWillekeurigPaarNummer,
  type SpelerLijn,
} from '../../engine/tournament/multiplexClubRotation';

const TRAINING_UI_TEKSTEN = {
  nl: {
    bordPrefix: 'Bord',
    speelAanSpeeltafel: 'Speel aan Speeltafel',
    vorigBord: 'Vorig bord',
    volgendBord: 'Volgend bord',
    toernooilengte: 'Lengte:',
    alleenZuidOptie: 'Alleen Zuid',
    alleenZuidToelichting: 'speel elk bord als Zuid in plaats van clubrotatie',
    spellen: 'spellen',
    standaard: 'standaard',
    gespeeld: 'Gespeeld',
    open: 'Open',
    nogNietGespeeld: 'Nog niet gespeeld',
    toernooiUitslag: 'Toernooiuitslag:',
    gever: 'Gever',
    kwetsbaarheid: 'Kwetsbaarheid',
    windKort: ['N', 'O', 'Z', 'W'] as const,
    windLang: { N: 'Noord', E: 'Oost', S: 'Zuid', W: 'West' } as const,
    kwetsbaarMap: {
      None: 'Niemand kwetsbaar',
      NS: 'NZ kwetsbaar',
      EW: 'OW kwetsbaar',
      All: 'Allen kwetsbaar',
    } as const,
    rrsAdviesTitel: 'RRS-Advies & Toelichting',
    fransAdviesBadge: 'Frans standaardsysteem-advies (Roy René / SEF)',
    naspelenAnalysetafel: 'Naspelen in Analysetafel',
    aanbevolenBiedverloop: 'Aanbevolen biedverloop',
    geenBiedverloop: 'Geen biedverloop in RRS',
    aanbevolenUitkomst: 'Aanbevolen uitkomst',
    verwachteScoreContract: 'Waarschijnlijke / verwachte score & contract',
    leiderLabel: 'leider',
    toelichtingCommentaar: 'Toelichting / Commentaar',
    download: 'Download',
    reset: 'Reset',
    afsluiten: 'Afsluiten',
    gemiddelde: 'Gemiddelde',
    paren: 'paren',
    teamstandImp: 'Teamstand (IMP)',
    saldo: 'Saldo',
    tovOrigineel: 't.o.v. origineel',
    viertallenBannerTitel: 'Viertallen IMP · Open Kamer (NZ)',
    viertallenBannerTitelEw: 'Viertallen IMP · Open Kamer (OW)',
    handAfgeschermdTitel: 'Handverdeling afgeschermd vóór het spelen',
    handAfgeschermdTekst:
      'Om het spel blind en waarheidsgetrouw te spelen vanuit Zuid, worden de kaarten en het contract geheim gehouden. Speel het bord aan de Speeltafel, of voer na afloop je behaalde score in.',
    handAfgeschermdTekstEw:
      'Om het spel blind en waarheidsgetrouw te spelen vanuit West, worden de kaarten en het contract geheim gehouden. Speel het bord aan de Speeltafel, of voer na afloop je behaalde score in.',
    onthulKaartenToch: 'Onthul kaarten toch',
    vrijSpel: 'Vrij spel',
    resultaatRegistratieTitel: 'Hand voor Hand Resultaat Registratie (Zuid)',
    resultaatRegistratieTitelEw: 'Hand voor Hand Resultaat Registratie (West)',
    wisOpgeslagenScore: 'Wis Opgeslagen Score',
    behaaldeScoreLabel: 'Behaalde NZ-Score:',
    behaaldeScoreLabelEw: 'Behaalde OW-Score:',
    contractEnLeiderLabel: 'Contract & Leider:',
    contractPlaceholder: 'bijv. 3SA',
    matchpuntenEnRang: 'Matchpunten & Rang',
    wordtBerekendNaOpslaan: 'Wordt berekend na opslaan van je score',
    slaResultaatOp: 'Sla Resultaat Op',
    frequentiestaatAfgeschermdTitel: 'Frequentiestaat & Toelichting Afgeschermd',
    afgeschermdWegensTrainingswaarde: 'Afgeschermd wegens trainingswaarde',
    spoilerUitleg:
      'Om het verrassingseffect en de trainingswaarde te waarborgen, blijven de officiële toernooi-uitslagen en het educatieve commentaar verborgen tot je dit bord hebt gespeeld of een score hebt opgeslagen.',
    toonToernooiUitslagToch: 'Toon toernooi-uitslag toch (onthul spoilers)',
    officieleFrequentiestaat: 'Officiële Frequentiestaat',
    ddsParBenchmark: 'DDS-Par Benchmark (Geen Frequentiestaat)',
    rijenLabel: 'Rijen',
    mathematischOptimum: 'Mathematisch Optimum',
    kolomFreq: 'Freq.',
    kolomScoreNs: 'Score NS',
    kolomScoreEw: 'Score OW',
    kolomPctNs: '% NS',
    kolomPctEw: '% OW',
    klikScoreOvernemenTooltip: 'Klik om deze score direct over te nemen',
    ddsTitel: 'Evaluatie via Double Dummy Solver (DDS)',
    ddsUitleg:
      'Dit toernooibestand bevat geen officiële frequentiestaten. Je behaalde score wordt vergeleken met de mathematische par-score uit de DDS-analyse.',
    optimumContractLabel: 'Optimum Contract:',
    zieAnalyse: 'Zie analyse',
    ddsParScoreNsLabel: 'DDS Par-score (NS):',
    ddsParScoreEwLabel: 'DDS Par-score (OW):',
    jouwBehaaldeScoreLabel: 'Jouw Behaalde Score (NS):',
    jouwBehaaldeScoreLabelEw: 'Jouw Behaalde Score (OW):',
    kolomLeider: 'Leider',
    viertallenTabelTitel: 'Viertallen Kamervergelijking (Open vs. Gesloten Kamer)',
    viertallenTabelSubtitel:
      'Vergelijking van jouw score in de Open Kamer met de vaste Gesloten Kamer. Het oorspronkelijke Open Kamer-resultaat dient als referentiemateriaal.',
    saldoImpsLabel: 'Jouw Saldo:',
    kolomJouwOpenKamer: 'Jouw Open Kamer',
    kolomOrigineelOpen: 'Origineel Open',
    kolomGeslotenKamer: 'Gesloten Kamer',
    kolomPuntenverschil: 'Puntenverschil',
    kolomImpUitslag: 'IMP-uitslag',
    kolomStatus: 'Status',
    nogGeenSpellenVoltooid: 'Nog geen spellen voltooid',
    speelBordViertallenUitleg:
      'Speel een bord in de Open Kamer om de vergelijking met de Gesloten Kamer bord voor bord te ontgrendelen.',
    jouwUitslagLabel: 'Jouw uitslag',
    downloadModalTitel: 'Toernooibestanden Downloaden',
    downloadModalTekst:
      'Download de actuele toernooigegevens inclusief al je gespeelde borden en het berekende rolling percentage in je gewenste bestandsformaat:',
    pbnFormaatLabel: 'PBN Formaat (.pbn)',
    pbnFormaatUitleg: 'Multi-board bridge bestand inclusief gespeelde contracten en scores',
    jsonFormaatLabel: 'Toernooistand JSON (.json)',
    jsonFormaatUitleg: 'Volledige live stand, MP% analyse en uitslagen per bord',
    rrsFormaatLabel: 'Origineel RRS (.rrs)',
    rrsFormaatUitleg: 'Oorspronkelijk Franse simultaan bronbestand inclusief frequentiestaten',
    sluitenBtn: 'Sluiten',
    afsluitenModalTitel: 'Toernooi voortijdig afsluiten?',
    annulerenBtn: 'Annuleren',
    eerstDownloadenBtn: 'Eerst downloaden',
    definitiefAfsluitenBtn: 'Definitief afsluiten',
    afsluitenBevestigingTekst: (gespeeld: number, totaal: number, pct: string) =>
      `Je hebt ${gespeeld} van de ${totaal} borden gespeeld (${pct}%). Als je dit toernooi nu afsluit, kun je direct een nieuw toernooi of voorbeeldtoernooi laden.`,
    jouwResultaatLabel: 'Jouw resultaat',
    zaalReferentieGemiddelde: 'Zaalreferentie / Gemiddelde',
    scoreLabel: 'Score:',
    datumscoreLabel: 'Datumscore',
    puntverschilLabel: 'Puntverschil',
    butlerLabel: 'Butler:',
    openKamerJijLabel: 'Open Kamer (jij)',
    geslotenKamerLabel: 'Gesloten Kamer',
    resultaatLabel: 'Resultaat:',
    kolomImp: 'IMP',
    kolomLijn: 'Lijn',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Jouw %',
    lijnNzKort: 'NZ',
    lijnOwKort: 'OW',
    parenTabelTitel: 'Gespeelde Spellen (Paren %)',
    parenTabelSubtitel:
      'Overzicht van jouw behaalde score en matchpoint-percentage per gespeeld bord.',
    handmatigOptioneel: 'Handmatige invoer',
    tabSpelenHand: 'Spelen & Handverdeling',
    tabFrequentiestaatUitleg: 'Frequentiestaat & Uitleg',
  },
  en: {
    bordPrefix: 'Board',
    speelAanSpeeltafel: 'Play at Table',
    vorigBord: 'Previous board',
    volgendBord: 'Next board',
    toernooilengte: 'Length:',
    alleenZuidOptie: 'South only',
    alleenZuidToelichting: 'play every board as South instead of rotating',
    spellen: 'boards',
    standaard: 'default',
    gespeeld: 'Played',
    open: 'Open',
    nogNietGespeeld: 'Not played yet',
    toernooiUitslag: 'Tournament result:',
    gever: 'Dealer',
    kwetsbaarheid: 'Vulnerability',
    windKort: ['N', 'E', 'S', 'W'] as const,
    windLang: { N: 'North', E: 'East', S: 'South', W: 'West' } as const,
    kwetsbaarMap: {
      None: 'None Vul',
      NS: 'NS Vul',
      EW: 'EW Vul',
      All: 'All Vul',
    } as const,
    rrsAdviesTitel: 'RRS Advice & Commentary',
    fransAdviesBadge: 'French standard system advice (Roy René / SEF)',
    naspelenAnalysetafel: 'Replay at Analysis Table',
    aanbevolenBiedverloop: 'Recommended auction',
    geenBiedverloop: 'No auction in RRS',
    aanbevolenUitkomst: 'Recommended lead',
    verwachteScoreContract: 'Expected score & contract',
    leiderLabel: 'declarer',
    toelichtingCommentaar: 'Commentary & Notes',
    download: 'Download',
    reset: 'Reset',
    afsluiten: 'Close',
    gemiddelde: 'Average',
    paren: 'pairs',
    teamstandImp: 'Team Standings (IMP)',
    saldo: 'Net',
    tovOrigineel: 'vs. original',
    viertallenBannerTitel: 'Teams IMP · Open Room (NS)',
    viertallenBannerTitelEw: 'Teams IMP · Open Room (EW)',
    handAfgeschermdTitel: 'Deal hidden before playing',
    handAfgeschermdTekst:
      'To play the deal blind and realistically from South, the cards and contract are kept secret. Play the board at the Table, or enter your score afterwards.',
    handAfgeschermdTekstEw:
      'To play the deal blind and realistically from West, the cards and contract are kept secret. Play the board at the Table, or enter your score afterwards.',
    onthulKaartenToch: 'Reveal cards anyway',
    vrijSpel: 'Practice play',
    resultaatRegistratieTitel: 'Board-by-Board Result Entry (South)',
    resultaatRegistratieTitelEw: 'Board-by-Board Result Entry (West)',
    wisOpgeslagenScore: 'Clear Saved Score',
    behaaldeScoreLabel: 'NS Score achieved:',
    behaaldeScoreLabelEw: 'EW Score achieved:',
    contractEnLeiderLabel: 'Contract & Declarer:',
    contractPlaceholder: 'e.g. 3NT',
    matchpuntenEnRang: 'Matchpoints & Rank',
    wordtBerekendNaOpslaan: 'Calculated after saving your score',
    slaResultaatOp: 'Save Result',
    frequentiestaatAfgeschermdTitel: 'Frequency Table & Notes Hidden',
    afgeschermdWegensTrainingswaarde: 'Hidden for training value',
    spoilerUitleg:
      'To maintain the surprise effect and training value, official tournament results and educational commentary remain hidden until you have played this board or saved a score.',
    toonToernooiUitslagToch: 'Show tournament results anyway (reveal spoilers)',
    officieleFrequentiestaat: 'Official Frequency Table',
    ddsParBenchmark: 'DDS Par Benchmark (No Frequency Table)',
    rijenLabel: 'Rows',
    mathematischOptimum: 'Mathematical Optimum',
    kolomFreq: 'Freq.',
    kolomScoreNs: 'Score NS',
    kolomScoreEw: 'Score EW',
    kolomPctNs: '% NS',
    kolomPctEw: '% EW',
    klikScoreOvernemenTooltip: 'Click to use this score directly',
    ddsTitel: 'Evaluation via Double Dummy Solver (DDS)',
    ddsUitleg:
      'This tournament file contains no official frequency tables. Your score is compared to the mathematical par score from DDS analysis.',
    optimumContractLabel: 'Optimum Contract:',
    zieAnalyse: 'See analysis',
    ddsParScoreNsLabel: 'DDS Par score (NS):',
    ddsParScoreEwLabel: 'DDS Par score (EW):',
    jouwBehaaldeScoreLabel: 'Your Achieved Score (NS):',
    jouwBehaaldeScoreLabelEw: 'Your Achieved Score (EW):',
    kolomLeider: 'Declarer',
    viertallenTabelTitel: 'Teams Room Comparison (Open vs. Closed Room)',
    viertallenTabelSubtitel:
      'Comparison of your score in the Open Room with the fixed Closed Room. The original Open Room result serves as reference.',
    saldoImpsLabel: 'Your Net:',
    kolomJouwOpenKamer: 'Your Open Room',
    kolomOrigineelOpen: 'Original Open',
    kolomGeslotenKamer: 'Closed Room',
    kolomPuntenverschil: 'Point Difference',
    kolomImpUitslag: 'IMP Result',
    kolomStatus: 'Status',
    nogGeenSpellenVoltooid: 'No boards completed yet',
    speelBordViertallenUitleg:
      'Play a board in the Open Room to unlock the room comparison board by board.',
    jouwUitslagLabel: 'Your result',
    downloadModalTitel: 'Download Tournament Files',
    downloadModalTekst:
      'Download the current tournament data including all your played boards and the calculated rolling percentage in your preferred format:',
    pbnFormaatLabel: 'PBN Format (.pbn)',
    pbnFormaatUitleg: 'Multi-board bridge file including played contracts and scores',
    jsonFormaatLabel: 'Tournament Standings JSON (.json)',
    jsonFormaatUitleg: 'Full live standings, MP% analysis, and results per board',
    rrsFormaatLabel: 'Original RRS (.rrs)',
    rrsFormaatUitleg: 'Original French simultaneous tournament file including frequency tables',
    sluitenBtn: 'Close',
    afsluitenModalTitel: 'Close tournament early?',
    annulerenBtn: 'Cancel',
    eerstDownloadenBtn: 'Download first',
    definitiefAfsluitenBtn: 'Close permanently',
    afsluitenBevestigingTekst: (gespeeld: number, totaal: number, pct: string) =>
      `You have played ${gespeeld} of ${totaal} boards (${pct}%). If you close this tournament now, you can immediately load a new or sample tournament.`,
    jouwResultaatLabel: 'Your result',
    zaalReferentieGemiddelde: 'Field reference / Average',
    scoreLabel: 'Score:',
    datumscoreLabel: 'Datum score',
    puntverschilLabel: 'Point diff',
    butlerLabel: 'Butler:',
    openKamerJijLabel: 'Open Room (you)',
    geslotenKamerLabel: 'Closed Room',
    resultaatLabel: 'Result:',
    kolomImp: 'IMP',
    kolomLijn: 'Line',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Your %',
    lijnNzKort: 'NS',
    lijnOwKort: 'EW',
    parenTabelTitel: 'Played Boards (Pairs %)',
    parenTabelSubtitel:
      'Overview of your achieved score and matchpoint percentage per played board.',
    handmatigOptioneel: 'Manual entry',
    tabSpelenHand: 'Play & Deal',
    tabFrequentiestaatUitleg: 'Frequency & Notes',
  },
  fr: {
    bordPrefix: 'Donne',
    speelAanSpeeltafel: 'Jouer à la table',
    vorigBord: 'Donne précédente',
    volgendBord: 'Donne suivante',
    toernooilengte: 'Longueur :',
    alleenZuidOptie: 'Sud uniquement',
    alleenZuidToelichting: 'jouer chaque donne en Sud plutôt que la rotation',
    spellen: 'donnes',
    standaard: 'défaut',
    gespeeld: 'Jouée',
    open: 'Ouverte',
    nogNietGespeeld: 'Pas encore jouée',
    toernooiUitslag: 'Résultat du tournoi :',
    gever: 'Donneur',
    kwetsbaarheid: 'Vulnérabilité',
    windKort: ['N', 'E', 'S', 'O'] as const,
    windLang: { N: 'Nord', E: 'Est', S: 'Sud', W: 'Ouest' } as const,
    kwetsbaarMap: {
      None: 'Personne vulnérable',
      NS: 'NS vulnérables',
      EW: 'EO vulnérables',
      All: 'Tous vulnérables',
    } as const,
    rrsAdviesTitel: 'Conseils & Commentaires RRS',
    fransAdviesBadge: 'Conseil système standard français (Roy René / SEF)',
    naspelenAnalysetafel: "Rejouer à la table d'analyse",
    aanbevolenBiedverloop: 'Enchères recommandées',
    geenBiedverloop: 'Aucune séquence dans le RRS',
    aanbevolenUitkomst: 'Entame recommandée',
    verwachteScoreContract: 'Score & contrat probables',
    leiderLabel: 'déclarant',
    toelichtingCommentaar: 'Commentaire & Explications',
    download: 'Télécharger',
    reset: 'Réinitialiser',
    afsluiten: 'Fermer',
    gemiddelde: 'Moyenne',
    paren: 'paires',
    teamstandImp: 'Classement équipes (IMP)',
    saldo: 'Différence',
    tovOrigineel: "par rapport à l'original",
    viertallenBannerTitel: 'Quatre IMP · Salle ouverte (NS)',
    viertallenBannerTitelEw: 'Quatre IMP · Salle ouverte (EO)',
    handAfgeschermdTitel: 'Donne masquée avant le jeu',
    handAfgeschermdTekst:
      "Pour jouer la donne à l'aveugle depuis le Sud, les cartes et le contrat restent secrets. Jouez la donne à la table ou saisissez votre score après coup.",
    handAfgeschermdTekstEw:
      "Pour jouer la donne à l'aveugle depuis l'Ouest, les cartes et le contrat restent secrets. Jouez la donne à la table ou saisissez votre score après coup.",
    onthulKaartenToch: 'Révéler les cartes quand même',
    vrijSpel: 'Jeu libre',
    resultaatRegistratieTitel: 'Enregistrement résultat donne par donne (Sud)',
    resultaatRegistratieTitelEw: 'Enregistrement résultat donne par donne (Ouest)',
    wisOpgeslagenScore: 'Effacer le score enregistré',
    behaaldeScoreLabel: 'Score NS obtenu :',
    behaaldeScoreLabelEw: 'Score EO obtenu :',
    contractEnLeiderLabel: 'Contrat & déclarant :',
    contractPlaceholder: 'ex. 3SA',
    matchpuntenEnRang: 'Points de match & rang',
    wordtBerekendNaOpslaan: 'Calculé après avoir enregistré votre score',
    slaResultaatOp: 'Enregistrer le résultat',
    frequentiestaatAfgeschermdTitel: 'Feuille de fréquences & explications masquées',
    afgeschermdWegensTrainingswaarde: "Masqué pour préserver l'entraînement",
    spoilerUitleg:
      "Pour préserver l'effet d'entraînement, les résultats officiels du tournoi et les commentaires restent masqués jusqu'à ce que vous ayez joué cette donne ou enregistré un score.",
    toonToernooiUitslagToch: 'Afficher les résultats du tournoi (révéler spoilers)',
    officieleFrequentiestaat: 'Feuille de fréquences officielle',
    ddsParBenchmark: 'Référence Par DDS (Pas de feuille de fréquences)',
    rijenLabel: 'Lignes',
    mathematischOptimum: 'Optimum mathématique',
    kolomFreq: 'Fréq.',
    kolomScoreNs: 'Score NS',
    kolomScoreEw: 'Score EO',
    kolomPctNs: '% NS',
    kolomPctEw: '% EO',
    klikScoreOvernemenTooltip: 'Cliquer pour reprendre ce score directement',
    ddsTitel: 'Évaluation via Double Dummy Solver (DDS)',
    ddsUitleg:
      "Ce fichier de tournoi ne contient pas de feuille de fréquences officielle. Votre score est comparé au par mathématique de l'analyse DDS.",
    optimumContractLabel: 'Contrat optimum :',
    zieAnalyse: 'Voir analyse',
    ddsParScoreNsLabel: 'Par DDS (NS) :',
    ddsParScoreEwLabel: 'Par DDS (EO) :',
    jouwBehaaldeScoreLabel: 'Votre score obtenu (NS) :',
    jouwBehaaldeScoreLabelEw: 'Votre score obtenu (EO) :',
    kolomLeider: 'Déclarant',
    viertallenTabelTitel: 'Comparaison des salles (Salle ouverte vs fermée)',
    viertallenTabelSubtitel:
      'Comparaison de votre score en salle ouverte avec la salle fermée fixe. Le résultat original de la salle ouverte sert de référence.',
    saldoImpsLabel: 'Votre solde :',
    kolomJouwOpenKamer: 'Votre salle ouverte',
    kolomOrigineelOpen: "Salle ouverte d'origine",
    kolomGeslotenKamer: 'Salle fermée',
    kolomPuntenverschil: 'Différence de points',
    kolomImpUitslag: 'Résultat IMP',
    kolomStatus: 'Statut',
    nogGeenSpellenVoltooid: "Aucune donne terminée pour l'instant",
    speelBordViertallenUitleg:
      'Jouez une donne en salle ouverte pour débloquer la comparaison avec la salle fermée donne par donne.',
    jouwUitslagLabel: 'Votre résultat',
    downloadModalTitel: 'Télécharger les fichiers de tournoi',
    downloadModalTekst:
      'Téléchargez les données actuelles du tournoi, y compris toutes vos donnes jouées et le pourcentage cumulé dans le format souhaité :',
    pbnFormaatLabel: 'Format PBN (.pbn)',
    pbnFormaatUitleg: 'Fichier bridge multi-donnes avec contrats et scores joués',
    jsonFormaatLabel: 'Classement du tournoi JSON (.json)',
    jsonFormaatUitleg: 'Classement en direct, analyse % MP et résultats par donne',
    rrsFormaatLabel: "RRS d'origine (.rrs)",
    rrsFormaatUitleg: "Fichier source du tournoi simultané français d'origine avec feuilles de fréquences",
    sluitenBtn: 'Fermer',
    afsluitenModalTitel: 'Fermer le tournoi prématurément ?',
    annulerenBtn: 'Annuler',
    eerstDownloadenBtn: "Télécharger d'abord",
    definitiefAfsluitenBtn: 'Fermer définitivement',
    afsluitenBevestigingTekst: (gespeeld: number, totaal: number, pct: string) =>
      `Vous avez joué ${gespeeld} donnes sur ${totaal} (${pct}%). Si vous fermez ce tournoi maintenant, vous pouvez charger immédiatement un nouveau tournoi ou un tournoi d'exemple.`,
    jouwResultaatLabel: 'Votre résultat',
    zaalReferentieGemiddelde: 'Référence salle / Moyenne',
    scoreLabel: 'Score :',
    datumscoreLabel: 'Score datum',
    puntverschilLabel: 'Différence',
    butlerLabel: 'Butler :',
    openKamerJijLabel: 'Salle ouverte (vous)',
    geslotenKamerLabel: 'Salle fermée',
    resultaatLabel: 'Résultat :',
    kolomImp: 'IMP',
    kolomLijn: 'Ligne',
    kolomPersoonlijkeScore: 'Score',
    kolomJouwPct: 'Votre %',
    lijnNzKort: 'NS',
    lijnOwKort: 'EO',
    parenTabelTitel: 'Donnes jouées (Paires %)',
    parenTabelSubtitel:
      'Aperçu de votre score obtenu et du pourcentage de points de match par donne jouée.',
    handmatigOptioneel: 'Saisie manuelle',
    tabSpelenHand: 'Jeu & Donne',
    tabFrequentiestaatUitleg: 'Fréquences & Notes',
  },
} as const;

export interface TournamentTrainingProps {
  tournament?: HistoricalTournament;
  onBack?: () => void;
  taal?: 'nl' | 'en' | 'fr';
  initialPresetResult?: RollingMatchpointStandSummary;
  rawRrsText?: string;
  initialBoardIndex?: number;
  initialBoardCount?: number;
  initialStanding?: RollingTournamentStanding;
  initialShowAllAnalyses?: boolean;
  initialBoardTab?: 'spelen' | 'resultaten';
  initialScoringMethod?: ToernooiTelMethode;
  scoringFormat?: ToernooiTelMethode;
  onScoringFormatChange?: (method: ToernooiTelMethode) => void;
  hideTopScoringBar?: boolean;
  onSelectBoard?: (boardNumber: number) => void;
  onOpenAtGameTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onOpenAtBoardTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
  onCloseTournament?: () => void;
  standing?: RollingTournamentStanding;
  onStandingChange?: (standing: RollingTournamentStanding) => void;
  activeBoardIndex?: number;
  onActiveBoardChange?: (index: number) => void;
  spelerPaarNummer?: number;
  alleenZuid?: boolean;
  onAlleenZuidChange?: (val: boolean) => void;
}

export function vereistVoortijdigAfsluitBevestiging(
  standing: Pick<RollingTournamentStanding, 'playedBoardsCount' | 'totalBoards'>
): boolean {
  return standing.playedBoardsCount > 0 && standing.playedBoardsCount < standing.totalBoards;
}

function triggerDownload(content: string, filename: string, mimeType = 'text/plain'): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function normalizeCompactRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

function CompactToernooiHand({
  hand,
  windrichting,
  label,
}: {
  hand: Hand;
  windrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
  label?: string;
}): ReactElement {
  const { taal } = useTranslation();
  const kaartSet = getStoredPreferences().kaartSet ?? 'set1-2color';
  const genormaliseerd = hand.map((k) => ({
    kleur: k.kleur,
    rang: normalizeCompactRang(k.rang),
  }));
  const beoordeling = evaluerenHand(genormaliseerd);

  const perKleur: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };
  for (const k of genormaliseerd) {
    perKleur[k.kleur].push(k);
  }
  for (const kleur of KLEUR_VOLGORDE) {
    perKleur[kleur].sort((a, b) => RANG_VOLGORDE[b.rang] - RANG_VOLGORDE[a.rang]);
  }

  return (
    <div
      data-testid={`compact-hand-${windrichting.toLowerCase()}`}
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 p-3 text-slate-900 dark:text-slate-100 space-y-2"
    >
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/80 pb-1.5 text-xs">
        <span className="font-bold text-slate-900 dark:text-white tracking-tight">{label ?? windrichting}</span>
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
          <strong className="text-[#1E5631] dark:text-emerald-400">{beoordeling.hcp}</strong> HCP · {beoordeling.vorm}
        </span>
      </div>
      <div className="space-y-1 text-xs">
        {KLEUR_VOLGORDE.map((kleur) => {
          const kaarten = perKleur[kleur];
          const suitColorClass = getSuitColorClass(kleur, kaartSet);
          const symboolClass =
            suitColorClass.includes('text-slate-900') ? 'text-slate-900 dark:text-slate-100' : suitColorClass;
          const kleurNaam = KLEUR_VERTALINGEN[taal]?.[kleur]?.naam ?? kleur;
          return (
            <div key={kleur} className="flex items-baseline gap-2 leading-snug">
              <span
                className={`w-4 shrink-0 text-center font-bold text-sm select-none ${symboolClass}`}
                title={kleurNaam}
                aria-label={kleurNaam}
              >
                {KLEUR_SYMBOLEN[kleur]}
              </span>
              <span className="font-mono font-semibold tracking-wide text-slate-900 dark:text-slate-100">
                {kaarten.length === 0
                  ? '—'
                  : kaarten.map((k) => formatHonneur(k.rang, taal)).join(' ')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatPerformanceRating(
  playedCount: number,
  percentage: number,
  taal: 'nl' | 'en' | 'fr'
): string {
  if (playedCount === 0) {
    if (taal === 'en') return 'No boards played yet';
    if (taal === 'fr') return "Aucune donne jouée pour l'instant";
    return 'Nog geen spellen gespeeld';
  }
  if (percentage >= 60.0) {
    if (taal === 'en') return 'Excellent (Above tournament average)';
    if (taal === 'fr') return 'Excellent (Au-dessus de la moyenne)';
    return 'Uitstekend (Boven toernooigemiddelde)';
  }
  if (percentage >= 52.0) {
    if (taal === 'en') return 'Good (Above tournament average)';
    if (taal === 'fr') return 'Bon (Au-dessus de la moyenne)';
    return 'Goed (Boven toernooigemiddelde)';
  }
  if (percentage >= 48.0) {
    if (taal === 'en') return 'Average (Around tournament average)';
    if (taal === 'fr') return 'Moyen (Autour de la moyenne)';
    return 'Gemiddeld (Rond toernooigemiddelde)';
  }
  if (percentage >= 40.0) {
    if (taal === 'en') return 'Fair (Below tournament average)';
    if (taal === 'fr') return 'Médiocre (Sous la moyenne)';
    return 'Matig (Onder toernooigemiddelde)';
  }
  if (taal === 'en') return 'Poor (Below tournament average)';
  if (taal === 'fr') return 'Faible (Sous la moyenne)';
  return 'Zwak (Onder toernooigemiddelde)';
}

function formatRankSummaryVoorTaal(
  freqResult: { rankSummary: string; rankSummaryMeta?: import('../../engine/tournament/historicalTournament').RankSummaryMeta },
  taal: 'nl' | 'en' | 'fr'
): string {
  const meta = freqResult.rankSummaryMeta;
  const nsKort = taal === 'nl' ? 'NZ' : 'NS';
  if (meta) {
    const pctStr =
      'pctNs' in meta
        ? taal === 'en'
          ? meta.pctNs.toFixed(1)
          : meta.pctNs.toFixed(1).replace('.', ',')
        : '';
    switch (meta.kind) {
      case 'exact':
        if (taal === 'en') {
          return `Tied with ${meta.pairCount} ${meta.pairCount === 1 ? 'pair' : 'pairs'} in the results (${pctStr}% ${nsKort})`;
        }
        if (taal === 'fr') {
          return `À égalité avec ${meta.pairCount} ${meta.pairCount === 1 ? 'paire' : 'paires'} (${pctStr} % ${nsKort})`;
        }
        return `Gelijk aan ${meta.pairCount} ${meta.pairCount === 1 ? 'paar' : 'paren'} in de uitslag (${pctStr}% ${nsKort})`;
      case 'top':
        if (taal === 'en') return `Top board! Better than the entire field (100.0% ${nsKort})`;
        if (taal === 'fr') return `Top ! Meilleur que l’ensemble du tournoi (100,0 % ${nsKort})`;
        return `Topscore! Beter dan het gehele toernooiveld (100,0% ${nsKort})`;
      case 'zero':
        if (taal === 'en') return `Zero board (0.0% ${nsKort})`;
        if (taal === 'fr') return `Zéro (0,0 % ${nsKort})`;
        return `Nulscore (0,0% ${nsKort})`;
      case 'interpolated':
        if (taal === 'en') return `Interpolated result: ${pctStr}% ${nsKort}`;
        if (taal === 'fr') return `Résultat interpolé : ${pctStr} % ${nsKort}`;
        return `Geïnterpoleerd resultaat: ${pctStr}% ${nsKort}`;
      case 'dds_par': {
        const parStr = `${meta.parScoreNs >= 0 ? '+' : ''}${meta.parScoreNs}`;
        if (taal === 'en') return `DDS Benchmark: Par score achieved (${parStr} pts | Par: ${meta.optimumContract})`;
        if (taal === 'fr') return `Benchmark DDS : Score Par atteint (${parStr} pts | Par : ${meta.optimumContract})`;
        return `DDS-Benchmark: Par-score behaald (${parStr} pt | Optimum: ${meta.optimumContract})`;
      }
      case 'dds_above': {
        const parStr = `${meta.parScoreNs >= 0 ? '+' : ''}${meta.parScoreNs}`;
        if (taal === 'en') return `DDS Benchmark: Par score beaten (+${meta.diff} pts vs Par ${parStr} | Par: ${meta.optimumContract})`;
        if (taal === 'fr') return `Benchmark DDS : Score Par dépassé (+${meta.diff} pts vs Par ${parStr} | Par : ${meta.optimumContract})`;
        return `DDS-Benchmark: Par-score overtroffen (+${meta.diff} pt vs Par ${parStr} pt | Optimum: ${meta.optimumContract})`;
      }
      case 'dds_below': {
        const parStr = `${meta.parScoreNs >= 0 ? '+' : ''}${meta.parScoreNs}`;
        if (taal === 'en') return `DDS Benchmark: Below Par score (${meta.diff} pts vs Par ${parStr} | Par: ${meta.optimumContract})`;
        if (taal === 'fr') return `Benchmark DDS : Sous le score Par (${meta.diff} pts vs Par ${parStr} | Par : ${meta.optimumContract})`;
        return `DDS-Benchmark: Onder Par-score (${meta.diff} pt vs Par ${parStr} pt | Optimum: ${meta.optimumContract})`;
      }
    }
  }
  return freqResult.rankSummary;
}

export function TournamentTraining({
  tournament: tournamentProp,
  initialPresetResult,
  taal: taalProp,
  rawRrsText,
  initialBoardIndex = 0,
  initialBoardCount,
  initialStanding,
  initialShowAllAnalyses = false,
  initialBoardTab,
  initialScoringMethod,
  scoringFormat,
  onScoringFormatChange,
  hideTopScoringBar = false,
  onSelectBoard,
  onOpenAtGameTable,
  onOpenAtBoardTable,
  onReplayBoardInAnalysetafel,
  onCloseTournament,
  standing: standingProp,
  onStandingChange,
  activeBoardIndex: activeBoardIndexProp,
  onActiveBoardChange,
  spelerPaarNummer,
  alleenZuid: alleenZuidProp,
  onAlleenZuidChange,
}: TournamentTrainingProps): ReactElement {
  const { taal: i18nTaal } = useTranslation();
  const taal = taalProp ?? i18nTaal;
  const txt = TRAINING_UI_TEKSTEN[taal] ?? TRAINING_UI_TEKSTEN.nl;
  const [alleenZuidLocal, setAlleenZuidLocal] = useState<boolean>(alleenZuidProp ?? false);
  const isAlleenZuid = Boolean(alleenZuidProp ?? alleenZuidLocal);

  const tournament = useMemo<HistoricalTournament>(() => {
    if (tournamentProp) return tournamentProp;
    const presetBoards: HistoricalBoard[] = (initialPresetResult?.boards ?? [{ boardNumber: 1 }]).map(
      (b, idx) => ({
        boardNumber: b.boardNumber ?? idx + 1,
        dealer: (['N', 'E', 'S', 'W'] as const)[idx % 4]!,
        vulnerability: (['None', 'NS', 'EW', 'All'] as const)[idx % 4]!,
        deal: { north: [], east: [], south: [], west: [] },
        bids: [],
        frequencies: [],
      })
    );
    return {
      id: 'preset-toernooi',
      title: 'Toernooi',
      event: 'Toernooi',
      numBoards: presetBoards.length,
      boards: presetBoards,
    };
  }, [tournamentProp, initialPresetResult]);

  // Standaard 24 borden laden, tenzij anders geconfigureerd
  const [trackedTournamentId, setTrackedTournamentId] = useState<string>(tournament.id);
  const [boardCount, setBoardCount] = useState<number>(() => {
    const defaultCount = initialBoardCount ?? 24;
    return Math.min(Math.max(1, defaultCount), tournament.boards.length);
  });

  useEffect(() => {
    const defaultCount = initialBoardCount ?? 24;
    setBoardCount(Math.min(Math.max(1, defaultCount), tournament.boards.length));
  }, [tournament, initialBoardCount]);

  const visibleBoards = useMemo(() => {
    return tournament.boards.slice(0, boardCount);
  }, [tournament.boards, boardCount]);

  const [internalActiveBoardIdx, setInternalActiveBoardIdx] = useState<number>(() =>
    Math.max(0, Math.min(activeBoardIndexProp ?? initialBoardIndex, visibleBoards.length - 1))
  );

  const presetStanding = useMemo<RollingTournamentStanding | undefined>(() => {
    if (!initialPresetResult) return undefined;
    const results: Record<number, BoardPlayResult> = {};
    for (const row of initialPresetResult.boards) {
      const seat = row.playerSeat ?? (row.playedLine === 'EW' ? 'W' : 'S');
      const isEW = seat === 'E' || seat === 'W';
      const lijn: SpelerLijn = isEW ? 'EW' : 'NS';
      const pctNs = row.matchpointPctNs;
      const pctEw = Number((100 - pctNs).toFixed(1));
      const pScore = row.playerScore ?? (isEW ? -row.playerScoreNs : row.playerScoreNs);
      const pPct = row.playerPct ?? (isEW ? pctEw : pctNs);
      const pImp = row.playerImp ?? (isEW ? -row.impNs : row.impNs);
      results[row.boardNumber] = {
        boardNumber: row.boardNumber,
        scoreNs: row.playerScoreNs,
        scoreEw: -row.playerScoreNs,
        matchpointPctNs: pctNs,
        matchpointPctEw: pctEw,
        impNs: row.impNs,
        playerSeat: seat,
        playedLine: lijn,
        playerScore: pScore,
        playerPct: pPct,
        playerImp: pImp,
        contract: row.contract,
        declarer: row.declarer,
        tricks: row.tricks,
        rankSummary: `${pPct.toFixed(1)}%`,
      };
    }
    const playedCount = initialPresetResult.boards.length;
    const sumPct = initialPresetResult.boards.reduce((acc, r) => acc + r.playerPct, 0);
    return {
      tournamentId: tournament.id,
      totalBoards: Math.max(boardCount, playedCount),
      playedBoardsCount: playedCount,
      unplayedBoardsCount: Math.max(0, boardCount - playedCount),
      rollingPercentage: initialPresetResult.rollingPercentage,
      totalMatchpointsPctSum: Number(sumPct.toFixed(1)),
      results,
      performanceRating: formatPerformanceRating(
        playedCount,
        initialPresetResult.rollingPercentage,
        taal
      ),
    };
  }, [initialPresetResult, tournament.id, boardCount, taal]);

  // Controleer of een meegegeven standing daadwerkelijk bij dit toernooi hoort
  const validStandingProp =
    standingProp && (!standingProp.tournamentId || standingProp.tournamentId === tournament.id)
      ? standingProp
      : undefined;

  const validInitialStanding =
    (initialStanding &&
    (!initialStanding.tournamentId || initialStanding.tournamentId === tournament.id)
      ? initialStanding
      : undefined) ?? presetStanding;

  const bouwStandingVoorModus = (
    basis: RollingTournamentStanding,
    fallbackPaar?: number
  ): RollingTournamentStanding => {
    const next: RollingTournamentStanding = {
      ...basis,
      tournamentId: tournament.id,
    };
    if (isAlleenZuid) {
      delete next.spelerPaarNummer;
      return next;
    }
    const paar = basis.spelerPaarNummer ?? fallbackPaar;
    if (paar !== undefined) {
      next.spelerPaarNummer = paar;
    }
    return next;
  };

  // Live toernooistand (rolling score accumulatie)
  const [internalStanding, setInternalStanding] = useState<RollingTournamentStanding>(() => {
    if (validStandingProp) {
      return bouwStandingVoorModus(validStandingProp, spelerPaarNummer);
    }
    if (validInitialStanding) {
      return bouwStandingVoorModus(
        {
          ...validInitialStanding,
          totalBoards: boardCount,
          unplayedBoardsCount: Math.max(0, boardCount - validInitialStanding.playedBoardsCount),
        },
        spelerPaarNummer
      );
    }
    return createInitialTournamentStanding(
      boardCount,
      tournament.id,
      !isAlleenZuid && spelerPaarNummer !== undefined ? { spelerPaarNummer } : undefined
    );
  });

  // Handmatig onthulde borden (wanneer speler expliciet spoilers onthult vóór spelen)
  const [manuallyRevealedBoards, setManuallyRevealedBoards] = useState<Record<number, boolean>>({});
  // Studieboek-modus: ontgrendel alle RRS-analyses
  const [showAllAnalyses, setShowAllAnalyses] = useState<boolean>(initialShowAllAnalyses);
  const [actieveBordTab, setActieveBordTab] = useState<'spelen' | 'resultaten'>(() => {
    const startIdx = Math.max(
      0,
      Math.min(activeBoardIndexProp ?? internalActiveBoardIdx, visibleBoards.length - 1)
    );
    const startBoardNum = (visibleBoards[startIdx] || visibleBoards[0])?.boardNumber;
    const startStanding = validStandingProp ?? validInitialStanding;
    const isStartPlayed =
      startBoardNum !== undefined && startStanding?.results[startBoardNum] !== undefined;
    return initialBoardTab ?? (isStartPlayed || initialShowAllAnalyses ? 'resultaten' : 'spelen');
  });

  const defaultScoringMethod = useMemo<ToernooiTelMethode>(() => {
    if (initialScoringMethod) return initialScoringMethod;
    if (tournament.scoringType === 'butler') return 'butler';
    if (isViertallenTournament(tournament)) return 'viertallen';
    return 'matchpoints';
  }, [initialScoringMethod, tournament]);

  const [internalScoringMethod, setInternalScoringMethod] =
    useState<ToernooiTelMethode>(defaultScoringMethod);
  const scoringMethod: ToernooiTelMethode = scoringFormat ?? internalScoringMethod;

  const setScoringMethod = (next: ToernooiTelMethode) => {
    setInternalScoringMethod(next);
    onScoringFormatChange?.(next);
  };

  // Als het toernooi wisselt op een gemounte component, reset alle toernooivoortgang en onthulde borden direct
  if (trackedTournamentId !== tournament.id) {
    const freshCount = Math.min(Math.max(1, initialBoardCount ?? 24), tournament.boards.length);
    setTrackedTournamentId(tournament.id);
    setBoardCount(freshCount);
    setInternalActiveBoardIdx(0);
    setInternalStanding(
      validStandingProp
        ? bouwStandingVoorModus(validStandingProp, spelerPaarNummer)
        : createInitialTournamentStanding(
            freshCount,
            tournament.id,
            !isAlleenZuid && spelerPaarNummer !== undefined ? { spelerPaarNummer } : undefined
          )
    );
    setManuallyRevealedBoards({});
    setShowAllAnalyses(initialShowAllAnalyses);
    const firstBoardNum = tournament.boards[0]?.boardNumber;
    const isFirstPlayed =
      firstBoardNum !== undefined && validStandingProp?.results[firstBoardNum] !== undefined;
    setActieveBordTab(
      initialBoardTab ?? (isFirstPlayed || initialShowAllAnalyses ? 'resultaten' : 'spelen')
    );
    setInternalScoringMethod(
      initialScoringMethod ??
        (tournament.scoringType === 'butler'
          ? 'butler'
          : isViertallenTournament(tournament)
            ? 'viertallen'
            : 'matchpoints')
    );
  }

  const activeBoardIdx =
    activeBoardIndexProp !== undefined
      ? Math.max(0, Math.min(activeBoardIndexProp, visibleBoards.length - 1))
      : internalActiveBoardIdx;

  const setActiveBoardIdx = (newIdx: number) => {
    setInternalActiveBoardIdx(newIdx);
    onActiveBoardChange?.(newIdx);
    if (visibleBoards[newIdx]) {
      onSelectBoard?.(visibleBoards[newIdx].boardNumber);
    }
  };

  const activeInternalStanding =
    internalStanding.tournamentId && internalStanding.tournamentId !== tournament.id
      ? createInitialTournamentStanding(
          boardCount,
          tournament.id,
          !isAlleenZuid && spelerPaarNummer !== undefined ? { spelerPaarNummer } : undefined
        )
      : internalStanding;

  const standing = validStandingProp ?? activeInternalStanding;
  const actiefPaarNummer = isAlleenZuid ? undefined : (standing.spelerPaarNummer ?? spelerPaarNummer);

  const isViertallen = scoringMethod === 'viertallen';
  const isButler = scoringMethod === 'butler';
  const teamsStanding = useMemo(
    () =>
      berekenTeamsMatchStanding(tournament, standing.results, {
        spelerPaarNummer: actiefPaarNummer,
      }),
    [tournament, standing.results, actiefPaarNummer]
  );
  const butlerStanding = useMemo(
    () =>
      berekenButlerToernooiStand(tournament, standing.results, {
        spelerPaarNummer: actiefPaarNummer,
      }),
    [tournament, standing.results, actiefPaarNummer]
  );

  const setStanding = (
    updater:
      | RollingTournamentStanding
      | ((prev: RollingTournamentStanding) => RollingTournamentStanding)
  ) => {
    const computed = typeof updater === 'function' ? updater(standing) : updater;
    const nextStanding: RollingTournamentStanding = {
      ...computed,
      tournamentId: tournament.id,
    };
    if (isAlleenZuid) {
      delete nextStanding.spelerPaarNummer;
    }
    setInternalStanding(nextStanding);
    onStandingChange?.(nextStanding);
  };

  const handleBoardCountChange = (newCount: number) => {
    const validCount = Math.min(Math.max(1, newCount), tournament.boards.length);
    setBoardCount(validCount);
    setActiveBoardIdx(Math.min(activeBoardIdx, validCount - 1));
    setStanding((prev) => ({
      ...prev,
      totalBoards: validCount,
      unplayedBoardsCount: Math.max(0, validCount - prev.playedBoardsCount),
    }));
  };

  const [downloadModalOpen, setDownloadModalOpen] = useState<boolean>(false);
  const [closeModalOpen, setCloseModalOpen] = useState<boolean>(false);

  // Active board (uit de zichtbare bordenlijst)
  const currentBoard: HistoricalBoard = visibleBoards[activeBoardIdx] || visibleBoards[0];

  const currentBordPositie = useMemo(() => {
    if (isAlleenZuid) {
      return {
        lijn: 'NS' as SpelerLijn,
        spelerPositieNl: 'Zuid' as const,
        spelerPositieEn: 'south' as const,
      };
    }
    return haalSpelerPositieVoorBord(actiefPaarNummer, currentBoard.boardNumber);
  }, [isAlleenZuid, actiefPaarNummer, currentBoard.boardNumber]);

  const isCurrentEw = currentBordPositie.lijn === 'EW';
  const getBoardLine = (boardNumber: number, existingLine?: SpelerLijn): SpelerLijn => {
    if (isAlleenZuid) return 'NS';
    return existingLine ?? haalSpelerPositieVoorBord(actiefPaarNummer, boardNumber).lijn;
  };

  // Gegevens van het gespeelde resultaat op dit specifieke bord (indien aanwezig)
  const currentBoardResult = standing.results[currentBoard.boardNumber];
  const isCurrentBoardPlayed = currentBoardResult !== undefined;
  const isCurrentBoardRevealed =
    isCurrentBoardPlayed || !!manuallyRevealedBoards[currentBoard.boardNumber] || showAllAnalyses;

  const [trackedPlayedBoardKey, setTrackedPlayedBoardKey] = useState<string>(
    `${currentBoard.boardNumber}:${isCurrentBoardPlayed ? '1' : '0'}`
  );
  const currentPlayedBoardKey = `${currentBoard.boardNumber}:${isCurrentBoardPlayed ? '1' : '0'}`;
  if (trackedPlayedBoardKey !== currentPlayedBoardKey) {
    const [prevBoardStr, prevPlayedStr] = trackedPlayedBoardKey.split(':');
    setTrackedPlayedBoardKey(currentPlayedBoardKey);
    if (
      prevBoardStr === String(currentBoard.boardNumber) &&
      prevPlayedStr === '0' &&
      isCurrentBoardPlayed &&
      !initialBoardTab
    ) {
      setActieveBordTab('resultaten');
    }
  }

  // Alleen bij .rrs-toernooien tonen (nooit bij .pbn, .lin of .dlm)
  const isRrsTournament = useMemo(
    () =>
      tournament.sourceFormat === 'rrs' ||
      (!tournament.sourceFormat &&
        visibleBoards.some(
          (b) =>
            Boolean(b.maxResult) ||
            Boolean(b.recommendedBidding && b.recommendedBidding.length > 0)
        )),
    [tournament.sourceFormat, visibleBoards]
  );

  const handleReplayInAnalysetafel = (board: HistoricalBoard, boardIdx: number) => {
    if (onReplayBoardInAnalysetafel) {
      onReplayBoardInAnalysetafel(board, boardIdx);
      return;
    }
    const completed = historicalBoardToCompletedGame(board, tournament.title);
    addCompletedGame(completed);
    setActiveGameId(completed.id);
  };

  // Input state voor de score op dit bord (uit eigen perspectief: NZ of OW; NOOIT geheime uitslagen tonen vóór spelen)
  const [scoreInput, setScoreInput] = useState<number>(() => {
    if (currentBoardResult) {
      const ew = getBoardLine(currentBoard.boardNumber, currentBoardResult.playedLine) === 'EW';
      return ew ? -currentBoardResult.scoreNs : currentBoardResult.scoreNs;
    }
    if (manuallyRevealedBoards[currentBoard.boardNumber]) {
      const raw = currentBoard.scoreNs ?? 0;
      return isCurrentEw ? -raw : raw;
    }
    return 0;
  });

  const [contractInput, setContractInput] = useState<string>(() => {
    if (currentBoardResult?.contract) return currentBoardResult.contract;
    if (manuallyRevealedBoards[currentBoard.boardNumber]) return currentBoard.contract ?? '';
    return '';
  });

  const [declarerInput, setDeclarerInput] = useState<'N' | 'S' | 'E' | 'W'>(() => {
    if (currentBoardResult?.declarer) return currentBoardResult.declarer;
    if (manuallyRevealedBoards[currentBoard.boardNumber]) return currentBoard.declarer ?? 'S';
    return 'S';
  });

  // Synchroniseer formuliervelden wanneer het actieve bord of de toernooistand van buitenaf wijzigt
  useEffect(() => {
    if (currentBoardResult) {
      const ew = getBoardLine(currentBoard.boardNumber, currentBoardResult.playedLine) === 'EW';
      setScoreInput(ew ? -currentBoardResult.scoreNs : currentBoardResult.scoreNs);
      setContractInput(currentBoardResult.contract ?? '');
      setDeclarerInput(currentBoardResult.declarer ?? 'S');
    } else if (manuallyRevealedBoards[currentBoard.boardNumber]) {
      const raw = currentBoard.scoreNs ?? 0;
      setScoreInput(isCurrentEw ? -raw : raw);
      setContractInput(currentBoard.contract ?? '');
      setDeclarerInput(currentBoard.declarer ?? 'S');
    } else {
      setScoreInput(0);
      setContractInput('');
      setDeclarerInput('S');
    }
  }, [tournament.id, currentBoard.boardNumber, currentBoardResult, manuallyRevealedBoards, isCurrentEw]);

  // Wanneer bord wisselt, synchroniseer formuliervelden zonder spoilers te lekken
  const handleSelectBoard = (newIdx: number) => {
    setActiveBoardIdx(newIdx);
    const targetBoard = visibleBoards[newIdx] || visibleBoards[0];
    const existingResult = standing.results[targetBoard.boardNumber];
    const targetEw = getBoardLine(targetBoard.boardNumber, existingResult?.playedLine) === 'EW';
    const isTargetRevealed = existingResult !== undefined || !!manuallyRevealedBoards[targetBoard.boardNumber];
    const targetScore = existingResult
      ? existingResult.scoreNs
      : (isTargetRevealed ? (targetBoard.scoreNs ?? 0) : 0);
    setScoreInput(targetEw ? -targetScore : targetScore);
    setContractInput(existingResult?.contract ? existingResult.contract : (isTargetRevealed ? (targetBoard.contract ?? '') : ''));
    setDeclarerInput(existingResult?.declarer ? existingResult.declarer : (isTargetRevealed ? (targetBoard.declarer ?? 'S') : 'S'));
    setActieveBordTab(isTargetRevealed || showAllAnalyses ? 'resultaten' : 'spelen');
  };

  const handleRevealCurrentBoard = () => {
    setManuallyRevealedBoards((prev) => ({
      ...prev,
      [currentBoard.boardNumber]: true,
    }));
    if (!currentBoardResult) {
      const raw = currentBoard.scoreNs ?? 0;
      setScoreInput(isCurrentEw ? -raw : raw);
      setContractInput(currentBoard.contract ?? '');
      setDeclarerInput(currentBoard.declarer ?? 'S');
    }
  };

  const scoreNsForEval = isCurrentEw ? -scoreInput : scoreInput;

  // Evalueer de huidige score tegen de frequentiestaat van het bord (met veilige fallback als er geen frequenties én geen volledige deal zijn)
  const freqResult: ScoreFrequencyResult = useMemo(() => {
    const hasFreqs = Boolean(currentBoard.frequencies && currentBoard.frequencies.length > 0);
    const hasFullDeal =
      currentBoard.deal.north.length === 13 &&
      currentBoard.deal.east.length === 13 &&
      currentBoard.deal.south.length === 13 &&
      currentBoard.deal.west.length === 13;
    if (!hasFreqs && !hasFullDeal) {
      const pctNs = currentBoardResult?.matchpointPctNs ?? 50.0;
      const pctEw = currentBoardResult?.matchpointPctEw ?? Number((100 - pctNs).toFixed(1));
      return {
        scoreNs: scoreNsForEval,
        scoreEw: -scoreNsForEval,
        matchpointPctNs: pctNs,
        matchpointPctEw: pctEw,
        matchedRow: null,
        rankSummary: currentBoardResult?.rankSummary ?? `${pctNs.toFixed(1)}% NS`,
        educationalHint: currentBoard.commentNl ?? '',
      };
    }
    return evaluateScoreAgainstFrequency(currentBoard, scoreNsForEval);
  }, [currentBoard, scoreNsForEval, currentBoardResult]);

  // Evalueer de huidige score volgens Butler-telling t.o.v. de datumscore van het bord
  const currentBoardButlerEval = useMemo(() => {
    const zaalScores = haalZaalScoresUitBord(currentBoard);
    const rawEval = berekenButlerVoorSpel(scoreNsForEval, zaalScores);
    if (!isCurrentEw) {
      return rawEval;
    }
    return {
      ...rawEval,
      datumScore: -rawEval.datumScore,
      verschil: -rawEval.verschil,
      imps: -rawEval.imps,
    };
  }, [currentBoard, scoreNsForEval, isCurrentEw]);

  // Sla behaalde score op in de rolling standing
  const handleSaveResult = () => {
    const scoreNsToSave = isCurrentEw ? -scoreInput : scoreInput;
    setStanding((prev) =>
      recordBoardResult(prev, currentBoard, scoreNsToSave, {
        contract: contractInput,
        declarer: declarerInput,
        playedLine: currentBordPositie.lijn,
      })
    );
    setActieveBordTab('resultaten');
  };

  // Verwijder opgeslagen bordresultaat
  const handleResetCurrentBoard = () => {
    setStanding((prev) => resetBoardResult(prev, currentBoard.boardNumber));
    setScoreInput(0);
    setContractInput('');
    setDeclarerInput('S');
    setActieveBordTab(showAllAnalyses ? 'resultaten' : 'spelen');
  };

  // Reset complete toernooisessie (en kies nieuw verborgen paarnummer als clubrotatie actief is)
  const handleResetAll = () => {
    setManuallyRevealedBoards({});
    setShowAllAnalyses(false);
    setActieveBordTab('spelen');
    const nieuwPaar =
      !isAlleenZuid && actiefPaarNummer !== undefined ? kiesWillekeurigPaarNummer() : undefined;
    setStanding(
      resetAllResults(
        tournament.numBoards,
        tournament.id,
        nieuwPaar !== undefined ? { spelerPaarNummer: nieuwPaar } : undefined
      )
    );
  };

  // Download handlers
  const handleDownloadPbn = () => {
    const pbn = exportTournamentResultsAsPbn(tournament, standing);
    triggerDownload(pbn, `${tournament.id || 'toernooi'}.pbn`, 'application/x-bridge-pbn');
    setDownloadModalOpen(false);
  };

  const handleDownloadJson = () => {
    const json = exportTournamentResultsAsJson(tournament, standing);
    triggerDownload(json, `${tournament.id || 'toernooi'}-uitslag.json`, 'application/json');
    setDownloadModalOpen(false);
  };

  const handleDownloadRrs = () => {
    if (rawRrsText) {
      triggerDownload(rawRrsText, `${tournament.id || 'toernooi'}.rrs`, 'text/plain');
    } else {
      handleDownloadPbn();
    }
    setDownloadModalOpen(false);
  };

  return (
    <div data-testid="toernooi-trainingsmodus" className="space-y-4">
      {/* Standalone Telmethode-schakelaar (alleen wanneer niet al in de compacte bovenbalk van TournamentView getoond) */}
      {!hideTopScoringBar && (
        <div
          data-testid="telmethode-schakelaar"
          className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>{t('toernooiTelling.telmethodeLabel')}:</span>
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 gap-1">
            <button
              type="button"
              data-testid="telmethode-matchpoints-btn"
              onClick={() => setScoringMethod('matchpoints')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                scoringMethod === 'matchpoints'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t('toernooiTelling.parenMatchpoints')}
            </button>

            <button
              type="button"
              data-testid="telmethode-butler-btn"
              onClick={() => setScoringMethod('butler')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                scoringMethod === 'butler'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t('toernooiTelling.butlerImp')}
            </button>

            <button
              type="button"
              data-testid="telmethode-viertallen-btn"
              onClick={() => setScoringMethod('viertallen')}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                scoringMethod === 'viertallen'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t('toernooiTelling.viertallenImp')}
            </button>
          </div>
        </div>
      )}

      {/* Slanke Toernooi-banner: Viertallen Team-Scorebord OF Butler-Scorebord OF Rolling Percentage */}
      {isViertallen ? (
        <div
          data-testid="viertallen-team-scorebord"
          className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white shadow-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                <Trophy className="w-3 h-3 text-[#1E5631] dark:text-emerald-400" />
                <span>{isCurrentEw ? txt.viertallenBannerTitelEw : txt.viertallenBannerTitel}</span>
              </span>
              {actiefPaarNummer !== undefined && (
                <span
                  data-testid="toernooi-paar-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30"
                >
                  {formatSpelerPaarTekst(actiefPaarNummer, taal)}
                </span>
              )}
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {tournament.title}
              </h2>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              {tournament.date && (
                <>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.date}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                <strong className="text-slate-900 dark:text-white">{tournament.numBoards}</strong> {txt.spellen}
              </span>
              {tournament.pairsCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.pairsCount}</strong> {txt.paren}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {standing.playedBoardsCount} / {standing.totalBoards} {txt.gespeeld.toLowerCase()}
              </span>
              <span className="sr-only">
                {t('toernooiTrainingExtra.jouwTeamOpenKamer')} vs.{' '}
                {t('toernooiTrainingExtra.tegenstandersGeslotenKamer')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-lg flex items-center gap-3">
              <div className="text-center">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {txt.teamstandImp}
                </span>
                <div className="flex items-center justify-center gap-1.5 font-mono font-black text-lg tabular-nums">
                  <span
                    className="text-[#1E5631] dark:text-emerald-400"
                    title={t('toernooiTrainingExtra.jouwTeamOpenKamer')}
                  >
                    {teamsStanding.jouwTeamImps}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500 font-normal">:</span>
                  <span
                    className="text-rose-600 dark:text-rose-400"
                    title={t('toernooiTrainingExtra.tegenstandersGeslotenKamer')}
                  >
                    {teamsStanding.tegenstanderImps}
                  </span>
                </div>
              </div>
              <div className="text-xs font-mono border-l border-slate-200 dark:border-slate-700 pl-3 space-y-0.5 tabular-nums">
                <div className={teamsStanding.saldoImps > 0 ? 'text-[#1E5631] dark:text-emerald-400 font-bold' : teamsStanding.saldoImps < 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-700 dark:text-slate-300 font-bold'}>
                  {txt.saldo}: {teamsStanding.saldoImps > 0 ? `+${teamsStanding.saldoImps}` : teamsStanding.saldoImps} IMP
                </div>
                {teamsStanding.vpJouwTeam !== undefined && teamsStanding.vpTegenstanders !== undefined && (
                  <div className="text-[10px] text-slate-600 dark:text-slate-300">
                    WBF VP: <strong className="text-slate-900 dark:text-white">{teamsStanding.vpJouwTeam} – {teamsStanding.vpTegenstanders}</strong>
                  </div>
                )}
                {standing.playedBoardsCount > 0 && (
                  <div className="text-[10px] text-[#1E5631] dark:text-emerald-400">
                    {teamsStanding.deltaTovOrigineel >= 0 ? `+${teamsStanding.deltaTovOrigineel}` : teamsStanding.deltaTovOrigineel} IMP {txt.tovOrigineel} ({teamsStanding.origOpenImps} – {teamsStanding.origTegenstanderImps} IMP)
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-2.5 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title={t('toernooiTrainingExtra.downloadBestand')}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{txt.download}</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white dark:border-slate-700 rounded-lg text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.wisScoresTitle')}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{txt.reset}</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-300 dark:bg-slate-800 dark:hover:bg-rose-950/80 dark:text-slate-200 dark:hover:text-rose-200 dark:border-slate-700 dark:hover:border-rose-700/60 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.toernooiAfsluitenTitle')}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{txt.afsluiten}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : isButler ? (
        <div
          data-testid="butler-scorebord"
          className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white shadow-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                <Trophy className="w-3 h-3 text-[#1E5631] dark:text-emerald-400" />
                <span>{t('toernooiTelling.butlerBadge')}</span>
              </span>
              {actiefPaarNummer !== undefined && (
                <span
                  data-testid="toernooi-paar-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30"
                >
                  {formatSpelerPaarTekst(actiefPaarNummer, taal)}
                </span>
              )}
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {tournament.title}
              </h2>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              {tournament.date && (
                <>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.date}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                <strong className="text-slate-900 dark:text-white">{tournament.numBoards}</strong> {txt.spellen}
              </span>
              {tournament.pairsCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.pairsCount}</strong> {txt.paren}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {standing.playedBoardsCount} / {standing.totalBoards} {txt.gespeeld.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-lg flex items-center gap-3">
              <div className="text-center">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {t('toernooiTelling.totaalStandImp')}
                </span>
                <div
                  data-testid="butler-totaal-imp"
                  className={`text-lg font-black font-mono tabular-nums ${
                    butlerStanding.totaalImps > 0
                      ? 'text-[#1E5631] dark:text-emerald-400'
                      : butlerStanding.totaalImps < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {formatButlerImp(butlerStanding.totaalImps)}
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 pl-3 tabular-nums">
                {t('toernooiTelling.gemiddeldPerSpel', {
                  gem:
                    butlerStanding.gemiddeldImpsPerSpel > 0
                      ? `+${butlerStanding.gemiddeldImpsPerSpel.toFixed(1).replace('.', ',')}`
                      : butlerStanding.gemiddeldImpsPerSpel.toFixed(1).replace('.', ','),
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-2.5 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title={t('toernooiTrainingExtra.downloadBestand')}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{txt.download}</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white dark:border-slate-700 rounded-lg text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.wisScoresTitle')}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{txt.reset}</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-300 dark:bg-slate-800 dark:hover:bg-rose-950/80 dark:text-slate-200 dark:hover:text-rose-200 dark:border-slate-700 dark:hover:border-rose-700/60 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.toernooiAfsluitenTitle')}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{txt.afsluiten}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          data-testid="rolling-percentage-banner"
          className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white shadow-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/10 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                <Trophy className="w-3 h-3 text-[#1E5631] dark:text-emerald-400" />
                <span>{isRrsTournament ? 'RRS' : 'PBN'} · {isCurrentEw ? txt.windLang.W : txt.windLang.S}</span>
              </span>
              {actiefPaarNummer !== undefined && (
                <span
                  data-testid="toernooi-paar-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30"
                >
                  {formatSpelerPaarTekst(actiefPaarNummer, taal)}
                </span>
              )}
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {tournament.title}
              </h2>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              {tournament.date && (
                <>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.date}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>
                <strong className="text-slate-900 dark:text-white">{tournament.numBoards}</strong> {txt.spellen}
              </span>
              {tournament.pairsCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{tournament.pairsCount}</strong> {txt.paren}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {standing.playedBoardsCount} / {standing.totalBoards} {txt.gespeeld.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-lg flex items-center gap-3 tabular-nums">
              <div className="text-center">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-200 uppercase tracking-wider block">
                  {txt.gemiddelde}
                </span>
                <div className="text-lg font-black font-mono text-[#1E5631] dark:text-emerald-300">
                  {standing.rollingPercentage.toFixed(1).replace('.', ',')}%
                </div>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-200 border-l border-slate-200 dark:border-slate-700 pl-3">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {formatPerformanceRating(standing.playedBoardsCount, standing.rollingPercentage, taal)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-300 font-mono">
                  MP%: {standing.totalMatchpointsPctSum.toFixed(1).replace('.', ',')}%
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-2.5 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                title={t('toernooiTrainingExtra.downloadBestand')}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{txt.download}</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white dark:border-slate-700 rounded-lg text-xs transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.wisScoresTitle')}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{txt.reset}</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-300 dark:bg-slate-800 dark:hover:bg-rose-950/80 dark:text-slate-200 dark:hover:text-rose-200 dark:border-slate-700 dark:hover:border-rose-700/60 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  title={t('toernooiTrainingExtra.toernooiAfsluitenTitle')}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{txt.afsluiten}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {isBridgePlusTournament(tournament) && (
        <BridgePlusAttribution variant="tournament" taal={taal} />
      )}

      {/* Download Modal / Dropdown Dialog */}
      {downloadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {txt.downloadModalTitel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              {txt.downloadModalTekst}
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDownloadPbn}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{txt.pbnFormaatLabel}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {txt.pbnFormaatUitleg}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">.pbn</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{txt.jsonFormaatLabel}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {txt.jsonFormaatUitleg}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">.json</span>
              </button>

              {rawRrsText && (
                <button
                  type="button"
                  onClick={handleDownloadRrs}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 text-purple-700 dark:text-purple-400" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{txt.rrsFormaatLabel}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {txt.rrsFormaatUitleg}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400">.rrs</span>
                </button>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {txt.sluitenBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bevestigingsmodal bij voortijdig afsluiten */}
      {closeModalOpen && onCloseTournament && (
        <div
          data-testid="toernooi-afsluiten-modal"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <LogOut className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {txt.afsluitenModalTitel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {txt.afsluitenBevestigingTekst(
                standing.playedBoardsCount,
                standing.totalBoards,
                standing.rollingPercentage.toFixed(1).replace('.', ',')
              )}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                data-testid="annuleer-toernooi-afsluiten-btn"
                onClick={() => setCloseModalOpen(false)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {txt.annulerenBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseModalOpen(false);
                  setDownloadModalOpen(true);
                }}
                className="px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{txt.eerstDownloadenBtn}</span>
              </button>
              <button
                type="button"
                data-testid="bevestig-toernooi-afsluiten-btn"
                onClick={() => {
                  setCloseModalOpen(false);
                  onCloseTournament();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                {txt.definitiefAfsluitenBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Elegante Bord-stepper op één slanke regel (◀ · Bord X / Y select · ▶ · Speel aan Speeltafel) */}
      <div
        data-testid="bord-stepper-balk"
        className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-3 tabular-nums"
      >
        <div
          data-testid="bord-selector-grid"
          className="flex flex-wrap items-center gap-2"
        >
          {/* Vorig bord (◀) */}
          <button
            type="button"
            data-testid="bord-stepper-prev-btn"
            disabled={activeBoardIdx <= 0}
            onClick={() => handleSelectBoard(Math.max(0, activeBoardIdx - 1))}
            title={txt.vorigBord}
            aria-label={txt.vorigBord}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer inline-flex items-center justify-center"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="sr-only">◀</span>
          </button>

          {/* Compacte Bord-kiezer / teller (uitklapmenu) */}
          <select
            data-testid="bord-stepper-select"
            aria-label={`${txt.bordPrefix} ${currentBoard.boardNumber} / ${visibleBoards.length}`}
            value={activeBoardIdx}
            onChange={(e) => handleSelectBoard(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg border border-emerald-700/50 dark:border-emerald-500/50 bg-emerald-50/80 dark:bg-emerald-950/40 text-xs font-mono font-bold text-slate-900 dark:text-slate-100 cursor-pointer focus:outline-hidden focus:border-emerald-700 tabular-nums"
          >
            {visibleBoards.map((b, idx) => {
              const playRes = standing.results[b.boardNumber];
              const isPlayed = playRes !== undefined;
              const teamComp = teamsStanding.boardComparisons.find((c) => c.boardNumber === b.boardNumber);
              const butlerComp = butlerStanding.boardResults.find((r) => r.boardNumber === b.boardNumber);
              const teamImps = teamComp?.imps ?? 0;
              const bordPct =
                isPlayed && getBoardLine(b.boardNumber, playRes.playedLine) === 'EW'
                  ? playRes.matchpointPctEw
                  : playRes?.matchpointPctNs ?? 0;
              const statusSuffix = isPlayed
                ? isViertallen
                  ? ` · ✓ ${teamImps > 0 ? `+${teamImps}` : teamImps} IMP`
                  : isButler
                  ? ` · ✓ ${formatButlerImp(butlerComp?.imps ?? 0)}`
                  : ` · ✓ ${bordPct.toFixed(1).replace('.', ',')}%`
                : ` · ${txt.open}`;
              return (
                <option key={b.boardNumber} value={idx}>
                  {`${txt.bordPrefix} ${b.boardNumber} / ${visibleBoards.length}${statusSuffix}`}
                </option>
              );
            })}
          </select>

          {/* Volgend bord (▶) */}
          <button
            type="button"
            data-testid="bord-stepper-next-btn"
            disabled={activeBoardIdx >= visibleBoards.length - 1}
            onClick={() =>
              handleSelectBoard(Math.min(visibleBoards.length - 1, activeBoardIdx + 1))
            }
            title={txt.volgendBord}
            aria-label={txt.volgendBord}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer inline-flex items-center justify-center"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="sr-only">▶</span>
          </button>

          {/* Actieve lijn- & zitplaatsindicator */}
          <span
            data-testid="speler-lijn-badge"
            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold ${
              isCurrentEw
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            {actiefPaarNummer !== undefined
              ? `${formatSpelerPaarTekst(actiefPaarNummer, taal)} · ${formatSpelerLijnTekst(currentBordPositie.lijn, taal)}`
              : formatSpelerLijnTekst(currentBordPositie.lijn, taal)}
          </span>

          {/* Gever & Kwetsbaarheid badge van actief bord */}
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200">
            <span>
              {txt.gever}: <strong className="text-slate-900 dark:text-white">{txt.windLang[currentBoard.dealer]}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <strong
              className={
                currentBoard.vulnerability === 'None'
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }
            >
              {txt.kwetsbaarMap[currentBoard.vulnerability]}
            </strong>
          </span>

          {/* Compacte Bord-Aantal Selector */}
          <div
            data-testid="borden-aantal-selector"
            className="inline-flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700 px-2 py-1 rounded-lg"
          >
            <span className="text-[11px] text-slate-700 dark:text-slate-300 font-semibold">
              {txt.toernooilengte}
            </span>
            <select
              aria-label={t('toernooiTrainingExtra.aantalBordenAria')}
              value={boardCount}
              onChange={(e) => handleBoardCountChange(Number(e.target.value))}
              className="text-xs font-mono font-bold bg-transparent text-slate-900 dark:text-slate-100 cursor-pointer focus:outline-hidden tabular-nums"
            >
              {[8, 12, 16, 20, 24, 28, 32, 40]
                .filter((n) => n <= tournament.boards.length)
                .map((n) => (
                  <option key={n} value={n}>
                    {n} {txt.spellen}
                    {n === 24 ? ` (${txt.standaard})` : ''}
                  </option>
                ))}
            </select>
          </div>

          <label
            data-testid="toernooi-alleen-zuid-label"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 border border-slate-300/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
            title={txt.alleenZuidToelichting}
          >
            <input
              type="checkbox"
              data-testid="toernooi-alleen-zuid-toggle"
              checked={isAlleenZuid}
              onChange={(e) => {
                const nextVal = e.target.checked;
                setAlleenZuidLocal(nextVal);
                onAlleenZuidChange?.(nextVal);
                if (!validStandingProp) {
                  setInternalStanding((prev) => {
                    if (nextVal) {
                      const next = { ...prev };
                      delete next.spelerPaarNummer;
                      return next;
                    }
                    if (prev.spelerPaarNummer !== undefined) return prev;
                    return {
                      ...prev,
                      spelerPaarNummer: spelerPaarNummer ?? kiesWillekeurigPaarNummer(),
                    };
                  });
                }
              }}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
            />
            <span className="font-semibold">{txt.alleenZuidOptie}</span>
          </label>
        </div>

        {/* Rechts in dezelfde balk: Voortgang & primaire actieknop Speel aan Speeltafel */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-mono font-semibold tabular-nums">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
              <span>
                {txt.gespeeld} ({standing.playedBoardsCount})
              </span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 inline-block" />
              <span>
                {txt.open} ({standing.unplayedBoardsCount})
              </span>
            </span>
          </div>

          <button
            type="button"
            data-testid="speel-aan-speeltafel-btn"
            onClick={() => (onOpenAtGameTable ?? onOpenAtBoardTable)?.(currentBoard, activeBoardIdx)}
            className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            title={t('toernooiTrainingExtra.openAanSpeeltafelTitle')}
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span data-testid="speel-aan-kaartentafel-btn">{txt.speelAanSpeeltafel}</span>
          </button>
        </div>
      </div>

      {/* Uniform 1-regelig Bord-resultaat & Vergelijking blok (alle 3 telmethodes, indien bord gespeeld) */}
      {currentBoardResult && (() => {
        const fmtSigned = (v: number | undefined): string =>
          v === undefined ? '-' : v > 0 ? `+${v}` : `${v}`;
        const userContractRaw = currentBoardResult.contract ?? currentBoard.contract;
        const userContractText = userContractRaw
          ? formatRrsContractVoorTaal(userContractRaw, taal)
          : '-';
        const userDeclarer = currentBoardResult.declarer ?? currentBoard.declarer;
        const userDeclarerText = userDeclarer ? txt.windLang[userDeclarer] : undefined;
        const playedLine = getBoardLine(currentBoard.boardNumber, currentBoardResult.playedLine);
        const isPlayedEw = playedLine === 'EW';
        const userScoreVoorSpeler = isPlayedEw
          ? -currentBoardResult.scoreNs
          : currentBoardResult.scoreNs;

        if (isViertallen) {
          const comp = teamsStanding.boardComparisons.find(
            (c) => c.boardNumber === currentBoard.boardNumber
          );
          const closedScoreRaw = comp?.closedRoom?.scoreNs;
          const closedScore =
            closedScoreRaw !== undefined
              ? (isPlayedEw ? -closedScoreRaw : closedScoreRaw)
              : undefined;
          const closedContract = comp?.closedRoom?.contract
            ? formatRrsContractVoorTaal(comp.closedRoom.contract, taal)
            : '-';
          const closedDeclarer = comp?.closedRoom?.declarer
            ? txt.windLang[comp.closedRoom.declarer]
            : undefined;
          const diff = comp?.puntenVerschil ?? 0;
          const imps = comp?.imps ?? 0;
          const impToneClass =
            imps > 0
              ? 'text-emerald-700 dark:text-emerald-400'
              : imps < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-700 dark:text-slate-200';

          return (
            <div
              data-testid="bord-resultaat-balk"
              className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
            >
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.openKamerJijLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {userContractText}
                  {userDeclarerText ? ` (${userDeclarerText})` : ''} · {fmtSigned(userScoreVoorSpeler)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.geslotenKamerLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {closedContract}
                  {closedDeclarer ? ` (${closedDeclarer})` : ''} · {fmtSigned(closedScore)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.puntverschilLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">{fmtSigned(diff)}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.resultaatLabel}</span>{' '}
                <strong className={`font-mono ${impToneClass}`}>
                  {imps > 0 ? `+${imps} IMP` : `${imps} IMP`}
                </strong>
              </span>
            </div>
          );
        }

        if (isButler) {
          const butlerComp = butlerStanding.boardResults.find(
            (r) => r.boardNumber === currentBoard.boardNumber
          );
          const datum = butlerComp?.datumScore ?? currentBoardButlerEval.datumScore;
          const diff = butlerComp?.verschil ?? currentBoardButlerEval.verschil;
          const imps = butlerComp?.imps ?? currentBoardButlerEval.imps;
          const impToneClass =
            imps > 0
              ? 'text-emerald-700 dark:text-emerald-400'
              : imps < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-700 dark:text-slate-200';

          return (
            <div
              data-testid="bord-resultaat-balk"
              className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
            >
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.jouwResultaatLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {userContractText}
                  {userDeclarerText ? ` (${userDeclarerText})` : ''} · {fmtSigned(userScoreVoorSpeler)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.datumscoreLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">{fmtSigned(datum)}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.puntverschilLabel}:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-white">{fmtSigned(diff)}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>
                <span className="text-slate-500 dark:text-slate-400">{txt.butlerLabel}</span>{' '}
                <strong className={`font-mono ${impToneClass}`}>{formatButlerImp(imps)}</strong>
              </span>
            </div>
          );
        }

        const rawFieldAvg = berekenButlerVoorSpel(
          currentBoardResult.scoreNs,
          haalZaalScoresUitBord(currentBoard)
        ).datumScore;
        const fieldAvg = isPlayedEw ? -rawFieldAvg : rawFieldAvg;
        const pctVal = isPlayedEw
          ? currentBoardResult.matchpointPctEw
          : currentBoardResult.matchpointPctNs;
        const pctStr = pctVal.toFixed(1).replace('.', ',');

        return (
          <div
            data-testid="bord-resultaat-balk"
            className="px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
          >
            <span>
              <span className="text-slate-500 dark:text-slate-400">{txt.jouwResultaatLabel}:</span>{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {userContractText}
                {userDeclarerText ? ` (${userDeclarerText})` : ''} · {fmtSigned(userScoreVoorSpeler)}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span>
              <span className="text-slate-500 dark:text-slate-400">{txt.zaalReferentieGemiddelde}:</span>{' '}
              <strong className="font-mono text-slate-900 dark:text-white">{fmtSigned(fieldAvg)}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span>
              <span className="text-slate-500 dark:text-slate-400">{txt.scoreLabel}</span>{' '}
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">{pctStr}%</strong>
            </span>
          </div>
        );
      })()}

      {/* Onderste bord-tabs: Spelen & Handverdeling vs. Frequentiestaat & Uitleg */}
      <div
        data-testid="historisch-bord-tabs"
        className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs w-fit"
      >
        <button
          type="button"
          data-testid="historisch-tab-spelen"
          onClick={() => setActieveBordTab('spelen')}
          className={`px-3 py-1.5 font-bold rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
            actieveBordTab === 'spelen'
              ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-xs'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>{txt.tabSpelenHand}</span>
        </button>

        <button
          type="button"
          data-testid="historisch-tab-resultaten"
          onClick={() => setActieveBordTab('resultaten')}
          className={`px-3 py-1.5 font-bold rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
            actieveBordTab === 'resultaten'
              ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-xs'
              : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {!isCurrentBoardRevealed && <Lock className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />}
          <span>{txt.tabFrequentiestaatUitleg}</span>
        </button>
      </div>

      {/* Actief Bord Arena */}
      <div data-testid="actief-bord-arena" className="space-y-4">
        {actieveBordTab === 'spelen' ? (
          <div className="space-y-4">
            {/* Bord Detail Card */}
            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-900 dark:text-white shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-[#1E5631] dark:bg-emerald-600 font-mono font-bold text-xs rounded-lg text-white">
                  {txt.bordPrefix} #{currentBoard.boardNumber}
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {txt.gever}:{' '}
                  <strong className="text-slate-900 dark:text-white">{txt.windLang[currentBoard.dealer]}</strong> ·{' '}
                  {txt.kwetsbaarheid}:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {txt.kwetsbaarMap[currentBoard.vulnerability]}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {currentBoardResult ? (
                  <span
                    data-testid="bord-status-badge"
                    className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-500/20 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold rounded-lg flex items-center gap-1 font-mono tabular-nums"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {txt.gespeeld} (
                      {isViertallen
                        ? (() => {
                            const imps =
                              teamsStanding.boardComparisons.find(
                                (c) => c.boardNumber === currentBoard.boardNumber
                              )?.imps ?? 0;
                            return imps > 0 ? `+${imps} IMP` : `${imps} IMP`;
                          })()
                        : isButler
                        ? formatButlerImp(
                            butlerStanding.boardResults.find(
                              (r) => r.boardNumber === currentBoard.boardNumber
                            )?.imps ?? currentBoardButlerEval.imps
                          )
                        : `${(
                            getBoardLine(currentBoard.boardNumber, currentBoardResult.playedLine) === 'EW'
                              ? currentBoardResult.matchpointPctEw
                              : currentBoardResult.matchpointPctNs
                          )
                            .toFixed(1)
                            .replace('.', ',')}%`}
                      )
                    </span>
                  </span>
                ) : (
                  <span
                    data-testid="bord-status-badge"
                    className="px-2.5 py-1 bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-500/30 text-xs font-bold rounded-lg flex items-center gap-1 font-mono"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{txt.nogNietGespeeld}</span>
                  </span>
                )}

                {/* Toernooiuitslag (uitsluitend zichtbaar na afloop of bij onthulling, niet bij RRS om duplicaat te voorkomen) */}
                {isCurrentBoardRevealed && !isRrsTournament && currentBoard.contract && (
                  <div className="text-xs font-mono font-bold text-[#1E5631] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/40 px-3 py-1 rounded-lg">
                    {txt.toernooiUitslag} {formatRrsContractVoorTaal(currentBoard.contract, taal)} (
                    {currentBoard.declarer
                      ? txt.windLang[currentBoard.declarer]
                      : '-'}
                    )
                  </div>
                )}
                {isCurrentBoardRevealed && isRrsTournament && currentBoard.contract && (
                  <span className="sr-only">{txt.toernooiUitslag}</span>
                )}
              </div>
            </div>

            {/* Handverdeling Weergave: Afgeschermd vóór spelen, Open na spelen */}
            {!isCurrentBoardRevealed ? (
              <div
                data-testid="hand-verdeling-afgeschermd"
                className="p-8 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-center space-y-4 my-2"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-slate-700/80 border border-emerald-200 dark:border-slate-600 flex items-center justify-center text-[#1E5631] dark:text-emerald-400 shadow-inner">
                  <Lock className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h4 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    {txt.handAfgeschermdTitel}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isCurrentEw ? txt.handAfgeschermdTekstEw : txt.handAfgeschermdTekst}
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    data-testid="speel-aan-speeltafel-banner-btn"
                    onClick={() => (onOpenAtGameTable ?? onOpenAtBoardTable)?.(currentBoard, activeBoardIdx)}
                    className="px-4 py-2 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>{txt.speelAanSpeeltafel}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealCurrentBoard}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-200 dark:border-slate-600 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{txt.onthulKaartenToch}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                data-testid="open-vierhanden-arena"
                className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center"
              >
                <div className="md:col-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.north} windrichting="Noord" label={txt.windLang.N} />
                </div>
                <div className="md:col-start-1 md:row-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.west} windrichting="West" label={txt.windLang.W} />
                </div>
                <div className="md:col-start-2 md:row-start-2 flex justify-center py-2">
                  <div className="w-36 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                      {txt.bordPrefix} {currentBoard.boardNumber}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white my-1">
                      {currentBoard.contract
                        ? formatRrsContractVoorTaal(currentBoard.contract, taal)
                        : txt.vrijSpel}
                    </div>
                    <div className="text-[10px] text-[#1E5631] dark:text-emerald-400 font-mono">
                      {txt.gever}: {txt.windLang[currentBoard.dealer]}
                    </div>
                  </div>
                </div>
                <div className="md:col-start-3 md:row-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.east} windrichting="Oost" label={txt.windLang.E} />
                </div>
                <div className="md:col-start-2 md:row-start-3">
                  <CompactToernooiHand hand={currentBoard.deal.south} windrichting="Zuid" label={txt.windLang.S} />
                </div>
              </div>
            )}
          </div>

          {/* Interactieve Score Invoer & Vergelijker — standaard ingeklapt voor rustige hoofdpagina */}
          <details
            data-testid="historisch-handmatige-invoer-uitklap"
            className="group bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-2xl shadow-xs overflow-hidden"
          >
            <summary className="list-none [&::-webkit-details-marker]:hidden px-4 py-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors select-none">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
                  {isCurrentEw ? txt.resultaatRegistratieTitelEw : txt.resultaatRegistratieTitel}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {currentBoardResult
                    ? `${(isCurrentEw ? -currentBoardResult.scoreNs : currentBoardResult.scoreNs) >= 0 ? '+' : ''}${isCurrentEw ? -currentBoardResult.scoreNs : currentBoardResult.scoreNs}`
                    : txt.handmatigOptioneel}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-700 dark:text-slate-300 transition-transform group-open:rotate-180" />
              </div>
            </summary>

            <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
              {currentBoardResult && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    data-testid="wis-bordresultaat-btn"
                    onClick={handleResetCurrentBoard}
                    className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{txt.wisOpgeslagenScore}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                {/* Score Input */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                  <label
                    htmlFor="score-ns-input"
                    className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block"
                  >
                    {isCurrentEw ? txt.behaaldeScoreLabelEw : txt.behaaldeScoreLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="score-ns-input"
                      type="number"
                      value={scoreInput}
                      onChange={(e) => setScoreInput(Number(e.target.value))}
                      className="w-28 px-3 py-1.5 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-700 focus:outline-hidden text-slate-900 dark:text-slate-100 tabular-nums"
                      placeholder={
                        isCurrentEw
                          ? t('toernooiUiExtra.scoreOwPlaceholder')
                          : t('toernooiUiExtra.scoreNzPlaceholder')
                      }
                    />
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                      pt ({scoreInput >= 0 ? `+${scoreInput}` : scoreInput})
                    </span>
                  </div>
                </div>

                {/* Contract & Leider Invoer */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                  <label
                    htmlFor="contract-input"
                    className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block"
                  >
                    {txt.contractEnLeiderLabel}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="contract-input"
                      type="text"
                      value={contractInput}
                      onChange={(e) => setContractInput(e.target.value)}
                      className="w-24 px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-700 focus:outline-hidden text-slate-900 dark:text-slate-100"
                      placeholder={txt.contractPlaceholder}
                    />
                    <select
                      value={declarerInput}
                      onChange={(e) => setDeclarerInput(e.target.value as 'N' | 'S' | 'E' | 'W')}
                      aria-label={txt.kolomLeider}
                      className="px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-700 focus:outline-hidden text-slate-900 dark:text-slate-100"
                    >
                      <option value="S">{txt.windLang.S}</option>
                      <option value="N">{txt.windLang.N}</option>
                      <option value="E">{txt.windLang.E}</option>
                      <option value="W">{txt.windLang.W}</option>
                    </select>
                  </div>
                </div>

                {/* Matchpoint Evaluatie & Opslaan Knop */}
                <div className="p-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-300/80 dark:border-emerald-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    {isCurrentBoardRevealed ? (
                      <div className="flex items-center gap-2">
                        <Award className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-base font-bold font-mono text-emerald-950 dark:text-emerald-100 tabular-nums">
                            {isViertallen
                              ? (() => {
                                  const closedScore = haalKamersUitBord(currentBoard).closedRoom.scoreNs ?? 0;
                                  const diffImps = isCurrentEw
                                    ? impVerschil(scoreInput, -closedScore)
                                    : impVerschil(scoreInput, closedScore);
                                  return diffImps > 0 ? `+${diffImps} IMP` : `${diffImps} IMP`;
                                })()
                              : isButler
                              ? `${formatButlerImp(currentBoardButlerEval.imps)} (${formatDatumScore(currentBoardButlerEval.datumScore)})`
                              : `${(isCurrentEw ? freqResult.matchpointPctEw : freqResult.matchpointPctNs)
                                  .toFixed(1)
                                  .replace('.', ',')}% ${
                                  isCurrentEw
                                    ? t('toernooiUiExtra.partijOwKort')
                                    : t('toernooiUiExtra.partijNzKort')
                                }`}
                          </div>
                          <div className="text-[11px] text-emerald-900 dark:text-emerald-300 font-medium">
                            {formatRankSummaryVoorTaal(freqResult, taal)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2" data-testid="mp-badge-shielded">
                        <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {txt.matchpuntenEnRang}
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 font-medium">
                            {txt.wordtBerekendNaOpslaan}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="sla-resultaat-op-btn"
                    onClick={handleSaveResult}
                    className="w-full py-1.5 px-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{txt.slaResultaatOp}</span>
                  </button>
                </div>
              </div>
            </div>
          </details>
          </div>
        ) : (
          <div className="space-y-4">
          {!isCurrentBoardRevealed ? (
            <div
              data-testid="spoiler-afscherming-banner"
              className="p-6 bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-2xl shadow-xs space-y-4 text-center"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-400 shadow-xs">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  {txt.frequentiestaatAfgeschermdTitel}
                </h3>
                <div className="inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800">
                  {txt.afgeschermdWegensTrainingswaarde}
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                {txt.spoilerUitleg}
              </p>
              <div className="pt-2 flex flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  data-testid="onthul-spoilers-btn"
                  onClick={handleRevealCurrentBoard}
                  className="px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 font-semibold border border-slate-300 dark:border-slate-700"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{txt.toonToernooiUitslagToch}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Strak RRS-infoblok: alleen bij .rrs-toernooien, uitsluitend na spelen/onthullen, zonder dubbele info en met 4-koloms biedverloop */}
              {isRrsTournament ? (
                <div
                  data-testid="rrs-advies-paneel"
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#1E5631] dark:text-emerald-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {txt.rrsAdviesTitel} — {txt.bordPrefix} {currentBoard.boardNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-[#1E5631] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {txt.fransAdviesBadge}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="naspelen-analysetafel-btn"
                      onClick={() => handleReplayInAnalysetafel(currentBoard, activeBoardIdx)}
                      className="px-3 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{txt.naspelenAnalysetafel}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {/* 1. Aanbevolen biedverloop als klassieke 4-koloms bridge-biedtabel */}
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {txt.aanbevolenBiedverloop}
                      </div>
                      {(() => {
                        const rrsBids = currentBoard.recommendedBidding ?? currentBoard.bids;
                        const rows = bouwVierKolomsBiedTabel(rrsBids, currentBoard.dealer, taal);
                        if (rows.length === 0) {
                          return (
                            <div className="text-slate-500 dark:text-slate-400">{txt.geenBiedverloop}</div>
                          );
                        }
                        return (
                          <div className="overflow-x-auto">
                            <table
                              data-testid="rrs-4koloms-biedtabel"
                              className="w-full text-center font-mono text-xs border-collapse"
                            >
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                  {txt.windKort.map((w, idx) => (
                                    <th key={idx} className="py-1 px-2">
                                      {w}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {rows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        data-testid={`rrs-biedcel-${rIdx}-${cIdx}`}
                                        className={`py-1 px-2 font-semibold ${
                                          cell === '—' || cell === ''
                                            ? 'text-slate-400 dark:text-slate-500'
                                            : 'text-slate-900 dark:text-slate-100'
                                        }`}
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}
                    </div>

                    {/* 2. Waarschijnlijke / verwachte score & contract */}
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {txt.verwachteScoreContract}
                      </div>
                      <div className="font-mono font-bold text-[#1E5631] dark:text-emerald-400 text-sm">
                        {(() => {
                          if (currentBoard.maxResult) {
                            const contractStr = formatRrsContractVoorTaal(
                              currentBoard.maxResult.contract,
                              taal
                            );
                            const overStr = currentBoard.maxResult.overtricks
                              ? ` ${currentBoard.maxResult.overtricks}`
                              : '';
                            const scoreStr =
                              currentBoard.maxResult.parScoreNs !== undefined
                                ? ` (${currentBoard.maxResult.parScoreNs >= 0 ? `+${currentBoard.maxResult.parScoreNs}` : currentBoard.maxResult.parScoreNs})`
                                : '';
                            const declarerStr = currentBoard.maxResult.declarer
                              ? ` · ${txt.leiderLabel} ${txt.windLang[currentBoard.maxResult.declarer]}`
                              : '';
                            return `${contractStr}${overStr}${scoreStr}${declarerStr}`;
                          }
                          if (currentBoard.parContract) {
                            return formatRrsContractVoorTaal(currentBoard.parContract, taal);
                          }
                          if (currentBoard.contract) {
                            return formatRrsContractVoorTaal(currentBoard.contract, taal);
                          }
                          return '-';
                        })()}
                      </div>
                    </div>

                    {/* 3. Aanbevolen uitkomst */}
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {txt.aanbevolenUitkomst}
                      </div>
                      <div className="text-base font-mono font-bold text-slate-900 dark:text-slate-100">
                        {formatRrsLeadVoorTaal(currentBoard.recommendedLead, taal)}
                      </div>
                    </div>
                  </div>

                  {/* 4. Eventuele toelichting / commentaar (slechts op één plek getoond) */}
                  <div
                    data-testid="educatief-commentaar-sectie"
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1 text-xs"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {txt.toelichtingCommentaar}
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                      {bepaalEducatiefCommentaarVoorTaal(currentBoard, taal)}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="educatief-commentaar-sectie"
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 space-y-2.5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {txt.toelichtingCommentaar} — {txt.bordPrefix} {currentBoard.boardNumber}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {bepaalEducatiefCommentaarVoorTaal(currentBoard, taal)}
                  </p>
                </div>
              )}

              {/* Frequentiestaat Tabel Sectie / DDS Benchmark Fallback */}
              <div
                data-testid="frequentiestaat-sectie"
                className="p-4 bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-2xl shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      {(currentBoard.frequencies?.length ?? 0) > 0
                        ? txt.officieleFrequentiestaat
                        : txt.ddsParBenchmark}
                    </span>
                  </h3>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                    {(currentBoard.frequencies?.length ?? 0) > 0
                      ? `${currentBoard.frequencies?.length ?? 0} ${txt.rijenLabel}`
                      : txt.mathematischOptimum}
                  </span>
                </div>

                {(currentBoard.frequencies?.length ?? 0) > 0 ? (() => {
                  const isImpMode = isButler || isViertallen;
                  const rawFreqRefScore = isViertallen
                    ? (haalKamersUitBord(currentBoard).closedRoom.scoreNs ??
                        haalZaalScoresUitBord(currentBoard)[0] ??
                        0)
                    : (isCurrentEw ? -currentBoardButlerEval.datumScore : currentBoardButlerEval.datumScore);
                  const freqRefForPlayer = isCurrentEw ? -rawFreqRefScore : rawFreqRefScore;

                  return (
                    <div className="border border-slate-300/80 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 max-h-72 overflow-y-auto">
                      <table className="w-full text-center text-xs border-collapse tabular-nums">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-300/80 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100">
                          <tr>
                            <th className="py-2 px-2">{txt.kolomFreq}</th>
                            <th className="py-2 px-2">{txt.kolomScoreNs}</th>
                            <th className="py-2 px-2">{txt.kolomScoreEw}</th>
                            <th
                              {...(!isImpMode && !isCurrentEw ? { 'data-active-kolom': 'pct-ns' } : {})}
                              className={`py-2 px-2 ${
                                !isImpMode && !isCurrentEw
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-bold'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {txt.kolomPctNs}
                            </th>
                            <th
                              {...(!isImpMode && isCurrentEw ? { 'data-active-kolom': 'pct-ew' } : {})}
                              className={`py-2 px-2 ${
                                !isImpMode && isCurrentEw
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-bold'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {txt.kolomPctEw}
                            </th>
                            <th
                              {...(isImpMode ? { 'data-active-kolom': 'imp' } : {})}
                              className={`py-2 px-2 ${
                                isImpMode
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-bold'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {txt.kolomImp}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 font-mono">
                          {currentBoard.frequencies.map((row, idx) => {
                            const isMatched =
                              freqResult.matchedRow === row || row.scoreNs === scoreNsForEval;
                            const rowImp = isCurrentEw
                              ? impVerschil(row.scoreEw, freqRefForPlayer)
                              : impVerschil(row.scoreNs, freqRefForPlayer);
                            const rowImpText = rowImp > 0 ? `+${rowImp}` : `${rowImp}`;

                            return (
                              <tr
                                key={idx}
                                onClick={() => setScoreInput(isCurrentEw ? row.scoreEw : row.scoreNs)}
                                className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                                  isMatched
                                    ? 'bg-emerald-100/80 dark:bg-emerald-950/50 font-bold text-emerald-950 dark:text-emerald-200'
                                    : 'text-slate-900 dark:text-slate-200'
                                }`}
                                title={txt.klikScoreOvernemenTooltip}
                              >
                                <td className="py-1.5 px-2 font-semibold">{row.freq}</td>
                                <td className="py-1.5 px-2 font-bold">
                                  {row.scoreNs >= 0 ? `+${row.scoreNs}` : row.scoreNs}
                                </td>
                                <td className="py-1.5 px-2 text-slate-700 dark:text-slate-300">
                                  {row.scoreEw >= 0 ? `+${row.scoreEw}` : row.scoreEw}
                                </td>
                                <td
                                  className={`py-1.5 px-2 ${
                                    !isImpMode && !isCurrentEw
                                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {row.pctNs.toFixed(1).replace('.', ',')}%
                                </td>
                                <td
                                  className={`py-1.5 px-2 ${
                                    !isImpMode && isCurrentEw
                                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {row.pctEw.toFixed(1).replace('.', ',')}%
                                </td>
                                <td
                                  className={`py-1.5 px-2 ${
                                    isImpMode
                                      ? `bg-emerald-50/80 dark:bg-emerald-950/30 font-bold ${
                                          rowImp > 0
                                            ? 'text-emerald-800 dark:text-emerald-300'
                                            : rowImp < 0
                                            ? 'text-rose-700 dark:text-rose-400'
                                            : 'text-slate-800 dark:text-slate-300'
                                        }`
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {rowImpText}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })() : (
                  <div
                    data-testid="dds-benchmark-card"
                    className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {txt.ddsTitel}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {txt.ddsUitleg}
                    </p>
                    <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1.5 font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-slate-700 dark:text-slate-300">{txt.optimumContractLabel}</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {freqResult.ddsOptimumText ?? txt.zieAnalyse}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-700 dark:text-slate-300">
                          {isCurrentEw ? txt.ddsParScoreEwLabel : txt.ddsParScoreNsLabel}
                        </span>
                        <span className="font-bold text-emerald-800 dark:text-emerald-400">
                          {freqResult.ddsParScoreNs !== undefined
                            ? (() => {
                                const par = isCurrentEw ? -freqResult.ddsParScoreNs : freqResult.ddsParScoreNs;
                                return `${par >= 0 ? '+' : ''}${par} pt`;
                              })()
                            : '0 pt'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-700 dark:text-slate-300">
                          {isCurrentEw ? txt.jouwBehaaldeScoreLabelEw : txt.jouwBehaaldeScoreLabel}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {scoreInput >= 0 ? `+${scoreInput}` : scoreInput} pt
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          </div>
        )}
      </div>

      {/* Overzichtstabel onderaan — standaard ingeklapt als compacte uitklapsectie onder de vouw */}
      <details
        data-testid="historisch-gespeelde-spellen-uitklap"
        className="group bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-2xl shadow-xs overflow-hidden"
      >
        <summary className="list-none [&::-webkit-details-marker]:hidden px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors select-none tabular-nums">
          <div className="flex items-center gap-2 min-w-0">
            {isViertallen ? (
              <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            ) : (
              <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            )}
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
              {isViertallen
                ? txt.viertallenTabelTitel
                : isButler
                ? t('toernooiTelling.butlerTabelTitel')
                : txt.parenTabelTitel}
            </h3>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 text-xs font-mono">
            <span className="text-slate-700 dark:text-slate-300 font-semibold">
              {standing.playedBoardsCount} / {standing.totalBoards} {txt.gespeeld.toLowerCase()}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300/80 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold">
              {isViertallen
                ? `${txt.saldoImpsLabel} ${teamsStanding.saldoImps >= 0 ? `+${teamsStanding.saldoImps}` : teamsStanding.saldoImps} IMP`
                : isButler
                ? `${t('toernooiTelling.cumulatiefImpLabel')}: ${formatButlerImp(butlerStanding.totaalImps)}`
                : `${txt.gemiddelde}: ${standing.rollingPercentage.toFixed(1).replace('.', ',')}%`}
            </span>
            <ChevronDown className="w-4 h-4 text-slate-700 dark:text-slate-300 transition-transform group-open:rotate-180" />
          </div>
        </summary>

        <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-slate-800">
      {isViertallen ? (
        <div
          data-testid="viertallen-vergelijking-tabel"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {txt.viertallenTabelSubtitel}
            </p>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-bold">
                {txt.saldoImpsLabel} {teamsStanding.saldoImps >= 0 ? `+${teamsStanding.saldoImps}` : teamsStanding.saldoImps} IMP
              </span>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">{txt.bordPrefix}</th>
                  <th className="py-2.5 px-3">{txt.kolomJouwOpenKamer}</th>
                  <th className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{txt.kolomOrigineelOpen}</th>
                  <th className="py-2.5 px-3">{txt.kolomGeslotenKamer}</th>
                  <th className="py-2.5 px-3">{txt.kolomPuntenverschil}</th>
                  <th className="py-2.5 px-3">{txt.kolomImpUitslag}</th>
                  <th className="py-2.5 px-3">{txt.kolomStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {teamsStanding.boardComparisons.filter((c) => c.isPlayedByUser).length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400 font-sans"
                    >
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <Users className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-1" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{txt.nogGeenSpellenVoltooid}</span>
                        <span className="text-xs">
                          {txt.speelBordViertallenUitleg}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  teamsStanding.boardComparisons
                    .filter((c) => c.isPlayedByUser)
                    .map((comp) => {
                      const boardIdx = visibleBoards.findIndex((b) => b.boardNumber === comp.boardNumber);
                      const isSelected = boardIdx === activeBoardIdx;
                      const isPositive = comp.imps > 0;
                      const isNegative = comp.imps < 0;
                      const impBadgeClass = isPositive
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-bold'
                        : isNegative
                        ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-medium';

                      return (
                        <tr
                          key={comp.boardNumber}
                          data-testid={`viertallen-bord-rij-${comp.boardNumber}`}
                          onClick={() => {
                            if (boardIdx >= 0) handleSelectBoard(boardIdx);
                          }}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-left font-sans font-bold text-slate-900 dark:text-slate-100">
                            {txt.bordPrefix} {comp.boardNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              <span>{comp.userOpen?.contract ?? '-'}</span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                                ({comp.userOpen?.scoreNs !== undefined ? (() => {
                                  const sc = comp.playedLine === 'EW' ? -comp.userOpen.scoreNs : comp.userOpen.scoreNs;
                                  return sc >= 0 ? `+${sc}` : sc;
                                })() : '-'})
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            <span>{comp.origOpen?.contract ?? '-'}</span>
                            <span className="text-[11px] ml-1">
                              ({comp.origOpen?.scoreNs !== undefined ? (() => {
                                const sc = comp.playedLine === 'EW' ? -comp.origOpen.scoreNs : comp.origOpen.scoreNs;
                                return sc >= 0 ? `+${sc}` : sc;
                              })() : '-'})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            <span>{comp.closedRoom?.contract ?? '-'}</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                              ({comp.closedRoom?.scoreNs !== undefined ? (() => {
                                const sc = comp.playedLine === 'EW' ? -comp.closedRoom.scoreNs : comp.closedRoom.scoreNs;
                                return sc >= 0 ? `+${sc}` : sc;
                              })() : '-'})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            <span className={comp.puntenVerschil > 0 ? 'text-emerald-700 dark:text-emerald-400' : comp.puntenVerschil < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}>
                              {comp.puntenVerschil > 0 ? `+${comp.puntenVerschil}` : comp.puntenVerschil}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-mono ${impBadgeClass}`}>
                              {comp.imps > 0 ? `+${comp.imps} IMP` : `${comp.imps} IMP`}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-sans text-[11px]">
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{txt.jouwUitslagLabel}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : isButler ? (
        <div
          data-testid="butler-spellenlijst-tabel"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {t('toernooiTelling.butlerTabelSubtitel')}
            </p>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-bold">
                {t('toernooiTelling.cumulatiefImpLabel')}: {formatButlerImp(butlerStanding.totaalImps)}
              </span>
            </div>
          </div>

          <div className="border border-slate-300/80 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse tabular-nums">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300/80 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100">
                <tr>
                  <th className="py-2.5 px-3 text-left">{t('toernooiTelling.kolomSpel')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomJouwResultaat')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomDatumscore')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomVerschil')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomImpSaldo')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomCumulatief')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {butlerStanding.boardResults.filter((r) => r.isPlayedByUser).length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400 font-sans"
                    >
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <BarChart3 className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-1" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {t('toernooiTelling.nogGeenSpellenVoltooid')}
                        </span>
                        <span className="text-xs">
                          {t('toernooiTelling.speelBordVoorButlerUitleg')}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  butlerStanding.boardResults
                    .filter((r) => r.isPlayedByUser)
                    .map((row) => {
                      const boardIdx = visibleBoards.findIndex((b) => b.boardNumber === row.boardNumber);
                      const isSelected = boardIdx === activeBoardIdx;
                      const isPositive = row.imps > 0;
                      const isNegative = row.imps < 0;
                      const impBadgeClass = isPositive
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-bold'
                        : isNegative
                        ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-medium';

                      return (
                        <tr
                          key={row.boardNumber}
                          data-testid={`butler-bord-rij-${row.boardNumber}`}
                          onClick={() => {
                            if (boardIdx >= 0) handleSelectBoard(boardIdx);
                          }}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-left font-sans font-bold text-slate-900 dark:text-slate-100">
                            {txt.bordPrefix} {row.boardNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              <span>{row.contract ?? '-'}</span>
                              {row.declarer ? <span className="ml-1 text-slate-500">({row.declarer})</span> : null}
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                                ({(() => {
                                  const eigenScore = row.eigenScoreVoorSpeler ?? row.eigenScoreNs;
                                  return eigenScore !== undefined && eigenScore !== null
                                    ? (eigenScore >= 0 ? `+${eigenScore}` : eigenScore)
                                    : '-';
                                })()})
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {formatDatumScore(row.datumScore)}
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            <span
                              className={
                                row.verschil > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : row.verschil < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }
                            >
                              {row.verschil > 0 ? `+${row.verschil}` : row.verschil}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-mono ${impBadgeClass}`}>
                              {formatButlerImp(row.imps)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                            {formatButlerImp(row.cumulatiefImps)}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div
          data-testid="paren-spellenlijst-tabel"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {txt.parenTabelSubtitel}
            </p>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span
                title={`${standing.rollingPercentage.toFixed(1)}%`}
                className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-bold"
              >
                {txt.gemiddelde}: {standing.rollingPercentage.toFixed(1).replace('.', ',')}% ({standing.rollingPercentage.toFixed(1)}%)
              </span>
            </div>
          </div>

          <div className="border border-slate-300/80 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse tabular-nums">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300/80 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100">
                <tr>
                  <th className="py-2.5 px-3 text-left">{txt.bordPrefix}</th>
                  <th className="py-2.5 px-3">{txt.kolomLijn}</th>
                  <th className="py-2.5 px-3">{txt.jouwResultaatLabel}</th>
                  <th className="py-2.5 px-3">{txt.kolomPersoonlijkeScore}</th>
                  <th className="py-2.5 px-3">{txt.kolomJouwPct}</th>
                  <th className="py-2.5 px-3">{txt.kolomStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 font-mono">
                {visibleBoards.filter((b) => standing.results[b.boardNumber] !== undefined).length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 px-4 text-center text-slate-700 dark:text-slate-300 font-sans"
                    >
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <BarChart3 className="w-6 h-6 text-slate-600 dark:text-slate-400 mb-1" />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {txt.nogGeenSpellenVoltooid}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  visibleBoards
                    .filter((b) => standing.results[b.boardNumber] !== undefined)
                    .map((b) => {
                      const res = standing.results[b.boardNumber];
                      const boardIdx = visibleBoards.findIndex((vb) => vb.boardNumber === b.boardNumber);
                      const isSelected = boardIdx === activeBoardIdx;
                      const isRowEw =
                        res.playerSeat !== undefined
                          ? res.playerSeat === 'E' || res.playerSeat === 'W'
                          : getBoardLine(b.boardNumber, res.playedLine) === 'EW';
                      const lijnLabel = isRowEw ? txt.lijnOwKort : txt.lijnNzKort;
                      const rowScore =
                        res.playerScore !== undefined
                          ? res.playerScore
                          : isRowEw
                            ? -res.scoreNs
                            : res.scoreNs;
                      const rowPct =
                        res.playerPct !== undefined
                          ? res.playerPct
                          : isRowEw
                            ? res.matchpointPctEw
                            : res.matchpointPctNs;
                      const pctDot = `${rowPct.toFixed(1)}%`;
                      const pctComma = `${rowPct.toFixed(1).replace('.', ',')}%`;
                      const pctNsTooltip = `${txt.lijnNzKort}: ${res.matchpointPctNs.toFixed(1)}%`;
                      const contractLabel = res.contract
                        ? formatRrsContractVoorTaal(res.contract, taal)
                        : '-';

                      return (
                        <tr
                          key={b.boardNumber}
                          data-testid={`paren-bord-rij-${b.boardNumber}`}
                          onClick={() => {
                            if (boardIdx >= 0) handleSelectBoard(boardIdx);
                          }}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-left font-sans font-bold text-slate-900 dark:text-slate-100">
                            {txt.bordPrefix} {b.boardNumber}
                          </td>
                          <td className="py-2.5 px-3 font-sans font-bold">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] ${
                                isRowEw
                                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                                  : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                              }`}
                            >
                              {lijnLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                            {contractLabel}
                            {res.declarer ? (
                              <span className="ml-1 text-slate-700 dark:text-slate-300">({txt.windKort[['N', 'E', 'S', 'W'].indexOf(res.declarer)]})</span>
                            ) : null}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100">
                            {rowScore > 0 ? `+${rowScore}` : rowScore}
                          </td>
                          <td
                            title={pctNsTooltip}
                            data-pct-dot={pctDot}
                            className="py-2.5 px-3 font-bold text-emerald-800 dark:text-emerald-300"
                          >
                            <span>{taal === 'en' ? pctDot : pctComma}</span>
                            {isRowEw && (
                              <span className="ml-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                                ({txt.lijnNzKort} {res.matchpointPctNs.toFixed(1)}%)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-sans text-[11px]">
                            <span className="text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{txt.jouwUitslagLabel}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </div>
      </details>
    </div>
  );
}
