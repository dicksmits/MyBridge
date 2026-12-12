import { describe, it, expect, afterEach } from 'vitest';
import { performance } from 'node:perf_hooks';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  DEFAULT_BIDDING_SYSTEM_ID,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { getActiefJsonSysteem } from '../src/engine/biddingEngine';
import { userBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  evalueerSpeelKaartMetTrace,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { laadPbnBenchmarkSpellen } from '../src/engine/fullGameBenchmark';
import * as fs from 'node:fs';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const TEST_USER_SYS_ID = 's350-test-user-sys';

afterEach(() => {
  try {
    userBiddingSystemStore.verwijderGebruikersSysteem(TEST_USER_SYS_ID);
  } catch {
    // negeer als niet aanwezig
  }
});

describe('Sessie 350 — Herstel doorlooptijd & afspelbalans na S349', () => {
  describe('1. Doorlooptijd: systeem-validatiecache & veilige invalidatie', () => {
    it('resolveBiedSysteemRegels en getActiefJsonSysteem draaien 52× voor ingebouwd systeem ruim onder 25 ms', () => {
      const standaard = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === DEFAULT_BIDDING_SYSTEM_ID
      )!;
      const ctx = {
        systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
        systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
      };
      // Warm-up (1e aanroep vult cache)
      const eersteRes = resolveBiedSysteemRegels(standaard);
      const eersteActief = getActiefJsonSysteem('north', ctx);
      expect(eersteRes.validatie.isGeldig).toBe(true);
      expect(eersteActief.id).toBe(DEFAULT_BIDDING_SYSTEM_ID);

      // Neem de snelste van 3 metingen van 52× zonder expect()-overhead in de tijdslus,
      // zodat een tijdelijke OS-preemptie of GC-pauze tijdens parallelle npm test geen valse fail geeft,
      // terwijl een verbroken cache (~400+ ms per reeks) gegarandeerd faalt.
      let besteDuurMs = Number.POSITIVE_INFINITY;
      let alleCacheHits = true;
      for (let run = 0; run < 3; run++) {
        const t0 = performance.now();
        for (let i = 0; i < 52; i++) {
          const res = resolveBiedSysteemRegels(standaard);
          const actief = getActiefJsonSysteem('north', ctx);
          if (res !== eersteRes || actief !== eersteActief) {
            alleCacheHits = false;
          }
        }
        const duurMs = performance.now() - t0;
        if (duurMs < besteDuurMs) {
          besteDuurMs = duurMs;
        }
      }
      expect(alleCacheHits).toBe(true);
      expect(besteDuurMs).toBeLessThan(25);
    });

    it('invalideert gecachte gebruikerssystemen direct na wijziging via userBiddingSystemStore', () => {
      const kloon = userBiddingSystemStore.kloneBiedSysteem(
        DEFAULT_BIDDING_SYSTEM_ID,
        'S350 Test Systeem',
        { id: TEST_USER_SYS_ID }
      );
      const eerste = getActiefJsonSysteem('north', { systeemIdNZ: kloon.id });
      expect(eerste.naam).toBe('S350 Test Systeem');

      userBiddingSystemStore.slaGebruikersSysteemOp({
        ...kloon,
        naam: 'S350 Test Systeem Gewijzigd',
      });
      const tweede = getActiefJsonSysteem('north', { systeemIdNZ: kloon.id });
      expect(tweede.naam).toBe('S350 Test Systeem Gewijzigd');
    });

    it('slaBiedTraceOver en slaDdsTraceVerrijkingOver geven identiek bod en kaartspel als standaardmodus', async () => {
      const spellen = laadPbnBenchmarkSpellen(
        fs.readFileSync('benchmarks/referentieset.pbn', 'utf8')
      );
      const spel = spellen[0];

      const speelMetOpties = async (snel: boolean) => {
        const mk = (pos: 'north' | 'east' | 'south' | 'west') =>
          new RobotSpeler(`eq-${pos}`, pos, pos, {
            hand: [...spel.deal[pos]],
            thinkingDelayMs: 0,
            ...(snel
              ? { slaBiedTraceOver: true, slaDdsTraceVerrijkingOver: true }
              : {}),
          });
        const tafel = new GameTable({
          spelers: {
            north: mk('north'),
            east: mk('east'),
            south: mk('south'),
            west: mk('west'),
          },
          dealer: spel.dealer,
          vulnerability: spel.vulnerability,
          deal: spel.deal,
          systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
          systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        });
        const res = await tafel.speelVolledigSpel();
        return {
          contract: res.contract,
          slagenNs: res.slagenNs,
          slagenEw: res.slagenEw,
          biedingen: tafel.biedverloop.map((b) =>
            b.callType === 'bid' ? `${b.bod?.niveau}${b.bod?.kleur}` : b.callType
          ),
        };
      };

      const standaardRes = await speelMetOpties(false);
      const snelRes = await speelMetOpties(true);
      expect(snelRes).toEqual(standaardRes);
    });
  });

  describe('2. Afspelbalans: 4 strak begrensde leider-verbeteringen', () => {
    it('A. 2e hand leider (s325 #13 Slag 2): speelt ♠V uit ♠H-V-10-3 tegenover lage dummy ♠6-5-4 op lage ♠2-uitkomst', async () => {
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [k(Kleur.Schoppen, Rang.Twee)],
        huidigeSlagSpelers: [
          { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Twee) },
        ],
        legaleKaarten: oostHand.filter((c) => c.kleur === Kleur.Schoppen),
        hand: oostHand,
        dummy: westDummy,
        troef: Kleur.Klaveren,
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3♣',
        trickNumber: 2,
        gespeeldeSlagen: [
          {
            uitkomer: 'south',
            voorgespeeldeKleur: Kleur.Ruiten,
            winnaar: 'north',
            winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Zes) },
              { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Twee) },
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Aas) },
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Vier) },
            ],
          },
        ],
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Schoppen);
      expect(kaart.rang).toBe(Rang.Vrouw);
    });

    it('B. 3e hand leider (s325 #13 Slag 7): neemt dummy’s ♣B over met ♣H/♣A zodra alleen sec ♣V nog onbekend is', async () => {
      const oostHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const westDummy: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [
          k(Kleur.Klaveren, Rang.Boer),
          k(Kleur.Klaveren, Rang.Zes),
        ],
        huidigeSlagSpelers: [
          { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Boer) },
          { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zes) },
        ],
        legaleKaarten: oostHand.filter((c) => c.kleur === Kleur.Klaveren),
        hand: oostHand,
        dummy: westDummy,
        troef: Kleur.Klaveren,
        positie: 'east',
        leiderPositie: 'east',
        dummyPositie: 'west',
        contract: '3♣',
        trickNumber: 7,
        gespeeldeSlagen: [
          {
            uitkomer: 'north',
            voorgespeeldeKleur: Kleur.Schoppen,
            winnaar: 'south',
            winnendeKaart: k(Kleur.Klaveren, Rang.Negen),
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Negen) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Heer) },
              { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Negen) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zes) },
            ],
          },
        ],
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Klaveren);
      expect([Rang.Aas, Rang.Heer]).toContain(kaart.rang);
    });

    it('C. Laat SA-eindspel (s325 #37 Slag 9): steekt zonder eigen meester met ♦7 over naar dummy’s vrije ♦H-V', async () => {
      const zuidHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const noordDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Zes),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        legaleKaarten: zuidHand,
        hand: zuidHand,
        dummy: noordDummy,
        troef: undefined,
        positie: 'south',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '1SA',
        trickNumber: 9,
        gespeeldeSlagen: [
          {
            uitkomer: 'west',
            voorgespeeldeKleur: Kleur.Ruiten,
            winnaar: 'north',
            winnendeKaart: k(Kleur.Ruiten, Rang.Negen),
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vijf) },
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Negen) },
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Zes) },
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Twee) },
            ],
          },
          {
            uitkomer: 'north',
            voorgespeeldeKleur: Kleur.Schoppen,
            winnaar: 'north',
            winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Aas) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Twee) },
            ],
          },
          {
            uitkomer: 'north',
            voorgespeeldeKleur: Kleur.Harten,
            winnaar: 'south',
            winnendeKaart: k(Kleur.Harten, Rang.Heer),
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Acht) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Twee) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Heer) },
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Zeven) },
            ],
          },
          {
            uitkomer: 'south',
            voorgespeeldeKleur: Kleur.Klaveren,
            winnaar: 'south',
            winnendeKaart: k(Kleur.Klaveren, Rang.Aas),
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Aas) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Acht) },
              { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Twee) },
              { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vier) },
            ],
          },
          {
            uitkomer: 'south',
            voorgespeeldeKleur: Kleur.Schoppen,
            winnaar: 'east',
            winnendeKaart: k(Kleur.Schoppen, Rang.Heer),
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Acht) },
              { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Vijf) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Tien) },
              { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Heer) },
            ],
          },
          {
            uitkomer: 'east',
            voorgespeeldeKleur: Kleur.Ruiten,
            winnaar: 'west',
            winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
            kaarten: [
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Drie) },
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vier) },
              { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Aas) },
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Boer) },
            ],
          },
          {
            uitkomer: 'west',
            voorgespeeldeKleur: Kleur.Harten,
            winnaar: 'south',
            winnendeKaart: k(Kleur.Harten, Rang.Aas),
            kaarten: [
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Vrouw) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Aas) },
            ],
          },
          {
            uitkomer: 'south',
            voorgespeeldeKleur: Kleur.Klaveren,
            winnaar: 'south',
            winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
            kaarten: [
              { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Heer) },
              { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Negen) },
              { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Vijf) },
              { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Tien) },
            ],
          },
        ],
      };

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(kaart.rang).toBe(Rang.Zeven);
    });

    it('D. Gemarkeerde troefsnit na LHO-renonce (s322/s325 #25 Slag 4): steekt met ♦7 over naar dummy voor troefsnit door Zuid', async () => {
      const westHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const oostDummy: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Boer),
      ];

      const ctx: SpeelContext = {
        huidigeSlag: [],
        huidigeSlagSpelers: [],
        legaleKaarten: westHand,
        hand: westHand,
        dummy: oostDummy,
        troef: Kleur.Harten,
        positie: 'west',
        leiderPositie: 'west',
        dummyPositie: 'east',
        contract: '4♥',
        trickNumber: 4,
        gespeeldeSlagen: [
          {
            uitkomer: 'north',
            voorgespeeldeKleur: Kleur.Ruiten,
            winnaar: 'east',
            winnendeKaart: k(Kleur.Ruiten, Rang.Aas),
            kaarten: [
              { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Heer) },
              { speler: 'east', kaart: k(Kleur.Ruiten, Rang.Aas) },
              { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Vier) },
              { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Twee) },
            ],
          },
          {
            uitkomer: 'east',
            voorgespeeldeKleur: Kleur.Harten,
            winnaar: 'east',
            winnendeKaart: k(Kleur.Harten, Rang.Tien),
            kaarten: [
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Tien) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Twee) },
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Vier) },
              { speler: 'north', kaart: k(Kleur.Harten, Rang.Acht) },
            ],
          },
          {
            uitkomer: 'east',
            voorgespeeldeKleur: Kleur.Harten,
            winnaar: 'west',
            winnendeKaart: k(Kleur.Harten, Rang.Aas),
            kaarten: [
              { speler: 'east', kaart: k(Kleur.Harten, Rang.Zeven) },
              { speler: 'south', kaart: k(Kleur.Harten, Rang.Drie) },
              { speler: 'west', kaart: k(Kleur.Harten, Rang.Aas) },
              { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Zeven) },
            ],
          },
        ],
      };

      ctx.planVanAanpak = await genereerPlanVanAanpak({
        contract: { niveau: 4, kleur: Kleur.Harten, isSansAtout: false, leider: 'west' },
        leiderHand: westHand,
        dummyHand: oostDummy,
        dummyPositie: 'east',
        gespeeldeSlagen: ctx.gespeeldeSlagen,
      });

      const { kaart } = await evalueerSpeelKaartMetTrace(ctx);
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(kaart.rang).toBe(Rang.Zeven);
    });

    it('E. 4-bots controle op s325 #13 en s325 #37: herstelt slagen met behoud van S349-tegenspel', async () => {
      const spellen = laadPbnBenchmarkSpellen(
        fs.readFileSync('benchmarks/s325-500-kaartspel-25.pbn', 'utf8')
      );
      const bord13 = spellen.find((s) => s.boardNumber === 13)!;
      const bord37 = spellen.find((s) => s.boardNumber === 37)!;

      const speelBord = async (spel: typeof bord13) => {
        const mk = (pos: 'north' | 'east' | 'south' | 'west') =>
          new RobotSpeler(`s350-${pos}`, pos, pos, {
            hand: [...spel.deal[pos]],
            thinkingDelayMs: 0,
            slaBiedTraceOver: true,
            slaDdsTraceVerrijkingOver: true,
          });
        const tafel = new GameTable({
          spelers: {
            north: mk('north'),
            east: mk('east'),
            south: mk('south'),
            west: mk('west'),
          },
          dealer: spel.dealer,
          vulnerability: spel.vulnerability,
          deal: spel.deal,
          systeemIdNZ: DEFAULT_BIDDING_SYSTEM_ID,
          systeemIdOW: DEFAULT_BIDDING_SYSTEM_ID,
        });
        return await tafel.speelVolledigSpel();
      };

      const res13 = await speelBord(bord13);
      expect(res13.slagenEw).toBeGreaterThanOrEqual(9);

      const res37 = await speelBord(bord37);
      expect(res37.slagenNs).toBeGreaterThanOrEqual(7);
    });
  });
});
