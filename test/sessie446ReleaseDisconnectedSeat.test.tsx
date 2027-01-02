import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { releaseCasualSeat } from '../src/network/casualTableClient';
import {
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

const WORKER = 'https://tables.example.workers.dev';
const TABLE_ID = 't-446-casual';
const HASH_N = `#server=${WORKER}&table=${TABLE_ID}&token=tok-N-446&role=N`;
const HASH_SPEC = `#server=${WORKER}&table=${TABLE_ID}&token=tok-spec-446&role=spec`;

function buildCasualState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  return {
    ...createInitialLiveTableState(TABLE_ID),
    role: 'N',
    managedByTournament: false,
    phase: 'BIDDING',
    seats: [
      { seat: 'N', connected: true, isRobot: false, name: 'Noord' },
      { seat: 'O', connected: false, isRobot: false, name: 'Oost' },
      { seat: 'Z', connected: true, isRobot: false, name: 'Zuid' },
      { seat: 'W', connected: false, isRobot: true, name: 'Bot W' },
    ],
    ...overrides,
  };
}

describe('Sessie 446 — POST /tables/:tableId/seats/:seat/release', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. releaseCasualSeat roept POST /release aan met X-Seat-Token en verwerkt 200 OK + foutcodes', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            mode: 'replaced_by_bot',
            seat: 'O',
            isRobot: true,
            name: 'Bot O',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, error: 'SEAT_STILL_CONNECTED' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    const okRes = await releaseCasualSeat(TABLE_ID, 'O', 'tok-N-446', {
      workerUrl: WORKER,
      fetchImpl: fetchMock,
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.mode).toBe('replaced_by_bot');
      expect(okRes.seat).toBe('O');
      expect(okRes.update?.isRobot).toBe(true);
    }
    expect(fetchMock.mock.calls[0][0]).toBe(`${WORKER}/tables/${TABLE_ID}/seats/O/release`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok-N-446'
    );

    const errRes = await releaseCasualSeat(TABLE_ID, 'O', 'tok-N-446', {
      workerUrl: WORKER,
      fetchImpl: fetchMock,
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.status).toBe(409);
      expect(errRes.errorCode).toBe('SEAT_STILL_CONNECTED');
    }
  });

  it('2. knop is zichtbaar naast niet-verbonden bezette menselijke stoel (O) voor verbonden speler N op casual tafel', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={HASH_N}
          initialState={buildCasualState()}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-seat-release-O"');
    // Niet bij eigen stoel (N), verbonden speler (Z) of bot (W)
    expect(html).not.toContain('data-testid="live-seat-release-N"');
    expect(html).not.toContain('data-testid="live-seat-release-Z"');
    expect(html).not.toContain('data-testid="live-seat-release-W"');
  });

  it('3. knop is verborgen voor spec, op toernooitafels en wanneer beller niet verbonden is', () => {
    const specHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={HASH_SPEC}
          initialState={buildCasualState({ role: 'spec' })}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(specHtml).not.toContain('data-testid="live-seat-release-O"');

    const tournHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={HASH_N}
          initialState={buildCasualState({ managedByTournament: true })}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(tournHtml).not.toContain('data-testid="live-seat-release-O"');

    const disconnectedCallerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={HASH_N}
          initialState={buildCasualState()}
          initialConnectionStatus="closed"
        />
      </I18nProvider>
    );
    expect(disconnectedCallerHtml).not.toContain('data-testid="live-seat-release-O"');

    const offlineOwnSeatHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={HASH_N}
          initialState={buildCasualState({
            seats: [
              { seat: 'N', connected: false, isRobot: false, name: 'Noord' },
              { seat: 'O', connected: false, isRobot: false, name: 'Oost' },
              { seat: 'Z', connected: true, isRobot: false, name: 'Zuid' },
              { seat: 'W', connected: false, isRobot: true, name: 'Bot W' },
            ],
          })}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(offlineOwnSeatHtml).not.toContain('data-testid="live-seat-release-O"');
  });

  it('4. alle NL/EN/FR labels en foutcodes voor stoel vrijgeven bestaan', () => {
    const requiredKeys = [
      'stoelVrijgevenKnop',
      'stoelVrijgevenTitel',
      'stoelVrijgevenBevestiging',
      'stoelVrijgevenBevestigKnop',
      'stoelVrijgevenAnnuleerKnop',
      'releaseFoutInvalidToken',
      'releaseFoutSpectatorForbidden',
      'releaseFoutTournamentForbidden',
      'releaseFoutCallerNotConnected',
      'releaseFoutCannotReleaseSelf',
      'releaseFoutSeatNotOccupied',
      'releaseFoutSeatStillConnected',
      'releaseFoutAlgemeen',
    ];
    for (const locale of [nlVertalingen, enVertalingen, frVertalingen]) {
      const liveTable = locale.liveTable as Record<string, string>;
      for (const key of requiredKeys) {
        expect(liveTable[key], `Ontbrekende key ${key}`).toBeTruthy();
      }
    }
  });
});
