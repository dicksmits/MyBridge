import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import {
  bepaalBiedContext,
  bepaalBieding,
  setPaarBiedSystemen,
} from '../src/engine/biddingEngine';
import { bepaalVastgesteldeTroef } from '../src/engine/jsonBiddingEngine';
import { kiesBiedingMetTrace } from '../src/engine/bridge/tracing';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { evalueerSpeelKaartMetTrace } from '../src/engine/ai/playPipeline';
import { berekenAnalyseDdsSlagenStatus } from '../src/engine/ddsCardEvaluation';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const BORD_18_PBN = `[Board "18"]
[Dealer "E"]
[Vulnerable "None"]
[Deal "N:QT8.65.J964.K765 6.AT8742.AKQ7.83 KJ93.3.T85.QJT94 A7542.KQJ9.32.A2"]`;

function maakSpelers(deal: Deal): Record<Speler, RobotSpeler> {
  return {
    north: new RobotSpeler('bot-n', 'Bot Noord', 'north', { hand: [...deal.north], thinkingDelayMs: 0 }),
    east: new RobotSpeler('bot-e', 'Bot Oost', 'east', { hand: [...deal.east], thinkingDelayMs: 0 }),
    south: new RobotSpeler('bot-s', 'Bot Zuid', 'south', { hand: [...deal.south], thinkingDelayMs: 0 }),
    west: new RobotSpeler('bot-w', 'Bot West', 'west', { hand: [...deal.west], thinkingDelayMs: 0 }),
  };
}

