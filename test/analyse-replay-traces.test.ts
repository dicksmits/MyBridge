import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { BodType, type BiedCall, type Bid } from '../src/types/bidding';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { CompletedGame, CompletedTrick, SpelerWindrichting } from '../src/types/gameHistory';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { GameTable as EngineGameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { kiesBiedingMetTrace, type BiddingTrace } from '../src/engine/bridge/tracing';
import { bepaalBiedContext } from '../src/engine/biddingEngine';
import { evalueerSpeelKaartMetTrace, type SpeelContext } from '../src/engine/ai/playPipeline';
import { ddsAnalytischeKiezer, evalueerKandidatenMetDds, type DdsStrategieOpties } from '../src/engine/ai/ddsStrategy';
import {
  addCompletedGame,
  clearGameHistory,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import {
  clearCardPlayTraces,
  getCardPlayTraces,
  recordCardPlayTrace,
} from '../src/store/cardPlayTraceStore';
import {
  analyseStore,
  activeerAnalyseNaSpel,
  gaNaarBegin,
  gaNaarEinde,
  gaNaarSlag,
  getAnalyseMoment,
  laadSpelVoorAnalyse,
  reconstructAnalyseMoment,
  resetAnalyse,
  selecteerBodIndex,
  volgendeZet,
  vorigeZet,
} from '../src/store/analyseStore';

const SPELER_EN_TO_NL: Record<Speler, SpelerWindrichting> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

async function speelVolledigRobotSpel(deal: Deal, gameId: string): Promise<CompletedGame> {
  clearCardPlayTraces();
  const biedCalls: BiedCall[] = [];
  const cardPlayTraces: CardPlayTrace[] = [];
  const voltooideSlagen: CompletedTrick[] = [];

  const botN = new RobotSpeler('n', 'Noord', 'north', { hand: deal.north });
  const botE = new RobotSpeler('e', 'Oost', 'east', { hand: deal.east });
  const botS = new RobotSpeler('s', 'Zuid', 'south', { hand: deal.south });
  const botW = new RobotSpeler('w', 'West', 'west', { hand: deal.west });

  const table = new EngineGameTable({
    spelers: { north: botN, east: botE, south: botS, west: botW },
    dealer: 'north',
    vulnerability: 'None',
    deal,
    events: {
      onBodGedaan: (call) => {
        biedCalls.push(call);
      },
      onKaartGespeeld: (_speler, _kaart, trace) => {
        if (trace) {
          cardPlayTraces.push(trace);
          recordCardPlayTrace(trace);
        }
      },
      onSlagVoltooid: (slag: SlagVoltooid) => {
        const kaarten = (slag.kaarten ?? []).map((item) => ({
          speler: SPELER_EN_TO_NL[item.speler],
          kaart: item.kaart,
        }));
        voltooideSlagen.push({
          slagNummer: voltooideSlagen.length + 1,
          leadKleur: slag.voorgespeeldeKleur,
          troefKleur: slag.troef ?? null,
          winnaar: SPELER_EN_TO_NL[slag.winnaar],
          uitkomst: kaarten[0]?.speler,
          kaarten,
        });
      },
    },
  });

  const resultaat = await table.speelVolledigSpel();

  const biedverloop: Bid[] = biedCalls.map((call) => {
    if (call.callType === 'pass') {
      return { type: BodType.Pas, speler: call.bieder, trace: call.trace };
    }
    if (call.callType === 'double') {
      return { type: BodType.Double, speler: call.bieder, trace: call.trace };
    }
    if (call.callType === 'redouble') {
      return { type: BodType.Redouble, speler: call.bieder, trace: call.trace };
    }
    const suit = call.bod?.kleur ?? 'notrump';
    return {
      type: BodType.Bod,
      niveau: call.bod?.niveau ?? 1,
      isSansAtout: suit === 'notrump',
      speler: call.bieder,
      trace: call.trace,
    };
  });

  const biddingTraces: BiddingTrace[] = biedCalls.map((call, idx) => {
    if (call.trace) {
      return call.trace as BiddingTrace;
    }
    const ctx = bepaalBiedContext(biedverloop.slice(0, idx), { speler: call.bieder });
    return kiesBiedingMetTrace(deal[call.bieder], ctx).trace;
  });

  const leiderEn = resultaat.contract?.declarer ?? 'south';
  const leiderNl = SPELER_EN_TO_NL[leiderEn];
  const isNz = leiderEn === 'north' || leiderEn === 'south';

  return {
    id: gameId,
    timestamp: Date.now(),
    boardNumber: 1,
    contract: resultaat.contract,
    contractString: resultaat.contract ? `${resultaat.contract.level}${resultaat.contract.suit}` : 'Rondgepast',
    leider: resultaat.contract ? leiderNl : null,
    tricksMade: isNz ? resultaat.slagenNs : resultaat.slagenEw,
    score: resultaat.scoreResultaat?.score ?? 0,
    vulnerability: 'None',
    isRondgepast: resultaat.isIngegooid,
    deal: {
      north: [...deal.north],
      east: [...deal.east],
      south: [...deal.south],
      west: [...deal.west],
    },
    biedverloop,
    biddingTraces,
    slagen: voltooideSlagen,
    gever: 'Noord',
    cardPlayTraces,
  };
}

describe('Sessie 113 — Datakoppeling & Nakaarten-state: Bied-/Afspel-traces, Replay & DDS-zichtbaarheid', () => {
  // Board 1 uit optimum_result.pbn — gegarandeerd actief contract (geen 4x Pas)
  const testDeal1: Deal = parseDealFromPbn(
    'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
  );
  // Board 2 uit optimum_result.pbn
  const testDeal2: Deal = parseDealFromPbn(
    'N:A843.QJ6.K.A6542 KQ9752.K74.8742.:T.A93.QT93.KJ873:J6.T852.AJ65.QT9'.replace(/:T\./, ' T.').replace(/:J6\./, ' J6.')
  );

  beforeEach(() => {
    clearGameHistory();
    clearCardPlayTraces();
    resetAnalyse();
  });

  describe('1. Volledige trace-opslag na slag 13 en bij heropenen vanuit historie', () => {
    it('bewaart alle BiedTraces en alle 52 CardPlayTraces na slag 13 zonder dat ze worden gewist', async () => {
      const completedGame = await speelVolledigRobotSpel(testDeal1, 'game-full-1');

      expect(completedGame.isRondgepast).toBe(false);
      expect(completedGame.slagen.length).toBe(13);
      expect(completedGame.biddingTraces?.length).toBe(completedGame.biedverloop.length);
      expect(completedGame.biedverloop.every((b) => Boolean(b.trace))).toBe(true);
      expect(completedGame.cardPlayTraces?.length).toBe(52);

      // Slagvolgorde en uitkomst zijn exact vastgelegd
      for (let i = 0; i < 13; i++) {
        expect(completedGame.slagen[i].kaarten.length).toBe(4);
        expect(completedGame.slagen[i].uitkomst).toBe(completedGame.slagen[i].kaarten[0].speler);
      }

      // Simuleer afronden van spel (slag 13 voltooid -> opslaan in gameHistory)
      addCompletedGame(completedGame);

      // Traces mogen NIET zijn gewist na slag 13
      expect(getCardPlayTraces().length).toBe(52);
      const snap = analyseStore.getSnapshot();
      expect(snap.isAnalyseActief).toBe(true);
      expect(snap.actiefSpelId).toBe('game-full-1');
      expect(snap.biddingTraces.length).toBe(completedGame.biedverloop.length);
      expect(snap.cardPlayTraces.length).toBe(52);
    });

    it('herstelt zowel biddingTraces als cardPlayTraces bij het heropenen van een eerder spel uit gameHistoryStore', async () => {
      const game1 = await speelVolledigRobotSpel(testDeal1, 'hist-game-1');
      const game2 = await speelVolledigRobotSpel(testDeal2, 'hist-game-2');

      addCompletedGame(game1);
      addCompletedGame(game2);

      // Wis actieve play-traces alsof gebruiker intussen iets anders deed
      clearCardPlayTraces();
      expect(getCardPlayTraces().length).toBe(0);

      // Heropen game1 via gameHistoryStore
      setActiveGameId('hist-game-1');

      const snap1 = analyseStore.getSnapshot();
      expect(snap1.isAnalyseActief).toBe(true);
      expect(snap1.actiefSpelId).toBe('hist-game-1');
      expect(snap1.biddingTraces.length).toBe(game1.biedverloop.length);
      expect(snap1.cardPlayTraces.length).toBe(52);
      expect(getCardPlayTraces().length).toBe(52);

      // Wissel naar game2
      setActiveGameId('hist-game-2');
      const snap2 = analyseStore.getSnapshot();
      expect(snap2.actiefSpelId).toBe('hist-game-2');
      expect(snap2.biddingTraces.length).toBe(game2.biedverloop.length);
      expect(snap2.cardPlayTraces.length).toBe(52);
    });
  });

  describe('2. Replay-cursor, stap-voor-stap navigatie & reconstructie van het speelmoment', () => {
    it('navigeert exact met gaNaarBegin, volgendeZet, vorigeZet, gaNaarSlag en gaNaarEinde', async () => {
      const game = await speelVolledigRobotSpel(testDeal1, 'replay-game-1');
      laadSpelVoorAnalyse(game);

      // Beginpositie (stap 0): alle 52 kaarten in handen, geen kaarten op tafel
      gaNaarBegin();
      const moment0 = getAnalyseMoment();
      expect(moment0).not.toBeNull();
      expect(moment0!.replayCursor).toBe(0);
      expect(moment0!.slagNummer).toBe(1);
      expect(moment0!.zetInSlag).toBe(0);
      expect(moment0!.huidigeSlagKaarten.length).toBe(0);
      expect(moment0!.resterendeHanden.north.length).toBe(13);
      expect(moment0!.resterendeHanden.east.length).toBe(13);
      expect(moment0!.resterendeHanden.south.length).toBe(13);
      expect(moment0!.resterendeHanden.west.length).toBe(13);
      expect(moment0!.slagenStand).toEqual({ nz: 0, ow: 0 });
      expect(moment0!.slagWinnaar).toBeNull();

      // Stap 1: uitkomst naar slag 1
      volgendeZet();
      const moment1 = getAnalyseMoment()!;
      expect(moment1.replayCursor).toBe(1);
      expect(moment1.slagNummer).toBe(1);
      expect(moment1.zetInSlag).toBe(1);
      expect(moment1.huidigeSlagKaarten.length).toBe(1);
      expect(moment1.uitkomstSpeler).toBe(game.slagen[0].uitkomst);
      expect(moment1.actieveCardPlayTrace?.id).toBe(game.cardPlayTraces![0].id);

      // Spring naar slag 2, kaart 4 (einde van slag 2)
      gaNaarSlag(2, 4);
      const momentSlag2Eind = getAnalyseMoment()!;
      expect(momentSlag2Eind.replayCursor).toBe(8);
      expect(momentSlag2Eind.slagNummer).toBe(2);
      expect(momentSlag2Eind.zetInSlag).toBe(4);
      expect(momentSlag2Eind.huidigeSlagKaarten.length).toBe(4);
      expect(momentSlag2Eind.uitkomstSpeler).toBe(game.slagen[1].uitkomst);
      expect(momentSlag2Eind.slagWinnaar).toBe(game.slagen[1].winnaar);
      expect(momentSlag2Eind.slagenStand.nz + momentSlag2Eind.slagenStand.ow).toBe(2);
      expect(momentSlag2Eind.resterendeHanden.north.length).toBe(11);
      expect(momentSlag2Eind.resterendeHanden.east.length).toBe(11);
      expect(momentSlag2Eind.resterendeHanden.south.length).toBe(11);
      expect(momentSlag2Eind.resterendeHanden.west.length).toBe(11);

      // Stap terug naar slag 2, kaart 3
      vorigeZet();
      const momentSlag2Kaart3 = getAnalyseMoment()!;
      expect(momentSlag2Kaart3.replayCursor).toBe(7);
      expect(momentSlag2Kaart3.slagWinnaar).toBeNull();
      expect(momentSlag2Kaart3.huidigeSlagKaarten.length).toBe(3);

      // Spring naar einde (stap 52)
      gaNaarEinde();
      const momentEind = getAnalyseMoment()!;
      expect(momentEind.replayCursor).toBe(52);
      expect(momentEind.slagNummer).toBe(13);
      expect(momentEind.zetInSlag).toBe(4);
      expect(momentEind.slagWinnaar).toBe(game.slagen[12].winnaar);
      expect(momentEind.slagenStand.nz + momentEind.slagenStand.ow).toBe(13);
      expect(momentEind.resterendeHanden.north.length).toBe(0);
      expect(momentEind.resterendeHanden.west.length).toBe(0);
    });

    it('koppelt bodselectie via selecteerBodIndex direct aan de bijbehorende BiddingTrace', async () => {
      const game = await speelVolledigRobotSpel(testDeal1, 'bid-trace-link-1');
      activeerAnalyseNaSpel(game);

      expect(game.biedverloop.length).toBeGreaterThanOrEqual(4);
      selecteerBodIndex(0);
      expect(analyseStore.getSnapshot().activeBidIndex).toBe(0);
      expect(getAnalyseMoment()?.actieveBiddingTrace).toEqual(game.biddingTraces![0]);

      const lastIdx = game.biedverloop.length - 1;
      selecteerBodIndex(lastIdx);
      expect(getAnalyseMoment()?.actieveBiddingTrace).toEqual(game.biddingTraces![lastIdx]);

      // Pure helper zonder store werkt ook rechtstreeks
      const directMoment = reconstructAnalyseMoment(game, 4, game.cardPlayTraces);
      expect(directMoment.slagNummer).toBe(1);
      expect(directMoment.zetInSlag).toBe(4);
    });
  });

  describe('3. DDS-evaluatie zichtbaar in CardPlayTrace (zowel Laag 2 heuristiek als Laag 3 DDS)', () => {
    it('verrijkt Laag 2 heuristische traces met DDS expectedTricks per kandidaat en notes', async () => {
      const kaart1 = testDeal1.east.find((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Zeven)!;
      const kaart2 = testDeal1.east.find((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Boer)!;
      const leadKaart = testDeal1.north.find((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Vier)!;

      const ddsOpties: DdsStrategieOpties = {
        kandidaatEvaluator: async (k) => (k.rang === Rang.Boer ? 8 : 6),
      };

      const ctx: SpeelContext = {
        huidigeSlag: [leadKaart],
        legaleKaarten: [kaart1, kaart2],
        deal: testDeal1,
        positie: 'east',
        leiderPositie: 'south',
        troef: Kleur.Klaveren,
        contract: '3♣',
        ddsOpties,
      };

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);

      // Laag 2 regel (2e man laag) blijft intact als beslisser
      expect(kaart).toEqual(kaart1);
      expect(trace.matchedRuleId).toBe('DEF_SECOND_HAND_LOW');

      // Maar DDS-informatie is volledig zichtbaar op alle kandidaten & in notes
      expect(trace.candidates.every((cand) => typeof cand.expectedTricks === 'number')).toBe(true);
      const boerCand = trace.candidates.find((cand) => cand.card === '♠B');
      const zevenCand = trace.candidates.find((cand) => cand.card === '♠7');
      expect(boerCand?.expectedTricks).toBe(8);
      expect(zevenCand?.expectedTricks).toBe(6);
      expect(trace.ddsOptimalCards).toContain('♠B');
      expect(trace.notes && trace.notes.length > 0).toBe(true);
      expect(trace.notes!.some((n) => n.includes('DDS'))).toBe(true);
    });

    it('zet SOLVER_DDS_OPTIMAL, DDS_SIMULATION, expectedTricks en notes bij beslissende Laag 3 DDS', async () => {
      const hQ = c(Kleur.Harten, Rang.Vrouw);
      const hK = c(Kleur.Harten, Rang.Heer);

      const ddsOpties: DdsStrategieOpties = {
        kandidaatEvaluator: async (k) => (k.rang === Rang.Vrouw ? 10 : 8),
      };

      const ctx: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [hQ, hK],
        deal: testDeal1,
        positie: 'north',
        leiderPositie: 'north',
        troef: Kleur.Klaveren,
        contract: '4♣',
        ddsOpties,
        analytischeKiezer: (speelCtx) => ddsAnalytischeKiezer(speelCtx, ddsOpties),
      };

      const evalSummary = await evalueerKandidatenMetDds(ctx, ddsOpties);
      expect(evalSummary?.maxSlagen).toBe(10);
      expect(evalSummary?.optimaleCardStrings).toEqual(['♥V']);

      const { kaart, trace } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart).toEqual(hQ);
      expect(trace.decisionSource).toBe('DDS_SIMULATION');
      expect(trace.matchedRuleId).toBe('SOLVER_DDS_OPTIMAL');
      expect(trace.candidates.every((cand) => typeof cand.expectedTricks === 'number')).toBe(true);
      expect(trace.ddsOptimalCards).toEqual(['♥V']);
      expect(trace.notes && trace.notes.length > 0).toBe(true);
    });

    it('bevat tijdens een volledig robotspel DDS-kandidaatscores in traces met meerdere legale kaarten', async () => {
      const game = await speelVolledigRobotSpel(testDeal1, 'dds-live-game');
      const multiCandidateTraces = (game.cardPlayTraces ?? []).filter(
        (t) => t.candidates.length >= 2
      );

      expect(multiCandidateTraces.length).toBeGreaterThan(0);
      expect(
        multiCandidateTraces.every((t) =>
          t.candidates.every((cand) => typeof cand.expectedTricks === 'number')
        )
      ).toBe(true);
      expect(
        multiCandidateTraces.every((t) => Array.isArray(t.notes) && t.notes.length > 0)
      ).toBe(true);
    });
  });
});
