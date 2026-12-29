import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  buildOnlineSeatingSlots,
  fetchOnlineTournamentDetail,
  parseCustomMovementJson,
  saveOnlineTournamentBoards,
  saveOnlineTournamentMovement,
  saveOnlineTournamentSeating,
  startOnlineTournament,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { TdDashboard } from '../src/components/TdDashboard';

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

describe('Sessie 452 — 7-stappen TD-flowchart, rol-afscherming & voorbereiding (Deel 1/3)', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: createMemoryStorage(),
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

  it('1. schermt GET /tournaments/:id strikt af per rol (public, participant, td)', async () => {
    const seenHeaders: Array<Record<string, string>> = [];
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenHeaders.push(headers);
      if (headers['X-TD-Token']) {
        return makeJsonResponse({
          ok: true,
          role: 'td',
          tournament: {
            id: 't-1',
            title: 'Club Drive',
            scoringFormat: 'MP',
            rounds: 4,
            boardsPerRound: 4,
            status: 'OPEN',
            approvedCount: 1,
            pendingCount: 1,
          },
          registrations: [
            { pairId: 'p-1', player1Name: 'Anna', player2Name: 'Ben', status: 'APPROVED' },
            { pairId: 'p-2', player1Name: 'Cora', player2Name: 'Dirk', status: 'PENDING' },
          ],
          movement: { type: 'HOWELL', pairCount: 4, hasBye: false, rounds: 3, boardsPerRound: 4 },
          boardsCount: 12,
        });
      }
      if (headers['X-Participant-Token']) {
        return makeJsonResponse({
          ok: true,
          role: 'participant',
          tournament: {
            id: 't-1',
            title: 'Club Drive',
            scoringFormat: 'MP',
            rounds: 4,
            boardsPerRound: 4,
            status: 'FINISHED',
            approvedCount: 1,
          },
          myRegistration: { pairId: 'p-1', player1Name: 'Anna', player2Name: 'Ben', status: 'APPROVED' },
          approvedRegistrations: [
            { pairId: 'p-1', player1Name: 'Anna', player2Name: 'Ben', status: 'APPROVED' },
          ],
          myResult: { rank: 1, percentage: 62.5 },
        });
      }
      return makeJsonResponse({
        ok: true,
        role: 'public',
        tournament: {
          id: 't-1',
          title: 'Club Drive',
          scoringFormat: 'MP',
          rounds: 4,
          boardsPerRound: 4,
          status: 'OPEN',
          approvedCount: 1,
        },
        registrations: [{ pairId: 'leak', player1Name: 'Geheim', status: 'APPROVED' }],
      });
    });

    const pub = await fetchOnlineTournamentDetail('t-1', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    expect(pub.role).toBe('public');
    expect(pub.registrations).toEqual([]);

    const part = await fetchOnlineTournamentDetail('t-1', {
      workerUrl: 'https://worker.test',
      participantToken: 'pt-1',
      fetchImpl: mockFetch,
    });
    expect(part.role).toBe('participant');
    expect(part.myRegistration?.pairId).toBe('p-1');
    expect(part.approvedRegistrations).toHaveLength(1);
    expect(part.myResult?.rank).toBe(1);
    expect(seenHeaders[1]['X-Participant-Token']).toBe('pt-1');

    const td = await fetchOnlineTournamentDetail('t-1', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-1',
      fetchImpl: mockFetch,
    });
    expect(td.role).toBe('td');
    expect(td.registrations).toHaveLength(2);
    expect(td.movement?.type).toBe('HOWELL');
    expect(td.boardsCount).toBe(12);
    expect(seenHeaders[2]['X-TD-Token']).toBe('td-1');
  });

  it('2. roept PUT movement, PUT boards, PUT seating (met BYE) en POST start aan met X-TD-Token', async () => {
    const calls: Array<{ url: string; method: string; header?: string; body: Record<string, unknown> }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({
        url: String(url),
        method: init?.method ?? 'GET',
        header: headers['X-TD-Token'],
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      });
      return makeJsonResponse({
        ok: true,
        movement: { type: 'CUSTOM_JSON', pairCount: 5, hasBye: true, rounds: 5, boardsPerRound: 4 },
        boardsCount: 20,
        seating: [{ pairNo: 1, pairId: 'p-1' }, { pairNo: 2, pairId: null }],
        status: 'RUNNING',
      });
    });

    const parsed = parseCustomMovementJson(
      JSON.stringify({
        type: 'CUSTOM_JSON',
        pairCount: 5,
        hasBye: true,
        rounds: 5,
        boardsPerRound: 4,
      })
    );
    expect(parsed.hasBye).toBe(true);
    expect(parsed.pairCount).toBe(5);

    await saveOnlineTournamentMovement('t-1', parsed, 'td-tok', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    await saveOnlineTournamentBoards(
      't-1',
      { mode: 'generate', count: 20 },
      'td-tok',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    const seating = buildOnlineSeatingSlots(
      [
        { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
        { id: 'p-2', pairId: 'p-2', playerName: 'Cora', partnerName: 'Dirk', status: 'APPROVED' },
        { id: 'p-3', pairId: 'p-3', playerName: 'Eva', partnerName: 'Fons', status: 'APPROVED' },
      ],
      4
    );
    expect(seating).toHaveLength(4);
    expect(seating[3].pairId).toBeNull();

    await saveOnlineTournamentSeating('t-1', seating, 'td-tok', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });
    await startOnlineTournament('t-1', 'td-tok', {
      workerUrl: 'https://worker.test',
      fetchImpl: mockFetch,
    });

    expect(calls[0]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/movement', method: 'PUT', header: 'td-tok' });
    expect(calls[1]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/boards', method: 'PUT', header: 'td-tok' });
    expect(calls[2]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/seating', method: 'PUT', header: 'td-tok' });
    expect(calls[3]).toMatchObject({ url: 'https://worker.test/tournaments/t-1/start', method: 'POST', header: 'td-tok' });
  });

  it('3. rendert 7-stappen flowchart, compacte header en dichtgeklapt debug-paneel in TdDashboard/TdOnlineTournamentPanel', () => {
    const detail: OnlineTournamentDetail = {
      id: 'online-flow-1',
      title: 'Grote Clubdrive',
      format: 'MP',
      rounds: 5,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'CLOSED',
      approvedCount: 3,
      role: 'td',
      movement: { type: 'HOWELL', pairCount: 4, hasBye: true, rounds: 3, boardsPerRound: 4 },
      boardsCount: 12,
      registrations: [
        { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
        { id: 'p-2', pairId: 'p-2', playerName: 'Cora', partnerName: 'Dirk', status: 'APPROVED' },
        { id: 'p-3', pairId: 'p-3', playerName: 'Eva', partnerName: 'Fons', status: 'APPROVED' },
      ],
    };

    const panelHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-flow-1',
          tdToken: 'td-tok',
          initialDetail: detail,
        }),
      })
    );
    expect(panelHtml).toContain('data-testid="td-7step-stepper"');
    for (let s = 1; s <= 7; s += 1) {
      expect(panelHtml).toContain(`data-testid="td-step-btn-${s}"`);
    }
    expect(panelHtml).toContain('data-testid="td-step-panel-1"');
    expect(panelHtml).toContain('data-testid="td-close-registration-btn"');
    expect(panelHtml).toContain('data-testid="td-online-status-btn-OPEN"');

    const step2Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-flow-1',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 2,
        }),
      })
    );
    expect(step2Html).toContain('data-testid="td-step-panel-2"');
    expect(step2Html).toContain('data-testid="td-movement-summary"');
    expect(step2Html).toContain('data-testid="td-movement-save-btn"');
    expect(step2Html).not.toContain('data-testid="td-qr-code"');

    const step3Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-flow-1',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 3,
        }),
      })
    );
    expect(step3Html).toContain('data-testid="td-step-panel-3"');
    expect(step3Html).toContain('data-testid="td-boards-ready-status"');
    expect(step3Html).toContain('12');

    const step4Html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'online-flow-1',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 4,
        }),
      })
    );
    expect(step4Html).toContain('data-testid="td-step-panel-4"');
    expect(step4Html).toContain('data-testid="td-seating-save-btn"');
    expect(step4Html).toContain('data-testid="td-start-tournament-btn"');
    expect(step4Html).toContain('BYE');

    const dashHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'online-flow-1',
          initialTdToken: 'td-tok',
          initialMode: 'online',
          initialStatus: { title: 'Grote Clubdrive', status: 'CLOSED', mode: 'online' },
        }),
      })
    );
    expect(dashHtml).toContain('data-testid="td-debug-panel"');
    expect(dashHtml).not.toMatch(/<details[^>]*data-testid="td-debug-panel"[^>]*open/);
    expect(dashHtml).toContain('data-testid="td-worker-url-input"');
    expect(dashHtml).toContain('data-testid="td-player-base-url-input"');
    expect(dashHtml).toContain('data-testid="td-last-response-json"');
    expect(dashHtml).toContain('data-testid="td-online-tournament-panel"');
  });

  it('4. toont op de publieke kaart in OnlineTournamentsView alleen publieke basisgegevens', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [
            {
              id: 't-pub',
              title: 'Open Drive',
              scheduledAt: '2026-12-30T19:30:00.000Z',
              format: 'MP',
              rounds: 4,
              boardsPerRound: 4,
              tdName: 'VerborgenTD',
              admissionMode: 'open',
              requiresJoinCode: false,
              status: 'OPEN',
              approvedCount: 8,
            },
          ],
        }),
      })
    );
    expect(html).toContain('Open Drive');
    expect(html).toContain('data-testid="online-register-btn-t-pub"');
    expect(html).toContain('data-testid="online-recover-link-t-pub"');
    expect(html).not.toContain('data-testid="td-7step-stepper"');
  });

  it('5. heeft 100% NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 452 keys', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'step1Label',
      'step2Label',
      'step3Label',
      'step4Label',
      'step5Label',
      'step6Label',
      'step7Label',
      'sluitInschrijvingKnop',
      'kopieerUitnodigingslinkKnop',
      'schemaOpslaanKnop',
      'customJsonLabel',
      'spellenGenererenKnop',
      'spellenGereedStatus',
      'ddAnalyseSubpaneelTitel',
      'indelingOpslaanKnop',
      'toernooiStartenKnop',
      'byeLabel',
      'geavanceerdDebugTitel',
      'mijnResultaatTitel',
      'goedgekeurdeParenTitel',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });
});
