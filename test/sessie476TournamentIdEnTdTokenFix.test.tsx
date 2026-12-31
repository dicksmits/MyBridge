import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  TD_TOKENS_STORAGE_KEY,
  OnlineTournamentApiError,
  createOnlineTournament,
  fetchOnlineTournamentDetail,
  getStoredTdToken,
  registerPairByTd,
  saveOnlineTournamentBoards,
  saveStoredTdToken,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { TdDashboard } from '../src/components/TdDashboard';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe('Sessie 476 — tournamentId, X-TD-Token (tdk_...) en Bearer-header na aanmaken toernooi', () => {
  beforeEach(() => {
    installMemoryStorage();
    stelActieveTaalIn('nl');
  });

  it('1. createOnlineTournament slaat tournamentId en tdToken (tdk_...) direct op in localStorage (ook bij alternatieve veldnamen)', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          tournamentId: 't-new-476',
          title: 'Donderdagavond Drive',
          scoringFormat: 'MP',
          rounds: 4,
          boardsPerRound: 4,
          status: 'OPEN',
          tournamentTdToken: 'tdk_live_476',
          tdRecoveryCode: 'REC-476',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const created = await createOnlineTournament(
      {
        title: 'Donderdagavond Drive',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
      },
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_bearer_999',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(created.tournament.id).toBe('t-new-476');
    expect(created.tdToken).toBe('tdk_live_476');
    expect(getStoredTdToken('t-new-476')).toBe('tdk_live_476');
  });

  it('2. saveStoredTdToken overschrijft een opgeslagen tdk_-token nooit met een lege string of login-sessietoken', () => {
    saveStoredTdToken('t-guard', 'tdk_valid_123');
    expect(getStoredTdToken('t-guard')).toBe('tdk_valid_123');

    saveStoredTdToken('t-guard', '');
    expect(getStoredTdToken('t-guard')).toBe('tdk_valid_123');

    saveStoredTdToken('t-guard', 'sess_login_token_abc');
    expect(getStoredTdToken('t-guard')).toBe('tdk_valid_123');

    const raw = JSON.parse(window.localStorage.getItem(TD_TOKENS_STORAGE_KEY) ?? '{}') as Record<
      string,
      string
    >;
    expect(raw['t-guard']).toBe('tdk_valid_123');
  });

  it('3. registerPairByTd weigert lege tournamentId zonder fetch en stuurt X-TD-Token (tdk_...) + Authorization Bearer mee', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          registration: {
            pairId: 'p-476',
            player1Name: 'Anna',
            player2Name: 'Bram',
            status: 'APPROVED',
          },
          participantToken: 'pt-476',
          recoveryCode: 'R-476',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    // Lege tournamentId moet direct worden geblokkeerd
    await expect(
      registerPairByTd(
        '   ',
        { player1Name: 'Anna', player2Name: 'Bram' },
        'tdk_should_not_send',
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch as unknown as typeof fetch }
      )
    ).rejects.toBeInstanceOf(OnlineTournamentApiError);
    expect(mockFetch).not.toHaveBeenCalled();

    // Wanneer tdk_... in localStorage staat voor dit toernooi wordt die altijd gebruikt,
    // ook als de aanroeper een sessietoken of lege string doorgaf, mét Bearer header.
    saveStoredTdToken('t-476', 'tdk_stored_476');
    await registerPairByTd(
      't-476',
      { player1Name: 'Anna', player2Name: 'Bram' },
      'sess_login_token_abc',
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_login_token_abc',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const callArgs = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    const headers = new Headers(callArgs[1]?.headers);
    expect(callArgs[0]).toBe('https://worker.test/tournaments/t-476/registrations/by-td');
    expect(headers.get('X-TD-Token')).toBe('tdk_stored_476');
    expect(headers.get('Authorization')).toBe('Bearer sess_login_token_abc');
  });

  it('4. fetchOnlineTournamentDetail en saveOnlineTournamentBoards sturen X-TD-Token (tdk_...) en Authorization Bearer mee', async () => {
    saveStoredTdToken('t-hdr-476', 'tdk_hdr_476');
    const seen: Array<{ url: string; xTd: string | null; auth: string | null }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      seen.push({
        url: String(input),
        xTd: h.get('X-TD-Token'),
        auth: h.get('Authorization'),
      });
      return new Response(
        JSON.stringify({
          ok: true,
          id: 't-hdr-476',
          title: 'Header Check',
          format: 'MP',
          rounds: 4,
          boardsPerRound: 4,
          status: 'OPEN',
          role: 'td',
          boards: { source: 'GENERATED', count: 4 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    await fetchOnlineTournamentDetail('t-hdr-476', {
      workerUrl: 'https://worker.test',
      tdToken: '',
      tdAuthToken: 'sess_bearer_hdr',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    await saveOnlineTournamentBoards(
      't-hdr-476',
      { mode: 'generate', count: 4 },
      '',
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_bearer_hdr',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(seen).toHaveLength(2);
    expect(seen[0].xTd).toBe('tdk_hdr_476');
    expect(seen[0].auth).toBe('Bearer sess_bearer_hdr');
    expect(seen[1].xTd).toBe('tdk_hdr_476');
    expect(seen[1].auth).toBe('Bearer sess_bearer_hdr');
  });

  it('5. TdOnlineTournamentPanel blokkeert inschrijven met duidelijke melding als tournamentId ontbreekt', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdOnlineTournamentPanel
          workerUrl="https://worker.test"
          tournamentId=""
          tdToken="tdk_orphan"
          initialStep={1}
          initialByTdOpen={true}
          initialDetail={{
            id: '',
            title: 'Zonder ID',
            format: 'MP',
            rounds: 4,
            boardsPerRound: 4,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 0,
            role: 'td',
            registrations: [],
          }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-missing-tournament-id-warning"');
    const submitBtn =
      html.match(/<button[^>]*data-testid="td-by-td-submit-btn"[^>]*>/)?.[0] ?? '';
    expect(submitBtn).toContain('disabled');
  });

  it('6. TdDashboard houdt tdk_-token en login-sessietoken gescheiden en toont het actieve toernooi zonder tokenverlies', () => {
    saveStoredTdToken('t-dash-476', 'tdk_dash_476');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialWorkerUrl="https://worker.test"
          initialTournamentId="t-dash-476"
          initialTdSession={{ tdToken: 'sess_dash_login', tdId: 'td-1', email: 'td@test.nl' }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-online-tournament-panel"');
    expect(html).toContain('t-dash-476');
    expect(getStoredTdToken('t-dash-476')).toBe('tdk_dash_476');
  });
});
