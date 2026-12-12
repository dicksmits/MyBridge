import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import {
  PersistentStorageService,
  maakInMemoryIndexedDB,
} from '../src/services/persistentStorage';
import {
  UserPreferencesStore,
  type MyBridgeProfielBundel,
} from '../src/stores/userPreferencesStore';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';
import {
  clearHandHistoryStorage,
  getHandHistory,
  saveHandHistoryRecord,
  type HandHistoryRecord,
} from '../src/utils/handHistory';
import { APP_VERSION } from '../src/config/version';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';

function maakMemoryStorage(): Storage {
  let data: Record<string, string> = {};
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
    clear: () => {
      data = {};
    },
    key: (index: number) => Object.keys(data)[index] ?? null,
    get length() {
      return Object.keys(data).length;
    },
  } as Storage;
}

function maakHand(startIndex: number): Card[] {
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  const alles: Card[] = [];
  for (const kleur of kleuren) {
    for (const rang of rangen) {
      alles.push({ kleur, rang });
    }
  }
  return alles.filter((_, idx) => idx % 4 === startIndex);
}

function maakSpelRecord(
  id: string,
  timestamp: number,
  notitie?: string
): HandHistoryRecord {
  const west = maakHand(3);
  return {
    id,
    timestamp,
    modus: 'Vrij spel',
    systeemNZ: { id: 'nbb-biedermeijer-groen', naam: 'NBB Biedermeijer Groen' },
    systeemOW: { id: 'nbb-biedermeijer-groen', naam: 'NBB Biedermeijer Groen' },
    boardNumber: 3,
    gever: 'Zuid',
    vulnerability: 'NS',
    deal: {
      north: maakHand(0),
      east: maakHand(1),
      south: maakHand(2),
      west,
    },
    biedverloop: [
      { type: BodType.Bod, speler: 'south', niveau: 1, kleur: BiedKleur.Harten },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    contract: {
      bod: { bieder: 'south', niveau: 1, kleur: 'hearts' },
      level: 1,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '1♥ door Zuid',
    leider: 'Zuid',
    isRondgepast: false,
    uitkomstKaart: west[0],
    slagen: [],
    tricksMade: 8,
    score: 110,
    ...(notitie ? { notitie, gemarkeerdVoorDebug: true } : {}),
  };
}

describe('Sessie 364 — Gecombineerde JSON Back-up & Herstel (NL / EN / FR)', () => {
  let localStorageMock: Storage;

  beforeEach(() => {
    localStorageMock = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    stelActieveTaalIn('nl');
    clearHandHistoryStorage(localStorageMock);
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    clearHandHistoryStorage(localStorageMock);
  });

  it('1. exporteert voorkeuren, eigen biedsystemen én spelgeschiedenis samen met exportdatum en schema-/app-versie', async () => {
    const idbFactory = maakInMemoryIndexedDB();
    const storage = new PersistentStorageService();
    await storage.initialiseer({
      indexedDB: idbFactory,
      localStorage: localStorageMock,
      forceerHerinitialisatie: true,
    });
    const biddingStore = new UserBiddingSystemStore(localStorageMock, storage);
    const prefStore = new UserPreferencesStore({
      persistentStorage: storage,
      biddingSystemStore: biddingStore,
      debounceMs: 10,
    });
    await prefStore.initialiseer();

    biddingStore.kloneBiedSysteem('nbb-biedermeijer-groen', 'Eigen Clubsysteem', {
      id: 'eigen-clubsysteem',
    });
    prefStore.werkVoorkeurenBij({
      playerName: 'Dick',
      taal: 'nl',
      kaartWeergaveModus: 'overlappend',
    });
    saveHandHistoryRecord(
      maakSpelRecord('spel-backup-1', 1734000001000, 'Goede uitkomst'),
      localStorageMock
    );
    saveHandHistoryRecord(
      maakSpelRecord('spel-backup-2', 1734000002000),
      localStorageMock
    );

    const exportDatum = new Date('2026-12-12T12:00:00.000Z');
    const jsonStr = prefStore.exporteerVolledigProfielNaarJson(exportDatum);
    const bundel = JSON.parse(jsonStr) as MyBridgeProfielBundel;

    expect(bundel.versie).toBe(1);
    expect(bundel.schemaVersie).toBe(2);
    expect(bundel.appVersie).toBe(APP_VERSION);
    expect(bundel.geexporteerdOp).toBe('2026-12-12T12:00:00.000Z');
    expect(bundel.voorkeuren.playerName).toBe('Dick');
    expect(bundel.voorkeuren.kaartWeergaveModus).toBe('overlappend');
    expect(bundel.systemen.some((s) => s.id === 'eigen-clubsysteem')).toBe(true);
    expect(Array.isArray(bundel.spelgeschiedenis)).toBe(true);
    expect(bundel.spelgeschiedenis).toHaveLength(2);
    expect(bundel.spelgeschiedenis?.[0].id).toBe('spel-backup-2');
    expect(bundel.spelgeschiedenis?.[1].notitie).toBe('Goede uitkomst');
  });

  it('2. herstelt een back-up met keuze tussen samenvoegen (aanvullen) en overschrijven voor zowel biedsystemen als spelgeschiedenis', async () => {
    const idbFactory = maakInMemoryIndexedDB();
    const storage = new PersistentStorageService();
    await storage.initialiseer({
      indexedDB: idbFactory,
      localStorage: localStorageMock,
      forceerHerinitialisatie: true,
    });
    const biddingStore = new UserBiddingSystemStore(localStorageMock, storage);
    const prefStore = new UserPreferencesStore({
      persistentStorage: storage,
      biddingSystemStore: biddingStore,
      debounceMs: 10,
    });
    await prefStore.initialiseer();

    biddingStore.kloneBiedSysteem('nbb-biedermeijer-groen', 'Backup Systeem', {
      id: 'backup-systeem',
    });
    saveHandHistoryRecord(
      maakSpelRecord('spel-van-backup', 1734000001000, 'Uit back-up'),
      localStorageMock
    );
    const backupJson = prefStore.exporteerVolledigProfielNaarJson();

    // Pas lokale staat aan: extra systeem + extra lokaal spel
    biddingStore.kloneBiedSysteem('nbb-biedermeijer-groen', 'Lokaal Systeem', {
      id: 'lokaal-systeem',
    });
    clearHandHistoryStorage(localStorageMock);
    saveHandHistoryRecord(
      maakSpelRecord('spel-lokaal', 1734000005000, 'Lokaal gespeeld'),
      localStorageMock
    );

    // 1) Samenvoegen: beide systemen én beide spellen blijven bestaan (nieuwste eerst)
    const samengevoegd = await prefStore.herstelVolledigProfielUitJson(
      backupJson,
      'samenvoegen',
      'nl'
    );
    expect(biddingStore.haalSysteemOp('lokaal-systeem')).toBeDefined();
    expect(biddingStore.haalSysteemOp('backup-systeem')).toBeDefined();
    const geschiedenisNaMerge = getHandHistory(localStorageMock);
    expect(geschiedenisNaMerge.map((r) => r.id)).toEqual([
      'spel-lokaal',
      'spel-van-backup',
    ]);
    expect(samengevoegd.herstelSamenvatting).toMatchObject({
      aantalSystemenGeimporteerd: 1,
      totaalSystemen: 2,
      aantalSpellenGeimporteerd: 1,
      totaalSpellen: 2,
      spelgeschiedenisAanwezig: true,
    });

    // 2) Overschrijven: alleen het systeem en spel uit de back-up blijven over
    const overschreven = await prefStore.herstelVolledigProfielUitJson(
      backupJson,
      'overschrijven',
      'nl'
    );
    expect(biddingStore.haalSysteemOp('lokaal-systeem')).toBeUndefined();
    expect(biddingStore.haalSysteemOp('backup-systeem')).toBeDefined();
    const geschiedenisNaReplace = getHandHistory(localStorageMock);
    expect(geschiedenisNaReplace.map((r) => r.id)).toEqual(['spel-van-backup']);
    expect(overschreven.herstelSamenvatting).toMatchObject({
      aantalSystemenGeimporteerd: 1,
      totaalSystemen: 1,
      aantalSpellenGeimporteerd: 1,
      totaalSpellen: 1,
      spelgeschiedenisAanwezig: true,
    });
  });

  it('3. valideert ongeldige spelgeschiedenis in een back-upbestand in NL, EN en FR en laat legacy-back-ups zonder spelgeschiedenis heel', async () => {
    const idbFactory = maakInMemoryIndexedDB();
    const storage = new PersistentStorageService();
    await storage.initialiseer({
      indexedDB: idbFactory,
      localStorage: localStorageMock,
      forceerHerinitialisatie: true,
    });
    const biddingStore = new UserBiddingSystemStore(localStorageMock, storage);
    const prefStore = new UserPreferencesStore({
      persistentStorage: storage,
      biddingSystemStore: biddingStore,
      debounceMs: 10,
    });
    await prefStore.initialiseer();

    saveHandHistoryRecord(
      maakSpelRecord('bestaand-lokaal-spel', 1734000010000),
      localStorageMock
    );

    const foutSpelgeschiedenisType = JSON.stringify({
      versie: 1,
      voorkeuren: DEFAULT_PREFERENCES,
      systemen: [],
      spelgeschiedenis: 'geen-lijst',
    });

    await expect(
      prefStore.herstelVolledigProfielUitJson(foutSpelgeschiedenisType, 'samenvoegen', 'nl')
    ).rejects.toThrow(/spelgeschiedenis/i);
    await expect(
      prefStore.herstelVolledigProfielUitJson(foutSpelgeschiedenisType, 'samenvoegen', 'en')
    ).rejects.toThrow(/spelgeschiedenis|hand history/i);
    await expect(
      prefStore.herstelVolledigProfielUitJson(foutSpelgeschiedenisType, 'samenvoegen', 'fr')
    ).rejects.toThrow(/spelgeschiedenis|historique/i);

    const foutSpelRecord = JSON.stringify({
      versie: 1,
      voorkeuren: DEFAULT_PREFERENCES,
      systemen: [],
      spelgeschiedenis: [{ id: '', timestamp: 'niet-een-getal' }],
    });
    await expect(
      prefStore.herstelVolledigProfielUitJson(foutSpelRecord, 'samenvoegen', 'nl')
    ).rejects.toThrow(/spelgeschiedenis/i);

    // Legacy v1-back-up zonder spelgeschiedenis laat bestaande spellen intact
    const legacyBackup = JSON.stringify({
      versie: 1,
      geexporteerdOp: '2026-01-01T00:00:00.000Z',
      actiefSysteemId: 'nbb-biedermeijer-groen',
      systeemIdNZ: 'nbb-biedermeijer-groen',
      systeemIdOW: 'nbb-biedermeijer-groen',
      voorkeuren: DEFAULT_PREFERENCES,
      systemen: [],
    });
    const hersteldLegacy = await prefStore.herstelVolledigProfielUitJson(
      legacyBackup,
      'overschrijven',
      'nl'
    );
    expect(hersteldLegacy.herstelSamenvatting?.spelgeschiedenisAanwezig).toBe(false);
    expect(getHandHistory(localStorageMock).map((r) => r.id)).toEqual([
      'bestaand-lokaal-spel',
    ]);
  });

  it('4. toont de rustige browseropslag-uitleg, inhoudssamenvatting en herstelkeuze in Voorkeuren (NL, EN en FR)', () => {
    saveHandHistoryRecord(
      maakSpelRecord('ui-spel-1', 1734000011000),
      localStorageMock
    );

    for (const { taal, verwachtUitlegFragment, verwachtGeschiedenisLabel } of [
      {
        taal: 'nl' as const,
        verwachtUitlegFragment: 'browser',
        verwachtGeschiedenisLabel: 'spelgeschiedenis',
      },
      {
        taal: 'en' as const,
        verwachtUitlegFragment: 'browser',
        verwachtGeschiedenisLabel: 'hand history',
      },
      {
        taal: 'fr' as const,
        verwachtUitlegFragment: 'navigateur',
        verwachtGeschiedenisLabel: 'historique',
      },
    ]) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayerPreferencesModal
            preferences={{ ...DEFAULT_PREFERENCES, taal }}
            initieleTab="backup"
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="backup-opslag-toelichting"');
      expect(html).toContain('data-testid="backup-inhoud-samenvatting"');
      expect(html).toContain('data-testid="backup-herstel-modus-uitleg"');
      expect(html.toLowerCase()).toContain(verwachtUitlegFragment);
      expect(html.toLowerCase()).toContain(verwachtGeschiedenisLabel);
    }
  });
});
