import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  createEmptyTdAddressBook,
  upsertTdAddressBookPlayer,
} from '../src/storage/tdAddressBook';
import { TdAddressBookPairsSection } from '../src/components/TdAddressBookPairsSection';

describe('Sessie 489 — Bestaande spelers kiezen bij aanmaken/bewerken van paren', () => {
  it('koppelt Speler 1, 2 en 3 aan een datalist gevuld met de spelers uit het adresboek', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { id: 'pl-1', name: 'Anna Jansen' });
    book = upsertTdAddressBookPlayer(book, { id: 'pl-2', name: 'Bram Visser' });
    book = upsertTdAddressBookPlayer(book, { id: 'pl-3', name: 'Clara Bakker' });
    book = upsertTdAddressBookPlayer(book, {
      id: 'pl-arch',
      name: 'Gearchiveerde Speler',
      archived: true,
    });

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

    expect(html).toContain('data-testid="td-ab-players-datalist"');
    expect(html).toContain('list="td-ab-players-datalist"');
    expect(html).toContain('<option value="Anna Jansen">');
    expect(html).toContain('<option value="Bram Visser">');
    expect(html).toContain('<option value="Clara Bakker">');
    expect(html).not.toContain('<option value="Gearchiveerde Speler">');
  });
});
