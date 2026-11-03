import { describe, it, expect } from 'vitest';
import {
  berekenDoubleDummySlagen,
  berekenParScore,
  parseDealFromPbn,
  registerDealStub,
  clearDdsStubs,
  kaartNaarRangIndex,
  rangIndexNaarRang,
  rangNaarBitmask,
  kleurNaarDdsIndex,
  ddsIndexNaarKleur,
  spelerNaarDdsIndex,
  ddsIndexNaarSpeler,
  converteerDealNaarDdsFormaat,
  berekenDDS,
  berekenDDSSync,
  isWasmDdsAvailable,
  setWasmDdsEnabled,
} from '../src/engine/double-dummy';
import {
  isDdsEnvironmentSupported,
  loadDdsWasmModule,
} from '../src/engine/wasm/ddsLoader';
import { Kleur, Rang, type Deal } from '../src/types/cards';
import type {
  Denominatie,
  DoubleDummyResultaat,
  ParScoreResultaat,
  DdsDealInput,
  DdsResultaat,
} from '../src/types/double-dummy';

/**
 * Helper om een standaard testdeal van 52 unieke kaarten te construeren.
 */
function maakTestDeal(): Deal {
  // Board 1 uit test/fixtures/optimum_result.pbn:
  // N: 4.KJ32.842.AQ743
  // E: JT987.Q876.AK5.2
  // S: AK532.T.JT6.T985
  // W: Q6.A954.Q973.KJ6
  return parseDealFromPbn(
    'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
  );
}

