import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import { parseRrsTournament } from '../src/engine/rrsParser';
import {
  createHistoricalTournamentFromRrs,
  formatRrsBiddingTokensNl,
  formatRrsLeadNl,
  historicalBoardToCompletedGame,
} from '../src/engine/tournament/historicalTournament';
import {
  createInitialTournamentStanding,
  recordBoardResult,
} from '../src/engine/tournament/rollingScore';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { TournamentView, type TournamentViewProps } from '../src/ui/TournamentView';

describe('Opdracht 181 — RRS-Aanbevelingen (Biedverloop, Uitkomst & Max Resultaat) in Toernooioverzicht', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');

  describe('1. Datakoppeling vanuit RRS-Parser & Toernooimodel', () => {
    it('extraheert recommendedBidding, recommendedLead, maxResult, parContract en commentary uit een .rrs bestand', () => {
      const parsed = parseRrsTournament(rrsContent, { id: 'rrs-181' });
      const b1 = parsed.boards[0];
      const b2 = parsed.boards[1];

      expect(b1.recommendedBidding).toEqual(['Pass', '1NT', 'Pass', '2C', 'Pass', '2S', 'Pass', '3NT']);
      expect(b1.recommendedLead).toBe('CQ');
      expect(b1.parContract).toBe('3NT');
      expect(b1.maxResult).toBeDefined();
      expect(b1.maxResult?.parScoreNs).toBe(-430);
      expect(b1.maxResult?.overtricks).toBe('+1');
      expect(b1.maxResult?.summary).toContain('3SA');
      expect(b1.maxResult?.summary).toContain('-430');
      expect(b1.commentary).toContain('3SA');
      expect(b1.commentary).toContain('♣');

      // Bord 2 heeft afwijkend DateScorNS (-390) vs ParScNS (-450)
      expect(b2.recommendedBidding).toEqual(['Pass', '1H', 'X', '2NT', '4S']);
      expect(b2.recommendedLead).toBe('HA');
      expect(b2.parContract).toBe('4S');
      expect(b2.maxResult?.parScoreNs).toBe(-450);
      expect(b2.maxResult?.summary).toContain('4♠');
      expect(b2.maxResult?.summary).toContain('-450');
    });

    it('ondersteunt ook createHistoricalTournamentFromRrs en expliciete MaxRes/ParContract tags', () => {
      const customRrs = `[Tour]
Event=Clubavond RRS
Num Board=1
[Board 1]
deal=N:AK2.AK2.AK2.AK23 QJ3.QJ3.QJ3.QJT9 T94.T94.T94.8765 8765.8765.8765.4
Dealer=N
vulnab=None
Bidding=1NT^p^3NT^p^p^p
Lead=SK
ParContract=3NT
MaxRes=3SA (+2) · +660
Contract=3NT
Declarer=N
NrTricks=11
ParScNS=660
comment_FR=Entame du Roi de $.
`;

      const tour = createHistoricalTournamentFromRrs(customRrs, 'custom-181');
      const b1 = tour.boards[0];

      expect(b1.recommendedBidding).toEqual(['1NT', 'Pass', '3NT', 'Pass', 'Pass', 'Pass']);
      expect(b1.recommendedLead).toBe('SK');
      expect(b1.parContract).toBe('3NT');
      expect(b1.maxResult?.summary).toBe('3SA (+2) · +660');
      expect(b1.commentary).toContain('♠');
    });

    it('formatteert uitkomstkaarten naar Nederlandse notatie (A, H, V, B) en biedverloop met kaartsymbolen', () => {
      expect(formatRrsLeadNl('CQ')).toBe('♣V');
      expect(formatRrsLeadNl('HA')).toBe('♥A');
      expect(formatRrsLeadNl('SK')).toBe('♠H');
      expect(formatRrsLeadNl('DJ')).toBe('♦B');
      expect(formatRrsLeadNl('HT')).toBe('♥10');

      expect(
        formatRrsBiddingTokensNl(['Pass', '1NT', 'Pass', '2C', 'Pass', '2S', 'Pass', '3NT'])
      ).toEqual(['Pas', '1SA', 'Pas', '2♣', 'Pas', '2♠', 'Pas', '3SA']);
    });

    it('converteert een HistoricalBoard naar een CompletedGame voor Naspelen in Analysetafel', () => {
      const parsed = parseRrsTournament(rrsContent, { id: 'rrs-replay' });
      const b1 = parsed.boards[0];
      const completed = historicalBoardToCompletedGame(b1, parsed.title);

      expect(completed.boardNumber).toBe(1);
      expect(completed.contractString).toContain('3');
      expect(completed.leider).toBe('Oost');
      expect(completed.biedverloop).toHaveLength(8);
      expect(completed.deal.north).toHaveLength(13);
      // Opening lead (CQ in Zuid) wordt meegenomen voor stap-voor-stap replay
      expect(completed.slagen).toHaveLength(1);
      expect(completed.slagen[0].kaarten[0].speler).toBe('Zuid');
    });
  });

  describe('2. Spoiler-Vrije Weergave & Detailpaneel in TournamentTraining / TournamentView', () => {
    const tournament = parseRrsTournament(rrsContent, { id: 'rrs-ui-181' });

    it('verbergt Max. resultaat (RRS), uitkomst en biedverloop voor ongespeelde borden', () => {
      const html = renderToStaticMarkup(
        createElement(TournamentTraining, {
          tournament,
          initialBoardIndex: 0,
        })
      );

      expect(html).toContain('data-testid="rrs-toernooi-overzicht"');
      expect(html).toContain('Max. resultaat (RRS)');
      expect(html).toContain('Verborgen tot gespeeld');
      expect(html).toContain('data-testid="toon-alle-analyses-btn"');
      expect(html).toContain('Toon alle analyses');

      // Geen spoilers van Bord 1 in het overzicht of detailpaneel zolang niet gespeeld
      expect(html).not.toContain('data-testid="rrs-advies-paneel"');
      expect(html).not.toContain('♣V');
      expect(html).not.toContain('-430');
      expect(html).not.toContain('3SA (+1)');
    });

    it('ontgrendelt RRS-Advies & Toelichting inclusief Naspelen in Analysetafel zodra het spel gespeeld is', () => {
      const standing = recordBoardResult(
        createInitialTournamentStanding(tournament.numBoards, tournament.id),
        tournament.boards[0],
        -430,
        { contract: '3NT', declarer: 'E', tricks: 10 }
      );

      const html = renderToStaticMarkup(
        createElement(TournamentTraining, {
          tournament,
          initialBoardIndex: 0,
          initialStanding: standing,
        })
      );

      // Bord 1 is gespeeld -> detailpaneel is ontgrendeld voor Bord 1
      expect(html).toContain('data-testid="rrs-advies-paneel"');
      expect(html).toContain('RRS-Advies &amp; Toelichting');
      expect(html).toContain('Aanbevolen biedverloop');
      expect(html).toContain('1SA');
      expect(html).toContain('2♣');
      expect(html).toContain('2♠');
      expect(html).toContain('3SA');
      expect(html).toContain('Aanbevolen uitkomst');
      expect(html).toContain('♣V');
      expect(html).toContain('Maximaal resultaat');
      expect(html).toContain('-430');
      expect(html).toContain('Frans standaardsysteem-advies');
      expect(html).toContain('data-testid="naspelen-analysetafel-btn"');
      expect(html).toContain('Naspelen in Analysetafel');

      // Bord 2 is nog niet gespeeld -> blijft verborgen in de overzichtslijst!
      expect(html).toContain('Verborgen tot gespeeld');
      expect(html).not.toContain('4♠ (+1) · -450');
    });

    it('ontgrendelt alle borden in het overzicht wanneer "Toon alle analyses" (studieboek-modus) actief is', () => {
      const html = renderToStaticMarkup(
        createElement(TournamentTraining, {
          tournament,
          initialBoardIndex: 1,
          initialShowAllAnalyses: true,
        })
      );

      expect(html).not.toContain('Verborgen tot gespeeld');
      expect(html).toContain('3SA (+1) · -430');
      expect(html).toContain('4♠ (+1) · -450');
      expect(html).toContain('data-testid="rrs-advies-paneel"');
      expect(html).toContain('♥A');
    });

    it('rendert het RRS-overzicht ook via TournamentView met behoud van spoilerbeveiliging', () => {
      const html = renderToStaticMarkup(
        createElement<TournamentViewProps>(TournamentView, {
          tournament,
        })
      );

      expect(html).toContain('data-testid="rrs-toernooi-overzicht"');
      expect(html).toContain('Verborgen tot gespeeld');
      expect(html).not.toContain('data-testid="rrs-advies-paneel"');
    });
  });
});
