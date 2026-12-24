import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { parsePairsFromStatus } from '../src/components/tdTournamentSetup';
import {
  TdDashboard,
  buildPersonalPlayerUrl,
  generateRoundAndRefresh,
  parseGenerateRoundWarnings,
} from '../src/components/TdDashboard';
import {
  buildPlayerSeatUrl,
  fetchPlayerSeat,
  heeftLiveUrlParams,
  leesVerbindingsParamsUitUrl,
  parsePlayerSeatResponse,
  saniteerTokenUitHash,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

function renderWithLang(lang: 'nl' | 'en' | 'fr', element: ReturnType<typeof createElement>): string {
  stelActieveTaalIn(lang);
  try {
    return renderToStaticMarkup(createElement(I18nProvider, { initieleTaal: lang }, element));
  } finally {
    stelActieveTaalIn('nl');
  }
}

describe('Sessie 429 — Vaste spelerlinks (playerToken) & automatisch doorschuiven via /player-seat', () => {
  it('1. parsePairsFromStatus leest player1Token en player2Token en behoudt spelersnamen', () => {
    const parsed = parsePairsFromStatus({
      pairs: [
        {
          pairKey: 'P-1',
          label: 'Paar 1',
          player1: 'Alice',
          player2: 'Bob',
          player1Token: 'ptok_alice_1',
          player2Token: 'ptok_bob_2',
          status: 'active',
        },
        {
          pairKey: 'P-2',
          label: 'Paar 2',
          player1: 'Carol',
          player2: 'Dave',
          player1Token: '   ',
        },
      ],
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0].player1).toBe('Alice');
    expect(parsed[0].player2).toBe('Bob');
    expect(parsed[0].player1Token).toBe('ptok_alice_1');
    expect(parsed[0].player2Token).toBe('ptok_bob_2');
    expect(parsed[1].player1Token).toBeUndefined();
    expect(parsed[1].player2Token).toBeUndefined();
  });

  it('2. buildPersonalPlayerUrl bouwt veilige ?tournament=&playerToken= link zonder X-Admin-Key', () => {
    const url = buildPersonalPlayerUrl({
      baseUrl: 'https://club.example.com/?X-Admin-Key=secret&adminKey=leaked&foo=1',
      tournamentId: 'test-2312-1',
      playerToken: 'ptok_alice_1',
      serverUrl: 'https://worker.example.com/',
    });

    expect(url).toContain('tournament=test-2312-1');
    expect(url).toContain('playerToken=ptok_alice_1');
    expect(url).toContain('https://club.example.com/');
    expect(url).toContain('#server=https%3A%2F%2Fworker.example.com');
    expect(url).not.toContain('X-Admin-Key');
    expect(url).not.toContain('adminKey');
    expect(url).not.toContain('secret');
    expect(url).not.toContain('leaked');
  });

  it('3. parseGenerateRoundWarnings en generateRoundAndRefresh geven missingPairKeys en warnings door', async () => {
    expect(
      parseGenerateRoundWarnings({
        missingPairKeys: ['P-5', ' ', 'P-6'],
        warnings: ['Paar P-5 ontbreekt in ronde 2'],
      })
    ).toEqual({
      missingPairKeys: ['P-5', 'P-6'],
      warnings: ['Paar P-5 ontbreekt in ronde 2'],
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith('/rounds/2/generate')) {
        return new Response(
          JSON.stringify({
            ok: true,
            generatedTables: [{ tableId: 'T1', round: 2 }],
            tokensByTable: { T1: { N: 'tok_n', O: 'tok_o', Z: 'tok_z', W: 'tok_w' } },
            missingPairKeys: ['P-9'],
            warnings: ['Missing pair P-9'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          tournamentId: 'test-2312-1',
          currentRound: 2,
          totalRounds: 4,
          status: 'active',
          tables: [{ tableId: 'T1', round: 2, status: 'assigned' }],
          pairs: [
            {
              pairKey: 'P-1',
              player1: 'Alice',
              player2: 'Bob',
              player1Token: 'ptok_1',
              player2Token: 'ptok_2',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const result = await generateRoundAndRefresh({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_test_429',
      tournamentId: 'test-2312-1',
      round: 2,
      fetchImpl: fetchMock,
    });

    expect(result.ok).toBe(true);
    expect(result.missingPairKeys).toEqual(['P-9']);
    expect(result.warnings).toEqual(['Missing pair P-9']);
    expect(result.pairs?.[0]?.player1Token).toBe('ptok_1');
    expect(result.pairs?.[0]?.player2Token).toBe('ptok_2');
  });

  it('4. URL-parsing en redacting ondersteunen tournament + playerToken zonder ?table/?token legacy conflict', () => {
    const parsed = leesVerbindingsParamsUitUrl(
      '?tournament=test-2312-1&playerToken=ptok_alice_1',
      '#server=https%3A%2F%2Fworker.example.com'
    );
    expect(parsed.tournamentId).toBe('test-2312-1');
    expect(parsed.playerToken).toBe('ptok_alice_1');
    expect(parsed.serverUrl).toBe('https://worker.example.com');
    expect(heeftLiveUrlParams('?tournament=test-2312-1&playerToken=ptok_alice_1', '')).toBe(true);
    expect(saniteerTokenUitHash('#tournament=test-2312-1&playerToken=ptok_secret')).toBe(
      '#tournament=test-2312-1&playerToken=[redacted]'
    );
  });

  it('5. buildPlayerSeatUrl, parsePlayerSeatResponse en fetchPlayerSeat werken publiek zonder X-Admin-Key', async () => {
    const url = buildPlayerSeatUrl(
      'wss://worker.example.com/tables/T1/ws',
      'test-2312-1',
      'ptok_alice_1'
    );
    expect(url).toBe(
      'https://worker.example.com/tournaments/test-2312-1/player-seat?token=ptok_alice_1'
    );
    expect(buildPlayerSeatUrl('', 'test-2312-1', 'ptok_alice_1')).toBe('');

    const assigned = parsePlayerSeatResponse({
      tournamentId: 'test-2312-1',
      round: 2,
      tableId: 'T1',
      seat: 'O',
      tableToken: 'tok_O_abc',
      name: 'Alice',
      status: 'assigned',
    });
    expect(assigned).toEqual({
      tournamentId: 'test-2312-1',
      round: 2,
      tableId: 'T1',
      seat: 'O',
      tableToken: 'tok_O_abc',
      name: 'Alice',
      status: 'assigned',
    });

    const waiting = parsePlayerSeatResponse({
      tournamentId: 'test-2312-1',
      round: 2,
      tableId: null,
      seat: null,
      tableToken: null,
      status: 'waiting',
    });
    expect(waiting?.status).toBe('waiting');
    expect(waiting?.tableId).toBeNull();

    const completed = parsePlayerSeatResponse({
      tournamentId: 'test-2312-1',
      round: 4,
      tableId: null,
      seat: null,
      tableToken: null,
      status: 'completed',
    });
    expect(completed?.status).toBe('completed');

    let capturedHeaders: Headers | undefined;
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      capturedHeaders = new Headers(init?.headers);
      return new Response(
        JSON.stringify({
          tournamentId: 'test-2312-1',
          round: 2,
          tableId: 'T1',
          seat: 'O',
          tableToken: 'tok_O_abc',
          name: 'Alice',
          status: 'assigned',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await fetchPlayerSeat({
      workerUrl: 'https://worker.example.com',
      tournamentId: 'test-2312-1',
      playerToken: 'ptok_alice_1',
      fetchImpl: fetchMock,
    });
    expect(res.ok).toBe(true);
    expect(capturedHeaders?.has('X-Admin-Key')).toBe(false);
    expect(capturedHeaders?.has('x-admin-key')).toBe(false);
  });

  it('6. TdDashboard toont vaste persoonlijke spelerlinks met kopieerknop en generate-warnings naast bestaande QR-panel', () => {
    const html = renderWithLang(
      'nl',
      createElement(TdDashboard, {
        initialTdToken: 'td_test_429',
        initialTournamentId: 'test-2312-1',
        initialWorkerUrl: 'https://worker.example.com',
        initialPlayerBaseUrl: 'https://club.example.com',
        initialPairs: [
          {
            pairKey: 'P-1',
            label: 'Paar 1',
            player1: 'Alice',
            player2: 'Bob',
            player1Token: 'ptok_alice_1',
            player2Token: 'ptok_bob_2',
          },
        ],
        initialTableInvites: [
          {
            tableId: 'T1',
            invites: {
              N: { tableId: 'T1', role: 'N', token: 'tok_N_1', name: 'Alice' },
            },
          },
        ],
        initialGenerateWarnings: ['Missing pair P-9'],
        initialGenerateMissingPairKeys: ['P-9'],
      })
    );

    expect(html).toContain('data-testid="td-personal-links-section"');
    expect(html).toContain('data-testid="td-personal-link-P-1-1"');
    expect(html).toContain('data-testid="td-copy-personal-link-P-1-1"');
    expect(html).toContain('data-testid="td-personal-link-P-1-2"');
    expect(html).toContain('data-testid="td-copy-personal-link-P-1-2"');
    expect(html).toContain('tournament=test-2312-1&amp;playerToken=ptok_alice_1');
    expect(html).toContain('tournament=test-2312-1&amp;playerToken=ptok_bob_2');
    // Bestaande QR-tafellinks blijven intact
    expect(html).toContain('data-testid="td-invites-by-table-panel"');
    // Warnings & missingPairKeys uit /rounds/:n/generate
    expect(html).toContain('data-testid="td-generate-warnings"');
    expect(html).toContain('Missing pair P-9');
    expect(html).toContain('P-9');
  });

  it('7. LiveBridgeTable rendert wachtscherm, afgerond-scherm en foutmelding in playerToken-modus (NL/EN/FR)', () => {
    const waitingNl = renderWithLang(
      'nl',
      createElement(LiveBridgeTable, {
        initialUrlSearch: '?tournament=test-2312-1&playerToken=ptok_1',
        initialUrlHash: '#server=https%3A%2F%2Fworker.example.com',
        initialPlayerSeatStatus: 'waiting',
        initialPlayerSeatRound: 2,
      })
    );
    expect(waitingNl).toContain('data-testid="live-player-waiting-screen"');
    expect(waitingNl).toContain('Wachten op volgende ronde');
    expect(waitingNl).toContain('data-testid="live-player-seat-refresh-btn"');

    const completedEn = renderWithLang(
      'en',
      createElement(LiveBridgeTable, {
        initialUrlSearch: '?tournament=test-2312-1&playerToken=ptok_1',
        initialUrlHash: '#server=https%3A%2F%2Fworker.example.com',
        initialPlayerSeatStatus: 'completed',
        initialPlayerSeatRound: 4,
      })
    );
    expect(completedEn).toContain('data-testid="live-player-completed-screen"');
    expect(completedEn).toContain('finished');

    const errorFr = renderWithLang(
      'fr',
      createElement(LiveBridgeTable, {
        initialUrlSearch: '?tournament=test-2312-1&playerToken=ptok_secret_99',
        initialUrlHash: '#server=https%3A%2F%2Fworker.example.com',
        initialPlayerSeatStatus: 'error',
        initialPlayerSeatError: 'HTTP 404',
      })
    );
    expect(errorFr).toContain('data-testid="live-player-seat-error"');
    expect(errorFr).not.toContain('ptok_secret_99');

    // Volledige NL/EN/FR sleutelpariteit voor nieuwe Sessie 429-sleutels
    const tdKeys = [
      'persoonlijkeLinksTitel',
      'persoonlijkeLinksUitleg',
      'kopieerSpelerLinkKnop',
      'rondeWaarschuwingenTitel',
      'ontbrekendePaarSleutelsLabel',
    ] as const;
    for (const key of tdKeys) {
      expect(nlVertalingen.tdDashboard[key]).toBeTruthy();
      expect(enVertalingen.tdDashboard?.[key]).toBeTruthy();
      expect(frVertalingen.tdDashboard?.[key]).toBeTruthy();
    }
    const liveKeys = [
      'wachtenOpVolgendeRondeTitel',
      'wachtenOpVolgendeRondeUitleg',
      'controleerOpnieuwKnop',
      'toernooiAfgelopenTitel',
      'toernooiAfgelopenUitleg',
      'spelerSeatFoutMelding',
      'rondeLabel',
    ] as const;
    for (const key of liveKeys) {
      expect(nlVertalingen.liveTable[key]).toBeTruthy();
      expect(enVertalingen.liveTable?.[key]).toBeTruthy();
      expect(frVertalingen.liveTable?.[key]).toBeTruthy();
    }
  });
});
