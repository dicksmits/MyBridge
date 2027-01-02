import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  clearStoredParticipantPlayerSlot,
  getStoredParticipantPlayerSlot,
  resolveSeatForPlayerSlot,
  saveStoredParticipantPlayerSlot,
} from '../src/network/onlineTournamentClient';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import App, { type AppProps } from '../src/App';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Sessie 469 (vervolg) — Vaste stoelkeuze bij 1 paar-link (player1 = N/O, player2 = Z/W)', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    const memStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage: memStorage,
        location: { origin: 'https://mybridge.app', pathname: '/', search: '', hash: '' },
        dispatchEvent: () => true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
  });

  it('1. slaat spelerkeuze (player1/player2) lokaal op onder tournamentId:participantToken en kan deze wissen', () => {
    expect(getStoredParticipantPlayerSlot('tour-1', 'pt-abc')).toBeNull();
    saveStoredParticipantPlayerSlot('tour-1', 'pt-abc', 'player1');
    saveStoredParticipantPlayerSlot('tour-1', 'pt-xyz', 'player2');
    expect(getStoredParticipantPlayerSlot('tour-1', 'pt-abc')).toBe('player1');
    expect(getStoredParticipantPlayerSlot('tour-1', 'pt-xyz')).toBe('player2');
    expect(getStoredParticipantPlayerSlot('tour-2', 'pt-abc')).toBeNull();

    clearStoredParticipantPlayerSlot('tour-1', 'pt-abc');
    expect(getStoredParticipantPlayerSlot('tour-1', 'pt-abc')).toBeNull();
    expect(getStoredParticipantPlayerSlot('tour-1', 'pt-xyz')).toBe('player2');
  });

  it('2. leidt de automatische windrichting per ronde exact af (NZ -> N/Z, OW -> O/W, BYE -> null)', () => {
    expect(resolveSeatForPlayerSlot('NS', 'player1')).toBe('N');
    expect(resolveSeatForPlayerSlot('NS', 'player2')).toBe('S');
    expect(resolveSeatForPlayerSlot('EW', 'player1')).toBe('E');
    expect(resolveSeatForPlayerSlot('EW', 'player2')).toBe('W');
    expect(resolveSeatForPlayerSlot('BYE', 'player1')).toBeNull();
    expect(resolveSeatForPlayerSlot('BYE', 'player2')).toBeNull();
  });

  it('3. toont compacte "Wie ben jij?" keuzekaart als er nog geen speler is gekozen', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(OnlineTournamentsView, {
          workerUrl: 'https://worker.test',
          initialTournaments: [],
          initialParticipantSeat: {
            tournamentId: 'tour-469',
            tournamentTitle: 'Clubavond 469',
            participantToken: 'pt-469',
            player1Name: 'Anna Jansen',
            player2Name: 'Ben Pieters',
            pairLabel: 'Anna Jansen & Ben Pieters',
            round: 1,
            tableId: 'T1',
            direction: 'EW',
            pairNo: 2,
            selectedPlayerSlot: null,
          },
        })
      )
    );

    expect(html).toContain('data-testid="online-participant-who-are-you-card"');
    expect(html).toContain('Wie ben jij?');
    expect(html).toContain('data-testid="online-choose-player1-btn"');
    expect(html).toContain('Ik ben Anna Jansen (speelt Noord of Oost)');
    expect(html).toContain('data-testid="online-choose-player2-btn"');
    expect(html).toContain('Ik ben Ben Pieters (speelt Zuid of West)');
  });

  it('4. toont de berekende stoel en subtiele "Wissel speler"-knop zodra een speler is gekozen', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(OnlineTournamentsView, {
          workerUrl: 'https://worker.test',
          initialTournaments: [],
          initialParticipantSeat: {
            tournamentId: 'tour-469',
            tournamentTitle: 'Clubavond 469',
            participantToken: 'pt-469',
            player1Name: 'Anna Jansen',
            player2Name: 'Ben Pieters',
            pairLabel: 'Anna Jansen & Ben Pieters',
            round: 2,
            tableId: 'T3',
            direction: 'EW',
            pairNo: 4,
            selectedPlayerSlot: 'player1',
          },
        })
      )
    );

    expect(html).toContain('data-testid="online-participant-seat-banner"');
    expect(html).toContain('Anna Jansen');
    expect(html).toContain('Oost (O)');
    expect(html).toContain('data-testid="online-switch-player-btn"');
    expect(html).toContain('Wissel speler');
    expect(html).not.toContain('data-testid="online-participant-who-are-you-card"');
  });

  it('5. opent ?onlineTournament=<id>&token=<tok> in OnlineTournamentsView in plaats van legacy live-table modus en houdt NL/EN/FR in pariteit', () => {
    const appHtml = renderToStaticMarkup(
      createElement<AppProps>(App, {
        initieleUrlSearch: '?onlineTournament=tour-469&token=pt-469',
      })
    );
    expect(appHtml).toContain('data-testid="online-tournaments-view"');

    const keys = [
      'wieBenJijTitel',
      'wieBenJijSpeler1Knop',
      'wieBenJijSpeler2Knop',
      'wisselSpelerKnop',
      'deelnemerStoelLabel',
      'deelnemerStoelNoord',
      'deelnemerStoelOost',
      'deelnemerStoelZuid',
      'deelnemerStoelWest',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.onlineTournaments[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
