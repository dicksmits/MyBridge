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

  it('2. rendert alle verbindings-, zaal- en tafelacties met veilige X-Admin-Key invoer (password, autoComplete off) en zonder key-lek', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdDashboard
          initialWorkerUrl="https://tables.example.com"
          initialTournamentId="club-2026"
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
    expect(html).toContain('type="password" data-testid="td-admin-key-input"');
    expect(html).toContain('autoComplete="off"');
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
    const detailsIdx = html.indexOf('<details');
    expect(html.slice(detailsIdx)).not.toContain('tok_fresh_seat_421');
    expect(html.slice(detailsIdx)).toContain('[redacted]');
  });

  it('3. valideert Worker-URL en voert GET status, POST pause-all en POST replace-seat met X-Admin-Key uit', async () => {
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
      adminKey: 'adm_test_key',
      fetchImpl: fetchMock,
    });
    expect(statusRes.ok).toBe(true);
    expect(statusRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://tables.example.com/tournaments/club-1/status',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'X-Admin-Key': 'adm_test_key' }),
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
      adminKey: 'adm_test_key',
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
      adminKey: 'adm_test_key',
      body: { seat: 'Z', name: 'Piet' },
      fetchImpl: fetchMock,
    });
    expect(replaceRes.ok).toBe(true);
    expect(extractReplacedToken(replaceRes.data)).toBe('tok_new_z');
    expect(extractReplacedToken({ seatToken: 'tok_alt' })).toBe('tok_alt');
    expect(extractReplacedToken({ newToken: 'tok_new' })).toBe('tok_new');
    expect(extractReplacedToken({})).toBeNull();
  });

  it('4. handelt HTTP 401 (ongeldige X-Admin-Key) en netwerkfouten expliciet af', async () => {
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
      adminKey: 'wrong_key',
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
      adminKey: 'adm_test_key',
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
        <TdDashboard />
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
});
