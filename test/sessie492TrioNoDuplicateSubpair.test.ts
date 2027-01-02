import { describe, it, expect } from 'vitest';
import {
  createEmptyTdAddressBook,
  isSubsetOfExistingTrio,
  recordTdAddressBookPair,
} from '../src/storage/tdAddressBook';

describe('Sessie 492 — 2-uit-3 opstelling uit driemanschap wordt niet als los paar opgeslagen', () => {
  it('herkent alle 2-uit-3 combinaties (12, 13, 23) als onderdeel van een bestaand driemanschap', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna', player2Name: 'Bram', player3Name: 'Clara' },
      '2027-01-01T10:00:00Z'
    );

    expect(isSubsetOfExistingTrio(book, 'Anna', 'Bram')).toBe(true);
    expect(isSubsetOfExistingTrio(book, 'Bram', 'Anna')).toBe(true);
    expect(isSubsetOfExistingTrio(book, 'Anna', 'Clara')).toBe(true);
    expect(isSubsetOfExistingTrio(book, 'Bram', 'Clara')).toBe(true);

    // Een ander paar is GEEN onderdeel van dit driemanschap
    expect(isSubsetOfExistingTrio(book, 'Anna', 'Daan')).toBe(false);
    expect(isSubsetOfExistingTrio(book, 'Daan', 'Eva')).toBe(false);
    // Zonder partner is het geen 2-uit-3 combinatie
    expect(isSubsetOfExistingTrio(book, 'Anna', undefined)).toBe(false);
  });

  it('negeert gearchiveerde driemanschappen', () => {
    let book = createEmptyTdAddressBook();
    book = {
      ...book,
      pairs: [
        {
          id: 'trio-arch',
          player1Name: 'Anna',
          player2Name: 'Bram',
          player3Name: 'Clara',
          archived: true,
          lastUsedIso: '2027-01-01T10:00:00Z',
        },
      ],
    };
    expect(isSubsetOfExistingTrio(book, 'Anna', 'Bram')).toBe(false);
  });
});
