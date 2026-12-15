import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { CardPlayTrace, TraceSeatCode } from '../src/types/cardPlayTracing';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type {
  CompletedGame,
  CompletedTrick,
  SpelerWindrichting,
} from '../src/types/gameHistory';
import {
  berekenDoubleDummySlagen,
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
  gaNaarBegin,
  gaNaarEinde,
  getAnalyseMoment,
  resetAnalyse,
  determineTrickWinnerPure,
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

// Geijkt Bo Haglund corpus Board 1 — bevat PBN 'T' kaarten in Zuid (♠T/♥T/♦T/♣T)
const CORPUS_DEAL_1: Deal = parseDealFromPbn(
  'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
);

function maakVolledigSpelMet52Zetten(id = 'game-116-full'): CompletedGame {
  // Contract 3♣ door Zuid -> West komt uit
  const resterend: Deal = {
    north: [...CORPUS_DEAL_1.north],
    east: [...CORPUS_DEAL_1.east],
    south: [...CORPUS_DEAL_1.south],
    west: [...CORPUS_DEAL_1.west],
  };

  const slagen: CompletedTrick[] = [];
  const cardPlayTraces: CardPlayTrace[] = [];
  let leiderVanSlag: Speler = 'west';

  for (let slagNr = 1; slagNr <= 13; slagNr++) {
    const startIdx = VOLGORDE.indexOf(leiderVanSlag);
    const trickCards: { speler: Speler; kaart: Kaart }[] = [];

    for (let pos = 0; pos < 4; pos++) {
      const speler = VOLGORDE[(startIdx + pos) % 4];
      const hand = resterend[speler];
      const leadKleur = trickCards[0]?.kaart.kleur;
      const bekenOpties = leadKleur
        ? hand.filter((k) => k.kleur === leadKleur)
        : [];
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
          role: speler === 'south' ? 'DECLARER' : speler === 'north' ? 'DUMMY' : 'DEFENDER_LHO',
          dutchRole: pos === 0 ? 'uitkomst' : '2e_hand',
          contract: '3♣',
          trumpSuit: '♣',
          ledSuit: null,
          activeSignalSystem: 'STANDARD_HIGH_LOW',
        },
        candidates: [{ card: `${gekozen.rang}`, score: 80, reason: 'Standaard zet' }],
        trainerExplanation: `Slag ${slagNr} zet ${pos + 1}`,
        developerSummary: `T${slagNr}-P${pos + 1}`,
      });
    }

    // Simpele slagwinnaar: eerste speler met troef of hoogste in leadKleur
    const winnaar = trickCards[0].speler;
    leiderVanSlag = winnaar;

    slagen.push({
      slagNummer: slagNr,
      uitkomst: SPELER_EN_TO_NL[trickCards[0].speler],
      leadKleur: trickCards[0].kaart.kleur,
      troefKleur: Kleur.Klaveren,
      winnaar: SPELER_EN_TO_NL[winnaar],
      kaarten: trickCards.map((tc) => ({
        speler: SPELER_EN_TO_NL[tc.speler],
        kaart: tc.kaart,
      })),
    });
  }

  const firstBidTrace: BiddingTrace = {
    seat: 'South',
    auctionHistory: [],
    handEvaluation: {
      hcp: 11,
      zarPoints: 23,
      distribution: [5, 1, 3, 4],
      longestSuitLength: 5,
      playTricks: 5,
      hasStopperInOpponentSuit: false,
    },
    consideredRules: [
      {
        ruleId: 'OPENING_3C',
        ruleName: '3♣ opening',
        category: 'NBB_LESSON',
        matched: true,
      },
    ],
    selectedBid: {
      bid: '3♣',
      triggeringRuleId: 'OPENING_3C',
      humanExplanation: 'Preëmptieve 3♣ opening.',
    },
    rejectedAlternativeBids: [],
  };

  const biedverloop: Bid[] = [
    {
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Klaveren,
      speler: 'south',
      trace: firstBidTrace,
    },
    { type: BodType.Pas, speler: 'west' },
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
  ];

  return {
    id,
    timestamp: 1700000100000,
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
    biddingTraces: [firstBidTrace],
    slagen,
    gever: 'Zuid',
    cardPlayTraces,
  };
}

