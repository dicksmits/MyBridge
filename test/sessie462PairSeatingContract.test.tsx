import { describe, it, expect } from 'vitest';
import {
  buildPairSeatingPayload,
  saveOnlineTournamentSeating,
  fetchOnlineTournamentDetail,
  OnlineTournamentApiError,
  getOnlineTournamentErrorKey,
} from '../src/network/onlineTournamentClient';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

describe('Sessie 462 — PUT /tournaments/:id/seating pairSeating-contract', () => {
  it('1. buildPairSeatingPayload levert exact { pairNumber, pairId } met integer >= 1 en BYE', () => {
    const payload = buildPairSeatingPayload([
      { pairNo: 1, pairId: ' pair-alpha ', label: 'Anna & Ben' },
      { pairNo: 2.9, pairId: null, label: 'BYE' },
      { pairNo: 0, pairId: 'BYE' },
      { pairNo: 4, pairId: '   ' },
    ]);

    expect(payload).toEqual([
      { pairNumber: 1, pairId: 'pair-alpha' },
      { pairNumber: 2, pairId: 'BYE' },
      { pairNumber: 3, pairId: 'BYE' },
      { pairNumber: 4, pairId: 'BYE' },
    ]);
  });

  it('2. saveOnlineTournamentSeating stuurt exact { pairSeating } met X-TD-Token of X-Admin-Key', async () => {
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
          pairSeating: [
            { pairNumber: 1, pairId: 'p-1' },
            { pairNumber: 2, pairId: 'BYE' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await saveOnlineTournamentSeating(
      't-462',
      [
        { pairNo: 1, pairId: 'p-1', label: 'Anna & Ben' },
        { pairNo: 2, pairId: null, label: 'BYE' },
      ],
      'td-tok-462',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(captured).toHaveLength(1);
    expect(captured[0].url).toBe('https://worker.test/tournaments/t-462/seating');
    expect(captured[0].method).toBe('PUT');
    expect(captured[0].headers.get('Content-Type')).toBe('application/json');
    expect(captured[0].headers.get('X-TD-Token')).toBe('td-tok-462');
    expect(captured[0].body).toEqual({
      pairSeating: [
        { pairNumber: 1, pairId: 'p-1' },
        { pairNumber: 2, pairId: 'BYE' },
      ],
    });
    expect(captured[0].body.seating).toBeUndefined();
    expect(captured[0].body.pairs).toBeUndefined();
    expect(captured[0].body.pairAssignments).toBeUndefined();
    expect(res).toEqual([
      { pairNo: 1, pairId: 'p-1' },
      { pairNo: 2, pairId: null },
    ]);

    // X-Admin-Key fallback wanneer tdToken leeg is
    await saveOnlineTournamentSeating(
      't-462',
      [{ pairNo: 1, pairId: 'p-1' }],
      '',
      { workerUrl: 'https://worker.test', adminKey: 'adm-462', fetchImpl: mockFetch }
    );
    expect(captured[1].headers.get('X-Admin-Key')).toBe('adm-462');
    expect(captured[1].headers.get('X-TD-Token')).toBeNull();
  });

  it('3. blokkeert versturen bij lege indeling (geen fetch-aanroep)', async () => {
    let called = false;
    const mockFetch: typeof fetch = async () => {
      called = true;
      return new Response('{}', { status: 200 });
    };

    let caught: unknown;
    try {
      await saveOnlineTournamentSeating('t-462', [], 'td-tok', {
        workerUrl: 'https://worker.test',
        fetchImpl: mockFetch,
      });
    } catch (err) {
      caught = err;
    }

    expect(called).toBe(false);
    expect(caught).toBeInstanceOf(OnlineTournamentApiError);
    expect((caught as OnlineTournamentApiError).code).toBe('INVALID_SEATING');
    expect((caught as OnlineTournamentApiError).status).toBe(400);
  });

  it('4. fetchOnlineTournamentDetail leest ook data.pairSeating en houdt NL/EN/FR sleutelpariteit', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: 't-462-d',
          title: 'Indelingsdrive',
          format: 'MP',
          rounds: 4,
          boardsPerRound: 4,
          status: 'CLOSED',
          role: 'td',
          pairSeating: [
            { pairNumber: 1, pairId: 'p-1' },
            { pairNumber: 2, pairId: 'BYE' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const detail = await fetchOnlineTournamentDetail('t-462-d', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-tok',
      fetchImpl: mockFetch,
    });
    expect(detail.seating).toEqual([
      { pairNo: 1, pairId: 'p-1' },
      { pairNo: 2, pairId: null },
    ]);

    expect(getOnlineTournamentErrorKey('INVALID_SEATING')).toBe('errorInvalidSeating');
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    expect(nlKeys).toContain('errorInvalidSeating');
    expect(nlKeys).toContain('foutIndelingLeeg');
  });
});
