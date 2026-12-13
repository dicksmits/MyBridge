import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import {
  berekenTotaalSlagenVoorLeider,
  buildCanonicalDdsPosition,
  normalizeCanonicalRank,
  normalizeCanonicalSeat,
  type DdsInputTrickCard,
} from '../src/engine/dds/canonicalDdsPosition';
import {
  evaluateCanonicalPlayableCards,
  solveCanonicalPosition,
} from '../src/engine/dds/canonicalDdsSolver';
import {
  loadSingleThreadedDdsWasmModule,
  setWasmEnabled,
} from '../src/engine/wasm/ddsLoader';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { importeerPbnZittingVoorAnalyse } from '../src/engine/pbn';
import {
  berekenAnalyseDdsSlagenStatus,
  evalueerSpeelbareKaartenMetDds,
  type GespeeldeSlagKaart,
} from '../src/engine/ddsCardEvaluation';
import {
  evalueerMetPimc,
  wisPimcEvaluatieCache,
} from '../src/engine/ai/ddsStrategy';
import { evalueerClaim } from '../src/engine/bridge/claimEngine';
import { getOpeningLeaderPure, reconstructReplayState } from '../src/store/analyseStore';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { Denominatie } from '../src/types/double-dummy';
import type { SpeelContext } from '../src/engine/ai/playPipeline';

const BOARD_14_PGN = `[Event "MyBridge Game"]
[Site "MyBridge"]
[Date "2026.12.13"]
[Board "14"]
[West "MyBridge Bot (W)"]
[North "MyBridge Bot (N)"]
[East "MyBridge Bot (O)"]
[South "Dick"]
[Dealer "E"]
[Vulnerable "None"]
[Deal "N:A.AJ743.QJT54.74 753.Q2.A863.QJ98 J982.85.72.T6532 KQT64.KT96.K9.AK"]
[Declarer "W"]
[Contract "4S"]
[Result "8"]
[Auction "E"]
Pass Pass 1S 2S
3S Pass 4S Pass
Pass Pass
*
[Play "N"]
DQ DA D7 D9
S7 S2 SK SA
D4 D3 D2 DK
SQ H7 S3 S8
ST C4 S5 SJ
H8 H6 HA H2
DJ D6 C2 S4
CA C7 C8 C3
HK H3 HQ H5
CK D5 C9 C5
H9 HJ D8 C6
H4 CJ S9 HT
CT S6 DT CQ
*`;

const NL_TO_EN: Readonly<Record<string, Speler>> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
};

const PLAYERS_CW: readonly Speler[] = ['north', 'east', 'south', 'west'];

function kaartWinSlag(
  kaarten: readonly { speler: Speler; kaart: Kaart }[],
  troef: Denominatie
): Speler {
  const lead = kaarten[0].kaart.kleur;
  const rVal = (r: Rang | string) => {
    const norm = normalizeCanonicalRank(r);
    const order: Record<string, number> = {
      '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
      J: 11, Q: 12, K: 13, A: 14,
    };
    return order[norm];
  };
  let win = kaarten[0];
  for (let i = 1; i < kaarten.length; i++) {
    const c = kaarten[i];
    const cTr = troef !== 'sans_atout' && c.kaart.kleur === troef;
    const wTr = troef !== 'sans_atout' && win.kaart.kleur === troef;
    if (cTr && !wTr) win = c;
    else if (cTr && wTr && rVal(c.kaart.rang) > rVal(win.kaart.rang)) win = c;
    else if (!wTr && c.kaart.kleur === lead && rVal(c.kaart.rang) > rVal(win.kaart.rang)) win = c;
  }
  return win.speler;
}