describe('Sessie 333 — Jacoby 2SA-korttevervolg & dunne/ongelijke troeffit (Bord #18)', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Bieden — Jacoby 2SA-korttevervolg & bescherming forcing-vangnet', () => {
    it('eindigt op Bord #18 (1♥ – 2SA – 3♠) in een ♥-contract (nooit 4♠) over meerdere biedsystemen', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_18_PBN);
      const systemen = [
        'nbb-standaard-hoog-clubspelers',
        'nbb-biedermeijer-groen',
        'acol-standaard',
      ] as const;

      for (const sysId of systemen) {
        setPaarBiedSystemen({ systeemIdNZ: sysId, systeemIdOW: sysId });
        const tafel = new GameTable({
          spelers: maakSpelers(spel.deal),
          dealer: 'east',
          vulnerability: 'None',
          deal: spel.deal,
          systeemIdNZ: sysId,
          systeemIdOW: sysId,
        });

        const resultaat = await tafel.speelVolledigSpel();
        expect(resultaat.contract, `Systeem ${sysId} moet een contract bereiken`).not.toBeNull();
        expect(resultaat.contract!.suit, `Systeem ${sysId} mag geen ♠-contract spelen`).toBe('hearts');
        expect(resultaat.contract!.level, `Systeem ${sysId} moet minstens manche (4♥+) bereiken`).toBeGreaterThanOrEqual(4);
      }
    });

    it('zwaait na 1♥ – 2SA – 3♠ zonder sleminteresse (met verspilde ♠H/♠V) veilig af naar 4♥ i.p.v. 4♠', () => {
      const zwakkeWestMet5Schoppen: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const historie: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      const ctx = bepaalBiedContext(historie, { speler: 'west', dealer: 'east' });
      const { bid } = kiesBiedingMetTrace(zwakkeWestMet5Schoppen, ctx);

      expect(bid.type).toBe(BodType.Bod);
      expect(bid.niveau).toBe(4);
      expect(bid.kleur).toBe(BiedKleur.Harten);
    });

    it('herkent na 1♠ – 2SA – 3♥ (singleton ♥) dat ♠ de troefkleur blijft en steunt nooit naar 4♥', () => {
      const antwoorderMet5HartenEn4Schoppen: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const historie: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      const ctx = bepaalBiedContext(historie, { speler: 'west', dealer: 'east' });
      expect(bepaalVastgesteldeTroef(ctx)).toBe(Kleur.Schoppen);

      const { bid } = kiesBiedingMetTrace(antwoorderMet5HartenEn4Schoppen, ctx);
      expect(bid.type).toBe(BodType.Bod);
      expect(bid.niveau).toBe(4);
      expect(bid.kleur).toBe(BiedKleur.Schoppen);
    });

    it('beschermt forcing-vangnet tegen steunen van een Jacoby-korttebod wanneer vervolgregels ontbreken', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_18_PBN);
      const basis = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === 'nbb-standaard-hoog-clubspelers'
      )!;
      const zonderVervolg = {
        ...basis,
        actieveFamilies: {
          ...basis.actieveFamilies,
          rkcb: false,
        },
        disabledRuleIds: [
          ...(basis.disabledRuleIds ?? []),
          'jacoby-resp-4h-signoff',
          'jacoby-resp-4s-signoff',
          'jacoby-resp-4sa-rkcb-1h',
          'jacoby-resp-4sa-rkcb-1s',
        ],
      };

      const historie: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
      ];
      const ctx = bepaalBiedContext(historie, { speler: 'west', dealer: 'east' });
      const { bod } = bepaalBieding(spel.deal.west, ctx, zonderVervolg);

      expect(bod.type).toBe(BodType.Bod);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.niveau).toBe(4);
    });
  });

  describe('B. Afspel — PlanVanAanpak & DEC_DRAW_TRUMPS bij dunne/ongelijke troeffit', () => {
    it('zet troefTrekkenNodig=false op Bord #18 in 4♠ (5-1 fit tegen 7 vijandelijke troeven) en kiest een nevenkleur in slag 2 zonder DDS-verlies', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_18_PBN);
      const rm = (hand: Kaart[], kaart: Kaart) =>
        hand.filter((c) => !(c.kleur === kaart.kleur && c.rang === kaart.rang));

      // Slag 1: Zuid ♣V, West ♣A, Noord ♣7, Oost ♣3 -> West aan slag
      const slag1 = {
        winnaar: 'west' as const,
        winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
        voorgespeeldeKleur: Kleur.Klaveren,
        troef: Kleur.Schoppen,
        uitkomer: 'south' as const,
        kaarten: [
          { speler: 'south' as const, kaart: k(Kleur.Klaveren, Rang.Vrouw) },
          { speler: 'west' as const, kaart: k(Kleur.Klaveren, Rang.Aas) },
          { speler: 'north' as const, kaart: k(Kleur.Klaveren, Rang.Zeven) },
          { speler: 'east' as const, kaart: k(Kleur.Klaveren, Rang.Drie) },
        ],
      };

      const oostRest = rm(spel.deal.east, k(Kleur.Klaveren, Rang.Drie));
      const westRest = rm(spel.deal.west, k(Kleur.Klaveren, Rang.Aas));
      const noordRest = rm(spel.deal.north, k(Kleur.Klaveren, Rang.Zeven));
      const zuidRest = rm(spel.deal.south, k(Kleur.Klaveren, Rang.Vrouw));

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'east',
        },
        leiderHand: oostRest,
        dummyHand: westRest,
        dummyPositie: 'west',
        gespeeldeSlagen: [slag1],
      });

      expect(plan.troefTrekkenNodig).toBe(false);
      expect(plan.primaireKleur).toBe(Kleur.Harten);

      // Slag 2 kaart 1: West (dummy, onder regie van leider Oost) mag NIET ♠A kaaltrekken
      const { kaart: gekozen, trace } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: westRest,
        positie: 'west',
        hand: westRest,
        dummy: westRest,
        dummyPositie: 'west',
        leiderPositie: 'east',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [slag1],
        planVanAanpak: plan,
      });

      expect(gekozen.kleur).toBe(Kleur.Harten);
      expect(trace.matchedRuleId).not.toBe('DEC_DRAW_TRUMPS');

      // Zelfs met een expliciet afgedwongen troefTrekkenNodig=true moet de heuristiek-rem ♠A tegenhouden
      const { kaart: gekozenMetForce } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: westRest,
        positie: 'west',
        hand: westRest,
        dummy: westRest,
        dummyPositie: 'west',
        leiderPositie: 'east',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 2,
        gespeeldeSlagen: [slag1],
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
      });
      expect(gekozenMetForce.kleur).not.toBe(Kleur.Schoppen);

      // Verifieer dat het DDS-potentieel na de gekozen ♥-kaart in slag 2 niet daalt (0 slagverlies)
      const statusVoorSlag2 = berekenAnalyseDdsSlagenStatus({
        actieveDeal: spel.deal,
        displayDeal: { north: noordRest, east: oostRest, south: zuidRest, west: westRest },
        troef: Kleur.Schoppen,
        declarer: 'east',
        contractLevel: 4,
        reedsBehaaldLeider: 1,
        reedsBehaaldVerdediging: 0,
        currentTrickCards: [],
        spelerAanZet: 'west',
      });
      const statusNaGekozenKaart = berekenAnalyseDdsSlagenStatus({
        actieveDeal: spel.deal,
        displayDeal: {
          north: noordRest,
          east: oostRest,
          south: zuidRest,
          west: rm(westRest, gekozen),
        },
        troef: Kleur.Schoppen,
        declarer: 'east',
        contractLevel: 4,
        reedsBehaaldLeider: 1,
        reedsBehaaldVerdediging: 0,
        currentTrickCards: [{ speler: 'west', kaart: gekozen }],
        spelerAanZet: 'north',
      });
      expect(statusNaGekozenKaart.totaalVerwachtLeider).toBe(statusVoorSlag2.totaalVerwachtLeider);
    });

    it('behoudt troefTrekkenNodig=true op een reguliere 8-kaart troeffit (geen regressie)', async () => {
      const leiderHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const dummyHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'south',
        },
        leiderHand,
        dummyHand,
        dummyPositie: 'north',
        gespeeldeSlagen: [],
      });

      expect(plan.troefTrekkenNodig).toBe(true);
    });
  });
});
