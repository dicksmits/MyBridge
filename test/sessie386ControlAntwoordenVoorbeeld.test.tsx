import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CUSTOM_CONVENTION_EXAMPLES,
  maakKopieVoorToevoegen,
  resolveVoorbeeldDefinitieVoorTaal,
} from '../src/data/customConventionExamples';
import { testCustomConventionsInSandbox } from '../src/engine/customConventionSandbox';
import { validateConventionJson } from '../src/types/customConventions';
import { evaluateCustomConventions } from '../src/engine/customConventionsEvaluator';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActieveCustomConventions,
  setActieveCustomConventions,
} from '../src/engine/biddingEngine';
import { CustomConventionsStore } from '../src/storage/customConventionsStore';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { CustomConventionsPanel } from '../src/ui/components/convention/CustomConventionsPanel';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakMockStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function maakHand(s: string, h: string, d: string, c: string): Hand {
  const mapRang = (ch: string): Rang => {
    switch (ch.toUpperCase()) {
      case 'A':
        return Rang.Aas;
      case 'K':
        return Rang.Heer;
      case 'Q':
        return Rang.Vrouw;
      case 'J':
        return Rang.Boer;
      case 'T':
        return Rang.Tien;
      case '9':
        return Rang.Negen;
      case '8':
        return Rang.Acht;
      case '7':
        return Rang.Zeven;
      case '6':
        return Rang.Zes;
      case '5':
        return Rang.Vijf;
      case '4':
        return Rang.Vier;
      case '3':
        return Rang.Drie;
      case '2':
        return Rang.Twee;
      default:
        throw new Error(`Onbekende rang: ${ch}`);
    }
  };
  const kaarten: Kaart[] = [];
  const voegToe = (str: string, kleur: Kleur) => {
    for (const ch of str) {
      kaarten.push({ kleur, rang: mapRang(ch) });
    }
  };
  voegToe(s, Kleur.Schoppen);
  voegToe(h, Kleur.Harten);
  voegToe(d, Kleur.Ruiten);
  voegToe(c, Kleur.Klaveren);
  return kaarten;
}

function verzamelSleutels(obj: Record<string, unknown>, prefix = ''): string[] {
  const sleutels: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const pad = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      sleutels.push(...verzamelSleutels(v as Record<string, unknown>, pad));
    } else {
      sleutels.push(pad);
    }
  }
  return sleutels.sort();
}

