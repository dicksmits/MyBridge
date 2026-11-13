import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { HandView } from '../src/ui/HandView';
import { Kleur, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { CompletedGame, CompletedTrick } from '../src/types/gameHistory';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { gaNaarSlag, resetAnalyse, setReplayCursor } from '../src/store/analyseStore';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import {
  berekenAnalyseDdsSlagenStatus,
  evalueerSpeelbareKaartenMetDds,
} from '../src/engine/ddsCardEvaluation';

// Geijkt Bo Haglund corpus Board 1:
// N: 4.KJ32.842.AQ743 | E: JT987.Q876.AK5.2 | S: AK532.T.JT6.T985 | W: Q6.A954.Q973.KJ6
// Noord/Zuid maken 9 slagen in ♣ (3♣ = 9 slagen).
const CORPUS_DEAL_1: Deal = parseDealFromPbn(
  'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
);

const mockBiddingTraces: BiddingTrace[] = [
  {
    seat: 'South',
    auctionHistory: [],
    handEvaluation: {
      hcp: 16,
      zarPoints: 28,
      distribution: [5, 1, 3, 4],
      longestSuitLength: 5,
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
      bid: '3♣',
      triggeringRuleId: 'OPENING_3C_PREEMPT',
      humanExplanation: 'Met 9 punten en lange klaveren bied je 3♣ als eindcontract.',
    },
    rejectedAlternativeBids: [
      { bid: 'Pas', reason: 'Te sterk om in te passen met 4-kaart steun.' },
    ],
  },
];

const mockCardPlayTraces: CardPlayTrace[] = [
  {
    id: 'trace-115-w1',
    context: {
      trickNumber: 1,
      playIndexInTrick: 1,
      seat: 'W',
      role: 'DEFENDER_LHO',
      dutchRole: 'uitkomst',
      trumpSuit: '♣',
      ledSuit: null,
      contract: '3♣ door Zuid',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    chosenCard: '♥A',
    matchedRuleId: 'LEAD_ACE_FROM_AK',
    decisionSource: 'RULE_BASED',
    signalMeaning: 'ATTITUDE_ENCOURAGE',
    candidates: [
      {
        card: '♥A',
        score: 95,
        ruleId: 'LEAD_ACE_FROM_AK',
        reason: 'Directe winstkaart om zicht op dummy te houden.',
        expectedTricks: 4,
      },
      {
        card: '♠V',
        score: 72,
        ruleId: 'LEAD_TOP_OF_SEQUENCE',
        reason: 'Alternatieve uitkomst met schoppen honneur.',
        expectedTricks: 3,
      },
    ],
    ddsOptimalCards: ['♥A'],
    notes: ['Met ♥A blijft de verdediging op schema voor 4 slagen.'],
    trainerExplanation: 'Start met ♥A om eerst te kijken hoe de kaarten in dummy liggen.',
    developerSummary: 'W -> ♥A [LEAD_ACE_FROM_AK]',
  },
];

function maakVolledige52Slagen(deal: Deal): CompletedTrick[] {
  // Gebruik een geldige 13-slagen afwikkeling met de exacte kaarten uit deal
  const slagen: CompletedTrick[] = [];
  for (let i = 0; i < 13; i++) {
    const winnaar = i < 9 ? 'Zuid' : 'West';
    slagen.push({
      slagNummer: i + 1,
      uitkomst: 'West',
      leadKleur: deal.west[i].kleur,
      troefKleur: Kleur.Klaveren,
      winnaar,
      kaarten: [
        { speler: 'West', kaart: deal.west[i] },
        { speler: 'Noord', kaart: deal.north[i] },
        { speler: 'Oost', kaart: deal.east[i] },
        { speler: 'Zuid', kaart: deal.south[i] },
      ],
    });
  }
  return slagen;
}

function maakTestGame(slagenCount = 2): CompletedGame {
  const alleSlagen = maakVolledige52Slagen(CORPUS_DEAL_1);
  const biedverloop: Bid[] = [
    { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south', trace: mockBiddingTraces[0] },
    { type: BodType.Pas, speler: 'west' },
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
  ];

  return {
    id: `game-ux-115-${slagenCount}`,
    timestamp: 1700000000000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'south', niveau: 3, kleur: 'clubs' },
      level: 3,
      suit: 'clubs',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3♣ door Zuid',
    leider: 'Zuid',
    tricksMade: 9,
    score: 110,
    vulnerability: 'None',
    isRondgepast: false,
    deal: CORPUS_DEAL_1,
    biedverloop,
    biddingTraces: mockBiddingTraces,
    cardPlayTraces: mockCardPlayTraces,
    slagen: alleSlagen.slice(0, slagenCount),
    gever: 'Zuid',
  };
}

describe('Sessie 115 — Analyse-scherm UX Overhaul: Stabiele Speeltafel, Speler-modus & DDS-badges op Kaartafbeeldingen', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
    savePreferences({ ...DEFAULT_PREFERENCES, kaartSet: 'set1-2color' });
  });

  it('1) Analyse-scherm gebruikt vaste 2-koloms grid (minmax(0,1fr) 420px), vaste arena-hoogte en scrollbare sidebar', () => {
    const game = maakTestGame(2);
    addCompletedGame(game);
    setActiveGameId(game.id);
    setReplayCursor(0);

    const html = renderToStaticMarkup(<BoardTable />);

    expect(html).toContain('lg:grid-cols-[minmax(0,1fr)_420px]');
    expect(html).toContain('overflow-y-auto');
    expect(html).toContain('data-testid="actieve-slag-arena"');
    expect(html).toContain('data-testid="naspeel-navigatiebalk"');
    // Ook op stap 0 moet het 4-kaarten middenveld al zijn vaste structuur renderen
    expect(html).toContain('data-testid="slag-arena-slot-north"');
    expect(html).toContain('data-testid="slag-arena-slot-south"');
  });

  it('2) AnalyseSidebar start standaard in Speler-modus zonder technische regel-IDs, met Speler/Trainer/Developer-schakelaar', () => {
    const game = maakTestGame(2);

    // Standaard (Speler-modus)
    const spelerHtml = renderToStaticMarkup(<AnalyseSidebar game={game} />);
    expect(spelerHtml).toContain('data-testid="sidebar-mode-speler"');
    expect(spelerHtml).toContain('data-testid="sidebar-mode-trainer"');
    expect(spelerHtml).toContain('data-testid="sidebar-mode-developer"');
    expect(spelerHtml).toContain('Waarom deze kaart?');
    expect(spelerHtml).toContain('Start met ♥A om eerst te kijken hoe de kaarten in dummy liggen.');
    expect(spelerHtml).toContain('Partner aanmoedigen');
    // Geen technische IDs / enums / dev-scores in Speler-modus
    expect(spelerHtml).not.toContain('LEAD_ACE_FROM_AK');
    expect(spelerHtml).not.toContain('ATTITUDE_ENCOURAGE');
    expect(spelerHtml).not.toContain('score 95');
    expect(spelerHtml).not.toContain('RULE_BASED');

    // Trainer-modus: wel conventienaam, signaleersysteem & alternatieven, nog geen ruwe score/ruleId
    const trainerHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} mode="trainer" />
    );
    expect(trainerHtml).toContain('Schiedams seinen');
    expect(trainerHtml).toContain('Alternatieve');
    expect(trainerHtml).toContain('♠V');
    expect(trainerHtml).not.toContain('LEAD_ACE_FROM_AK');
    expect(trainerHtml).not.toContain('score 95');

    // Developer-modus: volledige technische trace zichtbaar
    const devHtml = renderToStaticMarkup(
      <AnalyseSidebar game={game} mode="developer" />
    );
    expect(devHtml).toContain('LEAD_ACE_FROM_AK');
    expect(devHtml).toContain('ATTITUDE_ENCOURAGE');
    expect(devHtml).toContain('score 95');
    expect(devHtml).toContain('RULE_BASED');
  });

  it('3) DDS-slagentelling rekent zuiver (Behaald + Nog te gaan = Totaal) bij start, halverwege en na slag 13', () => {
    const volledigeSlagen = maakVolledige52Slagen(CORPUS_DEAL_1);

    // Stap 0: Behaald 0 + Nog te gaan 9 = Totaal 9 (Contract 3♣ = 9 -> '=')
    const startStatus = berekenAnalyseDdsSlagenStatus({
      actieveDeal: CORPUS_DEAL_1,
      displayDeal: CORPUS_DEAL_1,
      troef: Kleur.Klaveren,
      declarer: 'south',
      contractLevel: 3,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
    });
    expect(startStatus.reedsBehaaldLeider).toBe(0);
    expect(startStatus.nogTeGaanDds).toBe(9);
    expect(startStatus.totaalVerwachtLeider).toBe(9);
    expect(startStatus.reedsBehaaldLeider + startStatus.nogTeGaanDds).toBe(
      startStatus.totaalVerwachtLeider
    );
    expect(startStatus.contractResultaatLabel).toBe('=');

    // Halverwege (4 slagen voltooid: 3 voor leider, 1 voor verdediging -> 9 resterende slagen)
    const gespeeld16 = new Set(
      volledigeSlagen.slice(0, 4).flatMap((s) => s.kaarten.map((k) => `${k.kaart.kleur}-${k.kaart.rang}`))
    );
    const midDeal: Deal = {
      north: CORPUS_DEAL_1.north.filter((k) => !gespeeld16.has(`${k.kleur}-${k.rang}`)),
      east: CORPUS_DEAL_1.east.filter((k) => !gespeeld16.has(`${k.kleur}-${k.rang}`)),
      south: CORPUS_DEAL_1.south.filter((k) => !gespeeld16.has(`${k.kleur}-${k.rang}`)),
      west: CORPUS_DEAL_1.west.filter((k) => !gespeeld16.has(`${k.kleur}-${k.rang}`)),
    };
    const midStatus = berekenAnalyseDdsSlagenStatus({
      actieveDeal: CORPUS_DEAL_1,
      displayDeal: midDeal,
      troef: Kleur.Klaveren,
      declarer: 'south',
      contractLevel: 3,
      reedsBehaaldLeider: 3,
      reedsBehaaldVerdediging: 1,
      currentTrickCards: [],
      leadKleur: null,
    });
    expect(midStatus.resterendeSlagen).toBe(9);
    expect(midStatus.nogTeGaanDds).toBeGreaterThanOrEqual(0);
    expect(midStatus.nogTeGaanDds).toBeLessThanOrEqual(9);
    expect(midStatus.reedsBehaaldLeider + midStatus.nogTeGaanDds).toBe(
      midStatus.totaalVerwachtLeider
    );

    // Na slag 13 (alle 52 kaarten gespeeld: 9 behaald door leider, 4 verdediging)
    const endStatus = berekenAnalyseDdsSlagenStatus({
      actieveDeal: CORPUS_DEAL_1,
      displayDeal: { north: [], east: [], south: [], west: [] },
      troef: Kleur.Klaveren,
      declarer: 'south',
      contractLevel: 3,
      reedsBehaaldLeider: 9,
      reedsBehaaldVerdediging: 4,
      currentTrickCards: [],
      leadKleur: null,
    });
    expect(endStatus.resterendeSlagen).toBe(0);
    expect(endStatus.nogTeGaanDds).toBe(0);
    expect(endStatus.totaalVerwachtLeider).toBe(9);
    expect(endStatus.contractResultaatLabel).toBe('=');

    // UI-integratie op BoardTable toont de eenduidige DDS-slagentellingbalk
    const game = maakTestGame(13);
    addCompletedGame(game);
    setActiveGameId(game.id);
    gaNaarSlag(1, 1);

    const html = renderToStaticMarkup(<BoardTable />);
    expect(html).toContain('data-testid="dds-slagentelling-balk"');
    expect(html).toContain('Behaald:');
    expect(html).toContain('Nog te gaan (DDS):');
    expect(html).toContain('Totaal:');
  });

  it('4) Speelbare kaarten op tafel worden als kaartafbeeldingen met contractresultaat-badge (=, +1, -1) op de hoek gerenderd', () => {
    // Directe HandView check met kaartafbeelding + contractbadge
    const evalResult = evalueerSpeelbareKaartenMetDds({
      deal: CORPUS_DEAL_1,
      troef: Kleur.Klaveren,
      spelerAanZet: 'south',
      contractDoelSlagen: 9,
      reedsBehaaldLeider: 0,
      declarer: 'south',
    });

    const kaartEvaluaties: Record<string, (typeof evalResult.evaluaties)[number]> = {};
    for (const ev of evalResult.evaluaties) {
      kaartEvaluaties[`${ev.kaart.kleur}-${ev.kaart.rang}`] = ev;
    }

    const handHtml = renderToStaticMarkup(
      <HandView
        hand={CORPUS_DEAL_1.south}
        windrichting="Zuid"
        actief={true}
        kaartEvaluaties={kaartEvaluaties}
        toonDdsMarkering={true}
      />
    );

    // Kaartafbeeldingen (<img src="/cards/...">) én hoek-badge ('=') met totaalaantal slagen tooltip
    expect(handHtml).toContain('<img');
    expect(handHtml).toContain('/cards/');
    expect(handHtml).toContain('data-testid="dds-kaart-badge"');
    expect(handHtml).toContain('>=<');
    expect(handHtml).toContain('9 slagen totaal (=, optimaal)');

    // Check met overslag (+1) en downslag (-1) badges
    const overslagEval = evalueerSpeelbareKaartenMetDds({
      deal: CORPUS_DEAL_1,
      troef: Kleur.Klaveren,
      spelerAanZet: 'south',
      contractDoelSlagen: 8, // 2♣ = 8 slagen -> 9 slagen = +1
      reedsBehaaldLeider: 0,
      declarer: 'south',
    });
    expect(overslagEval.evaluaties.some((e) => e.badgeTekst === '+1')).toBe(true);

    const downEval = evalueerSpeelbareKaartenMetDds({
      deal: CORPUS_DEAL_1,
      troef: Kleur.Klaveren,
      spelerAanZet: 'south',
      contractDoelSlagen: 10, // 4♣ = 10 slagen -> 9 slagen = -1
      reedsBehaaldLeider: 0,
      declarer: 'south',
    });
    expect(downEval.evaluaties.some((e) => e.badgeTekst === '-1')).toBe(true);
  });
});
