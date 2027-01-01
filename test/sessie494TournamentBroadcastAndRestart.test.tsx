import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  broadcastOnlineTournamentMessage,
  restartOnlineTournament,
} from '../src/network/onlineTournamentClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeRunningDetail(): OnlineTournamentDetail {
  return {
    id: 'tour-494',
    title: 'Clubavond 494',
    date: '2027-01-01T19:30:00Z',
    format: 'MP',
    status: 'RUNNING',
    currentRound: 1,
    rounds: 3,
    boardsPerRound: 4,
    boardsCount: 12,
    tables: [],
    flags: [],
    registrations: [],
    admissionMode: 'open',
    approvedCount: 4,
    requiresJoinCode: false,
  };
}

function makeTableState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  const base = createInitialLiveTableState('tour-494-T1');
  return {
    ...base,
    tableId: 'tour-494-T1',
    managedByTournament: true,
    boardNo: 1,
    phase: 'BIDDING',
    role: 'Z',
    dealer: 'N',
    turn: 'Z',
    auction: [],
    trick: [],
    tricksWon: { NS: 0, EW: 0 },
    seats: [
      { seat: 'N', connected: true, name: 'Anna', isRobot: false },
      { seat: 'O', connected: true, name: 'Bram', isRobot: false },
      { seat: 'Z', connected: true, name: 'Clara', isRobot: false },
      { seat: 'W', connected: true, name: 'Daan', isRobot: false },
    ],
    ...overrides,
  };
}

describe('Sessie 494 — Toernooi-broadcast en herstart met verplichte boodschap', () => {
  it('stuurt broadcastOnlineTournamentMessage en restartOnlineTournament met X-TD-Token en valideert lege tekst', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      const u = String(url);
      if (u.endsWith('/broadcast')) {
        return new Response(
          JSON.stringify({
            ok: true,
            deliveredTables: 3,
            announcement: {
              id: 'ann_1',
              text: 'Korte pauze van 5 minuten',
              ts: 1700000000000,
              type: 'broadcast',
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          announcement: {
            id: 'ann_2',
            text: 'We starten opnieuw door een schemefout',
            ts: 1700000001000,
            type: 'restart',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    await expect(
      broadcastOnlineTournamentMessage('tour-494', '   ', 'tdk_494', {
        workerUrl: 'https://worker.example.test',
        fetchImpl: fetchMock,
      })
    ).rejects.toThrow();

    await expect(
      restartOnlineTournament('tour-494', '', 'tdk_494', {
        workerUrl: 'https://worker.example.test',
        fetchImpl: fetchMock,
      })
    ).rejects.toThrow();

    const bc = await broadcastOnlineTournamentMessage(
      'tour-494',
      'Korte pauze van 5 minuten',
      'tdk_494',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );
    expect(bc.deliveredTables).toBe(3);
    expect(bc.announcement.type).toBe('broadcast');
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://worker.example.test/tournaments/tour-494/broadcast'
    );
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_494'
    );

    const rs = await restartOnlineTournament(
      'tour-494',
      'We starten opnieuw door een schemefout',
      'tdk_494',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );
    expect(rs.announcement.type).toBe('restart');
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'https://worker.example.test/tournaments/tour-494/runtime/restart'
    );
  });

  it('verwerkt tdAnnouncement uit snapshots en td_announcement events in liveTableState', () => {
    const initial = createInitialLiveTableState('tour-494-T1');
    const afterSnap = applyLiveServerMessage(initial, {
      v: 1,
      seq: 10,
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
      hand: [],
      tdAnnouncement: {
        id: 'ann_s1',
        text: 'Welkom allemaal!',
        ts: 1000,
        type: 'broadcast',
      },
    });
    expect(afterSnap.tdAnnouncement?.id).toBe('ann_s1');
    expect(afterSnap.tdAnnouncement?.type).toBe('broadcast');

    const afterEvent = applyLiveServerMessage(afterSnap, {
      v: 1,
      seq: 11,
      type: 'event',
      eventType: 'td_announcement',
      payload: {
        id: 'ann_e2',
        text: 'Toernooi wordt herstart',
        ts: 2000,
        type: 'restart',
      },
    });
    expect(afterEvent.tdAnnouncement?.id).toBe('ann_e2');
    expect(afterEvent.tdAnnouncement?.type).toBe('restart');
  });

  it('toont TD-mededeling op de spelerstafel en broadcast/herstart-paneel in TD Stap 5', () => {
    const tableHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-494-T1&tournament=tour-494&token=tok_z',
          initialState: makeTableState({
            tdAnnouncement: {
              id: 'ann_live',
              text: 'Even geduld a.u.b.',
              ts: 1700000000000,
              type: 'restart',
            },
          }),
          initialConnectionStatus: 'open',
        })
      )
    );
    expect(tableHtml).toContain('data-testid="live-td-announcement-banner"');
    expect(tableHtml).toContain('Even geduld a.u.b.');

    const tdHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-494',
          tdToken: 'tdk_494',
          initialStep: 5,
          initialDetail: makeRunningDetail(),
        })
      )
    );
    expect(tdHtml).toContain('data-testid="td-broadcast-panel"');
    expect(tdHtml).toContain('data-testid="td-broadcast-input"');
    expect(tdHtml).toContain('data-testid="td-broadcast-send-btn"');
    expect(tdHtml).toContain('data-testid="td-restart-tournament-btn"');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de broadcast- en herstartsleutels', () => {
    const liveKeys = ['tdMededelingTitel', 'tdHerstartMeldingTitel'] as const;
    const onlineKeys = [
      'tdBroadcastTitel',
      'tdBroadcastPlaceholder',
      'tdBroadcastVerstuurKnop',
      'tdBroadcastVerstuurdMelding',
      'tdHerstartKnop',
      'tdHerstartBevestigKnop',
      'tdHerstartGeslaagdMelding',
      'tdHerstartBerichtVereist',
    ] as const;

    for (const k of liveKeys) {
      expect(nlVertalingen.liveTable?.[k]).toBeTruthy();
      expect(enVertalingen.liveTable?.[k]).toBeTruthy();
      expect(frVertalingen.liveTable?.[k]).toBeTruthy();
    }
    for (const k of onlineKeys) {
      expect(nlVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
