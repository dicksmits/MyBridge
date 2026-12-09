import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { FinalContract } from '../src/types/bidding';
import { setPaarBiedSystemen } from '../src/engine/biddingEngine';
import {
  analyseerSlagPotentieel,
  laadPbnBenchmarkSpellen,
} from '../src/engine/fullGameBenchmark';
import {
  berekenSpeelplanTraceOverzicht,
  genereerPlanVanAanpak,
} from '../src/engine/ai/planVanAanpak';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { GameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const BORD_7_DB1_PBN = `[Board "7"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:Q65.J86.AQT.6543 T9432.52.2.JT872 AKJ87.A.K65.AKQ9 .KQT9743.J98743."]`;

function bouwBord7Slag1Tm4(): GespeeldeSlagInfo[] {
  return [
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Ruiten, Rang.Drie),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'east',
      kaarten: [
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zeven) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Drie) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vijf) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Harten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Harten,
      uitkomer: 'west',
      kaarten: [
        { speler: 'west', kaart: k(Kleur.Harten, Rang.Heer) },
        { speler: 'north', kaart: k(Kleur.Harten, Rang.Zes) },
        { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
        { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Heer) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vier) },
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Tien) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Twee) },
      ],
    },
    {
      winnaar: 'north',
      winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zes) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zeven) },
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Aas) },
        // Oost toont renonce in ruiten -> alle 3 overige troeven (♦B98) zitten bij West!
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
      ],
    },
  ];
}

function resterendeHand(
  hand: readonly Kaart[],
  slagen: readonly GespeeldeSlagInfo[],
  speler: Speler
): Kaart[] {
  const gespeeld = slagen.flatMap((s) =>
    (s.kaarten ?? []).filter((c) => c.speler === speler).map((c) => c.kaart)
  );
  return hand.filter(
    (c) => !gespeeld.some((g) => g.kleur === c.kleur && g.rang === c.rang)
  );
}

