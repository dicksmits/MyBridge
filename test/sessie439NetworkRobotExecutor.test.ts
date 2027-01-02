import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyLiveServerMessage,
  canPlayOwnHandCards,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import {
  buildRobotActionKey,
  computeNetworkRobotBid,
  computeNetworkRobotPlay,
  formatEngineBodToNetworkCall,
  parseNetworkCallToEngineBod,
  parseNetworkCardToEngineKaart,
  resolveNetworkRobotTurn,
  NETWORK_ROBOT_DELAY_MS,
} from '../src/network/networkRobotExecutor';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang } from '../src/types/cards';

const TABLE_ID = 'table-439';

function createBaseRobotState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  return {
    ...createInitialLiveTableState(TABLE_ID),
    role: 'N',
    boardNo: 1,
    phase: 'BIDDING',
    dealer: 'N',
    turn: 'O',
    vulnerable: 'none',
    auction: [{ seat: 'N', call: 'Pas' }],
    trick: [],
    tricksWon: { NS: 0, EW: 0 },
    seats: [
      { seat: 'N', connected: true, name: 'Dick', isRobot: false },
      { seat: 'O', connected: false, name: 'Bot O', isRobot: true },
      { seat: 'Z', connected: true, name: 'Bob', isRobot: false },
      { seat: 'W', connected: false, name: 'Bot W', isRobot: true },
    ],
    robotMeta: { executors: { O: 'N', W: 'Z' }, epoch: 1 },
    executorHands: {
      O: [
        '♠A', '♠H', '♠4', '♠3',
        '♥A', '♥V', '♥8', '♥2',
        '♦H', '♦9', '♦3',
        '♣6', '♣2',
      ],
    },
    ...overrides,
  };
}

