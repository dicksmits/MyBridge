import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
} from '../src/network/liveTableState';
import { clearOnlineTournamentBroadcast } from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

describe('Sessie 512 — TD kan actief broadcast-bericht wissen op alle tafels', () => {
  it('wist tdAnnouncement bij td_announcement_cleared event', () => {
    const initial = {
      ...createInitialLiveTableState(),
      seq: 1,
      tdAnnouncement: {
        id: 'ann-1',
        text: 'We starten zo!',
        ts: 1000,
        type: 'broadcast' as const,
      },
    };
    const next = applyLiveServerMessage(initial, {
      v: 1,
      type: 'event',
      seq: 2,
      eventType: 'td_announcement_cleared',
      payload: {},
    });
    expect(next.tdAnnouncement).toBeNull();
  });

  it('roept DELETE /tournaments/:id/broadcast aan met X-TD-Token', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true, clearedTables: 4 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await clearOnlineTournamentBroadcast('t-512', 'tdk_512', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain('/tournaments/t-512/broadcast');
    expect(init?.method).toBe('DELETE');
    const headers = new Headers(init?.headers);
    expect(headers.get('X-TD-Token')).toBe('tdk_512');
    expect(res.clearedTables).toBe(4);
  });

  it('heeft volledige NL/EN/FR-pariteit voor de broadcast-wissen sleutels', () => {
    const keys = ['tdBroadcastWissenKnop', 'tdBroadcastGewistMelding'] as const;
    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });

  it('toont td-broadcast-clear-btn in Stap 5', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_512',
          tournamentId: 't-512',
          initialDetail: {
            id: 't-512',
            title: 'Clubavond',
            format: 'MP',
            rounds: 3,
            boardsPerRound: 2,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'RUNNING',
            currentRound: 1,
            approvedCount: 4,
            registrations: [],
            boards: [],
            seating: [],
          },
          initialStep: 5,
        })
      )
    );
    expect(html).toContain('data-testid="td-broadcast-clear-btn"');
  });
});
