import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Deal, Kaart, Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame, CompletedTrick, SpelerWindrichting } from '../src/types/gameHistory';
import type { CardPlayTrace, TraceSeatCode } from '../src/types/cardPlayTracing';
import {
  berekenDoubleDummySlagen,
  berekenDDSSync,
  parseDealFromPbn,
} from '../src/engine/double-dummy';
import {
  berekenAnalyseDdsSlagenStatus,
  evalueerSpeelbareKaartenMetDds,
} from '../src/engine/ddsCardEvaluation';
import { BoardTable } from '../src/ui/BoardTable';
import {
  addCompletedGame,
  clearGameHistory,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import {
  clearCardPlayTraces,
  getCardPlayTraces,
} from '../src/store/cardPlayTraceStore';
import {
  analyseStore,
  getAnalyseMoment,
  resetAnalyse,
  reconstructReplayState,
  applyReplayVariantMove,
} from '../src/store/analyseStore';

const SPELER_EN_TO_NL: Record<Speler, SpelerWindrichting> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

const SPELER_EN_TO_CODE: Record<Speler, TraceSeatCode> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

const VOLGORDE: readonly Speler[] = ['north', 'east', 'south', 'west'];

// PBN-spel uit probleemstelling:
// Zuid bezit ♠A-K-Q-9 en ♥A-K-J-5 (7 topslagen voor NZ tegen SA)
// Oost mag in SA hooguit 6 slagen halen (nooit 9)
const BENCHMARK_DEAL_S116: Deal = parseDealFromPbn(
  'N:865.Q972.QT4.532 43.T8643.J.AKJ87 AKQ9.AKJ5.32.T64 JT72..AK98765.Q9'
);

function maakVoltooidSpelBenchmark(id = 'game-116-bench'): CompletedGame {
  return {
    id,
    timestamp: 1700000300000,
    boardNumber: 3,
    contract: {
      bod: { bieder: 'east', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'east',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Oost',
    leider: 'Oost',
    tricksMade: 6,
    score: -150,
    vulnerability: 'None',
    isRondgepast: false,
    deal: BENCHMARK_DEAL_S116,
    biedverloop: [
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
    ],
    slagen: [],
    gever: 'Oost',
    cardPlayTraces: [],
  };
}

function maakSpelMet52Zetten(id = 'game-116-replay'): CompletedGame {
  const resterend: Deal = {
    north: [...BENCHMARK_DEAL_S116.north],
    east: [...BENCHMARK_DEAL_S116.east],
    south: [...BENCHMARK_DEAL_S116.south],
    west: [...BENCHMARK_DEAL_S116.west],
  };

  const slagen: CompletedTrick[] = [];
  const cardPlayTraces: CardPlayTrace[] = [];
  let leiderVanSlag: Speler = 'south'; // LHO van Oost in 3SA

  for (let slagNr = 1; slagNr <= 13; slagNr++) {
    const startIdx = VOLGORDE.indexOf(leiderVanSlag);
    const trickCards: { speler: Speler; kaart: Kaart }[] = [];

    for (let pos = 0; pos < 4; pos++) {
      const speler = VOLGORDE[(startIdx + pos) % 4];
      const hand = resterend[speler];
      const leadKleur = trickCards[0]?.kaart.kleur;
      const bekenOpties = leadKleur ? hand.filter((k) => k.kleur === leadKleur) : [];
      const gekozen = bekenOpties.length > 0 ? bekenOpties[0] : hand[0];
      const idx = hand.indexOf(gekozen);
      hand.splice(idx, 1);
      trickCards.push({ speler, kaart: gekozen });

      cardPlayTraces.push({
        id: `T${slagNr}-P${pos + 1}-${SPELER_EN_TO_CODE[speler]}`,
        chosenCard: `${gekozen.kleur[0].toUpperCase()}${gekozen.rang}`,
        decisionSource: 'RULE_BASED',
        matchedRuleId: 'DEF_SECOND_HAND_LOW',
        signalMeaning: 'NONE',
        context: {
          trickNumber: slagNr,
          playIndexInTrick: pos + 1,
          seat: SPELER_EN_TO_CODE[speler],
          role: speler === 'east' ? 'DECLARER' : speler === 'west' ? 'DUMMY' : 'DEFENDER_LHO',
          dutchRole: pos === 0 ? 'uitkomst' : '2e_hand',
          contract: '3SA',
          trumpSuit: null,
          ledSuit: null,
          activeSignalSystem: 'STANDARD_HIGH_LOW',
        },
        candidates: [{ card: `${gekozen.rang}`, score: 80, reason: 'Standaard zet' }],
        trainerExplanation: `Slag ${slagNr} zet ${pos + 1}`,
        developerSummary: `T${slagNr}-P${pos + 1}`,
      });
    }

    const winnaar = trickCards[0].speler;
    leiderVanSlag = winnaar;

    slagen.push({
      slagNummer: slagNr,
      uitkomst: SPELER_EN_TO_NL[trickCards[0].speler],
      leadKleur: trickCards[0].kaart.kleur,
      troefKleur: null,
      winnaar: SPELER_EN_TO_NL[winnaar],
      kaarten: trickCards.map((tc) => ({
        speler: SPELER_EN_TO_NL[tc.speler],
        kaart: tc.kaart,
      })),
    });
  }

  return {
    id,
    timestamp: 1700000400000,
    boardNumber: 3,
    contract: {
      bod: { bieder: 'east', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'east',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Oost',
    leider: 'Oost',
    tricksMade: 6,
    score: -150,
    vulnerability: 'None',
    isRondgepast: false,
    deal: BENCHMARK_DEAL_S116,
    biedverloop: [
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
    ],
    slagen,
    gever: 'Oost',
    cardPlayTraces,
  };
}

describe('Sessie 116 — Hotfix TypeScript DDS-fallback, Analyse Startpositie & Replay-synchronisatie', () => {
  beforeEach(() => {
    clearGameHistory();
    clearCardPlayTraces();
    resetAnalyse();
  });

  describe('1. TypeScript DDS-fallback & Eenduidig Leider-perspectief op Benchmark-spel', () => {
    it('berekenDoubleDummySlagen en berekenDDSSync kennen Oost in SA hooguit 6 slagen toe (nooit 9)', () => {
      const ddsSync = berekenDDSSync(BENCHMARK_DEAL_S116, 'sans_atout');
      expect(ddsSync.slagen.east).toBeLessThanOrEqual(6);
      expect(ddsSync.slagen.east).not.toBe(9);

      const matrix = berekenDoubleDummySlagen(BENCHMARK_DEAL_S116);
      expect(matrix.slagen.east.sans_atout).toBeLessThanOrEqual(6);
      expect(matrix.slagen.east.sans_atout).not.toBe(9);
    });

    it('DDS-overzichtstabel en beste DDS-kaartbadge van uitkomer sluiten op zetIndex = 0 exact op elkaar aan (-3)', () => {
      const status0 = berekenAnalyseDdsSlagenStatus({
        actieveDeal: BENCHMARK_DEAL_S116,
        displayDeal: BENCHMARK_DEAL_S116,
        troef: 'sans_atout',
        declarer: 'east',
        contractLevel: 3,
        reedsBehaaldLeider: 0,
        reedsBehaaldVerdediging: 0,
        currentTrickCards: [],
        leadKleur: null,
      });

      expect(status0.totaalVerwachtLeider).toBe(6);
      expect(status0.contractVerschil).toBe(-3);
      expect(status0.contractResultaatLabel).toBe('-3');

      const cardEvalSouth = evalueerSpeelbareKaartenMetDds({
        deal: BENCHMARK_DEAL_S116,
        troef: 'sans_atout',
        spelerAanZet: 'south',
        leadKleur: null,
        huidigeSlag: [],
        contractDoelSlagen: 9,
        reedsBehaaldLeider: 0,
        declarer: 'east',
        nogTeGaanBaseline: status0.nogTeGaanDds,
      });

      expect(cardEvalSouth.basisSlagen).toBe(6);
      const optimaleKaarten = cardEvalSouth.evaluaties.filter((e) => e.isLegaal && e.isOptimaal);
      expect(optimaleKaarten.length).toBeGreaterThan(0);
      expect(optimaleKaarten.every((e) => e.totaalSlagenLeider === 6 && e.badgeTekst === '-3')).toBe(true);

      // UI-verificatie: Analyse-scherm toont -3 in slagenbalk en op South-badges
      const game = maakVoltooidSpelBenchmark();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
      expect(html).toMatch(/Aan de beurt:\s*(?:<strong[^>]*>)?Zuid/);
      expect(html).toContain('data-testid="dds-slagentelling-balk"');
      expect(html).toContain('Contract 3SA door Oost: -3');
      expect(html).not.toContain('NaN');

      const metBadgesHtml = renderToStaticMarkup(
        <BoardTable initialAnalyseModus="trainer" initialToonDdsKaartBadges={true} />
      );
      expect(metBadgesHtml).toContain('>-3<');
    });
  });

  describe('2. Standaard Startpositie (zetIndex = 0) bij Openen van Analyse', () => {
    it('start na addCompletedGame op zetIndex = 0 met 52 kaarten op tafel en alle traces paraat', () => {
      const game = maakSpelMet52Zetten();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const snap = analyseStore.getSnapshot();
      expect(snap.isAnalyseActief).toBe(true);
      expect(snap.replayCursor).toBe(0);
      expect(snap.cardPlayTraces).toHaveLength(52);
      expect(getCardPlayTraces()).toHaveLength(52);

      const moment = getAnalyseMoment()!;
      expect(moment.replayCursor).toBe(0);
      expect(moment.huidigeSlagKaarten).toHaveLength(0);
      expect(moment.resterendeHanden.north).toHaveLength(13);
      expect(moment.resterendeHanden.east).toHaveLength(13);
      expect(moment.resterendeHanden.south).toHaveLength(13);
      expect(moment.resterendeHanden.west).toHaveLength(13);

      const html = renderToStaticMarkup(<BoardTable />);
      expect(html).toContain('Kaart 0/52');
      expect(html).toContain('Begin');
      expect(html).toContain('Einde');
    });
  });

  describe('3. Sluitende Replay, Zitplaats-koppeling & Variant-afhandeling', () => {
    it('weigert klik van hand die niet aan zet is en bewaart exact gelijke handlengtes bij varianten', () => {
      const game = maakSpelMet52Zetten();
      const sequence = game.slagen.flatMap((s) =>
        s.kaarten.map((k) => ({
          speler: (
            k.speler === 'Noord'
              ? 'north'
              : k.speler === 'Oost'
                ? 'east'
                : k.speler === 'Zuid'
                  ? 'south'
                  : 'west'
          ) as Speler,
          kaart: k.kaart,
        }))
      );

      const state0 = reconstructReplayState({
        initialDeal: BENCHMARK_DEAL_S116,
        sequence,
        step: 0,
        troef: 'sans_atout',
        openingLeader: 'south',
        declarer: 'east',
      });
      expect(state0.spelerAanZet).toBe('south');

      // Gebruiker klikt per ongeluk in West terwijl Zuid aan zet is
      const rejected = applyReplayVariantMove({
        initialDeal: BENCHMARK_DEAL_S116,
        sequence,
        traces: game.cardPlayTraces ?? [],
        step: 0,
        clickedSeat: 'west',
        kaart: state0.resterendeHanden.west[0],
        troef: 'sans_atout',
        openingLeader: 'south',
        declarer: 'east',
        contractString: '3SA door Oost',
      });

      expect(rejected.accepted).toBe(false);

      // Geldige alternatieve klik van Zuid splitst variant af en behoudt sluitende telling
      const origCard0 = sequence[0].kaart;
      const altSouthCard = state0.resterendeHanden.south.find(
        (k) => !(k.kleur === origCard0.kleur && k.rang === origCard0.rang)
      )!;
      expect(altSouthCard).toBeDefined();

      const branch = applyReplayVariantMove({
        initialDeal: BENCHMARK_DEAL_S116,
        sequence,
        traces: game.cardPlayTraces ?? [],
        step: 0,
        clickedSeat: 'south',
        kaart: altSouthCard,
        troef: 'sans_atout',
        openingLeader: 'south',
        declarer: 'east',
        contractString: '3SA door Oost',
      });

      expect(branch.accepted).toBe(true);
      if (branch.accepted) {
        expect(branch.sequence).toHaveLength(1);
        expect(branch.sequence[0].speler).toBe('south');
        expect(branch.nextStep).toBe(1);
      }
    });
  });
});
