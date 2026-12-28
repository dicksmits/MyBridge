import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CASUAL_SEAT_TOKENS_STORAGE_KEY,
  CASUAL_SEAT_TOKEN_TTL_MS,
  buildCasualShareLink,
  buildLiveSessionHash,
  createCasualTable,
  fetchCasualTableDetail,
  fetchOpenCasualTables,
  getFirstFreeCasualSeat,
  getStoredCasualSeatToken,
  joinCasualTable,
  loadCasualSeatTokens,
  removeCasualSeatToken,
  resolveCasualShareOrigin,
  resolveCasualWorkerUrl,
  resolveWorkerUrl,
  saveCasualSeatToken,
  type CasualOpenTable,
  type CasualTableDetail,
} from '../src/network/casualTableClient';
import { resolveChallengeWorkerUrl } from '../src/network/challengeClient';
import {
  CasualCreatePanel,
  CasualJoinPanel,
  CasualLobbyPanel,
} from '../src/ui/components/CasualTableModal';
import { StartHub } from '../src/ui/components/StartHub';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

const WORKER = 'https://tables.example.workers.dev';
const TABLE_ID = '700e1ce8-c343-4967-9b32-1f3099ac5a2d';

const SAMPLE_SEATS = {
  N: { name: 'Dick', isRobot: false, occupied: true },
  O: { isRobot: false, occupied: false },
  Z: { isRobot: false, occupied: false },
  W: { isRobot: false, occupied: false },
};

const FULL_SEATS = {
  N: { name: 'Dick', isRobot: false, occupied: true },
  O: { name: 'Jan', isRobot: false, occupied: true },
  Z: { name: 'Piet', isRobot: false, occupied: true },
  W: { name: 'Miep', isRobot: false, occupied: true },
};

function installMemoryLocalStorage(): Map<string, string> {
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
  vi.stubGlobal('window', {
    localStorage: mockStorage,
    location: { origin: 'https://local.test', search: '', hash: '', pathname: '/' },
  });
  vi.stubGlobal('localStorage', mockStorage);
  return store;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  stelActieveTaalIn('nl');
});

