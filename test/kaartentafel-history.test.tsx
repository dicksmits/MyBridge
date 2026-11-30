import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import { BoardTable } from '../src/ui/BoardTable';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { CompletedGame } from '../src/types/gameHistory';
import { Kleur, Rang } from '../src/types/cards';
import { BodType } from '../src/types/bidding';

describe('Sessie 72 — Kaartentafel als Analyse- en Evaluatiehub: Spelhistorie & Routing', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  const mockCompletedGame: CompletedGame = {
    id: 'game-historie-1',
    timestamp: 1700000000000,
    boardNumber: 4,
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
    vulnerability: 'All',
    isRondgepast: false,
    deal: {
      north: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }, { kleur: Kleur.Harten, rang: Rang.Heer }],
      east: [{ kleur: Kleur.Ruiten, rang: Rang.Twee }],
      south: [{ kleur: Kleur.Harten, rang: Rang.Aas }],
      west: [{ kleur: Kleur.Klaveren, rang: Rang.Vrouw }],
    },
    biedverloop: [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: Kleur.Harten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Klaveren,
        troefKleur: Kleur.Harten,
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Heer } },
          { speler: 'Noord', kaart: { kleur: Kleur.Klaveren, rang: Rang.Twee } },
          { speler: 'Oost', kaart: { kleur: Kleur.Klaveren, rang: Rang.Vier } },
          { speler: 'Zuid', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
        ],
      },
    ],
    gever: 'West',
  };

  it('ScoreScreen toont knop "Bekijk Analyse" wanneer onBekijkAnalyse is meegegeven', () => {
    const html = renderToStaticMarkup(
      <ScoreScreen
        contract={{
          bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
          level: 4,
          suit: 'hearts',
          declarer: 'south',
          isDouble: false,
          isRedouble: false,
        }}
        tricksMade={10}
        vulnerability="All"
        onNieuwSpel={() => {}}
        onBekijkAnalyse={() => {}}
      />
    );

    expect(html).toContain('Bekijk Analyse');
    expect(html).toContain('data-testid="bekijk-analyse-btn"');
  });

  it('BoardTable toont spelhistorie keuzemenu als er voltooide spellen zijn', () => {
    addCompletedGame(mockCompletedGame);

    const html = renderToStaticMarkup(<BoardTable />);
    expect(html).toContain('data-testid="spelhistorie-selector"');
    expect(html).toContain('4♥ door Zuid');
    expect(html).toContain('Vrij Bord (Analyse)');
  });

  it('BoardTable toont details van het geselecteerde spel inclusief slagenverloop en biedhistorie', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-historie-1');

    const html = renderToStaticMarkup(<BoardTable />);

    // Bevat gebundelde contract- en score-samenvatting in de kopstrook
    expect(html).toContain('data-testid="analysetafel-spel-samenvatting"');
    expect(html).toContain('4♥ door Zuid');
    expect(html).toContain('+620');
    // Bevat slagenverloop component
    expect(html).toContain('data-testid="slagenverloop-sectie"');
    expect(html).toContain('Slag 1');
    expect(html).toContain('Winnaar: Zuid');
  });
});
