import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  addCasualSeatRobot,
  fetchLiveTableInfo,
  fetchOpenCasualTables,
  joinCasualTable,
  removeCasualSeatRobot,
  updateCasualTableVisibility,
  type CasualOpenTable,
  type CasualSeatsMap,
} from '../src/network/casualTableClient';
import {
  applyLiveTableInfo,
  applyTableVisibilityUpdate,
  createInitialLiveTableState,
} from '../src/network/liveTableState';
import { CasualLobbyPanel, CasualJoinPanel } from '../src/ui/components/CasualTableModal';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

const WORKER = 'https://tables.example.workers.dev';
const TABLE_OPEN_FULL = 't-442-open-full';
const TABLE_TOURN = 't-442-tourn';

const FULL_SEATS: CasualSeatsMap = {
  N: { name: 'Dick', isRobot: false, occupied: true },
  O: { name: 'Jan', isRobot: false, occupied: true },
  Z: { name: 'Piet', isRobot: false, occupied: true },
  W: { name: 'Klaas', isRobot: false, occupied: true },
};

describe('Sessie 442 — Toeschouwer (spec) in lobby, Open/Privé-toggle en scheiding casual vs. toernooi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('a) toont "Meekijken"-knop in lobby bij isOpen && !managedByTournament (ook bij 4/4 bezet) en verbergt die op toernooitafels', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tables: [
            {
              tableId: TABLE_OPEN_FULL,
              title: 'Volle open casual tafel',
              isOpen: true,
              managedByTournament: false,
              boardNo: 3,
              seats: FULL_SEATS,
            },
            {
              tableId: TABLE_TOURN,
              title: 'Toernooitafel 1',
              isOpen: true,
              managedByTournament: true,
              boardNo: 1,
              seats: FULL_SEATS,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await fetchOpenCasualTables({ workerUrl: WORKER, fetchImpl: fetchMock });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.tables[0].managedByTournament).toBe(false);
    expect(res.tables[1].managedByTournament).toBe(true);

    const lobbyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualLobbyPanel
          tables={res.tables as CasualOpenTable[]}
          isLoading={false}
          errorCode={null}
          onRefresh={() => {}}
          onSelectTable={() => {}}
          onWatchTable={() => {}}
        />
      </I18nProvider>
    );

    // Wel "Meekijken" op volle open casual tafel
    expect(lobbyHtml).toContain(`data-testid="casual-lobby-watch-btn-${TABLE_OPEN_FULL}"`);
    expect(lobbyHtml).toContain('Meekijken');

    // Geen "Meekijken" en geen klikbare join-knop op toernooitafel
    expect(lobbyHtml).not.toContain(`data-testid="casual-lobby-watch-btn-${TABLE_TOURN}"`);
    expect(lobbyHtml).not.toContain(`data-testid="casual-lobby-table-${TABLE_TOURN}"`);

    // Ook in CasualJoinPanel: geen join-formulier voor managedByTournament === true
    const tournDetailHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualJoinPanel
          tableId={TABLE_TOURN}
          detail={{
            tableId: TABLE_TOURN,
            title: 'Toernooitafel 1',
            isOpen: true,
            managedByTournament: true,
            boardNo: 1,
            phase: 'BIDDING',
            seats: FULL_SEATS,
          }}
          isLoading={false}
          isJoining={false}
          errorCode={null}
          initialPlayerName="Kijker"
          onJoin={() => {}}
        />
      </I18nProvider>
    );
    expect(tournDetailHtml).not.toContain('data-testid="casual-join-submit-btn"');
    expect(tournDetailHtml).toContain('data-testid="casual-tournament-table-notice"');

    // Spec-join via POST /tables/:tableId/join met seat: "spec" slaat geen speler-stoeltoken op
    const joinFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tableId: TABLE_OPEN_FULL,
          seat: 'spec',
          token: 'tok_spec_442',
          title: 'Volle open casual tafel',
          isOpen: true,
          managedByTournament: false,
          boardNo: 3,
          seats: FULL_SEATS,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const specJoin = await joinCasualTable(
      TABLE_OPEN_FULL,
      { name: 'Kijker', seat: 'spec' },
      { workerUrl: WORKER, fetchImpl: joinFetch }
    );
    expect(specJoin.ok).toBe(true);
    if (specJoin.ok) {
      expect(specJoin.seat).toBe('spec');
      expect(specJoin.token).toBe('tok_spec_442');
      expect(specJoin.managedByTournament).toBe(false);
    }
    expect(JSON.parse(String(joinFetch.mock.calls[0][1]?.body))).toEqual({
      name: 'Kijker',
      seat: 'spec',
    });
  });

  it('b) toont voor spec geen bied-, speel-, claim-, robot- of Open/Privé-knoppen en toont dummy pas na uitkomst', () => {
    const biddingSpecState = {
      ...createInitialLiveTableState(TABLE_OPEN_FULL),
      role: 'spec' as const,
      phase: 'BIDDING' as const,
      dealer: 'N' as const,
      turn: 'N' as const,
      isOpen: true,
      managedByTournament: false,
      auction: [{ seat: 'N' as const, call: '1♣' }],
      dummy: null,
      seats: [
        { seat: 'N' as const, connected: true, name: 'Dick', isRobot: false },
        { seat: 'O' as const, connected: false, isRobot: false },
        { seat: 'Z' as const, connected: true, name: 'Piet', isRobot: false },
        { seat: 'W' as const, connected: false, name: 'Bot W', isRobot: true },
      ],
    };

    const biddingSpecHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&token=tok_spec_442&role=spec`}
          initialState={biddingSpecState}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(biddingSpecHtml).toContain('data-testid="live-auction-table"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-bidding-box"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-start-board-btn"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-claim-btn"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-visibility-toggle-btn"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-seat-add-bot-O"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-seat-remove-bot-W"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-own-hand"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-auto-singleton-checkbox"');
    expect(biddingSpecHtml).not.toContain('data-testid="live-dummy-hand"');

    // Na uitkomst (dummy gevuld door backend) ziet spec de dummyhand zonder speelbare knoppen
    const playingSpecHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&token=tok_spec_442&role=spec`}
          initialState={{
            ...biddingSpecState,
            phase: 'PLAYING' as const,
            declarer: 'Z' as const,
            dummySeat: 'N' as const,
            dummy: ['♠A', '♥H'],
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(playingSpecHtml).toContain('data-testid="live-dummy-hand"');
    expect(playingSpecHtml).not.toContain('data-testid="live-claim-btn"');
    expect(playingSpecHtml).not.toContain('data-testid="live-visibility-toggle-btn"');
  });

  it('c) roept PATCH /tables/:tableId/visibility aan met X-Seat-Token en { isOpen }, en verwerkt foutcodes en state-updates', async () => {
    const infoFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tableId: TABLE_OPEN_FULL,
          isOpen: true,
          managedByTournament: false,
          boardNo: 2,
          phase: 'WAITING_FOR_PLAYERS',
          seats: [
            { seat: 'N', connected: true, name: 'Dick', isRobot: false },
            { seat: 'O', connected: false, isRobot: false },
            { seat: 'Z', connected: false, isRobot: false },
            { seat: 'W', connected: false, isRobot: false },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const infoRes = await fetchLiveTableInfo(TABLE_OPEN_FULL, {
      workerUrl: WORKER,
      fetchImpl: infoFetch,
    });
    expect(infoRes.ok).toBe(true);
    if (!infoRes.ok) return;
    expect(infoRes.info.isOpen).toBe(true);
    expect(infoRes.info.managedByTournament).toBe(false);

    const baseState = applyLiveTableInfo(createInitialLiveTableState(TABLE_OPEN_FULL), infoRes.info);
    expect(baseState.isOpen).toBe(true);
    expect(baseState.managedByTournament).toBe(false);

    const patchFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_OPEN_FULL,
            isOpen: false,
            managedByTournament: false,
            seats: [
              { seat: 'N', connected: true, name: 'Dick', isRobot: false },
              { seat: 'O', connected: false, isRobot: false },
              { seat: 'Z', connected: false, isRobot: false },
              { seat: 'W', connected: false, isRobot: false },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'INVALID_IS_OPEN' }), { status: 400 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }), { status: 401 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'TOURNAMENT_TABLE_FORBIDDEN' }), { status: 403 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'NOT_FOUND' }), { status: 404 })
      );

    const okRes = await updateCasualTableVisibility(TABLE_OPEN_FULL, false, 'tok_seat_N_442', {
      workerUrl: WORKER,
      fetchImpl: patchFetch,
    });
    expect(okRes.ok).toBe(true);
    const [patchUrl, patchInit] = patchFetch.mock.calls[0];
    expect(patchUrl).toBe(`${WORKER}/tables/${TABLE_OPEN_FULL}/visibility`);
    expect(patchInit?.method).toBe('PATCH');
    expect(patchInit?.headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Seat-Token': 'tok_seat_N_442',
    });
    expect(JSON.parse(String(patchInit?.body))).toEqual({ isOpen: false });
    if (okRes.ok) {
      const updated = applyTableVisibilityUpdate(baseState, okRes.update);
      expect(updated.isOpen).toBe(false);
    }

    const err400 = await updateCasualTableVisibility(TABLE_OPEN_FULL, false, 'tok_seat_N_442', {
      workerUrl: WORKER,
      fetchImpl: patchFetch,
    });
    expect(err400).toMatchObject({ ok: false, status: 400, errorCode: 'INVALID_IS_OPEN' });

    const err401 = await updateCasualTableVisibility(TABLE_OPEN_FULL, false, 'tok_spec_442', {
      workerUrl: WORKER,
      fetchImpl: patchFetch,
    });
    expect(err401).toMatchObject({ ok: false, status: 401, errorCode: 'UNAUTHORIZED' });

    const err403 = await updateCasualTableVisibility(TABLE_TOURN, false, 'tok_seat_N_442', {
      workerUrl: WORKER,
      fetchImpl: patchFetch,
    });
    expect(err403).toMatchObject({
      ok: false,
      status: 403,
      errorCode: 'TOURNAMENT_TABLE_FORBIDDEN',
    });

    const err404 = await updateCasualTableVisibility('missing-table', false, 'tok_seat_N_442', {
      workerUrl: WORKER,
      fetchImpl: patchFetch,
    });
    expect(err404).toMatchObject({ ok: false, status: 404, errorCode: 'NOT_FOUND' });

    // UI: zichtbaar voor casual speler met token, verborgen voor toernooitafel (ook zonder robotknoppen)
    const casualPlayerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&token=tok_seat_N_442&role=N`}
          initialState={{
            ...baseState,
            role: 'N',
            isOpen: true,
            managedByTournament: false,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(casualPlayerHtml).toContain('data-testid="live-visibility-toggle-btn"');
    expect(casualPlayerHtml).toContain('Open');

    const tournPlayerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_TOURN}&token=tok_seat_N_442&role=N`}
          initialState={{
            ...baseState,
            tableId: TABLE_TOURN,
            role: 'N',
            isOpen: false,
            managedByTournament: true,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(tournPlayerHtml).not.toContain('data-testid="live-visibility-toggle-btn"');
    expect(tournPlayerHtml).not.toContain('data-testid="live-seat-add-bot-O"');
  });

  it('d) spec met exact dezelfde naam als speler N (incl. localStorage) krijgt nooit "jij", bot-knoppen of Open/Privé-toggle', () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        'mybridge_casual_seat_tokens',
        JSON.stringify({
          [TABLE_OPEN_FULL]: {
            seat: 'N',
            token: 'tok_saved_N_same_name',
            name: 'Dick',
            updatedAt: Date.now(),
          },
        })
      );
    }

    const specSameNameHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&token=tok_spec_442&role=spec&name=Dick`}
          defaultClientName="Dick"
          initialState={{
            ...createInitialLiveTableState(TABLE_OPEN_FULL),
            role: 'spec',
            phase: 'WAITING_FOR_PLAYERS',
            isOpen: true,
            managedByTournament: false,
            seats: [
              { seat: 'N', connected: true, name: 'Dick', isRobot: false },
              { seat: 'O', connected: false, isRobot: false },
              { seat: 'Z', connected: false, isRobot: false },
              { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
            ],
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(specSameNameHtml).toContain('Dick');
    expect(specSameNameHtml).not.toContain('>jij<');
    expect(specSameNameHtml).not.toContain('data-testid="live-visibility-toggle-btn"');
    expect(specSameNameHtml).not.toContain('data-testid="live-seat-add-bot-O"');
    expect(specSameNameHtml).not.toContain('data-testid="live-seat-remove-bot-W"');
    expect(specSameNameHtml).not.toContain('data-testid="live-copy-invite-link-btn"');

    // Speler zonder geldig stoeltoken ziet ook geen bot-knoppen
    const noTokenPlayerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&role=N&name=Dick`}
          initialState={{
            ...createInitialLiveTableState(TABLE_OPEN_FULL),
            role: 'N',
            phase: 'WAITING_FOR_PLAYERS',
            isOpen: true,
            managedByTournament: false,
            seats: [
              { seat: 'N', connected: true, name: 'Dick', isRobot: false },
              { seat: 'O', connected: false, isRobot: false },
              { seat: 'Z', connected: false, isRobot: false },
              { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
            ],
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(noTokenPlayerHtml).not.toContain('data-testid="live-seat-add-bot-O"');
    expect(noTokenPlayerHtml).not.toContain('data-testid="live-seat-remove-bot-W"');
    expect(noTokenPlayerHtml).not.toContain('data-testid="live-visibility-toggle-btn"');
  });

  it('e) POST en DELETE /tables/:tableId/seats/:seat/robot vereisen en sturen altijd X-Seat-Token en vangen 401 af', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            seat: 'W',
            isRobot: true,
            name: 'Bot W',
            robotMeta: { executors: { W: 'N' }, epoch: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            seat: 'W',
            isRobot: false,
            robotMeta: { executors: {}, epoch: 2 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    // Zonder speler-stoeltoken direct 401 UNAUTHORIZED zonder fetch-call
    const addNoToken = await addCasualSeatRobot(TABLE_OPEN_FULL, 'W', 'Bot W', {
      workerUrl: WORKER,
      fetchImpl: fetchMock,
    });
    expect(addNoToken).toMatchObject({ ok: false, status: 401, errorCode: 'UNAUTHORIZED' });
    const delNoToken = await removeCasualSeatRobot(TABLE_OPEN_FULL, 'W', {
      workerUrl: WORKER,
      fetchImpl: fetchMock,
    });
    expect(delNoToken).toMatchObject({ ok: false, status: 401, errorCode: 'UNAUTHORIZED' });
    expect(fetchMock).not.toHaveBeenCalled();

    // Met geldig speler-token: POST en DELETE sturen beide X-Seat-Token
    const addOk = await addCasualSeatRobot(TABLE_OPEN_FULL, 'W', 'Bot W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_442',
      fetchImpl: fetchMock,
    });
    expect(addOk.ok).toBe(true);
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok_seat_N_442'
    );

    const delOk = await removeCasualSeatRobot(TABLE_OPEN_FULL, 'W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_442',
      fetchImpl: fetchMock,
    });
    expect(delOk.ok).toBe(true);
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok_seat_N_442'
    );

    // 401 UNAUTHORIZED van server (bijv. spec-token)
    const specDenied = await addCasualSeatRobot(TABLE_OPEN_FULL, 'W', 'Bot W', {
      workerUrl: WORKER,
      seatToken: 'tok_spec_442',
      fetchImpl: fetchMock,
    });
    expect(specDenied).toMatchObject({ ok: false, status: 401, errorCode: 'UNAUTHORIZED' });
  });

  it('f) weigert spec-join wanneer de server toch een spelerstoel (bijv. O) teruggeeft en slaat geen stoeltoken op', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tableId: TABLE_OPEN_FULL,
          seat: 'O',
          token: 'tok_unexpected_east_442',
          title: 'Tafel met bezette N',
          isOpen: true,
          managedByTournament: false,
          boardNo: 1,
          seats: {
            N: { name: 'Dick', isRobot: false, occupied: true },
            O: { name: 'Dick', isRobot: false, occupied: true },
            Z: { isRobot: false, occupied: false },
            W: { isRobot: false, occupied: false },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await joinCasualTable(
      TABLE_OPEN_FULL,
      { name: 'Dick', seat: 'spec' },
      { workerUrl: WORKER, fetchImpl: fetchMock }
    );

    expect(res).toMatchObject({
      ok: false,
      status: 200,
      errorCode: 'SPECTATOR_SEAT_ASSIGNED',
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      name: 'Dick',
      seat: 'spec',
    });
    if (typeof localStorage !== 'undefined') {
      expect(localStorage.getItem('mybridge_casual_seat_tokens')).toBeNull();
    }

    // Foutmelding in LiveBridgeTable wanneer server bij role=spec alsnog een spelerstoel zou terugsturen
    const liveErrorHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_OPEN_FULL}&token=tok_spec_442&role=spec&name=Dick`}
          initialState={{
            ...createInitialLiveTableState(TABLE_OPEN_FULL),
            role: 'spec',
            phase: 'WAITING_FOR_PLAYERS',
            isOpen: true,
            managedByTournament: false,
          }}
          initialConnectionStatus="closed"
          initialError={{
            v: 1,
            type: 'error',
            code: 'SPECTATOR_SEAT_ASSIGNED',
            message: '',
          }}
        />
      </I18nProvider>
    );
    expect(liveErrorHtml).toContain('SPECTATOR_SEAT_ASSIGNED');
    expect(liveErrorHtml).toContain('toeschouwer');
  });
});
