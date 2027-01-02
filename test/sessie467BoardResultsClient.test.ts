import { describe, it, expect } from 'vitest';
import {
  postBoardResult,
  getBoardResults,
  OnlineTournamentApiError,
  type OnlineBoardResultPayload,
} from '../src/network/onlineTournamentClient';

describe('Sessie 467 — POST/GET /tournaments/:id/board-results client-contract', () => {
  const SAMPLE_PAYLOAD: OnlineBoardResultPayload = {
    tableId: 'T1',
    round: 1,
    boardNo: 1,
    contract: '3NT',
    declarer: 'N',
    tricksWon: { NS: 9, EW: 4 },
    vulnerable: 'none',
    scoreNS: 400,
    source: 'tricks',
  };

  it('1. postBoardResult stuurt exact board-result contract met Idempotency-Key en X-Participant-Token', async () => {
    const captured: Array<{
      url: string;
      method: string;
      headers: Headers;
      body: Record<string, unknown>;
    }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      captured.push({
        url: String(input),
        method: init?.method ?? 'GET',
        headers: new Headers(init?.headers),
        body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>,
      });
      return new Response(
        JSON.stringify({
          ok: true,
          deduplicated: captured.length > 1,
          boardResult: {
            ...SAMPLE_PAYLOAD,
            idempotencyKey: 'T1:1:1',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const first = await postBoardResult(
      't-467',
      SAMPLE_PAYLOAD,
      { 'X-Participant-Token': 'pt-pair-1' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(captured).toHaveLength(1);
    expect(captured[0].url).toBe('https://worker.test/tournaments/t-467/board-results');
    expect(captured[0].method).toBe('POST');
    expect(captured[0].headers.get('Content-Type')).toBe('application/json');
    expect(captured[0].headers.get('X-Participant-Token')).toBe('pt-pair-1');
    expect(captured[0].headers.get('Idempotency-Key')).toBe('T1:1:1');
    expect(captured[0].body).toEqual(SAMPLE_PAYLOAD);
    expect(first.ok).toBe(true);
    expect(first.deduplicated).toBe(false);
    expect(first.boardResult.boardNo).toBe(1);

    // Tweede aanroep (dubbel klikje / retry) krijgt deduplicated: true met dezelfde key
    const second = await postBoardResult(
      't-467',
      SAMPLE_PAYLOAD,
      { participantToken: 'pt-pair-1' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(captured[1].headers.get('Idempotency-Key')).toBe('T1:1:1');
    expect(captured[1].headers.get('X-Participant-Token')).toBe('pt-pair-1');
    expect(second.deduplicated).toBe(true);
  });

  it('2. postBoardResult respecteert expliciete idempotencyKey en weigert ongeldige tricksWon (NS + EW !== 13)', async () => {
    const capturedHeaders: Headers[] = [];
    const mockFetch: typeof fetch = async (_input, init) => {
      capturedHeaders.push(new Headers(init?.headers));
      return new Response(
        JSON.stringify({ ok: true, deduplicated: false, boardResult: SAMPLE_PAYLOAD }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    await postBoardResult(
      't-467',
      { ...SAMPLE_PAYLOAD, idempotencyKey: 'custom-key-42' },
      { 'X-TD-Token': 'td-467' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(capturedHeaders[0].get('Idempotency-Key')).toBe('custom-key-42');
    expect(capturedHeaders[0].get('X-TD-Token')).toBe('td-467');

    let calledOnInvalid = false;
    let caught: unknown;
    try {
      await postBoardResult(
        't-467',
        { ...SAMPLE_PAYLOAD, tricksWon: { NS: 8, EW: 4 } },
        { tdToken: 'td-467' },
        {
          workerUrl: 'https://worker.test',
          fetchImpl: async () => {
            calledOnInvalid = true;
            return new Response('{}', { status: 200 });
          },
        }
      );
    } catch (err) {
      caught = err;
    }
    expect(calledOnInvalid).toBe(false);
    expect(caught).toBeInstanceOf(OnlineTournamentApiError);
    expect((caught as OnlineTournamentApiError).code).toBe('INVALID_BOARD_RESULT');
  });

  it('3. getBoardResults haalt borduitslagen en count op met X-TD-Token', async () => {
    let capturedUrl = '';
    let capturedMethod = '';
    let capturedToken: string | null = null;

    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedMethod = init?.method ?? 'GET';
      capturedToken = new Headers(init?.headers).get('X-TD-Token');
      return new Response(
        JSON.stringify({
          ok: true,
          count: 2,
          boardResults: [
            SAMPLE_PAYLOAD,
            {
              tableId: 'T2',
              round: 1,
              boardNo: 1,
              contract: 'PASS',
              declarer: null,
              tricksWon: { NS: 0, EW: 13 },
              vulnerable: 'none',
              scoreNS: 0,
              source: 'claim',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await getBoardResults(
      't-467',
      { 'X-TD-Token': 'td-secret-467' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(capturedUrl).toBe('https://worker.test/tournaments/t-467/board-results');
    expect(capturedMethod).toBe('GET');
    expect(capturedToken).toBe('td-secret-467');
    expect(res.ok).toBe(true);
    expect(res.count).toBe(2);
    expect(res.boardResults).toHaveLength(2);
    expect(res.boardResults[1].declarer).toBeNull();
    expect(res.boardResults[1].source).toBe('claim');
  });
});
