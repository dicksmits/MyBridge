import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur } from '../src/types/cards';
import { BodType } from '../src/types/bidding';

import { maakStandaardDeck, createDealWithAudit } from '../src/engine/shuffle';

describe('Sessie 73 — Kaartentafel Analysehub: DDS-tabel & Optimaal Contract', () => {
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
    id: 'game-historie-dds',
    timestamp: 1700000000000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 620,
    vulnerability: 'None',
    isRondgepast: false,
    deal: mockDeal,
    biedverloop: [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Bod, niveau: 4, kleur: Kleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ],
    slagen: [],
    gever: 'Noord',
  };

  it('1) PlayTable (Speeltafel) toont standaard geen ruwe DDS-tabel meer voor een rustige speelervaring', () => {
    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={mockDeal.south}
        aanDeBeurt="Zuid"
        deal={mockDeal}
        toonDds={false}
        onSpeelKaart={() => {}}
      />
    );

    // Standaard zonder expliciete initialDdsOpen/toonDds toont PlayTable geen DDS-paneel
    expect(html).not.toContain('data-testid="dds-panel"');
    expect(html).not.toContain('Double Dummy Analyse (DDS)');
  });

  it('2) BoardTable toont prominent de DDS-tabel en de Optimaal Contract analyse-sectie', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-historie-dds');

    const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);

    expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
    expect(html).toContain('Double Dummy Solver (DDS)');
    expect(html).toContain('Optimaal Contract');
    expect(html).toContain('Optimaal contract');
    // Bevat de denominatiekolommen
    expect(html).toContain('♠');
    expect(html).toContain('♥');
    expect(html).toContain('♦');
    expect(html).toContain('♣');
    expect(html).toContain('SA');
    // Bevat uitsplitsing voor Noord-Zuid en Oost-West
    expect(html).toContain('Noord-Zuid optimum:');
    expect(html).toContain('Oost-West optimum:');
  });

  it('3) BoardTable toont ook op de vrije Kaartentafel direct de DDS-analyse voor het huidige board', () => {
    setActiveGameId(null);
    const html = renderToStaticMarkup(<BoardTable initialBoard={1} initialAnalyseModus="trainer" />);

    expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
    expect(html).toContain('Optimaal contract');
  });
});