describe('Sessie 439 — Automatische bot-executor op netwerktafels', () => {
  it('1. herkent wanneer de automatische robot-beurt mag triggeren en blokkeert ongeldige toestanden', () => {
    const biddingState = createBaseRobotState();
    const turn = resolveNetworkRobotTurn(biddingState);
    expect(turn).not.toBeNull();
    expect(turn?.robotSeat).toBe('O');
    expect(turn?.action).toBe('bid');
    expect(turn?.hand).toHaveLength(13);
    expect(turn?.actionKey).toBe('1:BIDDING:O:1:0:0');
    expect(buildRobotActionKey(biddingState)).toBe('1:BIDDING:O:1:0:0');
    expect(NETWORK_ROBOT_DELAY_MS).toBeGreaterThanOrEqual(500);
    expect(NETWORK_ROBOT_DELAY_MS).toBeLessThanOrEqual(700);

    // PAUSED of WAITING_FOR_PLAYERS blokkeert
    expect(resolveNetworkRobotTurn(createBaseRobotState({ phase: 'PAUSED' }))).toBeNull();
    expect(resolveNetworkRobotTurn(createBaseRobotState({ phase: 'WAITING_FOR_PLAYERS' }))).toBeNull();

    // Andermans robot (W wordt door Z bestuurd)
    expect(resolveNetworkRobotTurn(createBaseRobotState({ turn: 'W' }))).toBeNull();

    // Menselijke stoel (isRobot: false)
    expect(
      resolveNetworkRobotTurn(
        createBaseRobotState({
          seats: createBaseRobotState().seats.map((s) =>
            s.seat === 'O' ? { ...s, isRobot: false } : s
          ),
        })
      )
    ).toBeNull();

    // In PLAYING mag uit state.dummy gespeeld worden door de executor van bot-leider W (O staat niet in executors)
    const dummyPlayState = createBaseRobotState({
      phase: 'PLAYING',
      declarer: 'W',
      dummySeat: 'O',
      turn: 'O',
      robotMeta: { executors: { W: 'N' }, epoch: 1 },
      executorHands: {},
      dummy: ['♠H', '♥2'],
    });
    const dummyTurn = resolveNetworkRobotTurn(dummyPlayState);
    expect(dummyTurn).toEqual({
      robotSeat: 'O',
      action: 'play',
      hand: ['♠H', '♥2'],
      actionKey: '1:PLAYING:O:1:0:0',
    });
  });

  it('2. converteert netwerk-kaarten en -biedingen heen en weer zonder de originele kaartcode te verliezen', () => {
    expect(parseNetworkCardToEngineKaart('♠A')).toEqual({
      kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas },
      raw: '♠A',
    });
    expect(parseNetworkCardToEngineKaart('♥H')).toEqual({
      kaart: { kleur: Kleur.Harten, rang: Rang.Heer },
      raw: '♥H',
    });
    expect(parseNetworkCardToEngineKaart('♣V')).toEqual({
      kaart: { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      raw: '♣V',
    });
    expect(parseNetworkCardToEngineKaart('♦B')).toEqual({
      kaart: { kleur: Kleur.Ruiten, rang: Rang.Boer },
      raw: '♦B',
    });
    expect(parseNetworkCardToEngineKaart('ST')).toEqual({
      kaart: { kleur: Kleur.Schoppen, rang: Rang.Tien },
      raw: 'ST',
    });

    expect(parseNetworkCallToEngineBod('Pas', 'N')).toMatchObject({ type: BodType.Pas, speler: 'north' });
    expect(parseNetworkCallToEngineBod('Dbl', 'O')).toMatchObject({ type: BodType.Double, speler: 'east' });
    expect(parseNetworkCallToEngineBod('Rdbl', 'Z')).toMatchObject({ type: BodType.Redouble, speler: 'south' });
    expect(parseNetworkCallToEngineBod('1NT', 'W')).toMatchObject({
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
      isSansAtout: true,
    });

    expect(formatEngineBodToNetworkCall({ type: BodType.Pas })).toBe('Pas');
    expect(formatEngineBodToNetworkCall({ type: BodType.Double })).toBe('Dbl');
    expect(formatEngineBodToNetworkCall({ type: BodType.Redouble })).toBe('Rdbl');
    expect(
      formatEngineBodToNetworkCall({ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout })
    ).toBe('1SA');
    expect(
      formatEngineBodToNetworkCall({ type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen })
    ).toBe('4♠');
  });

  it('3. kiest een geldig bod via de echte biddingEngine voor een sterke openinghand', () => {
    const state = createBaseRobotState();
    const hand = state.executorHands?.O ?? [];
    const decision = computeNetworkRobotBid(state, 'O', hand);
    expect(decision.call).toBeTruthy();
    expect(decision.call).not.toBe('Pas');
    expect(/^[1-7][♣♦♥♠]|^[1-7]SA$/.test(decision.call)).toBe(true);
  });

  it('4. kiest een legale kaart via de echte playPipeline en bekent kleur (Law 44)', async () => {
    const state = createBaseRobotState({
      phase: 'PLAYING',
      declarer: 'O',
      dummySeat: 'W',
      auction: [
        { seat: 'N', call: 'Pas' },
        { seat: 'O', call: '1SA' },
        { seat: 'Z', call: 'Pas' },
        { seat: 'W', call: 'Pas' },
        { seat: 'N', call: 'Pas' },
      ],
      trick: [{ seat: 'N', card: '♥A' }],
      executorHands: {
        O: ['♠A', '♥3', '♥V', '♣2'],
      },
    });
    const chosen = await computeNetworkRobotPlay(state, 'O', ['♠A', '♥3', '♥V', '♣2']);
    expect(['♥3', '♥V']).toContain(chosen);
  });

  it('5. LiveBridgeTable koppelt de automatische executor-timer met guard en cleanup', () => {
    const src = readFileSync('src/network/LiveBridgeTable.tsx', 'utf8');
    expect(src).toContain('resolveNetworkRobotTurn');
    expect(src).toContain('computeNetworkRobotBid');
    expect(src).toContain('computeNetworkRobotPlay');
    expect(src).toContain('lastRobotActionKeyRef');
    expect(src).toContain('clearTimeout');
  });

  it('6. blokkeert bot O niet wanneer menselijke executor Z zelf dummy is (N leider, ♦10 uit, nextTurn O) en bewaart executorHands op snapshot zonder veld', async () => {
    let state = createBaseRobotState({
      role: 'Z',
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'N',
      auction: [
        { seat: 'N', call: '1SA' },
        { seat: 'O', call: 'Pas' },
        { seat: 'Z', call: 'Pas' },
        { seat: 'W', call: 'Pas' },
      ],
      hand: ['♠A', '♠5', '♥6', '♦7', '♣9'],
      dummy: ['♠A', '♠5', '♥6', '♦7', '♣9'],
      robotMeta: { executors: { O: 'Z', W: 'N' }, epoch: 2 },
      executorHands: {
        O: ['♠H', '♥A', '♦4', '♦9', '♣2'],
      },
      currentSeq: 10,
      lastSeq: 10,
    });

    // Tussentijdse snapshot op hetzelfde bord zonder executorHands mag executorHands.O niet wissen
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 11,
      type: 'snapshot',
      boardNo: 1,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'N',
      auction: state.auction,
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: state.hand,
      dummy: state.dummy ?? [],
    });
    expect(state.executorHands?.O).toEqual(['♠H', '♥A', '♦4', '♦9', '♣2']);

    // N komt uit met ♦10 -> nextTurn: O (bot waarvan dummy Z executor is)
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 12,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'N', card: '♦10', trickLen: 1, nextTurn: 'O', phase: 'PLAYING' },
    });

    // Dummy Z mag zelf geen eigen kaarten klikken, maar bot-executor voor O blijft actief
    expect(canPlayOwnHandCards(state)).toBe(false);
    const robotTurn = resolveNetworkRobotTurn(state);
    expect(robotTurn).not.toBeNull();
    expect(robotTurn?.robotSeat).toBe('O');
    expect(robotTurn?.action).toBe('play');
    expect(robotTurn?.hand).toEqual(['♠H', '♥A', '♦4', '♦9', '♣2']);

    const chosenWithDummy = await computeNetworkRobotPlay(state, 'O', robotTurn!.hand);
    expect(['♦4', '♦9']).toContain(chosenWithDummy);

    // Ook zonder zichtbare dummy-array moet computeNetworkRobotPlay een legale ruitenkaart kiezen
    const chosenWithoutDummy = await computeNetworkRobotPlay(
      { ...state, dummy: null },
      'O',
      robotTurn!.hand
    );
    expect(['♦4', '♦9']).toContain(chosenWithoutDummy);
  });

  it('7. onderscheidt slag 2 en slag 3 in actionKey (tricksWon) en speelt met ♦H/♦8 legaal bij op ♦9', async () => {
    const trick2 = createBaseRobotState({
      role: 'N',
      phase: 'PLAYING',
      declarer: 'N',
      dummySeat: 'Z',
      turn: 'O',
      auction: [
        { seat: 'N', call: '1SA' },
        { seat: 'O', call: 'Pas' },
        { seat: 'Z', call: 'Pas' },
        { seat: 'W', call: 'Pas' },
      ],
      trick: [{ seat: 'N', card: '♦7' }],
      tricksWon: { NS: 1, EW: 0 },
      robotMeta: { executors: { O: 'N', W: 'Z' }, epoch: 2 },
      executorHands: { O: ['♦H', '♦8', '♦5'] },
    });
    const trick3: LiveTableState = {
      ...trick2,
      trick: [{ seat: 'N', card: '♦9' }],
      tricksWon: { NS: 2, EW: 0 },
      executorHands: { O: ['♦H', '♦8'] },
    };

    expect(buildRobotActionKey(trick3)).not.toBe(buildRobotActionKey(trick2));

    const chosen = await computeNetworkRobotPlay(trick3, 'O', ['♦H', '♦8']);
    expect(['♦H', '♦8']).toContain(chosen);
  });
});