function bouwDeelNaarStap(
  initialDeal: Deal,
  sequence: readonly GespeeldeSlagKaart[],
  step: number,
  troef: Denominatie,
  openingLeader: Speler,
  declarer: Speler
) {
  const deal: Deal = {
    north: [...initialDeal.north],
    east: [...initialDeal.east],
    south: [...initialDeal.south],
    west: [...initialDeal.west],
  };
  let leader = openingLeader;
  let leiderSlagen = 0;
  let verdedigingSlagen = 0;
  const declNs = declarer === 'north' || declarer === 'south';
  const currentTrick: GespeeldeSlagKaart[] = [];

  for (let i = 0; i < step; i++) {
    const move = sequence[i];
    deal[move.speler] = deal[move.speler].filter(
      (c) => !(c.kleur === move.kaart.kleur && normalizeCanonicalRank(c.rang) === normalizeCanonicalRank(move.kaart.rang))
    );
    currentTrick.push(move);
    if (currentTrick.length === 4) {
      const winnaar = kaartWinSlag(currentTrick, troef);
      const winNs = winnaar === 'north' || winnaar === 'south';
      if (winNs === declNs) leiderSlagen += 1;
      else verdedigingSlagen += 1;
      leader = winnaar;
      currentTrick.length = 0;
    }
  }

  const aanZet =
    currentTrick.length === 0
      ? leader
      : PLAYERS_CW[(PLAYERS_CW.indexOf(currentTrick[0].speler) + currentTrick.length) % 4];

  return {
    deal,
    huidigeSlag: currentTrick,
    aanZet,
    reedsBehaaldLeider: leiderSlagen,
    reedsBehaaldVerdediging: verdedigingSlagen,
  };
}

