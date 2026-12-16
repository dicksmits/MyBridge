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
import { evalueerMetPimc } from '../src/engine/ai/ddsStrategy';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import { GameTable, type SlagVoltooid } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const BORD_16_DB3_PBN = `[Board "16"]
[Dealer "W"]
[Vulnerable "None"]
[Deal "N:843.KT97.T974.K9 JT7.Q.AJ.AJ87432 92.432.K8532.QT5 AKQ65.AJ865.Q6.6"]`;

function bouwBord16Slag1Tm4(): GespeeldeSlagInfo[] {
  return [
    {
      winnaar: 'south',
      winnendeKaart: k(Kleur.Ruiten, Rang.Heer),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'north',
      kaarten: [
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Tien) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Boer) },
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Heer) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Zes) },
      ],
    },
    {
      winnaar: 'east',
      winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
      voorgespeeldeKleur: Kleur.Ruiten,
      uitkomer: 'south',
      kaarten: [
        { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Acht) },
        { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vrouw) },
        { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Vier) },
        { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
      ],
    },
    {
      winnaar: 'east',
      winnendeKaart: k(Kleur.Schoppen, Rang.Boer),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'east',
      kaarten: [
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Boer) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Twee) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Drie) },
      ],
    },
    {
      winnaar: 'west',
      winnendeKaart: k(Kleur.Schoppen, Rang.Vrouw),
      voorgespeeldeKleur: Kleur.Schoppen,
      uitkomer: 'east',
      kaarten: [
        { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Tien) },
        { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Negen) },
        { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
        { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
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

describe('Sessie 336 — Middenspel-heuristiek, gericht PIMC-budget & Slag-4 DDS (db3 Bord #16)', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. Veilige strip-check & nevenkleurvrijmaking in playPipeline.ts', () => {
    it('slaat in db3 Bord #16 Slag 5 dummy singleton ♥Q NIET dood onder ♥A en behoudt exact 10 DDS-slagen (4♠ C)', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_16_DB3_PBN);
      const slagen1Tm4 = bouwBord16Slag1Tm4();
      const noordRest = resterendeHand(spel.deal.north, slagen1Tm4, 'north');
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm4, 'east');
      const zuidRest = resterendeHand(spel.deal.south, slagen1Tm4, 'south');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm4, 'west');

      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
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
        huidigeSlag: [],
        legaleKaarten: westRest,
        positie: 'west',
        hand: westRest,
        dummy: oostRest,
        dummyPositie: 'east',
        leiderPositie: 'west',
        deal: spel.deal,
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
        planVanAanpak: plan,
      });

      // ♥A crasht dummy's singleton ♥Q en laat 4♠ zakken van 10 -> 9 slagen
      expect(gekozen).not.toEqual(k(Kleur.Harten, Rang.Aas));

      const remDeal: Deal = {
        north: noordRest,
        east: oostRest,
        south: zuidRest,
        west: westRest.filter(
          (c) => !(c.kleur === gekozen.kleur && c.rang === gekozen.rang)
        ),
      };
      const ddsNa = berekenExactePartieleDds({
        deal: remDeal,
        troef: Kleur.Schoppen,
        aanZet: 'north',
        huidigeSlag: [{ speler: 'west', kaart: gekozen }],
        maxNodes: 2_500_000,
      });

      expect(ddsNa).not.toBeNull();
      // 3 reeds behaalde OW-slagen + 7 resterend = 10 slagen (contract behouden!)
      expect(3 + (ddsNa?.ewSlagen ?? 0)).toBe(10);
    });

    it('behoudt legitieme strip-cash met ♥A wanneer dummy slechts een lage singleton ♥2 heeft en geen lange nevenkleur wacht', async () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const slagen1Tm4 = bouwBord16Slag1Tm4();
      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'west',
        },
        leiderHand: westHand,
        dummyHand: oostHand,
        dummyPositie: 'east',
        gespeeldeSlagen: slagen1Tm4,
      });

      const { kaart: gekozen } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [],
        legaleKaarten: westHand,
        positie: 'west',
        hand: westHand,
        dummy: oostHand,
        dummyPositie: 'east',
        leiderPositie: 'west',
        troef: Kleur.Schoppen,
        contract: '4♠',
        trickNumber: 5,
        gespeeldeSlagen: slagen1Tm4,
        planVanAanpak: plan,
      });

      expect(gekozen).toEqual(k(Kleur.Harten, Rang.Aas));
    });

    it('haalt in het volledige 4-bots spel op db3 Bord #16 in 4♠ minstens 10 slagen zonder een -3 terugval in Slag 5', async () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_16_DB3_PBN);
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
        dealer: 'west',
        vulnerability: 'None',
        deal: spel.deal,
        systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
        systeemIdOW: 'nbb-standaard-hoog-clubspelers',
      });

      const res = await tafel.speelVolledigSpel();
      expect([4, 6]).toContain(res.contract?.level);
      expect(res.contract?.suit).toBe('spades');
      expect(res.contract?.declarer).toBe('west');
      expect(res.slagenEw).toBeGreaterThanOrEqual(10);

      const analyse = analyseerSlagPotentieel(
        spel.deal,
        res.contract!,
        res.slagen,
        12
      );
      expect(analyse.stappen[4].potentieelNa).toBeGreaterThanOrEqual(10);
      expect(analyse.stappen[4].delta).toBeGreaterThanOrEqual(-1);
    });
  });

  describe('B. Gericht & begrensd PIMC-budget (ddsStrategy.ts)', () => {
    it('lost op db3 Bord #16 Slag 5 met begrensd vervolgbudget daadwerkelijk werelden op (geen lege 0.00-uitkomst)', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_16_DB3_PBN);
      const slagen1Tm4 = bouwBord16Slag1Tm4();
      const oostRest = resterendeHand(spel.deal.east, slagen1Tm4, 'east');
      const westRest = resterendeHand(spel.deal.west, slagen1Tm4, 'west');

      const pimc = evalueerMetPimc(
        {
          huidigeSlag: [],
          legaleKaarten: westRest,
          positie: 'west',
          hand: westRest,
          dummy: oostRest,
          dummyPositie: 'east',
          leiderPositie: 'west',
          troef: Kleur.Schoppen,
          contract: '4♠',
          trickNumber: 5,
          gespeeldeSlagen: slagen1Tm4,
        },
        {
          aantalWerelden: 8,
          maxTijdMs: 120,
          scoreVorm: 'imp',
          seed: 336,
        }
      );

      expect(pimc.aantalWerelden).toBeGreaterThanOrEqual(1);
      const maxVerwacht = Math.max(
        ...pimc.kandidaten.map((c) => c.verwachteSlagen)
      );
      expect(maxVerwacht).toBeGreaterThan(0);
      // Singleton ♣6 moet ook echt geëvalueerd zijn (niet door compressie op 0 gegooid)
      const klaverenZes = pimc.kandidaten.find(
        (c) => c.kaart.kleur === Kleur.Klaveren && c.kaart.rang === Rang.Zes
      );
      expect(klaverenZes?.verwachteSlagen ?? 0).toBeGreaterThan(0);
      expect(pimc.duurMs).toBeLessThan(1000);
    });
  });

  describe('C. Slag-4 DDS-herberekening / vervolgbudget (fullGameBenchmark.ts)', () => {
    it('lost Slag 4 van db3 Bord #16 (1.23M nodes) op naar 10 i.p.v. bevroren op 12, zodat Slag 5 exact delta -1 krijgt', () => {
      const [spel] = laadPbnBenchmarkSpellen(BORD_16_DB3_PBN);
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

      const slagen: SlagVoltooid[] = [
        ...bouwBord16Slag1Tm4().map((s) => maakSlag(s.kaarten!, s.winnaar)),
        // Slag 5 (oude fout: W:♥A crasht E:♥Q -> DDS 10 -> 9)
        maakSlag(
          [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Zeven) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Vrouw) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Twee) },
          ],
          'west'
        ),
        // Slag 6 (W:♥5 ingetroefd met E:♠7 -> DDS blijft 9 -> 9)
        maakSlag(
          [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Negen) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Vier) },
          ],
          'east'
        ),
      ];

      const contract: FinalContract = {
        bod: { bieder: 'west', niveau: 4, kleur: 'spades' },
        level: 4,
        suit: 'spades',
        declarer: 'west',
        isDouble: false,
        isRedouble: false,
      };

      const analyse = analyseerSlagPotentieel(spel.deal, contract, slagen, 12);

      // Slag 4 moet zijn opgelost naar 10 (niet bevroren op 12)
      expect(analyse.stappen[3].slagNummer).toBe(4);
      expect(analyse.stappen[3].potentieelNa).toBe(10);
      // Slag 5 toont daardoor exact het eigen verlies: 10 -> 9 (delta -1) i.p.v. opgeblazen -3
      expect(analyse.stappen[4].slagNummer).toBe(5);
      expect(analyse.stappen[4].potentieelVoor).toBe(10);
      expect(analyse.stappen[4].potentieelNa).toBe(9);
      expect(analyse.stappen[4].delta).toBe(-1);
    });
  });
});
