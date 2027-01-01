import { describe, it, expect } from 'vitest';
import {
  createEmptyTdAddressBook,
  deleteTdAddressBookPlayerCascade,
  getPlayerPairs,
  recordTdAddressBookPair,
  upsertTdAddressBookGroup,
} from '../src/storage/tdAddressBook';

describe('Sessie 493 — Praktijksituatie: driemanschap in Groep 1 + vaste paren met dezelfde spelers in Groep 2', () => {
  it('laat een driemanschap (A/B/C) naast vaste paren (A/B) en (C/D) in aparte groepen bestaan en ruimt bij stoppen precies de juiste entries op', () => {
    let book = createEmptyTdAddressBook();
    book = recordTdAddressBookPair(book, {
      player1Name: 'Anna',
      player2Name: 'Bram',
      player3Name: 'Clara',
    });
    book = recordTdAddressBookPair(book, {
      player1Name: 'Anna',
      player2Name: 'Bram',
    });
    book = recordTdAddressBookPair(book, {
      player1Name: 'Clara',
      player2Name: 'Daan',
    });

    expect(book.pairs).toHaveLength(3);

    const trioABC = book.pairs.find((p) => p.player3Name === 'Clara')!;
    const pairAB = book.pairs.find(
      (p) => !p.player3Name && p.player1Name === 'Anna' && p.player2Name === 'Bram'
    )!;
    const pairCD = book.pairs.find(
      (p) => !p.player3Name && p.player1Name === 'Clara' && p.player2Name === 'Daan'
    )!;

    book = upsertTdAddressBookGroup(book, {
      id: 'gr-ma',
      name: 'Maandaggroep',
      pairIds: [trioABC.id!],
    });
    book = upsertTdAddressBookGroup(book, {
      id: 'gr-do',
      name: 'Donderdaggroep',
      pairIds: [pairAB.id!, pairCD.id!],
    });

    // Anna zit in 2 entries: driemanschap A/B/C én vast paar A/B
    expect(getPlayerPairs(book, 'Anna')).toHaveLength(2);
    // Clara zit in 2 entries: driemanschap A/B/C én vast paar C/D
    expect(getPlayerPairs(book, 'Clara')).toHaveLength(2);

    // Als Anna stopt: A/B/C en A/B worden verbroken (ook uit beide groepen), maar C/D blijft intact!
    const afterAnnaStops = deleteTdAddressBookPlayerCascade(book, 'Anna');
    expect(afterAnnaStops.players.some((p) => p.name === 'Anna')).toBe(false);
    expect(afterAnnaStops.pairs.map((p) => p.id)).toEqual([pairCD.id]);
    expect(afterAnnaStops.groups.find((g) => g.id === 'gr-ma')?.pairIds).toEqual([]);
    expect(afterAnnaStops.groups.find((g) => g.id === 'gr-do')?.pairIds).toEqual([pairCD.id]);

    // Bram, Clara en Daan blijven gewoon als spelers bestaan
    expect(afterAnnaStops.players.some((p) => p.name === 'Bram')).toBe(true);
    expect(afterAnnaStops.players.some((p) => p.name === 'Clara')).toBe(true);
    expect(afterAnnaStops.players.some((p) => p.name === 'Daan')).toBe(true);
  });
});
