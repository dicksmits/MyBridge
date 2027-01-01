import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  createEmptyTdAddressBook,
  deleteTdAddressBookPair,
  deleteTdAddressBookPlayerCascade,
  getPairGroups,
  getPlayerPairs,
  movePairBetweenGroups,
  recordTdAddressBookPair,
  upsertTdAddressBookGroup,
  upsertTdAddressBookPlayer,
} from '../src/storage/tdAddressBook';
import { TdAddressBookPairsSection } from '../src/components/TdAddressBookPairsSection';

describe('Sessie 490 — Lifecycle-logica TD-adresboek (verhuizen, uit elkaar, stoppen)', () => {
  it('vindt afhankelijke paren voor een speler en groepen voor een paar', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { id: 'pl-1', name: 'Anna' });
    book = recordTdAddressBookPair(book, {
      player1Name: 'Anna',
      player2Name: 'Bram',
      player3Name: 'Clara',
    });
    const pair = book.pairs[0];
    book = upsertTdAddressBookGroup(book, {
      id: 'gr-a',
      name: 'Groep A',
      pairIds: [pair.id!],
    });
    book = upsertTdAddressBookGroup(book, {
      id: 'gr-b',
      name: 'Groep B',
      pairIds: [],
    });

    expect(getPlayerPairs(book, 'Anna')).toHaveLength(1);
    expect(getPlayerPairs(book, 'Clara')).toHaveLength(1);
    expect(getPlayerPairs(book, 'Onbekend')).toHaveLength(0);
    expect(getPairGroups(book, pair.id!).map((g) => g.name)).toEqual(['Groep A']);
  });

  it('verhuist een paar direct van Groep A naar Groep B zonder dat het uit het adresboek verdwijnt', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(book, { player1Name: 'Anna', player2Name: 'Bram' });
    const pairId = book.pairs[0].id!;
    book = upsertTdAddressBookGroup(book, { id: 'gr-a', name: 'Groep A', pairIds: [pairId] });
    book = upsertTdAddressBookGroup(book, { id: 'gr-b', name: 'Groep B', pairIds: [] });

    const moved = movePairBetweenGroups(book, pairId, 'gr-a', 'gr-b');
    expect(moved.pairs).toHaveLength(1);
    expect(moved.groups.find((g) => g.id === 'gr-a')?.pairIds).toEqual([]);
    expect(moved.groups.find((g) => g.id === 'gr-b')?.pairIds).toEqual([pairId]);
  });

  it('verwijdert ook een legacy-paar zonder id en ruimt bij cascade-delete van speler alle paren en groepsreferenties op', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { id: 'pl-anna', name: 'Anna' });
    book = upsertTdAddressBookPlayer(book, { id: 'pl-bram', name: 'Bram' });
    book = {
      ...book,
      pairs: [
        {
          // opzettelijk zonder id (legacy)
          player1Name: 'Anna',
          player2Name: 'Bram',
          lastUsedIso: '2027-01-01T10:00:00Z',
        },
      ],
    };

    const afterLegacyDelete = deleteTdAddressBookPair(book, 'anna||bram||');
    expect(afterLegacyDelete.pairs).toHaveLength(0);

    // Cascade bij stoppen/overlijden van een speler
    let book2 = createEmptyTdAddressBook();
    book2 = upsertTdAddressBookPlayer(book2, { id: 'pl-1', name: 'Anna' });
    book2 = upsertTdAddressBookPlayer(book2, { id: 'pl-2', name: 'Bram' });
    book2 = recordTdAddressBookPair(book2, { player1Name: 'Anna', player2Name: 'Bram' });
    book2 = recordTdAddressBookPair(book2, { player1Name: 'Daan', player2Name: 'Eva' });
    const pAnna = book2.pairs.find((p) => p.player1Name === 'Anna')!;
    const pDaan = book2.pairs.find((p) => p.player1Name === 'Daan')!;
    book2 = upsertTdAddressBookGroup(book2, {
      id: 'gr-1',
      name: 'Clubavond',
      pairIds: [pAnna.id!, pDaan.id!],
    });

    const afterCascade = deleteTdAddressBookPlayerCascade(book2, 'pl-1');
    expect(afterCascade.players.some((p) => p.id === 'pl-1')).toBe(false);
    expect(afterCascade.pairs.map((p) => p.id)).toEqual([pDaan.id]);
    expect(afterCascade.groups[0].pairIds).toEqual([pDaan.id]);
    // Bram blijft als speler gewoon bestaan zodat hij met een nieuwe partner kan spelen
    expect(afterCascade.players.some((p) => p.name === 'Bram')).toBe(true);
  });

  it('toont verwijderknop ook voor legacy-paren zonder id en toont groepschip op de paarrij', () => {
    let book = createEmptyTdAddressBook();
    book = {
      ...book,
      pairs: [
        {
          id: 'pr-1',
          player1Name: 'Anna',
          player2Name: 'Bram',
          lastUsedIso: '2027-01-01T10:00:00Z',
        },
        {
          // legacy zonder id
          player1Name: 'Daan',
          player2Name: 'Eva',
          lastUsedIso: '2027-01-01T09:00:00Z',
        },
      ],
      groups: [{ id: 'gr-1', name: 'Maandag A', pairIds: ['pr-1'] }],
    };

    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdAddressBookPairsSection, {
          addressBook: book,
          onAddressBookChange: () => {},
        })
      )
    );

    expect(html).toContain('Maandag A');
    expect(html).toContain('data-testid="td-ab-pair-delete-pr-1"');
    expect(html).toContain('data-testid="td-ab-pair-delete-daan||eva||"');
    expect(html).toContain('data-testid="td-ab-pair-groups-btn-pr-1"');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de nieuwe lifecycle-sleutels', () => {
    const keys = [
      'tdAdresboekSpelerInParenWaarschuwing',
      'tdAdresboekSpelerCascadeVerwijderKnop',
      'tdAdresboekPaarInGroepenWaarschuwing',
      'tdAdresboekPaarCascadeVerwijderKnop',
      'tdAdresboekGroepenKnop',
    ] as const;

    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
