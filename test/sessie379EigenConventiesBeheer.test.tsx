import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CUSTOM_CONVENTIONS_STORAGE_KEY,
  CustomConventionsStore,
  customConventionsStore,
} from '../src/storage/customConventionsStore';
import {
  BEKENDE_OPSLAG_SLEUTELS,
  PersistentStorageService,
  maakInMemoryIndexedDB,
} from '../src/services/persistentStorage';
import { UserPreferencesStore } from '../src/stores/userPreferencesStore';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActieveCustomConventions,
  setActieveCustomConventions,
} from '../src/engine/biddingEngine';
import { kiesBiedingMetTrace } from '../src/engine/bridge/tracing';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import type { ConventionDefinition } from '../src/types/customConventions';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import {
  CustomConventionsPanel,
  maakConventieExportBestandsnaam,
} from '../src/ui/components/convention/CustomConventionsPanel';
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

function maakHand(s: string, h: string, d: string, c: string): Hand {
  const rangMap: Record<string, Rang> = {
    A: Rang.Aas,
    K: Rang.Heer,
    Q: Rang.Vrouw,
    J: Rang.Boer,
    T: Rang.Tien,
    '9': Rang.Negen,
    '8': Rang.Acht,
    '7': Rang.Zeven,
    '6': Rang.Zes,
    '5': Rang.Vijf,
    '4': Rang.Vier,
    '3': Rang.Drie,
    '2': Rang.Twee,
  };
  const kaarten: Kaart[] = [];
  const voegToe = (str: string, kleur: Kleur) => {
    for (const ch of str) {
      kaarten.push({ kleur, rang: rangMap[ch] });
    }
  };
  voegToe(s, Kleur.Schoppen);
  voegToe(h, Kleur.Harten);
  voegToe(d, Kleur.Ruiten);
  voegToe(c, Kleur.Klaveren);
  return kaarten;
}

const PUPPET_STAYMAN_CONVENTIE: ConventionDefinition = {
  id: 'custom-puppet-stayman',
  name: 'Puppet Stayman 3♣',
  description: 'Vraagt naar 4- of 5-kaart hoog na 1SA met 3♣.',
  author: 'Club A',
  version: '1.0',
  enabled: true,
  priority: 120,
  rules: [
    {
      id: 'puppet-3c',
      name: 'Puppet Stayman 3♣ na 1SA',
      when: {
        auctionSequence: ['1NT', 'Pass'],
        seatRole: 'responder',
        hcpMin: 8,
        suitLength: { anyMajor: { min: 4 } },
      },
      then: {
        bid: '3C',
        alert: true,
        explanation: 'Puppet Stayman: vraagt naar 4- of 5-kaart hoog.',
        forcing: 'one_round',
      },
    },
  ],
};

const TWEEDE_CONVENTIE: ConventionDefinition = {
  id: 'custom-texas-4d',
  name: 'Texas Transfer 4♦',
  description: 'Directe transfer naar 4♥ na 1SA met 6+ harten.',
  enabled: false,
  priority: 95,
  rules: [
    {
      id: 'texas-4d',
      name: '4♦ transfer naar 4♥',
      when: {
        auctionSequence: ['1NT', 'Pass'],
        seatRole: 'responder',
        hcpMin: 9,
        suitLength: { H: { min: 6 } },
      },
      then: {
        bid: '4D',
        alert: true,
        explanation: 'Texas Transfer: belooft 6+ harten, verzoekt 4♥.',
        forcing: 'game',
      },
    },
  ],
};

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

