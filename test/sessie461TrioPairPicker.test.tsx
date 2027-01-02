import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  createEmptyTdAddressBook,
  findTrioReservesForTable,
  formatTdAddressBookPairLabel,
  recordTdAddressBookPair,
  resolveTrioPair,
  saveTdAddressBook,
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

describe('Sessie 461 — Driemanschap 2-uit-3 paarselectie & reserve bij Stoel vervangen', () => {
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

  it('1. resolveTrioPair kiest exact 2 uit 3 spelers zonder namen samen te voegen', () => {
    expect(resolveTrioPair('Anna', 'Ben', 'Cora', '12')).toEqual({
      player1Name: 'Anna',
      player2Name: 'Ben',
      reserveName: 'Cora',
    });
    expect(resolveTrioPair('Anna', 'Ben', 'Cora', '13')).toEqual({
      player1Name: 'Anna',
      player2Name: 'Cora',
      reserveName: 'Ben',
    });
    expect(resolveTrioPair('Anna', 'Ben', 'Cora', '23')).toEqual({
      player1Name: 'Ben',
      player2Name: 'Cora',
      reserveName: 'Anna',
    });
  });

  it('2. formatTdAddressBookPairLabel toont een driemanschap neutraal als 3-speler groep (geen "B / C" koppeling)', () => {
    const trio = {
      player1Name: 'Anna Jansen',
      player2Name: 'Ben Pieters',
      player3Name: 'Cora Smit',
      lastUsedIso: '2026-12-30T19:00:00.000Z',
    };
    const label = formatTdAddressBookPairLabel(trio);
    expect(label).toBe('Anna Jansen · Ben Pieters · Cora Smit');
    expect(label).not.toContain(' / ');
  });

  it('3. findTrioReservesForTable herkent de 3e speler als reserve wanneer 2 van de 3 aan tafel zitten', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna Jansen', player2Name: 'Ben Pieters', player3Name: 'Cora Smit' },
      '2026-12-30T19:00:00.000Z'
    );
    expect(findTrioReservesForTable(book.pairs, 'Anna Jansen & Ben Pieters', 'Dirk & Eva')).toEqual([
      'Cora Smit',
    ]);
    expect(findTrioReservesForTable(book.pairs, 'Dirk & Eva', 'anna jansen & cora smit')).toEqual([
      'Ben Pieters',
    ]);
    expect(findTrioReservesForTable(book.pairs, 'Dirk & Eva', 'Fons & Greet')).toEqual([]);
  });

  it('4. toont de reserve-knop van een driemanschap bij Stoel vervangen in Stap 5 en biedt NL/EN/FR sleutelpariteit', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'tdDriemanschapKiesPaarLabel',
      'tdDriemanschapReserveLabel',
      'tdDriemanschapSnelleInvallerLabel',
    ]) {
      expect(nlKeys).toContain(key);
    }

    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna Jansen', player2Name: 'Ben Pieters', player3Name: 'Cora Smit' },
      '2026-12-30T19:00:00.000Z'
    );
    saveTdAddressBook(book);

    const detail: OnlineTournamentDetail = {
      id: 't-461',
      title: 'Clubavond',
      format: 'MP',
      rounds: 4,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'RUNNING',
      approvedCount: 2,
      role: 'td',
      currentRound: 1,
      registrations: [],
      tables: [
        {
          tableId: 'T1',
          nsPair: 'Anna Jansen & Ben Pieters',
          ewPair: 'Dirk & Eva',
          status: 'PLAYING',
        },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-461',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 5,
          initialSelectedTableId: 'T1',
        }),
      })
    );

    expect(html).toContain('data-testid="td-sub-trio-reserves"');
    expect(html).toContain('Cora Smit');
  });
});
