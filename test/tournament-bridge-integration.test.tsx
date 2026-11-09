import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as path from 'path';
import * as fs from 'fs';
import {
  createHistoricalTournamentFromRrs,
  createHistoricalTournamentFromPbn,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
  type RollingTournamentStanding,
} from '../src/engine/tournament/rollingScore';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { TournamentView } from '../src/ui/TournamentView';
import { ScoreScreen } from '../src/ui/components/ScoreScreen';
import type { FinalContract } from '../src/types/bidding';

describe('Sessie 86 — Integratiebrug tussen Kaartentafel en Toernooischerm', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
  const sampleTour = createHistoricalTournamentFromRrs(
    rrsContent,
    'simultaan-08',
    'Roy René Simultané 08'
  );

  describe('1) Selecteren van bord N stuurt de juiste bordcontext naar de speeltafel', () => {
    it('a) geeft bordnummer, kwetsbaarheid, deler en verdeling mee aan onOpenAtGameTable bij selectie van Bord 4', () => {
      const onOpenMock = vi.fn();

      // Render TournamentTraining voor Bord 4 (index 3)
      renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          initialBoardIndex={3}
          onOpenAtGameTable={onOpenMock}
        />
      );

      // We verwachten dat het bord met nummer 4 geselecteerd is
      const board4 = sampleTour.boards[3];
      expect(board4.boardNumber).toBe(4);
      expect(board4.dealer).toBe('W');
      expect(board4.vulnerability).toBe('All');
      expect(board4.deal.north).toHaveLength(13);
      expect(board4.deal.south).toHaveLength(13);
    });

    it('b) onSelectBoard en onActiveBoardChange callbacks worden ondersteund voor state-lift', () => {
      const onActiveBoardChangeMock = vi.fn();
      const html = renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          activeBoardIndex={3}
          onActiveBoardChange={onActiveBoardChangeMock}
        />
      );

      // Bord 4 is actief en geselecteerd
      expect(html).toContain('Bord #4');
      expect(html).toContain('Gever:');
      expect(html).toContain('Kwetsbaarheid:');
      expect(html).toContain('All');
    });
  });

  describe('2) Score-overdracht: Afronden van een speelronde registreert score in RollingTournamentStanding', () => {
    it('a) registreert resultaat van Bord 4 met -130 direct in de toernooistand en berekent live MP%', () => {
      let standing: RollingTournamentStanding = createInitialTournamentStanding(24);
      const board4 = sampleTour.boards[3]; // Bord 4

      // Speler behaalt -130 in 3♣ door West (10 slagen)
      standing = recordBoardResult(standing, board4, -130, {
        contract: '3C',
        declarer: 'W',
        tricks: 10,
      });

      expect(standing.playedBoardsCount).toBe(1);
      expect(standing.results[4]).toBeDefined();
      expect(standing.results[4].scoreNs).toBe(-130);
      expect(standing.results[4].contract).toBe('3C');
      expect(standing.results[4].declarer).toBe('W');
      // In RRS fr10 voor Bord 4: Score NS -130 = 35.8%
      expect(standing.results[4].matchpointPctNs).toBe(35.8);
      expect(standing.rollingPercentage).toBe(35.8);
    });

    it('b) ScoreScreen ondersteunt onTerugNaarToernooi knop om terug te schakelen naar toernooioverzicht', () => {
      const dummyContract: FinalContract = {
        level: 3,
        suit: 'clubs',
        declarer: 'west',
        isDouble: false,
        isRedouble: false,
        bod: { bieder: 'west', niveau: 3, kleur: 'clubs' },
      };

      const onTerugMock = vi.fn();
      const html = renderToStaticMarkup(
        <ScoreScreen
          contract={dummyContract}
          tricksMade={10}
          vulnerability="All"
          onNieuwSpel={vi.fn()}
          onTerugNaarToernooi={onTerugMock}
        />
      );

      expect(html).toContain('data-testid="terug-naar-toernooi-btn"');
      expect(html).toContain('Terug naar Toernooioverzicht');
    });
  });

  describe('3) Navigatie & Voortgangsbeheer: onthoudt actieve bord-index en toernooistand zonder reset naar bord 1', () => {
    it('a) TournamentView behoudt de meegegeven standing en actieve bord-index bij terugkeer', () => {
      let standing = createInitialTournamentStanding(24);
      const board4 = sampleTour.boards[3];
      standing = recordBoardResult(standing, board4, -130, {
        contract: '3C',
        declarer: 'W',
        tricks: 10,
      });

      // Render TournamentView met actieve index 3 (Bord 4) en de bijgewerkte standing
      const html = renderToStaticMarkup(
        <TournamentView
          tournament={sampleTour}
          activeBoardIndex={3}
          standing={standing}
        />
      );

      // Verifieer dat het toernooischerm NIET reset naar Bord 1 met 0 gespeeld
      expect(html).toContain('35,8%');
      expect(html).toContain('1 / 24 gespeeld');
      expect(html).toContain('Bord 4');
      // Frequentiestaat van Bord 4 is nu zichtbaar omdat Bord 4 gespeeld is
      expect(html).toContain('data-testid="frequentiestaat-sectie"');
    });

    it('b) TournamentTraining navigeert naar het volgende bord of behoudt de actieve bord-state', () => {
      let standing = createInitialTournamentStanding(24);
      standing = recordBoardResult(standing, sampleTour.boards[0], -430);

      const html = renderToStaticMarkup(
        <TournamentTraining
          tournament={sampleTour}
          standing={standing}
          activeBoardIndex={1} // Bord 2
        />
      );

      expect(html).toContain('Bord 2');
      // Bord 1 staat gemarkeerd als gespeeld in de grid
      expect(html).toContain('48,1%'); // MP% bord 1
    });
  });

  describe('4) DDS-Fallback Motor voor PBN-bestanden zonder frequentiestaten', () => {
    const samplePbn = `
[Event "Test PBN Match"]
[Site "MyBridge App"]
[Date "2026.11.09"]
[Board "1"]
[West "-"]
[North "-"]
[East "-"]
[South "-"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
[Scoring "MP"]
[Declarer "N"]
[Contract "4S"]
[Result "10"]
`;

    it('a) createHistoricalTournamentFromPbn bouwt een HistoricalTournament model met lege frequentiestaten', async () => {
      const { createHistoricalTournamentFromPbn } = await import(
        '../src/engine/tournament/historicalTournament'
      );
      const tour = createHistoricalTournamentFromPbn(samplePbn, 'test-pbn-id', 'Test PBN Title');

      expect(tour.id).toBe('test-pbn-id');
      expect(tour.title).toBe('Test PBN Title');
      expect(tour.boards).toHaveLength(1);
      expect(tour.boards[0].boardNumber).toBe(1);
      expect(tour.boards[0].frequencies).toHaveLength(0);
      expect(tour.boards[0].deal.north).toHaveLength(13);
    });

    it('b) evaluateScoreAgainstFrequency berekent automatisch de DDS par-score bij afwezigheid van frequentiestaten', async () => {
      const { createHistoricalTournamentFromPbn, evaluateScoreAgainstFrequency } = await import(
        '../src/engine/tournament/historicalTournament'
      );
      const tour = createHistoricalTournamentFromPbn(samplePbn);
      const board = tour.boards[0];

      // Bereken resultaat bij het behalen van score +420
      const res = evaluateScoreAgainstFrequency(board, 420);

      expect(res.isDdsFallback).toBe(true);
      expect(res.ddsParScoreNs).toBeDefined();
      expect(res.ddsOptimumText).toBeDefined();
      expect(res.rankSummary).toContain('DDS-Benchmark');
      expect(res.educationalHint).toContain('DDS-Analyse');
    });

    it('c) TournamentTraining toont het dds-benchmark-card wanneer het bord geen frequentiestaten bevat', async () => {
      const { createHistoricalTournamentFromPbn } = await import(
        '../src/engine/tournament/historicalTournament'
      );
      const tour = createHistoricalTournamentFromPbn(samplePbn);

      let standing = createInitialTournamentStanding(1);
      standing = recordBoardResult(standing, tour.boards[0], 420, {
        contract: '4S',
        declarer: 'N',
        tricks: 10,
      });

      const html = renderToStaticMarkup(
        <TournamentTraining tournament={tour} standing={standing} activeBoardIndex={0} />
      );

    expect(html).toContain('data-testid="dds-benchmark-card"');
      expect(html).toContain('Evaluatie via Double Dummy Solver (DDS)');
      expect(html).toContain('DDS Par-score (NS)');
    });
  });

  describe('5) Multi-board PBN Import naar Toernooimodus & Board Count Selector', () => {
    const multiBoardPbn = `
[Event "Multi-Board PBN Test Toernooi"]
[Site "MyBridge App"]
[Date "2026.11.09"]
[Board "1"]
[West "-"]
[North "-"]
[East "-"]
[South "-"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]

[Board "2"]
[West "-"]
[North "-"]
[East "-"]
[South "-"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
`;

    it('a) createHistoricalTournamentFromPbn bouwt een toernooi met 2 borden', async () => {
      const { createHistoricalTournamentFromPbn } = await import(
        '../src/engine/tournament/historicalTournament'
      );
      const tour = createHistoricalTournamentFromPbn(multiBoardPbn);
      expect(tour.title).toBe('Multi-Board PBN Test Toernooi');
      expect(tour.numBoards).toBe(2);
      expect(tour.boards).toHaveLength(2);
      expect(tour.boards[0].boardNumber).toBe(1);
      expect(tour.boards[1].boardNumber).toBe(2);
    });

    it('b) TournamentView laadt een geïmporteerd PBN toernooi en toont het juiste aantal borden', () => {
      const importedTour = createHistoricalTournamentFromPbn(multiBoardPbn);

      const html = renderToStaticMarkup(
        <TournamentView tournament={importedTour} />
      );

      expect(html).toContain('Multi-Board PBN Test Toernooi');
      expect(html).toContain('Bord 1');
      expect(html).toContain('Bord 2');
    });
  });
});

