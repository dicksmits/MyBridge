import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TdDashboard,
  applyHallStatusAfterAction,
  bepaalVolgendeRondeActieStatus,
  generateRoundAndRefresh,
  parseTournamentFlagsFromStatus,
  parseTournamentTablesFromStatus,
  type TdReviewFlag,
  type TdTableAssignment,
} from '../src/components/TdDashboard';

function makeJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 428 — Ronde-overgang, pauzeren/hervatten en uitslagen/flags in TdDashboard.tsx', () => {
  it('1. bepaalt correct wanneer de volgende ronde gestart mag worden of geblokkeerd is', () => {
    expect(
      bepaalVolgendeRondeActieStatus({ status: 'active', currentRound: 1, totalRounds: 4 })
    ).toEqual({
      nextRound: 2,
      canGenerateNext: true,
      disabledReason: null,
    });

    expect(
      bepaalVolgendeRondeActieStatus({ status: 'paused', currentRound: 2, totalRounds: 4 })
    ).toEqual({
      nextRound: 3,
      canGenerateNext: true,
      disabledReason: null,
    });

    expect(
      bepaalVolgendeRondeActieStatus({ status: 'active', currentRound: 4, totalRounds: 4 })
    ).toEqual({
      nextRound: 5,
      canGenerateNext: false,
      disabledReason: 'max_reached',
    });

    expect(
      bepaalVolgendeRondeActieStatus({ status: 'finished', currentRound: 2, totalRounds: 4 })
    ).toEqual({
      nextRound: 3,
      canGenerateNext: false,
      disabledReason: 'finished',
    });
  });

  it('2. rendert de volgende-ronde actie met tweestaps-bevestiging en uitschakelmeldingen in NL/EN/FR', () => {
    const activeHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'active', currentRound: 1, totalRounds: 3, tableCount: 2, flagCount: 0 }}
        />
      </I18nProvider>
    );
    expect(activeHtml).toContain('data-testid="td-next-round-btn"');
    expect(activeHtml).toContain('Volgende ronde (2)');

    const confirmHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'active', currentRound: 1, totalRounds: 3 }}
          initialConfirmingNextRound={true}
        />
      </I18nProvider>
    );
    expect(confirmHtml).toContain('data-testid="td-confirm-next-round-btn"');
    expect(confirmHtml).toContain('data-testid="td-cancel-next-round-btn"');

    const maxHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'active', currentRound: 3, totalRounds: 3 }}
        />
      </I18nProvider>
    );
    expect(maxHtml).toContain('data-testid="td-next-round-disabled-msg"');
    expect(maxHtml).toContain('Alle rondes van dit toernooi zijn al gestart.');

    const finishedHtmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'finished', currentRound: 2, totalRounds: 3 }}
        />
      </I18nProvider>
    );
    expect(finishedHtmlEn).toContain('This tournament is finished.');

    const finishedHtmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'finished', currentRound: 2, totalRounds: 3 }}
        />
      </I18nProvider>
    );
    expect(finishedHtmlFr).toContain('Ce tournoi est terminé.');
  });

  it('3. genereert volgende ronde (POST /rounds/:n/generate), ververst /status en geeft flags + tokensByTable terug', async () => {
    const calls: { url: string; method: string; body?: string; authorization?: string | null }[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
        authorization: headers.get('Authorization'),
      });
      if (url.endsWith('/rounds/2/generate')) {
        return makeJsonResponse(200, {
          ok: true,
          round: 2,
          generatedTables: ['T1'],
          tokensByTable: {
            T1: {
              N: 'tok_N_r2',
              O: 'tok_O_r2',
              Z: 'tok_Z_r2',
              W: 'tok_W_r2',
            },
          },
        });
      }
      if (url.endsWith('/status')) {
        return makeJsonResponse(200, {
          title: 'Clubdrive',
          status: 'active',
          currentRound: 2,
          totalRounds: 4,
          tableCount: 1,
          flagCount: 1,
          tables: [
            {
              tableId: 'T1',
              round: 2,
              status: 'assigned',
              nsPairKey: 'NZ-1',
              ewPairKey: 'OW-2',
            },
          ],
          flags: [
            {
              tableId: 'T1',
              round: 1,
              boardNo: 4,
              seat: 'O',
              reason: 'Verkeerde uitkomst gemeld',
            },
          ],
        });
      }
      return makeJsonResponse(404, { error: 'Not found' });
    });

    const result = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_secret_428',
      tournamentId: 'club-2026',
      round: 2,
      tablePrefix: 'T',
      initTables: true,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    expect(calls[0]).toEqual({
      url: 'https://tables.example.com/tournaments/club-2026/rounds/2/generate',
      method: 'POST',
      body: JSON.stringify({ tablePrefix: 'T', initTables: true }),
      authorization: 'Bearer td_secret_428',
    });
    expect(calls[1].url).toBe('https://tables.example.com/tournaments/club-2026/status');
    expect(calls[1].authorization).toBe('Bearer td_secret_428');
    expect(result.status?.currentRound).toBe(2);
    expect(result.tables).toHaveLength(1);
    expect(result.flags).toEqual([
      {
        tableId: 'T1',
        round: 1,
        boardNo: 4,
        seat: 'O',
        reason: 'Verkeerde uitkomst gemeld',
      },
    ]);
    expect(result.tableInvites[0]?.invites.N?.token).toBe('tok_N_r2');

    // Non-OK response
    const failFetch = vi.fn(async () => makeJsonResponse(400, { error: 'Round out of range' }));
    const failRes = await generateRoundAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_secret_428',
      tournamentId: 'club-2026',
      round: 5,
      fetchImpl: failFetch as unknown as typeof fetch,
    });
    expect(failRes.ok).toBe(false);
    expect(failRes.genRes.errorMessage).toBe('Round out of range');
  });

  it('4. werkt toernooistatus en tafelstatussen direct bij na pause-all en resume-all zonder completed tafels te overschrijven', () => {
    const initialTables: TdTableAssignment[] = [
      { tableId: 'T1', round: 1, status: 'assigned', seats: {} },
      { tableId: 'T2', round: 1, status: 'completed', seats: {} },
    ];

    const paused = applyHallStatusAfterAction({
      prevStatus: { status: 'active', currentRound: 1, totalRounds: 4 },
      prevAssignments: initialTables,
      responseData: { ok: true, status: 'paused' },
      fallbackTournamentStatus: 'paused',
      fallbackTableStatus: 'paused',
    });
    expect(paused.status.status).toBe('paused');
    expect(paused.assignments.find((t) => t.tableId === 'T1')?.status).toBe('paused');
    expect(paused.assignments.find((t) => t.tableId === 'T2')?.status).toBe('completed');

    const resumed = applyHallStatusAfterAction({
      prevStatus: paused.status,
      prevAssignments: paused.assignments,
      responseData: { ok: true },
      fallbackTournamentStatus: 'active',
      fallbackTableStatus: 'assigned',
    });
    expect(resumed.status.status).toBe('active');
    expect(resumed.assignments.find((t) => t.tableId === 'T1')?.status).toBe('assigned');
    expect(resumed.assignments.find((t) => t.tableId === 'T2')?.status).toBe('completed');

    const finishedKept = applyHallStatusAfterAction({
      prevStatus: { status: 'finished', currentRound: 4, totalRounds: 4 },
      prevAssignments: initialTables,
      responseData: { ok: true },
      fallbackTournamentStatus: 'active',
      fallbackTableStatus: 'assigned',
    });
    expect(finishedKept.status.status).toBe('finished');
  });

  it('5. parseert en rendert uitslagen/scores (met nette lege-staat) en review-flags per tafel', () => {
    const tables = parseTournamentTablesFromStatus({
      tables: [
        {
          tableId: 'T1',
          round: 1,
          status: 'completed',
          nsPairKey: 'NZ-1',
          ewPairKey: 'OW-1',
          results: [
            {
              boardNo: 1,
              contract: '4H',
              declarer: 'N',
              tricks: 10,
              scoreNS: 420,
              scoreEW: -420,
            },
          ],
        },
        {
          tableId: 'T2',
          round: 1,
          status: 'assigned',
          nsPairKey: 'NZ-2',
          ewPairKey: 'OW-2',
        },
      ],
    });
    expect(tables[0]?.results?.[0]).toEqual({
      boardNo: 1,
      contract: '4H',
      declarer: 'N',
      tricks: 10,
      scoreNS: 420,
      scoreEW: -420,
    });
    expect(tables[1]?.results).toBeUndefined();

    const flags: TdReviewFlag[] = parseTournamentFlagsFromStatus({
      flags: [
        {
          id: 'f1',
          tableId: 'T1',
          round: 1,
          boardNo: 1,
          seat: 'O',
          reason: 'Aarzeling voor pas',
        },
        {
          table: 'T2',
          roundNumber: 1,
          board: 2,
          role: 'Z',
          message: 'Alert vergeten',
        },
      ],
    });
    expect(flags).toEqual([
      {
        id: 'f1',
        tableId: 'T1',
        round: 1,
        boardNo: 1,
        seat: 'O',
        reason: 'Aarzeling voor pas',
      },
      {
        tableId: 'T2',
        round: 1,
        boardNo: 2,
        seat: 'Z',
        reason: 'Alert vergeten',
      },
    ]);

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_428"
          initialTournamentId="club-2026"
          initialStatus={{ status: 'active', currentRound: 1, totalRounds: 3, tableCount: 2, flagCount: 2 }}
          initialAssignments={tables}
          initialFlags={flags}
          initialPairs={[
            { pairKey: 'NZ-1', player1: 'Anna', player2: 'Bram' },
            { pairKey: 'OW-1', player1: 'Clara', player2: 'Daan' },
            { pairKey: 'NZ-2', player1: 'Eline', player2: 'Frank' },
            { pairKey: 'OW-2', player1: 'Gert', player2: 'Hanne' },
          ]}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-assignment-result-T1"');
    expect(html).toContain('4H');
    expect(html).toContain('420');
    expect(html).toContain('10');
    expect(html).toContain('data-testid="td-assignment-result-T2"');
    expect(html).toContain('Nog geen eindscore');
    expect(html).toContain('data-testid="td-flags-section"');
    expect(html).toContain('data-testid="td-flag-row-0"');
    expect(html).toContain('Aarzeling voor pas');
    expect(html).toContain('Alert vergeten');
    expect(html).toContain('Anna');
    expect(html).toContain('Clara');
  });

  it('6. heeft volledige NL/EN/FR sleutelpariteit voor alle tdDashboard-teksten', () => {
    const nlKeys = Object.keys(nlVertalingen.tdDashboard).sort();
    const enKeys = Object.keys(enVertalingen.tdDashboard ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.tdDashboard ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
