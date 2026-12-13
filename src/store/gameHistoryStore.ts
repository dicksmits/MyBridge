import { useSyncExternalStore } from 'react';
import type { CompletedGame } from '../types/gameHistory';
import {
  pasHandmatigContractToeOpSpel,
  type HandmatigContractKeuze,
} from '../engine/pbn';
import {
  activeerAnalyseNaSpel,
  laadSpelVoorAnalyse,
  resetAnalyse,
  sluitAnalyse,
} from './analyseStore';

type Listener = () => void;

export type GameHistoryOrder = 'newest-first' | 'session';

interface HistoryState {
  games: CompletedGame[];
  activeGameId: string | null;
  origineleSpellen: Readonly<Record<string, CompletedGame>>;
  historyOrder: GameHistoryOrder;
}

let state: HistoryState = {
  games: [],
  activeGameId: null,
  origineleSpellen: {},
  historyOrder: 'newest-first',
};

const listeners = new Set<Listener>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export const gameHistoryStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): HistoryState {
    return state;
  },
};

export function addCompletedGame(game: CompletedGame): void {
  // Voeg toe aan het begin zodat het meest recente spel eerst staat
  const { [game.id]: _verwijderd, ...overigeOriginelen } = state.origineleSpellen;
  state = {
    ...state,
    games: [game, ...state.games.filter((g) => g.id !== game.id)],
    activeGameId: game.id,
    origineleSpellen: overigeOriginelen,
    historyOrder: 'newest-first',
  };
  activeerAnalyseNaSpel(game);
  emitChange();
}

export function getCompletedGames(): CompletedGame[] {
  return state.games;
}

export function getGameById(id: string): CompletedGame | undefined {
  return state.games.find((g) => g.id === id);
}

export function getActiveGameId(): string | null {
  return state.activeGameId;
}

export function setActiveGameId(id: string | null): void {
  if (state.activeGameId !== id) {
    state = {
      ...state,
      activeGameId: id,
    };
    if (id === null) {
      sluitAnalyse();
    } else {
      const matched = state.games.find((g) => g.id === id);
      if (matched) {
        laadSpelVoorAnalyse(matched, { cursor: 0 });
      }
    }
    emitChange();
    return;
  }

  if (id !== null) {
    const matched = state.games.find((g) => g.id === id);
    if (matched) {
      laadSpelVoorAnalyse(matched, { cursor: 0 });
    }
  }
}

export function clearGameHistory(): void {
  state = {
    games: [],
    activeGameId: null,
    origineleSpellen: {},
    historyOrder: 'newest-first',
  };
  resetAnalyse();
  emitChange();
}

/**
 * Laadt een volledige geïmporteerde PBN-zitting (1 of meerdere spellen) in natuurlijke bordvolgorde
 * in de spelhistorie en activeert direct het eerste spel op de Analysetafel.
 */
export function laadPbnZittingInGameHistory(
  importedGames: readonly CompletedGame[]
): void {
  if (importedGames.length === 0) {
    return;
  }
  const eersteSpel = importedGames[0];
  state = {
    games: [...importedGames],
    activeGameId: eersteSpel.id,
    origineleSpellen: {},
    historyOrder: 'session',
  };
  laadSpelVoorAnalyse(eersteSpel, { cursor: 0 });
  emitChange();
}

export function getGameHistory(): CompletedGame[] {
  return state.games;
}

export function getActiveHistoryGame(): CompletedGame | undefined {
  return state.games.find((g) => g.id === state.activeGameId);
}

export function selectGameForAnalysis(id: string | null): void {
  setActiveGameId(id);
}

/**
 * Geeft het oorspronkelijke spel terug wanneer het contract op de analysetafel is overschreven.
 */
export function getOrigineelSpelVoorContractHerstel(
  gameId: string
): CompletedGame | undefined {
  return state.origineleSpellen[gameId];
}

/**
 * Past een handmatig gekozen contract en leider toe op een spel in de spelhistorie / PBN-zitting,
 * bewaart het oorspronkelijke spel voor herstel en herlaadt direct de analysestore.
 */
export function pasContractEnLeiderToeOpActiefSpel(
  gameId: string,
  keuze: HandmatigContractKeuze
): CompletedGame | undefined {
  const index = state.games.findIndex((g) => g.id === gameId);
  if (index === -1) {
    return undefined;
  }
  const huidigSpel = state.games[index];
  const nieuweOriginelen =
    gameId in state.origineleSpellen
      ? state.origineleSpellen
      : { ...state.origineleSpellen, [gameId]: huidigSpel };

  const bijgewerkt = pasHandmatigContractToeOpSpel(huidigSpel, keuze);
  const nieuweLijst = state.games.map((g, i) => (i === index ? bijgewerkt : g));
  state = {
    ...state,
    games: nieuweLijst,
    origineleSpellen: nieuweOriginelen,
  };
  if (state.activeGameId === gameId) {
    laadSpelVoorAnalyse(bijgewerkt, { cursor: 0 });
  }
  emitChange();
  return bijgewerkt;
}

/**
 * Herstelt het oorspronkelijke contract, de oorspronkelijke leider en eventuele oorspronkelijke slagen
 * nadat een spel op de analysetafel handmatig is overschreven.
 */
export function herstelOrigineelContractOpActiefSpel(
  gameId: string
): CompletedGame | undefined {
  const origineel = state.origineleSpellen[gameId];
  const index = state.games.findIndex((g) => g.id === gameId);
  if (!origineel || index === -1) {
    return undefined;
  }
  const { [gameId]: _hersteld, ...overigeOriginelen } = state.origineleSpellen;
  const nieuweLijst = state.games.map((g, i) => (i === index ? origineel : g));
  state = {
    ...state,
    games: nieuweLijst,
    origineleSpellen: overigeOriginelen,
  };
  if (state.activeGameId === gameId) {
    laadSpelVoorAnalyse(origineel, { cursor: 0 });
  }
  emitChange();
  return origineel;
}

export function useGameHistory(): {
  games: CompletedGame[];
  activeGameId: string | null;
  activeGame: CompletedGame | undefined;
  origineelActiefSpel: CompletedGame | undefined;
  historyOrder: GameHistoryOrder;
  setActiveGameId: (id: string | null) => void;
  clearHistory: () => void;
} {
  const currentSnapshot = useSyncExternalStore(
    gameHistoryStore.subscribe,
    gameHistoryStore.getSnapshot,
    gameHistoryStore.getSnapshot
  );

  const activeGame = currentSnapshot.games.find((g) => g.id === currentSnapshot.activeGameId);
  const origineelActiefSpel = currentSnapshot.activeGameId
    ? currentSnapshot.origineleSpellen[currentSnapshot.activeGameId]
    : undefined;

  return {
    games: currentSnapshot.games,
    activeGameId: currentSnapshot.activeGameId,
    activeGame,
    origineelActiefSpel,
    historyOrder: currentSnapshot.historyOrder,
    setActiveGameId,
    clearHistory: clearGameHistory,
  };
}
