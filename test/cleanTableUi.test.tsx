import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameTable } from '../src/ui/components/GameTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { BoardTable } from '../src/ui/BoardTable';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { Kleur, Rang, type Deal, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { CompletedGame } from '../src/types/gameHistory';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  clearCardPlayTraces,
  recordCardPlayTrace,
  getCardPlayTraces,
} from '../src/store/cardPlayTraceStore';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import {
  gaNaarSlag,
  resetAnalyse,
  selecteerBodIndex,
} from '../src/store/analyseStore';
import { stelActieveTaalIn } from '../src/i18n';

function maakTestHanden(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand> {
  const rangen = [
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
  return {
    Noord: rangen.map((rang) => ({ kleur: Kleur.Schoppen, rang })),
    Oost: rangen.map((rang) => ({ kleur: Kleur.Harten, rang })),
    Zuid: rangen.map((rang) => ({ kleur: Kleur.Ruiten, rang })),
    West: rangen.map((rang) => ({ kleur: Kleur.Klaveren, rang })),
  };
}

function maakTestDeal(): Deal {
  const h = maakTestHanden();
  return {
    north: h.Noord,
    east: h.Oost,
    south: h.Zuid,
    west: h.West,
  };
}

const sampleBiddingTrace: BiddingTrace = {
  seat: 'North',
  auctionHistory: [],
  handEvaluation: {
    hcp: 13,
    zarPoints: 27,
    distribution: [4, 4, 3, 2],
    longestSuitLength: 4,
    playTricks: 5,
    hasStopperInOpponentSuit: false,
  },
  consideredRules: [
    {
      ruleId: 'NBB_GROEN_1_OPENING_1H',
      ruleName: '1♥ Opening (12-19 HCP, 4+ ♥)',
      category: 'NBB_LESSON',
      matched: true,
    },
    {
      ruleId: 'OPENING_1SA_15_17',
      ruleName: '1SA Opening (15-17 HCP)',
      category: 'NBB_LESSON',
      matched: false,
      rejectionReason: 'HCP (13) valt buiten 15-17',
    },
  ],
  selectedBid: {
    bid: '1♥',
    triggeringRuleId: 'NBB_GROEN_1_OPENING_1H',
    triggeringRuleName: '1♥ Opening (12-19 HCP, 4+ ♥)',
    humanExplanation: '12–14 HCP, 4-kaart ♥.',
  },
  rejectedAlternativeBids: [
    {
      bid: '1SA',
      reason: 'Te weinig punten (13 HCP in plaats van 15–17 HCP).',
    },
  ],
};

const sampleCardPlayTrace: CardPlayTrace = {
  id: 'trace-s1-z',
  context: {
    trickNumber: 1,
    playIndexInTrick: 4,
    seat: 'Z',
    role: 'DECLARER',
    dutchRole: 'leider',
    trumpSuit: '♥',
    ledSuit: '♥',
    contract: '2♥ door Noord',
    activeSignalSystem: 'STANDARD_HIGH_LOW',
  },
  chosenCard: '♥V',
  matchedRuleId: 'FINESSE_KING_HEARTS_VIA_SOUTH',
  decisionSource: 'RULE_BASED',
  signalMeaning: 'NONE',
  candidates: [
    {
      card: '♥V',
      score: 95,
      ruleId: 'FINESSE_KING_HEARTS_VIA_SOUTH',
      reason: 'Snit op ♥H via Zuid.',
      expectedTricks: 9,
    },
    {
      card: '♥A',
      score: 72,
      ruleId: 'CASH_TOP_WINNER',
      reason: 'Slaan van ♥A geeft ♥H vrij.',
      expectedTricks: 8,
    },
  ],
  ddsOptimalCards: ['♥V'],
  notes: ['DDS optimaal: 9 slagen.'],
  trainerExplanation: 'Snit op ♥H via Zuid.',
  developerSummary: 'Z -> ♥V [FINESSE_KING_HEARTS_VIA_SOUTH]',
};

function maakTestCompletedGame(): CompletedGame {
  const deal = maakTestDeal();
  return {
    id: 'clean-ui-game-188',
    timestamp: 1700000188000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'north', niveau: 2, kleur: 'hearts' },
      level: 2,
      suit: 'hearts',
      declarer: 'north',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '2♥ door Noord',
    leider: 'Noord',
    tricksMade: 9,
    score: 140,
    vulnerability: 'None',
    isRondgepast: false,
    deal,
    biedverloop: [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        speler: 'north',
        uitleg: '12–14 HCP, 4-kaart ♥.',
        trace: sampleBiddingTrace,
      },
      { type: BodType.Pas, speler: 'east' },
      {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        speler: 'south',
      },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    biddingTraces: [sampleBiddingTrace],
    cardPlayTraces: [sampleCardPlayTrace],
    slagen: [
      {
        slagNummer: 1,
        uitkomst: 'Oost',
        leadKleur: Kleur.Harten,
        troefKleur: Kleur.Harten,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Vrouw } },
          { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Drie } },
          { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
        ],
      },
    ],
    gever: 'Noord',
  };
}

