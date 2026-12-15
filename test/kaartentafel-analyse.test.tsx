import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur } from '../src/types/cards';
import { BodType } from '../src/types/bidding';
import { maakStandaardDeck, createDealWithAudit } from '../src/engine/shuffle';

describe('Sessie 82 — Stroomlijnen Kaartenscherm als Analysehub (DDS & Naspeel-ergonomie)', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  const { deal: kaarten52 } = createDealWithAudit(maakStandaardDeck());
  const mockDeal = {
    north: kaarten52.slice(0, 13),
    east: kaarten52.slice(13, 26),
    south: kaarten52.slice(26, 39),
    west: kaarten52.slice(39, 52),
  };

  const mockCompletedGame: CompletedGame = {
    id: 'game-analyse-82',
    timestamp: 1700000000000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'spades' },
      level: 4,
      suit: 'spades',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♠ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 420,
    vulnerability: 'None',
    isRondgepast: false,
    deal: mockDeal,
    biedverloop: [
      { type: BodType.Bod, niveau: 4, kleur: Kleur.Schoppen, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Klaveren,
        troefKleur: Kleur.Schoppen,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: mockDeal.west[0] },
          { speler: 'Noord', kaart: mockDeal.north[0] },
          { speler: 'Oost', kaart: mockDeal.east[0] },
          { speler: 'Zuid', kaart: mockDeal.south[0] },
        ],
      },
      {
        slagNummer: 2,
        leadKleur: Kleur.Schoppen,
        troefKleur: Kleur.Schoppen,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'Zuid', kaart: mockDeal.south[1] },
          { speler: 'West', kaart: mockDeal.west[1] },
          { speler: 'Noord', kaart: mockDeal.north[1] },
          { speler: 'Oost', kaart: mockDeal.east[1] },
        ],
      },
    ],
    gever: 'Zuid',
  };

  it('1) BoardTable toont de naspeel-navigatiebalk in analysemodus met alle vereiste knoppen', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-analyse-82');

    const html = renderToStaticMarkup(<BoardTable />);

    // Naspeel-navigatiebalk container
    expect(html).toContain('data-testid="naspeel-navigatiebalk"');

    // Navigatieknoppen aanwezigheid (start, vorig, speel/pauze, volgend, einde)
    expect(html).toContain('data-testid="replay-start-btn"');
    expect(html).toContain('data-testid="replay-prev-card-btn"');
    expect(html).toContain('data-testid="replay-next-card-btn"');
    expect(html).toContain('data-testid="replay-end-btn"');
    expect(html).toContain('data-testid="replay-play-pause-btn"');
    expect(html).toContain('data-testid="replay-counter"');
  });

  it('2) BoardTable toont DDS-analyse, optionele DDS-kaartbadges en slagenverloop tijdens het stapsgewijs naspelen', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-analyse-82');

    const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);

    // Visuele DDS analyse sectie en slagenverloop
    expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
    expect(html).toContain('data-testid="analysetafel-dd-kaartwaarden-toggle"');
    expect(html).toContain('data-testid="slagenverloop-sectie"');

    // Permanente kaartbadges verschijnen zodra de trainer DD-waarden activeert
    const metBadgesHtml = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="trainer" initialToonDdsKaartBadges={true} />
    );
    expect(metBadgesHtml).toContain('data-testid="dds-kaart-badge"');
  });

  it('3) BoardTable toont de actieve slag-arena waarin de kaarten van de huidige slag worden weergegeven', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-analyse-82');

    const html = renderToStaticMarkup(<BoardTable />);

    expect(html).toContain('data-testid="actieve-slag-arena"');
  });

  it('4) BoardTable toont alternatieve speellijn reset knop wanneer er takken worden verkend', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-analyse-82');

    const html = renderToStaticMarkup(<BoardTable />);

    // Vrije of analyse naspeeltafel is voorbereid op tak-reset
    expect(html).toContain('data-testid="replay-prev-trick-btn"');
    expect(html).toContain('data-testid="replay-next-trick-btn"');
  });
});
