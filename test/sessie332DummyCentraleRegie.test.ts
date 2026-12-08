import { describe, it, expect, vi } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { CardPlayTrace, TraceSeatCode } from '../src/types/cardPlayTracing';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { MensSpeler } from '../src/engine/players/humanPlayer';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const SEAT_TO_CODE: Record<Speler, TraceSeatCode> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

const PARTNER_MAP: Record<Speler, Speler> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

describe('Sessie 332 — Dummy-aansturing onder centrale regie van de leider-robot', () => {
  describe('1. Centrale delegatie in GameTable (AI-leider + AI-dummy)', () => {
    it('laat de leider-robot alle dummy-beurten spelen met één gedeeld PlanVanAanpak en correcte dummy-traces', async () => {
      const pbn = `[Board "7"]
[Dealer "S"]
[Vulnerable "All"]
[Deal "N:876.QT5.T986.632 J543.A32.KJ2.KQ7 K92.8764.54.T854 AQT.KJ9.AQ73.AJ9"]`;
      const [spel] = laadPbnBenchmarkSpellen(pbn);

      const tracesPerBot: Record<Speler, CardPlayTrace[]> = {
        north: [],
        east: [],
        south: [],
        west: [],
      };

      const spelers: Record<Speler, RobotSpeler> = {
        north: new RobotSpeler('bot-n', 'Bot Noord', 'north', {
          hand: [...spel.deal.north],
          thinkingDelayMs: 0,
          onTraceGenerated: (t) => tracesPerBot.north.push(t),
        }),
        east: new RobotSpeler('bot-e', 'Bot Oost', 'east', {
          hand: [...spel.deal.east],
          thinkingDelayMs: 0,
          onTraceGenerated: (t) => tracesPerBot.east.push(t),
        }),
        south: new RobotSpeler('bot-s', 'Bot Zuid', 'south', {
          hand: [...spel.deal.south],
          thinkingDelayMs: 0,
          onTraceGenerated: (t) => tracesPerBot.south.push(t),
        }),
        west: new RobotSpeler('bot-w', 'Bot West', 'west', {
          hand: [...spel.deal.west],
          thinkingDelayMs: 0,
          onTraceGenerated: (t) => tracesPerBot.west.push(t),
        }),
      };

      const spies = {
        north: vi.spyOn(spelers.north, 'kiesSpeelKaart'),
        east: vi.spyOn(spelers.east, 'kiesSpeelKaart'),
        south: vi.spyOn(spelers.south, 'kiesSpeelKaart'),
        west: vi.spyOn(spelers.west, 'kiesSpeelKaart'),
      };

      const gespeeldeEvents: Array<{ speler: Speler; kaart: Kaart; trace?: CardPlayTrace }> = [];

      const tafel = new GameTable({
        spelers,
        dealer: spel.dealer,
        vulnerability: spel.vulnerability,
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
        events: {
          onKaartGespeeld: (speler, kaart, trace) => {
            gespeeldeEvents.push({ speler, kaart, trace });
          },
        },
      });

      const resultaat = await tafel.speelVolledigSpel();
      expect(resultaat.contract).toBeDefined();

      const leiderPos = resultaat.contract!.declarer;
      const dummyPos = PARTNER_MAP[leiderPos];
      const dummySeatCode = SEAT_TO_CODE[dummyPos];

      // 1. Dummy-robot is nooit aangeroepen tijdens het afspel en heeft geen eigen PlanVanAanpak opgebouwd
      expect(spies[dummyPos]).not.toHaveBeenCalled();
      expect(spelers[dummyPos].getPlanVanAanpak()).toBeUndefined();
      expect(tracesPerBot[dummyPos]).toHaveLength(0);

      // 2. Leider-robot heeft alle 26 beurten (13 eigen + 13 dummy) afgehandeld met één opgeslagen plan
      expect(spies[leiderPos]).toHaveBeenCalledTimes(26);
      expect(spelers[leiderPos].getPlanVanAanpak()).toBeDefined();

      // Controleer dat bij elke gedelegeerde dummy-beurt context.positie === dummyPos en context.hand expliciet is meegegeven
      const dummyCallsOpLeider = spies[leiderPos].mock.calls.filter(
        (args) => args[2]?.positie === dummyPos
      );
      expect(dummyCallsOpLeider).toHaveLength(13);
      for (const [, legaleKaarten, ctx] of dummyCallsOpLeider) {
        expect(ctx?.hand).toBeDefined();
        expect(ctx?.hand?.length).toBeGreaterThanOrEqual(legaleKaarten.length);
        // Elke legale kaart van dummy moet in context.hand zitten
        for (const lk of legaleKaarten) {
          expect(ctx?.hand).toContainEqual(lk);
        }
      }

      // 3. Alle traces voor dummy-beurten (zowel via onKaartGespeeld als onTraceGenerated op de leider-robot)
      //    behouden dummy's stoel (seat) en rol ('DUMMY')
      const dummyEvents = gespeeldeEvents.filter((e) => e.speler === dummyPos);
      expect(dummyEvents).toHaveLength(13);
      for (const ev of dummyEvents) {
        expect(ev.trace).toBeDefined();
        expect(ev.trace!.context.seat).toBe(dummySeatCode);
        expect(ev.trace!.context.role).toBe('DUMMY');
        expect(verifyCardPlayTraceCatalogIntegrity(ev.trace!)).toBe(true);
      }

      const dummyTracesOpLeider = tracesPerBot[leiderPos].filter(
        (t) => t.context.seat === dummySeatCode
      );
      expect(dummyTracesOpLeider).toHaveLength(13);
      expect(dummyTracesOpLeider.every((t) => t.context.role === 'DUMMY')).toBe(true);
    });
  });

  describe('2. Plan- en handzuiverheid op de leider-robot (geen verwisseling of planvervuiling)', () => {
    it('hergebruikt binnen dezelfde slag exact hetzelfde PlanVanAanpak en gebruikt dummy’s hand i.p.v. this.hand bij delegatie', async () => {
      const leiderZuid: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
      ];
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const deal: Deal = {
        north: dummyNoord,
        east: oostHand,
        south: leiderZuid,
        west: westHand,
      };

      const ontvangenTraces: CardPlayTrace[] = [];
      const leiderRobot = new RobotSpeler('bot-zuid', 'Robot Zuid', 'south', {
        hand: leiderZuid,
        troef: Kleur.Schoppen,
        onTraceGenerated: (t) => ontvangenTraces.push(t),
      });

      // Slag 1: West komt uit met ♦B; dummy (Noord) is ALS EERSTE aan zet (2e hand), vóórdat Zuid ooit speelde!
      const dummyLegaleSlag1 = dummyNoord.filter((c) => c.kleur === Kleur.Ruiten);
      const dummyKaart = await leiderRobot.kiesSpeelKaart(
        [k(Kleur.Ruiten, Rang.Boer)],
        dummyLegaleSlag1,
        {
          positie: 'north',
          hand: dummyNoord,
          dummy: dummyNoord,
          dummyPositie: 'north',
          leiderPositie: 'south',
          deal,
          troef: Kleur.Schoppen,
          contract: '4♠',
          trickNumber: 1,
          gespeeldeSlagen: [],
        }
      );

      // Moet een kaart uit dummy's ruiten spelen (nooit een kaart uit leiderZuid)
      expect(dummyLegaleSlag1).toContainEqual(dummyKaart);
      const planNaDummy = leiderRobot.getPlanVanAanpak();
      expect(planNaDummy).toBeDefined();
      expect(planNaDummy?.leider).toBe('south');
      expect(planNaDummy?.kleurPlannen[Kleur.Schoppen].leiderKaarten).toHaveLength(5);
      expect(planNaDummy?.kleurPlannen[Kleur.Schoppen].dummyKaarten).toHaveLength(3);
      expect(planNaDummy?.kleurPlannen[Kleur.Ruiten].leiderKaarten).toHaveLength(2);
      expect(planNaDummy?.kleurPlannen[Kleur.Ruiten].dummyKaarten).toHaveLength(4);
      expect(planNaDummy?.primaireKleur).toBe(Kleur.Schoppen);
      expect(planNaDummy?.troefTrekkenNodig).toBe(true);
      expect(ontvangenTraces[0]?.context.seat).toBe('N');
      expect(ontvangenTraces[0]?.context.role).toBe('DUMMY');

      // Later in dezelfde slag 1: Oost volgt met ♦5, nu is leider Zuid aan zet (4e hand)
      const dummyNaSlag1 = dummyNoord.filter(
        (c) => !(c.kleur === dummyKaart.kleur && c.rang === dummyKaart.rang)
      );
      const leiderLegaleSlag1 = leiderZuid.filter((c) => c.kleur === Kleur.Ruiten);
      const leiderKaart = await leiderRobot.kiesSpeelKaart(
        [k(Kleur.Ruiten, Rang.Boer), dummyKaart, k(Kleur.Ruiten, Rang.Vijf)],
        leiderLegaleSlag1,
        {
          positie: 'south',
          dummy: dummyNaSlag1,
          dummyPositie: 'north',
          leiderPositie: 'south',
          deal,
          troef: Kleur.Schoppen,
          contract: '4♠',
          trickNumber: 1,
          gespeeldeSlagen: [],
        }
      );

      expect(leiderLegaleSlag1).toContainEqual(leiderKaart);
      // Plan moet exact dezelfde gecachete instantie zijn (geen dubbele aanmaak of verwisselde handen binnen slag 1)
      expect(leiderRobot.getPlanVanAanpak()).toBe(planNaDummy);
      expect(ontvangenTraces[1]?.context.seat).toBe('Z');
      expect(ontvangenTraces[1]?.context.role).toBe('DECLARER');
    });

    it('behoudt de dummy-specifieke DEC_FINESSE regel (3a-0: naar gedekte zij-Heer vóór troefsnit) onder leider-delegatie', async () => {
      // Zuid (leider) heeft ♠A-V-9-8-6, ♥H-7, ♦4-3, ♣A-5-2; Noord (dummy) heeft ♠B-4-2, ♥6-5-2, ♦9-8-7, ♣8-6-4
      // Noord is aan slag in slag 2 zonder eigen vrije nevenwinnaar terwijl nog 5 vijandelijke troeven uitstaan ->
      // 3a-0 moet klein ♥ vanuit dummy richting ♥H van de leider kiezen!
      const leiderZuid: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vier),
      ];
      const deal: Deal = {
        north: [...dummyNoord, k(Kleur.Ruiten, Rang.Aas)],
        south: [...leiderZuid, k(Kleur.Ruiten, Rang.Twee)],
        east: [
          k(Kleur.Schoppen, Rang.Heer),
          k(Kleur.Schoppen, Rang.Tien),
          k(Kleur.Schoppen, Rang.Zeven),
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Vrouw),
          k(Kleur.Harten, Rang.Boer),
          k(Kleur.Ruiten, Rang.Heer),
          k(Kleur.Ruiten, Rang.Vrouw),
          k(Kleur.Ruiten, Rang.Boer),
          k(Kleur.Klaveren, Rang.Heer),
          k(Kleur.Klaveren, Rang.Vrouw),
          k(Kleur.Klaveren, Rang.Boer),
          k(Kleur.Ruiten, Rang.Vijf),
        ],
        west: [
          k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Schoppen, Rang.Drie),
          k(Kleur.Harten, Rang.Tien),
          k(Kleur.Harten, Rang.Negen),
          k(Kleur.Harten, Rang.Acht),
          k(Kleur.Harten, Rang.Vier),
          k(Kleur.Harten, Rang.Drie),
          k(Kleur.Ruiten, Rang.Tien),
          k(Kleur.Ruiten, Rang.Zes),
          k(Kleur.Klaveren, Rang.Tien),
          k(Kleur.Klaveren, Rang.Negen),
          k(Kleur.Klaveren, Rang.Zeven),
          k(Kleur.Klaveren, Rang.Drie),
        ],
      };

      const slag1 = {
        winnaar: 'north' as const,
        winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
        voorgespeeldeKleur: Kleur.Ruiten,
        troef: Kleur.Schoppen,
        uitkomer: 'west' as const,
        kaarten: [
          { speler: 'west' as const, kaart: k(Kleur.Ruiten, Rang.Zes) },
          { speler: 'north' as const, kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'east' as const, kaart: k(Kleur.Ruiten, Rang.Vijf) },
          { speler: 'south' as const, kaart: k(Kleur.Ruiten, Rang.Twee) },
        ],
      };

      const leiderRobot = new RobotSpeler('bot-zuid', 'Robot Zuid', 'south', {
        hand: deal.south,
        troef: Kleur.Schoppen,
      });

      const basisPlan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
        },
        leiderHand: leiderZuid,
        dummyHand: dummyNoord,
        dummyPositie: 'north',
        gespeeldeSlagen: [slag1],
      });

      // Zelfs zonder expliciete context.hand (alleen context.dummy) mag leiderRobot nooit uit eigen hand kiezen!
      const gekozen = await leiderRobot.kiesSpeelKaart([], dummyNoord, {
        positie: 'north',
        dummy: dummyNoord,
        dummyPositie: 'north',
        leiderPositie: 'south',
        deal,
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [slag1],
        planVanAanpak: { ...basisPlan, troefTrekkenNodig: false },
      });

      expect(dummyNoord).toContainEqual(gekozen);
      expect(gekozen).toEqual(k(Kleur.Harten, Rang.Twee));
      expect(leiderRobot.getLaatsteSpeelTrace()?.matchedRuleId).toBe('DEC_FINESSE');
      expect(leiderRobot.getLaatsteSpeelTrace()?.context.seat).toBe('N');
      expect(leiderRobot.getLaatsteSpeelTrace()?.context.role).toBe('DUMMY');
      expect(leiderRobot.getLaatsteSpeelTrace()?.context.dutchRole).toBe('dummy');
    });
  });

  describe('3. Vangnetten: MensSpeler, expliciete kiesKaart-override & losse dummy-unit-calls', () => {
    it('delegeert NIET wanneer de leider een MensSpeler is', async () => {
      const pbn = `[Board "1"]
[Dealer "S"]
[Vulnerable "None"]
[Deal "N:Q74.A63.K952.842 985.T84.QT84.K73 AKJ62.KQ2.A73.A6 T3.J975.J6.QJT95"]`;
      const [spel] = laadPbnBenchmarkSpellen(pbn);

      const mensZuid = new MensSpeler('mens-s', 'Jij (Zuid)', 'south');
      const dummyNoordRobot = new RobotSpeler('bot-n', 'Bot Noord', 'north', {
        hand: [...spel.deal.north],
        thinkingDelayMs: 0,
      });
      const dummySpy = vi.spyOn(dummyNoordRobot, 'kiesSpeelKaart');

      const tafel = new GameTable({
        spelers: {
          north: dummyNoordRobot,
          east: new RobotSpeler('bot-e', 'Bot Oost', 'east', {
            hand: [...spel.deal.east],
            thinkingDelayMs: 0,
          }),
          south: mensZuid,
          west: new RobotSpeler('bot-w', 'Bot West', 'west', {
            hand: [...spel.deal.west],
            thinkingDelayMs: 0,
          }),
        },
        dealer: 'south',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      // Stel een vast contract in met Zuid (mens) als leider en Noord (robot) als dummy
      tafel.contract = {
        bod: { bieder: 'south', niveau: 4, kleur: 'spades' },
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
        level: 4,
        suit: 'spades',
      };
      tafel.leider = 'south';
      tafel.dummy = 'north';

      // Auto-resolve elke beurt van MensSpeler met eerste legale kaart
      const mensSpeelSpy = vi
        .spyOn(mensZuid, 'kiesSpeelKaart')
        .mockImplementation((_slag, legale) => Promise.resolve(legale[0]));

      await tafel.speelSpelfase();

      // MensSpeler speelde precies 13 eigen slagen en dummyNoordRobot werd NIET naar mensZuid gedelegeerd
      expect(mensSpeelSpy).toHaveBeenCalledTimes(13);
      expect(dummySpy).toHaveBeenCalledTimes(13);
    });

    it('delegeert NIET wanneer de dummy-robot een expliciete test-override kiesKaart heeft', async () => {
      const pbn = `[Board "1"]
[Dealer "S"]
[Vulnerable "None"]
[Deal "N:Q74.A63.K952.842 985.T84.QT84.K73 AKJ62.KQ2.A73.A6 T3.J975.J6.QJT95"]`;
      const [spel] = laadPbnBenchmarkSpellen(pbn);

      const overrideFn = vi.fn((_slag: readonly Kaart[], legale: readonly Kaart[]) => legale[0]);
      const dummyNoord = new RobotSpeler('bot-n', 'Bot Noord', 'north', {
        hand: [...spel.deal.north],
        thinkingDelayMs: 0,
        kiesKaart: overrideFn,
      });
      const leiderZuid = new RobotSpeler('bot-s', 'Bot Zuid', 'south', {
        hand: [...spel.deal.south],
        thinkingDelayMs: 0,
      });
      const leiderSpy = vi.spyOn(leiderZuid, 'kiesSpeelKaart');

      const tafel = new GameTable({
        spelers: {
          north: dummyNoord,
          east: new RobotSpeler('bot-e', 'Bot Oost', 'east', {
            hand: [...spel.deal.east],
            thinkingDelayMs: 0,
          }),
          south: leiderZuid,
          west: new RobotSpeler('bot-w', 'Bot West', 'west', {
            hand: [...spel.deal.west],
            thinkingDelayMs: 0,
          }),
        },
        dealer: 'south',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      tafel.contract = {
        bod: { bieder: 'south', niveau: 4, kleur: 'spades' },
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
        level: 4,
        suit: 'spades',
      };
      tafel.leider = 'south';
      tafel.dummy = 'north';

      await tafel.speelSpelfase();

      // Expliciete dummy-override blijft 13x aangeroepen; leider-robot draait alleen de 13 eigen beurten
      expect(overrideFn).toHaveBeenCalledTimes(13);
      expect(leiderSpy).toHaveBeenCalledTimes(13);
    });
  });
});
