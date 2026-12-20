import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Header } from '../src/ui/Header';
import { BoardTable } from '../src/ui/BoardTable';
import { AnalyseTrickTable } from '../src/ui/components/AnalyseTrickTable';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { GameTable } from '../src/ui/components/GameTable';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import {
  gaNaarSlag,
  resetAnalyse,
  selecteerBodIndex,
  selecteerTraceOpId,
} from '../src/store/analyseStore';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { maakStandaardDeck, createDealWithAudit } from '../src/engine/shuffle';

function maakMockDeal(): Deal {
  const { deal } = createDealWithAudit(maakStandaardDeck());
  return {
    north: deal.slice(0, 13),
    east: deal.slice(13, 26),
    south: deal.slice(26, 39),
    west: deal.slice(39, 52),
  };
}

const mockBiddingTraces: BiddingTrace[] = [
  {
    seat: 'South',
    auctionHistory: [],
    handEvaluation: {
      hcp: 16,
      zarPoints: 29,
      distribution: [4, 4, 3, 2],
      longestSuitLength: 4,
      playTricks: 6,
      hasStopperInOpponentSuit: false,
    },
    consideredRules: [
      {
        ruleId: 'OPENING_1SA_BALANCED',
        ruleName: '1SA Opening (15-17 HCP)',
        category: 'NBB_LESSON',
        matched: true,
      },
    ],
    selectedBid: {
      bid: '1SA',
      triggeringRuleId: 'OPENING_1SA_BALANCED',
      humanExplanation: 'Evenwichtige hand met 16 HCP: open 1SA volgens NBB Standaard.',
    },
    rejectedAlternativeBids: [
      { bid: '1♥', reason: 'Met 15-17 evenwichtig gaat 1SA voor op 4-kaart hoog.' },
    ],
  },
  {
    seat: 'West',
    auctionHistory: ['1SA'],
    handEvaluation: {
      hcp: 8,
      zarPoints: 18,
      distribution: [3, 3, 4, 3],
      longestSuitLength: 4,
      playTricks: 3,
      hasStopperInOpponentSuit: false,
    },
    consideredRules: [
      {
        ruleId: 'PASS_NO_ACTION',
        ruleName: 'Pas na 1SA opening',
        category: 'NBB_LESSON',
        matched: true,
      },
    ],
    selectedBid: {
      bid: 'Pas',
      triggeringRuleId: 'PASS_NO_ACTION',
      humanExplanation: 'Onvoldoende kracht voor een volgbod na 1SA.',
    },
    rejectedAlternativeBids: [],
  },
];

