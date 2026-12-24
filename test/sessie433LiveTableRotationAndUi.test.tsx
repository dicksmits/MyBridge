import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  createInitialLiveTableState,
  formatLiveTableDocumentTitle,
  getRotatedSeatPositions,
  groupHandBySuit,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

describe('Sessie 433 — Netwerk speeltafel rotatie, titel, dummy, highlights, sortering & taal', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. roteert de 4 stoelen met de klok mee (N -> O -> Z -> W) zodat eigen stoel altijd onderin staat', () => {
    expect(getRotatedSeatPositions('Z')).toEqual({
      bottom: 'Z',
      left: 'W',
      top: 'N',
      right: 'O',
    });
    expect(getRotatedSeatPositions('N')).toEqual({
      bottom: 'N',
      left: 'O',
      top: 'Z',
      right: 'W',
    });
    expect(getRotatedSeatPositions('O')).toEqual({
      bottom: 'O',
      left: 'Z',
      top: 'W',
      right: 'N',
    });
    expect(getRotatedSeatPositions('W')).toEqual({
      bottom: 'W',
      left: 'N',
      top: 'O',
      right: 'Z',
    });
    // Fallback voor kijker / onbekende rol
    expect(getRotatedSeatPositions('spec')).toEqual({
      bottom: 'Z',
      left: 'W',
      top: 'N',
      right: 'O',
    });
    expect(getRotatedSeatPositions(null)).toEqual({
      bottom: 'Z',
      left: 'W',
      top: 'N',
      right: 'O',
    });
  });

  it('2. formatteert document.title en header-identiteit met tafel, volledige windrichting en naam', () => {
    expect(
      formatLiveTableDocumentTitle({ tableId: 'T1', role: 'N', playerName: 'a', lang: 'nl' })
    ).toBe('T1 - Noord (a)');
    expect(
      formatLiveTableDocumentTitle({ tableId: 'T1', role: 'O', playerName: 'Bram', lang: 'en' })
    ).toBe('T1 - East (Bram)');
    expect(
      formatLiveTableDocumentTitle({ tableId: 'T1', role: 'W', playerName: 'Luc', lang: 'fr' })
    ).toBe('T1 - Ouest (Luc)');
    expect(
      formatLiveTableDocumentTitle({ tableId: 'T2', role: 'Z', playerName: '', lang: 'nl' })
    ).toBe('T2 - Zuid');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('T1'),
            role: 'N',
            dealer: 'O',
            turn: 'W',
            seats: [
              { seat: 'N', connected: true, name: 'a', isRobot: false },
              { seat: 'O', connected: true, name: 'b', isRobot: false },
              { seat: 'Z', connected: true, name: 'c', isRobot: false },
              { seat: 'W', connected: true, name: 'd', isRobot: false },
            ],
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="live-player-header-identity"');
    expect(html).toContain('T1 - Noord (a)');

    // Controleer rotatie in DOM-slots voor Noord (onder=N, links=O, boven=Z, rechts=W)
    expect(html).toMatch(/data-testid="live-seat-slot-top"[\s\S]*?data-testid="live-seat-Z"/);
    expect(html).toMatch(/data-testid="live-seat-slot-left"[\s\S]*?data-testid="live-seat-O"/);
    expect(html).toMatch(/data-testid="live-seat-slot-right"[\s\S]*?data-testid="live-seat-W"/);
    expect(html).toMatch(/data-testid="live-seat-slot-bottom"[\s\S]*?data-testid="live-seat-N"/);
  });

  it('3. opent de dummy op de eigen windrichting van de dummy op de geroteerde tafel', () => {
    // Speler is Oost (onder=O, links=Z, boven=W, rechts=N); dummy is Zuid -> moet in slot "left" openen
    const eastViewHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('T1'),
            role: 'O',
            phase: 'PLAYING',
            declarer: 'N',
            dummySeat: 'Z',
            dealer: 'N',
            turn: 'O',
            hand: ['♠A', '♠K'],
            dummy: ['♥A', '♣2'],
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(eastViewHtml).toContain('data-dummy-position="left"');
    expect(eastViewHtml).toMatch(
      /data-testid="live-seat-slot-left"[\s\S]*?data-testid="live-dummy-hand"/
    );
  });

  it('4. markeert duidelijk welke stoel aan de beurt (turn) en welke gever (dealer) is', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('T1'),
            role: 'Z',
            phase: 'BIDDING',
            dealer: 'O',
            turn: 'W',
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="live-dealer-badge-O"');
    expect(html).not.toContain('data-testid="live-dealer-badge-N"');
    expect(html).toMatch(/data-testid="live-seat-W"[^>]*data-is-turn="true"/);
    expect(html).toMatch(/data-testid="live-seat-O"[^>]*data-is-dealer="true"/);
    expect(html).toMatch(/data-testid="live-seat-N"[^>]*data-is-turn="false"/);
  });

  it('5. sorteert eigen hand standaard op S,H,D,C hoog->laag en respecteert spelervoorkeuren', () => {
    const rawHand = ['♣2', '♥K', '♠T', '♦A', '♠A', '♣K', '♣Q', '♠2', '♥3'];

    const defaultGroups = groupHandBySuit(rawHand);
    expect(defaultGroups.map((g) => g.suit)).toEqual(['S', 'H', 'D', 'C']);
    expect(defaultGroups[0].cards).toEqual(['♠A', '♠T', '♠2']);
    expect(defaultGroups[3].cards).toEqual(['♣K', '♣Q', '♣2']);

    // Kleurvolgorde shkr (♠, ♥, ♣, ♦) + laag naar hoog
    const shkrAsc = groupHandBySuit(rawHand, {
      kleurVolgorde: 'shkr',
      kaartRichting: 'laag_naar_hoog',
    });
    expect(shkrAsc.map((g) => g.suit)).toEqual(['S', 'H', 'C', 'D']);
    expect(shkrAsc[0].cards).toEqual(['♠2', '♠T', '♠A']);

    // Kleurlengte (langste kleur eerst: S=3 & C=3 -> S voor C door shrk, dan H=2, dan D=1)
    const lengthGroups = groupHandBySuit(rawHand, {
      sorteervolgorde: 'kleurlengte',
      kleurVolgorde: 'khsr',
    });
    expect(lengthGroups.map((g) => g.suit)).toEqual(['C', 'S', 'H', 'D']);
  });

  it('6. toont subtiele taalkeuzeknoppen (NL/EN/FR) met i18n-pariteit', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...createInitialLiveTableState('T1'), role: 'Z' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="live-lang-switcher"');
    expect(html).toContain('data-testid="live-lang-btn-nl"');
    expect(html).toContain('data-testid="live-lang-btn-en"');
    expect(html).toContain('data-testid="live-lang-btn-fr"');

    const keys = ['geverKortLabel', 'geverTitelLabel', 'taalKeuzeLabel'] as const;
    for (const key of keys) {
      expect(nlVertalingen.liveTable[key]).toBeTruthy();
      expect(enVertalingen.liveTable?.[key]).toBeTruthy();
      expect(frVertalingen.liveTable?.[key]).toBeTruthy();
    }
  });
});
