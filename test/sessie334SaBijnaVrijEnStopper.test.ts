import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { setPaarBiedSystemen } from '../src/engine/biddingEngine';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { analyseerSASpeelplan } from '../src/engine/saSpeelplan';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { evalueerSpeelKaartMetTrace, type GespeeldeSlagInfo } from '../src/engine/ai/playPipeline';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const BORD_21_PBN = `[Board "21"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AQ.A84.854.AKJT6 KT985.K2.AJ2.Q72 J6.Q953.KQ976.98 7432.JT76.T3.543"]`;

function bouwBord21Slag1Tm7(): GespeeldeSlagInfo[] {
  return [
    {
      winnaar: 'north',
      winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'east',
      kaarten: [
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zes) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'north',
      kaarten: [
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Twee) },
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Heer) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Drie) },
      ],
    },
    {
      winnaar: 'north',
      winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
      voorgespeeldeKleur: Kleur.Klaveren,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Acht) },
        { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Drie) },
        { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Aas) },
        { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Twee) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Harten, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Harten,
      uitkomer: 'north',
      kaarten: [
        { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
        { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
        { speler: 'south', kaart: k(Kleur.Harten, Rang.Vrouw) },
        { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
      ],
    },
    {
      winnaar: 'north',
      winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
      voorgespeeldeKleur: Kleur.Klaveren,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Negen) },
        { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vier) },
        { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Heer) },
        { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Zeven) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Ruiten, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'north',
      kaarten: [
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Boer) },
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Tien) },
      ],
    },
    {
      winnaar: 'north',
      winnendeKaart: k(Kleur.Harten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Harten,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Harten, Rang.Drie) },
        { speler: 'west', kaart: k(Kleur.Harten, Rang.Zes) },
        { speler: 'north', kaart: k(Kleur.Harten, Rang.Aas) },
        { speler: 'east', kaart: k(Kleur.Harten, Rang.Heer) },
      ],
    },
  ];
}

function resterendeHand(volledigeHand: readonly Kaart[], slagen: readonly GespeeldeSlagInfo[], seat: Speler): Kaart[] {
  const gespeeld = slagen.flatMap((s) =>
    (s.kaarten ?? []).filter((x) => x.speler === seat).map((x) => x.kaart)
  );
  return volledigeHand.filter(
    (c) => !gespeeld.some((p) => p.kleur === c.kleur && p.rang === c.rang)
  );
}

function maakSpelers(deal: Deal): Record<Speler, RobotSpeler> {
  return {
    north: new RobotSpeler('bot-n', 'Bot Noord', 'north', { hand: [...deal.north], thinkingDelayMs: 0 }),
    east: new RobotSpeler('bot-e', 'Bot Oost', 'east', { hand: [...deal.east], thinkingDelayMs: 0 }),
    south: new RobotSpeler('bot-s', 'Bot Zuid', 'south', { hand: [...deal.south], thinkingDelayMs: 0 }),
    west: new RobotSpeler('bot-w', 'Bot West', 'west', { hand: [...deal.west], thinkingDelayMs: 0 }),
  };
}

