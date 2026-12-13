import { describe, it, expect, beforeEach } from 'vitest';
import { importeerPbnZittingVoorAnalyse } from '../src/engine/pbn';
import {
  getOpeningLeaderPure,
  reconstructReplayState,
  kaartenGelijkPure,
} from '../src/store/analyseStore';
import {
  berekenAnalyseDdsSlagenStatus,
  controleerDdsVerdedigerInvariant,
  evalueerSpeelbareKaartenMetDds,
  type GespeeldeSlagKaart,
} from '../src/engine/ddsCardEvaluation';
import {
  evalueerMetPimc,
  genereerConsistenteWerelden,
  wisPimcEvaluatieCache,
} from '../src/engine/ai/ddsStrategy';
import { evalueerSpeelKaartSync, type SpeelContext } from '../src/engine/ai/playPipeline';
import { evalueerClaim } from '../src/engine/bridge/claimEngine';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';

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

const k = (kleur: Kleur, rang: Rang | string): Kaart => ({
  kleur,
  rang: rang as Rang,
});

function kaartenSleutelSet(deal: Deal): Set<string> {
  const s = new Set<string>();
  for (const sp of ['north', 'east', 'south', 'west'] as const) {
    for (const c of deal[sp]) {
      const r = (c.rang as string) === 'T' ? Rang.Tien : c.rang;
      s.add(`${c.kleur}:${r}`);
    }
  }
  return s;
}

