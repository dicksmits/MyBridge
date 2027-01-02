import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import App, { type AppProps } from '../src/App';
import { TournamentView } from '../src/ui/TournamentView';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import {
  OnlineTournamentApiError,
  createOnlineTournament,
  deleteTournamentRegistration,
  fetchOnlineTournamentDetail,
  fetchOnlineTournaments,
  formatEuropeanDateTime,
  generateJoinCode,
  getOnlineTournamentErrorKey,
  getStoredParticipantPairId,
  getStoredParticipantToken,
  getStoredTdToken,
  parseEuropeanDateTimeToIso,
  recoverTournamentToken,
  registerForOnlineTournament,
  updateOnlineTournament,
  updateTournamentRegistration,
  type OnlineTournamentSummary,
} from '../src/network/onlineTournamentClient';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 450 — Online toernooien, inschrijvingen, herstelcodes & TD-koppeling', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: mem,
        location: { hash: '', pathname: '/', origin: 'https://mybridge.test', search: '' },
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: origWindow,
    });
    vi.restoreAllMocks();
  });

  it('1. haalt toernooien op, weigert aanmaken zonder TD-sessie en stuurt Authorization Bearer met geldige tdAuthToken', async () => {
    const capturedAuthHeaders: Array<string | undefined> = [];
    const capturedPostBodies: Array<Record<string, unknown>> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith('/tournaments') && init?.method === 'GET') {
        return makeJsonResponse({
          ok: true,
          tournaments: [
            {
              id: 't-1',
              title: 'Donderdagavond Paren',
              format: 'MP',
              rounds: 4,
              boardsPerRound: 4,
              maxPairs: 12,
              tdName: 'Pieter',
              admissionMode: 'OPEN',
              requiresJoinCode: true,
              status: 'OPEN',
              approvedCount: 5,
            },
          ],
        });
      }
      if (target.endsWith('/tournaments') && init?.method === 'POST') {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        capturedAuthHeaders.push(headers.Authorization);
        capturedPostBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return makeJsonResponse({
          ok: true,
          tournament: {
            id: 't-2',
            title: 'Zondagmiddag Viertallen',
            scoringFormat: 'IMP',
            rounds: 3,
            boardsPerRound: 8,
            tdDisplayName: 'Jan TD',
            admissionMode: 'TD_APPROVAL',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 0,
          },
          tdToken: 'td-secret-token',
          tdRecoveryCode: 'TD9X4K',
        });
      }
      return makeJsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
    });

    const list = await fetchOnlineTournaments({
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    expect(list).toHaveLength(1);
    expect(list[0].requiresJoinCode).toBe(true);

    // Zonder geldige TD-sessie wordt POST /tournaments geblokkeerd
    await expect(
      createOnlineTournament(
        {
          title: 'Ongeautoriseerd Toernooi',
          format: 'MP',
          rounds: 3,
          boardsPerRound: 4,
          admissionMode: 'open',
        },
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
      )
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
    expect(capturedAuthHeaders).toHaveLength(0);

    // Met geldige TD-sessie wordt Authorization: Bearer <token> en exact backend-contract meegestuurd
    const created = await createOnlineTournament(
      {
        title: 'Zondagmiddag Viertallen',
        scheduledAt: '2026-12-30T19:30',
        format: 'IMP',
        rounds: 3,
        boardsPerRound: 8,
        maxPairs: 16,
        tdName: 'Jan TD',
        admissionMode: 'approval',
        joinCode: 'VIP1',
      },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch, tdAuthToken: 'td-bearer-abc' }
    );
    expect(capturedAuthHeaders).toEqual(['Bearer td-bearer-abc']);
    expect(capturedPostBodies[0]).toMatchObject({
      title: 'Zondagmiddag Viertallen',
      scoringFormat: 'IMP',
      rounds: 3,
      boardsPerRound: 8,
      maxPairs: 16,
      tdDisplayName: 'Jan TD',
      admissionMode: 'TD_APPROVAL',
      joinCode: 'VIP1',
    });
    expect(typeof capturedPostBodies[0].dateIso).toBe('string');
    expect(String(capturedPostBodies[0].dateIso)).toMatch(/Z$/);
    expect(capturedPostBodies[0]).not.toHaveProperty('format');
    expect(capturedPostBodies[0]).not.toHaveProperty('date');
    expect(capturedPostBodies[0]).not.toHaveProperty('scheduledAt');
    expect(capturedPostBodies[0]).not.toHaveProperty('tdName');
    expect(capturedPostBodies[0]).not.toHaveProperty('missionMode');
    expect(created.tdRecoveryCode).toBe('TD9X4K');
    expect(getStoredTdToken('t-2')).toBe('td-secret-token');
  });

  it('2. registreert met en zonder joinCode, herstelt via recoveryCode en wijzigt/verwijdert inschrijvingen', async () => {
    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: string }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({
        url: String(url),
        method: init?.method ?? 'GET',
        headers,
        body: typeof init?.body === 'string' ? init.body : undefined,
      });
      if (String(url).endsWith('/t-1/register')) {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        expect(parsed).toHaveProperty('player1Name', 'Anna');
        expect(parsed).toHaveProperty('player2Name', 'Ben');
        expect(parsed).not.toHaveProperty('playerName');
        expect(parsed).not.toHaveProperty('partnerName');
        if (parsed.joinCode !== 'CLUB42') {
          return makeJsonResponse({ ok: false, error: 'INVALID_JOIN_CODE' }, 403);
        }
        return makeJsonResponse({
          ok: true,
          registration: { pairId: 'p-1', player1Name: 'Anna', player2Name: 'Ben', status: 'PENDING' },
          participantToken: 'part-token-1',
          recoveryCode: 'AB12CD',
        });
      }
      if (String(url).endsWith('/t-1/recover')) {
        return makeJsonResponse({
          ok: true,
          token: 'part-token-rotated',
          role: 'participant',
          pairId: 'p-1',
        });
      }
      if (String(url).endsWith('/t-1/registrations/p-1') && init?.method === 'PATCH') {
        const patchParsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        expect(patchParsed).toEqual({ status: 'APPROVED', player2Name: 'Chris' });
        expect(patchParsed).not.toHaveProperty('joinCode');
        expect(patchParsed).not.toHaveProperty('partnerName');
        return makeJsonResponse({
          ok: true,
          registration: { pairId: 'p-1', player1Name: 'Anna', player2Name: 'Chris', status: 'APPROVED' },
        });
      }
      if (String(url).endsWith('/t-1/registrations/p-1') && init?.method === 'DELETE') {
        return makeJsonResponse({ ok: true });
      }
      return makeJsonResponse({ ok: true });
    });

    await expect(
      registerForOnlineTournament(
        't-1',
        { playerName: 'Anna', partnerName: 'Ben' },
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
      )
    ).rejects.toMatchObject({ code: 'INVALID_JOIN_CODE' });

    const reg = await registerForOnlineTournament(
      't-1',
      { playerName: 'Anna', partnerName: 'Ben', joinCode: 'CLUB42' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(reg.recoveryCode).toBe('AB12CD');
    expect(getStoredParticipantToken('t-1')).toBe('part-token-1');
    expect(getStoredParticipantPairId('t-1')).toBe('p-1');

    const recovered = await recoverTournamentToken('t-1', 'participant', 'ab12cd', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    expect(recovered.token).toBe('part-token-rotated');
    expect(getStoredParticipantToken('t-1')).toBe('part-token-rotated');

    const approved = await updateTournamentRegistration(
      't-1',
      'p-1',
      { status: 'APPROVED', partnerName: 'Chris' },
      'td-tok',
      'td',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(approved.status).toBe('APPROVED');
    expect(calls[calls.length - 1].headers['X-TD-Token']).toBe('td-tok');

    await deleteTournamentRegistration('t-1', 'p-1', 'part-token-rotated', 'participant', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    expect(getStoredParticipantToken('t-1')).toBeNull();
  });

  it('3. verwerkt detail met X-TD-Token en PATCH /tournaments/:id en mapt bekende foutcodes', async () => {
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (init?.method === 'GET' && String(url).endsWith('/t-1')) {
        expect(headers['X-TD-Token']).toBe('td-123');
        return makeJsonResponse({
          ok: true,
          tournament: {
            id: 't-1',
            title: 'Clubavond',
            format: 'MP',
            rounds: 5,
            boardsPerRound: 4,
            admissionMode: 'approval',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 1,
            pendingCount: 1,
          },
          registrations: [
            { pairId: 'p-1', playerName: 'A', partnerName: 'B', status: 'APPROVED' },
            { pairId: 'p-2', playerName: 'C', partnerName: 'D', status: 'PENDING' },
          ],
        });
      }
      if (init?.method === 'PATCH' && String(url).endsWith('/t-1')) {
        expect(headers['X-TD-Token']).toBe('td-123');
        const patchBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        expect(patchBody).toEqual({
          status: 'CLOSED',
          joinCode: 'NEW1',
          scoringFormat: 'IMP',
          admissionMode: 'OPEN',
        });
        return makeJsonResponse({
          ok: true,
          tournament: {
            id: 't-1',
            title: 'Clubavond',
            scoringFormat: 'IMP',
            rounds: 5,
            boardsPerRound: 4,
            admissionMode: 'OPEN',
            requiresJoinCode: true,
            status: 'CLOSED',
            approvedCount: 1,
          },
        });
      }
      return makeJsonResponse({ ok: false, error: 'TOURNAMENT_FULL' }, 409);
    });

    const detail = await fetchOnlineTournamentDetail('t-1', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-123',
      fetchImpl: mockFetch,
    });
    expect(detail.pendingCount).toBe(1);
    expect(detail.registrations).toHaveLength(2);

    const updated = await updateOnlineTournament(
      't-1',
      { status: 'CLOSED', joinCode: 'NEW1', format: 'IMP', admissionMode: 'open' },
      'td-123',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );
    expect(updated.status).toBe('CLOSED');

    expect(getOnlineTournamentErrorKey('INVALID_JOIN_CODE')).toBe('errorInvalidJoinCode');
    expect(getOnlineTournamentErrorKey('TOURNAMENT_FULL')).toBe('errorTournamentFull');
    expect(getOnlineTournamentErrorKey('REGISTRATION_CLOSED')).toBe('errorRegistrationClosed');
    expect(getOnlineTournamentErrorKey('INVALID_RECOVERY_CODE')).toBe('errorInvalidRecoveryCode');
    expect(getOnlineTournamentErrorKey('INVALID_PLAYER_NAME')).toBe('errorInvalidPlayerName');
    expect(new OnlineTournamentApiError('TOURNAMENT_FULL', 'Vol', 409).code).toBe('TOURNAMENT_FULL');
  });

  it('4. rendert Online toernooien subtab, kaart met slot-icoon, filtertabs en TD-beheerpaneel en verbergt footer-TD-knop', () => {
    const sampleTournaments: OnlineTournamentSummary[] = [
      {
        id: 't-open',
        title: 'Avondtoernooi Open',
        scheduledAt: '2026-12-30T19:30',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
        maxPairs: 16,
        tdName: 'Jan',
        admissionMode: 'open',
        requiresJoinCode: true,
        status: 'OPEN',
        approvedCount: 6,
      },
      {
        id: 't-run',
        title: 'Lopende Zitting',
        format: 'IMP',
        rounds: 3,
        boardsPerRound: 6,
        admissionMode: 'open',
        requiresJoinCode: false,
        status: 'RUNNING',
        approvedCount: 8,
      },
    ];

    const appHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'spelen' }));
    expect(appHtml).not.toContain('data-testid="footer-td-dashboard-btn"');
    expect(appHtml).toContain('data-testid="start-hub-online-tournaments-btn"');
    const middleCardStart = appHtml.indexOf('data-testid="start-hub-card-toernooi"');
    const thirdCardStart = appHtml.indexOf('data-testid="start-hub-card-verder"');
    const onlineBtnPos = appHtml.indexOf('data-testid="start-hub-online-tournaments-btn"');
    expect(onlineBtnPos).toBeGreaterThan(middleCardStart);
    expect(onlineBtnPos).toBeLessThan(thirdCardStart);

    const tourneyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TournamentView initialSubTab="training" />
      </I18nProvider>
    );
    expect(tourneyHtml).not.toContain('data-testid="subtab-online-btn"');

    const viewHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, { initialTournaments: sampleTournaments }),
      })
    );
    // Zonder TD-inlog is "+ Nieuw toernooi" verborgen, maar lijst + inschrijven + herstelcode blijven open
    expect(viewHtml).not.toContain('data-testid="online-tournaments-new-btn"');
    expect(viewHtml).toContain('data-testid="online-td-login-btn"');
    expect(viewHtml).toContain('data-testid="online-filter-open"');
    expect(viewHtml).toContain('data-testid="online-filter-running"');
    expect(viewHtml).toContain('data-testid="online-filter-finished"');
    expect(viewHtml).toContain('data-testid="online-tournament-card-t-open"');
    expect(viewHtml).toContain('data-testid="online-tournament-lock-t-open"');
    expect(viewHtml).toContain('data-testid="online-register-btn-t-open"');
    expect(viewHtml).toContain('data-testid="online-recover-link-t-open"');
    expect(viewHtml).toContain('data-testid="online-td-btn-t-open"');
    expect(viewHtml).not.toContain('data-testid="online-tournament-card-t-run"');

    // Met geldige TD-sessie wordt "+ Nieuw toernooi" wel getoond
    const tdViewHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: sampleTournaments,
          tdSession: { tdToken: 'td-bearer-abc', displayName: 'Jan TD' },
        }),
      })
    );
    expect(tdViewHtml).toContain('data-testid="online-tournaments-new-btn"');
    expect(tdViewHtml).toContain('data-testid="online-td-session-badge"');
    expect(tdViewHtml).toContain('Jan TD');

    const tdHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-open',
          tdToken: 'td-tok',
          createdRecoveryCode: 'TD9X4K',
          initialDetail: {
            ...sampleTournaments[0],
            pendingCount: 1,
            registrations: [
              { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'PENDING' },
            ],
          },
        }),
      })
    );
    expect(tdHtml).toContain('data-testid="td-online-tournament-panel"');
    expect(tdHtml).toContain('data-testid="td-panel-recovery-card"');
    expect(tdHtml).toContain('TD9X4K');
    expect(tdHtml).toContain('data-testid="td-online-approve-p-1"');
    expect(tdHtml).toContain('data-testid="td-online-reject-p-1"');
  });

  it('5. heeft 100% NL/EN/FR sleutelpariteit voor onlineTournaments (inclusief alle foutcodes)', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'errorInvalidJoinCode',
      'errorTournamentFull',
      'errorRegistrationClosed',
      'errorInvalidRecoveryCode',
      'errorTdAuthRequired',
      'errorInvalidPlayerName',
      'veldDatumPlaceholder',
      'veldTijd',
      'genereerCodeKnop',
      'foutOngeldigeDatumTijd',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });

  it('6. parst/formatteert Europese datum (dd-mm-jjjj) met 24-uurs klok en genereert XXX-YYY deelnamecode', () => {
    const iso = parseEuropeanDateTimeToIso('30-12-2026', '19:30');
    expect(iso).not.toBeNull();
    expect(formatEuropeanDateTime(iso!)).toBe('30-12-2026 19:30');

    expect(parseEuropeanDateTimeToIso('31-02-2026', '19:30')).toBeNull();
    expect(parseEuropeanDateTimeToIso('30-12-2026', '25:00')).toBeNull();

    const code = generateJoinCode();
    expect(code).toMatch(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
  });
});