describe('Sessie 116 — Analyse Startpositie (zetIndex = 0) & Sluitende Replay/Variant-synchronisatie', () => {
  beforeEach(() => {
    clearGameHistory();
    clearCardPlayTraces();
    resetAnalyse();
  });

  describe('Scenario 1: Startpositie bij openen van Analyse na afloop van een spel', () => {
    it('opent na voltooiing (addCompletedGame + setActiveGameId) op zetIndex = 0 met alle 52 kaarten zichtbaar én alle 52 traces paraat', () => {
      const game = maakVolledigSpelMet52Zetten('game-116-start0');

      // Stap 1: Spel wordt opgeslagen na slag 13 (zoals GameTable dat doet)
      addCompletedGame(game);

      const snapNaAdd = analyseStore.getSnapshot();
      expect(snapNaAdd.isAnalyseActief).toBe(true);
      expect(snapNaAdd.replayCursor).toBe(0);
      expect(snapNaAdd.maxSteps).toBe(52);
      expect(snapNaAdd.cardPlayTraces.length).toBe(52);
      expect(snapNaAdd.biddingTraces.length).toBe(game.biedverloop.length);
      expect(getCardPlayTraces().length).toBe(52);

      // Stap 2: Gebruiker klikt 'Bekijk Analyse' -> setActiveGameId(game.id) terwijl activeGameId al game.id is
      setActiveGameId(game.id);
      const snapNaOpen = analyseStore.getSnapshot();
      expect(snapNaOpen.replayCursor).toBe(0);

      const moment0 = getAnalyseMoment()!;
      expect(moment0.replayCursor).toBe(0);
      expect(moment0.huidigeSlagKaarten).toHaveLength(0);
      expect(moment0.resterendeHanden.north).toHaveLength(13);
      expect(moment0.resterendeHanden.east).toHaveLength(13);
      expect(moment0.resterendeHanden.south).toHaveLength(13);
      expect(moment0.resterendeHanden.west).toHaveLength(13);
      expect(moment0.uitkomstSpeler).toBe('West');

      // UI toont Kaart 0/52, West aan zet, alle 52 kaarten en duidelijke Begin/Einde knoppen
      const html = renderToStaticMarkup(<BoardTable />);
      expect(html).toContain('Kaart 0/52');
      expect(html).toContain('Aan de beurt:');
      expect(html).toContain('Begin');
      expect(html).toContain('Einde');
      expect(html).not.toContain('(13 kaarten)');
      expect(html).toContain('data-suit-group="schoppen"');

      // Springen naar einde en terug naar begin blijft werken
      gaNaarEinde();
      expect(analyseStore.getSnapshot().replayCursor).toBe(52);
      gaNaarBegin();
      expect(analyseStore.getSnapshot().replayCursor).toBe(0);
    });
  });

  describe('Scenario 2: Sluitende Replay, Zitplaats-koppeling, PBN-T rang en Variant-afhandeling', () => {
    it('normaliseert PBN "T" correct bij determineTrickWinnerPure (T verslaat 9 en verliest van B)', () => {
      const winner = determineTrickWinnerPure(
        [
          { speler: 'west', kaart: { kleur: Kleur.Harten, rang: Rang.Negen } },
          { speler: 'north', kaart: { kleur: Kleur.Harten, rang: 'T' as unknown as Rang } },
          { speler: 'east', kaart: { kleur: Kleur.Harten, rang: Rang.Acht } },
          { speler: 'south', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
        ],
        'sans_atout'
      );
      expect(winner).toBe('north');
    });

    it('weigert kaartklik van een andere hand dan spelerAanZet (voorkomt Zuid-kaart op West-positie)', () => {
      const game = maakVolledigSpelMet52Zetten('game-116-wrong-seat');
      const baseSequence = game.slagen.flatMap((s) =>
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

      // Stap 0: West is aan zet (uitkomst tegen 3♣ door Zuid)
      const state0 = reconstructReplayState({
        initialDeal: CORPUS_DEAL_1,
        sequence: baseSequence,
        step: 0,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
      });
      expect(state0.spelerAanZet).toBe('west');

      // Gebruiker klikt per ongeluk een kaart in ZUID terwijl WEST aan zet is
      const southCard = state0.resterendeHanden.south[0];
      const rejected = applyReplayVariantMove({
        initialDeal: CORPUS_DEAL_1,
        sequence: baseSequence,
        traces: game.cardPlayTraces ?? [],
        step: 0,
        clickedSeat: 'south',
        kaart: southCard,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
        contractString: '3♣ door Zuid',
      });

      expect(rejected.accepted).toBe(false);
      if (rejected.accepted) {
        throw new Error('Verwachtte afwijzing voor verkeerde zitplaats');
      }
      expect(rejected.reason).toBe('WRONG_SEAT');
    });

    it('trunceert traces en zetten op 0..k-1 bij geldige variant, bewaart gelijke handlengtes en koppelt zitplaatsen sluitend', () => {
      const game = maakVolledigSpelMet52Zetten('game-116-branch');
      const baseSequence = game.slagen.flatMap((s) =>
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
      const baseTraces = game.cardPlayTraces ?? [];

      // Ga naar stap k = 8 (2 slagen voltooid; start van slag 3, 11 kaarten per speler)
      const state8 = reconstructReplayState({
        initialDeal: CORPUS_DEAL_1,
        sequence: baseSequence,
        step: 8,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
      });

      expect(state8.resterendeHanden.north).toHaveLength(11);
      expect(state8.resterendeHanden.east).toHaveLength(11);
      expect(state8.resterendeHanden.south).toHaveLength(11);
      expect(state8.resterendeHanden.west).toHaveLength(11);

      const aanZetBij8 = state8.spelerAanZet;
      const handAanZet = state8.resterendeHanden[aanZetBij8];
      const origKaart8 = baseSequence[8].kaart;
      const alternatieveKaart = handAanZet.find(
        (k) => !(k.kleur === origKaart8.kleur && k.rang === origKaart8.rang)
      )!;
      expect(alternatieveKaart).toBeDefined();

      // Stap 1 van slag 3: speler aan zet kiest een alternatieve kaart
      const branch1 = applyReplayVariantMove({
        initialDeal: CORPUS_DEAL_1,
        sequence: baseSequence,
        traces: baseTraces,
        step: 8,
        clickedSeat: aanZetBij8,
        kaart: alternatieveKaart,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
        contractString: '3♣ door Zuid',
      });

      expect(branch1.accepted).toBe(true);
      if (!branch1.accepted) {
        throw new Error('Verwachtte acceptatie voor geldige variantzet');
      }
      expect(branch1.isBranch).toBe(true);
      expect(branch1.sequence).toHaveLength(9);
      expect(branch1.traces).toHaveLength(9);
      expect(branch1.nextStep).toBe(9);
      // Nieuwe kaart staat uitsluitend op aanZetBij8
      expect(branch1.sequence[8].speler).toBe(aanZetBij8);
      expect(branch1.sequence[8].kaart).toEqual(alternatieveKaart);

      // Verifieer state na deze variantzet: alleen aanZetBij8 heeft 10 kaarten; overige 3 nog 11
      const state9 = reconstructReplayState({
        initialDeal: CORPUS_DEAL_1,
        sequence: branch1.sequence,
        step: 9,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
      });
      expect(state9.huidigeSlagKaarten).toHaveLength(1);
      expect(state9.huidigeSlagKaarten[0].speler).toBe(aanZetBij8);
      expect(state9.resterendeHanden[aanZetBij8]).toHaveLength(10);

      // Volgende speler aan zet is met de klok mee en weigert verzaken (Law 44)
      const volgende = state9.spelerAanZet;
      expect(volgende).toBe(
        VOLGORDE[(VOLGORDE.indexOf(aanZetBij8) + 1) % 4]
      );
      const leadKleur9 = state9.huidigeSlagKaarten[0].kaart.kleur;
      const heeftLead = state9.resterendeHanden[volgende].some(
        (k) => k.kleur === leadKleur9
      );
      if (heeftLead) {
        const illegaleKaart = state9.resterendeHanden[volgende].find(
          (k) => k.kleur !== leadKleur9
        );
        if (illegaleKaart) {
          const revokeRejected = applyReplayVariantMove({
            initialDeal: CORPUS_DEAL_1,
            sequence: branch1.sequence,
            traces: branch1.traces,
            step: 9,
            clickedSeat: volgende,
            kaart: illegaleKaart,
            troef: Kleur.Klaveren,
            openingLeader: 'west',
            declarer: 'south',
            contractString: '3♣ door Zuid',
          });
          expect(revokeRejected.accepted).toBe(false);
          if (revokeRejected.accepted) {
            throw new Error('Verwachtte afwijzing wegens verzaken');
          }
          expect(revokeRejected.reason).toBe('MUST_FOLLOW_SUIT');
        }
      }

      // Speel slag 3 uit met legale kaarten en controleer dat ALLE 4 handen exact 10 kaarten over hebben
      let curSeq = branch1.sequence;
      let curTraces = branch1.traces;
      let curStep = branch1.nextStep;
      for (let p = 0; p < 3; p++) {
        const st = reconstructReplayState({
          initialDeal: CORPUS_DEAL_1,
          sequence: curSeq,
          step: curStep,
          troef: Kleur.Klaveren,
          openingLeader: 'west',
          declarer: 'south',
        });
        const sp = st.spelerAanZet;
        const lk = st.huidigeSlagKaarten[0]?.kaart.kleur;
        const opties = lk
          ? st.resterendeHanden[sp].filter((k) => k.kleur === lk)
          : [];
        const pick = opties.length > 0 ? opties[0] : st.resterendeHanden[sp][0];
        const res = applyReplayVariantMove({
          initialDeal: CORPUS_DEAL_1,
          sequence: curSeq,
          traces: curTraces,
          step: curStep,
          clickedSeat: sp,
          kaart: pick,
          troef: Kleur.Klaveren,
          openingLeader: 'west',
          declarer: 'south',
          contractString: '3♣ door Zuid',
        });
        expect(res.accepted).toBe(true);
        if (!res.accepted) {
          throw new Error('Verwachtte acceptatie voor legale kaart in slag 3');
        }
        curSeq = res.sequence;
        curTraces = res.traces;
        curStep = res.nextStep;
      }

      const state12 = reconstructReplayState({
        initialDeal: CORPUS_DEAL_1,
        sequence: curSeq,
        step: 12,
        troef: Kleur.Klaveren,
        openingLeader: 'west',
        declarer: 'south',
      });
      expect(state12.resterendeHanden.north).toHaveLength(10);
      expect(state12.resterendeHanden.east).toHaveLength(10);
      expect(state12.resterendeHanden.south).toHaveLength(10);
      expect(state12.resterendeHanden.west).toHaveLength(10);
    });
  });

  describe('Scenario 3: DDS-consistentie vóór de uitkomst (zetIndex = 0)', () => {
    // 27 HCP EW zonder scheve asymmetrie: Oost maakt exact 9 slagen (=) in 3SA
    const DEAL_3SA_OOST_9: Deal = parseDealFromPbn(
      'N:J74.KT52.A62.J73 AK82.QJ6.KJ5.QT4 T63.973.T984.A95 Q95.A84.Q73.K862'
    );

    function maakSpel3SaDoorOost(id = 'game-116-3sa-oost'): CompletedGame {
      return {
        id,
        timestamp: 1700000200000,
        boardNumber: 2,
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
        tricksMade: 9,
        score: 400,
        vulnerability: 'None',
        isRondgepast: false,
        deal: DEAL_3SA_OOST_9,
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

    it('DDS-tabel en beste uitkomstkaart van Zuid op zetIndex = 0 komen overeen op "=" (nooit -1), ongeacht nogTeGaanBaseline', () => {
      const matrix = berekenDoubleDummySlagen(DEAL_3SA_OOST_9);
      expect(matrix.slagen.east.sans_atout).toBe(9);

      const status0 = berekenAnalyseDdsSlagenStatus({
        actieveDeal: DEAL_3SA_OOST_9,
        displayDeal: DEAL_3SA_OOST_9,
        troef: 'sans_atout',
        declarer: 'east',
        contractLevel: 3,
        reedsBehaaldLeider: 0,
        reedsBehaaldVerdediging: 0,
        currentTrickCards: [],
        leadKleur: null,
      });
      expect(status0.nogTeGaanDds).toBe(9);
      expect(status0.totaalVerwachtLeider).toBe(9);
      expect(status0.contractResultaatLabel).toBe('=');

      // Ook zonder expliciete nogTeGaanBaseline moet evalueerSpeelbareKaartenMetDds vanuit declarer ('east') rekenen
      const evalZonderBaseline = evalueerSpeelbareKaartenMetDds({
        deal: DEAL_3SA_OOST_9,
        troef: 'sans_atout',
        spelerAanZet: 'south',
        leadKleur: null,
        huidigeSlag: [],
        contractDoelSlagen: 9,
        reedsBehaaldLeider: 0,
        declarer: 'east',
      });
      expect(evalZonderBaseline.basisSlagen).toBe(9);
      expect(evalZonderBaseline.optimaleSlagen).toBe(9);
      const besteZonder = evalZonderBaseline.evaluaties.filter((e) => e.isLegaal && e.isOptimaal);
      expect(besteZonder.length).toBeGreaterThan(0);
      expect(besteZonder.every((e) => e.totaalSlagenLeider === 9 && e.badgeTekst === '=')).toBe(true);

      // UI-check: <BoardTable /> op zetIndex = 0 toont Aan zet: Zuid én "=" badges op Zuidas (nooit "-1" of "NaN")
      const game = maakSpel3SaDoorOost();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
      expect(html).toMatch(/Aan de beurt:\s*(?:<strong[^>]*>)?Zuid/);
      expect(html).toContain('data-testid="dds-slagentelling-balk"');
      expect(html).toContain('Contract 3SA door Oost: =');
      expect(html).not.toContain('>-1<');
      expect(html).not.toContain('NaN');

      const metBadgesHtml = renderToStaticMarkup(
        <BoardTable initialAnalyseModus="trainer" initialToonDdsKaartBadges={true} />
      );
      expect(metBadgesHtml).toContain('>=<');
      expect(metBadgesHtml).not.toContain('>-1<');
    });

    it('houdt leidersperspectief vast en normaliseert geforceerde straf-impacts zodat optimale verdedigingszet altijd baseline oplevert', () => {
      // Zuid is aan zet in harten-troef (4♥ door Oost = 10 slagen), renonce in klaveren,
      // terwijl partner Noord al met ♥5 wint en Zuid uitsluitend hogere troeven (♥A, ♥K) over heeft.
      const dealMetGeforceerdOvertroeven: Deal = {
        north: [{ kleur: Kleur.Harten, rang: Rang.Vijf }],
        east: [{ kleur: Kleur.Harten, rang: Rang.Twee }],
        south: [
          { kleur: Kleur.Harten, rang: Rang.Aas },
          { kleur: Kleur.Harten, rang: Rang.Heer },
        ],
        west: [{ kleur: Kleur.Harten, rang: Rang.Drie }],
      };

      const evalGeforceerd = evalueerSpeelbareKaartenMetDds({
        deal: dealMetGeforceerdOvertroeven,
        troef: Kleur.Harten,
        spelerAanZet: 'south',
        leadKleur: Kleur.Klaveren,
        huidigeSlag: [
          { speler: 'west', kaart: { kleur: Kleur.Klaveren, rang: Rang.Vier } },
          { speler: 'north', kaart: { kleur: Kleur.Harten, rang: Rang.Vijf } },
          { speler: 'east', kaart: { kleur: Kleur.Klaveren, rang: Rang.Zes } },
        ],
        contractDoelSlagen: 10,
        reedsBehaaldLeider: 8,
        declarer: 'east',
        nogTeGaanBaseline: 2, // 8 + 2 = 10 (=)
      });

      const optimale = evalGeforceerd.evaluaties.filter((e) => e.isLegaal && e.isOptimaal);
      expect(optimale.length).toBeGreaterThan(0);
      expect(optimale[0].totaalSlagenLeider).toBe(10);
      expect(optimale[0].badgeTekst).toBe('=');
    });
  });
});