describe('Sessie 437 — Self-service 4p netwerktafels (lobby, create, join)', () => {
  it('1. haalt open lobby op via GET /tables/open zonder beheersleutel-header', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tables: [
            {
              tableId: TABLE_ID,
              title: 'Zondagmiddag 4p',
              isOpen: true,
              boardNo: 1,
              seats: SAMPLE_SEATS,
              updatedAt: 1798379663550,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await fetchOpenCasualTables({ workerUrl: WORKER });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.tables).toHaveLength(1);
    expect(res.tables[0].tableId).toBe(TABLE_ID);
    expect(res.tables[0].title).toBe('Zondagmiddag 4p');
    expect(res.tables[0].seats.N.name).toBe('Dick');
    expect(res.tables[0].seats.O.occupied).toBe(false);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${WORKER}/tables/open`);
    expect(init?.method).toBe('GET');
    expect(JSON.stringify(init?.headers ?? {})).not.toMatch(/admin/i);
  });

  it('2. maakt een 4p tafel aan via POST /tables/casual zonder beheersleutel en bouwt deelbare link + host-hash', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tableId: TABLE_ID,
          tokens: {
            N: 'tok_N_host',
            O: 'tok_O_1',
            Z: 'tok_Z_1',
            W: 'tok_W_1',
            spec: 'tok_spec_1',
          },
          title: 'Zondagmiddag 4p',
          isOpen: true,
          boardNo: 1,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await createCasualTable(
      {
        title: 'Zondagmiddag 4p',
        isOpen: true,
        startBoardNo: 1,
        seats: { N: { name: 'Dick' } },
      },
      { workerUrl: WORKER }
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.tableId).toBe(TABLE_ID);
    expect(res.tokens.N).toBe('tok_N_host');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${WORKER}/tables/casual`);
    expect(init?.method).toBe('POST');
    expect(JSON.stringify(init?.headers ?? {})).not.toMatch(/admin/i);
    expect(JSON.parse(String(init?.body))).toEqual({
      title: 'Zondagmiddag 4p',
      isOpen: true,
      startBoardNo: 1,
      seats: { N: { name: 'Dick' } },
    });

    expect(buildCasualShareLink('https://mybridge.app/', TABLE_ID)).toBe(
      `https://mybridge.app/?table=${TABLE_ID}`
    );
    const hash = buildLiveSessionHash({
      serverUrl: WORKER,
      tableId: TABLE_ID,
      token: res.tokens.N,
      seat: 'N',
      name: 'Dick',
    });
    expect(hash).toContain(`table=${TABLE_ID}`);
    expect(hash).toContain('token=tok_N_host');
    expect(hash).toContain('role=N');
    expect(hash).toContain('name=Dick');
  });

  it('3. haalt tafeldetails op via GET /tables/:tableId en behandelt 404 duidelijk', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_ID,
            title: 'Zondagmiddag 4p',
            isOpen: true,
            boardNo: 1,
            phase: 'WAITING_FOR_PLAYERS',
            seats: SAMPLE_SEATS,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'TABLE_NOT_FOUND' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const okRes = await fetchCasualTableDetail(TABLE_ID, { workerUrl: WORKER });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.table.phase).toBe('WAITING_FOR_PLAYERS');
      expect(okRes.table.seats.N.name).toBe('Dick');
    }

    const notFound = await fetchCasualTableDetail('onbekend', { workerUrl: WORKER });
    expect(notFound.ok).toBe(false);
    if (!notFound.ok) {
      expect(notFound.status).toBe(404);
      expect(notFound.errorCode).toBe('TABLE_NOT_FOUND');
    }
  });

  it('4. joint via POST /tables/:tableId/join met specifieke stoel of zonder seat (eerste vrije stoel) en handelt volle tafel af', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_ID,
            seat: 'O',
            token: 'tok_O_jan',
            title: 'Zondagmiddag 4p',
            isOpen: true,
            boardNo: 1,
            seats: {
              ...SAMPLE_SEATS,
              O: { name: 'Jan', isRobot: false, occupied: true },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_ID,
            seat: 'Z',
            token: 'tok_Z_piet',
            title: 'Zondagmiddag 4p',
            isOpen: true,
            boardNo: 1,
            seats: FULL_SEATS,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'TABLE_FULL' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const specific = await joinCasualTable(
      TABLE_ID,
      { name: 'Jan', seat: 'O' },
      { workerUrl: WORKER }
    );
    expect(specific.ok).toBe(true);
    if (specific.ok) {
      expect(specific.seat).toBe('O');
      expect(specific.token).toBe('tok_O_jan');
    }
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      name: 'Jan',
      seat: 'O',
    });

    const autoSeat = await joinCasualTable(
      TABLE_ID,
      { name: 'Piet' },
      { workerUrl: WORKER }
    );
    expect(autoSeat.ok).toBe(true);
    const autoBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)) as Record<string, unknown>;
    expect(autoBody).toEqual({ name: 'Piet' });
    expect('seat' in autoBody).toBe(false);

    const full = await joinCasualTable(TABLE_ID, { name: 'Extra' }, { workerUrl: WORKER });
    expect(full.ok).toBe(false);
    if (!full.ok) {
      expect(full.errorCode).toBe('TABLE_FULL');
    }

    expect(getFirstFreeCasualSeat(SAMPLE_SEATS)).toBe('O');
    expect(getFirstFreeCasualSeat(FULL_SEATS)).toBeNull();
  });

  it('5. rendert Lobby-, Create- (incl. deelbare link + host-knop), Join-scherm en StartHub-knop', () => {
    const tables: CasualOpenTable[] = [
      {
        tableId: TABLE_ID,
        title: 'Zondagmiddag 4p',
        isOpen: true,
        boardNo: 1,
        seats: SAMPLE_SEATS,
        updatedAt: 1798379663550,
      },
    ];
    const lobbyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualLobbyPanel
          tables={tables}
          isLoading={false}
          errorCode={null}
          onRefresh={() => {}}
          onSelectTable={() => {}}
        />
      </I18nProvider>
    );
    expect(lobbyHtml).toContain('Zondagmiddag 4p');
    expect(lobbyHtml).toContain('Dick');
    expect(lobbyHtml).toContain('Vrij');
    expect(lobbyHtml).toContain(`data-testid="casual-lobby-table-${TABLE_ID}"`);

    const createHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualCreatePanel
          initialPlayerName="Dick"
          workerUrl={WORKER}
          createdTable={{
            ok: true,
            tableId: TABLE_ID,
            tokens: { N: 'tok_N', O: 'tok_O', Z: 'tok_Z', W: 'tok_W', spec: 'tok_s' },
            title: 'Zondagmiddag 4p',
            isOpen: true,
            boardNo: 1,
          }}
          shareOrigin="https://mybridge.app"
          onEnterAsHost={() => {}}
        />
      </I18nProvider>
    );
    expect(createHtml).toContain(`https://mybridge.app/?table=${TABLE_ID}`);
    expect(createHtml).toContain('data-testid="casual-copy-link-btn"');
    expect(createHtml).toContain('data-testid="casual-enter-host-btn"');

    const detail: CasualTableDetail = {
      tableId: TABLE_ID,
      title: 'Zondagmiddag 4p',
      isOpen: true,
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      seats: SAMPLE_SEATS,
    };
    const joinHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualJoinPanel
          tableId={TABLE_ID}
          detail={detail}
          isLoading={false}
          isJoining={false}
          errorCode={null}
          initialPlayerName="Jan"
          onJoin={() => {}}
        />
      </I18nProvider>
    );
    expect(joinHtml).toContain('Zondagmiddag 4p');
    expect(joinHtml).toContain('Eerste vrije stoel');
    expect(joinHtml).toContain('data-testid="casual-join-submit-btn"');

    const hubHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenCasualTables={() => {}}
        />
      </I18nProvider>
    );
    expect(hubHtml).toContain('data-testid="start-hub-casual-tables-btn"');
  });

  it('6. heeft volledige NL/EN/FR vertalingen en bevat nergens beheersleutel-referenties', () => {
    const nlKeys = Object.keys(nlVertalingen.casualTables ?? {}).sort();
    const enKeys = Object.keys(enVertalingen.casualTables ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.casualTables ?? {}).sort();
    expect(nlKeys.length).toBeGreaterThan(15);
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);

    const clientSrc = readFileSync('src/network/casualTableClient.ts', 'utf8');
    const modalSrc = readFileSync('src/ui/components/CasualTableModal.tsx', 'utf8');
    expect(clientSrc).not.toMatch(/ADMIN_KEY|X-Admin-Key/i);
    expect(modalSrc).not.toMatch(/ADMIN_KEY|X-Admin-Key/i);
  });

  it('7. bewaart en ruimt actieve stoeltokens op in localStorage (incl. auto-save bij create/join en auto-remove bij 404)', async () => {
    const store = installMemoryLocalStorage();
    const baseNow = 1_800_000_000_000;

    saveCasualSeatToken(
      'old-table',
      { seat: 'W', token: 'tok_W_old', name: 'Oud' },
      baseNow - CASUAL_SEAT_TOKEN_TTL_MS - 1
    );
    saveCasualSeatToken(
      TABLE_ID,
      { seat: 'N', token: 'tok_N_saved', name: 'Dick K' },
      baseNow
    );

    const raw = JSON.parse(store.get(CASUAL_SEAT_TOKENS_STORAGE_KEY) ?? '{}') as Record<
      string,
      unknown
    >;
    expect(raw['old-table']).toBeUndefined();
    expect(raw[TABLE_ID]).toEqual({
      seat: 'N',
      token: 'tok_N_saved',
      name: 'Dick K',
      updatedAt: baseNow,
    });
    expect(getStoredCasualSeatToken(TABLE_ID, baseNow + 1000)?.token).toBe('tok_N_saved');
    expect(loadCasualSeatTokens(baseNow + CASUAL_SEAT_TOKEN_TTL_MS + 100)).toEqual({});

    // Auto-save bij createCasualTable en joinCasualTable, auto-remove bij 404
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: 'created-id',
            tokens: { N: 'tok_N_new', O: 'o', Z: 'z', W: 'w', spec: 's' },
            title: 'Testtafel',
            isOpen: true,
            boardNo: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: 'joined-id',
            seat: 'Z',
            token: 'tok_Z_new',
            title: 'Testtafel 2',
            isOpen: true,
            boardNo: 1,
            seats: SAMPLE_SEATS,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'TABLE_NOT_FOUND' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    await createCasualTable(
      { title: 'Testtafel', isOpen: true, startBoardNo: 1, seats: { N: { name: 'Dick' } } },
      { workerUrl: WORKER }
    );
    expect(getStoredCasualSeatToken('created-id')).toMatchObject({
      seat: 'N',
      token: 'tok_N_new',
      name: 'Dick',
    });

    await joinCasualTable('joined-id', { name: 'Jan', seat: 'Z' }, { workerUrl: WORKER });
    expect(getStoredCasualSeatToken('joined-id')).toMatchObject({
      seat: 'Z',
      token: 'tok_Z_new',
      name: 'Jan',
    });

    await fetchCasualTableDetail('joined-id', { workerUrl: WORKER });
    expect(getStoredCasualSeatToken('joined-id')).toBeNull();

    removeCasualSeatToken('created-id');
    expect(getStoredCasualSeatToken('created-id')).toBeNull();
  });

  it('8. gebruikt één centrale Worker-URL-resolver via src/config/network.ts en ondersteunt VITE_PUBLIC_APP_URL', () => {
    const store = installMemoryLocalStorage();
    store.set('mybridge_tables_worker_url', 'https://stored.example.workers.dev');

    vi.stubEnv('VITE_TABLES_WORKER_URL', 'https://env.example.workers.dev/');
    expect(resolveWorkerUrl('https://override.example.workers.dev/')).toBe(
      'https://override.example.workers.dev'
    );
    expect(resolveWorkerUrl()).toBe('https://stored.example.workers.dev');
    expect(resolveCasualWorkerUrl()).toBe('https://stored.example.workers.dev');
    expect(resolveChallengeWorkerUrl()).toBe('https://stored.example.workers.dev');

    store.delete('mybridge_tables_worker_url');
    expect(resolveWorkerUrl()).toBe('https://env.example.workers.dev');
    expect(resolveChallengeWorkerUrl()).toBe('https://env.example.workers.dev');

    vi.stubEnv('VITE_TABLES_WORKER_URL', '');
    expect(resolveWorkerUrl()).toBe('https://tables.my-bridge.workers.dev');
    expect(resolveChallengeWorkerUrl()).toBe('https://tables.my-bridge.workers.dev');

    vi.stubEnv('VITE_PUBLIC_APP_URL', 'https://play.mybridge.app///');
    expect(resolveCasualShareOrigin('http://localhost:5173')).toBe('https://play.mybridge.app');
    vi.stubEnv('VITE_PUBLIC_APP_URL', '');
    expect(resolveCasualShareOrigin('http://localhost:5173')).toBe('http://localhost:5173');
  });

  it('9. toont "Terug naar stoel {seat}" in lobby en join-scherm plus "Stoel verlaten / opnieuw kiezen"', () => {
    const tables: CasualOpenTable[] = [
      {
        tableId: TABLE_ID,
        title: 'Zondagmiddag 4p',
        isOpen: true,
        boardNo: 1,
        seats: SAMPLE_SEATS,
      },
    ];
    const saved = {
      seat: 'N' as const,
      token: 'tok_N_saved',
      name: 'Dick K',
      updatedAt: 1798384871251,
    };

    const lobbyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualLobbyPanel
          tables={tables}
          isLoading={false}
          errorCode={null}
          savedTokens={{ [TABLE_ID]: saved }}
          onRefresh={() => {}}
          onSelectTable={() => {}}
          onReturnToSeat={() => {}}
        />
      </I18nProvider>
    );
    expect(lobbyHtml).toContain(`data-testid="casual-return-seat-btn-${TABLE_ID}"`);
    expect(lobbyHtml).toContain('Terug naar stoel N');

    const detail: CasualTableDetail = {
      tableId: TABLE_ID,
      title: 'Zondagmiddag 4p',
      isOpen: true,
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      seats: SAMPLE_SEATS,
    };
    const joinHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualJoinPanel
          tableId={TABLE_ID}
          detail={detail}
          isLoading={false}
          isJoining={false}
          errorCode={null}
          initialPlayerName="Dick K"
          savedToken={saved}
          onJoin={() => {}}
          onReturnToSeat={() => {}}
          onLeaveStoredSeat={() => {}}
        />
      </I18nProvider>
    );
    expect(joinHtml).toContain('data-testid="casual-join-return-seat-btn"');
    expect(joinHtml).toContain('Terug naar stoel N');
    expect(joinHtml).toContain('data-testid="casual-leave-seat-btn"');
    expect(joinHtml).toContain('Stoel verlaten / opnieuw kiezen');
  });

  it('10. houdt directe env-toegang, centrale resolver, token-opschoning bij INVALID_TOKEN en F5 hash-sync aan in broncode', () => {
    const networkConfigSrc = readFileSync('src/config/network.ts', 'utf8');
    const clientSrc = readFileSync('src/network/casualTableClient.ts', 'utf8');
    const challengeSrc = readFileSync('src/network/challengeClient.ts', 'utf8');
    const liveSrc = readFileSync('src/network/LiveBridgeTable.tsx', 'utf8');
    const appSrc = readFileSync('src/App.tsx', 'utf8');

    expect(networkConfigSrc).toContain('import.meta.env.VITE_TABLES_WORKER_URL');
    expect(clientSrc).toContain('getWorkerBaseUrl');
    expect(clientSrc).toContain('import.meta.env.VITE_PUBLIC_APP_URL');
    expect(clientSrc).not.toMatch(/import\.meta\s+as\s+\{/);

    expect(challengeSrc).toContain('resolveWorkerUrl');
    expect(challengeSrc).not.toMatch(/import\.meta\s+as\s+\{/);

    expect(liveSrc).toContain('resolveWorkerUrl');
    expect(liveSrc).toContain('removeCasualSeatToken');
    expect(liveSrc).not.toContain('function getConfiguredWorkerUrl');
    expect(liveSrc).not.toMatch(/import\.meta\s+as\s+\{/);

    const handleStartMatch = appSrc.match(
      /const handleStartChallengeBoard = useCallback\([\s\S]*?\n  \);/
    );
    expect(handleStartMatch?.[0]).toBeTruthy();
    expect(handleStartMatch?.[0]).not.toContain('werkVoorkeurenBij');
    expect(appSrc).toContain('replaceState');

    expect(nlVertalingen.casualTables.terugNaarStoelKnop).toBeTruthy();
    expect(enVertalingen.casualTables?.terugNaarStoelKnop).toBeTruthy();
    expect(frVertalingen.casualTables?.terugNaarStoelKnop).toBeTruthy();
    expect(nlVertalingen.casualTables.stoelVerlatenKnop).toBeTruthy();
    expect(enVertalingen.casualTables?.stoelVerlatenKnop).toBeTruthy();
    expect(frVertalingen.casualTables?.stoelVerlatenKnop).toBeTruthy();
    expect(nlVertalingen.casualTables.opgeslagenStoelHint).toBeTruthy();
    expect(enVertalingen.casualTables?.opgeslagenStoelHint).toBeTruthy();
    expect(frVertalingen.casualTables?.opgeslagenStoelHint).toBeTruthy();
  });

  it('11. maakt de deelbare uitnodigingslink altijd terugvindbaar vanuit lobby, join-scherm en casual LiveBridgeTable (niet bij toernooitafels)', () => {
    const tables: CasualOpenTable[] = [
      {
        tableId: TABLE_ID,
        title: 'Zondagmiddag 4p',
        isOpen: true,
        boardNo: 1,
        seats: SAMPLE_SEATS,
      },
    ];
    const lobbyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualLobbyPanel
          tables={tables}
          isLoading={false}
          errorCode={null}
          shareOrigin="https://play.mybridge.app"
          onRefresh={() => {}}
          onSelectTable={() => {}}
        />
      </I18nProvider>
    );
    expect(lobbyHtml).toContain(`data-testid="casual-lobby-copy-link-btn-${TABLE_ID}"`);

    const detail: CasualTableDetail = {
      tableId: TABLE_ID,
      title: 'Zondagmiddag 4p',
      isOpen: true,
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      seats: SAMPLE_SEATS,
    };
    const joinHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualJoinPanel
          tableId={TABLE_ID}
          detail={detail}
          isLoading={false}
          isJoining={false}
          errorCode={null}
          initialPlayerName="Dick"
          shareOrigin="https://play.mybridge.app"
          onJoin={() => {}}
        />
      </I18nProvider>
    );
    expect(joinHtml).toContain('data-testid="casual-join-copy-link-btn"');

    const casualLiveHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N_host&role=N&name=Dick`}
        />
      </I18nProvider>
    );
    expect(casualLiveHtml).toContain('data-testid="live-copy-invite-link-btn"');

    const tournamentLiveHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&tournament=tour-1&table=${TABLE_ID}&token=tok_N_t&role=N&name=Dick`}
        />
      </I18nProvider>
    );
    expect(tournamentLiveHtml).not.toContain('data-testid="live-copy-invite-link-btn"');
  });
});
