import { describe, it, expect, afterEach } from 'vitest';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { evalueerSpeelKaartMetTrace } from '../src/engine/ai/playPipeline';
import { genereerPlanVanAanpak } from '../src/engine/ai/planVanAanpak';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import {
  berekenDDSSync,
  berekenExacteDdsMatrixAsync,
  parseDealFromPbn,
} from '../src/engine/double-dummy';
import { clearDdsMatrixCache } from '../src/engine/wasm/ddsLoader';

const kaart = (kleur: Kleur, rang: Rang): Kaart => ({
  kleur,
  rang,
  id: `${kleur}-${rang}`,
});

describe('Opdracht 279 — Vrijtroeven van lange lage ruiten & ♦Heer-prioriteit', () => {
  // Echte PBN uit test/ai-regressie/afspel/001-robot-vindt-vrijtroeven-ruiten-niet-dds-ook-niet.pbn
  // N (leider): ♠AKQT52 ♥AKT6 ♦K ♣AQ
  // O (LHO):    ♠64 ♥QJ93 ♦A84 ♣K862
  // Z (dummy):  ♠J973 ♥54 ♦97632 ♣94
  // W (RHO):    ♠8 ♥872 ♦QJT5 ♣JT753
  const pbnEchte001 =
    'N:AKQT52.AKT6.K.AQ 64.QJ93.A84.K862 J973.54.97632.94 8.872.QJT5.JT753';

  // Variant met singleton ♦H tegenover ♦A84 in dummy (Oost en Zuid omgedraaid):
  // N (leider): ♠AKQT52 ♥AKT6 ♦K ♣AQ
  // O (LHO):    ♠J973 ♥54 ♦97632 ♣94
  // Z (dummy):  ♠64 ♥QJ93 ♦A84 ♣K862
  // W (RHO):    ♠8 ♥872 ♦QJT5 ♣JT753
  const pbnSingletonTegenoverAxx =
    'N:AKQT52.AKT6.K.AQ J973.54.97632.94 64.QJ93.A84.K862 8.872.QJT5.JT753';

  afterEach(() => {
    clearDdsMatrixCache();
  });

  describe('Stap 1 — Deblokkade & vrijtroef-voorbereiding in playPipeline.ts', () => {
    it('1. speelt ♦Heer op het echte PBN 001-bord na slag 1 (♥V uitkomst → ♥H winst) om ♦97632 in Zuid vrij te troeven', async () => {
      const deal = parseDealFromPbn(pbnEchte001);
      // Na slag 1: Oost ♥V, Zuid ♥4, West ♥2, Noord ♥H
      const noordNaSlag1 = deal.north.filter(
        (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Heer)
      );
      const zuidNaSlag1 = deal.south.filter(
        (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Vier)
      );
      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordNaSlag1,
        dummyHand: zuidNaSlag1,
        dummyPositie: 'south',
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '6S',
        troef: Kleur.Schoppen,
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
        huidigeSlag: [],
        gespeeldeSlagen: [
          {
            winnaar: 'north',
            winnendeKaart: kaart(Kleur.Harten, Rang.Heer),
            voorgespeeldeKleur: Kleur.Harten,
            troef: Kleur.Schoppen,
            uitkomer: 'east',
            kaarten: [
              { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vrouw) },
              { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Vier) },
              { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Twee) },
              { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Heer) },
            ],
          },
        ],
        legaleKaarten: noordNaSlag1,
        hand: noordNaSlag1,
        dummy: zuidNaSlag1,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.kaart.rang).toBe(Rang.Heer);
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('2. speelt singleton ♦Heer vóór troeftrekken tegenover ♦A-8-4 (A-x-x) in dummy met >= 4 troeven', async () => {
      const deal = parseDealFromPbn(pbnSingletonTegenoverAxx);
      // Na slag 1: Oost ♥5, Zuid ♥3, West ♥2, Noord ♥H
      const noordNaSlag1 = deal.north.filter(
        (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Heer)
      );
      const zuidNaSlag1 = deal.south.filter(
        (k) => !(k.kleur === Kleur.Harten && k.rang === Rang.Drie)
      );
      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 6,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordNaSlag1,
        dummyHand: zuidNaSlag1,
        dummyPositie: 'south',
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '6S',
        troef: Kleur.Schoppen,
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
        huidigeSlag: [],
        gespeeldeSlagen: [
          {
            winnaar: 'north',
            winnendeKaart: kaart(Kleur.Harten, Rang.Heer),
            voorgespeeldeKleur: Kleur.Harten,
            troef: Kleur.Schoppen,
            uitkomer: 'east',
            kaarten: [
              { speler: 'east', kaart: kaart(Kleur.Harten, Rang.Vijf) },
              { speler: 'south', kaart: kaart(Kleur.Harten, Rang.Drie) },
              { speler: 'west', kaart: kaart(Kleur.Harten, Rang.Twee) },
              { speler: 'north', kaart: kaart(Kleur.Harten, Rang.Heer) },
            ],
          },
        ],
        legaleKaarten: noordNaSlag1,
        hand: noordNaSlag1,
        dummy: zuidNaSlag1,
      });

      expect(res.kaart.kleur).toBe(Kleur.Ruiten);
      expect(res.kaart.rang).toBe(Rang.Heer);
      expect(res.trace.matchedRuleId).toBe('DEC_UNBLOCK_ENTRIES');
      expect(verifyCardPlayTraceCatalogIntegrity(res.trace)).toBe(true);
    });

    it('3. veroorzaakt geen regressie: kiest bij een losse singleton ♦Heer tegenover ♦8-4 (zonder Aas en zonder lange reeks) gewoon DEC_DRAW_TRUMPS', async () => {
      const noordHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Aas),
        kaart(Kleur.Schoppen, Rang.Heer),
        kaart(Kleur.Schoppen, Rang.Vrouw),
        kaart(Kleur.Schoppen, Rang.Tien),
        kaart(Kleur.Schoppen, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Aas),
        kaart(Kleur.Harten, Rang.Zes),
        kaart(Kleur.Ruiten, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Aas),
        kaart(Kleur.Klaveren, Rang.Vrouw),
      ];
      const zuidHand: Kaart[] = [
        kaart(Kleur.Schoppen, Rang.Boer),
        kaart(Kleur.Schoppen, Rang.Zeven),
        kaart(Kleur.Schoppen, Rang.Drie),
        kaart(Kleur.Harten, Rang.Vijf),
        kaart(Kleur.Harten, Rang.Vier),
        kaart(Kleur.Ruiten, Rang.Acht),
        kaart(Kleur.Ruiten, Rang.Vier),
        kaart(Kleur.Klaveren, Rang.Heer),
        kaart(Kleur.Klaveren, Rang.Negen),
        kaart(Kleur.Klaveren, Rang.Twee),
      ];
      const plan = await genereerPlanVanAanpak({
        contract: {
          niveau: 4,
          kleur: Kleur.Schoppen,
          isSansAtout: false,
          leider: 'north',
        },
        leiderHand: noordHand,
        dummyHand: zuidHand,
        dummyPositie: 'south',
      });

      const res = await evalueerSpeelKaartMetTrace({
        positie: 'north',
        leiderPositie: 'north',
        dummyPositie: 'south',
        contract: '4S',
        troef: Kleur.Schoppen,
        planVanAanpak: { ...plan, troefTrekkenNodig: true },
        huidigeSlag: [],
        legaleKaarten: noordHand,
        hand: noordHand,
        dummy: zuidHand,
      });

      expect(res.kaart.kleur).toBe(Kleur.Schoppen);
      expect(res.trace.matchedRuleId).toBe('DEC_DRAW_TRUMPS');
    });
  });

  describe('Stap 2 — Vrijtroef-slagen & WASM-consistentie in double-dummy.ts', () => {
    it('4. houdt ts-fallback op het echte PBN 001-bord exact op 11 slagen in lijn met C++ WASM', async () => {
      const deal = parseDealFromPbn(pbnEchte001);
      clearDdsMatrixCache();
      const tsFallback = berekenDDSSync(deal, Kleur.Schoppen);
      expect(tsFallback.slagen.north).toBe(11);

      clearDdsMatrixCache();
      const wasmRes = await berekenExacteDdsMatrixAsync(deal, {
        allowNodeWasm: true,
      });
      expect(wasmRes.bron).toBe('wasm-direct');
      expect(wasmRes.matrix.slagen.north[Kleur.Schoppen]).toBe(11);
    });

    it('5. berekent voor de singleton-♦H tegenover ♦A-8-4 vrijtroef-structuur 12 slagen in zowel ts-fallback als C++ WASM met behoud van som-invariantie', async () => {
      const deal = parseDealFromPbn(pbnSingletonTegenoverAxx);
      clearDdsMatrixCache();
      const tsFallback = berekenDDSSync(deal, Kleur.Schoppen);
      expect(tsFallback.slagen.north).toBe(12);

      // Som-invariantie op alle 5 denominaties
      const denoms = [
        Kleur.Schoppen,
        Kleur.Harten,
        Kleur.Ruiten,
        Kleur.Klaveren,
        'sans_atout',
      ] as const;
      for (const d of denoms) {
        expect(
          tsFallback.volledigeMatrix.slagen.north[d] +
            tsFallback.volledigeMatrix.slagen.east[d]
        ).toBeLessThanOrEqual(13);
        expect(
          tsFallback.volledigeMatrix.slagen.south[d] +
            tsFallback.volledigeMatrix.slagen.west[d]
        ).toBeLessThanOrEqual(13);
      }

      clearDdsMatrixCache();
      const wasmRes = await berekenExacteDdsMatrixAsync(deal, {
        allowNodeWasm: true,
      });
      expect(wasmRes.bron).toBe('wasm-direct');
      expect(wasmRes.matrix.slagen.north[Kleur.Schoppen]).toBe(12);
    });
  });
});
