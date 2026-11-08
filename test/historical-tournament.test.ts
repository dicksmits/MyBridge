import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  createHistoricalTournamentFromRrs,
  evaluateScoreAgainstFrequency,
  opmakenEducatiefCommentaar,
} from '../src/engine/tournament/historicalTournament';

describe('Sessie 83 — Educatief Meespelen met Historische Toernooien & Frequentiestaten', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');

  it('1) createHistoricalTournamentFromRrs maakt een volwaardig HistoricalTournament van RRS data', () => {
    const tournament = createHistoricalTournamentFromRrs(rrsContent, 'tour-08', 'Roy René Simultané');

    expect(tournament).toBeDefined();
    expect(tournament.id).toBe('tour-08');
    expect(tournament.title).toBe('Roy René Simultané');
    expect(tournament.numBoards).toBe(40);
    expect(tournament.boards).toHaveLength(40);

    const board1 = tournament.boards[0];
    expect(board1.boardNumber).toBe(1);
    expect(board1.dealer).toBe('N');
    expect(board1.vulnerability).toBe('None');
    expect(board1.contract).toBe('3NT');
    expect(board1.declarer).toBe('E');
    expect(board1.frequencies.length).toBeGreaterThan(0);
    expect(board1.commentNl).toContain('3SA');
  });

  it('2) evaluateScoreAgainstFrequency vergelijkt de score exact met de frequentiestaat', () => {
    const tournament = createHistoricalTournamentFromRrs(rrsContent);
    const board1 = tournament.boards[0]; // Bord 1

    // Bord 1: -430 score NS komt exact overeen met fr6 (131 paren -> 48.1%)
    const res1 = evaluateScoreAgainstFrequency(board1, -430);
    expect(res1.scoreNs).toBe(-430);
    expect(res1.matchpointPctNs).toBe(48.1);
    expect(res1.matchpointPctEw).toBe(51.9);
    expect(res1.rankSummary).toContain('131');

    // Bord 1: +100 score NS komt exact overeen met fr1 (7 paren -> 98.6%)
    const res2 = evaluateScoreAgainstFrequency(board1, 100);
    expect(res2.scoreNs).toBe(100);
    expect(res2.matchpointPctNs).toBe(98.6);
  });

  it('3) evaluateScoreAgainstFrequency verwerkt topscores, nulscores en tussenliggende scores via interpolatie', () => {
    const tournament = createHistoricalTournamentFromRrs(rrsContent);
    const board1 = tournament.boards[0];

    // Topscore (+200, beter dan max +100 in tabel) -> 100%
    const resTop = evaluateScoreAgainstFrequency(board1, 200);
    expect(resTop.matchpointPctNs).toBe(100);
    expect(resTop.rankSummary).toContain('Topscore');

    // Nulscore (-600, slechter dan min -490 in tabel) -> 0%
    const resBottom = evaluateScoreAgainstFrequency(board1, -600);
    expect(resBottom.matchpointPctNs).toBe(0);

    // Tussenliggende score (-410, tussen -400 [86.3%] en -420 [79.2%]) -> geïnterpoleerd
    const resMid = evaluateScoreAgainstFrequency(board1, -410);
    expect(resMid.matchpointPctNs).toBeGreaterThan(79.2);
    expect(resMid.matchpointPctNs).toBeLessThan(86.3);
  });

  it('4) opmakenEducatiefCommentaar vertaalt Franse suit-symbolen (!, @, #, $) naar bridge-symbolen (♣, ♦, ♥, ♠)', () => {
    const rawComment = 'Contrat de 3SA. Sud garde ses $s. Entame de l\'As de #, puis @ et !.';
    const formatted = opmakenEducatiefCommentaar(rawComment);

    expect(formatted).toContain('♠');
    expect(formatted).toContain('♥');
    expect(formatted).toContain('♦');
    expect(formatted).toContain('♣');
    expect(formatted).not.toContain('$');
    expect(formatted).not.toContain('#');
  });
});
