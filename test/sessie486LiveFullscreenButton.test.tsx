import { createElement } from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { createInitialLiveTableState, type LiveTableState } from '../src/network/liveTableState';

function makeTableState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  const base = createInitialLiveTableState('casual-486');
  return {
    ...base,
    tableId: 'casual-486',
    boardNo: 1,
    phase: 'BIDDING',
    role: 'Z',
    dealer: 'N',
    turn: 'Z',
    auction: [],
    trick: [],
    tricksWon: { NS: 0, EW: 0 },
    seats: [
      { seat: 'N', connected: true, name: 'Anna', isRobot: false },
      { seat: 'O', connected: true, name: 'Bram', isRobot: false },
      { seat: 'Z', connected: true, name: 'Clara', isRobot: false },
      { seat: 'W', connected: true, name: 'Daan', isRobot: false },
    ],
    ...overrides,
  };
}

describe('Sessie 486 — Fullscreen-knop op netwerktafels (vrij spelen, online toernooien)', () => {
  const originalDocument = (globalThis as { document?: unknown }).document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      Object.defineProperty(globalThis, 'document', {
        value: originalDocument,
        configurable: true,
        writable: true,
      });
    }
  });

  function stubFullscreenDocument(isFullscreen: boolean): void {
    Object.defineProperty(globalThis, 'document', {
      value: {
        fullscreenEnabled: true,
        fullscreenElement: isFullscreen ? {} : null,
        documentElement: { requestFullscreen: () => Promise.resolve() },
        exitFullscreen: () => Promise.resolve(),
        addEventListener: () => {},
        removeEventListener: () => {},
      },
      configurable: true,
      writable: true,
    });
  }

  it('toont de fullscreen on/off knop op een casual netwerktafel als de browser fullscreen ondersteunt', () => {
    stubFullscreenDocument(false);
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=casual-486&token=tok_z',
          initialState: makeTableState({ managedByTournament: false }),
          initialConnectionStatus: 'open',
        })
      )
    );
    expect(html).toContain('data-testid="live-fullscreen-btn"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('Volledig scherm');
  });

  it('toont de fullscreen-knop ook op online toernooitafels (speler en TD) en toont Verlaten-state als actief', () => {
    stubFullscreenDocument(true);
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'en' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-486-T1&tournament=tour-486&role=spec',
          initialState: makeTableState({
            tableId: 'tour-486-T1',
            managedByTournament: true,
            role: 'spec',
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_486',
        })
      )
    );
    expect(html).toContain('data-testid="live-fullscreen-btn"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Exit fullscreen');
  });

  it('verbergt de fullscreen-knop wanneer fullscreen niet ondersteund wordt', () => {
    Object.defineProperty(globalThis, 'document', {
      value: {
        fullscreenEnabled: false,
        fullscreenElement: null,
        documentElement: {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
      configurable: true,
      writable: true,
    });
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=casual-486&token=tok_z',
          initialState: makeTableState(),
          initialConnectionStatus: 'open',
        })
      )
    );
    expect(html).not.toContain('data-testid="live-fullscreen-btn"');
  });
});