describe('Sessie 19 — Double Dummy Solver (DDS) & Par-score Engine', () => {
  describe('Invarianten (harde tests)', () => {
    it('1) Immutabiliteit: input Deal object wordt door solver functies nimmer gemuteerd', () => {
      const deal = maakTestDeal();
      const origineleKopie = JSON.parse(JSON.stringify(deal));

      // Freeze deal object om mutatiepogingen hard te laten falen
      Object.freeze(deal);
      Object.freeze(deal.north);
      Object.freeze(deal.east);
      Object.freeze(deal.south);
      Object.freeze(deal.west);

      berekenDoubleDummySlagen(deal);
      berekenParScore(deal, 'None');

      expect(deal).toEqual(origineleKopie);
    });

    it('2) Geldige slagenbereik: alle waarden in slagenmatrix vallen strikt binnen [0, 13]', () => {
      const deal = maakTestDeal();
      const resultaat: DoubleDummyResultaat = berekenDoubleDummySlagen(deal);

      const spelers = ['north', 'south', 'east', 'west'] as const;
      const denominaties: Denominatie[] = [
        Kleur.Schoppen,
        Kleur.Harten,
        Kleur.Ruiten,
        Kleur.Klaveren,
        'sans_atout',
      ];

      for (const speler of spelers) {
        expect(resultaat.slagen[speler]).toBeDefined();
        for (const denom of denominaties) {
          const slagen = resultaat.slagen[speler][denom];
          expect(Number.isInteger(slagen)).toBe(true);
          expect(slagen).toBeGreaterThanOrEqual(0);
          expect(slagen).toBeLessThanOrEqual(13);
        }
      }
    });

    it('3) Determinisme: dezelfde deal levert altijd exact dezelfde slagenmatrix en par-score op', () => {
      const deal = maakTestDeal();

      const dd1 = berekenDoubleDummySlagen(deal);
      const dd2 = berekenDoubleDummySlagen(deal);
      expect(dd1).toEqual(dd2);

      const par1 = berekenParScore(deal, 'None');
      const par2 = berekenParScore(deal, 'None');
      expect(par1).toEqual(par2);
    });

    it('4) Schone scheiding: geen enkele DOM-, I/O- of UI-afhankelijkheid in engine', () => {
      expect(typeof window).toBe('undefined');
      expect(typeof document).toBe('undefined');
      const deal = maakTestDeal();
      const res = berekenDoubleDummySlagen(deal);
      expect(res).toBeDefined();
    });
  });

  describe('Randgevallen (elk een test)', () => {
    it('1) Geldige standaard deal doorgeven aan berekenDoubleDummySlagen levert complete matrix', () => {
      const deal = maakTestDeal();
      const uitslag = berekenDoubleDummySlagen(deal);

      // Verifieer Board 1 double dummy waarden (Bo Haglund DDS corpus)
      // N: C 9, D 6, H 5, S 6, NT 6
      expect(uitslag.slagen.north[Kleur.Klaveren]).toBe(9);
      expect(uitslag.slagen.north[Kleur.Ruiten]).toBe(6);
      expect(uitslag.slagen.north[Kleur.Harten]).toBe(5);
      expect(uitslag.slagen.north[Kleur.Schoppen]).toBe(6);
      expect(uitslag.slagen.north['sans_atout']).toBe(6);

      // E: C 3, D 7, H 8, S 7, NT 6
      expect(uitslag.slagen.east[Kleur.Klaveren]).toBe(3);
      expect(uitslag.slagen.east[Kleur.Ruiten]).toBe(7);
      expect(uitslag.slagen.east[Kleur.Harten]).toBe(8);
      expect(uitslag.slagen.east[Kleur.Schoppen]).toBe(7);
      expect(uitslag.slagen.east['sans_atout']).toBe(6);

      // W: C 3, D 7, H 8, S 7, NT 7
      expect(uitslag.slagen.west[Kleur.Klaveren]).toBe(3);
      expect(uitslag.slagen.west[Kleur.Ruiten]).toBe(7);
      expect(uitslag.slagen.west[Kleur.Harten]).toBe(8);
      expect(uitslag.slagen.west[Kleur.Schoppen]).toBe(7);
      expect(uitslag.slagen.west['sans_atout']).toBe(7);
    });

    it('2) Par-score berekening op een bekende testdeal (Board 1: OptimumScore NS 100)', () => {
      const deal = maakTestDeal();
      const par: ParScoreResultaat = berekenParScore(deal, 'None');

      expect(par.parScoreNs).toBe('+100');
      expect(par.parContracten.length).toBeGreaterThan(0);
      expect(par.parContracten.some((c) => c.score === 100)).toBe(true);
    });

    it('3) Immutabiliteitscheck: input deal object is na aanroep identiek aan voor aanroep', () => {
      const deal = maakTestDeal();
      const beforeStr = JSON.stringify(deal);

      berekenDoubleDummySlagen(deal);
      berekenParScore(deal, 'All');

      const afterStr = JSON.stringify(deal);
      expect(afterStr).toBe(beforeStr);
    });

    it('4a) Ongeldige deal: te weinig kaarten in een hand gooit Error of RangeError', () => {
      const deal = maakTestDeal();
      // Verwijder 1 kaart uit hand north
      const ongeldig: Deal = {
        ...deal,
        north: deal.north.slice(0, 12),
      };

      expect(() => berekenDoubleDummySlagen(ongeldig)).toThrow();
      expect(() => berekenParScore(ongeldig, 'None')).toThrow();
    });

    it('4b) Ongeldige deal: dubbele kaart gooit Error of RangeError', () => {
      const deal = maakTestDeal();
      // Dupliceer de eerste kaart van noord naar zuid
      const ongeldig: Deal = {
        ...deal,
        south: [deal.north[0], ...deal.south.slice(1)],
      };

      expect(() => berekenDoubleDummySlagen(ongeldig)).toThrow();
      expect(() => berekenParScore(ongeldig, 'None')).toThrow();
    });

    it('4c) Ongeldige deal: ontbrekende speler of null/undefined gooit Error', () => {
      expect(() => berekenDoubleDummySlagen(null as unknown as Deal)).toThrow();
      expect(() => berekenDoubleDummySlagen({} as unknown as Deal)).toThrow();
    });

    it('5) Bekende testdeal Board 4: OptimumScore NS 130', () => {
      const deal4 = parseDealFromPbn(
        'W:QT75.KQ64.KQ9.Q8 4.85.A8653.AKJT9 KJ863.A73.JT4.54 A92.JT92.72.7632'
      );
      const uitslag = berekenDoubleDummySlagen(deal4);
      expect(uitslag.slagen.north[Kleur.Klaveren]).toBe(10);
      expect(uitslag.slagen.north['sans_atout']).toBe(7);

      const par = berekenParScore(deal4, 'All');
      expect(par.parScoreNs).toBe('+130');
      expect(par.parContracten.some((c) => c.score === 130)).toBe(true);
    });

    it('6) Bekende testdeal Board 3: OptimumScore NS -110', () => {
      const deal3 = parseDealFromPbn(
        'S:876.T532.QJ.J853 AK53.9.T742.K974 QJ2.AK8.K853.Q62 T94.QJ764.A96.AT'
      );
      const par = berekenParScore(deal3, 'EW');
      expect(par.parScoreNs).toBe('-110');
      expect(par.parContracten.some((c) => c.score === -110)).toBe(true);
    });

    it('7) Stub-registratie en custom backend (Punt 4)', () => {
      const deal = maakTestDeal();
      const mockResult: DoubleDummyResultaat = {
        slagen: {
          north: {
            [Kleur.Schoppen]: 13,
            [Kleur.Harten]: 13,
            [Kleur.Ruiten]: 13,
            [Kleur.Klaveren]: 13,
            sans_atout: 13,
          },
          south: {
            [Kleur.Schoppen]: 13,
            [Kleur.Harten]: 13,
            [Kleur.Ruiten]: 13,
            [Kleur.Klaveren]: 13,
            sans_atout: 13,
          },
          east: {
            [Kleur.Schoppen]: 0,
            [Kleur.Harten]: 0,
            [Kleur.Ruiten]: 0,
            [Kleur.Klaveren]: 0,
            sans_atout: 0,
          },
          west: {
            [Kleur.Schoppen]: 0,
            [Kleur.Harten]: 0,
            [Kleur.Ruiten]: 0,
            [Kleur.Klaveren]: 0,
            sans_atout: 0,
          },
        },
      };

      registerDealStub(deal, mockResult);
      const res = berekenDoubleDummySlagen(deal);
      expect(res.slagen.north[Kleur.Schoppen]).toBe(13);

      clearDdsStubs();
      const resOrigineel = berekenDoubleDummySlagen(deal);
      expect(resOrigineel.slagen.north[Kleur.Schoppen]).toBe(6);
    });

    it('8) Arbitraire willekeurige deal zonder corpus record gebruikt deterministische fallback binnen [0, 13]', () => {
      const deal = parseDealFromPbn(
        'N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.432.AKQJ.T98 432.765.T98.AKQJ'
      );
      const res = berekenDoubleDummySlagen(deal);
      expect(res).toBeDefined();
      for (const s of ['north', 'south', 'east', 'west'] as const) {
        for (const d of [
          Kleur.Schoppen,
          Kleur.Harten,
          Kleur.Ruiten,
          Kleur.Klaveren,
          'sans_atout',
        ] as const) {
          expect(res.slagen[s][d]).toBeGreaterThanOrEqual(0);
          expect(res.slagen[s][d]).toBeLessThanOrEqual(13);
        }
      }
      const par = berekenParScore(deal, 'All');
      expect(par.parScoreNs).toBeDefined();
    });
  });

  describe('Sessie 34 — Double Dummy Solver (DDS): Fase 1 (Data-omzetting / Converter)', () => {
    it('1) Kaartrangen mappen correct naar numerieke rang-indices (2 t/m 14)', () => {
      expect(kaartNaarRangIndex(Rang.Aas)).toBe(14);
      expect(kaartNaarRangIndex('A')).toBe(14);
      expect(kaartNaarRangIndex(Rang.Heer)).toBe(13);
      expect(kaartNaarRangIndex('K')).toBe(13);
      expect(kaartNaarRangIndex(Rang.Vrouw)).toBe(12);
      expect(kaartNaarRangIndex('Q')).toBe(12);
      expect(kaartNaarRangIndex(Rang.Boer)).toBe(11);
      expect(kaartNaarRangIndex('J')).toBe(11);
      expect(kaartNaarRangIndex(Rang.Tien)).toBe(10);
      expect(kaartNaarRangIndex('T')).toBe(10);
      expect(kaartNaarRangIndex('10')).toBe(10);
      expect(kaartNaarRangIndex(Rang.Negen)).toBe(9);
      expect(kaartNaarRangIndex(Rang.Twee)).toBe(2);
      expect(kaartNaarRangIndex('2')).toBe(2);

      // Omgekeerde mapping van index naar rang
      expect(rangIndexNaarRang(14)).toBe(Rang.Aas);
      expect(rangIndexNaarRang(13)).toBe(Rang.Heer);
      expect(rangIndexNaarRang(12)).toBe(Rang.Vrouw);
      expect(rangIndexNaarRang(11)).toBe(Rang.Boer);
      expect(rangIndexNaarRang(10)).toBe(Rang.Tien);
      expect(rangIndexNaarRang(2)).toBe(Rang.Twee);

      // Foutieve rangen gooien Error
      expect(() => kaartNaarRangIndex('X')).toThrow();
      expect(() => rangIndexNaarRang(15)).toThrow();
      expect(() => rangIndexNaarRang(1)).toThrow();
    });

    it('2) Rang bitmask berekent correcte bit-posities (bit 2 t/m 14)', () => {
      // 1 << 14 = 16384 (Aas)
      expect(rangNaarBitmask(Rang.Aas)).toBe(1 << 14);
      // 1 << 13 = 8192 (Heer)
      expect(rangNaarBitmask(Rang.Heer)).toBe(1 << 13);
      // 1 << 2 = 4 (Twee)
      expect(rangNaarBitmask(Rang.Twee)).toBe(1 << 2);
    });

    it('3) Kleur- en denominatie-indices mappen conform Bo Haglund DDS standaard (S=0, H=1, D=2, C=3, NT=4)', () => {
      expect(kleurNaarDdsIndex(Kleur.Schoppen)).toBe(0);
      expect(kleurNaarDdsIndex(Kleur.Harten)).toBe(1);
      expect(kleurNaarDdsIndex(Kleur.Ruiten)).toBe(2);
      expect(kleurNaarDdsIndex(Kleur.Klaveren)).toBe(3);
      expect(kleurNaarDdsIndex('sans_atout')).toBe(4);

      expect(ddsIndexNaarKleur(0)).toBe(Kleur.Schoppen);
      expect(ddsIndexNaarKleur(1)).toBe(Kleur.Harten);
      expect(ddsIndexNaarKleur(2)).toBe(Kleur.Ruiten);
      expect(ddsIndexNaarKleur(3)).toBe(Kleur.Klaveren);
      expect(ddsIndexNaarKleur(4)).toBe('sans_atout');

      expect(() => ddsIndexNaarKleur(5)).toThrow();
    });

    it('4) Speler-indices mappen conform DDS standaard (N=0, E=1, S=2, W=3)', () => {
      expect(spelerNaarDdsIndex('north')).toBe(0);
      expect(spelerNaarDdsIndex('east')).toBe(1);
      expect(spelerNaarDdsIndex('south')).toBe(2);
      expect(spelerNaarDdsIndex('west')).toBe(3);

      expect(ddsIndexNaarSpeler(0)).toBe('north');
      expect(ddsIndexNaarSpeler(1)).toBe('east');
      expect(ddsIndexNaarSpeler(2)).toBe('south');
      expect(ddsIndexNaarSpeler(3)).toBe('west');

      expect(() => ddsIndexNaarSpeler(4)).toThrow();
    });

    it('5) converteerDealNaarDdsFormaat levert valide remainCards bitmasks en rang-arrays', () => {
      const deal = maakTestDeal();
      const ddsInput: DdsDealInput = converteerDealNaarDdsFormaat(deal, Kleur.Harten);

      // 4 spelers x 4 kleuren
      expect(ddsInput.remainCards.length).toBe(4);
      ddsInput.remainCards.forEach((playerSuits) => {
        expect(playerSuits.length).toBe(4);
      });

      // Valideer dat de som van bits over alle 4 spelers en alle 4 kleuren exact 52 is
      let totaalBits = 0;
      for (let s = 0; s < 4; s++) {
        let suitMask = 0;
        for (let p = 0; p < 4; p++) {
          const mask = ddsInput.remainCards[p][s];
          // Geen overlapping tussen spelers binnen dezelfde kleur
          expect(suitMask & mask).toBe(0);
          suitMask |= mask;
          // Tel aantal bits in dit masker
          for (let b = 2; b <= 14; b++) {
            if (mask & (1 << b)) totaalBits++;
          }
        }
        // Alle 13 kaarten van de kleur moeten aanwezig zijn: bits 2 t/m 14
        let expectedSuitMask = 0;
        for (let b = 2; b <= 14; b++) {
          expectedSuitMask |= (1 << b);
        }
        expect(suitMask).toBe(expectedSuitMask);
      }
      expect(totaalBits).toBe(52);

      // Valideer ranksPerSuit sortering (hoog naar laag)
      const noordSchoppen = ddsInput.ranksPerSuit.north[Kleur.Schoppen];
      // In testdeal Board 1 heeft Noord in Schoppen alleen de 4
      expect(noordSchoppen).toEqual([4]);

      // Zuid heeft in testdeal Schoppen: AK532 -> [14, 13, 5, 3, 2]
      const zuidSchoppen = ddsInput.ranksPerSuit.south[Kleur.Schoppen];
      expect(zuidSchoppen).toEqual([14, 13, 5, 3, 2]);

      // Troef specificatie
      expect(ddsInput.trump).toBe(1); // Harten = 1
      expect(ddsInput.trumpDenominatie).toBe(Kleur.Harten);

      // PBN aanwezig
      expect(typeof ddsInput.pbn).toBe('string');
      expect(ddsInput.pbn.length).toBeGreaterThan(0);
    });

    it('6) converteerDealNaarDdsFormaat valideert input en weigert ongeldige deals', () => {
      const deal = maakTestDeal();
      const corrupteDeal: Deal = {
        ...deal,
        north: deal.north.slice(0, 10), // 10 kaarten ipv 13
      };
      expect(() => converteerDealNaarDdsFormaat(corrupteDeal)).toThrow();
    });
  });

  describe('Sessie 34 — Double Dummy Solver (DDS): Fase 2 (Solver Wrapper berekenDDS)', () => {
    it('7) Asynchroon contract: berekenDDS retourneert een Promise die niet-blokkerend afhandelt', async () => {
      const deal = maakTestDeal();
      const promise = berekenDDS(deal, Kleur.Klaveren);
      expect(promise instanceof Promise).toBe(true);

      const resultaat: DdsResultaat = await promise;
      expect(resultaat).toBeDefined();
      expect(resultaat.troef).toBe(Kleur.Klaveren);

      // Board 1 Optimum: Klaveren NS haalt 9 slagen
      expect(resultaat.slagen.north).toBe(9);
      expect(resultaat.slagen.south).toBe(9);
      expect(resultaat.slagen.east).toBe(3);
      expect(resultaat.slagen.west).toBe(3);

      // Max slagen per partij
      expect(resultaat.maxSlagenPartij.ns).toBe(9);
      expect(resultaat.maxSlagenPartij.ew).toBe(3);

      // Volledige matrix beschikbaar
      expect(resultaat.volledigeMatrix.slagen.north[Kleur.Klaveren]).toBe(9);
      expect(resultaat.volledigeMatrix.slagen.west.sans_atout).toBe(7);

      // Solver formaat aanwezig
      expect(resultaat.ddsFormat).toBeDefined();
      expect(resultaat.ddsFormat.remainCards.length).toBe(4);
    });

    it('8) berekenDDS met Sans Atout levert accurate slagentelling voor alle 4 spelers', async () => {
      const deal = maakTestDeal();
      const resultaat: DdsResultaat = await berekenDDS(deal, 'sans_atout');

      expect(resultaat.troef).toBe('sans_atout');
      expect(resultaat.slagen.north).toBe(6);
      expect(resultaat.slagen.south).toBe(6);
      expect(resultaat.slagen.east).toBe(6);
      expect(resultaat.slagen.west).toBe(7);

      expect(resultaat.maxSlagenPartij.ns).toBe(6);
      expect(resultaat.maxSlagenPartij.ew).toBe(7);
    });

    it('9) Synchrone helper berekenDDSSync levert identiek resultaat als asynchrone berekenDDS', async () => {
      const deal = maakTestDeal();
      const syncResult = berekenDDSSync(deal, Kleur.Schoppen);
      const asyncResult = await berekenDDS(deal, Kleur.Schoppen);

      expect(syncResult).toEqual(asyncResult);
      expect(syncResult.slagen.north).toBe(6);
      expect(syncResult.slagen.east).toBe(7);
    });

    it('10) Immutabiliteit: berekenDDS en converteerDealNaarDdsFormaat muteren input deal niet', async () => {
      const deal = maakTestDeal();
      const origineel = JSON.stringify(deal);

      Object.freeze(deal);
      Object.freeze(deal.north);
      Object.freeze(deal.south);
      Object.freeze(deal.east);
      Object.freeze(deal.west);

      await berekenDDS(deal, Kleur.Ruiten);
      converteerDealNaarDdsFormaat(deal, Kleur.Ruiten);

      expect(JSON.stringify(deal)).toBe(origineel);
    });
  });

  describe('Sessie 36 — Integratie van de officiële WebAssembly-module (DDS)', () => {
    it('11) isWasmDdsAvailable retourneert een boolean Promise zonder fouten', async () => {
      const isAvailable = await isWasmDdsAvailable();
      expect(typeof isAvailable).toBe('boolean');
    });

    it('12) berekenDDS levert exact resultaat via WASM (of veilige fallback) voor Bo Haglund Board 1', async () => {
      const deal = maakTestDeal();
      const result = await berekenDDS(deal, Kleur.Klaveren);

      expect(result).toBeDefined();
      expect(result.troef).toBe(Kleur.Klaveren);
      expect(result.slagen.north).toBe(9);
      expect(result.slagen.south).toBe(9);
      expect(result.slagen.east).toBe(3);
      expect(result.slagen.west).toBe(3);
      expect(result.maxSlagenPartij.ns).toBe(9);
      expect(result.maxSlagenPartij.ew).toBe(3);
    });

    it('13) Veilige fallback: wanneer WASM is uitgeschakeld of faalt, valt berekenDDS transparant terug op TypeScript engine', async () => {
      const deal = maakTestDeal();

      // Schakel WASM expliciet uit om de fallback-path te forceren
      setWasmDdsEnabled(false);
      try {
        const fallbackResult = await berekenDDS(deal, 'sans_atout');
        expect(fallbackResult).toBeDefined();
        expect(fallbackResult.troef).toBe('sans_atout');
        expect(fallbackResult.slagen.north).toBe(6);
        expect(fallbackResult.slagen.east).toBe(6);
        expect(fallbackResult.slagen.south).toBe(6);
        expect(fallbackResult.slagen.west).toBe(7);
      } finally {
        setWasmDdsEnabled(true);
      }
    });

    it('14) API Contract: berekenDDS retourneert identieke typestructuren en muteert de input deal niet', async () => {
      const deal = maakTestDeal();
      const snapshot = JSON.stringify(deal);
      Object.freeze(deal);

      const result = await berekenDDS(deal, Kleur.Harten);
      expect(result.ddsFormat).toBeDefined();
      expect(result.volledigeMatrix).toBeDefined();
      expect(result.slagen.north).toBe(5);
      expect(result.slagen.east).toBe(8);
      expect(JSON.stringify(deal)).toBe(snapshot);
    });

    it('15) Omgevingsdetectie: weigert WASM-initialisatie als crossOriginIsolated false is of SharedArrayBuffer ontbreekt', async () => {
      const originalWindow = (globalThis as unknown as { window?: unknown }).window;
      try {
        (globalThis as unknown as { window?: { crossOriginIsolated: boolean } }).window = {
          crossOriginIsolated: false,
        };

        expect(isDdsEnvironmentSupported()).toBe(false);

        const mod = await loadDdsWasmModule();
        expect(mod).toBeNull();

        const deal = maakTestDeal();
        const res = await berekenDDS(deal, 'sans_atout');
        expect(res).toBeDefined();
        expect(res.slagen.north).toBe(6);
      } finally {
        if (originalWindow === undefined) {
          delete (globalThis as unknown as { window?: unknown }).window;
        } else {
          (globalThis as unknown as { window?: unknown }).window = originalWindow;
        }
      }
    });
  });
});