describe('Opdracht 188 — UI Opschonen: Geen Trace-Panels/Knoppen/Modals, Korte Trainermodus & Alleen Alert-Uitleg aan Tafel', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    clearGameHistory();
    clearCardPlayTraces();
    resetAnalyse();
    const prefs = {
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'off' as const,
      analyseModus: 'speler' as const,
      wedstrijdregels: true,
    };
    savePreferences(prefs);
    userPreferencesStore.werkVoorkeurenBij(prefs);
    setDevBiddingTraceEnabled(false);
  });

  it('1. rendert geen trace-panels, trace-knoppen of trace-modals in Speler- of Trainermodus (of als maar één van developer / developerTrace aan staat), maar toont de developer trace wél als developer én developerTrace beiden aan staan', () => {
    recordCardPlayTrace(sampleCardPlayTrace);

    const handen = maakTestHanden();
    const biedingen: Bid[] = [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        speler: 'north',
        trace: sampleBiddingTrace,
      },
    ];

    // 1a. Alleen developerTrace aan, maar modus is 'speler' / 'off' -> GEEN trace-UI
    setDevBiddingTraceEnabled(true);
    const spelerMetTraceToggleHtml = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={biedingen}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="bidding-trace-panel"');
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="open-inspector-btn"');
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="open-cardplay-inspector-btn"');
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="inspect-trace-btn-0"');
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="bidding-inspector-modal"');
    expect(spelerMetTraceToggleHtml).not.toContain('data-testid="cardplay-inspector-modal"');

    // 1b. Alleen developer-modus aan, maar developerTrace UIT -> GEEN trace-panel
    setDevBiddingTraceEnabled(false);
    const devPrefs = {
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'developer' as const,
      analyseModus: 'developer' as const,
      wedstrijdregels: true,
    };
    savePreferences(devPrefs);
    userPreferencesStore.werkVoorkeurenBij(devPrefs);

    const devZonderTraceToggleHtml = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={biedingen}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(devZonderTraceToggleHtml).not.toContain('data-testid="bidding-trace-panel"');

    // 1c. Zowel developer-modus ALS developerTrace AAN -> Developer Trace MOET zichtbaar zijn
    setDevBiddingTraceEnabled(true);
    const devEnTraceBeidenAanHtml = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={biedingen}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(devEnTraceBeidenAanHtml).toContain('data-testid="bidding-trace-panel"');

    const game = maakTestCompletedGame();
    addCompletedGame(game);
    setActiveGameId(game.id);
    selecteerBodIndex(0);
    gaNaarSlag(1, 2);

    const boardTableBeidenAanHtml = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="developer" />
    );
    expect(boardTableBeidenAanHtml).toContain('data-testid="bidding-trace-panel"');
    expect(boardTableBeidenAanHtml).toContain('FINESSE_KING_HEARTS_VIA_SOUTH');

    const analyseViewBeidenAanHtml = renderToStaticMarkup(
      <AnalyseAndComposerView actieveSubTab="inspector" />
    );
    expect(analyseViewBeidenAanHtml).toContain('data-testid="bidding-trace-panel"');

    const sidebarBiedenDevBeidenAanHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} initialTab="bidding" mode="developer" />
    );
    expect(sidebarBiedenDevBeidenAanHtml).toContain('NBB_GROEN_1_OPENING_1H');
    expect(sidebarBiedenDevBeidenAanHtml).toContain('OPENING_1SA_15_17');
    expect(sidebarBiedenDevBeidenAanHtml).toContain('Geëvalueerde regels');

    // Achterliggende trace-data blijft altijd beschikbaar
    expect(getCardPlayTraces()).toHaveLength(1);
    expect(game.biddingTraces?.[0]?.selectedBid.triggeringRuleId).toBe(
      'NBB_GROEN_1_OPENING_1H'
    );
  });

  it('2. toont op de Speeltafel géén uitlegtekst of regel-badges bij niet-gealerteerde biedingen, en wél uitlegtekst bij gealerteerde biedingen (isAlert === true)', () => {
    const nietGealerteerdeBiedingen: Bid[] = [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        speler: 'north',
        alert: false,
        uitleg: '5-kaart Harten opening, 12-19 HCP',
        analyse: {
          speler: 'Noord',
          hand: [],
          beoordeling: {
            hcp: 14,
            lengtepunten: 1,
            kortepunten: 0,
            distributiepunten: 1,
            zarPunten: 27,
            vorm: '5-3-3-2',
            evenwichtig: true,
            kleurlengtes: {
              [Kleur.Schoppen]: 3,
              [Kleur.Harten]: 5,
              [Kleur.Ruiten]: 3,
              [Kleur.Klaveren]: 2,
            },
          },
          herkomst: {
            type: 'natuurlijk',
            systeemNaam: 'NBB Standaard',
            familieNaam: 'Hoog Opening',
            beschrijving: 'Natuurlijke 1♥ opening.',
            regelId: 'NBB_GROEN_1_OPENING_1H',
            regelNaam: '1♥ Opening (12-19 HCP)',
          },
          alert: false,
          uitleg: '5-kaart Harten opening, 12-19 HCP',
        },
      },
      {
        type: BodType.Pas,
        speler: 'east',
        uitleg: 'Geen passend volgbod',
      },
      {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        speler: 'south',
        alert: false,
        uitleg: '11-12 HCP evenwichtig zonder 4-kaart steun',
      },
    ];

    const zonderAlertHtml = renderToStaticMarkup(
      <BiddingBox
        huidigeBiedingHistorie={nietGealerteerdeBiedingen}
        aanDeBeurt="West"
        gever="Noord"
        onDoeBod={() => {}}
      />
    );

    // De biedingen zelf zijn zichtbaar
    expect(zonderAlertHtml).toContain('1♥');
    expect(zonderAlertHtml).toContain('Pas');
    expect(zonderAlertHtml).toContain('2SA');

    // Geen begeleidende uitlegteksten, regel-ID's of alert-tray voor niet-gealerteerde biedingen
    expect(zonderAlertHtml).not.toContain('5-kaart Harten opening, 12-19 HCP');
    expect(zonderAlertHtml).not.toContain('Geen passend volgbod');
    expect(zonderAlertHtml).not.toContain('11-12 HCP evenwichtig zonder 4-kaart steun');
    expect(zonderAlertHtml).not.toContain('NBB_GROEN_1_OPENING_1H');
    expect(zonderAlertHtml).not.toContain('data-testid="laatste-bod-regel-badge"');
    expect(zonderAlertHtml).not.toContain('Alerts &amp; Conventies');

    // Met een gealerteerd bod (alert: true) wordt de alert-uitleg wél getoond
    const metAlertBiedingen: Bid[] = [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        speler: 'north',
        alert: false,
        uitleg: '15-17 HCP evenwichtig',
      },
      {
        type: BodType.Pas,
        speler: 'east',
      },
      {
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        speler: 'south',
        alert: true,
        uitleg: 'Stayman 2♣: vraagt naar een 4-kaart hoog',
      },
    ];

    const metAlertHtml = renderToStaticMarkup(
      <BiddingHistory
        biedingen={metAlertBiedingen}
        gever="Noord"
        aanDeBeurt="West"
      />
    );

    // Alleen de gealerteerde 2♣ toont de alert-markering (!) met on-demand tooltip; geen blijvende tray of zichtbare tekst
    expect(metAlertHtml).toContain('data-testid="bidding-history-alert-badge"');
    expect(metAlertHtml).not.toContain('data-testid="bidding-alerts-tray"');
    expect(metAlertHtml).not.toContain('>Stayman 2♣: vraagt naar een 4-kaart hoog<');
    expect(metAlertHtml).toContain('Stayman 2♣: vraagt naar een 4-kaart hoog');
    expect(metAlertHtml).not.toContain('15-17 HCP evenwichtig');
  });

  it('3. toont in Trainermodus uitsluitend de korte bied- en afspeelbeslissing (zonder regel-IDs, afgewezen kandidaten of boomstructuren) en verbergt die buiten Trainermodus', () => {
    const game = maakTestCompletedGame();
    addCompletedGame(game);
    setActiveGameId(game.id);
    selecteerBodIndex(0);
    gaNaarSlag(1, 2);

    // 3a. Buiten Trainermodus (standaard spelersmodus): korte trainer-toelichtingen zijn verborgen op zowel Speeltafel als AnalyseSidebar
    const handen = maakTestHanden();
    const speeltafelSpelerHtml = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={game.biedverloop.slice(0, 1)}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(speeltafelSpelerHtml).not.toContain('data-testid="trainer-beslissing-uitleg"');
    expect(speeltafelSpelerHtml).not.toContain('12–14 HCP, 4-kaart ♥.');

    const sidebarBiedenSpelerHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} initialTab="bidding" mode="speler" />
    );
    expect(sidebarBiedenSpelerHtml).not.toContain('data-testid="inline-bidding-trace"');
    expect(sidebarBiedenSpelerHtml).not.toContain('12–14 HCP, 4-kaart ♥.');

    const sidebarAfspelSpelerHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} initialTab="play" mode="speler" />
    );
    expect(sidebarAfspelSpelerHtml).not.toContain('data-testid="inline-cardplay-trace"');
    expect(sidebarAfspelSpelerHtml).not.toContain('Snit op ♥H via Zuid.');

    // 3b. In Trainermodus: toont uitsluitend de korte bied- en afspeelbeslissing (1-2 zinnen), zonder regel-ID's, afgewezen kandidaten of boomstructuren
    const trainerPrefs = {
      ...DEFAULT_PREFERENCES,
      inspectieModus: 'trainer' as const,
      analyseModus: 'trainer' as const,
      wedstrijdregels: true,
    };
    savePreferences(trainerPrefs);
    userPreferencesStore.werkVoorkeurenBij(trainerPrefs);

    const speeltafelTrainerHtml = renderToStaticMarkup(
      <GameTable
        initialHanden={handen}
        initialBiedingen={game.biedverloop.slice(0, 1)}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
      />
    );
    expect(speeltafelTrainerHtml).toContain('data-testid="trainer-beslissing-uitleg"');
    expect(speeltafelTrainerHtml).toContain('12–14 HCP, 4-kaart ♥.');
    expect(speeltafelTrainerHtml).not.toContain('NBB_GROEN_1_OPENING_1H');
    expect(speeltafelTrainerHtml).not.toContain('OPENING_1SA_15_17');
    expect(speeltafelTrainerHtml).not.toContain('Te weinig punten');

    const sidebarBiedenTrainerHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} initialTab="bidding" mode="trainer" />
    );
    expect(sidebarBiedenTrainerHtml).toContain('data-testid="inline-bidding-trace"');
    expect(sidebarBiedenTrainerHtml).toContain('12–14 HCP, 4-kaart ♥.');
    // Geen regel-ID's, geen afgewezen alternatieven, geen geëvalueerde regelboom
    expect(sidebarBiedenTrainerHtml).not.toContain('NBB_GROEN_1_OPENING_1H');
    expect(sidebarBiedenTrainerHtml).not.toContain('OPENING_1SA_15_17');
    expect(sidebarBiedenTrainerHtml).not.toContain('Afgewezen alternatieven');
    expect(sidebarBiedenTrainerHtml).not.toContain('Te weinig punten');
    expect(sidebarBiedenTrainerHtml).not.toContain('Geëvalueerde regels');

    const sidebarAfspelTrainerHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} initialTab="play" mode="trainer" />
    );
    expect(sidebarAfspelTrainerHtml).toContain('data-testid="inline-cardplay-trace"');
    expect(sidebarAfspelTrainerHtml).toContain('Snit op ♥H via Zuid.');
    // Geen regel-ID's, geen afgewezen kandidaat-kaarten, geen technische scores
    expect(sidebarAfspelTrainerHtml).not.toContain('FINESSE_KING_HEARTS_VIA_SOUTH');
    expect(sidebarAfspelTrainerHtml).not.toContain('CASH_TOP_WINNER');
    expect(sidebarAfspelTrainerHtml).not.toContain('Alternatieve speelwijzen');
    expect(sidebarAfspelTrainerHtml).not.toContain('Slaan van ♥A geeft ♥H vrij.');
    expect(sidebarAfspelTrainerHtml).not.toContain('score 95');
  });
});
