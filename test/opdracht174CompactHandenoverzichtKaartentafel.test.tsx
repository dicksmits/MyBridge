import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import { HandView } from '../src/ui/HandView';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { resetAnalyse, setReplayCursor } from '../src/store/analyseStore';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur } from '../src/types/cards';
import { BodType } from '../src/types/bidding';
import { parseDealFromPbn } from '../src/engine/double-dummy';

const TEST_DEAL = parseDealFromPbn(
  'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
);

const mockGame: CompletedGame = {
  id: 'game-opdracht-174',
  timestamp: 1700000000000,
  boardNumber: 1,
  contract: {
    bod: { bieder: 'south', niveau: 3, kleur: 'clubs' },
    level: 3,
    suit: 'clubs',
    declarer: 'south',
    isDouble: false,
    isRedouble: false,
  },
  contractString: '3♣ door Zuid',
  leider: 'Zuid',
  tricksMade: 9,
  score: 110,
  vulnerability: 'None',
  isRondgepast: false,
  deal: TEST_DEAL,
  biedverloop: [
    { type: BodType.Bod, niveau: 3, kleur: Kleur.Klaveren, speler: 'south' },
    { type: BodType.Pas, speler: 'west' },
    { type: BodType.Pas, speler: 'north' },
    { type: BodType.Pas, speler: 'east' },
  ],
  slagen: [
    {
      slagNummer: 1,
      uitkomst: 'West',
      leadKleur: TEST_DEAL.west[0].kleur,
      troefKleur: Kleur.Klaveren,
      winnaar: 'Zuid',
      kaarten: [
        { speler: 'West', kaart: TEST_DEAL.west[0] },
        { speler: 'Noord', kaart: TEST_DEAL.north[0] },
        { speler: 'Oost', kaart: TEST_DEAL.east[0] },
        { speler: 'Zuid', kaart: TEST_DEAL.south[0] },
      ],
    },
  ],
  gever: 'Zuid',
};

describe('Opdracht 174 — Analysetafel (Kaartentafel): Noord- en Zuid-handen elk op 1 rij (net als op de Speeltafel), rest ongewijzigd', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
  });

  it('1) Analysetafel behoudt de kompas-indeling (Noord boven, West-Slagarena-Oost midden, Zuid onder) waarbij Noord en Zuid hun kaarten op 1 rij tonen', () => {
    addCompletedGame(mockGame);
    setActiveGameId(mockGame.id);
    setReplayCursor(0);

    const html = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);

    // Noord boven, West - Actieve Slag Arena - Oost in het midden (md:grid-cols-3), Zuid onder
    const idxNorth = html.indexOf('data-testid="kaartentafel-hand-north"');
    const idxWest = html.indexOf('data-testid="kaartentafel-hand-west"');
    const idxArena = html.indexOf('data-testid="actieve-slag-arena"');
    const idxEast = html.indexOf('data-testid="kaartentafel-hand-east"');
    const idxSouth = html.indexOf('data-testid="kaartentafel-hand-south"');

    expect(idxNorth).toBeGreaterThan(-1);
    expect(idxWest).toBeGreaterThan(idxNorth);
    expect(idxArena).toBeGreaterThan(idxWest);
    expect(idxEast).toBeGreaterThan(idxArena);
    expect(idxSouth).toBeGreaterThan(idxEast);

    // Noord en Zuid renderen hun kaarten op 1 rij (net als op de Speeltafel)
    expect(html).toContain('data-testid="handview-een-rij-noord"');
    expect(html).toContain('data-testid="handview-een-rij-zuid"');

    // West en Oost blijven in de klassieke 4-kleurrijen weergave
    expect(html).toContain('data-testid="handview-vier-rijen-west"');
    expect(html).toContain('data-testid="handview-vier-rijen-oost"');

    // Centrale slag-arena, naspeel-navigatiebalk, slagenverloop en DDS-sectie zijn aanwezig
    expect(html).toContain('h-[204px] md:h-[224px]');
    expect(html).toContain('data-testid="naspeel-navigatiebalk"');
    expect(html).toContain('data-testid="slagenverloop-sectie"');
    expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
  });

  it('2) HandView met opEenRij=true plaatst alle 13 kaarten horizontaal op 1 rij zonder min-h-[296px], terwijl opEenRij=false de 4 kleurrijen behoudt zonder vaste buitenhoogte', () => {
    const htmlEenRij = renderToStaticMarkup(
      <HandView
        hand={TEST_DEAL.south}
        windrichting="Zuid"
        opEenRij={true}
      />
    );

    expect(htmlEenRij).toContain('data-testid="handview-een-rij-zuid"');
    expect(htmlEenRij).not.toContain('min-h-[296px]');
    expect(htmlEenRij).toContain('data-testid="kaart-knop-schoppen-A"');
    expect(htmlEenRij).toContain('data-testid="kaart-knop-klaveren-5"');

    const htmlVierRijen = renderToStaticMarkup(
      <HandView
        hand={TEST_DEAL.west}
        windrichting="West"
      />
    );

    expect(htmlVierRijen).toContain('data-testid="handview-vier-rijen-west"');
    expect(htmlVierRijen).not.toContain('min-h-[296px]');
    expect(htmlVierRijen).toContain('min-h-[46px] sm:min-h-[54px]');
  });

  it('3) Oost en West voorkomen een extra regel bij >4 kaarten in één kleur door de kaarten als waaier (flex-nowrap met negatieve ruimte) op 1 regel te schikken', () => {
    // TEST_DEAL.east heeft 5 schoppen (JT987) en <=4 kaarten in de overige kleuren
    const htmlOost = renderToStaticMarkup(
      <HandView
        hand={TEST_DEAL.east}
        windrichting="Oost"
      />
    );

    // De schoppenrij (5 kaarten) gebruikt flex-nowrap en waaier-overlap (data-waaier="true", -space-x-) zodat er nooit een 2e regel ontstaat
    expect(htmlOost).toContain('data-testid="kleur-rij-schoppen"');
    expect(htmlOost).toContain('data-waaier="true"');
    expect(htmlOost).toContain('flex-nowrap');
    expect(htmlOost).toContain('-space-x-');
  });
});
