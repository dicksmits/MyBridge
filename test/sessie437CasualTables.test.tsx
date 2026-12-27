import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildCasualShareLink,
  buildLiveSessionHash,
  createCasualTable,
  fetchCasualTableDetail,
  fetchOpenCasualTables,
  getFirstFreeCasualSeat,
  joinCasualTable,
  type CasualOpenTable,
  type CasualTableDetail,
} from '../src/network/casualTableClient';
import {
  CasualCreatePanel,
  CasualJoinPanel,
  CasualLobbyPanel,
} from '../src/ui/components/CasualTableModal';
import { StartHub } from '../src/ui/components/StartHub';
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

afterEach(() => {
  vi.restoreAllMocks();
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
});
