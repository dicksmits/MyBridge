import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  evalueerSpeelKaartSync,
  type SpeelContext,
} from '../src/engine/ai/playPipeline';
import {
  bepaalStandaardUitkomsten,
  bouwSysteemkaartPdfData,
} from '../src/engine/systemCardHelpers';
import {
  STANDAARD_UITKOMST_COMBINATIE_REGELS,
  normaliseerSysteemUitkomsten,
  type BiedSysteem,
  type SysteemUitkomstenConfig,
} from '../src/engine/biddingSchema';
import {
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import bridgeTvJson from '../examples/bridge-tv/bridge-tv.json';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

const STANDAARD_VIJFKAART_HOOG_SYSTEEM = INGEBOUWDE_JSON_SYSTEMEN.find(
  (s) => s.id === 'standaard-vijfkaart-hoog'
)!;
const NBB_STANDAARD_HOOG_CLUBSPELERS_SYSTEEM = INGEBOUWDE_JSON_SYSTEMEN.find(
  (s) => s.id === 'nbb-standaard-hoog-clubspelers'
)!;
const BRIDGE_TV_SYSTEEM = bridgeTvJson as unknown as BiedSysteem;

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 228: Systeem-Uitkomsttabellen (uitkomsten in Biedsystemen) & Tegenspel-heuristieken', () => {
  describe('1. Schema & Ingebouwde Biedsystemen (uitkomsten & combinatieRegels)', () => {
    it('bevat een volledig uitkomsten-blok op NBB Standaard Hoog, 5-kaart Hoog / 2/1 en alle ingebouwde systemen', () => {
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten).toBeDefined();
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten?.saUitkomst).toBe('vierde-van-boven');
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten?.vermijdOnderAasInTroef).toBe(true);
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten?.signaleren.aanAf).toBe('hoog-aan');
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten?.signaleren.distributie).toBe('hoog-laag-even');
      expect(STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten?.combinatieRegels.length).toBeGreaterThanOrEqual(8);

      expect(BRIDGE_TV_SYSTEEM.uitkomsten).toBeDefined();
      expect(BRIDGE_TV_SYSTEEM.uitkomsten?.troefUitkomst).toBe('eerste-derde-vijfde');
      expect(BRIDGE_TV_SYSTEEM.uitkomsten?.vermijdOnderAasInTroef).toBe(true);

      expect(NBB_STANDAARD_HOOG_CLUBSPELERS_SYSTEEM.uitkomsten).toBeDefined();

      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        expect(sys.uitkomsten).toBeDefined();
        expect(sys.uitkomsten?.combinatieRegels.length).toBeGreaterThanOrEqual(8);
      }
    });

    it('bevat meertalige (NL / EN / FR) labels in alle combinatieRegels en een veilige fallback voor oudere/custom JSON-systemen', () => {
      expect(STANDAARD_UITKOMST_COMBINATIE_REGELS.length).toBeGreaterThanOrEqual(8);
      for (const regel of STANDAARD_UITKOMST_COMBINATIE_REGELS) {
        expect(regel.patroon.length).toBeGreaterThan(0);
        expect(regel.troefUitkomst.nl.length).toBeGreaterThan(0);
        expect(regel.troefUitkomst.en.length).toBeGreaterThan(0);
        expect(regel.troefUitkomst.fr.length).toBeGreaterThan(0);
        expect(regel.saUitkomst.nl.length).toBeGreaterThan(0);
        expect(regel.saUitkomst.en.length).toBeGreaterThan(0);
        expect(regel.saUitkomst.fr.length).toBeGreaterThan(0);
      }

      const legacySysteem: BiedSysteem = {
        id: 'custom-legacy',
        naam: 'Legacy Zonder Uitkomsten',
        versie: '1.0.0',
        auteur: 'Test',
        beschrijving: 'Zonder uitkomsten veld',
        ingebouwd: false,
        actieveFamilies: {},
      };
      const fallback = bepaalStandaardUitkomsten(legacySysteem);
      expect(fallback.saUitkomst).toBe('vierde-van-boven');
      expect(fallback.troefUitkomst).toBe('eerste-derde-vijfde');
      expect(fallback.vermijdOnderAasInTroef).toBe(true);
      expect(fallback.signaleren.aanAf).toBe('hoog-aan');
      expect(fallback.signaleren.distributie).toBe('hoog-laag-even');
      expect(fallback.combinatieRegels.length).toBeGreaterThanOrEqual(8);
    });
  });

  describe('2. Harde preventie van uitkomstblunders (AB85 / Axxx / AVxx in troef & vijandelijke kleuren)', () => {
    it('komt in een troefcontract met AB85 NOOIT met de 5 (of onder het Aas) uit wanneer een veilige zijkleur beschikbaar is', () => {
      const hand: Kaart[] = [
        // Schoppen: A-B-8-5 (geïsoleerd Aas zonder Heer!)
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vijf),
        // Ruiten: 9-7-4 (veilige zijkleur zonder Aas)
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vier),
        // Klaveren: 8-6-3
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Drie),
        // Harten (troef): 7-4-2
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
      ];

      // Test zowel met vierde-van-boven als met eerste-derde-vijfde in troef
      for (const troefUitkomst of ['vierde-van-boven', 'eerste-derde-vijfde'] as const) {
        const uitkomsten: SysteemUitkomstenConfig = normaliseerSysteemUitkomsten({
          saUitkomst: 'vierde-van-boven',
          troefUitkomst,
          vermijdOnderAasInTroef: true,
        });

        const { kaart } = evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: hand,
          hand,
          troef: Kleur.Harten,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          uitkomsten,
        });

        // Mag NOOIT schoppen 5 (of B/8) onder het Aas zijn!
        expect(kaart).not.toEqual(k(Kleur.Schoppen, Rang.Vijf));
        expect(kaart).not.toEqual(k(Kleur.Schoppen, Rang.Acht));
        expect(kaart).not.toEqual(k(Kleur.Schoppen, Rang.Boer));
        expect(kaart.kleur).not.toBe(Kleur.Schoppen);
      }
    });

    it('slaat met AB85 het Aas zelf op tafel als AB85 de enige niet-troefkleur is in een troefcontract (nooit de 5)', () => {
      const enkelSchoppenHand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vijf),
      ];

      const { kaart } = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: enkelSchoppenHand,
        hand: enkelSchoppenHand,
        troef: Kleur.Harten,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
      });

      expect(kaart).toEqual(k(Kleur.Schoppen, Rang.Aas));
    });

    it('vermijdt uitkomen in een door de tegenstander geboden kleur (tenzij singleton voor een troefaftrekker)', () => {
      // Zuid (leider) opende 1♠, Noord bood 1SA, Zuid 3SA.
      // West heeft ♠V-9-6-3 (4-kaart in door leider geboden ♠) en ♦H-8-5-2 (ongeboden 4-kaart).
      const hand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const { kaart } = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: hand,
        hand,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        biedverloop,
        uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
      });

      // Kiest de ongeboden ruitenkleur (4e van boven ♦2) i.p.v. de door leider geboden schoppenkleur
      expect(kaart.kleur).toBe(Kleur.Ruiten);
      expect(kaart.rang).toBe(Rang.Twee);
    });
  });

  describe('3. Uitkomsttabel uit actief biedsysteem (vierde-van-boven vs eerste-derde-vijfde, series, partnerkleur & singleton)', () => {
    it('respecteert het verschil tussen vierde-van-boven en eerste-derde-vijfde uit systeem.uitkomsten', () => {
      // 5-kaart ruiten met honneur: ♦H-9-7-5-2
      const hand: Kaart[] = [
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const ctxBasis: Omit<SpeelContext, 'uitkomsten'> = {
        huidigeSlag: [],
        legaleKaarten: hand,
        hand,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
      };

      const resVierde = evalueerSpeelKaartSync({
        ...ctxBasis,
        uitkomsten: normaliseerSysteemUitkomsten({
          saUitkomst: 'vierde-van-boven',
          troefUitkomst: 'vierde-van-boven',
        }),
      });
      // 4e van boven uit H-9-7-5-2 is de 5
      expect(resVierde.kaart).toEqual(k(Kleur.Ruiten, Rang.Vijf));

      const resDerdeVijfde = evalueerSpeelKaartSync({
        ...ctxBasis,
        uitkomsten: normaliseerSysteemUitkomsten({
          saUitkomst: 'eerste-derde-vijfde',
          troefUitkomst: 'eerste-derde-vijfde',
        }),
      });
      // 1e/3e/5e uit 5-kaart H-9-7-5-2 is de 3e of 5e (7 of 2), niet de 4e (5)
      expect([Rang.Zeven, Rang.Twee]).toContain(resDerdeVijfde.kaart.rang);
    });

    it('herkent alle serie-uitkomsten uit de combinatietabel (HVBx -> H, VB10x -> V, 109x -> 10) en partners geboden kleur', () => {
      // 1) HVBx -> H
      const handHVB: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handHVB,
          hand: handHVB,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
        }).kaart
      ).toEqual(k(Kleur.Schoppen, Rang.Heer));

      // 2) VB10x -> V
      const handVB10: Kaart[] = [
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handVB10,
          hand: handVB10,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
        }).kaart
      ).toEqual(k(Kleur.Harten, Rang.Vrouw));

      // 3) 109x / 1098x -> 10
      const hand109x: Kaart[] = [
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Negen),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: hand109x,
          hand: hand109x,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
        }).kaart
      ).toEqual(k(Kleur.Ruiten, Rang.Tien));

      // 4) Partners geboden kleur krijgt hoge prioriteit (Oost bood 1♥)
      const handPartnerKleur: Kaart[] = [
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const biedverloopPartner: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handPartnerKleur,
          hand: handPartnerKleur,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          biedverloop: biedverloopPartner,
          uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
        }).kaart
      ).toEqual(k(Kleur.Harten, Rang.Acht));
    });
  });

  describe('4. Bijspelen & Signaleren (2e hand laag, 3e hand laagste van gelijkwaardige honneurs, hoog-aan vs laag-aan zonder stopper weg te gooien)', () => {
    it('speelt 3e hand hoog met de laagste van gelijkwaardige honneurs (HV -> V, VB -> B)', () => {
      const handHV: Kaart[] = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Vier),
      ];
      const slag = [
        k(Kleur.Schoppen, Rang.Zes), // West (partner) komt uit
        k(Kleur.Schoppen, Rang.Twee), // Noord (dummy) speelt klein
      ];

      const { kaart } = evalueerSpeelKaartSync({
        huidigeSlag: slag,
        huidigeSlagSpelers: [
          { speler: 'west', kaart: slag[0] },
          { speler: 'north', kaart: slag[1] },
        ],
        legaleKaarten: handHV,
        hand: handHV,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        dummy: [k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Drie)],
        uitkomsten: STANDAARD_VIJFKAART_HOOG_SYSTEEM.uitkomsten,
      });

      expect(kaart).toEqual(k(Kleur.Schoppen, Rang.Vrouw));
    });

    it('signaleert bij afgooien volgens systeem.uitkomsten.signaleren (hoog-aan vs laag-aan) zonder een ongedekte honneur/stopper weg te gooien', () => {
      // Oost kan geen ruiten bekennen.
      // Heeft in Schoppen een sterke serie/aas (♠A-H-9-2) die hij wil aanmoedigen,
      // in Harten een ongedekte stopper (♥H-3) die NIET gediscard mag worden,
      // en in Klaveren kleine kaartjes (♣4-2).
      const hand: Kaart[] = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const slag = [k(Kleur.Ruiten, Rang.Aas)];

      const resHoogAan = evalueerSpeelKaartSync({
        huidigeSlag: slag,
        huidigeSlagSpelers: [{ speler: 'south', kaart: slag[0] }],
        legaleKaarten: hand,
        hand,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        uitkomsten: normaliseerSysteemUitkomsten({
          signaleren: {
            aanAf: 'hoog-aan',
            distributie: 'hoog-laag-even',
          },
        }),
      });

      const resLaagAan = evalueerSpeelKaartSync({
        huidigeSlag: slag,
        huidigeSlagSpelers: [{ speler: 'south', kaart: slag[0] }],
        legaleKaarten: hand,
        hand,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        uitkomsten: normaliseerSysteemUitkomsten({
          signaleren: {
            aanAf: 'laag-aan',
            distributie: 'hoog-laag-even',
          },
        }),
      });

      // Hoog-aan moedigt Schoppen aan met ♠9 (of wijkt af van laag-aan die met ♠2 aanmoedigt)
      expect(resHoogAan.kaart).toEqual(k(Kleur.Schoppen, Rang.Negen));
      expect(resLaagAan.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));
      // En gooit nooit ♥H of ♥3 (stopper-dekking) weg!
      expect(resHoogAan.kaart.kleur).not.toBe(Kleur.Harten);
      expect(resLaagAan.kaart.kleur).not.toBe(Kleur.Harten);
    });
  });

  describe('5. Systeemkaart & Biedsysteem-editor weergave in NL, EN en FR (Grondregel B16)', () => {
    it('toont de uitkomst- en combinatietabel op de Systeemkaart in NL, EN en FR', () => {
      const pdfData = bouwSysteemkaartPdfData(STANDAARD_VIJFKAART_HOOG_SYSTEEM);
      expect(pdfData.uitkomsten).toBeDefined();
      expect(pdfData.uitkomsten.combinatieRegels.length).toBeGreaterThanOrEqual(8);

      // NL
      stelActieveTaalIn('nl');
      const htmlNl = renderToStaticMarkup(
        React.createElement(
          I18nProvider,
          null,
          React.createElement(SysteemkaartPdfView, { data: pdfData, initieleVariant: 'uitgebreid' })
        )
      );
      expect(htmlNl).toContain('systeemkaart-combinatie-tabel');
      expect(htmlNl).toContain('AB85');
      expect(htmlNl).toContain('Nooit onder Aas');

      // EN
      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        React.createElement(
          I18nProvider,
          null,
          React.createElement(SysteemkaartPdfView, { data: pdfData, initieleVariant: 'uitgebreid' })
        )
      );
      expect(htmlEn).toContain('systeemkaart-combinatie-tabel');
      expect(htmlEn).toContain('Never under Ace');

      // FR
      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        React.createElement(
          I18nProvider,
          null,
          React.createElement(SysteemkaartPdfView, { data: pdfData, initieleVariant: 'uitgebreid' })
        )
      );
      expect(htmlFr).toContain('systeemkaart-combinatie-tabel');
      expect(htmlFr).toContain('Jamais sous l');

      stelActieveTaalIn('nl');
    });
  });
});
