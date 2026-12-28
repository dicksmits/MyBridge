import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { isNetworkDebugEnabled } from '../src/config/network';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  redactProtocolPayload,
  type LiveTableState,
} from '../src/network/liveTableState';
import {
  addCasualSeatRobot,
  joinCasualTable,
  removeCasualSeatRobot,
} from '../src/network/casualTableClient';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { CasualTableModal } from '../src/ui/components/CasualTableModal';

const WORKER = 'https://tables.example.workers.dev';
const TABLE_ID = 't-441-priv';

describe('Sessie 441 — Privacy, auth-grenzen en build-time debug flag', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('1. isNetworkDebugEnabled() is alleen true in DEV of bij VITE_DEBUG_PANEL === "true"', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEBUG_PANEL', '');
    expect(isNetworkDebugEnabled()).toBe(false);

    vi.stubEnv('VITE_DEBUG_PANEL', 'false');
    expect(isNetworkDebugEnabled()).toBe(false);

    vi.stubEnv('VITE_DEBUG_PANEL', '1');
    expect(isNetworkDebugEnabled()).toBe(false);

    vi.stubEnv('VITE_DEBUG_PANEL', 'true');
    expect(isNetworkDebugEnabled()).toBe(true);

    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_DEBUG_PANEL', '');
    expect(isNetworkDebugEnabled()).toBe(true);
  });

  it('2. verbergt debugpaneel, verbindingsstatus, traces, tokens en robotkaarten in productie (ook met ?debug=1)', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEBUG_PANEL', '');

    const prodState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N' as const,
      phase: 'PLAYING' as const,
      dealer: 'N' as const,
      declarer: 'N' as const,
      dummySeat: 'Z' as const,
      turn: 'O' as const,
      seats: [
        { seat: 'N' as const, connected: true, name: 'Noord', isRobot: false },
        { seat: 'O' as const, connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z' as const, connected: true, name: 'Zuid', isRobot: false },
        { seat: 'W' as const, connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N' as const, W: 'Z' as const }, epoch: 2 },
      hand: ['♠A'],
      executorHands: { O: ['♦H', '♣V'] },
    };

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch="?debug=1"
          initialUrlHash={`#server=${WORKER}&table=${TABLE_ID}&token=tok_prod_secret_441`}
          initialState={prodState}
          initialConnectionStatus="open"
          initialDebugOpen={true}
        />
      </I18nProvider>
    );

    expect(html).not.toContain('data-testid="network-panel"');
    expect(html).not.toContain('data-testid="network-message-log"');
    expect(html).not.toContain('data-testid="live-connection-status"');
    expect(html).not.toContain('data-testid="live-executor-hand"');
    expect(html).not.toContain('data-testid="live-executor-card-♦H"');
    expect(html).not.toContain('tok_prod_secret_441');
    expect(html).not.toContain(`wss://tables.example.workers.dev/tables/${TABLE_ID}/ws`);
  });

  it('3. wist gecachte executorHands direct bij snapshot met executorHands: {} (epoch > 0) of bij epoch-wijziging zonder veld', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      boardNo: 1,
      role: 'N' as const,
      phase: 'PLAYING' as const,
      robotMeta: { executors: { O: 'N' as const }, epoch: 1 },
      executorHands: { O: ['♠A', '♥H'] },
      currentSeq: 5,
      lastSeq: 5,
    };

    // Partiële snapshot op zelfde bord en zelfde epoch behoudt executorHands
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 6,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣2'],
      robotMeta: { executors: { O: 'N' }, epoch: 1 },
    });
    expect(state.executorHands).toEqual({ O: ['♠A', '♥H'] });

    // Expliciete intrekking met executorHands: {} bij epoch > 0 wist direct
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 7,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣2'],
      robotMeta: { executors: {}, epoch: 2 },
      executorHands: {},
    });
    expect(state.executorHands).toEqual({});

    // Zelfde test voor epoch-wijziging zonder executorHands-veld
    state = {
      ...state,
      robotMeta: { executors: { O: 'N' as const }, epoch: 2 },
      executorHands: { O: ['♦A'] },
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 8,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣2'],
      robotMeta: { executors: {}, epoch: 3 },
    });
    expect(state.executorHands).toEqual({});
  });

  it('4. redactProtocolPayload maskeert tokens en stript executorHands, hands, declarerHand en alertText zonder mutatie', () => {
    const raw = {
      v: 1,
      type: 'snapshot',
      token: 'tok_a',
      seatToken: 'tok_b',
      nested: {
        tdToken: 'tok_c',
        'X-Seat-Token': 'tok_d',
        alertText: 'Sterke ruiten',
      },
      executorHands: { O: ['♠A', '♥H'] },
      hands: { N: ['♣2'], O: ['♠A'], Z: ['♦3'], W: ['♥4'] },
      declarerHand: ['♣2', '♣3'],
      alertText: '15-17 SA',
      hand: ['♠K'],
    };

    const redacted = redactProtocolPayload(raw) as Record<string, unknown>;
    expect(redacted.token).toBe('[redacted]');
    expect(redacted.seatToken).toBe('[redacted]');
    expect((redacted.nested as Record<string, unknown>).tdToken).toBe('[redacted]');
    expect((redacted.nested as Record<string, unknown>)['X-Seat-Token']).toBe('[redacted]');
    expect('executorHands' in redacted).toBe(false);
    expect('hands' in redacted).toBe(false);
    expect('declarerHand' in redacted).toBe(false);
    expect('alertText' in redacted).toBe(false);
    expect('alertText' in (redacted.nested as Record<string, unknown>)).toBe(false);
    expect(redacted.hand).toEqual(['♠K']);

    // Origineel object blijft ongewijzigd
    expect(raw.token).toBe('tok_a');
    expect(raw.executorHands).toEqual({ O: ['♠A', '♥H'] });
    expect(raw.alertText).toBe('15-17 SA');
  });

  it('5. respecteert 403 op POST /tables/:tableId/join en ondersteunt optionele X-Seat-Token op robot-routes', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: false, error: 'TOURNAMENT_TABLE_FORBIDDEN', message: 'Toernooitafel' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, seat: 'W', isRobot: true, name: 'Bot W', robotMeta: { executors: { W: 'N' }, epoch: 1 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, seat: 'W', isRobot: false, robotMeta: { executors: {}, epoch: 2 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const joinRes = await joinCasualTable(
      TABLE_ID,
      { name: 'Speler' },
      { workerUrl: WORKER, fetchImpl: fetchMock }
    );
    expect(joinRes.ok).toBe(false);
    if (!joinRes.ok) {
      expect(joinRes.status).toBe(403);
      expect(joinRes.errorCode).toBe('TOURNAMENT_TABLE_FORBIDDEN');
    }

    await addCasualSeatRobot(TABLE_ID, 'W', 'Bot W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_441',
      fetchImpl: fetchMock,
    });
    const postHeaders = fetchMock.mock.calls[1][1]?.headers as Record<string, string>;
    expect(postHeaders['X-Seat-Token']).toBe('tok_seat_N_441');

    await removeCasualSeatRobot(TABLE_ID, 'W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_441',
      fetchImpl: fetchMock,
    });
    const deleteHeaders = fetchMock.mock.calls[2][1]?.headers as Record<string, string>;
    expect(deleteHeaders['X-Seat-Token']).toBe('tok_seat_N_441');

    // CasualTableModal importeert en rendert zonder fouten
    const modalHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <CasualTableModal
          isOpen={false}
          initialWorkerUrl={WORKER}
          onClose={() => {}}
          onEnterLiveTable={() => {}}
        />
      </I18nProvider>
    );
    expect(modalHtml).toBe('');
  });
});
