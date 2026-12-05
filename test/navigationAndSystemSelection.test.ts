import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ConventionManagerView,
  selecteerBiedSysteemEnOpenSpeeltafel,
} from '../src/ui/components/ConventionManagerView';
import { GameTable } from '../src/ui/components/GameTable';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import {
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../src/storage/userBiddingSystemStore';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import {
  bepaalBieding,
  bepaalBiedContext,
  getActiefJsonSysteem,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type FinalContract } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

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

function k(kleur: Kleur, rang: Rang) {
  return { kleur, rang };
}

describe('Opdracht 157 — Extern Biedsysteem naar Speeltafel & "Terug naar toernooi"-knop Alleen bij Actief Toernooi', () => {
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
    new UserBiddingSystemStore(localStorageMock);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  it('1. (Bug A) selecteren van een custom/extern biedsysteem (bridge-tv-v1-12) werkt het actieve systeem bij, triggert navigatie naar de speeltafel en laat bepaalBieding de customFamilies/customRules van Bridge TV gebruiken', () => {
    const geimporteerd = userBiddingSystemStore.importeerSysteemUitJson(bridgeTvJson);
    expect(geimporteerd.id).toBe('bridge-tv-v1-12');

    // Controleer dat het actieve NZ-systeem de statusbadge Actief (NZ) toont en de overige systemen een "Kies & Speel"-actieknop in ConventionManagerView hebben
    const overzichtHtml = renderToStaticMarkup(
      React.createElement(ConventionManagerView, { initieleWeergave: 'overzicht' })
    );
    expect(overzichtHtml).toContain('data-testid="badge-actief-nz-nbb-biedermeijer-groen"');
    expect(overzichtHtml).toContain('data-testid="btn-kies-en-speel-nbb-biedermeijer-blauw"');
    expect(overzichtHtml).toContain('data-testid="btn-kies-en-speel-acol-standaard"');
    expect(overzichtHtml).toContain('data-testid="btn-kies-en-speel-bridge-tv-v1-12"');

    // Selecteer het externe systeem via de universele selectie- en navigatiefunctie
    const onGaNaarSpeeltafelSpy = vi.fn();
    const geselecteerdProfiel = selecteerBiedSysteemEnOpenSpeeltafel(
      'bridge-tv-v1-12',
      onGaNaarSpeeltafelSpy
    );

    expect(geselecteerdProfiel.id).toBe('bridge-tv-v1-12');
    expect(onGaNaarSpeeltafelSpy).toHaveBeenCalledTimes(1);
    expect(onGaNaarSpeeltafelSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'bridge-tv-v1-12' })
    );

    // Controleer dat zowel biddingEngine als userPreferencesStore op bridge-tv-v1-12 staan
    expect(getActiefJsonSysteem().id).toBe('bridge-tv-v1-12');
    expect(getActiefSysteemIdNZ()).toBe('bridge-tv-v1-12');
    expect(getActiefSysteemIdOW()).toBe('bridge-tv-v1-12');
    expect(userPreferencesStore.haalActiefSysteemIdOp()).toBe('bridge-tv-v1-12');

    // Controleer dat bepaalBieding (gebruikt door de speeltafel / robots) daadwerkelijk Bridge TV Amersfoort (customFamilies + customRules) uitvoert:
    // Na 1♣ – Pas biedt een hand met 10 HCP en 4-kaart ♥ in Bridge TV 1♦ (transfer naar ♥, btv-1c-1d-transfer-h) i.p.v. natuurlijk 1♥
    const amersfoortHand: Hand = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const context = bepaalBiedContext(
      [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ],
      { speler: 'south' }
    );

    const beslissing = bepaalBieding(amersfoortHand, context);
    expect(beslissing.bod).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Ruiten,
      alert: true,
    });
    expect(beslissing.analyse.herkomst.systeemId).toBe('bridge-tv-v1-12');
    expect(beslissing.analyse.herkomst.regelId).toBe('btv-antw-1c-1d');
    expect(beslissing.analyse.herkomst.familieId).toBe('btv-opening-1-amersfoort');
  });

  it('2. (Bug B) toont de knop "Terug naar toernooi" op de speeltafel en het scorescherm uitsluitend wanneer een toernooi actief is, en verbergt deze tijdens een regulier oefenspel', () => {
    const dummyContract: FinalContract = {
      level: 4,
      suit: 'spades',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
      bod: { bieder: 'south', niveau: 4, kleur: 'spades' },
    };

    // A. Regulier oefenspel op GameTable (geen actief toernooi: isToernooiModus=false, zelfs als onTerugNaarToernooi-callback is meegegeven)
    const oefenTafelHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        autoStartVeiling: false,
        isToernooiModus: false,
        onTerugNaarToernooi: vi.fn(),
        initialFinalContract: dummyContract,
        initialSlagenStand: { nz: 10, ow: 3 },
        initialResultaatGeopend: true,
      })
    );
    expect(oefenTafelHtml).not.toContain('data-testid="terug-naar-toernooi-btn"');
    expect(oefenTafelHtml).toContain('data-testid="speeltafel-terug-btn"');
    expect(oefenTafelHtml).toContain('Terug naar Overzicht');
    expect(oefenTafelHtml).not.toContain('Terug naar Toernooi');

    // B. Actief toernooi op GameTable (isToernooiModus=true + onTerugNaarToernooi): enkele terugknop "Terug naar Toernooi" zonder duplicaat
    const toernooiTafelHtml = renderToStaticMarkup(
      React.createElement(GameTable, {
        autoStartVeiling: false,
        isToernooiModus: true,
        onTerugNaarToernooi: vi.fn(),
      })
    );
    expect(toernooiTafelHtml).toContain('data-testid="speeltafel-terug-btn"');
    expect(toernooiTafelHtml).toContain('Terug naar Toernooi');
    expect(toernooiTafelHtml).not.toContain('data-testid="terug-naar-toernooi-btn"');

    // C. ScoreScreen zonder actief toernooi (isToernooiModus=false) vs met actief toernooi (isToernooiModus=true)
    const scoreZonderToernooiHtml = renderToStaticMarkup(
      React.createElement(ScoreScreen, {
        contract: dummyContract,
        tricksMade: 10,
        vulnerability: 'None',
        onNieuwSpel: vi.fn(),
        onTerugNaarToernooi: vi.fn(),
        isToernooiModus: false,
      })
    );
    expect(scoreZonderToernooiHtml).not.toContain('data-testid="terug-naar-toernooi-btn"');

    const scoreMetToernooiHtml = renderToStaticMarkup(
      React.createElement(ScoreScreen, {
        contract: dummyContract,
        tricksMade: 10,
        vulnerability: 'None',
        onNieuwSpel: vi.fn(),
        onTerugNaarToernooi: vi.fn(),
        isToernooiModus: true,
      })
    );
    expect(scoreMetToernooiHtml).toContain('data-testid="terug-naar-toernooi-btn"');
  });
});
