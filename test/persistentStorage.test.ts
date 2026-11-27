import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PersistentStorageService,
  MYBRIDGE_DB_NAME,
  MYBRIDGE_OBJECT_STORE,
  maakInMemoryIndexedDB,
} from '../src/services/persistentStorage';
import {
  UserPreferencesStore,
  DEFAULT_USER_PREFERENCES,
  exporteerVolledigProfielNaarJson,
  herstelVolledigProfielUitJson,
  type MyBridgeProfielBundel,
} from '../src/stores/userPreferencesStore';
import {
  UserBiddingSystemStore,
  USER_BIDDING_SYSTEMS_STORAGE_KEY,
  userBiddingSystemStore,
} from '../src/storage/userBiddingSystemStore';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  getActiefJsonSysteem,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
} from '../src/engine/biddingEngine';
import { haalActieveTaalOp, stelActieveTaalIn } from '../src/i18n';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';

function maakMemoryLocalStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (sleutel: string) => opslag[sleutel] ?? null,
    setItem: (sleutel: string, waarde: string) => {
      opslag[sleutel] = waarde;
    },
    removeItem: (sleutel: string) => {
      delete opslag[sleutel];
    },
    clear: () => {
      opslag = {};
    },
    key: (index: number) => Object.keys(opslag)[index] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

