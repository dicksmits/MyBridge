import { describe, it, expect } from 'vitest';
import {
  generateOnlineTournamentBoards,
  formatOnlineBoardsToPbn,
  saveOnlineTournamentBoards,
  fetchOnlineTournamentDetail,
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

describe('Sessie 458/459 — PUT /tournaments/:id/boards StoredBoards-contract', () => {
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

  it('2. saveOnlineTournamentBoards (mode=generate) stuurt { source: "GENERATED", count, pbnText } zonder boards/mode', async () => {
    let capturedMethod = '';
    let capturedUrl = '';
    let capturedToken = '';
    let capturedBody: Record<string, unknown> = {};
    const updatedAt = '2026-12-30T11:45:00.000Z';

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedMethod = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      capturedToken = headers.get('X-TD-Token') ?? '';
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          boards: {
            source: 'GENERATED',
            count: 24,
            pbnText: String(capturedBody.pbnText ?? ''),
            updatedAt,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const result = await saveOnlineTournamentBoards(
      't-459',
      { mode: 'generate', count: 24 },
      'td-tok-459',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(capturedMethod).toBe('PUT');
    expect(capturedUrl).toBe('https://worker.test/tournaments/t-459/boards');
    expect(capturedToken).toBe('td-tok-459');
    expect(capturedBody.mode).toBeUndefined();
    expect(capturedBody.boards).toBeUndefined();
    expect(capturedBody.pbn).toBeUndefined();
    expect(capturedBody.ddResults).toBeUndefined();
    expect(capturedBody.source).toBe('GENERATED');
    expect(capturedBody.count).toBe(24);
    expect(typeof capturedBody.pbnText).toBe('string');
    expect(String(capturedBody.pbnText)).toContain('[Board "1"]');
    expect(String(capturedBody.pbnText)).toContain('[Board "24"]');

    expect(result.ok).toBe(true);
    expect(result.boardsCount).toBe(24);
    expect(result.updatedAt).toBe(updatedAt);
    expect(result.storedBoards).toMatchObject({
      source: 'GENERATED',
      count: 24,
      updatedAt,
    });
  });

  it('3. saveOnlineTournamentBoards (mode=pbn) stuurt { source: "PBN_IMPORT", count, pbnText } en ddResults alleen als plain object', async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    const capturedAdminKeys: Array<string> = [];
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
      const headers = new Headers(init?.headers);
      capturedAdminKeys.push(headers.get('X-Admin-Key') ?? '');
      capturedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      return new Response(
        JSON.stringify({
          ok: true,
          boards: {
            source: 'PBN_IMPORT',
            count: 2,
            pbnText: samplePbn,
            updatedAt: 1735559100000,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const ddMap = { '1': { par: '+420' } };
    const result = await saveOnlineTournamentBoards(
      't-459-pbn',
      { mode: 'pbn', pbn: samplePbn, ddResults: ddMap },
      '',
      { workerUrl: 'https://worker.test', adminKey: 'adm-459', fetchImpl: mockFetch }
    );

    expect(capturedAdminKeys[0]).toBe('adm-459');
    expect(capturedBodies[0]).toEqual({
      source: 'PBN_IMPORT',
      count: 2,
      pbnText: samplePbn,
      ddResults: ddMap,
    });
    expect(result.ok).toBe(true);
    expect(result.boardsCount).toBe(2);
    expect(result.updatedAt).toBe(1735559100000);

    // Array als ddResults mag nooit worden meegestuurd
    await saveOnlineTournamentBoards(
      't-459-pbn',
      {
        mode: 'pbn',
        pbn: samplePbn,
        ddResults: ['invalid'] as unknown as Record<string, unknown>,
      },
      'td-tok-459',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(capturedBodies[1].ddResults).toBeUndefined();
    expect(capturedBodies[1].boards).toBeUndefined();
  });

  it('4. fetchOnlineTournamentDetail verwerkt StoredBoards object met updatedAt', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: 't-459-detail',
          title: 'Zittingsdrive',
          format: 'MP',
          rounds: 6,
          boardsPerRound: 4,
          status: 'CLOSED',
          role: 'td',
          boards: {
            source: 'GENERATED',
            count: 24,
            pbnText: '[Board "1"]',
            updatedAt: '2026-12-30T11:46:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const detail = await fetchOnlineTournamentDetail('t-459-detail', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-tok',
      fetchImpl: mockFetch,
    });

    expect(detail.boardsCount).toBe(24);
    expect(detail.boardsUpdatedAt).toBe('2026-12-30T11:46:00.000Z');
    expect(detail.storedBoards).toEqual({
      source: 'GENERATED',
      count: 24,
      pbnText: '[Board "1"]',
      updatedAt: '2026-12-30T11:46:00.000Z',
    });
  });

  it('5. behoudt HTTP 400 error-code, message en details uit serverrespons en formatteert ze', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: 'INVALID_BOARDS',
          message: 'source must be GENERATED or PBN_IMPORT',
          details: ['unexpected field boards'],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );

    let caught: unknown;
    try {
      await saveOnlineTournamentBoards(
        't-459-err',
        { mode: 'generate', count: 4 },
        'td-tok-459',
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OnlineTournamentApiError);
    const apiErr = caught as OnlineTournamentApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.code).toBe('INVALID_BOARDS');
    expect(apiErr.message).toBe('source must be GENERATED or PBN_IMPORT');
    expect(apiErr.details).toBe('unexpected field boards');
    expect(getOnlineTournamentErrorKey('INVALID_BOARDS')).toBe('errorInvalidBoards');

    const formatted = formatOnlineTournamentApiError(apiErr, 'Ongeldige spellen.');
    expect(formatted).toContain('INVALID_BOARDS');
    expect(formatted).toContain('source must be GENERATED or PBN_IMPORT');
    expect(formatted).toContain('unexpected field boards');
  });
});
