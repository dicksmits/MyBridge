import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import type { FinalContract } from '../src/types/bidding';
import { setPaarBiedSystemen } from '../src/engine/biddingEngine';
import {
  analyseerSlagPotentieel,
  laadPbnBenchmarkSpellen,
} from '../src/engine/fullGameBenchmark';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import {
  evalueerSpeelKaartMetTrace,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import {
  evalueerMetPimc,
  genereerConsistenteWerelden,
} from '../src/engine/ai/ddsStrategy';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { GameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const BORD_11_DB2_PBN = `[Board "11"]
[Dealer "E"]
[Vulnerable "None"]
[Deal "N:J74.94.Q852.KQJ7 962.AK86.A74.964 T53.T.JT3.AT8532 AKQ8.QJ7532.K96."]`;

function bouwBord11Slagen1Tm7(): GespeeldeSlagInfo[] {
  return [
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Schoppen, Rang.Acht),
      voorgespeeldeKleur: Kleur.Klaveren,
      uitkomer: 'north',
      kaarten: [
        { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Heer) },
        { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vier) },
        { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Tien) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Acht) },
      ],
    },
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'west',
      kaarten: [
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Aas) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Twee) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
      ],
    },
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'west',
      kaarten: [
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Heer) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Zeven) },
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zes) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Vijf) },
      ],
    },
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Ruiten, Rang.Tien),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'west',
      kaarten: [
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Tien) },
      ],
    },
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Klaveren,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
        { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zeven) },
        { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Zes) },
      ],
    },
    {
      winnaar: 'east',
      winnendeKaart: k(Kleur.Harten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Harten,
      uitkomer: 'west',
      kaarten: [
        { speler: 'west', kaart: k(Kleur.Harten, Rang.Twee) },
        { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
        { speler: 'east', kaart: k(Kleur.Harten, Rang.Aas) },
        { speler: 'south', kaart: k(Kleur.Harten, Rang.Tien) },
      ],
    },
    {
      winnaar: 'east',
      winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'east',
      kaarten: [
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Drie) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vijf) },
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

describe('Sessie 337 — Troefcontrole, 3e-hand-dekking, renonce-check & Slag-6 DDS (db2 Bord #11)', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Troefbehoud bij zij-uitkomsten (DEF_RUFF_OR_OVERRUFF)', () => {
    it('levert op db2 Bord #11 Slag 5 (Z:♣2) de laatste eigen troef ♠V NIET in tegenover twee vijandelijke troeven en behoudt exact 10 DDS-slagen', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
      const slagen1Tm4 = bouwBord11Slagen1Tm7().slice(0, 4);
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm4, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm4, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm4, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm4, 'west');

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'west',
        },
        leiderHand: westRest,
        dummyHand: oostRest,
        dummyPositie: 'east',
        gespeeldeSlagen: slagen1Tm4,
      });

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [k(Kleur.Klaveren, Rang.Twee)],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
        ],
        legaleKaarten: westRest,
        positie: 'west',
        hand: westRest,
        dummy: oostRest,
        dummyPositie: 'east',
        leiderPositie: 'west',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '6♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
        planVanAanpak: plan,
      });

      // West mag zijn laatste troef ♠V NIET inleveren op ♣2 terwijl NZ nog ♠B en ♠10 hebben
      expect(gekozen).not.toEqual(k(Kleur.Schoppen, Rang.Vrouw));

      const remDeal: Deal = {
        north: noordRest,
        east: oostRest,
        south: zuidRest.filter(
          (c) => !(c.kleur === Kleur.Klaveren && c.rang === Rang.Twee)
        ),
        west: westRest.filter(
          (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
        ),
      };
      const ddsNa = berekenExactePartieleDds({
        deal: remDeal,
        troef: Kleur.Schoppen,
        aanZet: 'north',
        huidigeSlag: [
          { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Twee) },
          { speler: 'west', kaart: gekozen },
        ],
        maxNodes: 4_000_000,
      });

      expect(ddsNa).not.toBeNull();
      // 3 reeds behaalde OW-slagen + 7 resterend = 10 slagen (geen -3 val naar 7)
      expect(3 + (ddsNa?.ewSlagen ?? 0)).toBe(10);
    });
  });

  describe('B. 3e-hand-dekking (DEF_THIRD_HAND_ECONOMICAL) & renonce-check (DEC_CASH_WINNING_HONORS)', () => {
    it('speelt op db2 Bord #11 Slag 4 (W:♦9, N:♦2) in 3e hand (Oost ♦A74) ♦A i.p.v. te duiken met ♦4 en behoudt exact 12 DDS-slagen', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
      const slagen1Tm3 = bouwBord11Slagen1Tm7().slice(0, 3);
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm3, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm3, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm3, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm3, 'west');

      const westNaLead = westRest.filter(
        (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Negen)
      );
      const noordNaBij = noordRest.filter(
        (c) => !(c.kleur === Kleur.Ruiten && c.rang === Rang.Twee)
      );
      const oostLegale = oostRest.filter((c) => c.kleur === Kleur.Ruiten);

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Negen),
          k(Kleur.Ruiten, Rang.Twee),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
        ],
        legaleKaarten: oostLegale,
        positie: 'east',
        hand: oostRest,
        dummy: oostRest,
        dummyPositie: 'east',
        leiderPositie: 'west',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '6♠',
        trickNumber: 4,
        gespeeldeSlagen: slagen1Tm3,
      });

      expect(gekozen).toEqual(k(Kleur.Ruiten, Rang.Aas));

      const remDeal: Deal = {
        north: noordNaBij,
        east: oostRest.filter(
          (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
        ),
        south: zuidRest,
        west: westNaLead,
      };
      const ddsNa = berekenExactePartieleDds({
        deal: remDeal,
        troef: Kleur.Schoppen,
        aanZet: 'south',
        huidigeSlag: [
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
          { speler: 'east', kaart: gekozen },
        ],
        maxNodes: 4_000_000,
      });

      expect(ddsNa).not.toBeNull();
      expect(3 + (ddsNa?.ewSlagen ?? 0)).toBe(12);
    });

    it('casht op db2 Bord #11 Slag 8 (Oost aan zet) ♥H NIET blind met DEC_CASH_WINNING_HONORS in een gegarandeerde tegenstander-renonce met vijandelijke troeven', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
      const slagen1Tm7 = bouwBord11Slagen1Tm7();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm7, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm7, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm7, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm7, 'west');

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'west',
        },
        leiderHand: westRest,
        dummyHand: oostRest,
        dummyPositie: 'east',
        gespeeldeSlagen: slagen1Tm7,
      });

      const { kaart: gekozen, trace } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        legaleKaarten: oostRest,
        positie: 'east',
        hand: oostRest,
        dummy: oostRest,
        dummyPositie: 'east',
        leiderPositie: 'west',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '6♠',
        trickNumber: 8,
        gespeeldeSlagen: slagen1Tm7,
        planVanAanpak: plan,
      });

      // Slechts 1 harten over bij NZ + 2 vijandelijke troeven -> ♥H loopt recht op een introef (7 -> 6)
      expect(gekozen.kleur).not.toBe(Kleur.Harten);
      expect(trace.matchedRuleId).not.toBe('DEC_CASH_WINNING_HONORS');

      const remDeal: Deal = {
        north: noordRest,
        east: oostRest.filter(
          (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
        ),
        south: zuidRest,
        west: westRest,
      };
      const ddsNa = berekenExactePartieleDds({
        deal: remDeal,
        troef: Kleur.Schoppen,
        aanZet: 'south',
        huidigeSlag: [{ speler: 'east', kaart: gekozen }],
        maxNodes: 2_000_000,
      });

      expect(ddsNa).not.toBeNull();
      // 6 reeds behaalde OW-slagen + 1 resterend = 7 slagen behouden
      expect(6 + (ddsNa?.ewSlagen ?? 0)).toBe(7);
    });

    it('haalt in het volledige 4-bots spel op db2 Bord #11 in 6♠ minstens 10 slagen zonder een -5 terugval op Slag 7', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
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
        dealer: 'east',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      const res = await tafel.speelVolledigSpel();
      expect(res.contract?.level).toBe(6);
      expect(res.contract?.suit).toBe('spades');
      expect(res.contract?.declarer).toBe('west');
      expect(res.slagenEw).toBeGreaterThanOrEqual(10);

      const analyse = analyseerSlagPotentieel(
        spel.deal,
        res.contract!,
        res.slagen,
        12
      );
      expect(analyse.stappen[6].delta).toBeGreaterThanOrEqual(-1);
    }, 15_000);

    it('kent op een dummybeurt met gekopieerde context.dummy ook de leiderhand in PIMC (Slag 5 van db2 Bord #11)', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
      const slagen1Tm4: GespeeldeSlagInfo[] = [
        ...bouwBord11Slagen1Tm7().slice(0, 3),
        {
          winnaar: 'east',
          winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Ruiten,
          uitkomer: 'west',
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Negen) },
            { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Twee) },
            { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Drie) },
          ],
        },
      ];

      const dummyRest: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
      ];

      // Simuleer exact het GameTable-patroon: hand=[...dummy] en dummy=[...dummy] als aparte kopieën
      const dummyContext = {
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        legaleKaarten: [...dummyRest],
        hand: [...dummyRest],
        dummy: [...dummyRest],
        deal: spel.deal,
        troef: Kleur.Schoppen,
        positie: 'east' as const,
        dummyPositie: 'east' as const,
        leiderPositie: 'west' as const,
        contract: '6♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
      };

      const verwachteWestHand = resterendeHand(spel.deal.west, slagen1Tm4, 'west')
        .map((c) => `${c.kleur}:${c.rang}`)
        .sort();
      const werelden = genereerConsistenteWerelden(dummyContext, {
        aantalWerelden: 6,
        seed: 335,
      });
      expect(werelden.length).toBe(6);
      for (const wereld of werelden) {
        const westKaarten = wereld.west
          .map((c) => `${c.kleur}:${c.rang}`)
          .sort();
        expect(westKaarten).toEqual(verwachteWestHand);
      }

      const pimc = evalueerMetPimc(dummyContext, {
        scoreVorm: 'imp',
        aantalWerelden: 6,
        seed: 335,
      });

      const s9 = pimc.kandidaten.find(
        (c) => c.kaart.kleur === Kleur.Schoppen && c.kaart.rang === Rang.Negen
      );
      const c9 = pimc.kandidaten.find(
        (c) => c.kaart.kleur === Kleur.Klaveren && c.kaart.rang === Rang.Negen
      );
      expect(pimc.aantalWerelden).toBeGreaterThanOrEqual(3);
      expect(s9).toBeDefined();
      expect(c9).toBeDefined();
      // Met Wests bekende leiderhand (♠Q + ♥QJ7532) scoort ♠9 >= 6.0 (i.p.v. 4.33 zonder leiderhand)
      // en blijft ♣9 onder de middenspel-override-drempel (+0.65) t.o.v. ♠9
      expect(s9!.verwachteSlagen).toBeGreaterThanOrEqual(6.0);
      expect(c9!.verwachteSlagen - s9!.verwachteSlagen).toBeLessThan(0.65);
    }, 15_000);
  });

  describe('C. Slag-6 DDS-nodebudget in analyseerSlagPotentieel (fullGameBenchmark.ts)', () => {
    it('lost Slag 6 van db2 Bord #11 exact op naar 7 (niet bevroren op 12), zodat Slag 4 (-2) en Slag 5 (-3) correct worden toegeschreven en Slag 7 delta 0 krijgt', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_11_DB2_PBN);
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
          troef: Kleur.Schoppen,
          winnaar,
          winnendeKaart,
          reden:
            winnendeKaart.kleur === Kleur.Schoppen &&
            voorgespeeldeKleur !== Kleur.Schoppen
              ? 'hoogste_troef'
              : 'hoogste_voorgespeelde_kleur',
        };
      };

      const slagen: SlagVoltooid[] = bouwBord11Slagen1Tm7().map((s) =>
        maakSlag(s.kaarten!, s.winnaar)
      );

      const contract: FinalContract = {
        bod: { bieder: 'west', niveau: 6, kleur: 'spades' },
        level: 6,
        suit: 'spades',
        declarer: 'west',
        isDouble: false,
        isRedouble: false,
      };

      const analyse = analyseerSlagPotentieel(spel.deal, contract, slagen, 12);

      // Slag 4: 12 -> 10 (delta -2)
      expect(analyse.stappen[3].slagNummer).toBe(4);
      expect(analyse.stappen[3].potentieelNa).toBe(10);
      expect(analyse.stappen[3].delta).toBe(-2);

      // Slag 5: 10 -> 7 (delta -3)
      expect(analyse.stappen[4].slagNummer).toBe(5);
      expect(analyse.stappen[4].potentieelNa).toBe(7);
      expect(analyse.stappen[4].delta).toBe(-3);

      // Slag 6: opgelost naar 7 (delta 0, niet bevroren op 12)
      expect(analyse.stappen[5].slagNummer).toBe(6);
      expect(analyse.stappen[5].potentieelNa).toBe(7);
      expect(analyse.stappen[5].delta).toBe(0);

      // Slag 7: exact 7 -> 7 (delta 0, geen kunstmatige -5)
      expect(analyse.stappen[6].slagNummer).toBe(7);
      expect(analyse.stappen[6].potentieelVoor).toBe(7);
      expect(analyse.stappen[6].potentieelNa).toBe(7);
      expect(analyse.stappen[6].delta).toBe(0);
    }, 15_000);
  });
});
