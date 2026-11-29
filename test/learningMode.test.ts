import * as fs from 'node:fs';
import * as path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur as CardsKleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { maakInMemoryIndexedDB, PersistentStorageService } from '../src/services/persistentStorage';
import { UserPreferencesStore, userPreferencesStore } from '../src/stores/userPreferencesStore';
import { UserBiddingSystemStore, userBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import { getStoredPreferences, savePreferences } from '../src/utils/playerPreferences';
import {
  berekenBiedHint,
  berekenSpeelHint,
  maakLegeUndoStack,
  pushBiedUndoSnapshot,
  pushSpeelUndoSnapshot,
  popUndoSnapshot,
  herstelVeilingNaarLaatsteMensBeurt,
} from '../src/engine/learningModeHelper';
import { GameTable } from '../src/ui/components/GameTable';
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

function kaart(kleur: CardsKleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakVolledigeTestHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  // Zuid: 2♠, 4♥ (HVxx), 4♦ (HVxx), 3♣ (xxx) = 10 HCP -> na 1♣ (N) - Pas (O) biedt Zuid onder Bridge TV 1♦ (Amersfoort: 4+ ♥)
  const Zuid: Card[] = [
    kaart(CardsKleur.Schoppen, Rang.Vier),
    kaart(CardsKleur.Schoppen, Rang.Twee),
    kaart(CardsKleur.Harten, Rang.Heer),
    kaart(CardsKleur.Harten, Rang.Vrouw),
    kaart(CardsKleur.Harten, Rang.Zeven),
    kaart(CardsKleur.Harten, Rang.Drie),
    kaart(CardsKleur.Ruiten, Rang.Heer),
    kaart(CardsKleur.Ruiten, Rang.Vrouw),
    kaart(CardsKleur.Ruiten, Rang.Acht),
    kaart(CardsKleur.Ruiten, Rang.Vier),
    kaart(CardsKleur.Klaveren, Rang.Negen),
    kaart(CardsKleur.Klaveren, Rang.Zes),
    kaart(CardsKleur.Klaveren, Rang.Twee),
  ];

  const Noord: Card[] = [
    kaart(CardsKleur.Schoppen, Rang.Aas),
    kaart(CardsKleur.Schoppen, Rang.Heer),
    kaart(CardsKleur.Schoppen, Rang.Boer),
    kaart(CardsKleur.Harten, Rang.Aas),
    kaart(CardsKleur.Harten, Rang.Boer),
    kaart(CardsKleur.Harten, Rang.Tien),
    kaart(CardsKleur.Ruiten, Rang.Aas),
    kaart(CardsKleur.Ruiten, Rang.Tien),
    kaart(CardsKleur.Ruiten, Rang.Twee),
    kaart(CardsKleur.Klaveren, Rang.Aas),
    kaart(CardsKleur.Klaveren, Rang.Heer),
    kaart(CardsKleur.Klaveren, Rang.Tien),
    kaart(CardsKleur.Klaveren, Rang.Vier),
  ];

  const Oost: Card[] = [
    kaart(CardsKleur.Schoppen, Rang.Vrouw),
    kaart(CardsKleur.Schoppen, Rang.Tien),
    kaart(CardsKleur.Schoppen, Rang.Negen),
    kaart(CardsKleur.Schoppen, Rang.Acht),
    kaart(CardsKleur.Harten, Rang.Negen),
    kaart(CardsKleur.Harten, Rang.Negen),
    kaart(CardsKleur.Harten, Rang.Zes),
    kaart(CardsKleur.Ruiten, Rang.Boer),
    kaart(CardsKleur.Ruiten, Rang.Negen),
    kaart(CardsKleur.Ruiten, Rang.Zeven),
    kaart(CardsKleur.Klaveren, Rang.Vrouw),
    kaart(CardsKleur.Klaveren, Rang.Boer),
    kaart(CardsKleur.Klaveren, Rang.Acht),
  ];

  const West: Card[] = [
    kaart(CardsKleur.Schoppen, Rang.Zeven),
    kaart(CardsKleur.Schoppen, Rang.Zes),
    kaart(CardsKleur.Schoppen, Rang.Vijf),
    kaart(CardsKleur.Schoppen, Rang.Drie),
    kaart(CardsKleur.Harten, Rang.Vijf),
    kaart(CardsKleur.Harten, Rang.Vier),
    kaart(CardsKleur.Harten, Rang.Twee),
    kaart(CardsKleur.Ruiten, Rang.Zes),
    kaart(CardsKleur.Ruiten, Rang.Vijf),
    kaart(CardsKleur.Ruiten, Rang.Drie),
    kaart(CardsKleur.Klaveren, Rang.Zeven),
    kaart(CardsKleur.Klaveren, Rang.Vijf),
    kaart(CardsKleur.Klaveren, Rang.Drie),
  ];

  return { Noord, Oost, Zuid, West };
}

describe('Opdracht 159 — Training / Learning Modus (Schakelaar, Hint-knop & Undo)', () => {
  beforeEach(() => {
    const localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    new UserBiddingSystemStore(localStorageMock);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    userPreferencesStore.stelWedstrijdregelsIn(false);
  });

  it('1. kan wedstrijdregels aan- en uitzetten, slaat deze persistent op in userPreferencesStore / IndexedDB en toont de schakelaar op speeltafel en in voorkeuren', async () => {
    const idbMemory = maakInMemoryIndexedDB();
    const storage1 = new PersistentStorageService({ indexedDB: idbMemory });
    const store1 = new UserPreferencesStore(storage1, 10);
    await store1.initialiseer();

    // Standaard uitgeschakeld (oefen- en trainingsmodus met Hints & Undo)
    expect(store1.haalVoorkeurenOp().wedstrijdregels).toBe(false);
    expect(store1.isWedstrijdregelsActief()).toBe(false);

    // Zet Wedstrijdregels aan (officiële speelwijze zonder Hints & Undo)
    store1.stelWedstrijdregelsIn(true);
    expect(store1.haalVoorkeurenOp().wedstrijdregels).toBe(true);
    expect(store1.isWedstrijdregelsActief()).toBe(true);
    expect(getStoredPreferences().wedstrijdregels).toBe(true);
    await store1.flush();

    // Nieuwe sessie (herstart vanuit dezelfde IndexedDB zonder localStorage)
    globalThis.localStorage.clear();
    const storage2 = new PersistentStorageService({ indexedDB: idbMemory });
    const store2 = new UserPreferencesStore(storage2, 10);
    await store2.initialiseer();

    expect(store2.haalVoorkeurenOp().wedstrijdregels).toBe(true);
    expect(store2.isWedstrijdregelsActief()).toBe(true);

    // Controleer de optie in PlayerPreferencesModal
    const modalHtml = renderToStaticMarkup(
      React.createElement(PlayerPreferencesModal, {
        preferences: store2.haalVoorkeurenOp(),
        onSave: () => {},
        onClose: () => {},
        initieleTab: 'sortering',
      })
    );
    expect(modalHtml).toContain('data-testid="wedstrijdregels-option-on"');
    expect(modalHtml).toContain('data-testid="wedstrijdregels-option-off"');

    // Controleer speeltafel met wedstrijdregels = true (geen Hint/Undo) vs wedstrijdregels = false (wel Hint/Undo)
    const handen = maakVolledigeTestHanden();
    savePreferences({ ...getStoredPreferences(), wedstrijdregels: true });
    userPreferencesStore.stelWedstrijdregelsIn(true);

    const tafelAanHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        gever: 'Zuid',
        mensPositie: 'Zuid',
        autoStartVeiling: false,
        initialTandwielOpen: true,
      })
    );
    expect(tafelAanHtml).toContain('data-testid="toggle-wedstrijdregels-btn"');
    expect(tafelAanHtml).toContain('Wedstrijdregels: Aan');
    expect(tafelAanHtml).not.toContain('data-testid="learning-hint-btn"');
    expect(tafelAanHtml).not.toContain('data-testid="learning-undo-btn"');

    savePreferences({ ...getStoredPreferences(), wedstrijdregels: false });
    userPreferencesStore.stelWedstrijdregelsIn(false);

    const tafelUitHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        gever: 'Zuid',
        mensPositie: 'Zuid',
        autoStartVeiling: false,
        initialTandwielOpen: true,
      })
    );
    expect(tafelUitHtml).toContain('data-testid="toggle-wedstrijdregels-btn"');
    expect(tafelUitHtml).toContain('Wedstrijdregels: Uit');
    expect(tafelUitHtml).toContain('data-testid="learning-hint-btn"');
    expect(tafelUitHtml).toContain('data-testid="learning-undo-btn"');
  });

  it('2. geeft via de Hint-knop tijdens bieden én afspelen een onderbouwde suggestie zonder die automatisch uit te voeren', () => {
    // Laad extern systeem Bridge TV v1.12
    const btvPad = path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json');
    const btvRaw = fs.readFileSync(btvPad, 'utf-8');
    const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(btvRaw);
    expect(geimporteerd.id).toBe('bridge-tv-v1-12');
    setActiefJsonSysteem('bridge-tv-v1-12');

    const handen = maakVolledigeTestHanden();
    const biedingen: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    // 2a. Unit-test op berekenBiedHint onder Bridge TV (1♣ - Pas - ?)
    const biedHint = berekenBiedHint({
      hand: handen.Zuid,
      biedingen,
      speler: 'Zuid',
      gever: 'Noord',
      systeemIdNZ: 'bridge-tv-v1-12',
    });

    expect(biedHint.bodLabel).toBe('1♦');
    expect(biedHint.aanbevolenBod.type).toBe(BodType.Bod);
    expect(biedHint.aanbevolenBod.niveau).toBe(1);
    expect(biedHint.aanbevolenBod.kleur).toBe(BiedKleur.Ruiten);
    expect(biedHint.regelId).toBe('btv-antw-1c-1d');
    expect(biedHint.familieNaam).toContain('Amersfoort');
    expect(biedHint.forcingStatus.toLowerCase()).toContain('forcing');
    expect(biedHint.handSamenvatting).toContain('10 HCP');

    // 2b. Render-test op GameTable tijdens bieden met geopende hint-popover (wedstrijdregels = false): toont 1♦, Amersfoort, forcing-status en "Speel suggestie" zonder het bod automatisch uit te voeren
    savePreferences({ ...getStoredPreferences(), wedstrijdregels: false });
    userPreferencesStore.stelWedstrijdregelsIn(false);

    const biedTafelHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        initialBiedingen: biedingen,
        gever: 'Noord',
        mensPositie: 'Zuid',
        systeemIdNZ: 'bridge-tv-v1-12',
        autoStartVeiling: false,
        initialLearningHintOpen: true,
      })
    );

    expect(biedTafelHtml).toContain('data-testid="learning-bidding-hint-card"');
    expect(biedTafelHtml).toContain('1♦');
    expect(biedTafelHtml).toContain('Amersfoort');
    expect(biedTafelHtml).toContain('10 HCP');
    expect(biedTafelHtml).toContain('data-testid="learning-apply-hint-btn"');
    // Controleer dat Zuid nog steeds aan de beurt is (het hint-bod is niet automatisch geplaatst)
    expect(biedTafelHtml).toContain('data-testid="hand-beurt-indicator"');
    expect(biedTafelHtml).toContain('Aan de beurt:');

    // 2c. Hint tijdens het afspelen / tegenspelen: markeert de aanbevolen kaart en toont tactische toelichting zonder automatisch te spelen
    const speelHint = berekenSpeelHint({
      hand: handen.Zuid,
      huidigeSlag: [
        { speler: 'West', kaart: kaart(CardsKleur.Schoppen, Rang.Zeven) },
        { speler: 'Noord', kaart: kaart(CardsKleur.Schoppen, Rang.Boer) },
        { speler: 'Oost', kaart: kaart(CardsKleur.Schoppen, Rang.Vrouw) },
      ],
      aanDeBeurt: 'Zuid',
      leider: 'Zuid',
      dummy: 'Noord',
      dummyHand: handen.Noord,
      troef: CardsKleur.Harten,
    });
    expect(speelHint.aanbevolenKaart).toBeDefined();
    expect(speelHint.tactischeToelichting.length).toBeGreaterThan(5);

    // Na de uitkomst van West (1/4) is dummy Noord aan de beurt (Law 44B), bestuurd door Zuid
    const noordSpeelHint = berekenSpeelHint({
      hand: handen.Noord,
      huidigeSlag: [{ speler: 'West', kaart: kaart(CardsKleur.Schoppen, Rang.Zeven) }],
      aanDeBeurt: 'Noord',
      leider: 'Zuid',
      dummy: 'Noord',
      dummyHand: handen.Noord,
      troef: CardsKleur.Harten,
    });
    expect(noordSpeelHint.aanbevolenKaart).toBeDefined();

    const speelTafelHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        gever: 'Zuid',
        mensPositie: 'Zuid',
        autoStartVeiling: false,
        initialFinalContract: {
          level: 4,
          suit: 'hearts',
          declarer: 'south',
          isDouble: false,
          isRedouble: false,
          bod: {
            bieder: 'south',
            niveau: 4,
            kleur: 'hearts',
          },
        },
        initialHuidigeSlag: [{ speler: 'West', kaart: kaart(CardsKleur.Schoppen, Rang.Zeven) }],
        initialLearningHintOpen: true,
      })
    );

    expect(speelTafelHtml).toContain('data-testid="learning-play-hint-card"');
    expect(speelTafelHtml).toContain('data-testid="learning-hinted-card"');
    expect(speelTafelHtml).toContain(noordSpeelHint.kaartLabel);
    expect(speelTafelHtml).toContain('data-testid="windroos-slag"');
    expect(speelTafelHtml).toContain('Zeven van Schoppen');
  });

  it('3. draait met de Undo-functionaliteit in de biedfase en speelfase de laatste menselijke actie (incl. tussenliggende AI-acties en slagenstand) foutloos terug', () => {
    savePreferences({ ...getStoredPreferences(), wedstrijdregels: false });
    userPreferencesStore.stelWedstrijdregelsIn(false);

    const handen = maakVolledigeTestHanden();

    // 3a. Biedfase: herstelVeilingNaarLaatsteMensBeurt + undo-stack draaien het bod van de speler én alle daaropvolgende AI-biedingen terug
    const biedingenVoorMensBod: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];
    const biedingenNaAi: Bid[] = [
      ...biedingenVoorMensBod,
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    const hersteldeVeiling = herstelVeilingNaarLaatsteMensBeurt(biedingenNaAi, 'Noord', 'Zuid');
    expect(hersteldeVeiling).not.toBeNull();
    expect(hersteldeVeiling?.biedingen).toHaveLength(2);
    expect(hersteldeVeiling?.aanDeBeurt).toBe('Zuid');

    // Undo-knop is ingeschakeld wanneer er een menselijke actie in de biedhistorie zit, en uitgeschakeld aan het allereerste begin
    const tafelBeginHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        initialBiedingen: biedingenVoorMensBod,
        gever: 'Noord',
        mensPositie: 'Zuid',
        autoStartVeiling: false,
      })
    );
    expect(tafelBeginHtml).toContain('data-testid="learning-undo-btn"');
    expect(tafelBeginHtml).toContain('data-undo-enabled="false"');

    const tafelNaMensBodHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        initialHanden: handen,
        initialBiedingen: biedingenNaAi,
        gever: 'Noord',
        mensPositie: 'Zuid',
        autoStartVeiling: false,
      })
    );
    expect(tafelNaMensBodHtml).toContain('data-testid="learning-undo-btn"');
    expect(tafelNaMensBodHtml).toContain('data-undo-enabled="true"');

    // 3b. Speelfase: undo-stack herstelt handen, openliggende slag, slagenstand en beurtvolgorde
    let stack = maakLegeUndoStack();
    stack = pushBiedUndoSnapshot(stack, {
      biedingen: biedingenVoorMensBod,
      aanDeBeurt: 'Zuid',
    });

    // Snapshot vóórdat Zuid (of de door Zuid bestuurde dummy) een kaart speelt in slag 1
    stack = pushSpeelUndoSnapshot(stack, {
      handen,
      huidigeSlag: [
        { speler: 'West', kaart: kaart(CardsKleur.Schoppen, Rang.Zeven) },
        { speler: 'Noord', kaart: kaart(CardsKleur.Schoppen, Rang.Aas) },
        { speler: 'Oost', kaart: kaart(CardsKleur.Schoppen, Rang.Acht) },
      ],
      laatsteSlag: [],
      slagenStand: { nz: 0, ow: 0 },
      voltooideSlagen: [],
      aanDeBeurt: 'Zuid',
      cardPlayTraces: [],
    });

    // Na het spelen van Zuid's kaart + AI-vervolg wordt Undo aangeroepen:
    const gepoptSpeel = popUndoSnapshot(stack);
    expect(gepoptSpeel.snapshot?.type).toBe('playing');
    if (gepoptSpeel.snapshot?.type === 'playing') {
      expect(gepoptSpeel.snapshot.slagenStand).toEqual({ nz: 0, ow: 0 });
      expect(gepoptSpeel.snapshot.handen.Zuid).toHaveLength(13);
      expect(gepoptSpeel.snapshot.huidigeSlag).toHaveLength(3);
      expect(gepoptSpeel.snapshot.aanDeBeurt).toBe('Zuid');
    }

    // En een volgende Undo draait terug naar de biedfase-snapshot:
    const gepoptBied = popUndoSnapshot(gepoptSpeel.stack);
    expect(gepoptBied.snapshot?.type).toBe('bidding');
    if (gepoptBied.snapshot?.type === 'bidding') {
      expect(gepoptBied.snapshot.biedingen).toHaveLength(2);
      expect(gepoptBied.snapshot.aanDeBeurt).toBe('Zuid');
    }
  });
});
