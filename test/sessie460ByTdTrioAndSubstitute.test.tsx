import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  buildBackendPartnerName,
  exportTdAddressBookJson,
  filterTdAddressBookPairs,
  formatTdAddressBookPairLabel,
  importTdAddressBookJson,
  loadTdAddressBook,
  recordTdAddressBookPair,
  saveTdAddressBook,
  createEmptyTdAddressBook,
} from '../src/storage/tdAddressBook';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('Sessie 460 — i18n fix, invallers en driemanschap in + Paar toevoegen', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: createMemoryStorage(),
        location: { hash: '', pathname: '/', origin: 'https://mybridge.test', search: '' },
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
      value: origWindow,
    });
  });

  it('1. bevat veldSpeler, veldPartner, herstelcodeLabel, veldDerdeSpeler en tdEenmaligInvallerLabel in NL/EN/FR', () => {
    expect(nlVertalingen.onlineTournaments.veldSpeler).toBe('Speler 1');
    expect(nlVertalingen.onlineTournaments.veldPartner).toBe('Speler 2 (partner)');
    expect(enVertalingen.onlineTournaments?.veldSpeler).toBe('Player 1');
    expect(enVertalingen.onlineTournaments?.veldPartner).toBe('Player 2 (partner)');
    expect(frVertalingen.onlineTournaments?.veldSpeler).toBe('Joueur 1');
    expect(frVertalingen.onlineTournaments?.veldPartner).toBe('Joueur 2 (partenaire)');

    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);

    for (const key of [
      'veldSpeler',
      'veldPartner',
      'herstelcodeLabel',
      'veldDerdeSpeler',
      'tdEenmaligInvallerLabel',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });

  it('2. bouwt backend player2Name als "<Speler 2> / <Speler 3>" bij een driemanschap', () => {
    expect(buildBackendPartnerName('Ben', 'Cora')).toBe('Ben / Cora');
    expect(buildBackendPartnerName('Ben', '')).toBe('Ben');
    expect(buildBackendPartnerName('', 'Cora')).toBe('Cora');
    expect(buildBackendPartnerName('', '')).toBeUndefined();
    expect(buildBackendPartnerName(undefined, undefined)).toBeUndefined();
  });

  it('3. bewaart, dedupliceert, filtert, exporteert en importeert player3Name in het lokale tdAddressBook', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna Jansen', player2Name: 'Ben Pieters', player3Name: 'Cora Smit' },
      '2026-12-30T19:00:00.000Z'
    );
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'anna jansen', player2Name: 'ben pieters', player3Name: 'cora smit' },
      '2026-12-30T20:00:00.000Z'
    );
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna Jansen', player2Name: 'Ben Pieters' },
      '2026-12-30T18:00:00.000Z'
    );

    expect(book.players).toHaveLength(3);
    expect(book.pairs).toHaveLength(2);
    expect(book.pairs[0]).toMatchObject({
      player1Name: 'Anna Jansen',
      player2Name: 'Ben Pieters',
      player3Name: 'Cora Smit',
    });
    expect(formatTdAddressBookPairLabel(book.pairs[0])).toBe('Anna Jansen · Ben Pieters · Cora Smit');
    expect(filterTdAddressBookPairs(book.pairs, 'cora')).toHaveLength(1);

    saveTdAddressBook(book);
    const reloaded = loadTdAddressBook();
    expect(reloaded.pairs[0].player3Name).toBe('Cora Smit');

    const json = exportTdAddressBookJson(reloaded);
    const imported = importTdAddressBookJson(json);
    expect(imported.pairs[0].player3Name).toBe('Cora Smit');
  });

  it('4. rendert het invaller-vinkje en het 3e speler-veld in het open + Paar toevoegen-formulier zonder rauwe i18n-sleutels', () => {
    const detail: OnlineTournamentDetail = {
      id: 't-460',
      title: 'Clubavond',
      format: 'MP',
      rounds: 4,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'OPEN',
      approvedCount: 0,
      role: 'td',
      registrations: [],
    };

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-460',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 1,
          initialByTdOpen: true,
        }),
      })
    );

    expect(html).toContain('data-testid="td-by-td-form"');
    expect(html).toContain('data-testid="td-by-td-player3-input"');
    expect(html).toContain('data-testid="td-by-td-oneoff-checkbox"');
    expect(html).toContain('Speler 1');
    expect(html).toContain('Speler 2 (partner)');
    expect(html).toContain('3e speler / driemanschap (optioneel)');
    expect(html).toContain('Eenmalig / invaller');
    expect(html).not.toContain('onlineTournaments.veldSpeler');
    expect(html).not.toContain('onlineTournaments.veldPartner');
    expect(html).not.toContain('onlineTournaments.herstelcodeLabel');
  });
});
