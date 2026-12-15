import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CUSTOM_CONVENTION_EXAMPLES,
  maakKopieVoorToevoegen,
} from '../src/data/customConventionExamples';
import {
  genereerSandboxHand,
  parseSandboxAuction,
  parseSandboxHand,
  testCustomConventionsInSandbox,
} from '../src/engine/customConventionSandbox';
import { validateConventionJson } from '../src/types/customConventions';
import { CustomConventionsStore } from '../src/storage/customConventionsStore';
import { setActieveCustomConventions } from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { CustomConventionsPanel } from '../src/ui/components/convention/CustomConventionsPanel';
import { APP_SESSION } from '../src/config/version';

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

describe('Sessie 380 — Modulaire Eigen Conventies via JSON (Fase 3: Mini-Sandbox & Voorbeeld-bibliotheek)', () => {
  beforeEach(() => {
    setActieveCustomConventions([]);
  });

  afterEach(() => {
    setActieveCustomConventions([]);
  });

  describe('1. Voorbeeld-bibliotheek (CUSTOM_CONVENTION_EXAMPLES)', () => {
    it('bevat minimaal 4 kant-en-klare voorbeelden (Stayman, Jacoby Transfers, 4e kleur forcing, clubafspraak) die elk slagen voor validateConventionJson', () => {
      expect(CUSTOM_CONVENTION_EXAMPLES.length).toBeGreaterThanOrEqual(4);

      const ids = CUSTOM_CONVENTION_EXAMPLES.map((ex) => ex.id);
      expect(ids).toContain('example-stayman-1nt');
      expect(ids).toContain('example-jacoby-transfers-1nt');
      expect(ids).toContain('example-fourth-suit-forcing');
      expect(ids).toContain('example-inverted-minor-1c');

      for (const voorbeeld of CUSTOM_CONVENTION_EXAMPLES) {
        expect(voorbeeld.title.nl.trim().length).toBeGreaterThan(0);
        expect(voorbeeld.title.en.trim().length).toBeGreaterThan(0);
        expect(voorbeeld.title.fr.trim().length).toBeGreaterThan(0);
        expect(voorbeeld.summary.nl.trim().length).toBeGreaterThan(0);
        expect(voorbeeld.summary.en.trim().length).toBeGreaterThan(0);
        expect(voorbeeld.summary.fr.trim().length).toBeGreaterThan(0);

        const validatie = validateConventionJson(JSON.stringify(voorbeeld.definition), 'nl');
        expect(validatie.valid).toBe(true);

        // Elke meegeleverde voorbeeldhand is een geldige 13-kaarten hand die ook echt matcht wanneer ingeschakeld
        const actiefVoorbeeld = maakKopieVoorToevoegen(voorbeeld, true);
        const sandboxRes = testCustomConventionsInSandbox({
          handInput: voorbeeld.sampleScenario.hand,
          auctionText: voorbeeld.sampleScenario.auctionText,
          vulnerability: voorbeeld.sampleScenario.vulnerability,
          conventions: [actiefVoorbeeld],
          taal: 'nl',
        });
        expect(sandboxRes.ok).toBe(true);
        if (sandboxRes.ok) {
          expect(sandboxRes.source).toBe('custom');
          expect(sandboxRes.isLegal).toBe(true);
          expect(sandboxRes.matchedConvention?.id).toBe(actiefVoorbeeld.id);
        }
      }
    });

    it('voegt een voorbeeld via maakKopieVoorToevoegen standaard uitgeschakeld en onafhankelijk gekloond toe aan de store', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });
      const stayman = CUSTOM_CONVENTION_EXAMPLES.find((e) => e.id === 'example-stayman-1nt')!;

      const kopie = maakKopieVoorToevoegen(stayman);
      expect(kopie.enabled).toBe(false);
      expect(kopie).not.toBe(stayman.definition);

      const opgeslagen = store.slaConventieOp(kopie);
      expect(opgeslagen.id).toBe('example-stayman-1nt');
      expect(opgeslagen.enabled).toBe(false);
      expect(store.laadAlleConventies()).toHaveLength(1);
      expect(store.laadIngeschakeldeConventies()).toHaveLength(0);
    });
  });

  describe('2. Pure Sandbox-parsers, handgenerator & evaluator', () => {
    it('parset geldige handen in NL (H/V/B), EN (K/Q/J) en FR (R/D/V) en weigert ongeldige aantallen of dubbele kaarten', () => {
      const nlHand = parseSandboxHand({ S: 'HB84', H: 'V95', D: 'A73', C: '842' }, 'nl');
      expect(nlHand.ok).toBe(true);
      if (nlHand.ok) {
        expect(nlHand.hand).toHaveLength(13);
        expect(nlHand.hcp).toBe(10); // K(3)+J(1)+Q(2)+A(4) = 10
      }

      const enHand = parseSandboxHand({ S: 'KJ84', H: 'Q95', D: 'A73', C: '842' }, 'en');
      expect(enHand.ok).toBe(true);
      if (enHand.ok) {
        expect(enHand.hand).toHaveLength(13);
        expect(enHand.hcp).toBe(10);
      }

      const frHand = parseSandboxHand({ S: 'RV84', H: 'D95', D: 'A73', C: '842' }, 'fr');
      expect(frHand.ok).toBe(true);
      if (frHand.ok) {
        expect(frHand.hand).toHaveLength(13);
        expect(frHand.hcp).toBe(10);
      }

      const teKort = parseSandboxHand({ S: 'AKQ', H: 'Q95', D: 'A73', C: '842' }, 'nl');
      expect(teKort.ok).toBe(false);

      const dubbel = parseSandboxHand({ S: 'AA84', H: 'Q95', D: 'A73', C: '842' }, 'en');
      expect(dubbel.ok).toBe(false);
    });

    it('genereert deterministisch een geldige 13-kaarten hand bij geïnjecteerde RNG', () => {
      let seed = 42;
      const seededRng = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      const handInput = genereerSandboxHand(seededRng);
      const parsed = parseSandboxHand(handInput, 'en');
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.hand).toHaveLength(13);
      }
    });

    it('parset biedverlopen (1SA - Pas, 1♣ - Pas - 1♥ - Pas - 1♠ - Pas, leeg) en vangt illegale veilingen af', () => {
      const okStayman = parseSandboxAuction('1SA - Pas', 'nl');
      expect(okStayman.ok).toBe(true);
      if (okStayman.ok) {
        expect(okStayman.bids).toHaveLength(2);
        expect(okStayman.bids[0].niveau).toBe(1);
        expect(okStayman.bids[0].kleur).toBe(BiedKleur.SansAtout);
        expect(okStayman.bids[1].type).toBe(BodType.Pas);
      }

      const leeg = parseSandboxAuction('', 'nl');
      expect(leeg.ok).toBe(true);
      if (leeg.ok) {
        expect(leeg.bids).toHaveLength(0);
      }

      const illegaal = parseSandboxAuction('2H - 1S', 'en');
      expect(illegaal.ok).toBe(false);
    });

    it('toont custom match met bod, legaliteit, alert, uitleg en regelnaam, of valt duidelijk terug op de standaard biedengine', () => {
      const stayman = maakKopieVoorToevoegen(
        CUSTOM_CONVENTION_EXAMPLES.find((e) => e.id === 'example-stayman-1nt')!,
        true
      );

      // Match: ♠ KJ84 ♥ Q95 ♦ A73 ♣ 842 (10 HCP, 4♠) na 1SA - Pas -> 2♣ Stayman
      const matchRes = testCustomConventionsInSandbox({
        handInput: { S: 'KJ84', H: 'Q95', D: 'A73', C: '842' },
        auctionText: '1SA - Pas',
        vulnerability: 'none',
        conventions: [stayman],
        taal: 'nl',
      });
      expect(matchRes.ok).toBe(true);
      if (matchRes.ok) {
        expect(matchRes.source).toBe('custom');
        expect(matchRes.isLegal).toBe(true);
        expect(matchRes.bid.niveau).toBe(2);
        expect(matchRes.bid.kleur).toBe(BiedKleur.Klaveren);
        expect(matchRes.alert).toBe(true);
        expect(matchRes.explanation.length).toBeGreaterThan(0);
        expect(matchRes.matchedConvention?.id).toBe('example-stayman-1nt');
      }

      // Geen match (4-3-3-3 met 6 HCP zonder 4-kaart hoog -> valt terug op standaard biedengine)
      const fallbackRes = testCustomConventionsInSandbox({
        handInput: { S: '984', H: 'Q95', D: 'K732', C: '842' },
        auctionText: '1SA - Pas',
        vulnerability: 'we',
        conventions: [stayman],
        taal: 'nl',
      });
      expect(fallbackRes.ok).toBe(true);
      if (fallbackRes.ok) {
        expect(fallbackRes.source).toBe('standard');
        expect(fallbackRes.matchedConvention).toBeNull();
        expect(fallbackRes.isLegal).toBe(true);
        expect(fallbackRes.bid.type).toBe(BodType.Pas);
      }
    });
  });

  describe('3. UI-integratie (Voorbeeld-bibliotheek & Sandbox) en drietaligheid (NL/EN/FR)', () => {
    it('heeft 100% gelijke vertaalsleutels in NL, EN en FR voor eigenConventies incl. voorbeelden en sandbox', () => {
      const nlKeys = verzamelSleutels(nlVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const enKeys = verzamelSleutels(enVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const frKeys = verzamelSleutels(frVertalingen.eigenConventies as unknown as Record<string, unknown>);

      expect(nlKeys.length).toBeGreaterThanOrEqual(45);
      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);
    });

    it('rendert zowel de voorbeeld-bibliotheek als de "Test je conventie"-sandbox in CustomConventionsPanel in NL, EN en FR', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });
      const stayman = maakKopieVoorToevoegen(
        CUSTOM_CONVENTION_EXAMPLES.find((e) => e.id === 'example-stayman-1nt')!,
        true
      );
      store.slaConventieOp(stayman);

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );

      // Voorbeeld-bibliotheek aanwezig met alle 4 sjablonen en actieknoppen
      expect(htmlNl).toContain('data-testid="custom-convention-examples"');
      expect(htmlNl).toContain('data-testid="example-card-example-stayman-1nt"');
      expect(htmlNl).toContain('data-testid="example-preview-example-stayman-1nt"');
      expect(htmlNl).toContain('data-testid="example-copy-example-stayman-1nt"');
      expect(htmlNl).toContain('data-testid="example-add-example-stayman-1nt"');
      expect(htmlNl).toContain('data-testid="example-card-example-jacoby-transfers-1nt"');
      expect(htmlNl).toContain('data-testid="example-card-example-fourth-suit-forcing"');
      expect(htmlNl).toContain('data-testid="example-card-example-inverted-minor-1c"');

      // Mini-sandbox aanwezig met handvelden, veiling, kwetsbaarheid, generator en direct resultaat
      expect(htmlNl).toContain('data-testid="custom-convention-sandbox"');
      expect(htmlNl).toContain('data-testid="sandbox-suit-S"');
      expect(htmlNl).toContain('data-testid="sandbox-suit-H"');
      expect(htmlNl).toContain('data-testid="sandbox-suit-D"');
      expect(htmlNl).toContain('data-testid="sandbox-suit-C"');
      expect(htmlNl).toContain('data-testid="sandbox-auction-input"');
      expect(htmlNl).toContain('data-testid="sandbox-vulnerability-select"');
      expect(htmlNl).toContain('data-testid="sandbox-random-hand-btn"');
      expect(htmlNl).toContain('data-testid="sandbox-result-card"');

      // MyBridge Classic Light: geen donkere light-mode vlakken zonder dark:-prefix
      expect(htmlNl).not.toMatch(/class="[^"]*(?<!dark:)bg-slate-900/);

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Test your convention');
      expect(htmlEn).toContain('Example library');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Tester votre convention');
      expect(htmlFr).toContain('Bibliothèque d’exemples');
    });

    it('houdt versienummer synchroon op Sessie 380+', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(380);
    });
  });
});