describe('Sessie 334 — Bijna-vrije kleuren & stopperbescherming in SA-eindspel (Bord #21)', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Potentieel- en ontwikkelingsherkenning in analyseerSASpeelplan', () => {
    it('kiest in Bord #21 Slag 8 klaveren (♣BT6 met alleen ♣V uit) als werkkleur i.p.v. aangevallen ♠ of onbereikbare ♦', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_21_PBN);
      const slagen1Tm7 = bouwBord21Slag1Tm7();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm7, 'north');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm7, 'south');

      const saPlan = analyseerSASpeelplan({
        leiderHand: noordRest,
        dummyHand: zuidRest,
        contractNiveau: 3,
        uitkomstKleur: Kleur.Schoppen,
        gespeeldeSlagenAantal: slagen1Tm7.length,
        gespeeldeSlagen: slagen1Tm7,
        leiderPositie: 'north',
        dummyPositie: 'south',
      });

      expect(saPlan.vasteSlagen).toBe(1);
      expect(saPlan.tekort).toBe(1);
      expect(saPlan.werkkleur).toBe(Kleur.Klaveren);
    });

    it('herkent ook een algemene bijna-vrije nevenkleur (♥V-B-10 na ♥A) als werkkleur boven aangevallen ♠A', () => {
      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
          voorgespeeldeKleur: Kleur.Schoppen,
          uitkomer: 'east',
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Zes) },
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
          ],
        },
        {
          winnaar: 'north',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          uitkomer: 'north',
          kaarten: [
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Drie) },
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vier) },
          ],
        },
      ];

      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Vier),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const saPlan = analyseerSASpeelplan({
        leiderHand,
        dummyHand,
        contractNiveau: 3,
        uitkomstKleur: Kleur.Schoppen,
        gespeeldeSlagenAantal: 2,
        gespeeldeSlagen,
        leiderPositie: 'north',
        dummyPositie: 'south',
      });

      expect(saPlan.werkkleur).toBe(Kleur.Harten);
    });

    it('behoudt tekort=0 wanneer de laatste Aas-stopper direct het contract binnenhaalt (geen regressie)', () => {
      const slagen1Tm7 = bouwBord21Slag1Tm7();
      const extraSlag8: GespeeldeSlagInfo = {
        winnaar: 'north',
        winnendeKaart: k(Kleur.Klaveren, Rang.Boer),
        voorgespeeldeKleur: Kleur.Klaveren,
        uitkomer: 'north',
        kaarten: [
          { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Boer) },
          { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zes) },
          { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Vijf) },
        ],
      };
      // 8 gewonnen slagen + ♠A = 9 vaste slagen -> tekort === 0
      const achtGewonnen = [...slagen1Tm7, extraSlag8];
      const saPlan = analyseerSASpeelplan({
        leiderHand: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Harten, Rang.Acht), k(Kleur.Ruiten, Rang.Acht)],
        dummyHand: [k(Kleur.Schoppen, Rang.Boer), k(Kleur.Harten, Rang.Negen), k(Kleur.Ruiten, Rang.Negen)],
        contractNiveau: 3,
        uitkomstKleur: Kleur.Schoppen,
        gespeeldeSlagenAantal: 8,
        gespeeldeSlagen: achtGewonnen,
        leiderPositie: 'north',
        dummyPositie: 'south',
      });

      expect(saPlan.tekort).toBe(0);
    });
  });

  describe('B. Stopperbescherming in DEC_SA_PLAN & DEC_CASH_WINNING_HONORS (Bord #21 Slag 8)', () => {
    it('speelt in Bord #21 Slag 8 klaveren (nooit ♠A) en behoudt 10 DDS-slagen zonder -2 terugval', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_21_PBN);
      const slagen1Tm7 = bouwBord21Slag1Tm7();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm7, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm7, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm7, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm7, 'west');

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 3,
          kleur: undefined as unknown as Kleur,
          isSansAtout: true,
          leider: 'north',
        },
        leiderHand: noordRest,
        dummyHand: zuidRest,
        dummyPositie: 'south',
        gespeeldeSlagen: slagen1Tm7,
      });

      expect(plan.primaireKleur).toBe(Kleur.Klaveren);

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: noordRest,
        positie: 'north',
        hand: noordRest,
        dummy: zuidRest,
        dummyPositie: 'south',
        leiderPositie: 'north',
        deal: spel.deal,
        troef: undefined,
        contract: '3SA',
        trickNumber: 8,
        gespeeldeSlagen: slagen1Tm7,
        planVanAanpak: plan,
      });

      expect(gekozen.kleur).toBe(Kleur.Klaveren);
      expect(gekozen.kleur).not.toBe(Kleur.Schoppen);

      const remDeal: Deal = {
        north: noordRest,
        east: oostRest,
        south: zuidRest,
        west: westRest,
      };
      const ddsVoor = berekenExactePartieleDds({
        deal: remDeal,
        troef: 'sans_atout',
        aanZet: 'north',
      });
      const ddsNa = berekenExactePartieleDds({
        deal: {
          ...remDeal,
          north: noordRest.filter(
            (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
          ),
        },
        troef: 'sans_atout',
        aanZet: 'east',
        huidigeSlag: [{ speler: 'north', kaart: gekozen }],
      });

      expect(ddsVoor).not.toBeNull();
      expect(ddsNa).not.toBeNull();
      expect(7 + (ddsVoor?.nsSlagen ?? 0)).toBe(10);
      expect(7 + (ddsNa?.nsSlagen ?? 0)).toBe(10);
    });

    it('maakt het volledige 4-bots spel op Bord #21 in 3SA (minstens 9 slagen, niet down op Slag 8)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_21_PBN);
      const tafel = new GameTable({
        spelers: maakSpelers(spel.deal),
        dealer: 'north',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      const resultaat = await tafel.speelVolledigSpel();
      expect(resultaat.contract).not.toBeNull();
      expect(resultaat.contract!.level).toBe(3);
      expect(resultaat.contract!.suit).toBe('notrump');
      expect(resultaat.contract!.declarer).toBe('north');
      const slagenNZ = resultaat.slagen.filter(
        (s) => s.winnaar === 'north' || s.winnaar === 'south'
      ).length;
      expect(slagenNZ).toBeGreaterThanOrEqual(9);
    });
  });
});
