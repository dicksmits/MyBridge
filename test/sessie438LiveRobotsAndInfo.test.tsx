import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  addCasualSeatRobot,
  fetchLiveTableInfo,
  removeCasualSeatRobot,
} from '../src/network/casualTableClient';
import {
  applyLiveServerMessage,
  applyLiveTableInfo,
  applyRobotSeatUpdate,
  canPlayExecutorHandCards,
  createInitialLiveTableState,
  getActingSeatForTurn,
  getActiveExecutorHand,
  isActingAsRobotExecutor,
  type LiveTableState,
} from '../src/network/liveTableState';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

const WORKER = 'https://tables.example.workers.dev';
const TABLE_ID = 'table-438';

afterEach(() => {
  vi.restoreAllMocks();
  stelActieveTaalIn('nl');
});

describe('Sessie 438 — Table info, seat bots en robot-executor actingSeat', () => {
  it('1. haalt GET /tables/:tableId/info op en normaliseert zowel SeatInfo[] als record-vorm incl. robotMeta', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_ID,
            boardNo: 1,
            phase: 'WAITING_FOR_PLAYERS',
            seats: [
              { seat: 'N', connected: true, name: 'Dick', isRobot: false },
              { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
              { seat: 'Z', connected: false, isRobot: false },
              { seat: 'W', connected: false, isRobot: false },
            ],
            robotMeta: { executors: { O: 'N' }, epoch: 2 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            tableId: TABLE_ID,
            boardNo: 1,
            phase: 'BIDDING',
            seats: {
              N: { name: 'Dick', isRobot: false, occupied: true },
              O: { name: 'Bot O', isRobot: true, occupied: true },
              Z: { isRobot: false, occupied: false },
              W: { isRobot: false, occupied: false },
            },
            robotMeta: { executors: { O: 'N' }, epoch: 3 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const resArray = await fetchLiveTableInfo(TABLE_ID, { workerUrl: WORKER });
    expect(resArray.ok).toBe(true);
    if (!resArray.ok) return;
    expect(fetchMock.mock.calls[0][0]).toBe(`${WORKER}/tables/${TABLE_ID}/info`);
    expect(resArray.info.seats.find((s) => s.seat === 'N')?.name).toBe('Dick');
    expect(resArray.info.seats.find((s) => s.seat === 'O')?.isRobot).toBe(true);
    expect(resArray.info.robotMeta).toEqual({ executors: { O: 'N' }, epoch: 2 });

    const resMap = await fetchLiveTableInfo(TABLE_ID, { workerUrl: WORKER });
    expect(resMap.ok).toBe(true);
    if (!resMap.ok) return;
    expect(resMap.info.seats.find((s) => s.seat === 'N')?.connected).toBe(true);
    expect(resMap.info.seats.find((s) => s.seat === 'Z')?.connected).toBe(false);
    expect(resMap.info.robotMeta?.epoch).toBe(3);

    const nextState = applyLiveTableInfo(createInitialLiveTableState(TABLE_ID), resMap.info);
    expect(nextState.phase).toBe('BIDDING');
    expect(nextState.boardNo).toBe(1);
    expect(nextState.robotMeta).toEqual({ executors: { O: 'N' }, epoch: 3 });
  });

  it('2. plaatst en verwijdert bots via POST/DELETE /tables/:tableId/seats/:seat/robot en handelt 409 SEAT_OCCUPIED af', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            seat: 'W',
            isRobot: true,
            name: 'Bot W',
            boardNo: 1,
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
            boardNo: 1,
            robotMeta: { executors: {}, epoch: 2 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'SEAT_OCCUPIED' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const addRes = await addCasualSeatRobot(TABLE_ID, 'W', 'Bot W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_438',
    });
    expect(addRes.ok).toBe(true);
    if (!addRes.ok) return;
    expect(fetchMock.mock.calls[0][0]).toBe(`${WORKER}/tables/${TABLE_ID}/seats/W/robot`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok_seat_N_438'
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ name: 'Bot W' });

    let state = applyRobotSeatUpdate(createInitialLiveTableState(TABLE_ID), addRes.update);
    expect(state.seats.find((s) => s.seat === 'W')).toMatchObject({
      seat: 'W',
      isRobot: true,
      name: 'Bot W',
    });
    expect(state.robotMeta).toEqual({ executors: { W: 'N' }, epoch: 1 });

    const delRes = await removeCasualSeatRobot(TABLE_ID, 'W', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_438',
    });
    expect(delRes.ok).toBe(true);
    if (!delRes.ok) return;
    expect(fetchMock.mock.calls[1][0]).toBe(`${WORKER}/tables/${TABLE_ID}/seats/W/robot`);
    expect(fetchMock.mock.calls[1][1]?.method).toBe('DELETE');
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok_seat_N_438'
    );

    state = applyRobotSeatUpdate(state, delRes.update);
    const seatW = state.seats.find((s) => s.seat === 'W');
    expect(seatW?.isRobot).toBe(false);
    expect(seatW?.name).toBeUndefined();
    expect(seatW?.connected).toBe(false);
    expect(state.robotMeta).toEqual({ executors: {}, epoch: 2 });

    const conflict = await addCasualSeatRobot(TABLE_ID, 'N', 'Bot N', {
      workerUrl: WORKER,
      seatToken: 'tok_seat_N_438',
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.status).toBe(409);
      expect(conflict.errorCode).toBe('SEAT_OCCUPIED');
    }
  });

  it('3. past snapshot.seats + robotMeta toe en maakt stoel weer vrij bij seat_changed met isRobot:false zonder name', () => {
    let state = createInitialLiveTableState(TABLE_ID);
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: null,
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, isRobot: false },
        { seat: 'Z', connected: false, isRobot: false },
        { seat: 'W', connected: true, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { W: 'N' }, epoch: 1 },
    });

    expect(state.seats.find((s) => s.seat === 'W')?.name).toBe('Bot W');
    expect(state.robotMeta).toEqual({ executors: { W: 'N' }, epoch: 1 });

    // seat_changed met isRobot:false en zonder name maakt stoel W weer volledig vrij
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'seat_changed',
      payload: {
        seat: 'W',
        isRobot: false,
        robotMeta: { executors: {}, epoch: 2 },
      },
    });
    const seatW = state.seats.find((s) => s.seat === 'W');
    expect(seatW?.isRobot).toBe(false);
    expect(seatW?.name).toBeUndefined();
    expect(seatW?.connected).toBe(false);
    expect(state.robotMeta).toEqual({ executors: {}, epoch: 2 });
  });

  it('4. bepaalt actingSeat via robotMeta.executors[turn] === eigenStoel en stuurt actingSeat mee in WS-commando’s', () => {
    const state = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N' as const,
      phase: 'BIDDING' as const,
      turn: 'W' as const,
      robotMeta: { executors: { W: 'N' as const }, epoch: 1 },
    };
    expect(getActingSeatForTurn(state)).toBe('W');
    expect(isActingAsRobotExecutor(state)).toBe(true);

    // Eigen beurt -> geen robot-executor-modus
    const ownTurnState = { ...state, turn: 'N' as const };
    expect(getActingSeatForTurn(ownTurnState)).toBe('N');
    expect(isActingAsRobotExecutor(ownTurnState)).toBe(false);

    // Andermans robot -> niet mogen handelen
    const otherRobotState = {
      ...state,
      robotMeta: { executors: { W: 'Z' as const }, epoch: 1 },
    };
    expect(getActingSeatForTurn(otherRobotState)).toBeNull();
    expect(isActingAsRobotExecutor(otherRobotState)).toBe(false);

    // RemoteTableTransport stuurt actingSeat mee indien opgegeven
    const transport = new RemoteTableTransport({
      onWelcome: () => {},
      onSnapshot: () => {},
      onEvent: () => {},
      onError: () => {},
      onConnectionChange: () => {},
    });
    const sent: Array<Record<string, unknown>> = [];
    vi.spyOn(
      transport as unknown as { send: (msg: Record<string, unknown>) => void },
      'send'
    ).mockImplementation((msg) => {
      sent.push(msg);
    });

    transport.sendBid('1♠', false, 'r1', undefined, 'W');
    transport.sendPlay('♠A', 'r2', 'W');
    transport.sendBid('Pas', false, 'r3');
    expect(sent[0]).toMatchObject({ type: 'bid', call: '1♠', actingSeat: 'W' });
    expect(sent[1]).toMatchObject({ type: 'play', card: '♠A', actingSeat: 'W' });
    expect('actingSeat' in sent[2]).toBe(false);
  });

  it('5. toont Bot plaatsen / verwijderen op casual LiveBridgeTable en acting-robot indicator tijdens bieden', () => {
    const casualState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N' as const,
      phase: 'BIDDING' as const,
      dealer: 'N' as const,
      turn: 'O' as const,
      seats: [
        { seat: 'N' as const, connected: true, name: 'Dick', isRobot: false },
        { seat: 'O' as const, connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z' as const, connected: false, isRobot: false },
        { seat: 'W' as const, connected: false, isRobot: false },
      ],
      robotMeta: { executors: { O: 'N' as const }, epoch: 1 },
    };

    const casualHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={casualState}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(casualHtml).toContain('data-testid="live-seat-add-bot-W"');
    expect(casualHtml).toContain('data-testid="live-seat-remove-bot-O"');
    expect(casualHtml).not.toContain('data-testid="live-seat-add-bot-N"');
    expect(casualHtml).toContain('data-testid="live-acting-robot-indicator"');

    // Toernooitafel toont geen casual bot-knoppen
    const tourHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&tournament=tour-1&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={casualState}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(tourHtml).not.toContain('data-testid="live-seat-add-bot-W"');
    expect(tourHtml).not.toContain('data-testid="live-seat-remove-bot-O"');

    // NL/EN/FR parity voor nieuwe liveTable-keys + geen admin header
    const requiredKeys = [
      'botPlaatsenKnop',
      'botVerwijderenKnop',
      'botActieFoutBezet',
      'botActieFoutAlgemeen',
      'namensRobotLabel',
    ] as const;
    for (const key of requiredKeys) {
      expect(nlVertalingen.liveTable[key]).toBeTruthy();
      expect(enVertalingen.liveTable?.[key]).toBeTruthy();
      expect(frVertalingen.liveTable?.[key]).toBeTruthy();
    }
    const clientSrc = readFileSync('src/network/casualTableClient.ts', 'utf8');
    expect(clientSrc).not.toMatch(/ADMIN_KEY|X-Admin-Key/i);
  });

  it('6. bewaart snapshot.executorHands, wist bij WAITING_FOR_PLAYERS/board_started en werkt card_played bij', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N',
    };

    // In WAITING_FOR_PLAYERS wordt executorHands nooit bewaard of gebruikt
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: null,
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N' }, epoch: 1 },
      executorHands: { O: ['♠A', '♥H'] },
    });
    expect(state.executorHands).toEqual({});
    expect(getActiveExecutorHand(state)).toBeNull();
    expect(canPlayExecutorHandCards(state)).toBe(false);

    // Tijdens BIDDING met robot O aan zet en isRobot===true
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'snapshot',
      boardNo: 1,
      phase: 'BIDDING',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣A'],
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N' }, epoch: 1 },
      executorHands: { O: ['♠A', '♥H'] },
    });
    expect(getActiveExecutorHand(state)).toEqual({ seat: 'O', cards: ['♠A', '♥H'] });
    expect(canPlayExecutorHandCards(state)).toBe(false);

    // Tijdens PLAYING mag executor de robotkaart spelen
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'Z',
      dummySeat: 'N',
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣A'],
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N' }, epoch: 1 },
      executorHands: { O: ['♠A', '♥H'] },
    });
    expect(canPlayExecutorHandCards(state)).toBe(true);

    // Gespeelde kaart verdwijnt ook uit executorHands
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'O', card: '♠A', nextTurn: 'Z' },
    });
    expect(state.executorHands?.O).toEqual(['♥H']);
    expect(getActiveExecutorHand(state)).toBeNull();
    expect(canPlayExecutorHandCards(state)).toBe(false);

    // Als de stoel geen robot is (isRobot: false), wordt executorHand niet geactiveerd
    const nonRobotTurn = {
      ...state,
      turn: 'O' as const,
      seats: state.seats.map((s) => (s.seat === 'O' ? { ...s, isRobot: false } : s)),
    };
    expect(getActiveExecutorHand(nonRobotTurn)).toBeNull();
    expect(canPlayExecutorHandCards(nonRobotTurn)).toBe(false);

    // Nieuw bord wist oude executorHands
    const nextBoard = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 2, dealer: 'O', turn: 'O', phase: 'BIDDING' },
    });
    expect(nextBoard.executorHands).toEqual({});
  });

  it('7. verbergt robothand (executorHands) in LiveBridgeTable tijdens BIDDING, PLAYING en WAITING_FOR_PLAYERS (Sessie 439)', () => {
    const baseState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N' as const,
      dealer: 'N' as const,
      turn: 'O' as const,
      hand: ['♣A'],
      seats: [
        { seat: 'N' as const, connected: true, name: 'Dick', isRobot: false },
        { seat: 'O' as const, connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z' as const, connected: true, name: 'Bob', isRobot: false },
        { seat: 'W' as const, connected: false, isRobot: false },
      ],
      robotMeta: { executors: { O: 'N' as const }, epoch: 1 },
      executorHands: { O: ['♠A', '♥H'] },
    };

    const biddingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={{ ...baseState, phase: 'BIDDING' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(biddingHtml).not.toContain('data-testid="live-executor-hand"');
    expect(biddingHtml).not.toContain('data-testid="live-executor-card-♠A"');
    expect(biddingHtml).not.toContain('data-testid="live-executor-card-♥H"');

    const playingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={{ ...baseState, phase: 'PLAYING' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(playingHtml).not.toContain('data-testid="live-executor-hand"');
    expect(playingHtml).not.toContain('data-testid="live-executor-card-♠A"');
    expect(playingHtml).toMatch(/data-testid="live-own-card-♣A"[^>]*disabled=""/);

    const waitingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={{ ...baseState, phase: 'WAITING_FOR_PLAYERS' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(waitingHtml).not.toContain('data-testid="live-executor-hand"');
  });

  it('8. activeert biedbox na bid_made nextTurn=O en laat verouderde /info response WS-state/robotMeta niet overschrijven', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N',
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'snapshot',
      boardNo: 1,
      phase: 'BIDDING',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: 'N',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♣A'],
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
        { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
      ],
      robotMeta: { executors: { O: 'N', W: 'Z' }, epoch: 2 },
      executorHands: { O: ['♠A', '♥H'] },
    });

    // Late HTTP GET /tables/:id/info mag nieuwere WS-snapshot en hogere robotMeta.epoch niet terugdraaien
    state = applyLiveTableInfo(state, {
      tableId: TABLE_ID,
      boardNo: 1,
      phase: 'WAITING_FOR_PLAYERS',
      seats: [
        { seat: 'N', connected: true, name: 'Dick', isRobot: false },
        { seat: 'O', connected: false, isRobot: false },
        { seat: 'Z', connected: false, isRobot: false },
        { seat: 'W', connected: false, isRobot: false },
      ],
      robotMeta: { executors: {}, epoch: 0 },
    });
    expect(state.phase).toBe('BIDDING');
    expect(state.seats.find((s) => s.seat === 'O')?.isRobot).toBe(true);
    expect(state.robotMeta).toEqual({ executors: { O: 'N', W: 'Z' }, epoch: 2 });

    // Event bid_made zet turn via payload.nextTurn naar O -> N handelt namens O
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'N', call: '1♥', nextTurn: 'O' },
    });
    expect(state.turn).toBe('O');
    expect(getActingSeatForTurn(state)).toBe('O');
    expect(isActingAsRobotExecutor(state)).toBe(true);

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlSearch=""
          initialUrlHash={`#server=${encodeURIComponent(WORKER)}&table=${TABLE_ID}&token=tok_N&role=N&name=Dick`}
          initialState={state}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-acting-robot-indicator"');
    expect(html).not.toMatch(/data-testid="live-bid-1♠"[^>]*disabled=""/);
    expect(html).not.toMatch(/data-testid="live-bid-Pas"[^>]*disabled=""/);
  });
});
