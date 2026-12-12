import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { Header } from '../src/ui/Header';
import { StartHub } from '../src/ui/components/StartHub';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { HandComposer } from '../src/ui/components/HandComposer';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import {
  addCompletedGame,
  clearGameHistory,
  getCompletedGames,
} from '../src/store/gameHistoryStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { Kleur as CardsKleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type FinalContract } from '../src/types/bidding';
import type { CompletedGame } from '../src/types/gameHistory';

function k(kleur: CardsKleur, rang: Rang): Card {
  return { kleur, rang };
}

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

function maakTestCompletedGame(id = 'game-test-160'): CompletedGame {
  const dummyHand: Card[] = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Klaveren, Rang.Boer),
  ];

  return {
    id,
    timestamp: Date.now(),
    boardNumber: 1,
    contract: {
      declarer: 'south',
      level: 4,
      suit: 'hearts',
      isDouble: false,
      isRedouble: false,
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 420,
    vulnerability: 'None',
    isRondgepast: false,
    deal: {
      north: dummyHand,
      east: dummyHand,
      south: dummyHand,
      west: dummyHand,
    },
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    biddingTraces: [],
    slagen: [],
    gever: 'Noord',
  };
}

describe('Opdracht 160 — Herstructurering Navigatie, Start-Hub & Gebruikersstromen', () => {
  beforeEach(() => {
    const localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    userPreferencesStore.stelWedstrijdregelsIn(false);
    clearGameHistory();
  });

  it('1. toont een vaste hoofdnavigatie met 4 pijlers (Spelen, Analyse, Biedsysteem, Voorkeuren), actieve systeemstatuspil, wedstrijdregels-toggle en secundaire Over & Spelregels-knop', () => {
    const headerHtml = renderToStaticMarkup(
      React.createElement(Header, {
        actieveTab: 'spelen',
        onTabWissel: () => {},
        onNieuwSpel: () => {},
      })
    );

    // 4 primaire pijlers
    expect(headerHtml).toContain('data-testid="nav-spelen-btn"');
    expect(headerHtml).toContain('Spelen');

    expect(headerHtml).toContain('data-testid="nav-analyse-btn"');
    expect(headerHtml).toContain('Analyse');

    expect(headerHtml).toContain('data-testid="nav-biedsystemen-btn"');
    expect(headerHtml).toContain('Biedsysteem');

    expect(headerHtml).toContain('data-testid="nav-voorkeuren-btn"');
    expect(headerHtml).toContain('Voorkeuren');

    // Statuspil actief biedsysteem
    expect(headerHtml).toContain('data-testid="nav-active-system-pill"');
    expect(headerHtml).toContain('Biedermeijer Groen');

    // Snelle Wedstrijdregels toggle / badge
    expect(headerHtml).toContain('data-testid="nav-wedstrijdregels-toggle"');
    expect(headerHtml).toContain('Wedstrijdregels: Uit');

    // Subtiel info-icoon Over MyBridge & Credits (niet langer een primaire navigatieknop)
    expect(headerHtml).toContain('data-testid="nav-info-over-btn"');
    expect(headerHtml).toContain('Over MyBridge &amp; Credits');

    // Volledige App integreert Header en Start-Hub
    const appHtml = renderToStaticMarkup(React.createElement(App));
    expect(appHtml).toContain('MyBridge');
    expect(appHtml).toContain('data-testid="start-hub-container"');
  });

  it('2. toont in de Start-Hub 3 duidelijke keuzekaarten en opent na afloop van een spel via "Bekijk biedverloop & analyse" direct de Bidding Inspector met het gespeelde spel voorgeladen', () => {
    // 2a. Start-Hub keuzekaarten
    userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'developer' });
    const startHubHtml = renderToStaticMarkup(
      React.createElement(StartHub, {
        onStartVrijSpel: () => {},
        onOpenToernooien: () => {},
        onOpenInspectorMetSpel: () => {},
        heeftLopendSpel: false,
        laatsteSpel: null,
      })
    );

    expect(startHubHtml).toContain('data-testid="start-hub-vrij-spel-btn"');
    expect(startHubHtml).toContain('Vrij Spel');

    expect(startHubHtml).toContain('data-testid="start-hub-toernooi-btn"');
    expect(startHubHtml).toContain('Toernooien &amp; Competitie');

    expect(startHubHtml).toContain('data-testid="start-hub-handwerkplaats-btn"');

    // 2b. ScoreScreen toont de knop "Bekijk biedverloop & analyse"
    const contract: FinalContract = {
      declarer: 'south',
      level: 4,
      suit: 'hearts',
      isDouble: false,
      isRedouble: false,
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
    };

    const scoreHtml = renderToStaticMarkup(
      React.createElement(ScoreScreen, {
        contract,
        tricksMade: 10,
        vulnerability: 'None',
        onNieuwSpel: () => {},
        onBekijkAnalyse: () => {},
      })
    );

    expect(scoreHtml).toContain('data-testid="bekijk-biedverloop-analyse-btn"');
    expect(scoreHtml).toContain('Bekijk biedverloop &amp; analyse');

    // 2c. Legacy 'inspector'-route opent in Sessie 254 direct de verenigde Analysetafel met Bieden-zijbalk voorgeladen
    const testGame = maakTestCompletedGame('game-test-160');
    addCompletedGame(testGame);
    expect(getCompletedGames()).toHaveLength(1);
    userPreferencesStore.werkVoorkeurenBij({ inspectieModus: 'developer' });

    const analyseViewHtml = renderToStaticMarkup(
      React.createElement(AnalyseAndComposerView, {
        actieveSubTab: 'inspector',
        onSubTabWissel: () => {},
      })
    );

    expect(analyseViewHtml).not.toContain('data-testid="tab-bidding-inspector"');
    expect(analyseViewHtml).not.toContain('data-testid="bidding-inspector-container"');
    expect(analyseViewHtml).toContain('data-testid="analyse-werkplek-balk"');
    expect(analyseViewHtml).toContain('data-testid="tab-kaartentafel-replay"');
    expect(analyseViewHtml).toContain('data-testid="tab-spelgeschiedenis"');
    expect(analyseViewHtml).toContain('data-testid="tab-scenario-composer"');
    expect(analyseViewHtml).toContain('data-testid="kaartentafel-tab-container"');
    expect(analyseViewHtml).toContain('data-testid="analyse-sidebar"');
    expect(analyseViewHtml).toContain('data-testid="bidding-history-table"');
    expect(analyseViewHtml).toContain('4♥ door Zuid');

    const geschiedenisHtml = renderToStaticMarkup(
      React.createElement(AnalyseAndComposerView, {
        actieveSubTab: 'geschiedenis',
        onSubTabWissel: () => {},
      })
    );
    expect(geschiedenisHtml).toContain('data-testid="tab-kaartentafel-replay"');
    expect(geschiedenisHtml).toContain('data-testid="tab-spelgeschiedenis"');
    expect(geschiedenisHtml).toContain('data-testid="tab-scenario-composer"');
  });

  it('3. biedt in de Handwerkplaats directe knoppen "Speel deze deal aan tafel" en "Analyseer biedverloop"', () => {
    const dummyDeal = {
      north: [k(CardsKleur.Schoppen, Rang.Aas)],
      east: [k(CardsKleur.Harten, Rang.Heer)],
      south: [k(CardsKleur.Ruiten, Rang.Vrouw)],
      west: [k(CardsKleur.Klaveren, Rang.Boer)],
    };

    const composerHtml = renderToStaticMarkup(
      React.createElement(HandComposer, {
        initialDeal: dummyDeal,
        onSpeelAanTafel: () => {},
        onTestBiedverloopInInspector: () => {},
      })
    );

    expect(composerHtml).toContain('data-testid="composer-speel-aan-tafel-btn"');
    expect(composerHtml).toContain('Speel deze deal aan tafel');

    expect(composerHtml).toContain('data-testid="composer-test-inspector-btn"');
    expect(composerHtml).toContain('Analyseer biedverloop');
  });
});
