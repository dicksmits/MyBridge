import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  createEmptyTdAddressBook,
  deleteTdAddressBookGroup,
  deleteTdAddressBookPair,
  deleteTdAddressBookPlayer,
  recordTdAddressBookPair,
  updateTdAddressBookPair,
  upsertTdAddressBookGroup,
  upsertTdAddressBookPlayer,
} from '../src/storage/tdAddressBook';
import { TdAddressBookPlayersSection } from '../src/components/TdAddressBookPlayersSection';
import { TdAddressBookPairsSection } from '../src/components/TdAddressBookPairsSection';
import { TdAddressBookGroupsSection } from '../src/components/TdAddressBookGroupsSection';

describe('Sessie 487 — TD-adresboek CRUD (spelers, paren/driemanschappen, groepen)', () => {
  it('verwijdert een speler, paar (incl. referentie in groepen) en groep schoon zonder andere entries te raken', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { id: 'pl-1', name: 'Anna' }, '2027-01-01T10:00:00Z');
    book = upsertTdAddressBookPlayer(book, { id: 'pl-2', name: 'Bram' }, '2027-01-01T10:00:00Z');
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna', player2Name: 'Bram', player3Name: 'Clara', label: 'Team A' },
      '2027-01-01T10:05:00Z'
    );
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Daan', player2Name: 'Eva' },
      '2027-01-01T10:06:00Z'
    );
    const pair1 = book.pairs.find((p) => p.player1Name === 'Anna')!;
    const pair2 = book.pairs.find((p) => p.player1Name === 'Daan')!;
    expect(pair1.id).toBeTruthy();
    expect(pair2.id).toBeTruthy();

    book = upsertTdAddressBookGroup(book, {
      id: 'gr-1',
      name: 'Maandaggroep',
      pairIds: [pair1.id!, pair2.id!],
    });
    book = upsertTdAddressBookGroup(book, {
      id: 'gr-2',
      name: 'Donderdaggroep',
      pairIds: [pair2.id!],
    });

    // Verwijder paar 1 -> verdwijnt ook uit gr-1, paar 2 blijft overal behouden
    const afterPairDelete = deleteTdAddressBookPair(book, pair1.id!);
    expect(afterPairDelete.pairs.map((p) => p.id)).toEqual([pair2.id]);
    expect(afterPairDelete.groups.find((g) => g.id === 'gr-1')?.pairIds).toEqual([pair2.id]);

    // Verwijder groep 1 -> paren blijven intact, groep 2 blijft intact
    const afterGroupDelete = deleteTdAddressBookGroup(afterPairDelete, 'gr-1');
    expect(afterGroupDelete.groups.map((g) => g.id)).toEqual(['gr-2']);
    expect(afterGroupDelete.pairs).toHaveLength(1);

    // Verwijder speler pl-1 -> alleen pl-1 verdwijnt
    const afterPlayerDelete = deleteTdAddressBookPlayer(afterGroupDelete, 'pl-1');
    expect(afterPlayerDelete.players.some((p) => p.id === 'pl-1')).toBe(false);
    expect(afterPlayerDelete.players.some((p) => p.id === 'pl-2')).toBe(true);
  });

  it('wijzigt een bestaand paar/driemanschap met behoud van id en groepslidmaatschap', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna', player2Name: 'Bram', player3Name: 'Clara' },
      '2027-01-01T10:00:00Z'
    );
    const originalId = book.pairs[0].id!;
    book = upsertTdAddressBookGroup(book, {
      id: 'gr-1',
      name: 'A-lijn',
      pairIds: [originalId],
    });

    const updated = updateTdAddressBookPair(
      book,
      {
        id: originalId,
        player1Name: 'Anna',
        player2Name: 'Bram',
        player3Name: 'Daan',
        label: 'A-team',
      },
      '2027-01-01T11:00:00Z'
    );

    expect(updated.pairs).toHaveLength(1);
    expect(updated.pairs[0].id).toBe(originalId);
    expect(updated.pairs[0].player3Name).toBe('Daan');
    expect(updated.pairs[0].label).toBe('A-team');
    expect(updated.groups[0].pairIds).toEqual([originalId]);
  });

  it('rendert verwijderknoppen en beheer voor Spelers, Paren en Groepen', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { id: 'pl-1', name: 'Anna', email: 'anna@club.nl' });
    book = recordTdAddressBookPair(book, {
      player1Name: 'Anna',
      player2Name: 'Bram',
      player3Name: 'Clara',
    });
    const pairId = book.pairs[0].id!;
    book = upsertTdAddressBookGroup(book, { id: 'gr-1', name: 'A-lijn', pairIds: [pairId] });

    const playersHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdAddressBookPlayersSection, {
          addressBook: book,
          onAddressBookChange: () => {},
        })
      )
    );
    expect(playersHtml).toContain('data-testid="td-ab-player-delete-pl-1"');
    expect(playersHtml).toContain('data-testid="td-ab-player-search-input"');

    const pairsHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdAddressBookPairsSection, {
          addressBook: book,
          onAddressBookChange: () => {},
        })
      )
    );
    expect(pairsHtml).toContain('data-testid="td-ab-pairs-section"');
    expect(pairsHtml).toContain(`data-testid="td-ab-pair-edit-${pairId}"`);
    expect(pairsHtml).toContain(`data-testid="td-ab-pair-delete-${pairId}"`);
    expect(pairsHtml).toContain('Clara');

    const groupsHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdAddressBookGroupsSection, {
          addressBook: book,
          onAddressBookChange: () => {},
        })
      )
    );
    expect(groupsHtml).toContain('data-testid="td-ab-groups-section"');
    expect(groupsHtml).toContain('data-testid="td-ab-group-edit-gr-1"');
    expect(groupsHtml).toContain('data-testid="td-ab-group-delete-gr-1"');
    expect(groupsHtml).toContain('A-lijn');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de nieuwe TD-adresboekbeheersleutels', () => {
    const keys = [
      'tdAdresboekTabParen',
      'tdAdresboekTabGroepen',
      'tdAdresboekVerwijderenKnop',
      'tdAdresboekVerwijderBevestigKnop',
      'tdAdresboekZoekPlaceholder',
      'tdAdresboekPaarToevoegenKnop',
      'tdAdresboekGeenParenMelding',
      'tdAdresboekPaarOpgeslagenMelding',
      'tdAdresboekPaarVerwijderdMelding',
      'tdAdresboekSpelerVerwijderdMelding',
      'tdAdresboekGroepNaamLabel',
      'tdAdresboekGroepToevoegenKnop',
      'tdAdresboekGeenGroepenMelding',
      'tdAdresboekGroepOpgeslagenMelding',
      'tdAdresboekGroepVerwijderdMelding',
      'tdAdresboekGroepLedenKnop',
      'tdAdresboekLabelOptioneel',
      'tdAdresboekAantalGroepenLabel',
    ] as const;

    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
