import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import App from '../src/App';
import {
  TdDashboard,
  heeftTdRoute,
  isGeldigeWorkerUrl,
  tdAdminRequest,
  extractReplacedToken,
  buildAssignPayload,
  parseTableAssignmentResponse,
  upsertTableAssignment,
  updateAssignmentStatus,
  buildPlayerInviteUrl,
  extractAssignTokens,
  extractReplacedSeatInvite,
  applyReplacedSeatInvite,
  buildTournamentsListPath,
  parseTournamentsListResponse,
  parseTournamentTablesFromStatus,
  applyFinishedTournamentStatus,
  buildCreateTournamentPayload,
  parseCreatedTournamentResponse,
  createTournamentAndRefresh,
} from '../src/components/TdDashboard';

describe('Sessie 421 — TD- & Beheerdersoverzicht (TdDashboard.tsx)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. herkent de aparte TD-route (#td, #/td, ?td=1) zonder de standaard spelersflow te raken', () => {
    expect(heeftTdRoute('', '#td')).toBe(true);
    expect(heeftTdRoute('', '#/td')).toBe(true);
    expect(heeftTdRoute('?td=1', '')).toBe(true);
    expect(heeftTdRoute('?td=true', '')).toBe(true);
    expect(heeftTdRoute('', '#spelen')).toBe(false);
    expect(heeftTdRoute('', '#table=T1&token=abc')).toBe(false);

    const tdAppHtml = renderToStaticMarkup(
      <App initieleUrlSearch="" initieleUrlHash="#td" />
    );
    expect(tdAppHtml).toContain('data-testid="td-dashboard"');
    expect(tdAppHtml).not.toContain('data-testid="live-bridge-table"');

    const defaultAppHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
    expect(defaultAppHtml).not.toContain('data-testid="td-dashboard"');
  });

  it('2. rendert alle verbindings-, zaal- en tafelacties met Bearer-authenticatie (uitlogknop) en zonder X-Admin-Key', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="club-2026"
          initialTdToken="td_test_421"
          initialStatus={{
            title: 'Maandagavond Clubtoernooi',
            status: 'RUNNING',
            currentRound: 2,
            totalRounds: 6,
            tableCount: 8,
            flagCount: 1,
          }}
          initialReplacedToken="tok_fresh_seat_421"
          initialLastResponse={{ ok: true, token: 'tok_fresh_seat_421', seat: 'O' }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-dashboard"');
    expect(html).toContain('data-testid="td-logout-btn"');
    expect(html).not.toContain('X-Admin-Key');
    expect(html).not.toContain('td-admin-key-input');
    expect(html).toContain('Maandagavond Clubtoernooi');
    expect(html).toContain('RUNNING');
    expect(html).toContain('2 / 6');
    expect(html).toContain('data-testid="td-refresh-status-btn"');
    expect(html).toContain('data-testid="td-pause-all-btn"');
    expect(html).toContain('data-testid="td-resume-all-btn"');
    expect(html).toContain('data-testid="td-assign-table-btn"');
    expect(html).toContain('data-testid="td-table-pause-btn"');
    expect(html).toContain('data-testid="td-table-resume-btn"');
    expect(html).toContain('data-testid="td-table-reset-btn"');
    expect(html).toContain('data-testid="td-replace-seat-btn"');
    expect(html).toContain('data-testid="td-add-flag-btn"');
    expect(html).toContain('data-testid="td-replaced-token-box"');
    expect(html).toContain('tok_fresh_seat_421');
    expect(html).toContain('data-testid="td-clear-token-btn"');
    expect(html).toContain('data-testid="td-copy-token-btn"');
    expect(html).toContain('<details');

    // Token moet in de inklapbare ruwe serverrespons gemaskeerd zijn
    const rawResponseIdx = html.indexOf('data-testid="td-last-response-json"');
    expect(rawResponseIdx).toBeGreaterThan(-1);
    expect(html.slice(rawResponseIdx)).not.toContain('tok_fresh_seat_421');
    expect(html.slice(rawResponseIdx)).toContain('[redacted]');
  });

  it('3. valideert Worker-URL en voert GET status, POST pause-all en POST replace-seat met Bearer tdToken uit', async () => {
    expect(isGeldigeWorkerUrl('https://tables.example.com')).toBe(true);
    expect(isGeldigeWorkerUrl('http://localhost:8787')).toBe(true);
    expect(isGeldigeWorkerUrl('javascript:alert(1)')).toBe(false);
    expect(isGeldigeWorkerUrl('')).toBe(false);

    const fetchMock = vi.fn<typeof fetch>();

    // GET /tournaments/<id>/status
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'Testavond',
          status: 'ACTIVE',
          currentRound: 1,
          totalRounds: 4,
          tableCount: 3,
          flagCount: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const statusRes = await tdAdminRequest({
      workerUrl: 'https://tables.example.com/',
      path: '/tournaments/club-1/status',
      method: 'GET',
      tdToken: 'td_test_token',
      fetchImpl: fetchMock,
    });
    expect(statusRes.ok).toBe(true);
    expect(statusRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://tables.example.com/tournaments/club-1/status',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer td_test_token' }),
      })
    );

    // POST /tournaments/<id>/pause-all
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, paused: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const pauseRes = await tdAdminRequest({
      workerUrl: 'https://tables.example.com',
      path: '/tournaments/club-1/pause-all',
      method: 'POST',
      tdToken: 'td_test_token',
      body: { reason: 'Rondewissel' },
      fetchImpl: fetchMock,
    });
    expect(pauseRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith(
      'https://tables.example.com/tournaments/club-1/pause-all',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ reason: 'Rondewissel' }),
      })
    );

    // POST /tables/<tableId>/replace-seat
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, seat: 'Z', token: 'tok_new_z' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const replaceRes = await tdAdminRequest({
      workerUrl: 'https://tables.example.com',
      path: '/tables/T1/replace-seat',
      method: 'POST',
      tdToken: 'td_test_token',
      body: { seat: 'Z', name: 'Piet' },
      fetchImpl: fetchMock,
    });
    expect(replaceRes.ok).toBe(true);
    expect(extractReplacedToken(replaceRes.data)).toBe('tok_new_z');
    expect(extractReplacedToken({ seatToken: 'tok_alt' })).toBe('tok_alt');
    expect(extractReplacedToken({ newToken: 'tok_new' })).toBe('tok_new');
    expect(extractReplacedToken({})).toBeNull();
  });

  it('4. handelt HTTP 401 (ongeldig tdToken) en netwerkfouten expliciet af', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const unauthRes = await tdAdminRequest({
      workerUrl: 'https://tables.example.com',
      path: '/tournaments/club-1/status',
      method: 'GET',
      tdToken: 'wrong_token',
      fetchImpl: fetchMock,
    });
    expect(unauthRes.ok).toBe(false);
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.errorCode).toBe('UNAUTHORIZED');

    fetchMock.mockRejectedValueOnce(new Error('Network down'));
    const netRes = await tdAdminRequest({
      workerUrl: 'https://tables.example.com',
      path: '/tournaments/club-1/status',
      method: 'GET',
      tdToken: 'td_test_token',
      fetchImpl: fetchMock,
    });
    expect(netRes.ok).toBe(false);
    expect(netRes.errorCode).toBe('NETWORK_ERROR');
  });

  it('5. heeft 100% drietalige sleutelpariteit (NL / EN / FR) voor tdDashboard', () => {
    const nlKeys = Object.keys(nlVertalingen.tdDashboard ?? {}).sort();
    expect(nlKeys.length).toBeGreaterThan(10);
    expect(Object.keys(enVertalingen.tdDashboard ?? {}).sort()).toEqual(nlKeys);
    expect(Object.keys(frVertalingen.tdDashboard ?? {}).sort()).toEqual(nlKeys);
  });

  it('6. (Sessie 422) bouwt assign-payload alleen met niet-lege stoelnamen en beheert assignment-statussen (pause/resume/pause-all/resume-all)', () => {
    expect(
      buildAssignPayload('T1', 2, { N: '  Anja ', O: '', Z: 'Bert', W: '   ' })
    ).toEqual({
      tableId: 'T1',
      round: 2,
      seats: { N: { name: 'Anja' }, Z: { name: 'Bert' } },
    });

    expect(buildAssignPayload('T2', 1, { N: '', O: '  ', Z: '', W: '' })).toEqual({
      tableId: 'T2',
      round: 1,
    });

    const parsed = parseTableAssignmentResponse(
      {
        ok: true,
        assignment: {
          tableId: 'T1',
          round: 2,
          seats: { N: { name: 'Anja' }, O: {}, Z: { name: 'Bert' }, W: {} },
          status: 'assigned',
        },
      },
      { tableId: 'T1', round: 2 }
    );
    expect(parsed).toEqual({
      tableId: 'T1',
      round: 2,
      seats: { N: { name: 'Anja' }, Z: { name: 'Bert' } },
      status: 'assigned',
    });

    let list = upsertTableAssignment([], parsed);
    list = upsertTableAssignment(list, {
      tableId: 'T3',
      round: 2,
      seats: {},
      status: 'completed',
    });
    expect(list).toHaveLength(2);

    // Enkele tafel pauzeren -> alleen T1 op paused
    list = updateAssignmentStatus(list, 'T1', 'paused');
    expect(list.find((a) => a.tableId === 'T1')?.status).toBe('paused');
    expect(list.find((a) => a.tableId === 'T3')?.status).toBe('completed');

    // Hervat hele zaal -> T1 terug op assigned, completed blijft intact
    list = updateAssignmentStatus(list, 'ALL', 'assigned');
    expect(list.find((a) => a.tableId === 'T1')?.status).toBe('assigned');
    expect(list.find((a) => a.tableId === 'T3')?.status).toBe('completed');

    // Pauzeer hele zaal -> T1 op paused, completed blijft intact
    list = updateAssignmentStatus(list, 'ALL', 'paused');
    expect(list.find((a) => a.tableId === 'T1')?.status).toBe('paused');
    expect(list.find((a) => a.tableId === 'T3')?.status).toBe('completed');
  });

  it('7. (Sessie 422) toont optionele N/O/Z/W velden, lege sessiemelding, assignment-overzicht en Selecteer-knop', () => {
    const emptyHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard initialTdToken="td_test_421" />
      </I18nProvider>
    );
    expect(emptyHtml).toContain('data-testid="td-assign-seat-N"');
    expect(emptyHtml).toContain('data-testid="td-assign-seat-O"');
    expect(emptyHtml).toContain('data-testid="td-assign-seat-Z"');
    expect(emptyHtml).toContain('data-testid="td-assign-seat-W"');
    expect(emptyHtml).toContain('data-testid="td-assignments-list"');
    expect(emptyHtml).toContain('Nog geen tafels toegewezen in deze sessie.');

    const populatedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialAssignments={[
            {
              tableId: 'T4',
              round: 3,
              status: 'paused',
              seats: { N: { name: 'Paar A' }, O: { name: 'Paar B' } },
            },
          ]}
        />
      </I18nProvider>
    );
    expect(populatedHtml).toContain('T4');
    expect(populatedHtml).toContain('paused');
    expect(populatedHtml).toContain('Paar A');
    expect(populatedHtml).toContain('Paar B');
    expect(populatedHtml).toContain('data-testid="td-select-assignment-T4"');
    expect(populatedHtml).toContain('Selecteer');
  });

  it('8. (Sessie 423) bouwt uitnodigingslinks uitsluitend in #-fragment met QR-codes uit tables/assign en maskeert tokens in respons', () => {
    const urlAbs = buildPlayerInviteUrl({
      baseUrl: 'https://mybridge.example/app?token=old_leak&table=OLD#legacy',
      tableId: 'T5',
      token: 'tok_n_5',
      role: 'N',
    });
    expect(urlAbs).toBe('https://mybridge.example/app#table=T5&token=tok_n_5&role=N');
    expect(urlAbs).not.toContain('?table=');
    expect(urlAbs).not.toContain('?token=');
    expect(urlAbs).not.toContain('old_leak');

    const urlRel = buildPlayerInviteUrl({
      baseUrl: '/play',
      tableId: 'T5',
      token: 'tok_spec_5',
      role: 'spec',
    });
    expect(urlRel).toBe('/play#table=T5&token=tok_spec_5&role=spec');

    const assignResponse = {
      ok: true,
      assignment: {
        tableId: 'T5',
        round: 2,
        seats: { N: { name: 'Anja' }, O: { name: 'Bert' } },
        status: 'assigned',
      },
      tokens: {
        N: 'tok_n_5',
        O: 'tok_o_5',
        Z: 'tok_z_5',
        W: 'tok_w_5',
        spec: 'tok_spec_5',
      },
    };

    const invites = extractAssignTokens(assignResponse, 'T5');
    expect(invites).not.toBeNull();
    expect(invites?.tableId).toBe('T5');
    expect(invites?.invites.N?.token).toBe('tok_n_5');
    expect(invites?.invites.N?.name).toBe('Anja');
    expect(invites?.invites.spec?.token).toBe('tok_spec_5');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialPlayerBaseUrl="https://mybridge.example/app"
          initialInvites={invites}
          initialLastResponse={assignResponse}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-player-base-url-input"');
    expect(html).toContain('data-testid="td-invites-panel"');
    expect(html).toContain('data-testid="td-clear-invites-btn"');
    expect(html).toContain('data-testid="td-invite-card-N"');
    expect(html).toContain('data-testid="td-invite-card-O"');
    expect(html).toContain('data-testid="td-invite-card-Z"');
    expect(html).toContain('data-testid="td-invite-card-W"');
    expect(html).toContain('data-testid="td-invite-spec-details"');
    expect(html).toContain('Anja');
    expect(html).toContain('https://mybridge.example/app#table=T5&amp;token=tok_n_5&amp;role=N');
    expect(html).toContain('https://mybridge.example/app#table=T5&amp;token=tok_spec_5&amp;role=spec');
    expect(html).toContain('data-testid="td-copy-invite-N"');
    expect(html).toContain('data-testid="td-invite-qr-N"');
    expect(html).toContain('<svg');

    // Alle tokens in `tokens` moeten gemaskeerd zijn in de ruwe serverrespons (<pre>)
    const preIdx = html.indexOf('data-testid="td-last-response-json"');
    expect(preIdx).toBeGreaterThan(-1);
    const preSlice = html.slice(preIdx);
    expect(preSlice).not.toContain('tok_n_5');
    expect(preSlice).not.toContain('tok_o_5');
    expect(preSlice).not.toContain('tok_z_5');
    expect(preSlice).not.toContain('tok_w_5');
    expect(preSlice).not.toContain('tok_spec_5');
    expect(preSlice).toContain('[redacted]');
  });

  it('9. (Sessie 423) replace-seat ververst uitsluitend die stoellink met melding dat de oude link ongeldig is', () => {
    const initial = extractAssignTokens(
      {
        ok: true,
        assignment: { tableId: 'T5', round: 1, seats: {}, status: 'assigned' },
        tokens: { N: 'tok_n_old', O: 'tok_o_old', Z: 'tok_z_old', W: 'tok_w_old' },
      },
      'T5'
    );
    const replaced = extractReplacedSeatInvite(
      { ok: true, tableId: 'T5', seat: 'O', token: 'tok_o_v2' },
      'T5',
      'O',
      'Karel'
    );
    expect(replaced).toEqual({
      tableId: 'T5',
      role: 'O',
      token: 'tok_o_v2',
      name: 'Karel',
      replaced: true,
    });

    const refreshed = applyReplacedSeatInvite(initial, replaced!);
    expect(Object.keys(refreshed.invites)).toEqual(['O']);
    expect(refreshed.invites.O?.token).toBe('tok_o_v2');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialPlayerBaseUrl="https://mybridge.example/app"
          initialInvites={refreshed}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-invites-panel"');
    expect(html).toContain('data-testid="td-invite-card-O"');
    expect(html).not.toContain('data-testid="td-invite-card-N"');
    expect(html).not.toContain('tok_n_old');
    expect(html).not.toContain('tok_o_old');
    expect(html).toContain('https://mybridge.example/app#table=T5&amp;token=tok_o_v2&amp;role=O');
    expect(html).toContain('Karel');
    expect(html).toContain('ongeldig');
    expect(html).toContain('data-testid="td-invite-qr-O"');
  });

  it('10. (Sessie 423) Wis uitnodigingen verwijdert alle tokens en links uit de weergave', () => {
    const emptyInvitesHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialPlayerBaseUrl="https://mybridge.example/app"
          initialInvites={null}
          initialReplacedToken={null}
        />
      </I18nProvider>
    );
    expect(emptyInvitesHtml).not.toContain('data-testid="td-invites-panel"');
    expect(emptyInvitesHtml).not.toContain('data-testid="td-replaced-token-box"');
    expect(emptyInvitesHtml).not.toContain('tok_');
  });

  it('11. (Sessie 424) bouwt GET /tournaments pad met optioneel ?includeFinished=1 en herstelt tafels uit /status zonder tokens', () => {
    expect(buildTournamentsListPath(false)).toBe('/tournaments');
    expect(buildTournamentsListPath(true)).toBe('/tournaments?includeFinished=1');

    const tournaments = parseTournamentsListResponse({
      tournaments: [
        {
          tournamentId: 'club-2026',
          title: 'Maandagavond',
          status: 'active',
          currentRound: 2,
          totalRounds: 6,
          updatedAt: '2026-12-22T10:00:00Z',
        },
        {
          tournamentId: 'oud-2025',
          title: 'Oude Drive',
          status: 'finished',
          currentRound: 5,
          totalRounds: 5,
        },
        { title: 'Zonder ID' },
      ],
    });
    expect(tournaments).toHaveLength(2);
    expect(tournaments[0].tournamentId).toBe('club-2026');
    expect(tournaments[1].status).toBe('finished');

    const restoredTables = parseTournamentTablesFromStatus({
      title: 'Maandagavond',
      status: 'active',
      tables: [
        {
          tableId: 'T1',
          round: 2,
          status: 'assigned',
          seats: { N: { name: 'Anja' }, O: { name: 'Bert' }, Z: {}, W: {} },
          token: 'should_not_leak',
        },
        {
          tableId: 'T2',
          round: 2,
          status: 'paused',
          seats: {},
        },
        { round: 1 },
      ],
    });
    expect(restoredTables).toEqual([
      {
        tableId: 'T1',
        round: 2,
        status: 'assigned',
        seats: { N: { name: 'Anja' }, O: { name: 'Bert' } },
      },
      {
        tableId: 'T2',
        round: 2,
        status: 'paused',
        seats: {},
      },
    ]);
    expect(JSON.stringify(restoredTables)).not.toContain('should_not_leak');

    const finishedList = applyFinishedTournamentStatus(tournaments, 'club-2026');
    expect(finishedList.find((t) => t.tournamentId === 'club-2026')?.status).toBe('finished');
    expect(finishedList.find((t) => t.tournamentId === 'oud-2025')?.status).toBe('finished');
  });

  it('12. (Sessie 424) rendert Laad toernooien, Toon ook afgeronde, toernooienlijst en veiligheidsmelding bij tafels zonder zichtbare links', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialTournamentId="club-2026"
          initialTournaments={[
            {
              tournamentId: 'club-2026',
              title: 'Maandagavond',
              status: 'active',
              currentRound: 2,
              totalRounds: 6,
            },
          ]}
          initialIncludeFinished={true}
          initialStatus={{
            title: 'Maandagavond',
            status: 'active',
            currentRound: 2,
            totalRounds: 6,
            tableCount: 1,
            flagCount: 0,
          }}
          initialAssignments={[
            {
              tableId: 'T1',
              round: 2,
              status: 'assigned',
              seats: { N: { name: 'Anja' } },
            },
          ]}
          initialInvites={null}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-load-tournaments-btn"');
    expect(html).toContain('Laad toernooien');
    expect(html).toContain('data-testid="td-include-finished-checkbox"');
    expect(html).toContain('Toon ook afgeronde');
    expect(html).toContain('data-testid="td-tournaments-list"');
    expect(html).toContain('data-testid="td-tournament-item-club-2026"');
    expect(html).toContain('Maandagavond');
    expect(html).toContain('club-2026');
    expect(html).toContain('2 / 6');
    expect(html).toContain('data-testid="td-tokens-not-refetched-hint"');
    expect(html).toContain('Stoel vervangen');
    expect(html).toContain('data-testid="td-finish-tournament-btn"');
    expect(html).toContain('Toernooi afronden');

    // Als het tijdelijke uitnodigingspaneel zichtbaar is, verberg de hint
    const withInvitesHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialAssignments={[
            { tableId: 'T1', round: 2, status: 'assigned', seats: {} },
          ]}
          initialInvites={{
            tableId: 'T1',
            invites: { N: { tableId: 'T1', role: 'N', token: 'tok_temp' } },
          }}
        />
      </I18nProvider>
    );
    expect(withInvitesHtml).not.toContain('data-testid="td-tokens-not-refetched-hint"');
  });

  it('13. (Sessie 424) toont inline bevestiging voor Toernooi afronden zonder window.confirm', () => {
    const confirmHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialTdToken="td_test_421"
          initialTournamentId="club-2026"
          initialStatus={{ title: 'Maandagavond', status: 'active' }}
          initialConfirmingFinish={true}
        />
      </I18nProvider>
    );
    expect(confirmHtml).toContain('data-testid="td-confirm-finish-btn"');
    expect(confirmHtml).toContain('data-testid="td-cancel-finish-btn"');
    expect(confirmHtml).toContain('Bevestig afronden');
    expect(confirmHtml).toContain('Annuleer');
  });

  it('14. (Sessie 424) maakt een nieuw toernooi aan via POST /tournaments en ververst daarna direct GET /tournaments', async () => {
    expect(
      buildCreateTournamentPayload('  lente-2027 ', ' Lentedrive ', 6)
    ).toEqual({
      tournamentId: 'lente-2027',
      title: 'Lentedrive',
      totalRounds: 6,
    });

    expect(
      parseCreatedTournamentResponse(
        {
          ok: true,
          tournament: {
            tournamentId: 'lente-2027-srv',
            title: 'Lentedrive',
            status: 'active',
            currentRound: 1,
            totalRounds: 6,
          },
        },
        { tournamentId: 'lente-2027', title: 'Lentedrive', totalRounds: 6 }
      )
    ).toEqual({
      tournamentId: 'lente-2027-srv',
      title: 'Lentedrive',
      status: 'active',
      currentRound: 1,
      totalRounds: 6,
    });

    const fetchMock = vi.fn<typeof fetch>();
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          tournament: {
            tournamentId: 'lente-2027',
            title: 'Lentedrive',
            status: 'active',
            currentRound: 1,
            totalRounds: 6,
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          tournaments: [
            {
              tournamentId: 'lente-2027',
              title: 'Lentedrive',
              status: 'active',
              currentRound: 1,
              totalRounds: 6,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await createTournamentAndRefresh({
      workerUrl: 'https://tables.example.com',
      tdToken: 'td_test_token',
      tournamentId: 'lente-2027',
      title: 'Lentedrive',
      totalRounds: 6,
      includeFinished: true,
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(res.tournamentId).toBe('lente-2027');
    expect(res.tournaments).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://tables.example.com/tournaments',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer td_test_token' }),
        body: JSON.stringify({
          tournamentId: 'lente-2027',
          title: 'Lentedrive',
          totalRounds: 6,
        }),
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://tables.example.com/tournaments?includeFinished=1',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer td_test_token' }),
      })
    );

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard initialTdToken="td_test_421" />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="td-create-tournament-id-input"');
    expect(html).toContain('data-testid="td-create-tournament-title-input"');
    expect(html).toContain('data-testid="td-create-tournament-rounds-input"');
    expect(html).toContain('data-testid="td-create-tournament-btn"');
  });
});