describe('Sessie 386 — Laadbare voorbeeldconventie: Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)', () => {
  beforeEach(() => {
    setActieveCustomConventions([]);
  });

  afterEach(() => {
    setActieveCustomConventions([]);
  });

  describe('1. Voorbeelddefinitie & Schema-validatie (controlsMin / controlsMax)', () => {
    it('bevat example-control-responses-2c in CUSTOM_CONVENTION_EXAMPLES met volledige NL/EN/FR titels en geldige JSON-validatie', () => {
      const voorbeeld = CUSTOM_CONVENTION_EXAMPLES.find(
        (ex) => ex.id === 'example-control-responses-2c'
      );
      expect(voorbeeld).toBeDefined();
      if (!voorbeeld) return;

      expect(voorbeeld.title.nl).toBe('Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)');
      expect(voorbeeld.title.en).toBe('Control-showing responses to strong 2♣ (Ace = 2, King = 1)');
      expect(voorbeeld.title.fr).toBe('Réponses aux contrôles après 2♣ fort (As = 2, Roi = 1)');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const gelokaliseerd = resolveVoorbeeldDefinitieVoorTaal(voorbeeld, taal);
        expect(gelokaliseerd.name).toBe(voorbeeld.title[taal]);
        const validatie = validateConventionJson(JSON.stringify(gelokaliseerd), taal);
        expect(validatie.valid).toBe(true);
        if (validatie.valid) {
          expect(validatie.convention.rules).toHaveLength(7);
          expect(validatie.convention.rules.map((r) => r.then.bid)).toEqual([
            '2D',
            '2H',
            '2S',
            '2NT',
            '3C',
            '3D',
            '3H',
          ]);
        }
      }
    });

    it('valideert controlsMin/controlsMax streng op bereik (0..12) en tegenstrijdige grenzen in NL/EN/FR', () => {
      const teHoog = {
        id: 'test-controls-range',
        name: 'Controls range',
        description: 'Test out of range',
        enabled: true,
        priority: 100,
        rules: [
          {
            when: {
              auctionSequence: ['2C', 'Pass'],
              seatRole: 'responder',
              controlsMin: 13,
            },
            then: {
              bid: '3H',
              alert: true,
              explanation: 'Te veel controls',
            },
          },
        ],
      };

      const foutBereik = validateConventionJson(teHoog, 'nl');
      expect(foutBereik.valid).toBe(false);
      if (!foutBereik.valid) {
        expect(foutBereik.errors.some((e) => e.path === 'rules[0].when.controlsMin' && e.code === 'OUT_OF_RANGE')).toBe(
          true
        );
      }

      const tegenstrijdig = {
        id: 'test-controls-contradictory',
        name: 'Controls min > max',
        description: 'Test contradictory range',
        enabled: true,
        priority: 100,
        rules: [
          {
            when: {
              auctionSequence: ['2C', 'Pass'],
              seatRole: 'responder',
              controlsMin: 4,
              controlsMax: 2,
            },
            then: {
              bid: '3C',
              alert: true,
              explanation: 'Ongeldig bereik',
            },
          },
        ],
      };

      const foutTegenstrijdig = validateConventionJson(tegenstrijdig, 'en');
      expect(foutTegenstrijdig.valid).toBe(false);
      if (!foutTegenstrijdig.valid) {
        expect(foutTegenstrijdig.errors.some((e) => e.code === 'CONTRADICTORY_RANGE')).toBe(true);
      }
    });
  });

  describe('2. Biedgedrag bij 0, 1, 2, 3, 4, 5 en 6+ controlepunten (Evaluator, Sandbox & Biedengine)', () => {
    const contextNa2Klaveren = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south' }
    );

    const contextMetVoorafgaandePas = bepaalBiedContext(
      [
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ],
      { speler: 'south' }
    );

    it('kiest exact het juiste gealerteerde control-bod voor 0 t/m 6+ controlepunten', () => {
      const voorbeeld = CUSTOM_CONVENTION_EXAMPLES.find(
        (ex) => ex.id === 'example-control-responses-2c'
      )!;
      const actief = maakKopieVoorToevoegen(voorbeeld, true, 'nl');

      const testGevallen: Array<{
        naam: string;
        hand: Hand;
        verwachtNiveau: number;
        verwachteKleur: BiedKleur;
        verwachtIsSa?: boolean;
      }> = [
        {
          naam: '0 controls (0A, 0H) -> 2♦',
          hand: maakHand('Q854', 'J97', 'Q84', 'J93'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.Ruiten,
        },
        {
          naam: '1 control (1H) -> 2♥',
          hand: maakHand('K854', 'J97', 'Q84', '953'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.Harten,
        },
        {
          naam: '2 controls (1A) -> 2♠',
          hand: maakHand('A854', 'J97', 'Q84', '953'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.Schoppen,
        },
        {
          naam: '2 controls (2H) -> 2♠',
          hand: maakHand('K854', 'K97', 'Q84', '953'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.Schoppen,
        },
        {
          naam: '3 controls (1A + 1H) -> 2SA',
          hand: maakHand('A854', 'K97', 'Q84', '953'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.SansAtout,
          verwachtIsSa: true,
        },
        {
          naam: '3 controls (3H) -> 2SA',
          hand: maakHand('K854', 'K97', 'K84', '953'),
          verwachtNiveau: 2,
          verwachteKleur: BiedKleur.SansAtout,
          verwachtIsSa: true,
        },
        {
          naam: '4 controls (2A) -> 3♣',
          hand: maakHand('A854', 'A97', 'Q84', '953'),
          verwachtNiveau: 3,
          verwachteKleur: BiedKleur.Klaveren,
        },
        {
          naam: '4 controls (1A + 2H) -> 3♣',
          hand: maakHand('A854', 'K97', 'K84', '953'),
          verwachtNiveau: 3,
          verwachteKleur: BiedKleur.Klaveren,
        },
        {
          naam: '5 controls (2A + 1H) -> 3♦',
          hand: maakHand('A854', 'A97', 'K84', '953'),
          verwachtNiveau: 3,
          verwachteKleur: BiedKleur.Ruiten,
        },
        {
          naam: '6+ controls (3A) -> 3♥',
          hand: maakHand('A854', 'A97', 'A84', '953'),
          verwachtNiveau: 3,
          verwachteKleur: BiedKleur.Harten,
        },
      ];

      for (const geval of testGevallen) {
        const match = evaluateCustomConventions([actief], geval.hand, contextNa2Klaveren);
        expect(match, geval.naam).not.toBeNull();
        expect(match?.bid.niveau, geval.naam).toBe(geval.verwachtNiveau);
        expect(match?.bid.kleur, geval.naam).toBe(geval.verwachteKleur);
        expect(match?.alert, geval.naam).toBe(true);
        if (geval.verwachtIsSa) {
          expect(match?.bid.isSansAtout, geval.naam).toBe(true);
        }

        // Ook met voorafgaande pas voor 2♣-opening
        const matchNaPas = evaluateCustomConventions([actief], geval.hand, contextMetVoorafgaandePas);
        expect(matchNaPas?.bid.niveau, `${geval.naam} na voorafgaande pas`).toBe(geval.verwachtNiveau);
        expect(matchNaPas?.bid.kleur, `${geval.naam} na voorafgaande pas`).toBe(geval.verwachteKleur);
      }
    });

    it('werkt direct aan tafel via bepaalBieding en in de live sandbox na 1-klik laden en activeren', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: true });
      const voorbeeld = CUSTOM_CONVENTION_EXAMPLES.find(
        (ex) => ex.id === 'example-control-responses-2c'
      )!;

      // 1-klik laden & activeren: opslaan met enabled=true synchroniseert direct met de biedengine
      const actiefVoorbeeld = maakKopieVoorToevoegen(voorbeeld, true, 'nl');
      store.slaConventieOp(actiefVoorbeeld, 'nl');
      expect(getActieveCustomConventions().map((c) => c.id)).toContain('example-control-responses-2c');

      // Aan tafel: ♠ A95 ♥ K84 ♦ 8732 ♣ 964 = 1 Aas + 1 Heer = 3 controls -> 2SA
      const hand3Controls = maakHand('A95', 'K84', '8732', '964');
      const engineRes = bepaalBieding(hand3Controls, contextNa2Klaveren);
      expect(engineRes.bod.type).toBe(BodType.Bod);
      expect(engineRes.bod.niveau).toBe(2);
      expect(engineRes.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(engineRes.bod.alert).toBe(true);
      expect(engineRes.analyse.herkomst.familieId).toBe('example-control-responses-2c');

      // Live sandbox in EN: 2 controls (2K) -> 2♠ met Engelse uitleg
      const actiefEn = maakKopieVoorToevoegen(voorbeeld, true, 'en');
      const sandboxRes = testCustomConventionsInSandbox({
        handInput: { S: 'K95', H: 'K84', D: '8732', C: '964' },
        auctionText: '2♣ - Pass',
        vulnerability: 'none',
        conventions: [actiefEn],
        taal: 'en',
      });
      expect(sandboxRes.ok).toBe(true);
      if (sandboxRes.ok) {
        expect(sandboxRes.source).toBe('custom');
        expect(sandboxRes.isLegal).toBe(true);
        expect(sandboxRes.bid.niveau).toBe(2);
        expect(sandboxRes.bid.kleur).toBe(BiedKleur.Schoppen);
        expect(sandboxRes.alert).toBe(true);
        expect(sandboxRes.explanation).toContain('2 controls');
      }
    });

    it('vult niet ten onrechte in bij gestoorde veiling (volgbod van tegenpartij na 2♣)', () => {
      const voorbeeld = CUSTOM_CONVENTION_EXAMPLES.find(
        (ex) => ex.id === 'example-control-responses-2c'
      )!;
      const actief = maakKopieVoorToevoegen(voorbeeld, true, 'nl');
      const gestoordeContext = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'east' },
        ],
        { speler: 'south' }
      );
      const hand = maakHand('A95', 'K84', '8732', '964');
      expect(evaluateCustomConventions([actief], hand, gestoordeContext)).toBeNull();
    });
  });

  describe('3. UI-integratie (1-klik laden & activeren, NL/EN/FR) & Sessie-versie', () => {
    it('houdt 100% gelijke vertaalsleutels in NL, EN en FR voor eigenConventies', () => {
      const nlKeys = verzamelSleutels(nlVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const enKeys = verzamelSleutels(enVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const frKeys = verzamelSleutels(frVertalingen.eigenConventies as unknown as Record<string, unknown>);

      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);
    });

    it('toont Control-antwoorden na sterke 2♣ met 1-klik "Laden & activeren"-knop in NL, EN en FR', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlNl).toContain('data-testid="example-card-example-control-responses-2c"');
      expect(htmlNl).toContain('data-testid="example-activate-example-control-responses-2c"');
      expect(htmlNl).toContain('Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)');

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Control-showing responses to strong 2♣ (Ace = 2, King = 1)');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Réponses aux contrôles après 2♣ fort (As = 2, Roi = 1)');
    });

    it('heeft APP_SESSION 386+ en behoudt APP_VERSION Alpha 1.0.0', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(386);
      expect(APP_VERSION).toBe('Alpha 1.0.0');
    });
  });
});
