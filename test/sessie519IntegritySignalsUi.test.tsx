import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { sendOnlineIntegritySignal } from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

describe('Sessie 519 — TD-only integriteitssignalen (UI + client)', () => {
  it('stuurt POST /tournaments/:id/integrity-signal met X-Participant-Token', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    await sendOnlineIntegritySignal(
      't-519',
      'ptk_519',
      {
        type: 'device',
        tableId: 'T1',
        deviceId: 'dev-abc',
        deviceSignature: '0123456789abcdef',
      },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain('/tournaments/t-519/integrity-signal');
    expect(init?.method).toBe('POST');
    const headers = new Headers(init?.headers);
    expect(headers.get('X-Participant-Token')).toBe('ptk_519');
    expect(JSON.parse(String(init?.body))).toEqual({
      type: 'device',
      tableId: 'T1',
      deviceId: 'dev-abc',
      deviceSignature: '0123456789abcdef',
    });
  });

  it('rendert het inklapbare Integriteit-paneel in Stap 5 met meldingen', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_519',
          tournamentId: 't-519',
          initialDetail: {
            id: 't-519',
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
            integrityAlerts: [
              {
                id: 'alert-1',
                code: 'SAME_BROWSER',
                severity: 'high',
                players: [
                  { pairId: 'p1', seatLabel: 'N', name: 'Anna' },
                  { pairId: 'p2', seatLabel: 'O', name: 'Clara' },
                ],
                count: 2,
                firstSeenAt: 1000,
                lastSeenAt: 2000,
              },
            ],
          },
          initialStep: 5,
        })
      )
    );
    expect(html).toContain('data-testid="td-integrity-alerts-panel"');
    expect(html).toContain('Zelfde browser');
    expect(html).toContain('Anna');
    expect(html).toContain('Clara');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de integriteit-sleutels', () => {
    const keys = [
      'tdIntegriteitTitel',
      'tdIntegriteitGeenMeldingen',
      'tdIntegriteitZelfdeBrowser',
      'tdIntegriteitVergelijkbaarApparaat',
      'tdIntegriteitFocusverlies',
    ] as const;
    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