describe('Opdracht 156 — Browser- en Platform-Agnostische Profiel- & Voorkeurenopslag', () => {
  const bridgeTvPad = path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json');
  const bridgeTvJson = fs.readFileSync(bridgeTvPad, 'utf8');

  let localStorageMock: Storage;

  beforeEach(() => {
    localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    stelActieveTaalIn('nl');
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  it('1. slaat data primair op in IndexedDB (mybridge_user_data / profiel_en_systemen), vraagt navigator.storage.persist() aan, valt terug op localStorage en migreert bestaande localStorage-sleutels eenmalig', async () => {
    expect(MYBRIDGE_DB_NAME).toBe('mybridge_user_data');
    expect(MYBRIDGE_OBJECT_STORE).toBe('profiel_en_systemen');

    // Vul bestaande localStorage met legacy voorkeuren én een geïmporteerd Bridge TV systeem
    const tempBiddingStore = new UserBiddingSystemStore(localStorageMock);
    const geimporteerdBridgeTv = tempBiddingStore.importeerSysteemUitJson(bridgeTvJson);
    expect(geimporteerdBridgeTv.id).toBe('bridge-tv-v1-12');

    localStorageMock.setItem(
      'mybridge_player_preferences',
      JSON.stringify({
        sorteervolgorde: 'kleurlengte',
        taal: 'fr',
        kaartSet: 'set2-4color',
        kaartRug: 'groen_salie',
      })
    );

    const persistSpy = vi.fn().mockResolvedValue(true);
    const idbMock = maakInMemoryIndexedDB();
    const storageService = new PersistentStorageService();

    const initResult = await storageService.initialiseer({
      indexedDB: idbMock,
      localStorage: localStorageMock,
      navigatorStorage: { persist: persistSpy },
      forceerHerinitialisatie: true,
    });

    expect(initResult.backend).toBe('indexeddb');
    expect(initResult.persistentieToegekend).toBe(true);
    expect(persistSpy).toHaveBeenCalledTimes(1);
    expect(initResult.gemigreerdeSleutels).toContain(USER_BIDDING_SYSTEMS_STORAGE_KEY);
    expect(initResult.gemigreerdeSleutels).toContain('mybridge_player_preferences');

    // Controleer dat de gemigreerde data daadwerkelijk in IndexedDB staat (zelfs als localStorage wordt gewist)
    localStorageMock.clear();
    const gemigreerdeSystemen = await storageService.leesItem<unknown[]>(
      USER_BIDDING_SYSTEMS_STORAGE_KEY
    );
    expect(Array.isArray(gemigreerdeSystemen)).toBe(true);
    expect((gemigreerdeSystemen as Array<{ id: string }>)[0].id).toBe('bridge-tv-v1-12');

    const gemigreerdePrefs = await storageService.leesItem<{
      taal: string;
      kaartSet: string;
      kaartRug: string;
    }>('mybridge_player_preferences');
    expect(gemigreerdePrefs).toMatchObject({
      taal: 'fr',
      kaartSet: 'set2-4color',
      kaartRug: 'groen_salie',
    });

    // Controleer automatische fallback naar localStorage wanneer IndexedDB niet beschikbaar is
    const fallbackStorage = makeFallbackService(localStorageMock);
    const fallbackInit = await fallbackStorage.initialiseer({
      indexedDB: null,
      localStorage: localStorageMock,
      navigatorStorage: null,
      forceerHerinitialisatie: true,
    });
    expect(fallbackInit.backend).toBe('localstorage');
    await fallbackStorage.schrijfItem('test_sleutel', { waarde: 42 });
    expect(await fallbackStorage.leesItem<{ waarde: number }>('test_sleutel')).toEqual({
      waarde: 42,
    });
  });

  it('2. synchroniseert wijzigingen (debounced ~250 ms) in userPreferencesStore en herlaadt in een gesimuleerde nieuwe sessie zowel Bridge TV als kaartbeelden, taal en actief systeem', async () => {
    const idbFactory = maakInMemoryIndexedDB();
    const storage1 = new PersistentStorageService();
    await storage1.initialiseer({
      indexedDB: idbFactory,
      localStorage: localStorageMock,
      forceerHerinitialisatie: true,
    });

    const biddingStore1 = new UserBiddingSystemStore(localStorageMock, storage1);
    const prefStore1 = new UserPreferencesStore({
      persistentStorage: storage1,
      biddingSystemStore: biddingStore1,
      debounceMs: 50,
    });
    await prefStore1.initialiseer();

    // Importeer Bridge TV en stel in als actief systeem voor NZ en OW
    const btv = biddingStore1.importeerSysteemUitJson(bridgeTvJson);
    prefStore1.stelActiefSysteemIn(btv.id, { nz: btv.id, ow: 'acol-standaard' });

    // Wijzig persoonlijke voorkeuren (vierkleuren kaartstijl, kaartrug, taal, animatiesnelheid, geluid)
    prefStore1.werkVoorkeurenBij({
      taal: 'en',
      kaartSet: 'set4-4color',
      kaartStijl: 'vierkleuren',
      kaartRug: 'terracotta_perzik',
      animatieSnelheid: 'snel',
      geluidAan: false,
      geluidVolume: 40,
      standaardKwetsbaarheid: 'NS',
      standaardSpelerPositie: 'south',
    });

    // Wacht tot de debounce (~50ms) naar IndexedDB is weggeschreven
    await new Promise((r) => setTimeout(r, 80));

    // Simuleer een volledig nieuwe browsersessie: nieuwe localStorage (leeg), standaard in-memory globals, maar dezelfde IndexedDB
    const legeLocalStorage = maakMemoryLocalStorage();
    Object.defineProperty(typeof window !== 'undefined' ? window : globalThis, 'localStorage', {
      value: legeLocalStorage,
      writable: true,
      configurable: true,
    });
    stelActieveTaalIn('nl');
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');

    const storageNieuweSessie = new PersistentStorageService();
    await storageNieuweSessie.initialiseer({
      indexedDB: idbFactory,
      localStorage: legeLocalStorage,
      forceerHerinitialisatie: true,
    });
    const biddingStoreNieuweSessie = new UserBiddingSystemStore(
      legeLocalStorage,
      storageNieuweSessie
    );
    const prefStoreNieuweSessie = new UserPreferencesStore({
      persistentStorage: storageNieuweSessie,
      biddingSystemStore: biddingStoreNieuweSessie,
      debounceMs: 50,
    });

    await prefStoreNieuweSessie.initialiseer();

    // Verifieer dat Bridge TV (inclusief customFamilies, customRules en uitkomenEnSignaleren) én alle voorkeuren hersteld zijn
    const herladenSystemen = biddingStoreNieuweSessie.laadAlleGebruikersSystemen();
    expect(herladenSystemen.some((s) => s.id === 'bridge-tv-v1-12')).toBe(true);
    const herladenBtv = biddingStoreNieuweSessie.haalSysteemOp('bridge-tv-v1-12')!;
    expect(herladenBtv.customFamilies?.length).toBe(btv.customFamilies?.length);
    expect(herladenBtv.uitkomenEnSignaleren?.uitkomstTegenKleur).toContain('1e / 3e / 5e');

    expect(prefStoreNieuweSessie.haalActiefSysteemIdOp()).toBe('bridge-tv-v1-12');
    expect(getActiefJsonSysteem().id).toBe('bridge-tv-v1-12');
    expect(getActiefSysteemIdNZ()).toBe('bridge-tv-v1-12');
    expect(getActiefSysteemIdOW()).toBe('acol-standaard');
    expect(haalActieveTaalOp()).toBe('en');

    const herladenVoorkeuren = prefStoreNieuweSessie.haalVoorkeurenOp();
    expect(herladenVoorkeuren.kaartSet).toBe('set4-4color');
    expect(herladenVoorkeuren.kaartStijl).toBe('vierkleuren');
    expect(herladenVoorkeuren.kaartRug).toBe('terracotta_perzik');
    expect(herladenVoorkeuren.animatieSnelheid).toBe('snel');
    expect(herladenVoorkeuren.geluidAan).toBe(false);
    expect(herladenVoorkeuren.standaardKwetsbaarheid).toBe('NS');
    expect(getStoredPreferences().kaartSet).toBe('set4-4color');
  });

  it('3. exporteert en herstelt een compleet profielbestand (mybridge-profiel.json) in modus "overschrijven" en "samenvoegen", en weigert corrupte JSON', async () => {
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

    const btv = biddingStore.importeerSysteemUitJson(bridgeTvJson);
    prefStore.stelActiefSysteemIn(btv.id, { nz: btv.id, ow: btv.id });
    prefStore.werkVoorkeurenBij({
      taal: 'fr',
      kaartSet: 'set2-4color',
      kaartStijl: 'vierkleuren',
      kaartRug: 'lila_pastel',
    });
    await prefStore.flush();

    const geexporteerdJson = prefStore.exporteerVolledigProfielNaarJson();
    const geparseerd = JSON.parse(geexporteerdJson) as MyBridgeProfielBundel;
    expect(geparseerd.versie).toBe(1);
    expect(typeof geparseerd.geexporteerdOp).toBe('string');
    expect(geparseerd.actiefSysteemId).toBe('bridge-tv-v1-12');
    expect(geparseerd.voorkeuren.taal).toBe('fr');
    expect(geparseerd.voorkeuren.kaartSet).toBe('set2-4color');
    expect(geparseerd.systemen.some((s) => s.id === 'bridge-tv-v1-12')).toBe(true);

    // Maak een lokaal extra systeem aan en wijzig voorkeuren
    const extraSysteem = biddingStore.kloneBiedSysteem(
      'nbb-biedermeijer-groen',
      'Lokaal Clubsysteem',
      { id: 'lokaal-clubsysteem' }
    );
    expect(biddingStore.haalSysteemOp(extraSysteem.id)).toBeDefined();
    prefStore.werkVoorkeurenBij({ taal: 'nl', kaartSet: 'set1-2color' });
    prefStore.stelActiefSysteemIn('nbb-biedermeijer-groen');

    // Herstel in modus 'samenvoegen': zowel 'lokaal-clubsysteem' als 'bridge-tv-v1-12' blijven behouden
    await prefStore.herstelVolledigProfielUitJson(geexporteerdJson, 'samenvoegen');
    expect(biddingStore.haalSysteemOp('lokaal-clubsysteem')).toBeDefined();
    expect(biddingStore.haalSysteemOp('bridge-tv-v1-12')).toBeDefined();
    expect(prefStore.haalVoorkeurenOp().taal).toBe('fr');
    expect(prefStore.haalActiefSysteemIdOp()).toBe('bridge-tv-v1-12');

    // Herstel in modus 'overschrijven': 'lokaal-clubsysteem' verdwijnt, alleen systemen uit de bundel blijven over
    await prefStore.herstelVolledigProfielUitJson(geexporteerdJson, 'overschrijven');
    expect(biddingStore.haalSysteemOp('lokaal-clubsysteem')).toBeUndefined();
    expect(biddingStore.haalSysteemOp('bridge-tv-v1-12')).toBeDefined();

    // Foutafhandeling bij corrupte JSON en ongeldige profielstructuur
    await expect(
      prefStore.herstelVolledigProfielUitJson('{corrupte json', 'overschrijven')
    ).rejects.toThrow(/Ongeldig/i);

    await expect(
      prefStore.herstelVolledigProfielUitJson(
        JSON.stringify({ versie: 999, voorkeuren: null, systemen: 'geen-array' }),
        'overschrijven'
      )
    ).rejects.toThrow(/Ongeldig/i);

    // Ook top-level helpers werken
    savePreferences({ ...DEFAULT_USER_PREFERENCES, taal: 'en' });
    const topExport = exporteerVolledigProfielNaarJson();
    expect(JSON.parse(topExport).versie).toBe(1);
    const hersteldTop = await herstelVolledigProfielUitJson(geexporteerdJson, 'samenvoegen');
    expect(hersteldTop.actiefSysteemId).toBe('bridge-tv-v1-12');
    expect(userBiddingSystemStore.haalSysteemOp('bridge-tv-v1-12')).toBeDefined();
  });

  it('4. rendert in PlayerPreferencesModal (en niet langer in ConventionManagerView) de acties voor Backup & Restore', () => {
    const overviewHtml = renderToStaticMarkup(
      React.createElement(ConventionManagerView, { initieleWeergave: 'overzicht' })
    );
    expect(overviewHtml).not.toContain('data-testid="btn-exporteer-volledig-profiel"');
    expect(overviewHtml).not.toContain('data-testid="btn-herstel-volledig-profiel"');

    const html = renderToStaticMarkup(
      React.createElement(PlayerPreferencesModal, {
        preferences: DEFAULT_PREFERENCES,
        onSave: () => {},
        onClose: () => {},
        initieleTab: 'backup',
      })
    );
    expect(html).toContain('data-testid="btn-exporteer-volledig-profiel"');
    expect(html).toContain('data-testid="btn-herstel-volledig-profiel"');
    expect(html).toContain('data-testid="input-herstel-volledig-profiel"');
    expect(html).toContain('data-testid="select-herstel-modus"');
    expect(html).not.toContain('conventies.');
    expect(html).toContain('Backup opslaan (.json)');
    expect(html).toContain('Backup terugzetten (.json)');
    expect(html).toContain('Bij terugzetten: toevoegen aan huidige systemen');
    expect(html).toContain('Bij terugzetten: huidige systemen vervangen');
  });
});

function makeFallbackService(_storage: Storage): PersistentStorageService {
  return new PersistentStorageService();
}
