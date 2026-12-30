import { describe, it, expect } from 'vitest';
import {
  generateOnlineTournamentBoards,
  formatOnlineBoardsToPbn,
  saveOnlineTournamentBoards,
  OnlineTournamentApiError,
  formatOnlineTournamentApiError,
  getOnlineTournamentErrorKey,
} from '../src/network/onlineTournamentClient';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../src/engine/dealer';

const STRICT_PBN_DEAL_REGEX =
  /^N:[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*(?:\s+[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*){3}$/;

function assertValid52CardDeal(dealStr: string): void {
  expect(dealStr).toMatch(STRICT_PBN_DEAL_REGEX);
  const hands = dealStr.slice(2).split(/\s+/);
  expect(hands).toHaveLength(4);
  const seen = new Set<string>();
  const suitLetters = ['S', 'H', 'D', 'C'] as const;

  for (const hand of hands) {
    const suits = hand.split('.');
    expect(suits).toHaveLength(4);
    let count = 0;
    suits.forEach((ranks, idx) => {
      for (const r of ranks) {
        const key = `${suitLetters[idx]}${r}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        count += 1;
      }
    });
    expect(count).toBe(13);
  }
  expect(seen.size).toBe(52);
}

describe('Sessie 458 — PUT /tournaments/:id/boards payload uitlijning', () => {
  it('1. genereert 24 geldige spellen met Law 2 gever/kwetsbaarheid en unieke 52-kaarten verdeling', () => {
    const boards = generateOnlineTournamentBoards(24);
    expect(boards).toHaveLength(24);
    boards.forEach((board, idx) => {
      const boardNo = idx + 1;
      const info = bepaalGeverEnKwetsbaarheidVoorBord(boardNo);
      expect(board.boardNo).toBe(boardNo);
      expect(board.dealer).toBe(info.dealer);
      expect(board.vulnerable).toBe(info.vulnerability);
      assertValid52CardDeal(board.deal);
    });

    const pbn = formatOnlineBoardsToPbn(boards);
    expect(pbn).toContain('[Board "1"]');
    expect(pbn).toContain('[Board "24"]');
    expect(pbn).toContain('[Deal "N:');
  });

  it('2. saveOnlineTournamentBoards (mode=generate) stuurt volledige boards-array + pbn naar PUT /boards', async () => {
    let capturedMethod = '';
    let capturedUrl = '';
    let capturedToken = '';
    let capturedBody: Record<string, unknown> = {};

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedMethod = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      capturedToken = headers.get('X-TD-Token') ?? '';
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          boardsCount: 24,
          boards: Array.from({ length: 24 }, (_, idx) => ({ boardNo: idx + 1 })),
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const result = await saveOnlineTournamentBoards(
      't-458',
      { mode: 'generate', count: 24 },
      'td-tok-458',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(capturedMethod).toBe('PUT');
    expect(capturedUrl).toBe('https://worker.test/tournaments/t-458/boards');
    expect(capturedToken).toBe('td-tok-458');
    expect(capturedBody.mode).toBeUndefined();
    expect(Array.isArray(capturedBody.boards)).toBe(true);
    const sentBoards = capturedBody.boards as Array<Record<string, unknown>>;
    expect(sentBoards).toHaveLength(24);
    expect(sentBoards[0]).toMatchObject({
      boardNo: 1,
      dealer: 'N',
      vulnerable: 'None',
    });
    assertValid52CardDeal(String(sentBoards[0].deal));
    expect(typeof capturedBody.pbn).toBe('string');
    expect(String(capturedBody.pbn)).toContain('[Board "1"]');
    expect(result.boardsCount).toBe(24);
  });

  it('3. saveOnlineTournamentBoards (mode=pbn) parset PBN naar boards-array en stuurt { boards, pbn }', async () => {
    let capturedBody: Record<string, unknown> = {};
    const samplePbn = [
      '[Board "1"]',
      '[Dealer "N"]',
      '[Vulnerable "None"]',
      '[Deal "N:AKQJ.T98.765.432 9876.AKQ.JT9.876 5432.765.AKQ.AKQ T.J432.8432.JT95"]',
      '',
      '[Board "2"]',
      '[Dealer "E"]',
      '[Vulnerable "NS"]',
      '[Deal "N:T.J432.8432.JT95 AKQJ.T98.765.432 9876.AKQ.JT9.876 5432.765.AKQ.AKQ"]',
    ].join('\n');

    const mockFetch: typeof fetch = async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ boardsCount: 2, boards: [{ boardNo: 1 }, { boardNo: 2 }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const result = await saveOnlineTournamentBoards(
      't-458-pbn',
      { mode: 'pbn', pbn: samplePbn },
      'td-tok-458',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(capturedBody.mode).toBeUndefined();
    expect(Array.isArray(capturedBody.boards)).toBe(true);
    const sentBoards = capturedBody.boards as Array<Record<string, unknown>>;
    expect(sentBoards).toHaveLength(2);
    expect(sentBoards[0]).toMatchObject({
      boardNo: 1,
      dealer: 'N',
      vulnerable: 'None',
      deal: 'N:AKQJ.T98.765.432 9876.AKQ.JT9.876 5432.765.AKQ.AKQ T.J432.8432.JT95',
    });
    expect(sentBoards[1]).toMatchObject({
      boardNo: 2,
      dealer: 'E',
      vulnerable: 'NS',
    });
    expect(capturedBody.pbn).toBe(samplePbn);
    expect(result.boardsCount).toBe(2);
  });

  it('4. behoudt HTTP 400 error-code, message en details uit serverrespons en formatteert ze', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: 'INVALID_BOARDS',
          message: 'boards array is required',
          details: ['board 1 missing deal'],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );

    let caught: unknown;
    try {
      await saveOnlineTournamentBoards(
        't-458-err',
        { mode: 'generate', count: 4 },
        'td-tok-458',
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OnlineTournamentApiError);
    const apiErr = caught as OnlineTournamentApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.code).toBe('INVALID_BOARDS');
    expect(apiErr.message).toBe('boards array is required');
    expect(apiErr.details).toBe('board 1 missing deal');
    expect(getOnlineTournamentErrorKey('INVALID_BOARDS')).toBe('errorInvalidBoards');

    const formatted = formatOnlineTournamentApiError(apiErr, 'Ongeldige spellen.');
    expect(formatted).toContain('INVALID_BOARDS');
    expect(formatted).toContain('boards array is required');
    expect(formatted).toContain('board 1 missing deal');
  });
});