describe('Sessie 379 — Modulaire Eigen Conventies via JSON (Fase 2: Opslag, Engine-koppeling & Beheer-UI)', () => {
  beforeEach(() => {
    setActieveCustomConventions([]);
  });

  afterEach(() => {
    setActieveCustomConventions([]);
  });

  describe('1. Persistente opslag & veilig corruptieherstel (CustomConventionsStore)', () => {
    it('registreert de opslagsleutel in BEKENDE_OPSLAG_SLEUTELS voor IndexedDB/localStorage', () => {
      expect(BEKENDE_OPSLAG_SLEUTELS).toContain(CUSTOM_CONVENTIONS_STORAGE_KEY);
    });

    it('slaat conventies persistent op, sorteert op prioriteit, schakelt aan/uit, exporteert en ondersteunt verwijderen + undo', async () => {
      const mockStorage = maakMockStorage();
      const pStorage = new PersistentStorageService();
      await pStorage.initialiseer({
        indexedDB: maakInMemoryIndexedDB(),
        localStorage: mockStorage,
        forceerHerinitialisatie: true,
      });

      const store = new CustomConventionsStore(mockStorage, pStorage, { syncEngine: false });

      const import1 = store.importeerUitJson(JSON.stringify(TWEEDE_CONVENTIE), 'nl');
      expect(import1.ok).toBe(true);
      const import2 = store.importeerUitJson(JSON.stringify(PUPPET_STAYMAN_CONVENTIE), 'nl');
      expect(import2.ok).toBe(true);

      // Gesorteerd van hoge naar lage prioriteit
      const alle = store.laadAlleConventies();
      expect(alle.map((c) => c.id)).toEqual(['custom-puppet-stayman', 'custom-texas-4d']);

      // Alleen ingeschakelde conventies
      expect(store.laadIngeschakeldeConventies().map((c) => c.id)).toEqual([
        'custom-puppet-stayman',
      ]);

      // Aan/uit-schakelaar
      const omgezet = store.zetIngeschakeld('custom-texas-4d', true);
      expect(omgezet?.enabled).toBe(true);
      expect(store.laadIngeschakeldeConventies()).toHaveLength(2);

      // Export naar valide JSON
      const exported = store.exporteerNaarJson('custom-puppet-stayman');
      const parsed = JSON.parse(exported) as ConventionDefinition;
      expect(parsed.id).toBe('custom-puppet-stayman');
      expect(parsed.rules).toHaveLength(1);

      // Verwijderen + herstellen (Undo)
      const verwijderd = store.verwijderConventie('custom-puppet-stayman');
      expect(verwijderd?.id).toBe('custom-puppet-stayman');
      expect(store.laadAlleConventies().map((c) => c.id)).toEqual(['custom-texas-4d']);

      store.herstelConventie(verwijderd!);
      expect(store.laadAlleConventies().map((c) => c.id)).toEqual([
        'custom-puppet-stayman',
        'custom-texas-4d',
      ]);

      // Persistent over nieuwe instantie met dezelfde storage
      const herladenStore = new CustomConventionsStore(mockStorage, pStorage, { syncEngine: false });
      expect(herladenStore.laadAlleConventies()).toHaveLength(2);
    });

    it('herstelt corrupte JSON-opslag en deels ongeldige entries veilig zonder crash en meldt dit in NL/EN/FR', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });

      // Geval A: volledig ongeldige JSON-syntaxis
      mockStorage.setItem(CUSTOM_CONVENTIONS_STORAGE_KEY, '{corrupte-json');
      const resA = store.laadConventiesMetStatus('nl');
      expect(resA.conventies).toEqual([]);
      expect(resA.hersteld).toBe(true);
      expect(resA.verwijderdeEntries).toBeGreaterThan(0);
      expect(resA.melding).toBeTruthy();

      // Storage is opgeschoond zodat volgende load schoon is
      const naHerstel = store.laadConventiesMetStatus('nl');
      expect(naHerstel.hersteld).toBe(false);

      // Geval B: mix van 1 geldige conventie en 2 corrupte entries
      mockStorage.setItem(
        CUSTOM_CONVENTIONS_STORAGE_KEY,
        JSON.stringify([
          PUPPET_STAYMAN_CONVENTIE,
          { id: 'kapot', name: 'Geen regels', description: 'stuk', enabled: true, priority: 10, rules: [] },
          'geen-object',
        ])
      );
      const resEn = store.laadConventiesMetStatus('en');
      expect(resEn.conventies).toHaveLength(1);
      expect(resEn.conventies[0].id).toBe('custom-puppet-stayman');
      expect(resEn.hersteld).toBe(true);
      expect(resEn.verwijderdeEntries).toBe(2);
      expect(resEn.melding).toContain('2');

      // Geval C: ongeldig root-type in FR
      mockStorage.setItem(CUSTOM_CONVENTIONS_STORAGE_KEY, JSON.stringify({ geen: 'array' }));
      const resFr = store.laadConventiesMetStatus('fr');
      expect(resFr.conventies).toEqual([]);
      expect(resFr.hersteld).toBe(true);
      expect(resFr.melding).toBeTruthy();
    });

    it('weigert ongeldige JSON bij importeerUitJson zonder opgeslagen conventies aan te tasten', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });
      store.slaConventieOp(PUPPET_STAYMAN_CONVENTIE);

      const foutRes = store.importeerUitJson('{ "id": "x", "rules": [] }', 'nl');
      expect(foutRes.ok).toBe(false);
      if (!foutRes.ok) {
        expect(foutRes.errors.length).toBeGreaterThan(0);
      }
      expect(store.laadAlleConventies()).toHaveLength(1);
    });
  });

  describe('2. Automatische koppeling met de biedengine tijdens het spelen', () => {
    it('koppelt ingeschakelde conventies automatisch aan bepaalBieding en kiesBiedingMetTrace (incl. alert en uitleg)', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: true });

      const hand = maakHand('KJ84', 'Q732', 'K5', '842');
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      // Import activeert direct in de engine
      const resImport = store.importeerUitJson(JSON.stringify(PUPPET_STAYMAN_CONVENTIE), 'nl');
      expect(resImport.ok).toBe(true);
      expect(getActieveCustomConventions()).toHaveLength(1);

      const engineRes = bepaalBieding(hand, ctx);
      expect(engineRes.bod.niveau).toBe(3);
      expect(engineRes.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(engineRes.bod.alert).toBe(true);
      expect(engineRes.bod.uitleg).toContain('Puppet Stayman');

      // Ook tijdens robotspel via kiesBiedingMetTrace blijven alert en uitleg behouden
      const traceRes = kiesBiedingMetTrace(hand, ctx);
      expect(traceRes.bid.niveau).toBe(3);
      expect(traceRes.bid.kleur).toBe(BiedKleur.Klaveren);
      expect(traceRes.bid.alert).toBe(true);
      expect(traceRes.bid.uitleg).toContain('Puppet Stayman');
      expect(traceRes.trace.selectedBid.alert).toBe(true);

      // Uitschakelen schakelt conventie direct uit in de engine -> terug naar standaard 2♣
      store.zetIngeschakeld('custom-puppet-stayman', false);
      expect(getActieveCustomConventions()).toHaveLength(0);
      const standaardRes = bepaalBieding(hand, ctx);
      expect(standaardRes.bod.niveau).toBe(2);
      expect(standaardRes.bod.kleur).toBe(BiedKleur.Klaveren);
    });

    it('hydrateert opgeslagen eigen conventies automatisch bij userPreferencesStore.initialiseer()', async () => {
      const mockStorage = maakMockStorage();
      const pStorage = new PersistentStorageService();
      await pStorage.initialiseer({
        indexedDB: maakInMemoryIndexedDB(),
        localStorage: mockStorage,
        forceerHerinitialisatie: true,
      });

      await pStorage.schrijfItem(CUSTOM_CONVENTIONS_STORAGE_KEY, [PUPPET_STAYMAN_CONVENTIE]);
      const biddingStore = new UserBiddingSystemStore(mockStorage, pStorage);
      const customStore = new CustomConventionsStore(mockStorage, pStorage, { syncEngine: true });
      const prefsStore = new UserPreferencesStore({
        persistentStorage: pStorage,
        biddingSystemStore: biddingStore,
        customConventionsStore: customStore,
      });

      setActieveCustomConventions([]);
      await prefsStore.initialiseer();

      expect(getActieveCustomConventions().map((c) => c.id)).toEqual(['custom-puppet-stayman']);
    });
  });

  describe('3. Beheer-UI "Eigen conventies (JSON)" & volledige drietaligheid (NL/EN/FR)', () => {
    it('heeft 100% gelijke vertaalsleutels in NL, EN en FR voor eigenConventies en tablabel', () => {
      expect(nlVertalingen.biedsysteem.eigenConventiesTab).toBeTruthy();
      expect(enVertalingen.biedsysteem?.eigenConventiesTab).toBeTruthy();
      expect(frVertalingen.biedsysteem?.eigenConventiesTab).toBeTruthy();

      const nlKeys = verzamelSleutels(nlVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const enKeys = verzamelSleutels(enVertalingen.eigenConventies as unknown as Record<string, unknown>);
      const frKeys = verzamelSleutels(frVertalingen.eigenConventies as unknown as Record<string, unknown>);

      expect(nlKeys.length).toBeGreaterThanOrEqual(20);
      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);
    });

    it('toont het tabblad "Eigen conventies (JSON)" in ConventionManagerView zonder de tabvolgorde te breken', () => {
      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ConventionManagerView
            initieleWeergave="overzicht"
            initieleOverzichtTab="eigen-conventies"
          />
        </I18nProvider>
      );

      expect(htmlNl).toContain('data-testid="overzicht-tab-systemen"');
      expect(htmlNl).toContain('data-testid="overzicht-tab-conventies"');
      expect(htmlNl).toContain('data-testid="overzicht-tab-voorbeeldsystemen"');
      expect(htmlNl).toContain('data-testid="overzicht-tab-eigen-conventies"');
      expect(htmlNl).toContain('Eigen conventies (JSON)');
      expect(htmlNl).toContain('data-testid="custom-conventions-panel"');

      const posSystemen = htmlNl.indexOf('data-testid="overzicht-tab-systemen"');
      const posConventies = htmlNl.indexOf('data-testid="overzicht-tab-conventies"');
      const posVoorbeelden = htmlNl.indexOf('data-testid="overzicht-tab-voorbeeldsystemen"');
      const posEigen = htmlNl.indexOf('data-testid="overzicht-tab-eigen-conventies"');
      expect(posSystemen).toBeLessThan(posConventies);
      expect(posConventies).toBeLessThan(posVoorbeelden);
      expect(posVoorbeelden).toBeLessThan(posEigen);
    });

    it('rendert overzicht met naam, omschrijving, prioriteit, status, schakelaar, export, verwijderknop, editor en upload in NL/EN/FR', () => {
      const mockStorage = maakMockStorage();
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });
      store.slaConventieOp(PUPPET_STAYMAN_CONVENTIE);
      store.slaConventieOp(TWEEDE_CONVENTIE);

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );

      expect(htmlNl).toContain('data-testid="custom-conventions-panel"');
      expect(htmlNl).toContain('Puppet Stayman 3♣');
      expect(htmlNl).toContain('Vraagt naar 4- of 5-kaart hoog na 1SA met 3♣.');
      expect(htmlNl).toContain('120');
      expect(htmlNl).toContain('data-testid="custom-convention-toggle-custom-puppet-stayman"');
      expect(htmlNl).toContain('data-testid="custom-convention-export-custom-puppet-stayman"');
      expect(htmlNl).toContain('data-testid="custom-convention-delete-custom-puppet-stayman"');
      expect(htmlNl).toContain('data-testid="custom-convention-json-input"');
      expect(htmlNl).toContain('data-testid="custom-convention-file-input"');
      expect(htmlNl).toContain('data-testid="custom-convention-validate-btn"');
      expect(htmlNl).toContain('data-testid="custom-convention-save-btn"');
      // MyBridge Classic Light: geen donkere light-mode header/kaartblokken zonder dark:-prefix
      expect(htmlNl).not.toMatch(/class="[^"]*(?<!dark:)bg-slate-900/);

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Custom Conventions (JSON)');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <CustomConventionsPanel store={store} />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Conventions personnalisées (JSON)');
    });

    it('toont directe validatiefouten bij ongeldige JSON en een herstelmelding bij corrupte opslag', () => {
      const mockStorage = maakMockStorage();
      mockStorage.setItem(CUSTOM_CONVENTIONS_STORAGE_KEY, '{kapot');
      const store = new CustomConventionsStore(mockStorage, undefined, { syncEngine: false });

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <CustomConventionsPanel
            store={store}
            initieleJsonInvoer='{ "id": "test", "rules": [] }'
            initieelGevalideerd
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="custom-conventions-recovery-banner"');
      expect(html).toContain('data-testid="custom-convention-validation-errors"');
      expect(maakConventieExportBestandsnaam('Puppet Stayman 3♣')).toBe('puppet-stayman-3.json');
    });

    it('houdt singleton-export en versienummer op Sessie 379+', () => {
      expect(customConventionsStore).toBeDefined();
      expect(APP_SESSION).toBeGreaterThanOrEqual(379);
    });
  });
});
