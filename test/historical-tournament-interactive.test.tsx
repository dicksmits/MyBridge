import { describe, it, expect } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import {
  createHistoricalTournamentFromRrs,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
  resetBoardResult,
  resetAllResults,
  exportTournamentResultsAsJson,
  exportTournamentResultsAsPbn,
} from '../src/engine/tournament/rollingScore';

describe('Sessie 84 — Interactief Meespelen, Rolling Percentage & Downloadbare Imports', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
  const tournament = createHistoricalTournamentFromRrs(rrsContent, 'rrs-simultaan-08');

  describe('1) Rolling Score & Voortschrijdend Gemiddelde Accumulator', () => {
    it('a) start met een schone initiële stand met 0 gespeelde borden en 50.0% default', () => {
      const standing = createInitialTournamentStanding(tournament.numBoards);

      expect(standing.totalBoards).toBe(40);
      expect(standing.playedBoardsCount).toBe(0);
      expect(standing.unplayedBoardsCount).toBe(40);
      expect(standing.rollingPercentage).toBe(50.0);
      expect(standing.totalMatchpointsPctSum).toBe(0);
      expect(Object.keys(standing.results)).toHaveLength(0);
      expect(standing.performanceRating).toBe('Nog geen spellen gespeeld');
    });

    it('b) accumuleert correct na het spelen van 1 bord vanuit Zuid', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      const board1 = tournament.boards[0]; // Bord 1

      // Stel de speler haalt -430 (exact 48.1% in RRS fr6)
      standing = recordBoardResult(standing, board1, -430, {
        contract: '3NT',
        declarer: 'E',
        tricks: 10,
      });

      expect(standing.playedBoardsCount).toBe(1);
      expect(standing.unplayedBoardsCount).toBe(39);
      expect(standing.rollingPercentage).toBe(48.1);
      expect(standing.totalMatchpointsPctSum).toBe(48.1);
      expect(standing.results[1]).toBeDefined();
      expect(standing.results[1].scoreNs).toBe(-430);
      expect(standing.results[1].matchpointPctNs).toBe(48.1);
      expect(standing.results[1].contract).toBe('3NT');
      expect(standing.results[1].declarer).toBe('E');
      expect(standing.performanceRating).toContain('Gemiddeld');
    });

    it('c) herberekent het rolling percentage nauwkeurig na meerdere opeenvolgende gespeelde borden', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      const board1 = tournament.boards[0]; // Bord 1
      const board2 = tournament.boards[1]; // Bord 2

      // Bord 1: score +100 -> 98.6% (topscore/fr1)
      standing = recordBoardResult(standing, board1, 100);
      expect(standing.playedBoardsCount).toBe(1);
      expect(standing.rollingPercentage).toBe(98.6);

      // Bord 2: score +140 -> laten we evalueren wat RRS oplevert
      standing = recordBoardResult(standing, board2, 140);
      expect(standing.playedBoardsCount).toBe(2);

      const board2Pct = standing.results[2].matchpointPctNs;
      const expectedAvg = Math.round(((98.6 + board2Pct) / 2) * 10) / 10;
      expect(standing.rollingPercentage).toBe(expectedAvg);
      expect(standing.performanceRating).toContain('Boven toernooigemiddelde');
    });

    it('d) overschrijft een eerder gespeeld bord en herberekent het rolling percentage', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      const board1 = tournament.boards[0];

      // Eerst score -430 (48.1%)
      standing = recordBoardResult(standing, board1, -430);
      expect(standing.rollingPercentage).toBe(48.1);

      // Nu verbetert de speler zijn speellijn naar +100 (98.6%)
      standing = recordBoardResult(standing, board1, 100);
      expect(standing.playedBoardsCount).toBe(1);
      expect(standing.rollingPercentage).toBe(98.6);
    });

    it('e) resetten van een specifiek bord of alle borden brengt de toernooistand terug naar correcte accumulatie', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      const board1 = tournament.boards[0];
      const board2 = tournament.boards[1];

      standing = recordBoardResult(standing, board1, 100);
      standing = recordBoardResult(standing, board2, 140);
      expect(standing.playedBoardsCount).toBe(2);

      // Reset bord 1
      standing = resetBoardResult(standing, 1);
      expect(standing.playedBoardsCount).toBe(1);
      expect(standing.results[1]).toBeUndefined();
      expect(standing.results[2]).toBeDefined();
      expect(standing.rollingPercentage).toBe(standing.results[2].matchpointPctNs);

      // Reset alle borden
      standing = resetAllResults(tournament.numBoards);
      expect(standing.playedBoardsCount).toBe(0);
      expect(standing.rollingPercentage).toBe(50.0);
    });
  });

  describe('2) Downloadbare Bestanden & Export Formaten', () => {
    it('a) exporteert toernooistand en resultaten naar een gestructureerd JSON bestand', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      standing = recordBoardResult(standing, tournament.boards[0], 100, {
        contract: '3NT-1',
        declarer: 'E',
      });

      const jsonStr = exportTournamentResultsAsJson(tournament, standing);
      expect(jsonStr).toBeDefined();

      const parsed = JSON.parse(jsonStr);
      expect(parsed.tournamentId).toBe('rrs-simultaan-08');
      expect(parsed.event).toBe('Roy René Simultané 08');
      expect(parsed.playedBoardsCount).toBe(1);
      expect(parsed.rollingPercentage).toBe(98.6);
      expect(parsed.results).toHaveLength(1);
      expect(parsed.results[0].boardNumber).toBe(1);
      expect(parsed.results[0].scoreNs).toBe(100);
    });

    it('b) exporteert toernooi met gespeelde resultaten naar multi-board PBN 2.1 formaat', () => {
      let standing = createInitialTournamentStanding(tournament.numBoards);
      standing = recordBoardResult(standing, tournament.boards[0], -430, {
        contract: '3NT',
        declarer: 'E',
      });

      const pbnStr = exportTournamentResultsAsPbn(tournament, standing);
      expect(pbnStr).toContain('[Event "Roy René Simultané 08"]');
      expect(pbnStr).toContain('[Board "1"]');
      expect(pbnStr).toContain('[Deal "N:');
      expect(pbnStr).toContain('[Contract "3NT"]');
      expect(pbnStr).toContain('[Declarer "E"]');
      expect(pbnStr).toContain('[Score "NS -430"]');
    });
  });

  describe('3) UI Integratie (TournamentTraining Component)', () => {
    it('a) toont het live rolling percentage banner, bordstatussen en download knop', async () => {
      const { renderToStaticMarkup } = await import('react-dom/server');
      const { TournamentTraining } = await import('../src/ui/components/TournamentTraining');

      const html = renderToStaticMarkup(<TournamentTraining tournament={tournament} />);

      expect(html).toContain('data-testid="rolling-percentage-banner"');
      expect(html).toContain('data-testid="download-bestand-btn"');
      expect(html).toContain('data-testid="speel-aan-kaartentafel-btn"');
      expect(html).toContain('data-testid="speel-aan-speeltafel-btn"');
    });
  });
});
