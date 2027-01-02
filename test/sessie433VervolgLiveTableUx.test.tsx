import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  applyLiveServerMessage,
  canRespondToClaim,
  canSubmitClaim,
  createInitialLiveTableState,
  findLiveAutoSingletonCard,
  formatLiveScoreValue,
  getClaimOpponents,
  getLiveBoardScore,
  getRemainingTricks,
  parseLiveBoardResult,
  shouldShowDeclarerHandToDummy,
  shouldShowDummyPanel,
  type LiveTableState,
} from '../src/network/liveTableState';
import type { BoardResultPayload, Vulnerability } from '../src/network/protocol';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: FakeWebSocket[] = [];
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number; reason?: string }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code = 1000, reason = '') {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }
}

describe('Vervolg 433 — Gebruiksgemak live speeltafel (dummy, slagpauze, singleton, alert, claim)', () => {
  const originalWs = globalThis.WebSocket;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    FakeWebSocket.instances = [];
    (globalThis as unknown as { WebSocket: typeof FakeWebSocket }).WebSocket = FakeWebSocket;
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = originalWs;
  });

  it('1. dummy ziet alleen eigen hand (geen dubbele dummyhand) en mag de leider-hand zien; tegenstanders nooit', () => {
    const baseState = {
      ...createInitialLiveTableState('T1'),
      boardNo: 1,
      phase: 'PLAYING' as const,
      dealer: 'N' as const,
      declarer: 'N' as const,
      dummySeat: 'Z' as const,
      turn: 'O' as const,
      hand: ['♥A', '♥2'],
      dummy: ['♥A', '♥2'],
      declarerHand: ['♠A', '♠K'],
    };

    const dummyViewState = { ...baseState, role: 'Z' as const };
    const eastViewState = { ...baseState, role: 'O' as const, hand: ['♣5', '♦4'] };
    const northViewState = { ...baseState, role: 'N' as const, hand: ['♠A', '♠K'] };

    expect(shouldShowDummyPanel(dummyViewState)).toBe(false);
    expect(shouldShowDummyPanel(eastViewState)).toBe(true);
    expect(shouldShowDummyPanel(northViewState)).toBe(true);

    expect(shouldShowDeclarerHandToDummy(dummyViewState)).toBe(true);
    expect(shouldShowDeclarerHandToDummy(eastViewState)).toBe(false);
    expect(shouldShowDeclarerHandToDummy(northViewState)).toBe(false);

    const dummyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={dummyViewState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(dummyHtml).toContain('data-testid="live-own-hand"');
    expect(dummyHtml).not.toContain('data-testid="live-dummy-hand"');
    expect(dummyHtml).toContain('data-testid="live-declarer-hand"');
    expect(dummyHtml).toContain('data-testid="live-declarer-card-♠A"');

    const eastHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={eastViewState} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(eastHtml).toContain('data-testid="live-dummy-hand"');
    expect(eastHtml).not.toContain('data-testid="live-declarer-hand"');
    expect(eastHtml).not.toContain('data-testid="live-declarer-card-♠A"');
  });

  it('2. bewaart voltooide slag op trick_won met winnaar voor tijdelijke weergave met gouden rand', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState('T1'),
      role: 'Z',
      phase: 'PLAYING',
      boardNo: 1,
      trick: [
        { seat: 'W' as const, card: '♠2' },
        { seat: 'N' as const, card: '♠A' },
        { seat: 'O' as const, card: '♠5' },
        { seat: 'Z' as const, card: '♠9' },
      ],
      lastSeq: 4,
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'trick_won',
      payload: { winner: 'N', tricksWon: { NS: 1, EW: 0 }, nextTurn: 'N' },
    });

    expect(state.trick).toEqual([]);
    expect(state.completedTrick).toEqual([
      { seat: 'W', card: '♠2' },
      { seat: 'N', card: '♠A' },
      { seat: 'O', card: '♠5' },
      { seat: 'Z', card: '♠9' },
    ]);
    expect(state.completedTrickWinner).toBe('N');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(html).toMatch(/data-testid="live-trick-slot-N"[^>]*data-is-trick-winner="true"/);
    expect(html).toMatch(/data-testid="live-trick-slot-W"[^>]*data-is-trick-winner="false"/);
    expect(html).toContain('border-[#D4AF37]');

    // Volgende kaart wist de vastgehouden voltooide slag
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 6,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'N', card: '♥4', nextTurn: 'O' },
    });
    expect(state.completedTrick).toBeNull();
    expect(state.completedTrickWinner).toBeNull();
  });

  it('3. auto-speelt een gedwongen singleton alleen bij kleur bekennen en toont vinkje', () => {
    const base = {
      ...createInitialLiveTableState('T1'),
      role: 'Z' as const,
      phase: 'PLAYING' as const,
      boardNo: 1,
      declarer: 'Z' as const,
      dummySeat: 'N' as const,
      turn: 'Z' as const,
      hand: ['♠K', '♥2', '♥5'],
      dummy: ['♠4', '♦A', '♦9'],
      trick: [{ seat: 'O' as const, card: '♠3' }],
    };

    expect(findLiveAutoSingletonCard(base, true)).toEqual({ card: '♠K', source: 'own' });
    expect(findLiveAutoSingletonCard(base, false)).toBeNull();
    // Niet bij uitkomst (lege slag)
    expect(findLiveAutoSingletonCard({ ...base, trick: [] }, true)).toBeNull();
    // Niet bij renonce
    expect(
      findLiveAutoSingletonCard({ ...base, trick: [{ seat: 'O', card: '♣3' }] }, true)
    ).toBeNull();
    // Niet bij meerdere kaarten in gevraagde kleur
    expect(
      findLiveAutoSingletonCard({ ...base, trick: [{ seat: 'O', card: '♥3' }] }, true)
    ).toBeNull();
    // Wel voor dummy wanneer leider aan zet is via dummy
    expect(
      findLiveAutoSingletonCard({ ...base, turn: 'N' }, true)
    ).toEqual({ card: '♠4', source: 'dummy' });

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={base} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-auto-singleton-checkbox"');
  });

  it('4. alert-vinkje met verplichte uitleg: verstuurt alertText en toont uitleg alleen aan tegenstanders (niet aan partner)', () => {
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport.connect({
      url: 'https://tables.example.com',
      tableId: 'T1',
      token: 'tok',
      clientName: 'Noord',
    });
    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();
    transport.sendBid('2♣', true, 'req-1', 'Multi / sterk');
    transport.sendBid('Pas', false, 'req-2');

    expect(JSON.parse(ws.sent[1])).toEqual({
      v: 1,
      type: 'bid',
      call: '2♣',
      alert: true,
      alertText: 'Multi / sterk',
      reqId: 'req-1',
    });
    expect(JSON.parse(ws.sent[2])).toEqual({
      v: 1,
      type: 'bid',
      call: 'Pas',
      alert: false,
      reqId: 'req-2',
    });

    let state: LiveTableState = {
      ...createInitialLiveTableState('T1'),
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'N', call: '2♣', alert: true, alertText: 'Multi / sterk', nextTurn: 'O' },
    });
    expect(state.auction[0]).toEqual({
      seat: 'N',
      call: '2♣',
      alert: true,
      alertText: 'Multi / sterk',
    });

    // Tegenstander (Oost) ziet uitleg als tooltip én bericht
    const oppHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...state, role: 'O' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(oppHtml).toContain('data-testid="live-bid-alert-text"');
    expect(oppHtml).toContain('data-testid="live-opponent-alert-banner"');
    expect(oppHtml).toContain('Multi / sterk');

    // Partner (Zuid) mag de alert-uitleg van Noord niet zien
    const partnerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...state, role: 'Z' }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(partnerHtml).not.toContain('Multi / sterk');
    expect(partnerHtml).not.toContain('data-testid="live-opponent-alert-banner"');
  });

  it('5. claim-flow met uitleg en accepteer/weiger door beide tegenstanders', () => {
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport.connect({
      url: 'https://tables.example.com',
      tableId: 'T1',
      token: 'tok',
      clientName: 'Zuid',
    });
    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();
    transport.sendClaim?.(3, 'Rest is hoog met troeven', 'req-c1');
    transport.sendClaimResponse?.(true, 'req-c2');

    expect(JSON.parse(ws.sent[1])).toEqual({
      v: 1,
      type: 'claim',
      tricks: 3,
      explanation: 'Rest is hoog met troeven',
      reqId: 'req-c1',
    });
    expect(JSON.parse(ws.sent[2])).toEqual({
      v: 1,
      type: 'claim_response',
      accept: true,
      reqId: 'req-c2',
    });

    let state: LiveTableState = {
      ...createInitialLiveTableState('T1'),
      role: 'O',
      phase: 'PLAYING',
      boardNo: 2,
      declarer: 'Z' as const,
      dummySeat: 'N' as const,
      turn: 'Z' as const,
      tricksWon: { NS: 6, EW: 4 },
      hand: ['♠2', '♥3', '♦4'],
    };

    expect(getRemainingTricks(state)).toBe(3);
    expect(getClaimOpponents('Z')).toEqual(['O', 'W']);
    expect(canSubmitClaim({ ...state, role: 'Z' })).toBe(true);
    expect(canSubmitClaim({ ...state, role: 'N' })).toBe(false); // dummy

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'claim_proposed',
      payload: {
        claimId: 'cl-1',
        by: 'Z',
        tricks: 3,
        explanation: 'Rest is hoog met troeven',
      },
    });
    expect(state.pendingClaim).toEqual({
      claimId: 'cl-1',
      by: 'Z',
      tricks: 3,
      reason: 'Rest is hoog met troeven',
      responses: {},
    });
    expect(canRespondToClaim(state)).toBe(true);
    expect(canRespondToClaim({ ...state, role: 'Z' })).toBe(false);
    expect(canRespondToClaim({ ...state, role: 'N' })).toBe(false);

    const oppHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(oppHtml).toContain('data-testid="live-claim-btn"');
    expect(oppHtml).toContain('data-testid="live-claim-banner"');
    expect(oppHtml).toContain('Rest is hoog met troeven');
    expect(oppHtml).toContain('data-testid="live-claim-accept-btn"');
    expect(oppHtml).toContain('data-testid="live-claim-reject-btn"');
    expect(oppHtml).toContain('data-testid="live-claim-status-O"');
    expect(oppHtml).toContain('data-testid="live-claim-status-W"');

    // Eerste tegenstander accepteert
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'claim_response',
      payload: { claimId: 'cl-1', seat: 'O', accept: true },
    });
    expect(state.pendingClaim?.responses).toEqual({ O: 'accept' });
    expect(canRespondToClaim(state)).toBe(false);
    expect(canRespondToClaim({ ...state, role: 'W' })).toBe(true);

    // Afgehandeld -> claim verdwijnt
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'claim_resolved',
      payload: { claimId: 'cl-1', accepted: true, tricksWon: { NS: 9, EW: 4 } },
    });
    expect(state.pendingClaim).toBeNull();
    expect(state.tricksWon).toEqual({ NS: 9, EW: 4 });
  });

  it('6. biedt volledige NL/EN/FR vertaalpariteit voor alle liveTable-sleutels', () => {
    const nlKeys = Object.keys(nlVertalingen.liveTable).sort();
    expect(Object.keys(enVertalingen.liveTable ?? {}).sort()).toEqual(nlKeys);
    expect(Object.keys(frVertalingen.liveTable ?? {}).sort()).toEqual(nlKeys);
  });

  it('7. toont de server-score naast het aantal slagen in het midden van de tafel en bij bord klaar', () => {
    expect(formatLiveScoreValue(400)).toBe('+400');
    expect(formatLiveScoreValue(-100)).toBe('-100');
    expect(formatLiveScoreValue(0)).toBe('0');
    expect(formatLiveScoreValue(' +620 ')).toBe('+620');
    expect(formatLiveScoreValue(undefined)).toBeNull();

    const baseFinished: LiveTableState = {
      ...createInitialLiveTableState('T1'),
      role: 'Z',
      phase: 'BOARD_FINISHED',
      boardNo: 1,
      tricksWon: { NS: 9, EW: 4 },
      lastBoardResult: { tricksWon: { NS: 9, EW: 4 }, score: 400 },
    };

    expect(getLiveBoardScore(baseFinished)).toEqual({ value: '+400' });
    expect(
      getLiveBoardScore({
        ...baseFinished,
        lastBoardResult: { scoreNS: -100 },
      })
    ).toEqual({ value: '-100', side: 'NS' });
    expect(
      getLiveBoardScore({
        ...baseFinished,
        lastBoardResult: { scoreEW: 420 },
      })
    ).toEqual({ value: '+420', side: 'EW' });
    expect(
      getLiveBoardScore({
        ...baseFinished,
        lastBoardResult: null,
      })
    ).toBeNull();

    const htmlWithScore = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={baseFinished} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(htmlWithScore).toContain('data-testid="live-tricks-counter"');
    expect(htmlWithScore).toContain('data-testid="live-center-score"');
    expect(htmlWithScore).toContain('Score: +400');
    expect(htmlWithScore).toContain('data-testid="live-board-finished-score"');

    const htmlWithoutScore = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...baseFinished, lastBoardResult: null }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(htmlWithoutScore).toContain('data-testid="live-center-score"');
    expect(htmlWithoutScore).toContain('Score: —');
  });

  it('8. verwerkt snapshot.vulnerable en board_started/board_finished kwetsbaarheid zonder lekkage naar volgend bord', () => {
    let state: LiveTableState = createInitialLiveTableState('T1');
    const vulnNs: Vulnerability = 'NS';

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 2,
      phase: 'BIDDING',
      dealer: 'O',
      declarer: null,
      dummySeat: null,
      turn: 'O',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠A'],
      vulnerable: vulnNs,
    });
    expect(state.vulnerable).toBe('NS');

    const nlHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(nlHtml).toContain('data-testid="live-vulnerability-badge"');
    expect(nlHtml).toContain('Kwetsbaar: NZ');

    const enHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(enHtml).toContain('Vulnerable: NS');

    const frHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(frHtml).toContain('Vulnérabilité: NS');

    // Nieuw bord zonder vulnerable reset naar null
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 3, dealer: 'Z', nextTurn: 'Z', phase: 'BIDDING' },
    });
    expect(state.vulnerable).toBeNull();

    // board_started mét vulnerable zet het direct
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 4, dealer: 'W', nextTurn: 'W', phase: 'BIDDING', vulnerable: 'both' },
    });
    expect(state.vulnerable).toBe('both');
  });

  it('9. parseert BoardResultPayload (contract, declarer, doubled, vulnerable, scoreNS, source) en toont dit bij bord klaar', () => {
    const payload: BoardResultPayload = {
      boardNo: 5,
      contract: '4♠',
      declarer: 'Z',
      doubled: 'X',
      tricksWon: { NS: 10, EW: 3 },
      vulnerable: 'EW',
      scoreNS: 590,
      source: 'claim',
    };

    expect(parseLiveBoardResult(payload as unknown as Record<string, unknown>)).toEqual(payload);
    expect(parseLiveBoardResult(null)).toBeNull();
    expect(parseLiveBoardResult({})).toBeNull();

    let state: LiveTableState = {
      ...createInitialLiveTableState('T1'),
      role: 'Z',
      boardNo: 5,
      phase: 'PLAYING',
      lastSeq: 10,
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 11,
      type: 'event',
      eventType: 'board_finished',
      payload: payload as unknown as Record<string, unknown>,
    });

    expect(state.phase).toBe('BOARD_FINISHED');
    expect(state.vulnerable).toBe('EW');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-board-finished-contract"');
    expect(html).toContain('4♠ X');
    expect(html).toContain('data-testid="live-board-finished-vulnerability"');
    expect(html).toContain('Kwetsbaar: OW');
    expect(html).toContain('data-testid="live-board-finished-source"');
    expect(html).toContain('Claim');
    expect(html).toContain('Score: NZ +590');

    // Rondpas (contract: null)
    const passOutPayload: BoardResultPayload = {
      boardNo: 6,
      contract: null,
      declarer: null,
      tricksWon: { NS: 0, EW: 0 },
      vulnerable: 'none',
      scoreNS: 0,
      source: 'tricks',
    };
    const passOutHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...state,
            boardNo: 6,
            vulnerable: 'none',
            lastBoardResult: passOutPayload as unknown as Record<string, unknown>,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(passOutHtml).toContain('Rondpas');
    expect(passOutHtml).toContain('Kwetsbaar: Geen');
    expect(passOutHtml).not.toContain('data-testid="live-board-finished-source"');
  });
});