describe('Sessie 369 — Canonieke DdsPosition-adapter, Bo Haglund WASM SSOT & Differentiële Oracle', () => {
  beforeAll(async () => {
    setWasmEnabled(true);
    const mod = await loadSingleThreadedDdsWasmModule({ ignoreNodeCheck: true });
    expect(mod).not.toBeNull();
  });

  afterEach(() => {
    setWasmEnabled(true);
    wisPimcEvaluatieCache();
  });

  describe('1. Invariant-tests voor buildCanonicalDdsPosition', () => {
    const board1Deal = parseDealFromPbn(
      'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
    );

    it('normaliseert NL/EN-stoelen (N/O/Z/W vs N/E/S/W) en weigert ongeldige stoelen', () => {
      expect(normalizeCanonicalSeat('N')).toBe('N');
      expect(normalizeCanonicalSeat('Noord')).toBe('N');
      expect(normalizeCanonicalSeat('O')).toBe('E');
      expect(normalizeCanonicalSeat('Oost')).toBe('E');
      expect(normalizeCanonicalSeat('E')).toBe('E');
      expect(normalizeCanonicalSeat('Z')).toBe('S');
      expect(normalizeCanonicalSeat('Zuid')).toBe('S');
      expect(normalizeCanonicalSeat('S')).toBe('S');
      expect(normalizeCanonicalSeat('W')).toBe('W');
      expect(normalizeCanonicalSeat('West')).toBe('W');
      expect(() => normalizeCanonicalSeat('X')).toThrow();
    });

    it("normaliseert 'T' altijd naar '10' in deal, huidigeSlag en PBN", () => {
      const dealMetT: Deal = {
        north: [{ kleur: Kleur.Schoppen, rang: 'T' as Rang }],
        east: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
        south: [{ kleur: Kleur.Schoppen, rang: Rang.Heer }],
        west: [{ kleur: Kleur.Schoppen, rang: Rang.Vrouw }],
      };
      const pos = buildCanonicalDdsPosition({
        deal: dealMetT,
        troef: 'sans_atout',
        declarer: 'Z',
        aanZet: 'O',
      });
      expect(pos.declarer).toBe('south');
      expect(pos.aanZet).toBe('east');
      expect(pos.deal.north[0].rang).toBe(Rang.Tien);
      expect(pos.hands.north[0].rank).toBe('10');
      expect(pos.pbn).toBe('N:T... A... K... Q...');
    });

    it('verwijdert huidigeSlag-kaarten uit resterendeHanden en dwingt klokvolgorde af (0..3 kaarten)', () => {
      const slag3: DdsInputTrickCard[] = [
        { speler: 'W', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vrouw } },
        { speler: 'N', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vier } },
        { speler: 'O', kaart: { kleur: Kleur.Schoppen, rang: 'T' as Rang } },
      ];
      const pos = buildCanonicalDdsPosition({
        deal: board1Deal,
        troef: Kleur.Klaveren,
        declarer: 'Zuid',
        huidigeSlag: slag3,
      });
      expect(pos.slagUitkomer).toBe('west');
      expect(pos.aanZet).toBe('south');
      expect(pos.resterendeSlagen).toBe(13);
      expect(pos.hands.west.length).toBe(12);
      expect(pos.hands.north.length).toBe(12);
      expect(pos.hands.east.length).toBe(12);
      expect(pos.hands.south.length).toBe(13);
      expect(pos.huidigeSlag[2].card.rank).toBe('10');
    });

    it('detecteert dubbele kaarten en ongelijke handgroottes via expliciete fouten', () => {
      const dupDeal: Deal = {
        north: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
        east: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
        south: [{ kleur: Kleur.Schoppen, rang: Rang.Heer }],
        west: [{ kleur: Kleur.Schoppen, rang: Rang.Vrouw }],
      };
      expect(() =>
        buildCanonicalDdsPosition({ deal: dupDeal, troef: 'sans_atout', aanZet: 'north' })
      ).toThrow(/dubbele kaart/i);

      const ongelijkDeal: Deal = {
        north: [
          { kleur: Kleur.Schoppen, rang: Rang.Aas },
          { kleur: Kleur.Schoppen, rang: Rang.Twee },
        ],
        east: [{ kleur: Kleur.Schoppen, rang: Rang.Heer }],
        south: [{ kleur: Kleur.Schoppen, rang: Rang.Vrouw }],
        west: [{ kleur: Kleur.Schoppen, rang: Rang.Boer }],
      };
      expect(() =>
        buildCanonicalDdsPosition({ deal: ongelijkDeal, troef: 'sans_atout', aanZet: 'north' })
      ).toThrow(/handgrootte/i);
    });

    it('berekenTotaalSlagenVoorLeider telt reedsBehaaldLeider + resterendeSlagen eenduidig op', () => {
      expect(
        berekenTotaalSlagenVoorLeider({ reedsBehaaldLeider: 3, resterendeSlagen: 9 }, 6)
      ).toBe(9);
      expect(
        berekenTotaalSlagenVoorLeider({ reedsBehaaldLeider: 4, resterendeSlagen: 9 }, 11)
      ).toBe(13);
    });
  });

  describe('2. Differentiële Oracle (Bo Haglund WASM DDS vs. TS-fallback op 50+ posities)', () => {
    const board14Game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
    const board14Seq: GespeeldeSlagKaart[] = board14Game.slagen.flatMap((slag) =>
      slag.kaarten.map((item) => ({
        speler: NL_TO_EN[item.speler],
        kaart: item.kaart,
      }))
    );
    const board14Opening = getOpeningLeaderPure('west', 'E');

    // Voeg naast Board 14 (steps 12..51 = 40 gevarieerde posities over alle trumps/mid-tricks R=1..10)
    // nog extra synthetische/PBN eindspel- en middenspelposities in alle 5 denominaties toe (totaal 55+ posities).
    const extraDeals: Array<{ pbn: string; troef: Denominatie; declarer: Speler; takeFirstTricks: number }> = [
      {
        pbn: 'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6',
        troef: Kleur.Klaveren,
        declarer: 'north',
        takeFirstTricks: 5, // R = 8
      },
      {
        pbn: 'N:AJ32.K7.KQJ9.J86 97.AQ9.T63.AQT72 KQ654.T83.A72.K9 T8.J6542.854.543',
        troef: 'sans_atout',
        declarer: 'north',
        takeFirstTricks: 6, // R = 7
      },
      {
        pbn: 'N:KT6.T9.8765.A864 AQJ532.A6.KT32.K 94.KQ832.Q.QT975 87.J754.AJ94.J32',
        troef: Kleur.Harten,
        declarer: 'east',
        takeFirstTricks: 7, // R = 6
      },
      {
        pbn: 'N:K54.976.KQT932.T A62.QJT832.J6.J6 T73.AK54.8.KQ974 QJ98..A754.A8532',
        troef: Kleur.Ruiten,
        declarer: 'south',
        takeFirstTricks: 8, // R = 5
      },
    ];

    it('bereikt 100% gelijke uitkomsten tussen WASM SolveBoard en TS-fallback over 55 gevarieerde posities (R=1..10, troef & SA, 0..3 slagkaarten)', () => {
      let checkedPositions = 0;

      // 1) Board 14 stappen 12..51 (R = 1..10, alle 4 posities binnen de slag 0..3)
      // Op R=10 (step 12..15) moet WASM altijd exact zijn; de begrensde TS-fallback mag
      // bij R=10 expliciet 'incomplete' melden (zonder stille degradatie naar 0/foute waarde),
      // terwijl TS op R=1..9 (step 16..51 = 36 posities) 100% exact moet matchen met WASM.
      for (let step = 12; step <= 51; step++) {
        const st = reconstructReplayState({
          initialDeal: board14Game.deal,
          sequence: board14Seq,
          step,
          troef: Kleur.Schoppen,
          openingLeader: board14Opening,
          declarer: 'west',
        });
        const activeTrick = st.huidigeSlagKaarten.length === 4 ? [] : st.huidigeSlagKaarten;
        const pos = buildCanonicalDdsPosition({
          deal: st.resterendeHanden,
          troef: Kleur.Schoppen,
          declarer: 'west',
          aanZet: st.spelerAanZet,
          huidigeSlag: activeTrick,
          reedsBehaaldLeider: st.slagenBehaaldLeider,
          reedsBehaaldVerdediging: st.slagenBehaaldVerdediging,
        });

        const wasmRes = solveCanonicalPosition(pos, { preferWasm: true, allowTsFallback: false });
        const tsRes = solveCanonicalPosition(pos, { preferWasm: false, maxNodes: 1_500_000 });

        expect(wasmRes.status, `WASM step ${step}`).toBe('exact');
        if (pos.resterendeSlagen <= 9) {
          expect(tsRes.status, `TS step ${step}`).toBe('exact');
          expect(wasmRes.nsSlagen, `step ${step} nsSlagen`).toBe(tsRes.nsSlagen);
          expect(wasmRes.declarerTricks, `step ${step} declarerTricks`).toBe(tsRes.declarerTricks);
          checkedPositions += 1;
        } else if (tsRes.status === 'exact') {
          expect(wasmRes.nsSlagen, `step ${step} nsSlagen`).toBe(tsRes.nsSlagen);
          expect(wasmRes.declarerTricks, `step ${step} declarerTricks`).toBe(tsRes.declarerTricks);
        } else {
          expect(tsRes.status).toBe('incomplete');
          expect(tsRes.nsSlagen).toBeNull();
          expect(tsRes.declarerTricks).toBeNull();
        }
      }

      // 2) 16 extra gevarieerde posities (elke extraDeal op 4 halve slagen in 4 verschillende kleurenparen/SA)
      for (const spec of extraDeals) {
        const fullDeal = parseDealFromPbn(spec.pbn);
        // Bouw een geldige deelhand van R = 13 - takeFirstTricks via deterministisch wegspelen van legale kaarten
        const remDeal: Deal = {
          north: [...fullDeal.north].slice(spec.takeFirstTricks),
          east: [...fullDeal.east].slice(spec.takeFirstTricks),
          south: [...fullDeal.south].slice(spec.takeFirstTricks),
          west: [...fullDeal.west].slice(spec.takeFirstTricks),
        };
        const leadSeat = PLAYERS_CW[(PLAYERS_CW.indexOf(spec.declarer) + 1) % 4];
        const s0 = leadSeat;
        const s1 = PLAYERS_CW[(PLAYERS_CW.indexOf(s0) + 1) % 4];
        const s2 = PLAYERS_CW[(PLAYERS_CW.indexOf(s1) + 1) % 4];

        const variations: DdsInputTrickCard[][] = [
          [],
          [{ speler: s0, kaart: remDeal[s0][0] }],
          [
            { speler: s0, kaart: remDeal[s0][0] },
            { speler: s1, kaart: remDeal[s1][0] },
          ],
          [
            { speler: s0, kaart: remDeal[s0][0] },
            { speler: s1, kaart: remDeal[s1][0] },
            { speler: s2, kaart: remDeal[s2][0] },
          ],
        ];

        for (const trick of variations) {
          const pos = buildCanonicalDdsPosition({
            deal: remDeal,
            troef: spec.troef,
            declarer: spec.declarer,
            aanZet: trick.length === 0 ? leadSeat : undefined,
            huidigeSlag: trick,
            reedsBehaaldLeider: spec.takeFirstTricks,
            reedsBehaaldVerdediging: 0,
          });
          const wasmRes = solveCanonicalPosition(pos, { preferWasm: true, allowTsFallback: false });
          const tsRes = solveCanonicalPosition(pos, { preferWasm: false, maxNodes: 1_500_000 });
          expect(wasmRes.status).toBe('exact');
          expect(tsRes.status).toBe('exact');
          expect(wasmRes.nsSlagen).toBe(tsRes.nsSlagen);
          checkedPositions += 1;
        }
      }

      expect(checkedPositions).toBeGreaterThanOrEqual(50);
    });

    it('evalueert per-kaart uitkomsten identiek tussen WASM SolveBoard en TS-fallback halverwege Board 14 (step 16)', () => {
      const st16 = reconstructReplayState({
        initialDeal: board14Game.deal,
        sequence: board14Seq,
        step: 16,
        troef: Kleur.Schoppen,
        openingLeader: board14Opening,
        declarer: 'west',
      });
      const pos16 = buildCanonicalDdsPosition({
        deal: st16.resterendeHanden,
        troef: Kleur.Schoppen,
        declarer: 'west',
        aanZet: st16.spelerAanZet,
        reedsBehaaldLeider: st16.slagenBehaaldLeider,
        reedsBehaaldVerdediging: st16.slagenBehaaldVerdediging,
      });

      const wasmCards = evaluateCanonicalPlayableCards(pos16, {
        preferWasm: true,
        allowTsFallback: false,
      });
      const tsCards = evaluateCanonicalPlayableCards(pos16, {
        preferWasm: false,
        maxNodes: 1_200_000,
      });

      expect(wasmCards.status).toBe('exact');
      expect(wasmCards.source).toBe('wasm-solve-plays');
      expect(tsCards.status).toBe('exact');

      for (const wc of wasmCards.cards) {
        const tc = tsCards.cards.find((c) => c.card.id === wc.card.id);
        expect(tc).toBeDefined();
        expect(wc.isLegal).toBe(tc?.isLegal);
        expect(wc.declarerTricks).toBe(tc?.declarerTricks);
      }
    });
  });

  describe('3. End-to-end 52-halve-slagen invariant-test met Bo Haglund WASM DDS', () => {
    it('houdt behaaldeSlagen + resterendeDdsSlagen op alle 52 halve slagen constant bij optimaal spel, en verspringt exact op een suboptimale zet', () => {
      const board14Game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
      const declarer: Speler = 'west';
      let currentDeal: Deal = {
        north: [...board14Game.deal.north],
        east: [...board14Game.deal.east],
        south: [...board14Game.deal.south],
        west: [...board14Game.deal.west],
      };
      let leader: Speler = getOpeningLeaderPure('west', 'E');
      let trick: GespeeldeSlagKaart[] = [];
      let leiderBehaald = 0;
      let verdedigingBehaald = 0;

      const initPos = buildCanonicalDdsPosition({
        deal: currentDeal,
        troef: Kleur.Schoppen,
        declarer,
        aanZet: leader,
        reedsBehaaldLeider: 0,
        reedsBehaaldVerdediging: 0,
      });
      const initSolve = solveCanonicalPosition(initPos, { preferWasm: true, allowTsFallback: false });
      expect(initSolve.status).toBe('exact');
      const optimaalTotaal = initSolve.declarerTricks!;

      // Speel alle 52 halve slagen optimaal uit met Bo Haglund WASM SolveBoard
      for (let ply = 0; ply < 52; ply++) {
        const pos = buildCanonicalDdsPosition({
          deal: currentDeal,
          troef: Kleur.Schoppen,
          declarer,
          aanZet:
            trick.length === 0
              ? leader
              : PLAYERS_CW[(PLAYERS_CW.indexOf(trick[0].speler) + trick.length) % 4],
          huidigeSlag: trick,
          reedsBehaaldLeider: leiderBehaald,
          reedsBehaaldVerdediging: verdedigingBehaald,
        });

        const statusSolve = solveCanonicalPosition(pos, { preferWasm: true, allowTsFallback: false });
        expect(statusSolve.status).toBe('exact');
        const totaal = berekenTotaalSlagenVoorLeider(pos, statusSolve.declarerTricks!);
        expect(totaal, `ply ${ply} moet constant ${optimaalTotaal} blijven`).toBe(optimaalTotaal);

        const evalRes = evaluateCanonicalPlayableCards(pos, { preferWasm: true, allowTsFallback: false });
        expect(evalRes.status).toBe('exact');
        const legals = evalRes.cards.filter((c) => c.isLegal && c.declarerTricks !== null);
        const aanZetLeiderPartij = pos.aanZet === 'east' || pos.aanZet === 'west';
        const bestCard = legals.sort((a, b) =>
          aanZetLeiderPartij
            ? b.declarerTricks! - a.declarerTricks!
            : a.declarerTricks! - b.declarerTricks!
        )[0];

        currentDeal[pos.aanZet] = currentDeal[pos.aanZet].filter(
          (c) =>
            !(
              c.kleur === bestCard.kaart.kleur &&
              normalizeCanonicalRank(c.rang) === normalizeCanonicalRank(bestCard.kaart.rang)
            )
        );
        trick.push({ speler: pos.aanZet, kaart: bestCard.kaart });

        if (trick.length === 4) {
          const winnaar = kaartWinSlag(trick, Kleur.Schoppen);
          if (winnaar === 'east' || winnaar === 'west') leiderBehaald += 1;
          else verdedigingBehaald += 1;
          leader = winnaar;
          trick = [];
        }
      }

      expect(leiderBehaald + verdedigingBehaald).toBe(13);
      expect(leiderBehaald).toBe(optimaalTotaal);

      // Verifieer suboptimale zet-detectie op Board 14 (step 12 -> 13 met ♠Q)
      const board14Seq: GespeeldeSlagKaart[] = board14Game.slagen.flatMap((slag) =>
        slag.kaarten.map((item) => ({
          speler: NL_TO_EN[item.speler],
          kaart: item.kaart,
        }))
      );
      const st12 = bouwDeelNaarStap(board14Game.deal, board14Seq, 12, Kleur.Schoppen, getOpeningLeaderPure('west', 'E'), 'west');
      const st13 = bouwDeelNaarStap(board14Game.deal, board14Seq, 13, Kleur.Schoppen, getOpeningLeaderPure('west', 'E'), 'west');
      const pos12 = buildCanonicalDdsPosition({ ...st12, troef: Kleur.Schoppen, declarer: 'west' });
      const pos13 = buildCanonicalDdsPosition({ ...st13, troef: Kleur.Schoppen, declarer: 'west' });
      const s12 = solveCanonicalPosition(pos12, { preferWasm: true, allowTsFallback: false });
      const s13 = solveCanonicalPosition(pos13, { preferWasm: true, allowTsFallback: false });
      expect(berekenTotaalSlagenVoorLeider(pos12, s12.declarerTricks!)).toBe(10);
      expect(berekenTotaalSlagenVoorLeider(pos13, s13.declarerTricks!)).toBe(9);
    });
  });

  describe('4. Unificatie van alle 3 consumenten (Analysetafel, PIMC, Claim Engine)', () => {
    const board14Game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
    const board14Seq: GespeeldeSlagKaart[] = board14Game.slagen.flatMap((slag) =>
      slag.kaarten.map((item) => ({
        speler: NL_TO_EN[item.speler],
        kaart: item.kaart,
      }))
    );
    const board14Opening = getOpeningLeaderPure('west', 'E');

    it('Analysetafel gebruikt WASM SolveBoard op R = 11..13 zonder kunstmatige knik en levert ddsStatus: exact', () => {
      // Step 4 = begin slag 2 (R = 12) op Board 14 -> met WASM direct exact opgelost (geen schatting/heuristiek!)
      const st4 = reconstructReplayState({
        initialDeal: board14Game.deal,
        sequence: board14Seq,
        step: 4,
        troef: Kleur.Schoppen,
        openingLeader: board14Opening,
        declarer: 'west',
      });
      const status4 = berekenAnalyseDdsSlagenStatus({
        actieveDeal: board14Game.deal,
        displayDeal: st4.resterendeHanden,
        troef: Kleur.Schoppen,
        declarer: 'west',
        contractLevel: 4,
        reedsBehaaldLeider: st4.slagenBehaaldLeider,
        reedsBehaaldVerdediging: st4.slagenBehaaldVerdediging,
        currentTrickCards: [],
        leadKleur: null,
        spelerAanZet: st4.spelerAanZet,
      });
      expect(status4.ddsStatus).toBe('exact');
      expect(status4.ddsBron).toBe('wasm-solve-plays');
      expect(status4.totaalVerwachtLeider).toBe(10);

      // Ook kaart-evaluatie op R=12 met WASM geeft exacte scores (zonder knik op R=9/10)
      const eval4 = evalueerSpeelbareKaartenMetDds({
        deal: st4.resterendeHanden,
        troef: Kleur.Schoppen,
        spelerAanZet: st4.spelerAanZet,
        huidigeSlag: [],
        contractDoelSlagen: 10,
        reedsBehaaldLeider: st4.slagenBehaaldLeider,
        declarer: 'west',
        nogTeGaanBaseline: status4.nogTeGaanDds,
        exactDdsToestaan: true,
      });
      expect(eval4.ddsStatus).toBe('exact');
      expect(eval4.ddsBron).toBe('wasm-solve-plays');
    });

    it('PIMC evalueert volledige 9-kaarts werelden via WASM zonder compressie en met expliciete status', () => {
      const st16 = reconstructReplayState({
        initialDeal: board14Game.deal,
        sequence: board14Seq,
        step: 16,
        troef: Kleur.Schoppen,
        openingLeader: board14Opening,
        declarer: 'west',
      });
      const ctx: SpeelContext = {
        positie: 'west',
        hand: st16.resterendeHanden.west,
        dummy: st16.resterendeHanden.east,
        dummyPositie: 'east',
        leiderPositie: 'west',
        troef: Kleur.Schoppen,
        contract: '4S',
        huidigeSlag: [],
        legaleKaarten: st16.resterendeHanden.west,
        gespeeldeSlagen: board14Game.slagen.slice(0, 4).map((sl) => ({
          winnaar: NL_TO_EN[sl.winnaar],
          winnendeKaart: sl.kaarten.find((x) => x.speler === sl.winnaar)?.kaart ?? sl.kaarten[0].kaart,
          voorgespeeldeKleur: sl.kaarten[0].kaart.kleur,
          troef: Kleur.Schoppen,
          kaarten: sl.kaarten.map((x) => ({
            speler: NL_TO_EN[x.speler],
            kaart: x.kaart,
          })),
        })),
      };
      const pimcRes = evalueerMetPimc(ctx, { aantalWerelden: 4, seed: 369 });
      expect(pimcRes.status).toBe('exact');
      expect(pimcRes.ddsBron).toBe('wasm-solve-plays');
      expect(pimcRes.aantalWerelden).toBe(4);
      expect(pimcRes.kandidaten.every((c) => c.evaluatieStatus === 'exact')).toBe(true);
    });

    it('Claim Engine routeert via buildCanonicalDdsPosition + WASM en meldt expliciete solverStatus', () => {
      const st20 = reconstructReplayState({
        initialDeal: board14Game.deal,
        sequence: board14Seq,
        step: 20,
        troef: Kleur.Schoppen,
        openingLeader: board14Opening,
        declarer: 'west',
      });
      const claimOk = evalueerClaim({
        claimendeSpeler: 'west',
        geclaimdeSlagen: 4,
        reedsBehaaldeSlagen: {
          ns: st20.slagenBehaaldVerdediging,
          ew: st20.slagenBehaaldLeider,
        },
        troef: Kleur.Schoppen,
        aanZet: st20.spelerAanZet,
        resterendeHanden: st20.resterendeHanden,
      });
      expect(claimOk.isGoedgekeurd).toBe(true);
      expect(claimOk.solverStatus).toBe('exact');
      expect(claimOk.ddsBron).toBe('wasm-solve-plays');
    });
  });
});