describe('Sessie 368 — DDS mid-play Analysetafel, PIMC/Monte Carlo & Claim Engine audit', () => {
  beforeEach(() => {
    wisPimcEvaluatieCache();
  });

  describe('1. Analysetafel DDS mid-play (Board 14 — 4♠ door West)', () => {
    const game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
    const sequence: GespeeldeSlagKaart[] = game.slagen.flatMap((slag) =>
      slag.kaarten.map((item) => ({
        speler: NL_TO_EN[item.speler],
        kaart: item.kaart,
      }))
    );
    const openingLeader = getOpeningLeaderPure('west', 'E');

    it('volgt het exacte, sprongvrije DDS-verloop: 10 t/m slag 3 -> 9 na ♠Q (slag 4) -> 8 na ♠10 (slag 5), zonder sprong op tegenspelerzet ♣4', () => {
      const totalen: number[] = [];

      for (let step = 0; step <= 20; step++) {
        const st = reconstructReplayState({
          initialDeal: game.deal,
          sequence,
          step,
          troef: Kleur.Schoppen,
          openingLeader,
          declarer: 'west',
        });
        const status = berekenAnalyseDdsSlagenStatus({
          actieveDeal: game.deal,
          displayDeal: st.resterendeHanden,
          troef: Kleur.Schoppen,
          declarer: 'west',
          contractLevel: 4,
          reedsBehaaldLeider: st.slagenBehaaldLeider,
          reedsBehaaldVerdediging: st.slagenBehaaldVerdediging,
          currentTrickCards:
            st.huidigeSlagKaarten.length === 4 ? [] : st.huidigeSlagKaarten,
          leadKleur: st.leadKleurForNextPlay,
          spelerAanZet: st.spelerAanZet,
        });
        totalen.push(status.totaalVerwachtLeider);

        if (step > 0) {
          const prevMove = sequence[step - 1];
          const check = controleerDdsVerdedigerInvariant({
            vorigeTotaalLeider: totalen[step - 1],
            nieuweTotaalLeider: status.totaalVerwachtLeider,
            gespeeldeSpeler: prevMove.speler,
            declarer: 'west',
            isDevMode: true,
            throwOnViolation: false,
          });
          expect(
            check.isGeldig,
            `Stap ${step} (${prevMove.speler} ${prevMove.kaart.kleur} ${prevMove.kaart.rang}): ${check.foutmelding ?? ''}`
          ).toBe(true);
        }
      }

      // Slag 0 t/m 3 (steps 0..12): 4♠ C (10 slagen)
      for (let s = 0; s <= 12; s++) {
        expect(totalen[s], `step ${s} moet 10 zijn`).toBe(10);
      }
      // Slag 4 (steps 13..16 na Wests ♠Q): direct 9 slagen (4♠ -1)
      for (let s = 13; s <= 16; s++) {
        expect(totalen[s], `step ${s} moet 9 zijn`).toBe(9);
      }
      // Slag 5 (steps 17..20 na Wests ♠10): direct 8 slagen (4♠ -2), geen vertraagde sprong bij ♣4 (step 18)
      for (let s = 17; s <= 20; s++) {
        expect(totalen[s], `step ${s} moet 8 zijn`).toBe(8);
      }
    });

    it('toont aantoonbaar slagverlies in evalueerSpeelbareKaartenMetDds op slag 5 uitkomst (step 16, 9 kaarten)', () => {
      const st16 = reconstructReplayState({
        initialDeal: game.deal,
        sequence,
        step: 16,
        troef: Kleur.Schoppen,
        openingLeader,
        declarer: 'west',
      });
      const status16 = berekenAnalyseDdsSlagenStatus({
        actieveDeal: game.deal,
        displayDeal: st16.resterendeHanden,
        troef: Kleur.Schoppen,
        declarer: 'west',
        contractLevel: 4,
        reedsBehaaldLeider: st16.slagenBehaaldLeider,
        reedsBehaaldVerdediging: st16.slagenBehaaldVerdediging,
        currentTrickCards: [],
        leadKleur: null,
        spelerAanZet: st16.spelerAanZet,
      });
      expect(status16.totaalVerwachtLeider).toBe(9);

      const eval16 = evalueerSpeelbareKaartenMetDds({
        deal: st16.resterendeHanden,
        troef: Kleur.Schoppen,
        spelerAanZet: 'west',
        huidigeSlag: [],
        contractDoelSlagen: 10,
        reedsBehaaldLeider: st16.slagenBehaaldLeider,
        declarer: 'west',
        nogTeGaanBaseline: status16.nogTeGaanDds,
        exactDdsToestaan: true,
      });

      const caEval = eval16.evaluaties.find((e) =>
        kaartenGelijkPure(e.kaart, k(Kleur.Klaveren, Rang.Aas))
      );
      const stEval = eval16.evaluaties.find((e) =>
        kaartenGelijkPure(e.kaart, k(Kleur.Schoppen, Rang.Tien))
      );
      expect(caEval?.totaalSlagenLeider).toBe(9);
      expect(caEval?.isOptimaal).toBe(true);
      expect(stEval?.totaalSlagenLeider).toBe(8);
      expect(stEval?.isUitschot).toBe(true);
      expect(stEval?.slagenVerschil).toBe(-1);
    });
  });

  describe('2. Audit & fixes PIMC / Monte Carlo mid-play (ddsStrategy.ts)', () => {
    const game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
    const sequence: GespeeldeSlagKaart[] = game.slagen.flatMap((slag) =>
      slag.kaarten.map((item) => ({
        speler: NL_TO_EN[item.speler],
        kaart: item.kaart,
      }))
    );
    const openingLeader = getOpeningLeaderPure('west', 'E');

    it('2a. bewaart alle legale representanten bij compressie (remTricks >= 8 met lopende slag > 0 en > 7 groepen)', () => {
      // 9-kaarts hand met ♥AKQ9, ♦AKQ en ♣5, ♣4 terwijl huidigeSlag al 1 kaart heeft (♠Q door West, Noord renonce in ♠):
      // Top-7 van gesorteerd bevat ♥AKQ9 + ♦AKQ; ♣5 (en ♣4) wordt zonder fix weggesneden en krijgt 0.00!
      const st13Deal: Deal = {
        north: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Harten, Rang.Vrouw),
          k(Kleur.Harten, Rang.Negen),
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Vijf),
          k(Kleur.Klaveren, Rang.Vier),
        ],
        east: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Harten, Rang.Twee),
          k(Kleur.Ruiten, Rang.Acht),
          k(Kleur.Ruiten, Rang.Zes),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Boer),
          k(Kleur.Klaveren, Rang.Negen),
        ],
        south: [
          k(Kleur.Schoppen, Rang.Boer),
          k(Kleur.Schoppen, Rang.Negen),
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Harten, Rang.Acht),
          k(Kleur.Harten, Rang.Vijf),
          k(Kleur.Klaveren, Rang.Tien),
          k(Kleur.Klaveren, Rang.Zes),
          k(Kleur.Klaveren, Rang.Drie),
          k(Kleur.Klaveren, Rang.Twee),
        ],
        west: [
          k(Kleur.Schoppen, Rang.Tien),
          k(Kleur.Schoppen, Rang.Zes),
          k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Harten, Rang.Tien),
          k(Kleur.Ruiten, Rang.Negen),
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Klaveren, Rang.Heer),
        ],
      };

      const ctx: SpeelContext = {
        troef: Kleur.Schoppen,
        positie: 'north',
        hand: st13Deal.north,
        deal: st13Deal,
        dummy: st13Deal.east,
        dummyPositie: 'east',
        leiderPositie: 'west',
        huidigeSlag: [k(Kleur.Schoppen, Rang.Vrouw)],
        huidigeSlagSpelers: [{ speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vrouw) }],
        gespeeldeSlagen: [],
        legaleKaarten: st13Deal.north,
        contract: '4♠',
      };

      const pimc = evalueerMetPimc(ctx, { aantalWerelden: 4, seed: 42 });
      const klaverVijf = pimc.kandidaten.find((c) =>
        kaartenGelijkPure(c.kaart, k(Kleur.Klaveren, Rang.Vijf))
      );
      const hartenNegen = pimc.kandidaten.find((c) =>
        kaartenGelijkPure(c.kaart, k(Kleur.Harten, Rang.Negen))
      );

      // Vóór de fix werd ♣5 (8e groep) door gesorteerd.slice(0, 7) weggesneden en kreeg eigenSlagen=0 (+ schaalBonus 2 = 2.00)!
      expect(klaverVijf).toBeDefined();
      expect(hartenNegen).toBeDefined();
      expect(klaverVijf!.verwachteSlagen).toBeGreaterThan(2.5);
      expect(hartenNegen!.verwachteSlagen).toBeGreaterThan(2.5);
    });

    it("2b. normaliseert PBN-rang 'T' naar '10' zodat gespeelde T-kaarten nooit opnieuw worden gedeeld", () => {
      const handSouth = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Klaveren, 'T'),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const dummyEast = [
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Negen),
      ];
      const gespeeldeSlagen = [
        {
          winnaar: 'south' as Speler,
          winnendeKaart: k(Kleur.Ruiten, 'T'),
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'north' as Speler, kaart: k(Kleur.Ruiten, 'T') },
            { speler: 'east' as Speler, kaart: k(Kleur.Ruiten, Rang.Drie) },
            { speler: 'south' as Speler, kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'west' as Speler, kaart: k(Kleur.Ruiten, Rang.Vier) },
          ],
        },
        {
          winnaar: 'west' as Speler,
          winnendeKaart: k(Kleur.Harten, 'T'),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'south' as Speler, kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'west' as Speler, kaart: k(Kleur.Harten, 'T') },
            { speler: 'north' as Speler, kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'east' as Speler, kaart: k(Kleur.Harten, Rang.Vier) },
          ],
        },
      ];

      const ctx: SpeelContext = {
        troef: Kleur.Schoppen,
        positie: 'south',
        hand: handSouth,
        dummy: dummyEast,
        dummyPositie: 'east',
        leiderPositie: 'west',
        huidigeSlag: [],
        gespeeldeSlagen,
        legaleKaarten: handSouth,
        contract: '4♠',
      };

      const werelden = genereerConsistenteWerelden(ctx, { aantalWerelden: 6, seed: 7 });
      expect(werelden.length).toBeGreaterThan(0);

      for (const w of werelden) {
        const alleSleutels = kaartenSleutelSet(w);
        expect(alleSleutels.has(`${Kleur.Ruiten}:${Rang.Tien}`)).toBe(false);
        expect(alleSleutels.has(`${Kleur.Harten}:${Rang.Tien}`)).toBe(false);
        expect(alleSleutels.has(`${Kleur.Klaveren}:${Rang.Tien}`)).toBe(true);
      }
    });

    it('2c. behoudt volledige resterende handgrootte uit context.deal wanneer context.hand ontbreekt tijdens kleur bekennen', () => {
      const st20 = reconstructReplayState({
        initialDeal: game.deal,
        sequence,
        step: 20,
        troef: Kleur.Schoppen,
        openingLeader,
        declarer: 'west',
      });
      const gespeeldeSlagen = game.slagen.slice(0, 5).map((s) => ({
        winnaar: NL_TO_EN[s.winnaar],
        winnendeKaart:
          s.kaarten.find((c) => c.speler === s.winnaar)?.kaart ??
          s.kaarten[0].kaart,
        voorgespeeldeKleur: s.leadKleur,
        troef: Kleur.Schoppen,
        kaarten: s.kaarten.map((c) => ({
          speler: NL_TO_EN[c.speler],
          kaart: c.kaart,
        })),
      }));

      // Geef alleen legaleKaarten in ♥ mee (2 kaarten) en laat context.hand weg (zoals GameTable voor niet-dummy doet)
      const legaleHartenZuid = st20.resterendeHanden.south.filter(
        (c) => c.kleur === Kleur.Harten
      );
      const ctxZonderHand: SpeelContext = {
        troef: Kleur.Schoppen,
        positie: 'south',
        deal: game.deal,
        dummy: st20.resterendeHanden.east,
        dummyPositie: 'east',
        leiderPositie: 'west',
        huidigeSlag: [],
        gespeeldeSlagen,
        legaleKaarten: legaleHartenZuid,
        contract: '4♠',
      };

      const werelden = genereerConsistenteWerelden(ctxZonderHand, {
        aantalWerelden: 4,
        seed: 99,
      });
      expect(werelden.length).toBeGreaterThan(0);
      for (const w of werelden) {
        expect(w.north).toHaveLength(8);
        expect(w.east).toHaveLength(8);
        expect(w.south).toHaveLength(8);
        expect(w.west).toHaveLength(8);
      }
    });

    it('2d. telt reeds behaalde slagen correct in extraheerContractDoelSlagen bij NL-windrichtingen of ontbrekende winnaar', () => {
      // 3 slagen over, contract 4♠ (doel 10), West/Oost hebben al 8 slagen gewonnen (2 daarvan in NL-notatie of zonder winnaar)
      const miniDeal: Deal = {
        north: [
          k(Kleur.Harten, Rang.Twee),
          k(Kleur.Ruiten, Rang.Twee),
          k(Kleur.Klaveren, Rang.Twee),
        ],
        east: [
          k(Kleur.Harten, Rang.Drie),
          k(Kleur.Ruiten, Rang.Drie),
          k(Kleur.Klaveren, Rang.Drie),
        ],
        south: [
          k(Kleur.Harten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Klaveren, Rang.Vier),
        ],
        west: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Klaveren, Rang.Vijf),
        ],
      };

      const gespeeldeSlagenMetNlEnLegeWinnaar = [
        ...Array.from({ length: 6 }, (_, idx) => ({
          winnaar: 'West' as unknown as Speler,
          voorgespeeldeKleur: Kleur.Ruiten,
          kaarten: [
            { speler: 'north' as Speler, kaart: k(Kleur.Ruiten, `${idx + 5}`) },
            { speler: 'east' as Speler, kaart: k(Kleur.Ruiten, `${idx + 5}`) },
            { speler: 'south' as Speler, kaart: k(Kleur.Ruiten, `${idx + 5}`) },
            { speler: 'west' as Speler, kaart: k(Kleur.Ruiten, `${idx + 5}`) },
          ],
        })),
        {
          // Winnaar ontbreekt bewust -> moet worden afgeleid als Oost (♠A wint)
          voorgespeeldeKleur: Kleur.Schoppen,
          troef: Kleur.Schoppen,
          kaarten: [
            { speler: 'north' as Speler, kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'east' as Speler, kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'south' as Speler, kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'west' as Speler, kaart: k(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
        {
          winnaar: 'Oost' as unknown as Speler,
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'east' as Speler, kaart: k(Kleur.Klaveren, Rang.Aas) },
            { speler: 'south' as Speler, kaart: k(Kleur.Klaveren, Rang.Zes) },
            { speler: 'west' as Speler, kaart: k(Kleur.Klaveren, Rang.Zeven) },
            { speler: 'north' as Speler, kaart: k(Kleur.Klaveren, Rang.Acht) },
          ],
        },
        {
          winnaar: 'Noord' as unknown as Speler,
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'north' as Speler, kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'east' as Speler, kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'south' as Speler, kaart: k(Kleur.Harten, Rang.Zes) },
            { speler: 'west' as Speler, kaart: k(Kleur.Harten, Rang.Zeven) },
          ],
        },
        {
          winnaar: 'Zuid' as unknown as Speler,
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'north' as Speler, kaart: k(Kleur.Harten, Rang.Acht) },
            { speler: 'east' as Speler, kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'south' as Speler, kaart: k(Kleur.Harten, Rang.Heer) },
            { speler: 'west' as Speler, kaart: k(Kleur.Harten, Rang.Tien) },
          ],
        },
      ];

      // West hoeft nog maar 2 van de 3 resterende slagen (heeft al 8 behaald): ♠A en ♠K halen dat altijd -> kansContract = 1.
      const pimc = evalueerMetPimc(
        {
          troef: Kleur.Schoppen,
          positie: 'west',
          hand: miniDeal.west,
          dummy: miniDeal.east,
          dummyPositie: 'east',
          leiderPositie: 'west',
          huidigeSlag: [],
          gespeeldeSlagen:
            gespeeldeSlagenMetNlEnLegeWinnaar as unknown as SpeelContext['gespeeldeSlagen'],
          legaleKaarten: miniDeal.west,
          contract: '4♠',
        },
        { aantalWerelden: 4, scoreVorm: 'imp', seed: 12 }
      );

      const sA = pimc.kandidaten.find((c) =>
        kaartenGelijkPure(c.kaart, k(Kleur.Schoppen, Rang.Aas))
      );
      expect(sA).toBeDefined();
      expect(sA!.verwachteSlagen).toBe(3);
      expect(sA!.kansContract).toBe(1);
    });
  });

  describe('3. Audit & fixes Claim Engine & afgewezen claim uitspelen', () => {
    const game = importeerPbnZittingVoorAnalyse(BOARD_14_PGN)[0];
    const sequence: GespeeldeSlagKaart[] = game.slagen.flatMap((slag) =>
      slag.kaarten.map((item) => ({
        speler: NL_TO_EN[item.speler],
        kaart: item.kaart,
      }))
    );
    const openingLeader = getOpeningLeaderPure('west', 'E');

    it('3a. evalueerClaim op R=8 zonder quickTricks-shortcut (Board 14 na slag 5) keurt gegarandeerde 4 slagen goed zonder 40k-abort en wijst liggingsafhankelijke 5 terecht af', () => {
      const st20 = reconstructReplayState({
        initialDeal: game.deal,
        sequence,
        step: 20,
        troef: Kleur.Schoppen,
        openingLeader,
        declarer: 'west',
      });

      // Stand na slag 5: EW=3, NS=2 (8 slagen over), Zuid aan slag.
      // West haalt in werkelijkheid 5 slagen, maar onder N/Z-verwisseling gegarandeerd 4 (totaal 7).
      // Zonder verhoging van DEFAULT_MAX_STEPS (40k -> 250k) brak R=8 af bij ~59k nodes en keurde ook 4 af.
      const resGegarandeerd = evalueerClaim({
        claimendeSpeler: 'west',
        geclaimdeSlagen: 4,
        reedsBehaaldeSlagen: { ns: 2, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'south',
        resterendeHanden: st20.resterendeHanden,
      });
      expect(resGegarandeerd.isGoedgekeurd).toBe(true);
      expect(resGegarandeerd.geaccepteerdeSlagen).toBe(4);
      expect(resGegarandeerd.eindSlagenEw).toBe(7);
      expect(resGegarandeerd.eindSlagenNs).toBe(6);

      const resTeHoog = evalueerClaim({
        claimendeSpeler: 'west',
        geclaimdeSlagen: 5,
        reedsBehaaldeSlagen: { ns: 2, ew: 3 },
        troef: Kleur.Schoppen,
        aanZet: 'south',
        resterendeHanden: st20.resterendeHanden,
      });
      expect(resTeHoog.isGoedgekeurd).toBe(false);
      expect(resTeHoog.ddsGarandeertSlagen).toBe(4);
    });

    it('3b. evalueerClaim halverwege een slag telt R en eindslagen exact mee (eindSlagenNs + eindSlagenEw === 13)', () => {
      const resterendeHanden: Deal = {
        north: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Harten, Rang.Aas)],
        east: [k(Kleur.Schoppen, Rang.Twee), k(Kleur.Harten, Rang.Twee)],
        south: [k(Kleur.Harten, Rang.Heer)], // Zuid speelde al ♠3 in lopende slag
        west: [k(Kleur.Schoppen, Rang.Vier), k(Kleur.Harten, Rang.Vier)],
      };

      const res = evalueerClaim({
        claimendeSpeler: 'south',
        geclaimdeSlagen: 2,
        reedsBehaaldeSlagen: { ns: 6, ew: 5 },
        troef: Kleur.Schoppen,
        aanZet: 'west',
        huidigeSlag: [{ speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) }],
        resterendeHanden,
      });

      expect(res.isGoedgekeurd).toBe(true);
      expect(res.resterendeSlagen).toBe(2);
      expect(res.eindSlagenNs).toBe(8);
      expect(res.eindSlagenEw).toBe(5);
      expect(res.eindSlagenNs + res.eindSlagenEw).toBe(13);
    });

    it('3c. keurt een snit-afhankelijke claim nooit stilzwijgend goed als de anti-glazen-bol swapcheck door node-limiet afbreekt', () => {
      const snitDeal: Deal = {
        west: [
          k(Kleur.Schoppen, Rang.Aas),
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Harten, Rang.Drie),
          k(Kleur.Harten, Rang.Twee),
        ],
        east: [
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Schoppen, Rang.Zes),
          k(Kleur.Ruiten, Rang.Twee),
          k(Kleur.Klaveren, Rang.Twee),
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Vrouw),
        ],
        north: [
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Harten, Rang.Negen),
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Aas),
          k(Kleur.Klaveren, Rang.Heer),
        ],
        south: [
          k(Kleur.Harten, Rang.Acht),
          k(Kleur.Harten, Rang.Zeven),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Ruiten, Rang.Tien),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Boer),
        ],
      };

      // Met krap budget (bijv. net genoeg voor basis, onvoldoende voor volledige swap) mag 6 nooit goedkeuren
      for (const maxSteps of [50, 200, 600, 1500]) {
        const res = evalueerClaim({
          claimendeSpeler: 'west',
          geclaimdeSlagen: 6,
          reedsBehaaldeSlagen: { ns: 4, ew: 3 },
          troef: Kleur.Schoppen,
          aanZet: 'west',
          resterendeHanden: snitDeal,
          maxSteps,
        });
        expect(res.isGoedgekeurd).toBe(false);
      }
    });

    it("3d. kiesExacteKaartNaGeweigerdeClaim ondersteunt PBN-rang 'T' vs '10' en lopende slagen zonder crash of mismatch", () => {
      const resterendeHanden: Deal = {
        south: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Klaveren, 'T')],
        north: [k(Kleur.Schoppen, Rang.Twee), k(Kleur.Klaveren, Rang.Twee)],
        east: [k(Kleur.Harten, Rang.Vijf), k(Kleur.Klaveren, Rang.Heer)],
        west: [k(Kleur.Harten, Rang.Vier), k(Kleur.Klaveren, Rang.Vier)],
      };

      // Geval A: lopende slag nog in resterendeHanden en 'T' in hand tegenover Rang.Tien ('10') in legaleKaarten
      const slagKaartWest = k(Kleur.Klaveren, Rang.Vier);
      const midHanden: Deal = {
        south: [k(Kleur.Ruiten, Rang.Aas), k(Kleur.Harten, Rang.Twee)],
        north: [k(Kleur.Klaveren, 'T'), k(Kleur.Klaveren, Rang.Twee)],
        east: [k(Kleur.Klaveren, Rang.Acht), k(Kleur.Ruiten, Rang.Drie)],
        west: [k(Kleur.Ruiten, Rang.Vier), k(Kleur.Klaveren, Rang.Vier)],
      };
      const resMid = evalueerSpeelKaartSync({
        troef: undefined,
        positie: 'north',
        hand: midHanden.north,
        dummy: midHanden.north,
        dummyPositie: 'north',
        leiderPositie: 'south',
        huidigeSlag: [slagKaartWest],
        huidigeSlagSpelers: [{ speler: 'west', kaart: slagKaartWest }],
        legaleKaarten: [k(Kleur.Klaveren, Rang.Tien), k(Kleur.Klaveren, Rang.Twee)],
        contract: '3SA',
        geweigerdeClaimUitspel: {
          claimendePartij: 'NS',
          resterendeHanden: midHanden, // bevat ♣4 nog vóór filtering
        },
      });
      expect(resMid.trace.matchedRuleId).toBe('CLAIM_REJECTED_EXACT_PLAYOUT');
      expect(resMid.kaart).toEqual(k(Kleur.Klaveren, Rang.Tien));

      // Geval B: 'T' in resterendeHanden gematcht met Rang.Tien ('10') in legaleKaarten
      const resT = evalueerSpeelKaartSync({
        troef: Kleur.Schoppen,
        positie: 'south',
        hand: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Klaveren, Rang.Tien)],
        dummy: resterendeHanden.north,
        dummyPositie: 'north',
        leiderPositie: 'south',
        huidigeSlag: [],
        legaleKaarten: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Klaveren, Rang.Tien)],
        contract: '4♠',
        geweigerdeClaimUitspel: {
          claimendePartij: 'NS',
          resterendeHanden,
        },
      });

      expect(resT.trace.matchedRuleId).toBe('CLAIM_REJECTED_EXACT_PLAYOUT');
      expect(resT.kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
    });
  });
});