const mockCardPlayTraces: CardPlayTrace[] = [
  {
    id: 'trace-s1-w',
    context: {
      trickNumber: 1,
      playIndexInTrick: 1,
      seat: 'W',
      role: 'DEFENDER_LHO',
      dutchRole: 'uitkomst',
      trumpSuit: null,
      ledSuit: null,
      contract: '3SA door Zuid',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    chosenCard: '♦B',
    matchedRuleId: 'LEAD_FOURTH_HIGHEST_NT',
    decisionSource: 'RULE_BASED',
    signalMeaning: 'ATTITUDE_ENCOURAGE',
    candidates: [
      {
        card: '♦B',
        score: 95,
        ruleId: 'LEAD_FOURTH_HIGHEST_NT',
        reason: 'Vierde van boven uit langste ruitenkleur tegen SA.',
        expectedTricks: 4,
      },
      {
        card: '♣2',
        score: 70,
        ruleId: 'LEAD_PARTNER_SUIT',
        reason: 'Passieve uitkomst in klaveren.',
        expectedTricks: 3,
      },
    ],
    ddsOptimalCards: ['♦B'],
    notes: ['DDS bevestigt ♦B (4 slagen voor verdediging).'],
    trainerExplanation: 'Uitkomst vierde van boven uit langste kleur tegen Sans Atout.',
    developerSummary: 'W -> ♦B [LEAD_FOURTH_HIGHEST_NT]',
  },
  {
    id: 'trace-s1-n',
    context: {
      trickNumber: 1,
      playIndexInTrick: 2,
      seat: 'N',
      role: 'DUMMY',
      dutchRole: 'dummy',
      trumpSuit: null,
      ledSuit: '♦',
      contract: '3SA door Zuid',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    chosenCard: '♦4',
    matchedRuleId: 'SECOND_HAND_LOW',
    decisionSource: 'RULE_BASED',
    signalMeaning: 'NONE',
    candidates: [
      {
        card: '♦4',
        score: 90,
        ruleId: 'SECOND_HAND_LOW',
        reason: 'Tweede hand speelt laag uit de dummy.',
        expectedTricks: 9,
      },
    ],
    ddsOptimalCards: ['♦4'],
    notes: ['DDS optimaal: ♦4 behoudt 9 slagen voor leider.'],
    trainerExplanation: 'Tweede hand speelt laag om honneurs in de hand te sparen.',
    developerSummary: 'N -> ♦4 [SECOND_HAND_LOW]',
  },
  {
    id: 'trace-s1-o',
    context: {
      trickNumber: 1,
      playIndexInTrick: 3,
      seat: 'O',
      role: 'DEFENDER_RHO',
      dutchRole: '3e_hand',
      trumpSuit: null,
      ledSuit: '♦',
      contract: '3SA door Zuid',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    chosenCard: '♦H',
    matchedRuleId: 'THIRD_HAND_HIGH',
    decisionSource: 'RULE_BASED',
    signalMeaning: 'ATTITUDE_ENCOURAGE',
    candidates: [
      {
        card: '♦H',
        score: 92,
        ruleId: 'THIRD_HAND_HIGH',
        reason: 'Derde hand speelt hoogste honneur.',
        expectedTricks: 4,
      },
    ],
    ddsOptimalCards: ['♦H'],
    notes: ['DDS bevestigt ♦H als optimale derde hand.'],
    trainerExplanation: 'Derde hand zo hoog mogelijk om slagen van de leider op te vangen.',
    developerSummary: 'O -> ♦H [THIRD_HAND_HIGH]',
  },
  {
    id: 'trace-s1-z',
    context: {
      trickNumber: 1,
      playIndexInTrick: 4,
      seat: 'Z',
      role: 'DECLARER',
      dutchRole: 'leider',
      trumpSuit: null,
      ledSuit: '♦',
      contract: '3SA door Zuid',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    chosenCard: '♦A',
    matchedRuleId: 'FOURTH_HAND_WIN_CHEAPEST',
    decisionSource: 'RULE_BASED',
    signalMeaning: 'NONE',
    candidates: [
      {
        card: '♦A',
        score: 98,
        ruleId: 'FOURTH_HAND_WIN_CHEAPEST',
        reason: 'Neem slag met het kleinst winnende kaartje (♦A).',
        expectedTricks: 9,
      },
    ],
    ddsOptimalCards: ['♦A'],
    notes: ['DDS optimaal: ♦A maakt 9 slagen.'],
    trainerExplanation: 'Leider wint de slag zo goedkoop mogelijk.',
    developerSummary: 'Z -> ♦A [FOURTH_HAND_WIN_CHEAPEST]',
  },
];

function maakCompletedGame(): CompletedGame {
  const deal = maakMockDeal();
  const biedverloop: Bid[] = [
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south', trace: mockBiddingTraces[0] },
    { type: BodType.Pas, speler: 'west', trace: mockBiddingTraces[1] },
    { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
    { type: BodType.Pas, speler: 'south' },
    { type: BodType.Pas, speler: 'west' },
  ];

  return {
    id: 'game-analyse-114',
    timestamp: 1700000000000,
    boardNumber: 3,
    contract: {
      bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Zuid',
    leider: 'Zuid',
    tricksMade: 9,
    score: 400,
    vulnerability: 'None',
    isRondgepast: false,
    deal,
    biedverloop,
    biddingTraces: mockBiddingTraces,
    cardPlayTraces: mockCardPlayTraces,
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'West',
        leadKleur: Kleur.Ruiten,
        troefKleur: null,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: { kleur: Kleur.Ruiten, rang: Rang.Boer } },
          { speler: 'Noord', kaart: { kleur: Kleur.Ruiten, rang: Rang.Vier } },
          { speler: 'Oost', kaart: { kleur: Kleur.Ruiten, rang: Rang.Heer } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Ruiten, rang: Rang.Aas } },
        ],
      },
      {
        slagNummer: 2,
        uitkomst: 'Zuid',
        leadKleur: Kleur.Klaveren,
        troefKleur: null,
        winnaar: 'Noord',
        kaarten: [
          { speler: 'Zuid', kaart: { kleur: Kleur.Klaveren, rang: Rang.Twee } },
          { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Vijf } },
          { speler: 'Noord', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
          { speler: 'Oost', kaart: { kleur: Kleur.Klaveren, rang: Rang.Drie } },
        ],
      },
    ],
    gever: 'Zuid',
  };
}

describe('Sessie 114 — Visuele Overhaul van scherm "Analyse" & Gekleurde N–O–Z–W Slagentabel', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
    savePreferences({ ...DEFAULT_PREFERENCES, kaartSet: 'set1-2color' });
  });

  it('1) Header en BoardTable tonen de schermnaam "Analyse" en de 2-koloms indeling zonder actieve BiddingBox na het spel', () => {
    const headerHtml = renderToStaticMarkup(
      <Header
        actieveTab="analyse"
        onTabWissel={() => {}}
        onNieuwSpel={() => {}}
      />
    );
    expect(headerHtml).toContain('Analyse');
    expect(headerHtml).not.toContain('Kaartentafel');

    const game = maakCompletedGame();
    addCompletedGame(game);
    setActiveGameId(game.id);

    const boardHtml = renderToStaticMarkup(<BoardTable />);
    expect(boardHtml).toContain('data-testid="analyse-layout-grid"');
    expect(boardHtml).toContain('data-testid="analyse-sidebar"');
    expect(boardHtml).toContain('Analyse');
    expect(boardHtml).toContain('Leider');
    expect(boardHtml).toContain('Dummy');
    // Tijdens analyse van een voltooid spel hoort de interactieve biedbox niet onder de tafel te staan
    expect(boardHtml).not.toContain('data-testid="bidding-box"');
  });

  it('2) AnalyseTrickTable rendert vaste kop (# | N | O | Z | W), 2-kleuren vs 4-kleuren kaarten en uitkomst/winnaar markeringen', () => {
    const game = maakCompletedGame();

    const html2Color = renderToStaticMarkup(
      <AnalyseTrickTable
        slagen={game.slagen}
        kaartSet="set1-2color"
        onSelectPlay={() => {}}
      />
    );

    expect(html2Color).toContain('data-testid="analyse-trick-table"');
    expect(html2Color).toContain('>#<');
    expect(html2Color).toContain('>N<');
    expect(html2Color).toContain('>O<');
    expect(html2Color).toContain('>Z<');
    expect(html2Color).toContain('>W<');
    expect(html2Color).toContain('data-uitkomst="true"');
    expect(html2Color).toContain('data-winnaar="true"');
    // 2-kleuren: Ruiten is karmijnrood (text-[#C81E1E]), Klaveren is donker (text-slate-900)
    expect(html2Color).toContain('text-[#C81E1E]');
    expect(html2Color).toContain('text-slate-900');
    expect(html2Color).not.toContain('text-amber-600');

    const html4Color = renderToStaticMarkup(
      <AnalyseTrickTable
        slagen={game.slagen}
        kaartSet="set2-4color"
        onSelectPlay={() => {}}
      />
    );
    // 4-kleuren: Ruiten oranje/amber (text-amber-600), Klaveren groen (text-emerald-700)
    expect(html4Color).toContain('text-amber-600');
    expect(html4Color).toContain('text-emerald-700');
  });

  it('3) Selecteren van een slag/kaart in de slagentabel houdt uitleg verborgen in Speler-modus en toont korte beslissingsuitleg in Trainermodus zonder regel-IDs (Opdracht 188)', () => {
    const game = maakCompletedGame();
    addCompletedGame(game);
    setActiveGameId(game.id);

    // Navigeer naar slag 1, 1e kaart (uitkomst van West -> trace-s1-w)
    gaNaarSlag(1, 1);
    const spelerHtml = renderToStaticMarkup(<BoardTable />);
    expect(spelerHtml).not.toContain('data-testid="inline-cardplay-trace"');
    expect(spelerHtml).not.toContain('LEAD_FOURTH_HIGHEST_NT');

    // In Trainer-modus is alleen de korte afspeelbeslissing zichtbaar zonder regel-IDs of kandidatenbomen
    let trainerHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
    expect(trainerHtml).toContain('data-testid="inline-cardplay-trace"');
    expect(trainerHtml).toContain('Uitkomst vierde van boven uit langste kleur tegen Sans Atout.');
    expect(trainerHtml).not.toContain('LEAD_FOURTH_HIGHEST_NT');
    expect(trainerHtml).not.toContain('ATTITUDE_ENCOURAGE');

    // Klik/selecteer andere trace-ID -> Zuid's ♦A
    selecteerTraceOpId('trace-s1-z');
    trainerHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
    expect(trainerHtml).toContain('Leider wint de slag zo goedkoop mogelijk.');
    expect(trainerHtml).not.toContain('FOURTH_HAND_WIN_CHEAPEST');
  });

  it('4) Selecteren van een bod toont in Trainermodus uitsluitend de korte biedbeslissing zonder technische ruleIds of afgewezen alternatieven (Opdracht 188)', () => {
    const game = maakCompletedGame();
    addCompletedGame(game);
    setActiveGameId(game.id);
    selecteerBodIndex(0);

    // Speler-modus verbergt de trainer-toelichting
    const spelerHtml = renderToStaticMarkup(
      <AnalyseSidebar
        game={game}
        initialTab="bidding"
        mode="speler"
        kaartSet="set2-4color"
      />
    );
    expect(spelerHtml).not.toContain('data-testid="inline-bidding-trace"');

    // Trainer toont alleen korte uitleg + HCP/verdeling, zonder technische ruleId of afgewezen alternatieven
    const trainerHtml = renderToStaticMarkup(
      <AnalyseSidebar
        game={game}
        initialTab="bidding"
        mode="trainer"
        kaartSet="set2-4color"
      />
    );
    expect(trainerHtml).toContain('data-testid="inline-bidding-trace"');
    expect(trainerHtml).toContain('Evenwichtige hand met 16 HCP');
    expect(trainerHtml).toContain('16 HCP');
    expect(trainerHtml).not.toContain('OPENING_1SA_BALANCED');
    expect(trainerHtml).not.toContain('Afgewezen alternatieven');
    expect(trainerHtml).not.toContain('Geëvalueerde regels');
  });

  it('5) GameTable toont na slag 13 naast ScoreScreen rolbewust het Slagenoverzicht (Speler) of de AnalyseSidebar (Trainer)', () => {
    const deal = maakMockDeal();
    const commonProps = {
      initialHanden: {
        Noord: deal.north,
        Oost: deal.east,
        Zuid: deal.south,
        West: deal.west,
      },
      initialFinalContract: {
        bod: { bieder: 'south' as const, niveau: 4 as const, kleur: 'hearts' as const },
        level: 4 as const,
        suit: 'hearts' as const,
        declarer: 'south' as const,
        isDouble: false,
        isRedouble: false,
      },
      initialSlagenStand: { nz: 10, ow: 3 },
      initialBiedingen: [
        { type: BodType.Bod, niveau: 4 as const, kleur: BiedKleur.Harten, speler: 'south' as const },
        { type: BodType.Pas, speler: 'west' as const },
        { type: BodType.Pas, speler: 'north' as const },
        { type: BodType.Pas, speler: 'east' as const },
      ],
    };

    // Speler-profiel (standaard): rustig Slagenoverzicht zonder AnalyseSidebar
    const spelerHtml = renderToStaticMarkup(<GameTable {...commonProps} />);
    expect(spelerHtml).toContain('data-testid="scorescreen-container"');
    expect(spelerHtml).toContain('data-testid="resultaat-slagenoverzicht"');

    // Trainer-profiel: geïntegreerde AnalyseSidebar met traces
    savePreferences({ ...DEFAULT_PREFERENCES, inspectieModus: 'trainer', analyseModus: 'trainer' });
    const trainerHtml = renderToStaticMarkup(<GameTable {...commonProps} />);
    expect(trainerHtml).toContain('data-testid="scorescreen-container"');
    expect(trainerHtml).toContain('data-testid="analyse-sidebar"');
  });
});
