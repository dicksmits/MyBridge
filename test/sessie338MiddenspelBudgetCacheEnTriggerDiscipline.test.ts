import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { Kleur, Rang, type Kaart, type Speler } from '../src/types/cards';
import { setPaarBiedSystemen } from '../src/engine/biddingEngine';
import {
  analyseerSlagPotentieel,
  laadPbnBenchmarkSpellen,
} from '../src/engine/fullGameBenchmark';
import { evalueerSpeelKaartMetTrace } from '../src/engine/ai/playPipeline';
import {
  evalueerMetPimc,
  getPimcCacheStatistieken,
  wisPimcEvaluatieCache,
} from '../src/engine/ai/ddsStrategy';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  bepaalStandaardUitkomenEnSignaleren,
  bepaalStandaardUitkomsten,
} from '../src/engine/systemCardHelpers';
import { berekenDoubleDummySlagen } from '../src/engine/double-dummy';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 338 — Middenspel-budget, PIMC-cache, trigger-discipline & Slag-4–6 snelheid', () => {
  beforeEach(() => {
    setPaarBiedSystemen({
      systeemIdNZ: 'nbb-standaard-hoog-clubspelers',
      systeemIdOW: 'nbb-standaard-hoog-clubspelers',
    });
  });

  describe('A. PIMC-evaluatiecache (ddsStrategy.ts)', () => {
    it('hergebruikt het gecachte resultaat bij identieke publieke deelstanden en mist bij gewijzigde stand', () => {
      wisPimcEvaluatieCache();
      const voor = getPimcCacheStatistieken();
      expect(voor.hits).toBe(0);
      expect(voor.misses).toBe(0);

      const handZuid: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Klaveren, Rang.Tien),
      ];
      const dummyNoord: Kaart[] = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Vrouw),
      ];

      const ctx = {
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        legaleKaarten: [...handZuid],
        hand: [...handZuid],
        dummy: [...dummyNoord],
        troef: Kleur.Schoppen,
        positie: 'south' as const,
        dummyPositie: 'north' as const,
        leiderPositie: 'south' as const,
        contract: '4♠',
        trickNumber: 9,
        gespeeldeSlagen: [],
      };

      const res1 = evalueerMetPimc(ctx, {
        scoreVorm: 'imp',
        aantalWerelden: 6,
        seed: 338,
      });
      const na1 = getPimcCacheStatistieken();
      expect(na1.misses).toBe(1);
      expect(na1.hits).toBe(0);

      const res2 = evalueerMetPimc(ctx, {
        scoreVorm: 'imp',
        aantalWerelden: 6,
        seed: 338,
      });
      const na2 = getPimcCacheStatistieken();
      expect(na2.hits).toBe(1);
      expect(res2.aanbevolenKaart).toEqual(res1.aanbevolenKaart);
      expect(res2.kandidaten).toEqual(res1.kandidaten);

      // Gewijzigde stand (andere seed of andere kaart in slag) mag geen cache-hit geven
      evalueerMetPimc(
        {
          ...ctx,
          huidigeSlag: [k(Kleur.Klaveren, Rang.Twee)],
          huidigeSlagSpelers: [{ speler: 'west', kaart: k(Kleur.Klaveren, Rang.Twee) }],
          legaleKaarten: [k(Kleur.Klaveren, Rang.Tien)],
        },
        {
          scoreVorm: 'imp',
          aantalWerelden: 6,
          seed: 338,
        }
      );
      const na3 = getPimcCacheStatistieken();
      expect(na3.misses).toBe(2);
    });
  });

  describe('B. 3e-hand PIMC trigger-discipline & tenace-bescherming (playPipeline.ts)', () => {
    it('duikt op s325 Bord #19 Slag 7 (3SA, N:♥4, E:♥5) met ♥A-6 NIET met spotkaart ♥6 via 3e-hand PIMC maar wint met ♥A', async () => {
      // Exacte Slag-7 situatie uit s325 Bord #19 (3SA door Zuid)
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Vijf),
      ];
      const noordRest: Kaart[] = [
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const { kaart } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [
          k(Kleur.Harten, Rang.Vier),
          k(Kleur.Harten, Rang.Vijf),
        ],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
          { speler: 'east', kaart: k(Kleur.Harten, Rang.Vijf) },
        ],
        legaleKaarten: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Zes),
        ],
        hand: zuidHand,
        dummy: noordRest,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 7,
        gespeeldeSlagen: [
          {
            winnaar: 'south',
            winnendeKaart: k(Kleur.Harten, Rang.Heer),
            voorgespeeldeKleur: Kleur.Harten,
            uitkomer: 'west',
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Vrouw) },
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Negen) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Heer) },
            ],
          },
        ],
      });

      expect(kaart).toEqual(k(Kleur.Harten, Rang.Aas));
    });

    it('slaat in 3e hand bij een klassieke A-V-10 vork (♥H uitstaand) het Aas NIET op zonder duidelijk PIMC-voordeel', async () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const noordRest: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Heer), // Let op: overkant heeft geen ♥H; gebruik ♥8/♥6/♥4!
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
      ].filter((c) => !(c.kleur === Kleur.Harten && c.rang === Rang.Heer));

      const { kaart } = await evalueerSpeelKaartMetTrace({
        huidigeSlag: [
          k(Kleur.Harten, Rang.Drie),
          k(Kleur.Harten, Rang.Twee),
        ],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Harten, Rang.Drie) },
          { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
        ],
        legaleKaarten: [
          k(Kleur.Harten, Rang.Aas),
          k(Kleur.Harten, Rang.Vrouw),
          k(Kleur.Harten, Rang.Tien),
        ],
        hand: zuidHand,
        dummy: noordRest,
        troef: Kleur.Schoppen,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '1♠',
        trickNumber: 6,
        gespeeldeSlagen: [],
      });

      // Met ♥H uitstaand mag ♥A niet blind worden opgeslagen; snit met ♥V of ♥10
      expect(kaart.rang).not.toBe(Rang.Aas);
    });
  });

  describe('C. Slag-4–6 benchmark-snelheid zonder regressie op bord #35 (fullGameBenchmark.ts)', () => {
    it('rondt analyseerSlagPotentieel op het complexe s321 Bord #35 binnen 3 seconden af i.p.v. 30 seconden', async () => {
      const pbn = fs.readFileSync(
        path.resolve(process.cwd(), 'benchmarks/s321-500-afspelfouten-25.pbn'),
        'utf-8'
      );
      const spellen = laadPbnBenchmarkSpellen(pbn);
      const bord35 = spellen.find((s) => s.boardNumber === 35);
      expect(bord35).toBeDefined();

      const sys = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === 'nbb-standaard-hoog-clubspelers'
      )!;
      const leads = bepaalStandaardUitkomenEnSignaleren(sys);
      const uitkomsten = bepaalStandaardUitkomsten(sys);
      const dds = await berekenDoubleDummySlagen(bord35!.deal);

      const spelers: Record<Speler, RobotSpeler> = {
        north: new RobotSpeler('n', 'Noord', 'north', {
          hand: [...bord35!.deal.north],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        east: new RobotSpeler('e', 'Oost', 'east', {
          hand: [...bord35!.deal.east],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        south: new RobotSpeler('s', 'Zuid', 'south', {
          hand: [...bord35!.deal.south],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
        west: new RobotSpeler('w', 'West', 'west', {
          hand: [...bord35!.deal.west],
          thinkingDelayMs: 0,
          uitkomenEnSignaleren: leads,
          uitkomsten,
        }),
      };

      const tafel = new GameTable({
        spelers,
        dealer: bord35!.dealer,
        vulnerability: bord35!.vulnerability,
        deal: bord35!.deal,
        systeemIdNZ: sys.id,
        systeemIdOW: sys.id,
      });
      const res = await tafel.speelVolledigSpel();
      expect(res.contract).not.toBeNull();

      const suitKey =
        res.contract!.suit === 'notrump'
          ? 'sans_atout'
          : res.contract!.suit === 'spades'
            ? 'schoppen'
            : res.contract!.suit === 'hearts'
              ? 'harten'
              : res.contract!.suit === 'diamonds'
                ? 'ruiten'
                : 'klaveren';
      const initSl =
        (dds.slagen as unknown as Record<Speler, Record<string, number>>)[
          res.contract!.declarer
        ]?.[suitKey] ?? 7;

      const t0 = performance.now();
      const analyse = analyseerSlagPotentieel(
        bord35!.deal,
        res.contract!,
        res.slagen,
        initSl
      );
      const duurMs = performance.now() - t0;

      expect(analyse.stappen.length).toBe(13);
      expect(duurMs).toBeLessThan(3000);
    }, 35_000);
  });
});
