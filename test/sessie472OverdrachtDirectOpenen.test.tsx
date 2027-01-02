import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  fetchOnlineTournaments,
  normalizeOnlineTournamentSummary,
  resolveTdOpenTarget,
} from '../src/network/onlineTournamentClient';
import { stelActieveTaalIn } from '../src/i18n';

describe('Sessie 472 (vervolg) — Overgedragen toernooien direct openen voor nieuwe TD', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. normalizeOnlineTournamentSummary bewaart owner/tdId en canManage uit backend-response', () => {
    const a = normalizeOnlineTournamentSummary({
      id: 't-1',
      title: 'Overgedragen A',
      status: 'OPEN',
      ownerTdId: 'td-b',
      canManage: true,
    });
    expect(a.tdId).toBe('td-b');
    expect(a.canManage).toBe(true);

    const b = normalizeOnlineTournamentSummary({
      tournamentId: 't-2',
      name: 'Overgedragen B',
      status: 'RUNNING',
      owner: { tdId: 'td-c' },
      isOwner: true,
    });
    expect(b.tdId).toBe('td-c');
    expect(b.canManage).toBe(true);
  });

  it('2. fetchOnlineTournaments stuurt Authorization Bearer mee wanneer tdAuthToken bekend is', async () => {
    const seenAuth: Array<string | null> = [];
    const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seenAuth.push(headers.get('Authorization'));
      return new Response(
        JSON.stringify({
          tournaments: [{ id: 't-99', title: 'Avond', status: 'OPEN', tdId: 'td-new' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    await fetchOnlineTournaments({
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch as unknown as typeof fetch,
      tdAuthToken: 'sess-new-td',
    });
    await fetchOnlineTournaments({
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(seenAuth).toEqual(['Bearer sess-new-td', null]);
  });

  it('3. resolveTdOpenTarget opent overgedragen toernooi direct met sessietoken zonder aparte toernooi-code', () => {
    // Nieuwe TD (td-b) heeft geen lokaal opgeslagen per-toernooi-token maar is wel eigenaar
    expect(
      resolveTdOpenTarget(
        { id: 't-100', tdId: 'td-b' },
        { tdToken: 'session-td-b', tdId: 'td-b' },
        null
      )
    ).toEqual({ action: 'open', token: 'session-td-b', source: 'session' });

    // Ook als er nog een oude/stale token van de vorige TD in localStorage staat, wint het actieve sessietoken
    expect(
      resolveTdOpenTarget(
        { id: 't-100', tdId: 'td-b' },
        { tdToken: 'session-td-b', tdId: 'td-b' },
        'stale-token-td-a'
      )
    ).toEqual({ action: 'open', token: 'session-td-b', source: 'session' });

    // Backend markeert expliciet canManage: true
    expect(
      resolveTdOpenTarget(
        { id: 't-101', canManage: true },
        { tdToken: 'session-td-b', tdId: 'td-b' },
        null
      )
    ).toEqual({ action: 'open', token: 'session-td-b', source: 'session' });

    // Backend levert geen tdId mee in publieke lijst: ingelogde TD opent direct via sessietoken
    expect(
      resolveTdOpenTarget(
        { id: 't-102' },
        { tdToken: 'session-td-b', tdId: 'td-b' },
        null
      )
    ).toEqual({ action: 'open', token: 'session-td-b', source: 'session' });
  });

  it('4. resolveTdOpenTarget vraagt om herstelcode wanneer toernooi aantoonbaar van een andere TD is of niemand is ingelogd', () => {
    // Expliciet eigendom van andere TD (td-a) terwijl td-b is ingelogd
    expect(
      resolveTdOpenTarget(
        { id: 't-200', tdId: 'td-a' },
        { tdToken: 'session-td-b', tdId: 'td-b' },
        'stale-token-td-a'
      )
    ).toEqual({ action: 'recover' });

    // Niet ingelogd en geen opgeslagen token
    expect(resolveTdOpenTarget({ id: 't-201' }, null, null)).toEqual({ action: 'recover' });

    // Niet ingelogd maar wel geldige per-toernooi token in localStorage
    expect(resolveTdOpenTarget({ id: 't-202' }, null, 'stored-tok')).toEqual({
      action: 'open',
      token: 'stored-tok',
      source: 'stored',
    });
  });
});
