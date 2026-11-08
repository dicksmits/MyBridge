import { describe, it, expect, beforeEach } from 'vitest';
import {
  gameHistoryStore,
  addCompletedGame,
  getCompletedGames,
  getGameById,
  getActiveGameId,
  setActiveGameId,
  clearGameHistory,
} from '../src/store/gameHistoryStore';
import { CompletedGame } from '../src/types/gameHistory';
import { Kleur, Rang } from '../src/types/cards';
import { BodType } from '../src/types/bidding';

describe('gameHistoryStore', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  const mockGame: CompletedGame = {
    id: 'game-123',
    timestamp: 1700000000000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Zuid',
    leider: 'Zuid',
    tricksMade: 9,
    score: 400,
    vulnerability: 'None',
    isRondgepast: false,
    deal: {
      north: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
      east: [{ kleur: Kleur.Harten, rang: Rang.Heer }],
      south: [{ kleur: Kleur.Ruiten, rang: Rang.Vrouw }],
      west: [{ kleur: Kleur.Klaveren, rang: Rang.Boer }],
    },
    biedverloop: [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 3, isSansAtout: true, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Harten,
        troefKleur: null,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
          { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Drie } },
          { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
        ],
      },
    ],
    gever: 'Noord',
  };

  it('begint met een lege geschiedenis en geen actieve game', () => {
    expect(getCompletedGames()).toEqual([]);
    expect(getActiveGameId()).toBeNull();
  });

  it('kan een afgesloten spel toevoegen en ophalen', () => {
    addCompletedGame(mockGame);
    const games = getCompletedGames();
    expect(games.length).toBe(1);
    expect(games[0].id).toBe('game-123');
    expect(games[0].contractString).toBe('3SA door Zuid');
    expect(games[0].tricksMade).toBe(9);
    // Bij toevoegen wordt het ook het actieve spel
    expect(getActiveGameId()).toBe('game-123');
  });

  it('kan een spel vinden op ID', () => {
    addCompletedGame(mockGame);
    const found = getGameById('game-123');
    expect(found).toBeDefined();
    expect(found?.id).toBe('game-123');

    const notFound = getGameById('non-existent');
    expect(notFound).toBeUndefined();
  });

  it('beheert het actieve game ID voor weergave op de Kaartentafel', () => {
    addCompletedGame(mockGame);
    setActiveGameId('game-123');
    expect(getActiveGameId()).toBe('game-123');

    setActiveGameId(null);
    expect(getActiveGameId()).toBeNull();
  });

  it('notifieert abonnees bij wijzigingen in de store', () => {
    let callCount = 0;
    const unsubscribe = gameHistoryStore.subscribe(() => {
      callCount++;
    });

    addCompletedGame(mockGame);
    expect(callCount).toBe(1);

    setActiveGameId('custom-id');
    expect(callCount).toBe(2);

    unsubscribe();
    setActiveGameId(null);
    expect(callCount).toBe(2);
  });
});
