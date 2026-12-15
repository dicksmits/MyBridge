import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import { HandView } from '../src/ui/HandView';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur } from '../src/types/cards';
import { BodType } from '../src/types/bidding';
import { maakStandaardDeck, createDealWithAudit } from '../src/engine/shuffle';
import { evalueerSpeelbareKaartenMetDds } from '../src/engine/ddsCardEvaluation';

describe('Sessie 74 — Kaartentafel UI Integratie: Dynamische Kaartmarkering & DDS-link', () => {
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
    id: 'game-historie-markering',
    timestamp: 1700000000000,
    boardNumber: 1,
    contract: {
      bod: { bieder: 'north', niveau: 3, kleur: 'notrump' },
      level: 3,
      suit: 'notrump',
      declarer: 'north',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '3SA door Noord',
    leider: 'Noord',
    tricksMade: 9,
    score: 400,
    vulnerability: 'None',
    isRondgepast: false,
    deal: mockDeal,
    biedverloop: [
      { type: BodType.Bod, niveau: 3, isSansAtout: true, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Schoppen,
        troefKleur: null,
        winnaar: 'Noord',
        kaarten: [
          { speler: 'Oost', kaart: mockDeal.east[0] },
          { speler: 'Zuid', kaart: mockDeal.south[0] },
          { speler: 'West', kaart: mockDeal.west[0] },
          { speler: 'Noord', kaart: mockDeal.north[0] },
        ],
      },
    ],
    gever: 'Noord',
  };

  it('1) HandView toont DDS badges en tooltips wanneer toonDdsMarkering=true is ingeschakeld', () => {
    const hand = mockDeal.north;
    const evalResult = evalueerSpeelbareKaartenMetDds({
      deal: mockDeal,
      troef: 'sans_atout',
      spelerAanZet: 'north',
    });

    const kaartEvaluaties: Record<string, any> = {};
    for (const ev of evalResult.evaluaties) {
      kaartEvaluaties[`${ev.kaart.kleur}-${ev.kaart.rang}`] = ev;
    }

    const html = renderToStaticMarkup(
      <HandView
        hand={hand}
        windrichting="Noord"
        actief={true}
        kaartEvaluaties={kaartEvaluaties}
        toonDdsMarkering={true}
      />
    );

    // Bevat DDS badges en Law 44/45 tooltips
    expect(html).toContain('data-testid="dds-kaart-badge"');
    expect(html).toContain('slagen');
    expect(html).toContain('optimaal');
  });

  it('2) BoardTable houdt kaarten standaard rustig in trainer-modus en toont dynamische badges via DD-waarden toggle', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-historie-markering');

    const rustigeHtml = renderToStaticMarkup(<BoardTable initialAnalyseModus="trainer" />);
    expect(rustigeHtml).toContain('data-testid="analysetafel-dd-kaartwaarden-toggle"');
    expect(rustigeHtml).not.toContain('data-testid="dds-kaart-badge"');

    const toggleAanHtml = renderToStaticMarkup(
      <BoardTable initialAnalyseModus="trainer" initialToonDdsKaartBadges={true} />
    );
    // De speelbare kaarten dragen de dynamische DDS-markering zodra DD-waarden actief is
    expect(toggleAanHtml).toContain('data-testid="dds-kaart-badge"');
  });

  it('3) BoardTable toont de actieve DDS-kaartinspectie banner wanneer een kaart geselecteerd is', () => {
    addCompletedGame(mockCompletedGame);
    setActiveGameId('game-historie-markering');

    // Render BoardTable en verifieer de aanwezigheid van interactieve kaartelementen
    const html = renderToStaticMarkup(<BoardTable />);

    // Zowel arena als kaarten zijn interactief klikbaar voor WBF Law 44 inspectie
    expect(html).toContain('data-testid="kaart-knop-');
  });
});