describe('Sessie 335 — Troef-uitputting & PIMC-afweging in het middenspel (db1 Bord #7)', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Troef-balans & uitputtingsrem in planVanAanpak.ts', () => {
    it('stopt troeftrekken in Bord #7 Slag 5 (1-1 eigen troeven tegen 3 bewezen troeven bij West)', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_7_DB1_PBN);
      const slagen1Tm4 = bouwBord7Slag1Tm4();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm4, 'north');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm4, 'south');

      const overzicht = berekenSpeelplanTraceOverzicht({
        contract: {
          niveau: 6,
          kleur: Kleur.Ruiten,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen1Tm4,
      });

      expect(overzicht.remainingTrumpsEstimate).toBe(3);
      expect(overzicht.troefTrekkenNodig).toBe(false);
      expect(overzicht.primaireKleur).not.toBe(Kleur.Ruiten);
    });

    it('behoudt troefTrekkenNodig=true wanneer leider/dummy 1-1 troeven hebben tegen 2 onbekende troeven (1-1 verdeling mogelijk)', () => {
      const slagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vier) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Heer) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
          ],
        },
      ];
      // 8 gespeelde troeven + 2 eigen (♠V, ♠8) + 1 extra gespeeld = 11 -> 2 over bij OW zonder renonce
      const overzicht = berekenSpeelplanTraceOverzicht({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: [
          k(Kleur.Schoppen, Rang.Vrouw),
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Klaveren, Rang.Aas),
        ],
        dummyHand: [
          k(Kleur.Schoppen, Rang.Acht),
          k(Kleur.Harten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Klaveren, Rang.Heer),
        ],
        dummyPositie: 'south',
        gespeeldeSlagen: slagen,
        gespeeldeKaarten: [k(Kleur.Schoppen, Rang.Negen)],
      });

      expect(overzicht.remainingTrumpsEstimate).toBe(2);
      expect(overzicht.troefTrekkenNodig).toBe(true);
    });
  });

  describe('B. Middenspel-keuze & PIMC-afweging in playPipeline.ts (Bord #7 Slag 5)', () => {
    it('speelt in Bord #7 Slag 5 geen ♦V en behoudt exact 9 DDS-slagen (geen 9->5 terugval)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_7_DB1_PBN);
      const slagen1Tm4 = bouwBord7Slag1Tm4();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm4, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm4, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm4, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm4, 'west');

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Ruiten,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen1Tm4,
      });

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: noordRest,
        positie: 'north',
        hand: noordRest,
        dummy: zuidRest,
        dummyPositie: 'south',
        leiderPositie: 'north',
        deal: spel.deal,
        troef: Kleur.Ruiten,
        contract: '6♦',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
        planVanAanpak: plan,
      });

      expect(gekozen.kleur).not.toBe(Kleur.Ruiten);
      expect(gekozen.kleur).not.toBe(Kleur.Harten);

      const remDeal: Deal = {
        north: noordRest,
        east: oostRest,
        south: zuidRest,
        west: westRest,
      };
      const ddsNa = berekenExactePartieleDds({
        deal: {
          ...remDeal,
          north: noordRest.filter(
            (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
          ),
        },
        troef: Kleur.Ruiten,
        aanZet: 'east',
        huidigeSlag: [{ speler: 'north', kaart: gekozen }],
        maxNodes: 2_000_000,
      });

      expect(ddsNa).not.toBeNull();
      // 3 reeds behaalde slagen + 6 resterend = 9 slagen behouden!
      expect(3 + (ddsNa?.nsSlagen ?? 0)).toBe(9);
    });

    it('laat PIMC in het middenspel ingrijpen wanneer een heuristiek een laatste troef dreigt weg te spelen met groot slagverlies', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_7_DB1_PBN);
      const slagen1Tm4 = bouwBord7Slag1Tm4();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm4, 'north');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm4, 'south');

      // Zelfs met een geforceerd PlanVanAanpak met troefTrekkenNodig=true moet de pipeline/PIMC ♦V vermijden
      const basisPlan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Ruiten,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen1Tm4,
      });
      const geforceerdPlan = {
        ...basisPlan,
        troefTrekkenNodig: true,
        primaireKleur: Kleur.Ruiten,
      };

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: noordRest,
        positie: 'north',
        hand: noordRest,
        dummy: zuidRest,
        dummyPositie: 'south',
        leiderPositie: 'north',
        deal: spel.deal,
        troef: Kleur.Ruiten,
        contract: '6♦',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
        planVanAanpak: geforceerdPlan,
      });

      expect(gekozen.kleur).not.toBe(Kleur.Ruiten);
    });

    it('haalt in het volledige 4-bots spel op db1 Bord #7 in 6♦ minstens 8 slagen (geen instorting naar 5/9)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_7_DB1_PBN);
      const sys = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === 'nbb-standaard-hoog-clubspelers'
      )!;
      const leads = bepaalStandaardUitkomenEnSignaleren(sys);
      const uitkomsten = bepaalStandaardUitkomsten(sys);

      const spelers: Record<Speler, RobotSpeler> = {
        north: new RobotSpeler('n', 'Noord', 'north', {
          hand: [...spel.deal.north],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        east: new RobotSpeler('e', 'Oost', 'east', {
          hand: [...spel.deal.east],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        south: new RobotSpeler('s', 'Zuid', 'south', {
          hand: [...spel.deal.south],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        west: new RobotSpeler('w', 'West', 'west', {
          hand: [...spel.deal.west],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
      };

      const tafel = new GameTable({
        spelers,
        dealer: 'north',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      const res = await tafel.speelVolledigSpel();
      expect(res.contract?.level).toBe(6);
      expect(res.slagenNs).toBeGreaterThanOrEqual(8);
    });
  });

  describe('C. Benchmark-DDS terugrekening bij Slag 4–5 (fullGameBenchmark.ts)', () => {
    it('wijst een Slag-5 afspelfout (♦V -> 9 naar 5) exact toe aan Slag 5 in plaats van Slag 6', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_7_DB1_PBN);
      const maakSlag = (
        kaarten: readonly { speler: Speler; kaart: Kaart }[],
        winnaar: Speler
      ): SlagVoltooid => {
        const winnendeKaart =
          kaarten.find((c) => c.speler === winnaar)?.kaart ?? kaarten[0].kaart;
        const voorgespeeldeKleur = kaarten[0].kaart.kleur;
        return {
          bieders: {
            north: kaarten.find((c) => c.speler === 'north')?.kaart ?? null,
            east: kaarten.find((c) => c.speler === 'east')?.kaart ?? null,
            south: kaarten.find((c) => c.speler === 'south')?.kaart ?? null,
            west: kaarten.find((c) => c.speler === 'west')?.kaart ?? null,
          },
          kaarten: [...kaarten],
          uitkomer: kaarten[0].speler,
          voorgespeeldeKleur,
          troef: Kleur.Ruiten,
          winnaar,
          winnendeKaart,
          reden:
            winnendeKaart.kleur === Kleur.Ruiten &&
            voorgespeeldeKleur !== Kleur.Ruiten
              ? 'hoogste_troef'
              : 'hoogste_voorgespeelde_kleur',
        };
      };

      const slagen = [
        ...bouwBord7Slag1Tm4().map((s) => maakSlag(s.kaarten!, s.winnaar)),
        // Slag 5: synthetische oude fout (♦V door Noord -> DDS daalt 9 -> 5)
        maakSlag(
          [
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vijf) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Acht) },
          ],
          'north'
        ),
        // Slag 6: ♠V ingetroeefd door West (DDS blijft 5 -> 5)
        maakSlag(
          [
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Drie) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Acht) },
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
          ],
          'west'
        ),
      ];

      const contract: FinalContract = {
        bod: { bieder: 'north', niveau: 6, kleur: 'diamonds' },
        level: 6,
        suit: 'diamonds',
        declarer: 'north',
        isDouble: false,
        isRedouble: false,
      };

      const analyse = analyseerSlagPotentieel(
        spel.deal,
        contract,
        slagen,
        9
      );

      expect(analyse.stappen[4].slagNummer).toBe(5);
      expect(analyse.stappen[4].potentieelVoor).toBe(9);
      expect(analyse.stappen[4].potentieelNa).toBe(5);
      expect(analyse.stappen[4].delta).toBe(-4);
      expect(analyse.stappen[5].slagNummer).toBe(6);
      expect(analyse.stappen[5].delta).toBe(0);
      expect(analyse.grootsteSlagFout?.slagNummer).toBe(5);
    });
  });
});
